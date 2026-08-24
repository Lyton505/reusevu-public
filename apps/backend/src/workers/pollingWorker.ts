/**
 * GroupMe Polling Worker
 *
 * Worker that continuously polls GroupMe API for new messages.
 * Responsibilities:
 * 1. Fetch most recent message from archived collection
 * 2. Poll GroupMe API using after_id parameter (batched)
 * 3. Insert new messages into appropriate archived_messagesX collection
 * 4. Re-enqueue job with updated after_id for continuous polling
 *
 * Uses after_id parameter to fetch messages created after the most recent
 * message in the collection, ensuring we get new messages as they arrive.
 *
 * Throughput notes: each poll fetches a batch rather than a single message,
 * and the wait between cycles is applied as a queue delay rather than an
 * in-worker sleep. Sleeping in-worker would hold the concurrency slot and
 * force groups to poll serially, so every added group would divide the
 * effective rate.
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
    messagesPerPoll?: number; // Messages fetched per poll cycle (default: 20)
    groupCount?: number; // Number of groups polled, used to size the rate limiter
}

/**
 * Messages fetched per poll when not otherwise configured.
 * A batch lets a group catch up after a backlog instead of draining
 * one message per cycle.
 */
const DEFAULT_MESSAGES_PER_POLL = 20;

/**
 * Per-group API request budget per minute. The limiter is sized as
 * this value times the number of groups so that adding a group adds
 * capacity rather than splitting the existing allowance.
 */
const REQUESTS_PER_MINUTE_PER_GROUP = 3;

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
        messagesPerPoll = DEFAULT_MESSAGES_PER_POLL,
        groupCount = 1,
    } = config;
    // Each group needs its own slot, otherwise groups queue behind each other.
    const concurrency = config.concurrency ?? Math.max(1, groupCount);
    const collections = new GroupMeCollections(db);

    const worker = new Worker<PollingJobPayload>(
        QUEUE_NAMES.POLLING,
        async (job: Job<PollingJobPayload>) => {
            const { group_id, after_id } = job.data;

            try {
                await job.log(
                    `Polling group ${group_id} for messages after ${after_id}`
                );

                // Step 1: Fetch a batch of new messages from GroupMe API
                await job.updateProgress(30);
                const { messages, count } =
                    await groupMeClient.getMessagesAfter(
                        group_id,
                        after_id,
                        messagesPerPoll
                    );

                let newAfterId = after_id; // Default to current after_id
                let insertedCount = 0;

                // Step 2: If we got messages, insert them
                if (messages.length > 0) {
                    console.info(
                        `Fetched ${messages.length} new message(s) from GroupMe API for group ${group_id} (${count} total available)`
                    );

                    await job.updateProgress(50);

                    // Determine which collection to use
                    const messagesCollection = collections.messages(group_id);
                    const collectionName =
                        collections.getMessagesCollectionName(group_id);

                    // Step 3: Upsert the batch in one round trip (idempotent)
                    await job.updateProgress(70);
                    const result = await messagesCollection.bulkWrite(
                        messages.map((message) => {
                            const messageDocument = buildMessageDocument(
                                message,
                                null
                            );
                            // Override ingestion source to indicate this is from polling
                            messageDocument.ingestion.source = 'polling' as any;

                            return {
                                updateOne: {
                                    filter: { _id: messageDocument._id },
                                    update: { $setOnInsert: messageDocument },
                                    upsert: true,
                                },
                            };
                        }),
                        { ordered: false }
                    );

                    insertedCount = result.upsertedCount;
                    await job.log(
                        `Inserted ${insertedCount} of ${messages.length} fetched message(s) into ${collectionName}`
                    );

                    // Advance the cursor to the newest message in the batch.
                    // Do not assume the API returns them in order.
                    const newest = messages.reduce((latest, message) =>
                        message.created_at > latest.created_at
                            ? message
                            : latest
                    );
                    newAfterId = newest.id;
                } else {
                    await job.log(
                        `No new messages found. Keeping after_id: ${after_id}`
                    );
                }

                // Step 4: Re-enqueue job for next polling cycle.
                await job.updateProgress(90);

                // A full batch means more messages are likely waiting, so skip
                // the wait and keep draining. The delay is applied by the queue
                // rather than slept here, leaving the slot free for other groups.
                const isBacklogged = messages.length >= messagesPerPoll;
                const nextDelay = isBacklogged ? 0 : pollingInterval;

                await pollingQueue.add(group_id, newAfterId, nextDelay);
                await job.log(
                    `Re-enqueued polling job with after_id: ${newAfterId} (delay: ${nextDelay}ms)`
                );

                await job.updateProgress(100);

                return {
                    success: true,
                    group_id,
                    message_inserted: insertedCount > 0,
                    inserted_count: insertedCount,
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
                    // Re-enqueue with same after_id after a longer delay
                    await pollingQueue.add(
                        group_id,
                        after_id,
                        pollingInterval * 2
                    );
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
                    await pollingQueue.add(group_id, after_id, pollingInterval);
                    throw new Error(
                        `API_ERROR_${error.statusCode}: ${errorMessage}`
                    );
                }

                // For other errors, still try to re-enqueue to keep polling alive
                await pollingQueue.add(group_id, after_id, pollingInterval);
                throw error;
            }
        },
        {
            connection: redisConnection,
            concurrency, // One slot per group so groups poll in parallel
            limiter: {
                // Scales with group count so a new group adds capacity
                // instead of halving what the existing groups get.
                max: REQUESTS_PER_MINUTE_PER_GROUP * Math.max(1, groupCount),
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
