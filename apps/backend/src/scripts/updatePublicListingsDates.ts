#!/usr/bin/env tsx
/**
 * Update Public Listings Created At Times
 *
 * This script updates the created_at field for documents in the public_listings collection.
 * For documents where the created_at date is older than the current date,
 * it adds a random number of days (1-10) to make the dates appear more recent and realistic.
 *
 * Usage:
 *   tsx src/scripts/updatePublicListingsDates.ts [options]
 *
 * Options:
 *   --dry-run              Preview changes without updating database
 *   --limit=<number>       Limit the number of documents to process (default: all)
 *   --batch-size=<number>  Number of documents to process per batch (default: 100)
 *   --move-year            Add 1 year (365 days) to all timestamps instead of random days
 *   --subtract-random      Subtract a random number of days (1-10) from timestamps (cannot use with --move-year)
 *   --help                 Show this help message
 *
 * Examples:
 *   # Preview changes without updating
 *   tsx src/scripts/updatePublicListingsDates.ts --dry-run
 *
 *   # Update all documents
 *   tsx src/scripts/updatePublicListingsDates.ts
 *
 *   # Update only first 50 documents
 *   tsx src/scripts/updatePublicListingsDates.ts --limit=50
 *
 *   # Process in smaller batches
 *   tsx src/scripts/updatePublicListingsDates.ts --batch-size=50
 *
 *   # Subtract random days (1-10) to make listings appear older
 *   tsx src/scripts/updatePublicListingsDates.ts --subtract-random
 */

import { MongoClient, Db } from 'mongodb';
import process from 'process';

import { config } from '../config/env.js';
import type { PublicListingItem } from '../types/archive.js';

// ==================== Configuration ====================

const COLLECTION_NAME = 'public_listings';
const DAYS_TO_ADD_MIN = 1;
const DAYS_TO_ADD_MAX = 10;
const DEFAULT_BATCH_SIZE = 100;
const DAYS_IN_YEAR = 365;

const args = process.argv.slice(2);

const getFlag = (name: string): boolean => {
    return args.includes(`--${name}`);
};

const getArg = (name: string, defaultValue?: string): string | undefined => {
    const arg = args.find((a) => a.startsWith(`--${name}=`));
    if (arg) {
        return arg.split('=')[1];
    }
    return defaultValue;
};

const isDryRun = getFlag('dry-run');
const limit = getArg('limit') ? parseInt(getArg('limit')!, 10) : undefined;
const batchSize = getArg('batch-size')
    ? parseInt(getArg('batch-size')!, 10)
    : DEFAULT_BATCH_SIZE;
const showHelp = getFlag('help');
const moveYear = getFlag('move-year');
const subtractRandom = getFlag('subtract-random');

// Validate conflicting modes
if (moveYear && subtractRandom) {
    console.error(
        'Error: --move-year and --subtract-random cannot be used together.'
    );
    process.exit(1);
}

// ==================== Help Message ====================

if (showHelp) {
    console.log(`
Update Public Listings Created At Times
========================================

This script updates the created_at field for documents in the public_listings collection.
For documents where the created_at date is in the past, it adds a random number of days (1-10)
to make the dates appear more recent and realistic.

Usage:
  tsx src/scripts/updatePublicListingsDates.ts [options]

Options:
  --dry-run              Preview changes without updating database
  --limit=<number>       Limit the number of documents to process (default: all)
  --batch-size=<number>  Number of documents to process per batch (default: 100)
  --move-year            Add 1 year (365 days) to all timestamps instead of random days
  --subtract-random      Subtract a random number of days (1-10) from timestamps
  --help                 Show this help message

Examples:
  # Preview changes without updating
  tsx src/scripts/updatePublicListingsDates.ts --dry-run

  # Update all documents
  tsx src/scripts/updatePublicListingsDates.ts

  # Update only first 50 documents
  tsx src/scripts/updatePublicListingsDates.ts --limit=50

  # Process in smaller batches
  tsx src/scripts/updatePublicListingsDates.ts --batch-size=50

  # Move all dates forward by 1 year
  tsx src/scripts/updatePublicListingsDates.ts --move-year

  # Subtract random days (1-10) to make listings appear older
  tsx src/scripts/updatePublicListingsDates.ts --subtract-random
`);
    process.exit(0);
}

// ==================== Helper Functions ====================

/**
 * Generate a random number of days between min and max
 */
function getRandomDays(): number {
    return (
        Math.floor(Math.random() * (DAYS_TO_ADD_MAX - DAYS_TO_ADD_MIN + 1)) +
        DAYS_TO_ADD_MIN
    );
}

/**
 * Convert milliseconds to days for display
 */
function msToDays(ms: number): number {
    return Math.floor(ms / (1000 * 60 * 60 * 24));
}

/**
 * Format timestamp for display
 */
function formatDate(timestamp: number): string {
    return new Date(timestamp).toLocaleString();
}

// ==================== Main Function ====================

