/**
 * Groups Backfill Worker
 *
 * Worker that processes jobs from the groupme.backfill.groups queue.
 * Responsibilities:
 * 1. Fetch group information from GroupMe API
 * 2. Save group to groupme_groups collection
 * 3. Enqueue initial messages backfill job
 * 4. Enqueue members backfill job
 */

import { Worker, Job } from 'bullmq';
import type { Db } from 'mongodb';
import type { BackfillGroupJobPayload } from '../types/groupme.js';
import {
    GroupMeClient,
    GroupMeRateLimitError,
    GroupMeApiError,
} from '../utils/groupmeClient.js';
import {
    GroupMeCollections,
    buildGroupDocument,
} from '../utils/groupmeSchema.js';
import { QUEUE_NAMES } from './queues/groupme.js';
import type Redis from 'ioredis';
import { notifyGroupMe401Error } from '../utils/discordWebhook.js';

/**
 * Groups backfill worker configuration
 */
interface GroupsWorkerConfig {
    db: Db;
    groupMeClient: GroupMeClient;
    redisConnection: Redis;
    messagesQueue: any; // Reference to messages queue for enqueueing
    membersQueue: any; // Reference to members queue for enqueueing
    concurrency?: number;
}

/**
 * Creates and starts the groups backfill worker
 * @param config - Worker configuration
 * @returns Worker instance
 */
export function createGroupsBackfillWorker(
    config: GroupsWorkerConfig
): Worker<BackfillGroupJobPayload> {
    const {
        db,
        groupMeClient,
        redisConnection,
        messagesQueue,
        membersQueue,
        concurrency = 1,
    } = config;
    const collections = new GroupMeCollections(db);

    const worker = new Worker<BackfillGroupJobPayload>(
        QUEUE_NAMES.GROUPS,
        async (job: Job<BackfillGroupJobPayload>) => {
            const { group_id, message_limit = 1000 } = job.data;

            try {
                await job.log(`Starting backfill for group ${group_id}`);

                // Step 1: Fetch group information from GroupMe API
                await job.updateProgress(10);
                const groupData = await groupMeClient.getGroup(group_id);
                await job.log(`Fetched group info: ${groupData.name}`);

                // Step 2: Save group to MongoDB (upsert to handle re-runs)
                await job.updateProgress(30);
                const groupDocument = buildGroupDocument(groupData);
                const { _id, ...groupDocumentWithoutId } = groupDocument;

                await collections.groups().updateOne(
                    { _id: group_id },
                    {
                        $set: groupDocumentWithoutId,
                        $setOnInsert: { _id: group_id },
                    },
                    { upsert: true }
                );

                await job.log(`Saved group to database: ${groupDocument.name}`);

                // Step 3: Enqueue initial messages backfill job
                await job.updateProgress(60);
                await messagesQueue.add(group_id, null, message_limit, 0);
                await job.log(
                    `Enqueued initial messages backfill job (limit: ${message_limit})`
                );

                // Step 4: Enqueue members backfill job
                await job.updateProgress(80);
                await membersQueue.add(group_id);
                await job.log(`Enqueued members backfill job`);

                await job.updateProgress(100);
                await job.log(`✅ Group backfill initiated successfully`);

                return {
                    success: true,
                    group_id,
                    group_name: groupData.name,
                    member_count: groupData.members?.length || 0,
                    message_count: groupData.messages?.count || 0,
                };
            } catch (error) {
                const errorMessage =
                    error instanceof Error ? error.message : 'Unknown error';
                await job.log(`❌ Error in group backfill: ${errorMessage}`);

                // Handle rate limiting specifically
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
                        notifyGroupMe401Error(group_id, 'groups', errorMessage);

                        // DO NOT continue backfill - stop and require manual intervention
                        throw new Error(
                            `API_ERROR_401_STOPPED: ${errorMessage} - Groups backfill stopped, manual intervention required`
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
            concurrency, // Low concurrency to respect rate limits
            limiter: {
                max: 10, // Max 10 jobs
                duration: 60000, // Per 60 seconds (1 minute)
            },
        }
    );

    // Event handlers for monitoring
    worker.on('completed', (job) => {
        console.log(`✅ Groups worker completed job ${job.id}`);
    });

    worker.on('failed', (job, err) => {
        console.error(`❌ Groups worker failed job ${job?.id}:`, err.message);
    });

    worker.on('error', (err) => {
        console.error('❌ Groups worker error:', err);
    });

    return worker;
}
