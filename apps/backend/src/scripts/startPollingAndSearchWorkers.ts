#!/usr/bin/env tsx
/**
 * Combined Polling, Search Index, and Discord Workers Startup Script
 *
 * Starts:
 * 1. GroupMe Polling Worker - Continuous polling for new messages
 * 2. Search Index Workers - Upsert, delete, and reindex workers for MeiliSearch
 * 3. Discord Workers - Notification and moderation workers
 *
 * All workers are lightweight and can run efficiently in the same process.
 *
 * Usage:
 *   tsx src/scripts/startPollingAndSearchWorkers.ts
 *
 * Environment Variables Required:
 *   POLLING_ENABLED - Must be true to enable polling
 *   POLLING_INTERVAL - Milliseconds between polls
 *   POLLING_GROUP_IDS - Comma-separated group IDs to poll
 *   MEILISEARCH_URL - Meilisearch instance URL
 *   MEILISEARCH_ADMIN_KEY - Admin API key
 *   DISCORD_WEBHOOK_1/2/3 - Discord webhook URLs
 *   REDIS_URL - Redis connection URL
 *   MONGO_URL - MongoDB connection URL
 */

import { MongoClient } from 'mongodb';
import Redis from 'ioredis';
import { pino } from 'pino';

import { config } from '../config/env.js';
import { createGroupMeClient } from '../utils/groupmeClient.js';
import {
    initializeGroupMeCollections,
    GroupMeCollections,
} from '../utils/groupmeSchema.js';
import { GroupMeQueueManager } from '../workers/queues/groupme.js';
import { createPollingWorker } from '../workers/pollingWorker.js';
import { planPollingSeeds } from '../utils/pollingSeeds.js';
import {
    createSearchIndexWorker,
    createSearchDeleteWorker,
    createFullReindexWorker,
    type SearchIndexWorkerConfig,
} from '../workers/searchIndexWorker.js';
import { SearchQueueManager } from '../workers/queues/searchIndex.js';
import { getListingsIndex } from '../services/meilisearch.js';
import { configureIndexSettings } from '../services/searchConfig.js';
import {
    createDiscordNotificationWorker,
    createDiscordModerationWorker,
} from '../workers/discordWorker.js';

// ==================== Configuration ====================

const POLLING_INTERVAL = config.POLLING_INTERVAL;
const GROUP_IDS = config.POLLING_GROUP_IDS || [];
// One concurrency slot per group, so groups poll in parallel rather than
// queueing behind one another.
const POLLING_CONCURRENCY = Math.max(1, GROUP_IDS.length);

// ==================== Logger Setup ====================

const isProd = config.NODE_ENV === 'production';

const logger = pino(
    isProd
        ? { level: 'info' }
        : {
              level: 'debug',
              transport: {
                  target: 'pino-pretty',
                  options: {
                      translateTime: 'SYS:HH:MM:ss',
                      colorize: true,
                      ignore: 'pid,hostname',
                  },
              },
          }
);

// ==================== Worker Instances ====================

let pollingWorker: ReturnType<typeof createPollingWorker> | null = null;
let searchUpsertWorker: ReturnType<typeof createSearchIndexWorker> | null =
    null;
let searchDeleteWorker: ReturnType<typeof createSearchDeleteWorker> | null =
    null;
let searchReindexWorker: ReturnType<typeof createFullReindexWorker> | null =
    null;
let discordNotificationWorker: ReturnType<
    typeof createDiscordNotificationWorker
> | null = null;
let discordModerationWorker: ReturnType<
    typeof createDiscordModerationWorker
> | null = null;
let mongoClient: MongoClient | null = null;
let groupMeQueueManager: GroupMeQueueManager | null = null;
let searchQueueManager: SearchQueueManager | null = null;

// ==================== Shutdown Handler ====================

