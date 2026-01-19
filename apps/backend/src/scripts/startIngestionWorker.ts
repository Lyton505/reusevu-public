#!/usr/bin/env tsx
/**
 * Ingestion Worker Startup Script
 *
 * Starts the GroupMe→Marketplace ingestion worker.
 * This worker processes archived GroupMe messages, runs moderation checks,
 * classifies content via LLM, and creates marketplace listings.
 *
 * Usage:
 *   tsx src/scripts/startIngestionWorker.ts [--concurrency=5] [--rate-limit=10]
 *
 * Environment variables required:
 *   - MONGO_URL / MONGO_CLOUD_URL
 *   - REDIS_URL
 *   - OPENROUTER_API_KEY (for LLM classification)
 *   - AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY (optional, for Rekognition)
 */

import { MongoClient } from 'mongodb';
import Redis from 'ioredis';
import process from 'process';
import pino from 'pino';

import { config } from '../config/env.js';
import { createIngestionWorker } from '../workers/ingestionWorker.js';
import {
    createIngestionIndexes,
    createArchiveIngestionIndex,
} from '../utils/ingestionSchema.js';

// ==================== Configuration ====================

// Parse command line arguments
const args = process.argv.slice(2);
const getArg = (name: string, defaultValue: number): number => {
    const arg = args.find((a) => a.startsWith(`--${name}=`));
    if (arg) {
        const value = parseInt(arg.split('=')[1], 10);
        return isNaN(value) ? defaultValue : value;
    }
    return defaultValue;
};

const CONCURRENCY = getArg('concurrency', 5);
const RATE_LIMIT = getArg('rate-limit', 10); // Jobs per minute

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
            concurrency: CONCURRENCY,
            rateLimit: RATE_LIMIT,
            nodeEnv: config.NODE_ENV,
        },
        'Starting Ingestion Worker...'
    );

    // Connect to MongoDB
    logger.info({ url: config.MONGO_URL.substring(0, 30) + '...' }, 'Connecting to MongoDB...');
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
    logger.info({ url: config.REDIS_URL.substring(0, 30) + '...' }, 'Connecting to Redis...');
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

    // Start worker
    logger.info('Starting worker...');
    const worker = createIngestionWorker({
        db,
        redisConnection,
        logger,
        concurrency: CONCURRENCY,
        limiterMax: RATE_LIMIT,
        limiterDuration: 60000, // Per minute
    });

    logger.info(
        {
            queue: 'groupme.ingestion.listings',
            concurrency: CONCURRENCY,
            rateLimit: `${RATE_LIMIT}/min`,
        },
        'Worker started and ready to process jobs'
    );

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
}

main().catch((error) => {
    logger.fatal({ error }, 'Fatal error during startup');
    process.exit(1);
});
