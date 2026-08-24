#!/usr/bin/env tsx
/**
 * Test Ingestion Single Item Script
 *
 * Fetches a single unprocessed archive item and enqueues it for the ingestion worker.
 * Useful for testing the ingestion pipeline with a single message.
 *
 * The archived_messages collection is derived from the group ID, since
 * multiple groups can hash into the same collection.
 *
 * Usage:
 *   tsx src/scripts/testIngestionSingle.ts --group-id=98899089 [--dry-run]
 *
 * Examples:
 *   # Enqueue one item for a group
 *   tsx src/scripts/testIngestionSingle.ts --group-id=98899089
 *
 *   # Dry run - just show the item without enqueuing
 *   tsx src/scripts/testIngestionSingle.ts --group-id=60823944 --dry-run
 */

import { MongoClient } from 'mongodb';
import process from 'process';

import { config } from '../config/env.js';
import { IngestionQueueManager } from '../workers/queues/ingestion.js';
import type { ArchiveItem } from '../types/archive.js';
import type { ArchivedMessagesCollection } from '../types/groupme.js';
import { getMessagesCollectionName } from '../utils/groupmeSchema.js';

// ==================== Configuration ====================

const args = process.argv.slice(2);

const getFlag = (name: string): boolean => {
    return args.includes(`--${name}`);
};

const getArg = (name: string, defaultValue: string): string => {
    const arg = args.find((a) => a.startsWith(`--${name}=`));
    if (arg) {
        return arg.split('=')[1];
    }
    return defaultValue;
};

const isDryRun = getFlag('dry-run');

const groupId = getArg('group-id', '');

if (!groupId) {
    console.error('Error: --group-id is required');
    console.error(
        'Usage: tsx src/scripts/testIngestionSingle.ts --group-id=<id> [--dry-run]'
    );
    process.exit(1);
}

// Derive the shard holding this group's messages instead of accepting it
// from the caller, so the collection can never disagree with the group.
const collection: ArchivedMessagesCollection = getMessagesCollectionName(groupId);

// ==================== Main ====================

async function main() {
    console.log('Test Ingestion Single Item');
    console.log('==========================');
    console.log(`Collection: ${collection}`);
    console.log(`Group ID: ${groupId}`);
    console.log(`Dry run: ${isDryRun}`);
    console.log('');

    // Connect to MongoDB
    console.log('Connecting to MongoDB...');
    const mongoClient = new MongoClient(config.MONGO_URL);
    await mongoClient.connect();
    const db = mongoClient.db(config.MONGODB_DB_NAME);
    console.log('MongoDB connected');

    // Initialize queue manager (unless dry run)
    let queueManager: IngestionQueueManager | null = null;
    if (!isDryRun) {
        console.log('Connecting to Redis queue...');
        queueManager = new IngestionQueueManager(config.REDIS_URL);
        console.log('Queue connected');
    }

    console.log('');

    try {
        // Find the next unprocessed item
        console.log('Fetching unprocessed archive item...');
        const item = await db
            .collection<ArchiveItem>(collection)
            .find({
                group_id: groupId,
                system: false,
                $or: [{ ingested: { $exists: false } }, { ingested: false }],
            })
            .sort({ created_at: 1, _id: 1 })
            .limit(1)
            .toArray();

        if (item.length === 0) {
            console.log('No unprocessed items found');
            await cleanup(mongoClient, queueManager);
            return;
        }

        const archiveItem = item[0];

        // Display item details
        console.log('');
        console.log('Found Archive Item:');
        console.log('-------------------');
        console.log(`  ID: ${archiveItem._id}`);
        console.log(`  Group ID: ${archiveItem.group_id}`);
        console.log(`  User: ${archiveItem.name} (${archiveItem.user_id})`);
        console.log(
            `  Created: ${new Date(archiveItem.created_at * 1000).toISOString()}`
        );
        console.log(`  System: ${archiveItem.system}`);
        console.log(
            `  Text: ${archiveItem.text ? archiveItem.text.substring(0, 100) + (archiveItem.text.length > 100 ? '...' : '') : '(no text)'}`
        );

        // Extract image URLs from attachments
        const imageUrls =
            archiveItem.raw?.attachments
                ?.filter((att: any) => att.type === 'image')
                ?.map((att: any) => att.url) || [];
        console.log(`  Images: ${imageUrls.length}`);
        if (imageUrls.length > 0) {
            imageUrls.forEach((url: string, i: number) => {
                console.log(
                    `    [${i + 1}] ${url.substring(0, 80)}${url.length > 80 ? '...' : ''}`
                );
            });
        }

        console.log('');

        if (isDryRun) {
            console.log('[DRY RUN] Would enqueue this item for processing');
            console.log('');
            console.log('Full raw data:');
            console.log(JSON.stringify(archiveItem.raw, null, 2));
        } else {
            // Enqueue the item
            console.log('Enqueuing item for ingestion...');
            await queueManager!.listings.add(
                archiveItem.group_id,
                archiveItem._id,
                collection
            );

            console.log('Item enqueued successfully!');

            // Get queue stats
            const stats = await queueManager!.getStatus();
            console.log('');
            console.log('Queue Status:');
            console.log(`  Waiting: ${stats.listings.waiting || 0}`);
            console.log(`  Active: ${stats.listings.active || 0}`);
            console.log(`  Completed: ${stats.listings.completed || 0}`);
            console.log(`  Failed: ${stats.listings.failed || 0}`);
        }
    } catch (error) {
        console.error('Error:', error);
        throw error;
    } finally {
        await cleanup(mongoClient, queueManager);
    }

    console.log('');
    console.log('Done!');
}

async function cleanup(
    mongoClient: MongoClient,
    queueManager: IngestionQueueManager | null
) {
    if (queueManager) {
        await queueManager.closeAll();
    }
    await mongoClient.close();
}

main().catch((error) => {
    console.error('Fatal error:', error);
    process.exit(1);
});