async function shutdown(signal: string): Promise<void> {
    logger.info({ signal }, 'Shutting down workers...');

    // Close polling worker
    if (pollingWorker) {
        await pollingWorker.close();
        logger.info('Polling worker closed');
    }

    // Close search workers
    if (searchUpsertWorker) {
        await searchUpsertWorker.close();
        logger.info('Search upsert worker closed');
    }
    if (searchDeleteWorker) {
        await searchDeleteWorker.close();
        logger.info('Search delete worker closed');
    }
    if (searchReindexWorker) {
        await searchReindexWorker.close();
        logger.info('Search reindex worker closed');
    }

    // Close Discord workers
    if (discordNotificationWorker) {
        await discordNotificationWorker.close();
        logger.info('Discord notification worker closed');
    }
    if (discordModerationWorker) {
        await discordModerationWorker.close();
        logger.info('Discord moderation worker closed');
    }

    // Close queue managers
    if (groupMeQueueManager) {
        await groupMeQueueManager.closeAll();
        logger.info('GroupMe queue manager closed');
    }
    if (searchQueueManager) {
        await searchQueueManager.closeAll();
        logger.info('Search queue manager closed');
    }

    // Close MongoDB connection
    if (mongoClient) {
        await mongoClient.close();
        logger.info('MongoDB connection closed');
    }

    logger.info('All workers shutdown complete');
    process.exit(0);
}

// ==================== Helper Functions ====================

/**
 * Get the most recent message ID from a group's archived messages
 * @param collections - GroupMe collections instance
 * @param groupId - Group ID to query
 * @returns Most recent message ID, or null if no messages exist
 */
async function getMostRecentMessageId(
    collections: GroupMeCollections,
    groupId: string
): Promise<string | null> {
    const messagesCollection = collections.messages(groupId);

    const mostRecent = await messagesCollection.findOne(
        { group_id: groupId },
        {
            sort: { created_at: -1 },
            projection: { _id: 1, created_at: 1 },
        }
    );

    if (!mostRecent) {
        logger.warn(
            { groupId },
            'No messages found in collection. Cannot initialize polling for this group.'
        );
        return null;
    }

    logger.info(
        {
            groupId,
            messageId: mostRecent._id,
            createdAt: mostRecent.created_at,
        },
        'Found most recent message for polling initialization'
    );

    return mostRecent._id as string;
}

// ==================== Main ====================

