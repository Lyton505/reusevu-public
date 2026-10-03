#!/usr/bin/env tsx
/**
 * Hide Duplicate Listings Script
 *
 * Hides listings that cross-post an earlier listing by the same seller, for
 * duplicates created before the ingestion worker learned to skip them. The
 * matching rules are the worker's (see utils/listingDuplicates.ts): same
 * seller, within the duplicate window, and either the same message text, or
 * the same price along with the same title or a near-identical first photo.
 * The earliest post is kept.
 *
 * Photos are hashed only for listings that share a seller and price with
 * another listing, since a photo never matches on its own. Hashes are read
 * from the listing when present, otherwise computed from the first S3 image
 * and, with --execute, saved so the ingestion worker can match against them.
 *
 * Duplicates are hidden rather than deleted, so this is reversible:
 * - `hide: true` removes them from both feeds and both detail endpoints
 * - `status: 'inactive'` removes them from favorites and seller pages, and
 *   keeps a full search reindex from bringing them back
 * - `duplicate_of` records which listing each one copies
 * Each hidden listing is also removed from the search index.
 *
 * Only currently visible listings are considered, so items already hidden by
 * moderation or past the age cutoff are left alone.
 *
 * Usage:
 *   tsx src/scripts/hideDuplicateListings.ts [--execute]
 *
 * Defaults to a dry run (prints the duplicates it found). Pass --execute to
 * write.
 */

import { MongoClient, type ObjectId } from 'mongodb';
import process from 'process';

import { config } from '../config/env.js';
import { generateCloudFrontSignedUrl } from '../services/s3.js';
import { fetchImageHash } from '../utils/imageHash.js';
import { getListingAgeCutoffSeconds } from '../utils/listingAge.js';
import {
    pairDuplicates,
    selectImageMatchCandidates,
    type DuplicateCandidate,
} from '../utils/listingDuplicates.js';
import { closeRedisConnection } from '../workers/queues/groupme.js';
import { SearchQueueManager } from '../workers/queues/searchIndex.js';

// ==================== Configuration ====================

const isExecute = process.argv.slice(2).includes('--execute');

/**
 * The hide reason recorded on suppressed duplicates, distinct from the
 * Discord moderation reasons so these are easy to find and reverse.
 */
const HIDE_REASON = 'duplicate';

/**
 * Images downloaded at once while hashing, to stay polite to CloudFront.
 */
const HASH_CONCURRENCY = 8;

/**
 * A visible listing as read for duplicate matching. Older listings use
 * ObjectId keys and newer ones use string keys.
 */
type ListingRow = DuplicateCandidate & {
    _id: ObjectId | string;
    source_id?: string;
    group_id?: string;
    listing_img_s3_keys?: string[];
    image_urls?: string[];
};

/**
 * Picks a fetchable URL for a listing's first photo, preferring the S3 copy
 * since GroupMe image links are not guaranteed to last.
 *
 * @param {ListingRow} listing - Listing to find a photo for.
 * @returns {string | null} A URL, or null if the listing has no photo.
 */
function firstImageUrl(listing: ListingRow): string | null {
    const s3Key = listing.listing_img_s3_keys?.[0];
    if (s3Key) {
        return generateCloudFrontSignedUrl(s3Key).url;
    }

    return listing.image_urls?.[0] ?? null;
}

/**
 * Fills in image_hash on every listing that lacks one, in place.
 *
 * Listings whose photo cannot be fetched or decoded are left without a hash
 * and reported, so they can still match on text or title.
 *
 * @param {ListingRow[]} listings - Listings to hash.
 * @returns {Promise<ListingRow[]>} The listings that gained a hash.
 */
async function hashMissingImages(
    listings: ListingRow[]
): Promise<ListingRow[]> {
    const pending = listings.filter((listing) => !listing.image_hash);
    const hashed: ListingRow[] = [];

    for (let i = 0; i < pending.length; i += HASH_CONCURRENCY) {
        const batch = pending.slice(i, i + HASH_CONCURRENCY);

        await Promise.all(
            batch.map(async (listing) => {
                const url = firstImageUrl(listing);
                if (!url) return;

                try {
                    listing.image_hash = await fetchImageHash(url);
                    hashed.push(listing);
                } catch (error) {
                    console.warn(
                        `  Could not hash ${String(listing._id)}: ${(error as Error).message}`
                    );
                }
            })
        );
    }

    return hashed;
}

