#!/usr/bin/env tsx
/**
 * Get Top Sellers Stats Script
 *
 * This script queries the listings collection for a specific GroupMe group
 * and displays the top 10 sellers by number of listings.
 *
 * Usage:
 *   tsx src/scripts/getTopSellers.ts
 *
 * The script will prompt for a group_id and display results.
 */

import { MongoClient } from 'mongodb';
import { config } from '../config/env.js';
import readline from 'readline';
import process from 'process';

// ==================== Main Script ====================

async function main() {
    console.log('📊 Top Sellers Stats Script\n');
    console.log('Configuration:');
    console.log(`  - MongoDB URL: ${config.MONGO_URL}`);
    console.log(`  - MongoDB Database: ${config.MONGODB_DB_NAME}\n`);

    // Create readline interface for user input
    const rl = readline.createInterface({
        input: process.stdin,
        output: process.stdout,
    });

    // Prompt for group_id
    const groupId = await new Promise<string>((resolve) => {
        rl.question('Enter GroupMe Group ID: ', (answer) => {
            resolve(answer.trim());
        });
    });

    if (!groupId) {
        console.error('❌ Error: Group ID is required');
        rl.close();
        process.exit(1);
    }

    console.log(`\n🔍 Querying listings for group: ${groupId}\n`);

    // Initialize MongoDB client
    console.log('📦 Connecting to MongoDB...');
    const mongoClient = new MongoClient(config.MONGO_URL, {
        serverSelectionTimeoutMS: 5000,
        connectTimeoutMS: 10000,
    });
    await mongoClient.connect();
    const db = mongoClient.db(config.MONGODB_DB_NAME);
    console.log('✅ MongoDB connected\n');

    try {
        // Get listings collection
        const listingsCollection = db.collection('listings');

        // Aggregate to get top sellers
        const pipeline = [
            {
                $match: {
                    group_id: groupId,
                    status: { $ne: 'deleted' },
                },
            },
            {
                $group: {
                    _id: '$user_id',
                    userName: { $first: '$user_name' },
                    listingCount: { $sum: 1 },
                },
            },
            {
                $sort: { listingCount: -1 },
            },
            {
                $limit: 10,
            },
        ];

        const topSellers = await listingsCollection
            .aggregate(pipeline)
            .toArray();

        // Display results
        console.log('═══════════════════════════════════════════════════');
        console.log(`       Top 10 Sellers for Group ${groupId}`);
        console.log('═══════════════════════════════════════════════════\n');

        if (topSellers.length === 0) {
            console.log('No listings found for this group.\n');
        } else {
            console.log('Rank | Seller Name                | Listings');
            console.log('-----|----------------------------|----------');

            topSellers.forEach((seller, index) => {
                const rank = (index + 1).toString().padStart(2, ' ');
                const name = (seller.userName || 'Unknown').padEnd(26, ' ');
                const count = seller.listingCount.toString().padStart(8, ' ');
                console.log(`${rank}   | ${name} | ${count}`);
            });

            console.log(
                '\n═══════════════════════════════════════════════════'
            );
            console.log(`Total sellers in top 10: ${topSellers.length}`);

            // Calculate total listings for this group
            const totalListings = await listingsCollection.countDocuments({
                group_id: groupId,
                status: { $ne: 'deleted' },
            });

            console.log(`Total active listings in group: ${totalListings}`);
            console.log(
                '═══════════════════════════════════════════════════\n'
            );
        }
    } catch (error) {
        console.error('❌ Error querying database:', error);
    } finally {
        // Close connections
        console.log('📦 Closing MongoDB connection...');
        await mongoClient.close();
        rl.close();
        console.log('✅ Done\n');
    }
}

// ==================== Script Entry Point ====================

main().catch((error) => {
    console.error('❌ Fatal error:', error);
    process.exit(1);
});
