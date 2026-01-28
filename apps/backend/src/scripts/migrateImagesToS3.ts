#!/usr/bin/env tsx
/**
 * Migrate Images to S3 Script
 *
 * Migrates existing GroupMe CDN image URLs to optimized WebP images in S3.
 * - Downloads images from GroupMe CDN
 * - Compresses and converts to WebP format
 * - Uploads to S3 under jpegs/{userId}/ structure
 * - Generates CloudFront signed URLs (2-day expiration)
 * - Preserves original URLs in image_urls field
 * - Stores new CloudFront URLs in listing_img_urls field
 * - Logs failed uploads to failed_img_uploads collection
 *
 * Usage:
 *   tsx src/scripts/migrateImagesToS3.ts [options]
 *
 * Options:
 *   --batch-size=N      Number of listings to process at once (default: 10)
 *   --limit=N           Maximum number of listings to process (default: all)
 *   --dry-run           Preview changes without actually uploading
 *   --skip-listing=ID   Resume from a specific listing ID
 *   --user-id=ID        Only process listings from specific user
 *
 * Examples:
 *   # Migrate all listings in batches of 10
 *   tsx src/scripts/migrateImagesToS3.ts
 *
 *   # Dry run to preview first 50 listings
 *   tsx src/scripts/migrateImagesToS3.ts --limit=50 --dry-run
 *
 *   # Resume from specific listing
 *   tsx src/scripts/migrateImagesToS3.ts --skip-listing=gm:12345:67890
 *
 *   # Process only one user's listings
 *   tsx src/scripts/migrateImagesToS3.ts --user-id=54321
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

/**
 * Get boolean flag from CLI arguments
 */
const getFlag = (name: string): boolean => {
    return args.includes(`--${name}`);
};

/**
 * Get numeric argument from CLI
 */
const getArg = (name: string, defaultValue: number): number => {
    const arg = args.find((a) => a.startsWith(`--${name}=`));
    if (arg) {
        const value = parseInt(arg.split('=')[1], 10);
        return isNaN(value) ? defaultValue : value;
    }
    return defaultValue;
};

/**
 * Get string argument from CLI
 */
const getStringArg = (name: string): string | null => {
    const arg = args.find((a) => a.startsWith(`--${name}=`));
    if (arg) {
        return arg.split('=')[1];
    }
    return null;
};

const BATCH_SIZE = getArg('batch-size', 10);
const LIMIT = getArg('limit', 0); // 0 = no limit
const DRY_RUN = getFlag('dry-run');
const SKIP_LISTING_ID = getStringArg('skip-listing');
const USER_ID_FILTER = getStringArg('user-id');

// ==================== Types ====================

interface ListingDocument {
    _id: string;
    user_id: string;
    user_name: string;
    image_urls: string[]; // Original GroupMe URLs
    listing_img_urls?: string[]; // CloudFront signed URLs (new field)
    listing_img_s3_keys?: string[]; // S3 keys for URL regeneration
    status: 'active' | 'archived' | 'deleted';
}

interface MigrationStats {
    total: number;
    processed: number;
    successful: number;
    failed: number;
    skipped: number;
    imagesUploaded: number;
}

// ==================== Main Function ====================

/**
 * Main migration function
 */
async function main() {
    console.log('Image Migration to S3');
    console.log('=====================');
    console.log(`Batch size: ${BATCH_SIZE}`);
    console.log(`Limit: ${LIMIT === 0 ? 'No limit' : LIMIT}`);
    console.log(`Dry run: ${DRY_RUN ? 'YES' : 'NO'}`);
    if (SKIP_LISTING_ID) {
        console.log(`Resuming from: ${SKIP_LISTING_ID}`);
    }
    if (USER_ID_FILTER) {
        console.log(`User filter: ${USER_ID_FILTER}`);
    }
    console.log('');

    // Connect to MongoDB
    const mongoClient = new MongoClient(config.MONGO_URL);
    await mongoClient.connect();
    console.log('✓ Connected to MongoDB');

    const db = mongoClient.db(config.MONGODB_DB_NAME);
    const listingsCollection = db.collection<ListingDocument>('listings');
    const failedUploadsCollection =
        db.collection<FailedImageUpload>('failed_img_uploads');

    const stats: MigrationStats = {
        total: 0,
        processed: 0,
        successful: 0,
        failed: 0,
        skipped: 0,
        imagesUploaded: 0,
    };

    try {
        // Build query filter
        const filter: Record<string, unknown> = {
            image_urls: { $exists: true, $ne: [] }, // Has images
            listing_img_urls: { $exists: false }, // Not migrated yet
        };

        if (USER_ID_FILTER) {
            filter.user_id = USER_ID_FILTER;
        }

        if (SKIP_LISTING_ID) {
            filter._id = { $gt: SKIP_LISTING_ID };
        }

        // Count total listings to process
        stats.total = await listingsCollection.countDocuments(filter);
        console.log(`Found ${stats.total} listings to process\n`);

        if (stats.total === 0) {
            console.log('No listings to process. Exiting.');
            return;
        }

        // Process in batches
        const cursor = listingsCollection
            .find(filter)
            .sort({ _id: 1 })
            .limit(LIMIT === 0 ? stats.total : LIMIT);

        let batch: ListingDocument[] = [];

        for await (const listing of cursor) {
            batch.push(listing);

            if (batch.length >= BATCH_SIZE) {
                await processBatch(
                    batch,
                    listingsCollection,
                    failedUploadsCollection,
                    stats,
                    DRY_RUN
                );
                batch = [];
            }
        }

        // Process remaining listings
        if (batch.length > 0) {
            await processBatch(
                batch,
                listingsCollection,
                failedUploadsCollection,
                stats,
                DRY_RUN
            );
        }

        // Print final stats
        console.log('\n=====================');
        console.log('Migration Complete');
        console.log('=====================');
        console.log(`Total listings: ${stats.total}`);
        console.log(`Processed: ${stats.processed}`);
        console.log(`Successful: ${stats.successful}`);
        console.log(`Failed: ${stats.failed}`);
        console.log(`Skipped: ${stats.skipped}`);
        console.log(`Images uploaded: ${stats.imagesUploaded}`);
        console.log('');

        if (stats.failed > 0) {
            console.log(
                `⚠️  ${stats.failed} listings failed. Check failed_img_uploads collection.`
            );
        }
    } finally {
        await mongoClient.close();
        console.log('✓ Disconnected from MongoDB');
    }
}

