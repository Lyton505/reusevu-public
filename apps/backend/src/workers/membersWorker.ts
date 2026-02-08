/**
 * Members Backfill Worker
 *
 * Worker that processes jobs from the groupme.backfill.members queue.
 * Responsibilities:
 * 1. Fetch group information (which includes members array)
 * 2. Save each member to groupme_members collection
 * 3. Handle upserts to allow re-running without duplicates
 */

import { Worker, Job } from 'bullmq';
import type { Db } from 'mongodb';
import type { BackfillMembersJobPayload } from '../types/groupme.js';
import {
    GroupMeClient,
    GroupMeRateLimitError,
    GroupMeApiError,
} from '../utils/groupmeClient.js';
import {
    GroupMeCollections,
    buildMemberDocument,
} from '../utils/groupmeSchema.js';
import { QUEUE_NAMES } from './queues/groupme.js';
import type Redis from 'ioredis';
import { notifyGroupMe401Error } from '../utils/discordWebhook.js';

/**
 * Members backfill worker configuration
 */
interface MembersWorkerConfig {
    db: Db;
    groupMeClient: GroupMeClient;
    redisConnection: Redis;
    concurrency?: number;
}

/**
 * Creates and starts the members backfill worker
 * @param config - Worker configuration
 * @returns Worker instance
 */
export function createMembersBackfillWorker(
    config: MembersWorkerConfig
): Worker<BackfillMembersJobPayload> {
    const { db, groupMeClient, redisConnection, concurrency = 2 } = config;
    const collections = new GroupMeCollections(db);

    const worker = new Worker<BackfillMembersJobPayload>(
        QUEUE_NAMES.MEMBERS,
        async (job: Job<BackfillMembersJobPayload>) => {
            const { group_id } = job.data;

            try {
                await job.log(
                    `Starting members backfill for group ${group_id}`
                );

                // Step 1: Fetch group information (includes members array)
                await job.updateProgress(20);
                const groupData = await groupMeClient.getGroup(group_id);

                if (!groupData.members || groupData.members.length === 0) {
                    await job.log(`⚠️  No members found for group ${group_id}`);
                    return {
                        success: true,
                        group_id,
                        members_saved: 0,
                        total_members: 0,
                    };
                }

                await job.log(
                    `Fetched ${groupData.members.length} members from API`
                );

                // Step 2: Build member documents
                await job.updateProgress(40);
                const memberDocuments = groupData.members.map((member) =>
                    buildMemberDocument(group_id, member)
                );

                // Step 3: Upsert members into database
                await job.updateProgress(60);
                const membersCollection = collections.members();

                // Use bulk upsert for efficiency and idempotency
                const bulkOps = memberDocuments.map((doc) => ({
                    updateOne: {
                        filter: { _id: doc._id },
                        update: {
                            $set: {
                                nickname: doc.nickname,
                                muted: doc.muted,
                                image_url: doc.image_url,
                                autokicked: doc.autokicked,
                                app_installed: doc.app_installed,
                                roles: doc.roles,
                                raw: doc.raw,
                                last_updated_at: doc.last_updated_at,
                            },
                            $setOnInsert: {
                                _id: doc._id,
                                group_id: doc.group_id,
                                user_id: doc.user_id,
                                first_seen_at: doc.first_seen_at,
                            },
                        },
                        upsert: true,
                    },
                }));

                const result = await membersCollection.bulkWrite(bulkOps, {
                    ordered: false,
                });

                const newMembers = result.upsertedCount;
                const updatedMembers = result.modifiedCount;

                await job.log(
                    `Saved members: ${newMembers} new, ${updatedMembers} updated (${memberDocuments.length} total)`
                );

                await job.updateProgress(100);
                await job.log(`✅ Members backfill completed successfully`);

                return {
                    success: true,
                    group_id,
                    members_saved: newMembers,
                    members_updated: updatedMembers,
                    total_members: memberDocuments.length,
                };
            } catch (error) {
                const errorMessage =
                    error instanceof Error ? error.message : 'Unknown error';
                await job.log(`❌ Error in members backfill: ${errorMessage}`);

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
                            'members',
                            errorMessage
                        );

                        // DO NOT continue backfill - stop and require manual intervention
                        throw new Error(
                            `API_ERROR_401_STOPPED: ${errorMessage} - Members backfill stopped, manual intervention required`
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
            concurrency, // Can handle multiple groups in parallel
            limiter: {
                max: 15, // Max 15 jobs
                duration: 60000, // Per 60 seconds
            },
        }
    );

    // Event handlers
    worker.on('completed', (job) => {
        console.log(`✅ Members worker completed job ${job.id}`);
    });

    worker.on('failed', (job, err) => {
        console.error(`❌ Members worker failed job ${job?.id}:`, err.message);
    });

    worker.on('error', (err) => {
        console.error('❌ Members worker error:', err);
    });

    return worker;
}
