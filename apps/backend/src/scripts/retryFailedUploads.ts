#!/usr/bin/env tsx
/**
 * Retry Failed Image Uploads Script
 *
 * Retries image uploads that failed during the initial migration.
 * Reads from the failed_img_uploads collection and attempts to re-upload.
 *
 * Usage:
 *   tsx src/scripts/retryFailedUploads.ts [options]
 *
 * Options:
 *   --batch-size=N      Number of failed uploads to retry at once (default: 5)
 *   --limit=N           Maximum number of failures to retry (default: all)
 *   --dry-run           Preview what would be retried without uploading
 *   --listing-id=ID     Only retry failures for specific listing
 *   --user-id=ID        Only retry failures for specific user
 *   --delete-on-success Delete from failed_img_uploads after successful retry (default: true)
 *
 * Examples:
 *   # Retry all failed uploads
 *   tsx src/scripts/retryFailedUploads.ts
 *
 *   # Dry run first 10 failures
 *   tsx src/scripts/retryFailedUploads.ts --limit=10 --dry-run
 *
 *   # Retry failures for specific listing
 *   tsx src/scripts/retryFailedUploads.ts --listing-id=gm:12345:67890
 */

import { MongoClient, Collection } from 'mongodb';
import process from 'process';
import { config } from '../config/env.js';
import {
    uploadImageToS3,
    generateCloudFrontSignedUrl,
} from '../services/s3.js';
import type { FailedImageUpload } from '../types/s3.js';

// ==================== Configuration ====================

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

const getStringArg = (name: string): string | null => {
    const arg = args.find((a) => a.startsWith(`--${name}=`));
    return arg ? arg.split('=')[1] : null;
};

const BATCH_SIZE = getArg('batch-size', 5);
const LIMIT = getArg('limit', 0);
const DRY_RUN = getFlag('dry-run');
const LISTING_ID_FILTER = getStringArg('listing-id');
const USER_ID_FILTER = getStringArg('user-id');
const DELETE_ON_SUCCESS = !getFlag('no-delete');

// ==================== Types ====================

interface ListingDocument {
    _id: string;
    user_id: string;
    listing_img_urls?: string[];
    listing_img_s3_keys?: string[];
}

interface RetryStats {
    total: number;
    processed: number;
    successful: number;
    failed: number;
}

// ==================== Main Function ====================

async function main() {
    console.log('Retry Failed Image Uploads');
    console.log('===========================');
    console.log(`Batch size: ${BATCH_SIZE}`);
    console.log(`Limit: ${LIMIT === 0 ? 'No limit' : LIMIT}`);
    console.log(`Dry run: ${DRY_RUN ? 'YES' : 'NO'}`);
    console.log(`Delete on success: ${DELETE_ON_SUCCESS ? 'YES' : 'NO'}`);
    if (LISTING_ID_FILTER) console.log(`Listing filter: ${LISTING_ID_FILTER}`);
    if (USER_ID_FILTER) console.log(`User filter: ${USER_ID_FILTER}`);
    console.log('');

    const mongoClient = new MongoClient(config.MONGO_URL);
    await mongoClient.connect();
    console.log('✓ Connected to MongoDB');

    const db = mongoClient.db(config.MONGODB_DB_NAME);
    const listingsCollection = db.collection<ListingDocument>('listings');
    const failedUploadsCollection =
        db.collection<FailedImageUpload>('failed_img_uploads');

    const stats: RetryStats = {
        total: 0,
        processed: 0,
        successful: 0,
        failed: 0,
    };

    try {
        // Build filter
        const filter: Record<string, unknown> = {};
        if (LISTING_ID_FILTER) filter.listingId = LISTING_ID_FILTER;
        if (USER_ID_FILTER) filter.userId = USER_ID_FILTER;

        stats.total = await failedUploadsCollection.countDocuments(filter);
        console.log(`Found ${stats.total} failed uploads to retry\n`);

        if (stats.total === 0) {
            console.log('No failed uploads to retry. Exiting.');
            return;
        }

        // Group failures by listing ID
        const failuresByListing = new Map<string, FailedImageUpload[]>();

        const cursor = failedUploadsCollection
            .find(filter)
            .limit(LIMIT === 0 ? stats.total : LIMIT);

        for await (const failure of cursor) {
            if (!failuresByListing.has(failure.listingId)) {
                failuresByListing.set(failure.listingId, []);
            }
            failuresByListing.get(failure.listingId)!.push(failure);
        }

        console.log(`Processing ${failuresByListing.size} unique listings\n`);

        // Process each listing
        for (const [listingId, failures] of failuresByListing) {
            await retryListingImages(
                listingId,
                failures,
                listingsCollection,
                failedUploadsCollection,
                stats,
                DRY_RUN
            );
        }

        // Print final stats
        console.log('\n===========================');
        console.log('Retry Complete');
        console.log('===========================');
        console.log(`Total failures: ${stats.total}`);
        console.log(`Processed: ${stats.processed}`);
        console.log(`Successful: ${stats.successful}`);
        console.log(`Still failed: ${stats.failed}`);
        console.log('');
    } finally {
        await mongoClient.close();
        console.log('✓ Disconnected from MongoDB');
    }
}

