#!/usr/bin/env tsx
/**
 * GroupMe Backfill Script
 *
 * Main orchestration script for backfilling GroupMe data into MongoDB.
 * This script:
 * 1. Initializes MongoDB collections and indexes
 * 2. Creates BullMQ queues and workers
 * 3. Enqueues initial backfill jobs for specified groups
 * 4. Monitors progress and handles graceful shutdown
 *
 * Usage:
 *   tsx src/scripts/groupmeBackfill.ts <group_id1> [group_id2] [group_id3] ...
 *
 * Options via environment variables:
 *   MESSAGE_LIMIT=2000 - Max messages per group (default: 1000)
 *   WORKER_CONCURRENCY=3 - Worker concurrency (default: varies by worker)
 *
 * Example:
 *   MESSAGE_LIMIT=5000 tsx src/scripts/groupmeBackfill.ts 12345678 87654321
 */

import { MongoClient } from 'mongodb';
import { config } from '../config/env.js';
import { createGroupMeClient } from '../utils/groupmeClient.js';
import { initializeGroupMeCollections } from '../utils/groupmeSchema.js';
import { GroupMeQueueManager } from '../workers/queues/groupme.js';
import { createGroupsBackfillWorker } from '../workers/groupsWorker.js';
import { createMessagesBackfillWorker } from '../workers/messagesWorker.js';
import { createMembersBackfillWorker } from '../workers/membersWorker.js';
import process from 'process';

// ==================== Configuration ====================

const MESSAGE_LIMIT = 90000;
const WORKER_CONCURRENCY = 2;

// ==================== Main Script ====================

/**
 * Main backfill orchestration function
 * @param groupIds - Array of GroupMe group IDs to backfill
 */
