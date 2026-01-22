#!/usr/bin/env tsx
/**
 * Test CloudFront URLs Script
 *
 * Retrieves a listing from the listings collection and displays its CloudFront URLs
 * for testing purposes.
 *
 * Usage:
 *   tsx src/scripts/testCloudFront.ts [options]
 *
 * Options:
 *   --listing-id=ID     Test specific listing by ID
 *   --user-id=ID        Get a listing from specific user
 *   --random            Get a random listing (default)
 *
 * Examples:
 *   # Get a random listing with CloudFront URLs
 *   tsx src/scripts/testCloudFront.ts
 *
 *   # Test specific listing
 *   tsx src/scripts/testCloudFront.ts --listing-id=gm:12345:67890
 *
 *   # Get a listing from specific user
 *   tsx src/scripts/testCloudFront.ts --user-id=54321
 */

import { MongoClient } from 'mongodb';
import process from 'process';
import { config } from '../config/env.js';

// ==================== Configuration ====================

const args = process.argv.slice(2);

/**
 * Get string argument from CLI
 */
const getStringArg = (name: string): string | null => {
    const arg = args.find((a) => a.startsWith(`--${name}=`));
    return arg ? arg.split('=')[1] : null;
};

/**
 * Get boolean flag from CLI
 */
const getFlag = (name: string): boolean => args.includes(`--${name}`);

const LISTING_ID = getStringArg('listing-id');
const USER_ID = getStringArg('user-id');
const RANDOM = getFlag('random') || (!LISTING_ID && !USER_ID);

// ==================== Types ====================

interface ListingDocument {
    _id: string;
    user_id: string;
    user_name: string;
    title: string;
    description: string;
    price: number | null;
    image_urls: string[]; // Original GroupMe URLs
    listing_img_urls?: string[]; // CloudFront signed URLs
    listing_img_s3_keys?: string[]; // S3 keys
    last_url_refresh?: string;
    created_at: number;
    status: 'active' | 'archived' | 'deleted';
}

// ==================== Main Function ====================

/**
 * Main test function
 */
async function main() {
    console.log('Test CloudFront URLs');
    console.log('====================');
    if (LISTING_ID) {
        console.log(`Listing ID: ${LISTING_ID}`);
    } else if (USER_ID) {
        console.log(`User ID: ${USER_ID}`);
    } else {
        console.log('Mode: Random listing');
    }
    console.log('');

    // Connect to MongoDB
    const mongoClient = new MongoClient(config.MONGO_URL);
    await mongoClient.connect();
    console.log('✓ Connected to MongoDB');

    const db = mongoClient.db(config.MONGODB_DB_NAME);
    const listingsCollection = db.collection<ListingDocument>('listings');

    try {
        // Build query filter
        const filter: Record<string, unknown> = {
            listing_img_urls: { $exists: true, $ne: [] },
            listing_img_s3_keys: { $exists: true, $ne: [] },
        };

        if (LISTING_ID) {
            filter._id = LISTING_ID;
        } else if (USER_ID) {
            filter.user_id = USER_ID;
        }

        // Fetch listing
        let listing: ListingDocument | null;
        if (RANDOM) {
            // Get a random listing
            const count = await listingsCollection.countDocuments(filter);
            if (count === 0) {
                console.error('\n❌ No listings found with CloudFront URLs');
                process.exit(1);
            }

            const randomSkip = Math.floor(Math.random() * count);
            listing = await listingsCollection
                .find(filter)
                .skip(randomSkip)
                .limit(1)
                .toArray()
                .then((docs) => docs[0] || null);
        } else {
            // Get specific listing
            listing = await listingsCollection.findOne(filter);
        }

        if (!listing) {
            console.error('\n❌ No listing found matching the criteria');
            process.exit(1);
        }

        // Display listing information
        console.log('\n📦 Listing Details');
        console.log('==================');
        console.log(`ID: ${listing._id}`);
        console.log(`Title: ${listing.title}`);
        console.log(`Price: $${listing.price || 'N/A'}`);
        console.log(`User: ${listing.user_name} (${listing.user_id})`);
        console.log(`Status: ${listing.status}`);
        console.log(
            `Created: ${new Date(listing.created_at * 1000).toLocaleString()}`
        );
        if (listing.last_url_refresh) {
            console.log(
                `Last URL Refresh: ${new Date(listing.last_url_refresh).toLocaleString()}`
            );
        }

        // Display URLs
        console.log('\n🔗 CloudFront URLs');
        console.log('==================');
        if (listing.listing_img_urls && listing.listing_img_urls.length > 0) {
            listing.listing_img_urls.forEach((url, index) => {
                console.log(`\n[Image ${index + 1}]`);
                console.log(`URL: ${url}`);
                if (listing.listing_img_s3_keys?.[index]) {
                    console.log(
                        `S3 Key: ${listing.listing_img_s3_keys[index]}`
                    );
                }
            });
        } else {
            console.log('No CloudFront URLs found');
        }

        // Display original URLs
        console.log('\n📷 Original URLs');
        console.log('================');
        if (listing.image_urls && listing.image_urls.length > 0) {
            listing.image_urls.forEach((url, index) => {
                console.log(`[${index + 1}] ${url}`);
            });
        } else {
            console.log('No original URLs found');
        }

        // URL testing suggestions
        console.log('\n💡 Testing Suggestions');
        console.log('======================');
        console.log('1. Copy a CloudFront URL and paste it in your browser');
        console.log('2. Check if the image loads correctly');
        console.log('3. Compare with the original URL to verify quality');
        if (listing.last_url_refresh) {
            const refreshDate = new Date(listing.last_url_refresh);
            const expiryDate = new Date(
                refreshDate.getTime() + 2 * 24 * 60 * 60 * 1000
            );
            const now = new Date();
            const hoursUntilExpiry = Math.floor(
                (expiryDate.getTime() - now.getTime()) / (1000 * 60 * 60)
            );

            if (hoursUntilExpiry > 0) {
                console.log(
                    `4. URLs will expire in ~${hoursUntilExpiry} hours`
                );
            } else {
                console.log(
                    '⚠️  Warning: URLs may have expired. Run refreshCloudFrontUrls.ts'
                );
            }
        }
    } catch (error) {
        console.error('\n❌ Error:', error);
        throw error;
    } finally {
        await mongoClient.close();
        console.log('\n✓ Disconnected from MongoDB');
    }
}

// ==================== Execute ====================

main().catch((error) => {
    console.error('\n❌ Fatal error:', error);
    process.exit(1);
});