async function main() {
    logger.info(
        {
            nodeEnv: config.NODE_ENV,
            pollingEnabled: config.POLLING_ENABLED,
            pollingInterval: POLLING_INTERVAL,
            groupsToMonitor: GROUP_IDS,
            meilisearchUrl: config.MEILISEARCH_URL,
            searchIndexName: config.MEILISEARCH_INDEX_NAME,
        },
        'Starting Combined Polling and Search Workers...'
    );

    try {
        // ==================== MongoDB Connection ====================

        logger.info('Connecting to MongoDB...');
        mongoClient = new MongoClient(config.MONGO_URL);
        await mongoClient.connect();
        const db = mongoClient.db(config.MONGODB_DB_NAME);
        logger.info('MongoDB connected');

        // ==================== Start Search Index Workers ====================

        logger.info('Initializing Search Index Workers...');

        // Initialize search queue manager
        searchQueueManager = new SearchQueueManager(config.REDIS_URL);
        logger.info('Search queues initialized');

        // Configure Redis connection for search workers
        const searchRedisConnection = new Redis(config.REDIS_URL, {
            maxRetriesPerRequest: null,
        });

        // Create search worker configuration
        const searchWorkerConfig: SearchIndexWorkerConfig = {
            db,
            redisConnection: searchRedisConnection,
            logger,
        };

        // Create search workers
        searchUpsertWorker = createSearchIndexWorker(searchWorkerConfig);
        searchDeleteWorker = createSearchDeleteWorker(searchWorkerConfig);
        searchReindexWorker = createFullReindexWorker(searchWorkerConfig);
        logger.info('Search index workers started');

        // Configure MeiliSearch index settings
        try {
            const index = getListingsIndex();
            await configureIndexSettings(index);
            logger.info('MeiliSearch index settings configured');
        } catch (error) {
            logger.error(
                { error },
                'Failed to configure index settings - will retry on first job'
            );
        }

        // ==================== Start Discord Workers ====================

        logger.info('Initializing Discord Workers...');

        // Check if Discord is configured
        if (
            !config.DISCORD_WEBHOOK_1 &&
            !config.DISCORD_WEBHOOK_2 &&
            !config.DISCORD_WEBHOOK_3
        ) {
            logger.warn(
                'Discord webhooks not configured. Workers will start but notifications will be skipped.'
            );
        }

        // Create Redis connection for Discord workers
        const discordRedisConnection = new Redis(config.REDIS_URL, {
            maxRetriesPerRequest: null,
        });

        // Create Discord workers
        discordNotificationWorker = createDiscordNotificationWorker({
            db,
            redisConnection: discordRedisConnection,
            logger,
            concurrency: 5,
        });

        discordModerationWorker = createDiscordModerationWorker({
            db,
            redisConnection: discordRedisConnection,
            logger,
            concurrency: 3,
        });

        logger.info('Discord workers started');
        logger.info('  - Notifications worker (concurrency: 5)');
        logger.info('  - Moderation worker (concurrency: 3)');

        // ==================== Start Polling Worker ====================

        if (config.POLLING_ENABLED && GROUP_IDS.length > 0) {
            logger.info('Initializing Polling Worker...');

            // Initialize GroupMe collections and indexes
            await initializeGroupMeCollections(
                mongoClient,
                config.MONGODB_DB_NAME
            );
            logger.info('GroupMe collections initialized');

            // Initialize GroupMe API client
            const groupMeClient = createGroupMeClient(config.GROUPME_TOKEN);

            // Validate token
            const isValidToken = await groupMeClient.validateToken();
            if (!isValidToken) {
                logger.error('Invalid GroupMe token - polling disabled');
            } else {
                logger.info('GroupMe API client ready');

                // Initialize GroupMe queue manager
                groupMeQueueManager = new GroupMeQueueManager(config.REDIS_URL);
                logger.info('GroupMe queues initialized');

                // Initialize collections helper
                const collections = new GroupMeCollections(db);

                // Start polling worker
                pollingWorker = createPollingWorker({
                    db,
                    groupMeClient,
                    redisConnection: groupMeQueueManager.polling.getQueue().opts
                        .connection as any,
                    pollingQueue: groupMeQueueManager.polling,
                    pollingInterval: POLLING_INTERVAL,
                    concurrency: POLLING_CONCURRENCY,
                    groupCount: GROUP_IDS.length,
                });
                logger.info('Polling worker started');

                // Keep exactly one polling chain per group. Each chain
                // re-enqueues itself, so seeding unconditionally on every
                // restart (every deploy) would add another chain per group.
                const pollingQueue = groupMeQueueManager.polling.getQueue();
                const pendingJobs = await Promise.all(
                    (['active', 'waiting', 'delayed'] as const).map(
                        async (state) =>
                            (await pollingQueue.getJobs([state])).map(
                                (job) => ({
                                    id: job.id ?? '',
                                    groupId: job.data.group_id,
                                    state,
                                    timestamp: job.timestamp,
                                })
                            )
                    )
                );
                const seedPlan = planPollingSeeds(
                    GROUP_IDS,
                    pendingJobs.flat()
                );

                for (const jobId of seedPlan.remove) {
                    try {
                        await pollingQueue.remove(jobId);
                        logger.info({ jobId }, 'Removed surplus polling chain');
                    } catch (error) {
                        // A job picked up between listing and removal is
                        // locked; the next restart cleans it up instead.
                        logger.warn(
                            { jobId, error },
                            'Could not remove surplus polling job'
                        );
                    }
                }

                logger.info(
                    { groups: seedPlan.seed },
                    'Enqueuing initial polling jobs...'
                );
                for (const groupId of seedPlan.seed) {
                    const afterId = await getMostRecentMessageId(
                        collections,
                        groupId
                    );

                    if (afterId) {
                        await groupMeQueueManager.polling.add(groupId, afterId);
                        logger.info(
                            { groupId, afterId },
                            'Polling job enqueued'
                        );
                    } else {
                        logger.warn(
                            { groupId },
                            'Skipping group - no initial message ID found'
                        );
                    }
                }
            }
        } else {
            logger.info(
                'Polling worker disabled (POLLING_ENABLED=false or no groups configured)'
            );
        }

        // ==================== Setup Graceful Shutdown ====================

        process.on('SIGTERM', () => shutdown('SIGTERM'));
        process.on('SIGINT', () => shutdown('SIGINT'));

        logger.info('✓ All workers running. Press Ctrl+C to stop.');

        // Keep process alive
        await new Promise(() => {});
    } catch (error) {
        logger.error({ error }, 'Fatal error in workers');
        await shutdown('ERROR');
    }
}

// Run main
main();