// ==================== Main ====================

/**
 * Finds duplicate listings and, with --execute, hides them.
 *
 * @returns {Promise<void>} Resolves once the run completes and connections
 *   are closed.
 */
async function main(): Promise<void> {
    console.log('Hide Duplicate Listings');
    console.log('=======================');
    console.log(`Mode: ${isExecute ? 'EXECUTE (will write)' : 'DRY RUN'}`);
    console.log('');

    console.log('Connecting to MongoDB...');
    const mongoClient = new MongoClient(config.MONGO_URL);
    await mongoClient.connect();

    let searchQueues: SearchQueueManager | null = null;

    try {
        const listings = mongoClient
            .db(config.MONGODB_DB_NAME)
            .collection<ListingRow>('listings');

        const visible = await listings
            .find(
                {
                    user_id: { $type: 'string' },
                    status: 'active',
                    hide: { $ne: true },
                    created_at: { $gte: getListingAgeCutoffSeconds() },
                },
                {
                    projection: {
                        _id: 1,
                        source_id: 1,
                        group_id: 1,
                        user_id: 1,
                        created_at: 1,
                        title: 1,
                        price: 1,
                        original_text: 1,
                        image_hash: 1,
                        listing_img_s3_keys: 1,
                        image_urls: 1,
                    },
                }
            )
            .toArray();

        console.log(`Visible listings scanned: ${visible.length}`);

        const imageCandidates = selectImageMatchCandidates(visible);
        console.log(
            `Hashing photos for ${imageCandidates.length} listing(s) that share a seller and price...`
        );
        const newlyHashed = await hashMissingImages(imageCandidates);
        console.log(`Computed ${newlyHashed.length} new photo hash(es).`);
        console.log('');

        const pairs = pairDuplicates(visible);

        const byMatch = { text: 0, title: 0, image: 0 };
        for (const { match } of pairs) byMatch[match]++;

        console.log(
            `Duplicates found: ${pairs.length} ` +
                `(text ${byMatch.text}, title ${byMatch.title}, photo ${byMatch.image})`
        );
        console.log('');

        for (const { duplicate, original, match } of pairs) {
            console.log(
                `  [${match}] ${String(duplicate._id)} (group ${duplicate.group_id}) ` +
                    `duplicates ${String(original._id)} (group ${original.group_id})`
            );
            console.log(
                `      kept:   "${original.title}" $${original.price ?? 'n/a'}`
            );
            console.log(
                `      hidden: "${duplicate.title}" $${duplicate.price ?? 'n/a'}`
            );
        }
        console.log('');

        if (!isExecute) {
            console.log(
                'Dry run: no changes written. Pass --execute to apply.'
            );
            return;
        }

        for (const listing of newlyHashed) {
            await listings.updateOne(
                { _id: listing._id },
                { $set: { image_hash: listing.image_hash } }
            );
        }
        console.log(`Saved ${newlyHashed.length} photo hash(es).`);

        if (pairs.length === 0) {
            console.log('Nothing to hide.');
            return;
        }

        searchQueues = new SearchQueueManager(config.REDIS_URL);
        let hidden = 0;

        for (const { duplicate, original } of pairs) {
            const result = await listings.updateOne(
                { _id: duplicate._id, hide: { $ne: true } },
                {
                    $set: {
                        hide: true,
                        hideReason: HIDE_REASON,
                        hiddenAt: new Date(),
                        status: 'inactive',
                        duplicate_of: String(original._id),
                    },
                }
            );
            hidden += result.modifiedCount;

            // Search documents are keyed by source_id, not the Mongo _id.
            if (duplicate.source_id) {
                await searchQueues.delete.add(duplicate.source_id);
            }
        }

        console.log(`Hid ${hidden} listing(s) and queued search removals.`);
    } finally {
        if (searchQueues) {
            await searchQueues.closeAll();
            await closeRedisConnection();
        }
        await mongoClient.close();
        console.log('MongoDB connection closed');
    }
}

main().catch((error) => {
    console.error('Fatal error:', error);
    process.exit(1);
});