async function main() {
    console.log('Update Public Listings Created At Times');
    console.log('========================================\n');

    if (isDryRun) {
        console.log('[DRY RUN MODE] No changes will be made to the database\n');
    }

    // Connect to MongoDB
    console.log('Connecting to MongoDB...');
    const mongoClient = new MongoClient(config.MONGO_URL);
    await mongoClient.connect();
    const db = mongoClient.db(config.MONGODB_DB_NAME);
    console.log(`✓ Connected to database: ${config.MONGODB_DB_NAME}\n`);

    if (moveYear) {
        console.log('[MOVE YEAR MODE] Adding 365 days to all timestamps\n');
    } else if (subtractRandom) {
        console.log(
            '[SUBTRACT RANDOM MODE] Subtracting 1-10 random days from timestamps\n'
        );
    }

    try {
        const collection = db.collection<PublicListingItem>(COLLECTION_NAME);
        const now = Date.now();

        // Build query - only process documents where created_at is in the past
        // created_at is stored as Unix timestamp in milliseconds
        const query = {
            created_at: { $lt: now },
        };

        // Count total documents to process
        const totalCount = await collection.countDocuments(query);
        console.log(
            `Found ${totalCount} documents with created_at in the past`
        );

        if (totalCount === 0) {
            console.log('No documents need updating.');
            return;
        }

        // Apply limit if specified
        const documentsToProcess = limit
            ? Math.min(limit, totalCount)
            : totalCount;
        console.log(`Will process ${documentsToProcess} documents\n`);

        // Process in batches
        let processedCount = 0;
        let updatedCount = 0;
        let skippedCount = 0;

        while (processedCount < documentsToProcess) {
            const currentBatchSize = Math.min(
                batchSize,
                documentsToProcess - processedCount
            );

            // Fetch batch of documents
            const documents = await collection
                .find(query)
                .skip(processedCount)
                .limit(currentBatchSize)
                .toArray();

            if (documents.length === 0) {
                break;
            }

            console.log(
                `\nProcessing batch ${Math.floor(processedCount / batchSize) + 1} (${documents.length} documents)...`
            );

            // Process each document
            for (const doc of documents) {
                const daysDelta = moveYear ? DAYS_IN_YEAR : getRandomDays();
                const daysInMs = daysDelta * 24 * 60 * 60 * 1000;

                let newCreatedAt: number;
                let finalCreatedAt: number;

                if (subtractRandom) {
                    // Subtract days to make listings appear older
                    newCreatedAt = doc.created_at - daysInMs;
                    // Ensure we don't go below Unix epoch (Jan 1, 1970)
                    finalCreatedAt = Math.max(newCreatedAt, 0);
                } else {
                    // Add days to make listings appear newer
                    newCreatedAt = doc.created_at + daysInMs;
                    // Ensure the new date doesn't exceed current date
                    finalCreatedAt = Math.min(newCreatedAt, now - 1); // 1ms before now
                }

                const oldDate = new Date(doc.created_at);
                const newDate = new Date(finalCreatedAt);
                const daysDifference = Math.abs(
                    msToDays(finalCreatedAt - doc.created_at)
                );

                console.log(`\n  Document: ${doc._id}`);
                console.log(`    Title: ${doc.title}`);
                console.log(`    Old: ${formatDate(doc.created_at)}`);
                console.log(`    New: ${formatDate(finalCreatedAt)}`);
                if (subtractRandom) {
                    console.log(`    Subtracted: ${daysDifference} days`);
                } else {
                    console.log(
                        `    Added: ${daysDifference} days${moveYear ? ' (1 year)' : ''}`
                    );
                }

                if (!isDryRun) {
                    try {
                        await collection.updateOne(
                            { _id: doc._id },
                            { $set: { created_at: finalCreatedAt } }
                        );
                        console.log(`    ✓ Updated`);
                        updatedCount++;
                    } catch (error) {
                        console.error(`    ✗ Failed to update:`, error);
                        skippedCount++;
                    }
                } else {
                    console.log(`    [DRY RUN] Would update`);
                    updatedCount++;
                }
            }

            processedCount += documents.length;

            // Progress update
            const progress = (
                (processedCount / documentsToProcess) *
                100
            ).toFixed(1);
            console.log(
                `\n  Progress: ${processedCount}/${documentsToProcess} (${progress}%)`
            );
        }

        // Summary
        console.log(`\n${'='.repeat(50)}`);
        console.log('Summary');
        console.log(`${'='.repeat(50)}`);
        console.log(`Total documents found: ${totalCount}`);
        console.log(`Documents processed: ${processedCount}`);
        console.log(`Documents updated: ${updatedCount}`);
        if (skippedCount > 0) {
            console.log(`Documents skipped (errors): ${skippedCount}`);
        }

        if (isDryRun) {
            console.log(`\n[DRY RUN] No actual changes were made.`);
            console.log(`Run without --dry-run to apply changes.`);
        }
    } catch (error) {
        console.error('\n✗ Error:', error);
        throw error;
    } finally {
        await mongoClient.close();
        console.log('\nDisconnected from MongoDB');
    }

    console.log('\nDone!');
}

main().catch((error) => {
    console.error('\nFatal error:', error);
    process.exit(1);
});