/**
 * Retry uploading images for a specific listing
 */
async function retryListingImages(
    listingId: string,
    failures: FailedImageUpload[],
    listingsCollection: Collection<ListingDocument>,
    failedUploadsCollection: Collection<FailedImageUpload>,
    stats: RetryStats,
    dryRun: boolean
): Promise<void> {
    console.log(
        `\nRetrying listing: ${listingId} (${failures.length} failed images)`
    );

    // Get the listing
    const listing = await listingsCollection.findOne({ _id: listingId });
    if (!listing) {
        console.log(`  ✗ Listing not found: ${listingId}`);
        stats.processed += failures.length;
        stats.failed += failures.length;
        return;
    }

    const newUrls: string[] = [];
    const newS3Keys: string[] = [];
    const successfulFailureIds: string[] = [];
    const stillFailed: FailedImageUpload[] = [];

    for (const failure of failures) {
        stats.processed++;

        try {
            if (dryRun) {
                console.log(`  [DRY RUN] Would retry: ${failure.originalUrl}`);
                stats.successful++;
                continue;
            }

            // Upload image
            const uploadResult = await uploadImageToS3({
                userId: listing.user_id,
                source: failure.originalUrl,
                filename: `retry_${Date.now()}`,
            });

            // Generate signed URL
            const signedUrl = generateCloudFrontSignedUrl(uploadResult.s3Key);

            newUrls.push(signedUrl.url);
            newS3Keys.push(uploadResult.s3Key);
            successfulFailureIds.push((failure as any)._id);
            stats.successful++;

            console.log(
                `  ✓ Uploaded: ${uploadResult.s3Key} (${(uploadResult.size / 1024).toFixed(1)}KB)`
            );
        } catch (error) {
            const errorMessage =
                error instanceof Error ? error.message : String(error);
            console.error(`  ✗ Still failed: ${errorMessage}`);
            stats.failed++;

            // Update failure record with new attempt
            stillFailed.push({
                ...failure,
                error: `Retry failed: ${errorMessage}`,
                failedAt: new Date().toISOString(),
            });
        }
    }

    // Update listing if any succeeded
    if (newUrls.length > 0 && !dryRun) {
        const currentUrls = listing.listing_img_urls || [];
        const currentKeys = listing.listing_img_s3_keys || [];

        await listingsCollection.updateOne(
            { _id: listingId },
            {
                $set: {
                    listing_img_urls: [...currentUrls, ...newUrls],
                    listing_img_s3_keys: [...currentKeys, ...newS3Keys],
                    last_retry_at: new Date().toISOString(),
                },
            }
        );

        // Delete successful failures from collection
        if (DELETE_ON_SUCCESS && successfulFailureIds.length > 0) {
            await failedUploadsCollection.deleteMany({
                _id: { $in: successfulFailureIds },
            });
        }

        console.log(`  ✓ Updated listing with ${newUrls.length} new images`);
    }

    // Update still-failed records
    if (stillFailed.length > 0 && !dryRun) {
        for (const failed of stillFailed) {
            await failedUploadsCollection.updateOne(
                {
                    listingId: failed.listingId,
                    originalUrl: failed.originalUrl,
                },
                { $set: failed },
                { upsert: true }
            );
        }
    }
}

// ==================== Execute ====================

main().catch((error) => {
    console.error('\n❌ Fatal error:', error);
    process.exit(1);
});
