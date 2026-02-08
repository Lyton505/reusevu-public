/**
 * Messages Backfill Worker
 *
 * Worker that processes jobs from the groupme.backfill.messages queue.
 * Responsibilities:
 * 1. Fetch messages from GroupMe API (up to 100 per request)
 * 2. Save messages to appropriate archived_messagesX collection
 * 3. Handle pagination by enqueueing next job if more messages exist
 * 4. Update group backfill metadata when complete
 */

import { Worker, Job } from 'bullmq';
import type { Db } from 'mongodb';
import type { BackfillMessagesJobPayload } from '../types/groupme.js';
import {
    GroupMeClient,
    GroupMeRateLimitError,
    GroupMeApiError,
} from '../utils/groupmeClient.js';
import {
    GroupMeCollections,
    buildMessageDocument,
} from '../utils/groupmeSchema.js';
import { QUEUE_NAMES } from './queues/groupme.js';
import type Redis from 'ioredis';
import { notifyGroupMe401Error } from '../utils/discordWebhook.js';

/**
 * Messages backfill worker configuration
 */
interface MessagesWorkerConfig {
    db: Db;
    groupMeClient: GroupMeClient;
    redisConnection: Redis;
    messagesQueue: any; // Reference to messages queue for pagination
    concurrency?: number;
}

/**
 * Creates and starts the messages backfill worker
 * @param config - Worker configuration
 * @returns Worker instance
 */
