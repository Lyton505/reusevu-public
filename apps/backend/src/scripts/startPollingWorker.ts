#!/usr/bin/env tsx
/**
 * GroupMe Polling Worker Startup Script
 *
 * Starts the continuous polling worker for fetching new GroupMe messages.
 * This worker:
 * 1. Polls specified GroupMe groups for new messages
 * 2. Uses after_id parameter to fetch messages created after the most recent
 * 3. Inserts new messages into archived_messagesX collections
 * 4. Continuously re-enqueues jobs to maintain polling loop
 *
 * Usage:
 *   tsx src/scripts/startPollingWorker.ts [group_id1] [group_id2] ...
 *
 * Configuration via environment variables:
 *   POLLING_ENABLED=true - Must be set to true to enable polling
 *   POLLING_INTERVAL=20000 - Milliseconds between polls (default: 20 seconds)
 *   POLLING_GROUP_IDS=12345,67890 - Comma-separated group IDs to poll
 *
 * Example:
 *   POLLING_ENABLED=true POLLING_INTERVAL=30000 tsx src/scripts/startPollingWorker.ts
 *   POLLING_ENABLED=true tsx src/scripts/startPollingWorker.ts 12345678 87654321
 */

import { MongoClient } from 'mongodb';
import process from 'process';
import pino from 'pino';
import { config } from '../config/env.js';
import { createGroupMeClient } from '../utils/groupmeClient.js';
import {
    initializeGroupMeCollections,
    GroupMeCollections,
} from '../utils/groupmeSchema.js';
import { GroupMeQueueManager } from '../workers/queues/groupme.js';
import { createPollingWorker } from '../workers/pollingWorker.js';

// ==================== Configuration ====================

// Check if polling is enabled
if (!config.POLLING_ENABLED) {
    console.error('❌ Error: Polling is not enabled');
    console.log(
        'Set POLLING_ENABLED=true in your environment variables to enable polling'
    );
    process.exit(1);
}

const POLLING_INTERVAL = config.POLLING_INTERVAL;

// Determine which groups to poll
// Priority: 1. Command line args, 2. POLLING_GROUP_IDS env var
const cmdLineGroupIds = process.argv.slice(2);
const GROUP_IDS =
    cmdLineGroupIds.length > 0
        ? cmdLineGroupIds
        : config.POLLING_GROUP_IDS || [];

// One concurrency slot per group, so groups poll in parallel rather than
// queueing behind one another.
const WORKER_CONCURRENCY = Math.max(1, GROUP_IDS.length);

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

// ==================== Main Script ====================

async function main() {
    logger.info(
        {
            pollingEnabled: config.POLLING_ENABLED,
            pollingInterval: POLLING_INTERVAL,
            concurrency: WORKER_CONCURRENCY,
            groupsToMonitor: GROUP_IDS,
            nodeEnv: config.NODE_ENV,
        },
        'Starting GroupMe Polling Worker...'
    );

    // Validate inputs
    if (!GROUP_IDS || GROUP_IDS.length === 0) {
        logger.error('No group IDs provided for polling');
        console.log('\nUsage:');
        console.log(
            '  1. Set POLLING_GROUP_IDS in .env.local: POLLING_GROUP_IDS=12345,67890'
        );
        console.log(
            '  2. Or pass as arguments: tsx startPollingWorker.ts 12345 67890\n'
        );
        process.exit(1);
    }

    // Connect to MongoDB
    logger.info(
        { url: config.MONGO_URL.substring(0, 30) + '...' },
        'Connecting to MongoDB...'
    );
    const mongoClient = new MongoClient(config.MONGO_URL);
    await mongoClient.connect();
    const db = mongoClient.db(config.MONGODB_DB_NAME);
    logger.info('MongoDB connected');

    // Initialize collections and indexes
    logger.info('Initializing GroupMe collections and indexes...');
    await initializeGroupMeCollections(mongoClient, config.MONGODB_DB_NAME);
    logger.info('Collections initialized');

    // Initialize GroupMe API client
    logger.info('Initializing GroupMe API client...');
    const groupMeClient = createGroupMeClient(config.GROUPME_TOKEN);

    // Validate token
    const isValidToken = await groupMeClient.validateToken();
    if (!isValidToken) {
        logger.error('Invalid GroupMe token');
        await mongoClient.close();
        process.exit(1);
    }
    logger.info('GroupMe API client ready');

    // Initialize queue manager
    logger.info('Initializing BullMQ queues...');
    const queueManager = new GroupMeQueueManager(config.REDIS_URL);
    logger.info('Queues initialized');

    // Initialize collections helper
    const collections = new GroupMeCollections(db);

    // Start polling worker
    logger.info('Starting polling worker...');
    const pollingWorker = createPollingWorker({
        db,
        groupMeClient,
        redisConnection: queueManager.polling.getQueue().opts.connection as any,
        pollingQueue: queueManager.polling,
        pollingInterval: POLLING_INTERVAL,
        concurrency: WORKER_CONCURRENCY,
        groupCount: GROUP_IDS.length,
    });
    logger.info(
        {
            queue: 'groupme.polling',
            concurrency: WORKER_CONCURRENCY,
            groups: GROUP_IDS.length,
            rateLimit: `${3 * Math.max(1, GROUP_IDS.length)}/min`,
            interval: `${POLLING_INTERVAL}ms`,
        },
        'Polling worker started'
    );

    // Initialize polling jobs for each group
    logger.info('Initializing polling jobs...');
    let initializedCount = 0;

    for (const groupId of GROUP_IDS) {
        const mostRecentMessageId = await getMostRecentMessageId(
            collections,
            groupId
        );

        if (!mostRecentMessageId) {
            logger.warn(
                { groupId },
                'Skipping group - no messages in collection. Run backfill first.'
            );
            continue;
        }

        // Enqueue initial polling job
        await queueManager.polling.add(groupId, mostRecentMessageId);
        logger.info(
            { groupId, afterId: mostRecentMessageId },
            'Enqueued initial polling job'
        );
        initializedCount++;
    }

    if (initializedCount === 0) {
        logger.error('No groups could be initialized for polling. Exiting.');
        await cleanup('NO_GROUPS');
        return;
    }

    logger.info(
        {
            total: GROUP_IDS.length,
            initialized: initializedCount,
            skipped: GROUP_IDS.length - initializedCount,
        },
        'Polling initialization complete'
    );

    // Monitor status
    logger.info('Polling worker is now running. Press Ctrl+C to stop.\n');

    const monitorInterval = setInterval(async () => {
        const status = await queueManager.getStatus();

        logger.info(
            {
                active: status.polling.active,
                waiting: status.polling.waiting,
                delayed: status.polling.delayed || 0,
                completed: status.polling.completed,
                failed: status.polling.failed,
            },
            'Polling queue status'
        );
    }, 60000); // Log status every 60 seconds

    // ==================== Graceful Shutdown ====================

    let isShuttingDown = false;

    async function cleanup(signal: string) {
        if (isShuttingDown) {
            logger.warn('Forced shutdown...');
            process.exit(1);
        }

        isShuttingDown = true;
        logger.info({ signal }, 'Shutting down...');

        clearInterval(monitorInterval);

        try {
            // Close worker (waits for active jobs to complete)
            logger.info('Closing polling worker...');
            await pollingWorker.close();

            // Close queues
            logger.info('Closing queue manager...');
            await queueManager.closeAll();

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

// ==================== Script Entry Point ====================

main().catch((error) => {
    logger.fatal({ error }, 'Fatal error during startup');
    process.exit(1);
});