/**
 * Process a batch of listings
 */
async function processBatch(
    batch: ListingDocument[],
    listingsCollection: Collection<ListingDocument>,
    failedUploadsCollection: Collection<FailedImageUpload>,
    stats: MigrationStats,
    dryRun: boolean
): Promise<void> {
    console.log(`\nProcessing batch of ${batch.length} listings...`);

    for (const listing of batch) {
        stats.processed++;

        try {
            // Skip if already has listing_img_urls (shouldn't happen due to filter)
            if (
                listing.listing_img_urls &&
                listing.listing_img_urls.length > 0
            ) {
                console.log(
                    `  [${stats.processed}/${stats.total}] SKIP: ${listing._id} (already migrated)`
                );
                stats.skipped++;
                continue;
            }

            // Skip if no images
            if (!listing.image_urls || listing.image_urls.length === 0) {
                console.log(
                    `  [${stats.processed}/${stats.total}] SKIP: ${listing._id} (no images)`
                );
                stats.skipped++;
                continue;
            }

            console.log(
                `  [${stats.processed}/${stats.total}] Processing: ${listing._id} (${listing.image_urls.length} images, user: ${listing.user_id})`
            );

            const cloudFrontUrls: string[] = [];
            const s3Keys: string[] = [];
            const failedUrls: Array<{ url: string; error: string }> = [];

            // Process each image
            for (let i = 0; i < listing.image_urls.length; i++) {
                const imageUrl = listing.image_urls[i];

                try {
                    if (dryRun) {
                        console.log(
                            `    [DRY RUN] Would upload: ${imageUrl} -> jpegs/${listing.user_id}/`
                        );
                        const dummyKey = `jpegs/${listing.user_id}/image_${i}.webp`;
                        s3Keys.push(dummyKey);
                        cloudFrontUrls.push(
                            `https://${config.AWS_CLOUDFRONT_DISTRIBUTION_DOMAIN}/${dummyKey}`
                        );
                    } else {
                        // Upload image to S3
                        const uploadResult = await uploadImageToS3({
                            userId: listing.user_id,
                            source: imageUrl,
                            filename: `listing_${listing._id.replace(/:/g, '_')}_${i}`,
                        });

                        // Generate CloudFront signed URL
                        const signedUrl = generateCloudFrontSignedUrl(
                            uploadResult.s3Key
                        );

                        s3Keys.push(uploadResult.s3Key);
                        cloudFrontUrls.push(signedUrl.url);
                        stats.imagesUploaded++;

                        console.log(
                            `    ✓ Uploaded: ${uploadResult.s3Key} (${(uploadResult.size / 1024).toFixed(1)}KB)`
                        );
                    }
                } catch (error) {
                    const errorMessage =
                        error instanceof Error ? error.message : String(error);
                    console.error(
                        `    ✗ Failed to upload image ${i + 1}: ${errorMessage}`
                    );
                    failedUrls.push({ url: imageUrl, error: errorMessage });
                }
            }

            // Update listing with CloudFront URLs and S3 keys if at least one succeeded
            if (cloudFrontUrls.length > 0 && !dryRun) {
                await listingsCollection.updateOne(
                    { _id: listing._id },
                    {
                        $set: {
                            listing_img_urls: cloudFrontUrls,
                            listing_img_s3_keys: s3Keys,
                            migration_completed_at: new Date().toISOString(),
                        },
                    }
                );
            }

            // Log failed uploads if any
            if (failedUrls.length > 0 && !dryRun) {
                for (let i = 0; i < failedUrls.length; i++) {
                    const failed = failedUrls[i];
                    await failedUploadsCollection.insertOne({
                        _id: `${listing._id}_img_${i}`,
                        listingId: listing._id,
                        originalUrl: failed.url,
                        error: failed.error,
                        failedAt: new Date().toISOString(),
                        userId: listing.user_id,
                    });
                }
            }

            // Mark as successful if all images uploaded
            if (cloudFrontUrls.length === listing.image_urls.length || dryRun) {
                stats.successful++;
                console.log(
                    `  ✓ Completed: ${listing._id} (${cloudFrontUrls.length}/${listing.image_urls.length} images)`
                );
            } else {
                stats.failed++;
                console.log(
                    `  ⚠️  Partial success: ${listing._id} (${cloudFrontUrls.length}/${listing.image_urls.length} images)`
                );
            }
        } catch (error) {
            stats.failed++;
            const errorMessage =
                error instanceof Error ? error.message : String(error);
            console.error(`  ✗ Failed: ${listing._id} - ${errorMessage}`);

            // Log entire listing failure
            if (!dryRun) {
                await failedUploadsCollection.insertOne({
                    _id: `${listing._id}_all`,
                    listingId: listing._id,
                    originalUrl: 'ALL_IMAGES',
                    error: errorMessage,
                    failedAt: new Date().toISOString(),
                    userId: listing.user_id,
                });
            }
        }
    }
}

// ==================== Execute ====================

main().catch((error) => {
    console.error('\n❌ Fatal error:', error);
    process.exit(1);
});
