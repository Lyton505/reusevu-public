#!/usr/bin/env tsx
/**
 * Re-geocode Housing Listings Script
 *
 * Fills in walking time to Rand for housing listings whose location was
 * never geocoded, typically because Google refused the lookup when they were
 * ingested (missing key, API restrictions, quota). Refused lookups are not
 * cached, so once the key works this script can place them.
 *
 * Only active listings that name a location and have no geocoded distance
 * are touched. A listing that still cannot be placed keeps its stated time.
 *
 * Usage:
 *   tsx src/scripts/regeocodeHousing.ts [--execute]
 *
 * Defaults to a dry run (geocodes and prints, writes nothing). Pass
 * --execute to write.
 */

import { MongoClient } from 'mongodb';
import pino from 'pino';
import process from 'process';

import { config } from '../config/env.js';
import { GeocodingError, GeocodingService } from '../services/geocoding.js';
import {
    HOUSING_COLLECTIONS,
    type HousingListingDocument,
} from '../types/housing.js';
import { computeCampusDistance } from '../utils/campusDistance.js';
import {
    closeCacheRedisClient,
    invalidateCachePattern,
} from '../utils/redis.js';

const isExecute = process.argv.slice(2).includes('--execute');

/**
 * Geocodes every active housing listing still missing a geocoded distance.
 *
 * @returns {Promise<void>} Resolves once all listings are processed and
 *   connections are closed.
 * @throws {GeocodingError} When Google refuses the first lookup, since every
 *   later lookup would fail the same way.
 */
async function main(): Promise<void> {
    console.log('Re-geocode Housing Listings');
    console.log('===========================');
    console.log(`Mode: ${isExecute ? 'EXECUTE (will write)' : 'DRY RUN'}`);
    console.log('');

    const mongoClient = new MongoClient(config.MONGO_URL);
    await mongoClient.connect();

    try {
        const db = mongoClient.db(config.MONGODB_DB_NAME);
        const geocoder = new GeocodingService(db, pino({ level: 'warn' }));
        if (!geocoder.isEnabled()) {
            throw new Error('GOOGLE_MAPS_API_KEY is not configured');
        }

        const listings = db.collection<HousingListingDocument>(
            HOUSING_COLLECTIONS.LISTINGS
        );
        const pending = await listings
            .find({
                status: 'active',
                location_query: { $ne: null },
                distance_source: { $ne: 'geocoded' },
            })
            .toArray();

        console.log(`Listings to geocode: ${pending.length}`);

        let placed = 0;
        for (const listing of pending) {
            const result = await geocoder.geocode(listing.location_query!);
            if (!result) {
                console.log(`  miss   ${listing.location_query}`);
                continue;
            }

            const distance = computeCampusDistance(
                result.point,
                listing.stated_minutes_to_campus,
                listing.stated_travel_mode
            );
            placed++;
            console.log(
                `  ${String(distance.walk_minutes_to_rand).padStart(3)} min  ${listing.location_query} -> ${result.formatted_address}`
            );

            if (isExecute) {
                await listings.updateOne(
                    { _id: listing._id },
                    {
                        $set: {
                            location: {
                                type: 'Point',
                                coordinates: [
                                    result.point.lng,
                                    result.point.lat,
                                ],
                            },
                            formatted_address: result.formatted_address,
                            geocode_provider: result.provider,
                            walk_minutes_to_rand: distance.walk_minutes_to_rand,
                            miles_to_rand: distance.miles_to_rand,
                            distance_source: distance.distance_source,
                            sort_minutes: distance.sort_minutes,
                        },
                    }
                );
            }
        }

        console.log('');
        console.log(`Placed ${placed} of ${pending.length}.`);

        if (isExecute && placed > 0) {
            await invalidateCachePattern('housing:*');
            console.log('Cleared cached housing feeds.');
        } else if (!isExecute) {
            console.log(
                'Dry run: no changes written. Pass --execute to apply.'
            );
        }
    } catch (error) {
        if (error instanceof GeocodingError) {
            console.error(`Google refused the lookup: ${error.message}`);
        }
        throw error;
    } finally {
        await mongoClient.close();
        await closeCacheRedisClient();
    }
}

main().catch((error) => {
    console.error('Fatal error:', error);
    process.exit(1);
});
