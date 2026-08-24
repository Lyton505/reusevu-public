#!/usr/bin/env tsx
/**
 * Ingestion Worker Startup Script
 *
 * Starts the GroupMe→Marketplace ingestion worker.
 * This worker processes archived GroupMe messages, runs moderation checks,
 * classifies content via LLM, and creates marketplace listings.
 *
 * Usage:
 *   tsx src/scripts/startIngestionWorker.ts --daemon [--concurrency=5] [--rate-limit=10]
 *   tsx src/scripts/startIngestionWorker.ts --sync [--sync-interval=60000] [--sync-batch=100]
 *
 * Modes:
 *   --daemon  Start worker only, wait for jobs from queue (default)
 *   --sync    Start worker AND continuously scan archive collections for unprocessed items
 *
 * Environment variables required:
 *   - MONGO_URL / MONGO_CLOUD_URL
 *   - REDIS_URL
 *   - OPENROUTER_API_KEY (for LLM classification)
 *   - AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY (optional, for Rekognition)
 */

import { MongoClient, type Db } from 'mongodb';
import Redis from 'ioredis';
import process from 'process';
import pino, { type Logger } from 'pino';

import { config } from '../config/env.js';
import { createIngestionWorker } from '../workers/ingestionWorker.js';
import {
    createIngestionIndexes,
    createArchiveIngestionIndex,
} from '../utils/ingestionSchema.js';
import { IngestionQueueManager } from '../workers/queues/ingestion.js';
import { SearchQueueManager } from '../workers/queues/searchIndex.js';
import { COLLECTIONS } from '../utils/groupmeSchema.js';
import type { ArchivedMessagesCollection } from '../types/groupme.js';

// ==================== Configuration ====================

// Parse command line arguments
const args = process.argv.slice(2);

const getFlag = (name: string): boolean => args.includes(`--${name}`);

const getArg = (name: string, defaultValue: number): number => {
    const arg = args.find((a) => a.startsWith(`--${name}=`));
    if (arg) {
        const value = parseInt(arg.split('=')[1], 10);
        return isNaN(value) ? defaultValue : value;
    }
    return defaultValue;
};

// Mode: --sync or --daemon (default)
const MODE: 'daemon' | 'sync' = getFlag('sync') ? 'sync' : 'daemon';

// Worker configuration
const CONCURRENCY = getArg('concurrency', 3); // Number of concurrent jobs
const RATE_LIMIT = getArg('rate-limit', 18); // Jobs per minute

// Sync mode configuration
const SYNC_INTERVAL = getArg('sync-interval', 60000); // Default 60 seconds
const SYNC_BATCH_SIZE = getArg('sync-batch', 100); // Messages per sync cycle

// Archive collections to scan in sync mode
const ARCHIVE_COLLECTIONS: ArchivedMessagesCollection[] = [
    COLLECTIONS.ARCHIVED_MESSAGES_1,
    COLLECTIONS.ARCHIVED_MESSAGES_2,
];

// ==================== Helper Functions ====================

/**
 * Sleep for a given number of milliseconds
 */
function sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Scan a single archive collection for unprocessed messages and enqueue them.
 *
 * @param {Db} db - Connected Mongo database handle.
 * @param {IngestionQueueManager} queueManager - Queue manager used to enqueue listing jobs.
 * @param {Logger} logger - Pino logger instance.
 * @param {ArchivedMessagesCollection} collectionName - Archive collection to scan.
 * @param {number} limit - Maximum number of messages to enqueue from this collection.
 * @param {string[]} excludeIds - Message IDs already enqueued this cycle, skipped by the query.
 * @returns {Promise<string[]>} IDs of the messages enqueued from this collection.
 */
