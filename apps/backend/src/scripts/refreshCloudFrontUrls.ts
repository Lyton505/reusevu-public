#!/usr/bin/env tsx
/**
 * Refresh CloudFront Signed URLs Script
 *
 * Regenerates expired CloudFront signed URLs from stored S3 keys.
 * CloudFront signed URLs expire after 2 days, so this script can be run
 * periodically or on-demand to refresh URLs before they expire.
 *
 * Usage:
 *   tsx src/scripts/refreshCloudFrontUrls.ts [options]
 *
 * Options:
 *   --batch-size=N      Number of listings to process at once (default: 50)
 *   --limit=N           Maximum number of listings to refresh (default: all)
 *   --dry-run           Preview what would be updated
 *   --listing-id=ID     Only refresh specific listing
 *   --user-id=ID        Only refresh listings for specific user
 *   --force             Refresh all URLs, even if not expired
 *
 * Examples:
 *   # Refresh all expired URLs
 *   tsx src/scripts/refreshCloudFrontUrls.ts
 *
 *   # Dry run to preview
 *   tsx src/scripts/refreshCloudFrontUrls.ts --dry-run
 *
 *   # Force refresh all URLs for a user
 *   tsx src/scripts/refreshCloudFrontUrls.ts --user-id=12345 --force
 *
 *   # Refresh specific listing
 *   tsx src/scripts/refreshCloudFrontUrls.ts --listing-id=gm:12345:67890
 */

import { MongoClient } from 'mongodb';
import process from 'process';
import { config } from '../config/env.js';
import { generateCloudFrontSignedUrl } from '../services/s3.js';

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

const BATCH_SIZE = getArg('batch-size', 50);
const LIMIT = getArg('limit', 0);
const DRY_RUN = getFlag('dry-run');
const FORCE = getFlag('force');
const LISTING_ID_FILTER = getStringArg('listing-id');
const USER_ID_FILTER = getStringArg('user-id');

// ==================== Types ====================

interface ListingDocument {
    _id: string;
    user_id: string;
    listing_img_urls?: string[];
    listing_img_s3_keys?: string[];
    last_url_refresh?: string;
}

interface RefreshStats {
    total: number;
    processed: number;
    refreshed: number;
    skipped: number;
}

// ==================== Main Function ====================

/**
 * Main refresh function
 */
async function main() {
    console.log('Refresh CloudFront Signed URLs');
    console.log('==============================');
    console.log(`Batch size: ${BATCH_SIZE}`);
    console.log(`Limit: ${LIMIT === 0 ? 'No limit' : LIMIT}`);
    console.log(`Dry run: ${DRY_RUN ? 'YES' : 'NO'}`);
    console.log(`Force refresh: ${FORCE ? 'YES' : 'NO'}`);
    if (LISTING_ID_FILTER) console.log(`Listing filter: ${LISTING_ID_FILTER}`);
    if (USER_ID_FILTER) console.log(`User filter: ${USER_ID_FILTER}`);
    console.log('');

    const mongoClient = new MongoClient(config.MONGO_URL);
    await mongoClient.connect();
    console.log('✓ Connected to MongoDB');

    const db = mongoClient.db(config.MONGODB_DB_NAME);
    const listingsCollection = db.collection<ListingDocument>('listings');

    const stats: RefreshStats = {
        total: 0,
        processed: 0,
        refreshed: 0,
        skipped: 0,
    };

    try {
        // Build filter
        const filter: Record<string, unknown> = {
            listing_img_s3_keys: { $exists: true, $ne: [] },
        };

        if (LISTING_ID_FILTER) {
            filter._id = LISTING_ID_FILTER;
        }
        if (USER_ID_FILTER) {
            filter.user_id = USER_ID_FILTER;
        }

        // If not forcing, only refresh URLs that are about to expire (within 12 hours)
        if (!FORCE) {
            const twelveHoursAgo = new Date(
                Date.now() - 12 * 60 * 60 * 1000
            ).toISOString();
            filter.$or = [
                { last_url_refresh: { $exists: false } },
                { last_url_refresh: { $lt: twelveHoursAgo } },
            ];
        }

        stats.total = await listingsCollection.countDocuments(filter);
        console.log(`Found ${stats.total} listings to refresh\n`);

        if (stats.total === 0) {
            console.log('No listings need URL refresh. Exiting.');
            return;
        }

        // Process in batches
        const cursor = listingsCollection
            .find(filter)
            .sort({ last_url_refresh: 1 })
            .limit(LIMIT === 0 ? stats.total : LIMIT);

        let batch: ListingDocument[] = [];

        for await (const listing of cursor) {
            batch.push(listing);

            if (batch.length >= BATCH_SIZE) {
                await processBatch(batch, listingsCollection, stats, DRY_RUN);
                batch = [];
            }
        }

        // Process remaining
        if (batch.length > 0) {
            await processBatch(batch, listingsCollection, stats, DRY_RUN);
        }

        // Print final stats
        console.log('\n==============================');
        console.log('Refresh Complete');
        console.log('==============================');
        console.log(`Total listings: ${stats.total}`);
        console.log(`Processed: ${stats.processed}`);
        console.log(`Refreshed: ${stats.refreshed}`);
        console.log(`Skipped: ${stats.skipped}`);
        console.log('');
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
    listingsCollection: MongoClient['db']['collection'],
    stats: RefreshStats,
    dryRun: boolean
): Promise<void> {
    console.log(`\nProcessing batch of ${batch.length} listings...`);

    for (const listing of batch) {
        stats.processed++;

        try {
            // Skip if no S3 keys
            if (
                !listing.listing_img_s3_keys ||
                listing.listing_img_s3_keys.length === 0
            ) {
                console.log(
                    `  [${stats.processed}/${stats.total}] SKIP: ${listing._id} (no S3 keys)`
                );
                stats.skipped++;
                continue;
            }

            console.log(
                `  [${stats.processed}/${stats.total}] Refreshing: ${listing._id} (${listing.listing_img_s3_keys.length} images)`
            );

            // Generate new signed URLs for all S3 keys
            const newSignedUrls = listing.listing_img_s3_keys.map((s3Key) => {
                const signedUrl = generateCloudFrontSignedUrl(s3Key);
                return signedUrl.url;
            });

            if (dryRun) {
                console.log(
                    `  [DRY RUN] Would update ${newSignedUrls.length} URLs`
                );
            } else {
                // Update listing with new URLs
                await listingsCollection.updateOne(
                    { _id: listing._id },
                    {
                        $set: {
                            listing_img_urls: newSignedUrls,
                            last_url_refresh: new Date().toISOString(),
                        },
                    }
                );

                console.log(
                    `  ✓ Refreshed ${newSignedUrls.length} URLs (valid for 2 days)`
                );
            }

            stats.refreshed++;
        } catch (error) {
            const errorMessage =
                error instanceof Error ? error.message : String(error);
            console.error(
                `  ✗ Failed to refresh ${listing._id}: ${errorMessage}`
            );
        }
    }
}

// ==================== Execute ====================

main().catch((error) => {
    console.error('\n❌ Fatal error:', error);
    process.exit(1);
});