export function createMessagesBackfillWorker(
    config: MessagesWorkerConfig
): Worker<BackfillMessagesJobPayload> {
    const {
        db,
        groupMeClient,
        redisConnection,
        messagesQueue,
        concurrency = 2,
    } = config;
    const collections = new GroupMeCollections(db);

    const worker = new Worker<BackfillMessagesJobPayload>(
        QUEUE_NAMES.MESSAGES,
        async (job: Job<BackfillMessagesJobPayload>) => {
            const {
                group_id,
                before_id,
                message_limit = 1000,
                messages_fetched_so_far = 0,
            } = job.data;

            try {
                const isInitialFetch = before_id === null;
                await job.log(
                    isInitialFetch
                        ? `Starting initial messages fetch for group ${group_id}`
                        : `Continuing messages fetch for group ${group_id} (before_id: ${before_id})`
                );

                // Check if we've already hit the limit
                if (messages_fetched_so_far >= message_limit) {
                    await job.log(
                        `✅ Message limit (${message_limit}) reached. Stopping.`
                    );
                    await updateGroupBackfillStatus(
                        collections,
                        group_id,
                        messages_fetched_so_far,
                        true
                    );
                    return {
                        success: true,
                        group_id,
                        messages_saved: 0,
                        total_messages: messages_fetched_so_far,
                        completed: true,
                    };
                }

                // Calculate how many messages to fetch in this batch
                const remaining = message_limit - messages_fetched_so_far;
                const batchSize = Math.min(remaining, 100); // Max 100 per request

                // Step 1: Fetch messages from GroupMe API
                await job.updateProgress(20);
                const { messages, count } = await groupMeClient.getMessages(
                    group_id,
                    before_id,
                    batchSize
                );

                if (messages.length === 0) {
                    await job.log(
                        `✅ No more messages to fetch. Backfill complete.`
                    );
                    await updateGroupBackfillStatus(
                        collections,
                        group_id,
                        messages_fetched_so_far,
                        true
                    );
                    return {
                        success: true,
                        group_id,
                        messages_saved: 0,
                        total_messages: messages_fetched_so_far,
                        completed: true,
                    };
                }

                await job.log(`Fetched ${messages.length} messages from API`);

                // Step 2: Determine which collection to use
                await job.updateProgress(40);
                const messagesCollection = collections.messages(group_id);
                const collectionName =
                    collections.getMessagesCollectionName(group_id);
                await job.log(`Using collection: ${collectionName}`);

                // Step 3: Build message documents
                await job.updateProgress(50);
                const messageDocuments = messages.map((msg) =>
                    buildMessageDocument(msg, before_id)
                );

                // Step 4: Insert messages (bulk upsert for idempotency)
                await job.updateProgress(70);
                const bulkOps = messageDocuments.map((doc) => ({
                    updateOne: {
                        filter: { _id: doc._id },
                        update: { $setOnInsert: doc },
                        upsert: true,
                    },
                }));

                const result = await messagesCollection.bulkWrite(bulkOps, {
                    ordered: false,
                });
                const actualInserted = result.upsertedCount;

                await job.log(
                    `Saved ${actualInserted} new messages (${messages.length - actualInserted} were duplicates)`
                );

                // Update running totals
                const newTotalFetched =
                    messages_fetched_so_far + messages.length;

                // Step 5: Determine if we need to fetch more
                await job.updateProgress(85);
                const hasMore =
                    messages.length === batchSize &&
                    newTotalFetched < message_limit;

                if (hasMore) {
                    // Enqueue next page
                    const oldestMessageId = messages[messages.length - 1].id;
                    await messagesQueue.add(
                        group_id,
                        oldestMessageId,
                        message_limit,
                        newTotalFetched
                    );
                    await job.log(
                        `Enqueued next page (total fetched: ${newTotalFetched}/${message_limit})`
                    );
                } else {
                    await job.log(
                        `✅ Backfill complete. Total messages: ${newTotalFetched}`
                    );
                    await updateGroupBackfillStatus(
                        collections,
                        group_id,
                        newTotalFetched,
                        true
                    );
                }

                await job.updateProgress(100);

                return {
                    success: true,
                    group_id,
                    messages_saved: actualInserted,
                    total_messages: newTotalFetched,
                    completed: !hasMore,
                    has_more: hasMore,
                };
            } catch (error) {
                const errorMessage =
                    error instanceof Error ? error.message : 'Unknown error';
                await job.log(`❌ Error in messages backfill: ${errorMessage}`);

                // Handle rate limiting
                if (error instanceof GroupMeRateLimitError) {
                    throw new Error('RATE_LIMIT: ' + errorMessage);
                }

                // Handle API errors
                if (error instanceof GroupMeApiError) {
                    // Special handling for 401 - token invalid/expired
                    if (error.statusCode === 401) {
                        console.error(
                            `🚨 GroupMe API 401 Unauthorized for group ${group_id}: ${errorMessage}`
                        );
                        await job.log(
                            `🚨 401 Unauthorized - Token invalid/expired. Stopping backfill.`
                        );

                        // Send Discord notification (rate-limited to once per 10 minutes)
                        notifyGroupMe401Error(
                            group_id,
                            before_id || 'initial',
                            errorMessage
                        );

                        // DO NOT continue backfill - stop and require manual intervention
                        throw new Error(
                            `API_ERROR_401_STOPPED: ${errorMessage} - Backfill stopped, manual intervention required`
                        );
                    }

                    // For other API errors, continue with normal error handling
                    throw new Error(
                        `API_ERROR_${error.statusCode}: ${errorMessage}`
                    );
                }

                throw error;
            }
        },
        {
            connection: redisConnection,
            concurrency, // Slightly higher concurrency for message fetching
            limiter: {
                max: 20, // Max 20 jobs
                duration: 60000, // Per 60 seconds
            },
        }
    );

    // Event handlers
    worker.on('completed', (job) => {
        console.log(`✅ Messages worker completed job ${job.id}`);
    });

    worker.on('failed', (job, err) => {
        console.error(`❌ Messages worker failed job ${job?.id}:`, err.message);
    });

    worker.on('error', (err) => {
        console.error('❌ Messages worker error:', err);
    });

    return worker;
}

/**
 * Updates the backfill status for a group in the groupme_groups collection
 * @param collections - GroupMe collections instance
 * @param groupId - Group ID to update
 * @param totalMessages - Total messages backfilled
 * @param completed - Whether backfill is complete
 */
async function updateGroupBackfillStatus(
    collections: GroupMeCollections,
    groupId: string,
    totalMessages: number,
    completed: boolean
): Promise<void> {
    await collections.groups().updateOne(
        { _id: groupId },
        {
            $set: {
                'backfill.last_backfill_at': new Date().toISOString(),
                'backfill.total_messages_backfilled': totalMessages,
                'backfill.backfill_completed': completed,
            },
        }
    );
}