async function main(groupIds: string[]) {
    console.log('🚀 GroupMe Backfill Script Starting...\n');
    console.log('Configuration:');
    console.log(`  - MongoDB URL: ${config.MONGO_URL}`);
    console.log(`  - MongoDB Database: ${config.MONGODB_DB_NAME}`);
    console.log(`  - Redis URL: redis://127.0.0.1:6385`);
    console.log(`  - Message Limit per Group: ${MESSAGE_LIMIT}`);
    console.log(`  - Worker Concurrency: ${WORKER_CONCURRENCY}`);
    console.log(`  - Groups to backfill: ${groupIds.join(', ')}\n`);

    // Validate inputs
    if (!groupIds || groupIds.length === 0) {
        console.error('❌ Error: No group IDs provided');
        console.log(
            '\nUsage: tsx src/scripts/groupmeBackfill.ts <group_id1> [group_id2] ...\n'
        );
        process.exit(1);
    }

    // Initialize MongoDB client
    console.log('📦 Connecting to MongoDB...');
    const mongoClient = new MongoClient(config.MONGO_URL);
    await mongoClient.connect();
    const db = mongoClient.db(config.MONGODB_DB_NAME);
    console.log('✅ MongoDB connected\n');

    // Initialize collections and indexes
    console.log('🔨 Initializing GroupMe collections and indexes...');
    await initializeGroupMeCollections(mongoClient, config.MONGODB_DB_NAME);
    console.log('✅ Collections initialized\n');

    // Initialize GroupMe API client
    console.log('🔑 Initializing GroupMe API client...');
    const groupMeClient = createGroupMeClient(config.GROUPME_TOKEN);

    // Validate token
    const isValidToken = await groupMeClient.validateToken();
    if (!isValidToken) {
        console.error('❌ Error: Invalid GroupMe token');
        await mongoClient.close();
        process.exit(1);
    }
    console.log('✅ GroupMe API client ready\n');

    // Initialize queue manager
    console.log('⚙️  Initializing BullMQ queues...');
    const queueManager = new GroupMeQueueManager('redis://127.0.0.1:6385');
    console.log('✅ Queues initialized\n');

    // Initialize workers
    console.log('👷 Starting workers...');

    const groupsWorker = createGroupsBackfillWorker({
        db,
        groupMeClient,
        redisConnection: queueManager.groups.getQueue().opts.connection as any,
        messagesQueue: queueManager.messages,
        membersQueue: queueManager.members,
        concurrency: 1, // Low concurrency for groups
    });

    const messagesWorker = createMessagesBackfillWorker({
        db,
        groupMeClient,
        redisConnection: queueManager.messages.getQueue().opts
            .connection as any,
        messagesQueue: queueManager.messages,
        concurrency: WORKER_CONCURRENCY,
    });

    const membersWorker = createMembersBackfillWorker({
        db,
        groupMeClient,
        redisConnection: queueManager.members.getQueue().opts.connection as any,
        concurrency: WORKER_CONCURRENCY,
    });

    console.log('✅ Workers started\n');

    // Enqueue initial jobs
    console.log('📋 Enqueueing backfill jobs...');
    for (const groupId of groupIds) {
        await queueManager.groups.add(groupId, MESSAGE_LIMIT);
        console.log(`  ✓ Enqueued group: ${groupId}`);
    }
    console.log('✅ All jobs enqueued\n');

    // Monitor progress
    console.log('📊 Monitoring progress (press Ctrl+C to stop)...\n');
    const monitorInterval = setInterval(async () => {
        const status = await queueManager.getStatus();

        console.clear();
        console.log('═══════════════════════════════════════════════════');
        console.log('          GroupMe Backfill Status');
        console.log('═══════════════════════════════════════════════════\n');

        console.log('Groups Queue:');
        console.log(`  Active: ${status.groups.active}`);
        console.log(`  Waiting: ${status.groups.waiting}`);
        console.log(`  Delayed: ${status.groups.delayed || 0}`);
        console.log(`  Completed: ${status.groups.completed}`);
        console.log(`  Failed: ${status.groups.failed}\n`);

        console.log('Messages Queue:');
        console.log(`  Active: ${status.messages.active}`);
        console.log(`  Waiting: ${status.messages.waiting}`);
        console.log(`  Delayed: ${status.messages.delayed || 0}`);
        console.log(`  Completed: ${status.messages.completed}`);
        console.log(`  Failed: ${status.messages.failed}\n`);

        console.log('Members Queue:');
        console.log(`  Active: ${status.members.active}`);
        console.log(`  Waiting: ${status.members.waiting}`);
        console.log(`  Delayed: ${status.members.delayed || 0}`);
        console.log(`  Completed: ${status.members.completed}`);
        console.log(`  Failed: ${status.members.failed}\n`);

        console.log('═══════════════════════════════════════════════════');
        console.log('Press Ctrl+C to stop monitoring and exit\n');

        // Check if all queues are empty (backfill complete)
        // Must check delayed jobs too - rate limiter puts jobs in delayed state
        const isComplete =
            status.groups.active === 0 &&
            status.groups.waiting === 0 &&
            (status.groups.delayed || 0) === 0 &&
            status.messages.active === 0 &&
            status.messages.waiting === 0 &&
            (status.messages.delayed || 0) === 0 &&
            status.members.active === 0 &&
            status.members.waiting === 0 &&
            (status.members.delayed || 0) === 0;

        if (isComplete && status.groups.completed > 0) {
            console.log('\n🎉 Backfill complete! All queues are empty.\n');
            clearInterval(monitorInterval);
            await cleanup();
        }
    }, 3000); // Update every 3 seconds

    // Graceful shutdown handler
    async function cleanup() {
        console.log('\n🛑 Shutting down gracefully...');

        clearInterval(monitorInterval);

        console.log('  Closing workers...');
        await groupsWorker.close();
        await messagesWorker.close();
        await membersWorker.close();

        console.log('  Closing queues...');
        await queueManager.closeAll();

        console.log('  Closing MongoDB...');
        await mongoClient.close();

        console.log('✅ Shutdown complete\n');
        process.exit(0);
    }

    // Handle signals
    process.on('SIGINT', cleanup);
    process.on('SIGTERM', cleanup);
}

// ==================== Script Entry Point ====================

const groupIds = process.argv.slice(2);

main(groupIds).catch(async (error) => {
    console.error('❌ Fatal error:', error);
    process.exit(1);
});