async function enqueueFromCollection(
    db: Db,
    queueManager: IngestionQueueManager,
    logger: Logger,
    collectionName: ArchivedMessagesCollection,
    limit: number,
    excludeIds: string[]
): Promise<string[]> {
    if (limit <= 0) {
        return [];
    }

    const archiveCollection = db.collection(collectionName);

    // Build query filter
    const filter: Record<string, unknown> = {
        system: false,
        $or: [{ ingested: { $exists: false } }, { ingested: false }],
    };

    // Optional: Filter by specific group IDs if configured
    if (config.INGESTION_GROUP_IDS && config.INGESTION_GROUP_IDS.length > 0) {
        filter.group_id = { $in: config.INGESTION_GROUP_IDS };
    }

    // Messages are only marked ingested once the worker processes them, so a
    // second pass over the same collection would otherwise re-read the rows
    // the first pass just enqueued.
    if (excludeIds.length > 0) {
        filter._id = { $nin: excludeIds };
    }

    // Find unprocessed messages
    const unprocessedMessages = await archiveCollection
        .find(filter)
        .sort({ created_at: 1, _id: 1 })
        .limit(limit)
        .project({ _id: 1, group_id: 1 })
        .toArray();

    if (unprocessedMessages.length === 0) {
        logger.debug({ collection: collectionName }, 'No unprocessed messages');
        return [];
    }

    // Enqueue jobs
    const items = unprocessedMessages.map((msg) => ({
        groupId: msg.group_id as string,
        messageId: msg._id as string,
        archiveCollection: collectionName,
    }));

    await queueManager.listings.addBulk(items);

    logger.info(
        { collection: collectionName, enqueued: items.length },
        'Enqueued messages'
    );

    return items.map((item) => item.messageId);
}

/**
 * Scan archive collections for unprocessed messages and enqueue them.
 *
 * Each collection receives its own share of the batch. Scanning collections in
 * order against a single shared budget let a backlog in an earlier collection
 * consume the whole batch every cycle, indefinitely starving the groups whose
 * messages hash into a later one. Capacity left unused by a quiet collection is
 * redistributed so a single busy collection can still use the full batch.
 *
 * @param {Db} db - Connected Mongo database handle.
 * @param {IngestionQueueManager} queueManager - Queue manager used to enqueue listing jobs.
 * @param {Logger} logger - Pino logger instance.
 * @param {number} batchSize - Total messages to enqueue across all collections this cycle.
 * @param {ArchivedMessagesCollection[]} collections - Archive collections to scan.
 * @returns {Promise<number>} Number of messages enqueued.
 */
async function syncArchiveItems(
    db: Db,
    queueManager: IngestionQueueManager,
    logger: Logger,
    batchSize: number,
    collections: ArchivedMessagesCollection[]
): Promise<number> {
    if (collections.length === 0) {
        return 0;
    }

    const enqueuedIds = new Map<ArchivedMessagesCollection, string[]>();
    let totalEnqueued = 0;

    // Pass 1: fair share, so no collection can be starved by another.
    const fairShare = Math.max(1, Math.floor(batchSize / collections.length));

    for (const collectionName of collections) {
        const ids = await enqueueFromCollection(
            db,
            queueManager,
            logger,
            collectionName,
            Math.min(fairShare, batchSize - totalEnqueued),
            []
        );
        enqueuedIds.set(collectionName, ids);
        totalEnqueued += ids.length;
    }

    // Pass 2: hand leftover capacity to collections that filled their share,
    // since those are the ones likely to have more waiting.
    for (const collectionName of collections) {
        const remaining = batchSize - totalEnqueued;
        if (remaining <= 0) break;

        const alreadyEnqueued = enqueuedIds.get(collectionName) ?? [];
        if (alreadyEnqueued.length < fairShare) continue;

        const ids = await enqueueFromCollection(
            db,
            queueManager,
            logger,
            collectionName,
            remaining,
            alreadyEnqueued
        );
        totalEnqueued += ids.length;
    }

    return totalEnqueued;
}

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

// ==================== Main ====================

