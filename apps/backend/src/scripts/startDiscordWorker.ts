/**
 * Discord Worker Startup Script
 *
 * Standalone script to run Discord notification and moderation workers.
 * Can be run in daemon mode or one-shot mode.
 *
 * Usage:
 *   tsx src/scripts/startDiscordWorker.ts
 *   tsx src/scripts/startDiscordWorker.ts --daemon
 */

import { MongoClient } from 'mongodb';
import Redis from 'ioredis';
import { pino } from 'pino';
import { config } from '../config/env.js';
import {
    createDiscordNotificationWorker,
    createDiscordModerationWorker,
} from '../workers/discordWorker.js';

const logger = pino({
    level: config.LOG_LEVEL,
    ...(process.env.NODE_ENV !== 'production' && {
        transport: {
            target: 'pino-pretty',
            options: { colorize: true },
        },
    }),
});

async function main() {
    // Check if Discord is configured
    if (!config.DISCORD_WEBHOOK_1 && !config.DISCORD_WEBHOOK_2) {
        logger.warn(
            'Discord webhooks not configured. Workers will start but notifications will be skipped.'
        );
    }

    // Connect to MongoDB
    logger.info('Connecting to MongoDB...');
    const mongoClient = new MongoClient(config.MONGO_URL);
    await mongoClient.connect();
    const db = mongoClient.db(config.MONGODB_DB_NAME);
    logger.info('Connected to MongoDB');

    // Connect to Redis
    logger.info('Connecting to Redis...');
    const redisConnection = new Redis(config.REDIS_URL, {
        maxRetriesPerRequest: null, // Required for BullMQ
    });
    logger.info('Connected to Redis');

    // Create workers
    const notificationWorker = createDiscordNotificationWorker({
        db,
        redisConnection,
        logger,
        concurrency: 5,
    });

    const moderationWorker = createDiscordModerationWorker({
        db,
        redisConnection,
        logger,
        concurrency: 3,
    });

    logger.info('Discord workers started');
    logger.info('  - Notifications worker (concurrency: 5)');
    logger.info('  - Moderation worker (concurrency: 3)');

    // Graceful shutdown
    async function shutdown(signal: string) {
        logger.info({ signal }, 'Shutting down Discord workers...');

        await notificationWorker.close();
        await moderationWorker.close();
        await redisConnection.quit();
        await mongoClient.close();

        logger.info('Discord workers shutdown complete');
        process.exit(0);
    }

    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT', () => shutdown('SIGINT'));

    // Keep running
    await new Promise(() => {});
}

main().catch((error) => {
    logger.error({ error }, 'Failed to start Discord workers');
    process.exit(1);
});
