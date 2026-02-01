/**
 * Search Index Worker Startup Script
 *
 * Initializes and runs the search index workers:
 * - Upsert worker for add/update operations
 * - Delete worker for removal operations
 * - Full reindex worker for periodic rebuilds
 *
 * Usage:
 *   tsx src/scripts/startSearchIndexWorker.ts
 *
 * Environment:
 *   MEILISEARCH_URL - Meilisearch instance URL
 *   MEILISEARCH_ADMIN_KEY - Admin API key
 *   REDIS_URL - Redis connection URL
 *   MONGO_URL - MongoDB connection URL
 */

import { MongoClient } from 'mongodb';
import Redis from 'ioredis';
import { pino } from 'pino';

import { config } from '../config/env.js';
import {
    createSearchIndexWorker,
    createSearchDeleteWorker,
    createFullReindexWorker,
    type SearchIndexWorkerConfig,
} from '../workers/searchIndexWorker.js';
import { SearchQueueManager } from '../workers/queues/searchIndex.js';
import { getListingsIndex } from '../services/meilisearch.js';
import { configureIndexSettings } from '../services/searchConfig.js';

// ==================== Logger Setup ====================

const isProd = config.NODE_ENV === 'production';

const logger = pino(
    isProd
        ? { level: config.LOG_LEVEL }
        : {
              level: config.LOG_LEVEL,
              transport: {
                  target: 'pino-pretty',
                  options: {
                      colorize: true,
                      translateTime: 'SYS:standard',
                      ignore: 'pid,hostname',
                  },
              },
          }
);

// ==================== Worker Instances ====================

let upsertWorker: ReturnType<typeof createSearchIndexWorker> | null = null;
let deleteWorker: ReturnType<typeof createSearchDeleteWorker> | null = null;
let reindexWorker: ReturnType<typeof createFullReindexWorker> | null = null;
let mongoClient: MongoClient | null = null;
let queueManager: SearchQueueManager | null = null;

// ==================== Shutdown Handler ====================

async function shutdown(signal: string): Promise<void> {
    logger.info({ signal }, 'Shutting down search index workers...');

    // Close workers
    if (upsertWorker) {
        await upsertWorker.close();
        logger.info('Upsert worker closed');
    }
    if (deleteWorker) {
        await deleteWorker.close();
        logger.info('Delete worker closed');
    }
    if (reindexWorker) {
        await reindexWorker.close();
        logger.info('Reindex worker closed');
    }

    // Close queue manager
    if (queueManager) {
        await queueManager.closeAll();
        logger.info('Queue manager closed');
    }

    // Close MongoDB connection
    if (mongoClient) {
        await mongoClient.close();
        logger.info('MongoDB connection closed');
    }

    logger.info('Search index workers shutdown complete');
    process.exit(0);
}

// ==================== Main ====================

async function main(): Promise<void> {
    logger.info('Starting Search Index Worker...');
    logger.info(`Meilisearch URL: ${config.MEILISEARCH_URL}`);
    logger.info(`Index name: ${config.MEILISEARCH_INDEX_NAME}`);

    try {
        // Initialize MongoDB connection
        logger.info('Connecting to MongoDB...');
        mongoClient = new MongoClient(config.MONGO_URL);
        await mongoClient.connect();
        const db = mongoClient.db(config.MONGODB_DB_NAME);
        logger.info('MongoDB connected');

        // Initialize queue manager
        logger.info('Initializing BullMQ queues...');
        queueManager = new SearchQueueManager(config.REDIS_URL);
        logger.info('Queues initialized');

        // Configure Redis connection for workers
        const redisConnection = new Redis(config.REDIS_URL, {
            maxRetriesPerRequest: null,
        });

        // Create worker configuration
        const workerConfig: SearchIndexWorkerConfig = {
            db,
            redisConnection,
            logger,
        };

        // Create workers
        logger.info('Creating search index workers...');
        upsertWorker = createSearchIndexWorker(workerConfig);
        deleteWorker = createSearchDeleteWorker(workerConfig);
        reindexWorker = createFullReindexWorker(workerConfig);
        logger.info('Workers created and started');

        // Configure index settings (ensure index exists with correct settings)
        logger.info('Configuring Meilisearch index settings...');
        try {
            const index = getListingsIndex();
            await configureIndexSettings(index);
            logger.info('Index settings configured');
        } catch (error) {
            logger.error(
                { error },
                'Failed to configure index settings - will retry on first job'
            );
        }

        // Setup graceful shutdown
        process.on('SIGTERM', () => shutdown('SIGTERM'));
        process.on('SIGINT', () => shutdown('SIGINT'));

        logger.info('Search Index Workers running. Press Ctrl+C to stop.');

        // Keep process alive
        await new Promise(() => {});
    } catch (error) {
        logger.error({ error }, 'Fatal error in search index worker');
        await shutdown('ERROR');
    }
}

// Run main
main();