async function main() {
    logger.info(
        {
            mode: MODE,
            concurrency: CONCURRENCY,
            rateLimit: RATE_LIMIT,
            ...(MODE === 'sync' && {
                syncInterval: SYNC_INTERVAL,
                syncBatchSize: SYNC_BATCH_SIZE,
            }),
            nodeEnv: config.NODE_ENV,
        },
        'Starting Ingestion Worker...'
    );

    // Connect to MongoDB
    logger.info(
        { url: config.MONGO_URL.substring(0, 30) + '...' },
        'Connecting to MongoDB...'
    );
    const mongoClient = new MongoClient(config.MONGO_URL);
    await mongoClient.connect();
    const db = mongoClient.db(config.MONGODB_DB_NAME);
    logger.info('MongoDB connected');

    // Create indexes
    logger.info('Creating ingestion indexes...');
    await createIngestionIndexes(db);
    await createArchiveIngestionIndex(db, 'archived_messages1');
    await createArchiveIngestionIndex(db, 'archived_messages2');

    // Connect to Redis
    logger.info(
        { url: config.REDIS_URL.substring(0, 30) + '...' },
        'Connecting to Redis...'
    );
    const redisConnection = new Redis(config.REDIS_URL, {
        maxRetriesPerRequest: null, // Required for BullMQ
        retryStrategy: (times: number) => {
            const delay = Math.min(times * 50, 2000);
            return delay;
        },
    });

    redisConnection.on('connect', () => {
        logger.info('Redis connected');
    });

    redisConnection.on('error', (err) => {
        logger.error({ error: err.message }, 'Redis error');
    });

    // Wait for Redis to be ready
    await new Promise<void>((resolve, reject) => {
        if (redisConnection.status === 'ready') {
            resolve();
        } else {
            redisConnection.once('ready', resolve);
            redisConnection.once('error', reject);
        }
    });

    // Initialize search queue manager for indexing processed listings
    logger.info('Initializing search queue manager...');
    const searchQueueManager = new SearchQueueManager(config.REDIS_URL);
    logger.info('Search queue manager initialized');

    // Start worker
    logger.info('Starting worker...');
    const worker = createIngestionWorker({
        db,
        redisConnection,
        logger,
        concurrency: CONCURRENCY,
        limiterMax: RATE_LIMIT,
        limiterDuration: 60000, // Per minute
        searchQueueManager,
    });

    logger.info(
        {
            queue: 'groupme.ingestion.listings',
            concurrency: CONCURRENCY,
            rateLimit: `${RATE_LIMIT}/min`,
        },
        'Worker started and ready to process jobs'
    );

    // ==================== Sync Mode Setup ====================

    let queueManager: IngestionQueueManager | null = null;

    if (MODE === 'sync') {
        logger.info('Initializing queue manager for sync mode...');
        queueManager = new IngestionQueueManager(config.REDIS_URL);

        logger.info(
            {
                interval: `${SYNC_INTERVAL}ms`,
                batchSize: SYNC_BATCH_SIZE,
                collections: ARCHIVE_COLLECTIONS,
                groupFilter: config.INGESTION_GROUP_IDS?.length
                    ? config.INGESTION_GROUP_IDS
                    : 'all groups',
            },
            'Starting sync loop'
        );
    }

    // ==================== Graceful Shutdown ====================

    let isShuttingDown = false;

    async function cleanup(signal: string) {
        if (isShuttingDown) {
            logger.warn('Forced shutdown...');
            process.exit(1);
        }

        isShuttingDown = true;
        logger.info({ signal }, 'Shutting down...');

        try {
            // Close worker (waits for active jobs to complete)
            logger.info('Closing worker...');
            await worker.close();

            // Close queue manager if in sync mode
            if (queueManager) {
                logger.info('Closing queue manager...');
                await queueManager.closeAll();
            }

            // Close search queue manager
            logger.info('Closing search queue manager...');
            await searchQueueManager.closeAll();

            // Close Redis
            logger.info('Closing Redis...');
            await redisConnection.quit();

            // Close MongoDB
            logger.info('Closing MongoDB...');
            await mongoClient.close();

            logger.info('Shutdown complete');
            process.exit(0);
        } catch (error) {
            logger.error({ error }, 'Error during shutdown');
            process.exit(1);
        }
    }

    process.on('SIGINT', () => cleanup('SIGINT'));
    process.on('SIGTERM', () => cleanup('SIGTERM'));

    // Keep the process running
    process.on('uncaughtException', (error) => {
        logger.fatal({ error }, 'Uncaught exception');
        cleanup('uncaughtException');
    });

    process.on('unhandledRejection', (reason) => {
        logger.fatal({ reason }, 'Unhandled rejection');
        cleanup('unhandledRejection');
    });

    // ==================== Sync Loop ====================

    if (MODE === 'sync' && queueManager) {
        const runSyncLoop = async () => {
            while (!isShuttingDown) {
                try {
                    const enqueued = await syncArchiveItems(
                        db,
                        queueManager,
                        logger,
                        SYNC_BATCH_SIZE,
                        ARCHIVE_COLLECTIONS
                    );

                    if (enqueued > 0) {
                        logger.info({ enqueued }, 'Sync cycle complete');
                    } else {
                        logger.debug('Sync cycle complete - no new items');
                    }
                } catch (error) {
                    logger.error(
                        {
                            error:
                                error instanceof Error
                                    ? error.message
                                    : String(error),
                            stack:
                                error instanceof Error
                                    ? error.stack
                                    : undefined,
                            errorObj: error,
                        },
                        'Sync cycle failed'
                    );
                }

                // Wait before next sync cycle
                await sleep(SYNC_INTERVAL);
            }
        };

        // Start sync loop (don't await - runs in background)
        runSyncLoop();
    }
}

main().catch((error) => {
    logger.fatal({ error }, 'Fatal error during startup');
    process.exit(1);
});
