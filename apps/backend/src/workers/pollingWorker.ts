/**
 * GroupMe Polling Worker
 *
 * Worker that continuously polls GroupMe API for new messages.
 * Responsibilities:
 * 1. Fetch most recent message from archived collection
 * 2. Poll GroupMe API using after_id parameter (limit 1)
 * 3. Insert new message into appropriate archived_messagesX collection
 * 4. Re-enqueue job with updated after_id for continuous polling
 *
 * Uses after_id parameter to fetch messages created after the most recent
 * message in the collection, ensuring we get new messages as they arrive.
 */

import { Worker, Job } from 'bullmq';
import type { Db } from 'mongodb';
import type { GroupMeMessage } from '../types/groupme.js';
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
 * Polling worker configuration
 */
interface PollingWorkerConfig {
    db: Db;
    groupMeClient: GroupMeClient;
    redisConnection: Redis;
    pollingQueue: any; // Reference to polling queue for re-enqueueing
    pollingInterval?: number; // Milliseconds between polls (default: 20000)
    concurrency?: number;
}

/**
 * Polling job payload type
 */
interface PollingJobPayload {
    group_id: string;
    after_id: string;
}

/**
 * Creates and starts the polling worker
 * @param config - Worker configuration
 * @returns Worker instance
 */
export function createPollingWorker(
    config: PollingWorkerConfig
): Worker<PollingJobPayload> {
    const {
        db,
        groupMeClient,
        redisConnection,
        pollingQueue,
        pollingInterval = 20000,
        concurrency = 1,
    } = config;
    const collections = new GroupMeCollections(db);

    const worker = new Worker<PollingJobPayload>(
        QUEUE_NAMES.POLLING,
        async (job: Job<PollingJobPayload>) => {
            const { group_id, after_id } = job.data;

            try {
                await job.log(
                    `Polling group ${group_id} for messages after ${after_id}`
                );

                // Step 1: Fetch new messages from GroupMe API (limit 1)
                await job.updateProgress(30);
                const { messages, count } =
                    await groupMeClient.getMessagesAfter(
                        group_id,
                        after_id,
                        1 // Fetch one message at a time
                    );

                let newAfterId = after_id; // Default to current after_id
                let messageInserted = false;

                // Step 2: If we got a message, insert it
                if (messages.length > 0) {
                    console.info(
                        `Fetched ${messages.length} new message(s) from GroupMe API for group ${group_id} (${count} total available)`
                    );
                    const message = messages[0];
                    await job.log(
                        `Found new message: ${message.id} (created_at: ${message.created_at})`
                    );

                    await job.updateProgress(50);

                    // Determine which collection to use
                    const messagesCollection = collections.messages(group_id);
                    const collectionName =
                        collections.getMessagesCollectionName(group_id);

                    // Build message document
                    const messageDocument = buildMessageDocument(message, null);
                    // Override ingestion source to indicate this is from polling
                    messageDocument.ingestion.source = 'polling' as any;

                    // Step 3: Insert message (upsert for idempotency)
                    await job.updateProgress(70);
                    const result = await messagesCollection.updateOne(
                        { _id: messageDocument._id },
                        { $setOnInsert: messageDocument },
                        { upsert: true }
                    );

                    if (result.upsertedCount > 0) {
                        messageInserted = true;
                        await job.log(
                            `✅ Inserted new message ${message.id} into ${collectionName}`
                        );
                    } else {
                        await job.log(
                            `⚠️ Message ${message.id} already exists (duplicate), skipping`
                        );
                    }

                    // Use the newly inserted message's ID as the new after_id
                    newAfterId = message.id;
                } else {
                    await job.log(
                        `No new messages found. Keeping after_id: ${after_id}`
                    );
                }

                // Step 4: Re-enqueue job for next polling cycle
                await job.updateProgress(90);

                // Add delay before re-enqueueing to control polling rate
                await new Promise((resolve) =>
                    setTimeout(resolve, pollingInterval)
                );

                await pollingQueue.add(group_id, newAfterId);
                await job.log(
                    `Re-enqueued polling job with after_id: ${newAfterId}`
                );

                await job.updateProgress(100);

                return {
                    success: true,
                    group_id,
                    message_inserted: messageInserted,
                    after_id: newAfterId,
                    previous_after_id: after_id,
                };
            } catch (error) {
                const errorMessage =
                    error instanceof Error ? error.message : 'Unknown error';
                await job.log(`❌ Error in polling: ${errorMessage}`);

                // Handle rate limiting - still re-enqueue but with longer delay
                if (error instanceof GroupMeRateLimitError) {
                    console.warn(`Rate limited: ${errorMessage}`);
                    await job.log(
                        `⚠️ Rate limited. Will retry with current after_id.`
                    );
                    // Re-enqueue with same after_id after delay
                    await new Promise((resolve) =>
                        setTimeout(resolve, pollingInterval * 2)
                    );
                    await pollingQueue.add(group_id, after_id);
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
                            `🚨 401 Unauthorized - Token invalid/expired. Stopping polling.`
                        );

                        // Send Discord notification (rate-limited to once per 10 minutes)
                        notifyGroupMe401Error(group_id, after_id, errorMessage);

                        // DO NOT re-enqueue - stop polling and require manual intervention
                        throw new Error(
                            `API_ERROR_401_STOPPED: ${errorMessage} - Polling stopped, manual intervention required`
                        );
                    }

                    // For other API errors, re-enqueue and retry
                    console.error(
                        `API error ${error.statusCode}: ${errorMessage}`
                    );
                    await job.log(
                        `⚠️ API error ${error.statusCode}. Will retry.`
                    );
                    // Re-enqueue with same after_id after delay
                    await new Promise((resolve) =>
                        setTimeout(resolve, pollingInterval)
                    );
                    await pollingQueue.add(group_id, after_id);
                    throw new Error(
                        `API_ERROR_${error.statusCode}: ${errorMessage}`
                    );
                }

                // For other errors, still try to re-enqueue to keep polling alive
                await new Promise((resolve) =>
                    setTimeout(resolve, pollingInterval)
                );
                await pollingQueue.add(group_id, after_id);
                throw error;
            }
        },
        {
            connection: redisConnection,
            concurrency, // Low concurrency to avoid overwhelming API
            limiter: {
                max: 3, // Max 3 jobs per minute (20 second intervals)
                duration: 60000,
            },
        }
    );

    // Event handlers
    worker.on('completed', (job, result) => {
        if (result.message_inserted) {
            console.log(
                `✅ Polling worker completed job ${job.id} - NEW MESSAGE INSERTED (after_id: ${result.after_id})`
            );
        } else {
            console.log(
                `✅ Polling worker completed job ${job.id} - no new messages (after_id: ${result.after_id})`
            );
        }
    });

    worker.on('failed', (job, err) => {
        console.error(`❌ Polling worker failed job ${job?.id}:`, err.message);
    });

    worker.on('error', (err) => {
        console.error('❌ Polling worker error:', err);
    });

    return worker;
}
