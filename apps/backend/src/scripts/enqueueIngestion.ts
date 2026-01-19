#!/usr/bin/env tsx
/**
 * Enqueue Ingestion Jobs Script
 *
 * Helper script to enqueue unprocessed archived messages for ingestion.
 * Can be used to backfill existing messages or to manually trigger processing.
 *
 * Usage:
 *   tsx src/scripts/enqueueIngestion.ts <group_id> [--limit=100] [--dry-run]
 *   tsx src/scripts/enqueueIngestion.ts --all [--limit=1000] [--dry-run]
 *
 * Examples:
 *   # Enqueue up to 100 unprocessed messages from group 98899089
 *   tsx src/scripts/enqueueIngestion.ts 98899089
 *
 *   # Enqueue up to 500 messages with dry run (no actual enqueue)
 *   tsx src/scripts/enqueueIngestion.ts 98899089 --limit=500 --dry-run
 *
 *   # Enqueue from all groups
 *   tsx src/scripts/enqueueIngestion.ts --all --limit=1000
 */

import { MongoClient } from 'mongodb';
import process from 'process';

import { config } from '../config/env.js';
import { GroupMeCollections } from '../utils/groupmeSchema.js';
import { IngestionQueueManager } from '../workers/queues/ingestion.js';
import type { ArchivedMessagesCollection } from '../types/groupme.js';

// ==================== Configuration ====================

const args = process.argv.slice(2);

// Parse arguments
const getFlag = (name: string): boolean => {
    return args.includes(`--${name}`);
};

const getArg = (name: string, defaultValue: number): number => {
    const arg = args.find((a) => a.startsWith(`--${name}=`));
    if (arg) {
        const value = parseInt(arg.split('=')[1], 10);
        return isNaN(value) ? defaultValue : value;
    }
    return defaultValue;
};

const groupIdArg = args.find((a) => !a.startsWith('--'));
const isAllGroups = getFlag('all');
const limit = getArg('limit', 100);
const isDryRun = getFlag('dry-run');

// ==================== Main ====================

async function main() {
    if (!groupIdArg && !isAllGroups) {
        console.error(
            'Usage: tsx src/scripts/enqueueIngestion.ts <group_id> [--limit=100] [--dry-run]'
        );
        console.error(
            '       tsx src/scripts/enqueueIngestion.ts --all [--limit=1000] [--dry-run]'
        );
        process.exit(1);
    }

    console.log('Enqueue Ingestion Jobs');
    console.log('======================');
    console.log(`Mode: ${isAllGroups ? 'All groups' : `Group ${groupIdArg}`}`);
    console.log(`Limit: ${limit}`);
    console.log(`Dry run: ${isDryRun}`);
    console.log('');

    // Connect to MongoDB
    console.log('Connecting to MongoDB...');
    const mongoClient = new MongoClient(config.MONGO_URL);
    await mongoClient.connect();
    const db = mongoClient.db(config.MONGODB_DB_NAME);
    console.log('MongoDB connected');

    const collections = new GroupMeCollections(db);

    // Initialize queue manager (unless dry run)
    let queueManager: IngestionQueueManager | null = null;
    if (!isDryRun) {
        console.log('Connecting to Redis queue...');
        queueManager = new IngestionQueueManager(config.REDIS_URL);
        console.log('Queue connected');
    }

    console.log('');

    // Determine which groups to process
    let groupIds: string[] = [];

    if (isAllGroups) {
        // Get all groups from database
        const groups = await collections.groups().find({}).toArray();
        groupIds = groups.map((g) => g.group_id);
        console.log(`Found ${groupIds.length} groups in database`);
    } else {
        groupIds = [groupIdArg!];
    }

    let totalEnqueued = 0;
    let totalFound = 0;

    for (const groupId of groupIds) {
        const collectionName = collections.getMessagesCollectionName(groupId);
        const archiveCollection = db.collection(collectionName);

        // Find unprocessed messages
        const unprocessedMessages = await archiveCollection
            .find({
                group_id: groupId,
                system: false,
                $or: [
                    { ingested: { $exists: false } },
                    { ingested: false },
                ],
            })
            .sort({ created_at: 1, _id: 1 })
            .limit(limit - totalEnqueued) // Respect overall limit
            .project({ _id: 1, group_id: 1, text: 1, created_at: 1 })
            .toArray();

        if (unprocessedMessages.length === 0) {
            console.log(`[${groupId}] No unprocessed messages found`);
            continue;
        }

        totalFound += unprocessedMessages.length;

        console.log(
            `[${groupId}] Found ${unprocessedMessages.length} unprocessed messages in ${collectionName}`
        );

        if (isDryRun) {
            // Just show sample messages
            console.log('  Sample messages:');
            for (const msg of unprocessedMessages.slice(0, 3)) {
                const textPreview = msg.text
                    ? msg.text.substring(0, 50) + (msg.text.length > 50 ? '...' : '')
                    : '(no text)';
                console.log(`    - ${msg._id}: ${textPreview}`);
            }
            if (unprocessedMessages.length > 3) {
                console.log(
                    `    ... and ${unprocessedMessages.length - 3} more`
                );
            }
        } else {
            // Enqueue jobs
            const items = unprocessedMessages.map((msg) => ({
                groupId: msg.group_id,
                messageId: msg._id,
                archiveCollection: collectionName as ArchivedMessagesCollection,
            }));

            await queueManager!.listings.addBulk(items);
            totalEnqueued += items.length;

            console.log(`  Enqueued ${items.length} jobs`);
        }

        // Check if we've hit the limit
        if (totalEnqueued >= limit || totalFound >= limit) {
            console.log(`\nReached limit of ${limit} messages`);
            break;
        }
    }

    console.log('');
    console.log('Summary');
    console.log('-------');
    console.log(`Total found: ${totalFound}`);
    if (!isDryRun) {
        console.log(`Total enqueued: ${totalEnqueued}`);
    }

    // Get queue stats
    if (queueManager) {
        const stats = await queueManager.getStatus();
        console.log('');
        console.log('Queue Status:');
        console.log(`  Waiting: ${stats.listings.waiting || 0}`);
        console.log(`  Active: ${stats.listings.active || 0}`);
        console.log(`  Completed: ${stats.listings.completed || 0}`);
        console.log(`  Failed: ${stats.listings.failed || 0}`);
    }

    // Cleanup
    if (queueManager) {
        await queueManager.closeAll();
    }
    await mongoClient.close();

    console.log('');
    console.log('Done!');
}

main().catch((error) => {
    console.error('Fatal error:', error);
    process.exit(1);
});
