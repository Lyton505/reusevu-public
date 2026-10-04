import { FastifyRequest, FastifyReply } from 'fastify';
import { z } from 'zod';
import type { Document, Filter } from 'mongodb';
import type {
    HousingListing,
    HousingListingsResponse,
} from '@reusevu/shared-types';
import {
    HOUSING_COLLECTIONS,
    type HousingListingDocument,
} from '../types/housing.js';
import { getSignedListingImages } from '../services/s3.js';
import { bearingFromRand } from '../utils/campusDistance.js';
import { getCached, setCached } from '../utils/redis.js';

/**
 * How long a housing post stays visible after it was last posted, in days.
 * Places go fast; a post nobody has bumped in two months is almost always
 * filled.
 */
export const MAX_HOUSING_AGE_DAYS = 60;

const SECONDS_PER_DAY = 86400;

/**
 * Sort key given to listings with no known value, so they sort last.
 */
const UNKNOWN_SORT_VALUE = 1_000_000_000;

const querySchema = z.object({
    kind: z.enum(['offering', 'seeking']).optional().default('offering'),
    sortBy: z
        .enum(['closest', 'cheapest', 'newest'])
        .optional()
        .default('closest'),
    maxRent: z.coerce.number().positive().optional(),
    maxWalkMinutes: z.coerce.number().positive().optional(),
    gender: z.enum(['female', 'male']).optional(),
    page: z.coerce.number().int().positive().optional().default(1),
    limit: z.coerce.number().int().positive().max(100).optional().default(30),
});

/**
 * Returns today's date and the oldest visible post time, floored to a UTC day
 * so cache keys stay stable through the day.
 *
 * @param {Date} [now] - Clock override, for tests.
 * @returns {{ today: string; cutoffSeconds: number }} ISO date and Unix seconds.
 */
export function getHousingVisibilityWindow(now: Date = new Date()): {
    today: string;
    cutoffSeconds: number;
} {
    const dayStart =
        Math.floor(now.getTime() / 1000 / SECONDS_PER_DAY) * SECONDS_PER_DAY;
    return {
        today: new Date(dayStart * 1000).toISOString().slice(0, 10),
        cutoffSeconds: dayStart - MAX_HOUSING_AGE_DAYS * SECONDS_PER_DAY,
    };
}

/**
 * Filter for housing listings a renter should still see: active, bumped
 * recently, and not past the date the place stops being available.
 *
 * @param {Date} [now] - Clock override, for tests.
 * @returns {Filter<HousingListingDocument>} The MongoDB filter.
 */
export function buildVisibleHousingFilter(
    now: Date = new Date()
): Filter<HousingListingDocument> {
    const { today, cutoffSeconds } = getHousingVisibilityWindow(now);
    return {
        status: 'active',
        hide: { $ne: true },
        last_posted_at: { $gte: cutoffSeconds },
        $or: [{ available_until: null }, { available_until: { $gte: today } }],
    };
}

/**
 * Converts a stored housing listing to its API shape.
 *
 * @param {HousingListingDocument} doc - The stored listing.
 * @param {{ groupName?: string; groupShareUrl?: string }} [detail] - Extra
 *   fields for the detail endpoint; when given, the full text is included.
 * @returns {HousingListing} The listing as the platform receives it.
 */
export function toHousingListing(
    doc: HousingListingDocument,
    detail?: { groupName?: string; groupShareUrl?: string }
): HousingListing {
    return {
        id: doc.source_id,
        kind: doc.kind,
        title: doc.title,
        summary: doc.summary,
        listing_type: doc.listing_type,
        lease_type: doc.lease_type,
        monthly_rent: doc.monthly_rent,
        monthly_rent_max: doc.monthly_rent_max,
        rent_note: doc.rent_note,
        utilities_included: doc.utilities_included,
        bedrooms: doc.bedrooms,
        bathrooms: doc.bathrooms,
        private_bathroom: doc.private_bathroom,
        furnished: doc.furnished,
        in_unit_laundry: doc.in_unit_laundry,
        parking: doc.parking,
        pets_allowed: doc.pets_allowed,
        gender_preference: doc.gender_preference,
        available_from: doc.available_from,
        available_until: doc.available_until,
        location_label: doc.location_label,
        walk_minutes_to_rand: doc.walk_minutes_to_rand,
        miles_to_rand: doc.miles_to_rand,
        distance_source: doc.distance_source,
        bearing_from_rand: doc.location
            ? bearingFromRand({
                  lat: doc.location.coordinates[1],
                  lng: doc.location.coordinates[0],
              })
            : null,
        stated_minutes_to_campus: doc.stated_minutes_to_campus,
        stated_travel_mode: doc.stated_travel_mode,
        image_urls: getSignedListingImages(doc),
        status: doc.status,
        created_at: doc.created_at,
        last_posted_at: doc.last_posted_at,
        poster: {
            name: doc.user_name,
            user_id: doc.user_id,
            avatar_url: doc.user_avatar_url,
        },
        ...(detail && {
            original_text: doc.original_text,
            group_name: detail.groupName,
            group_share_url: detail.groupShareUrl,
        }),
    };
}

/**
 * Lists housing posts for the platform's Housing view.
 *
 * Offers are shown by default, closest to Rand first; seekers are behind
 * kind=seeking for people with a room to fill. Price and distance filters
 * drop listings whose value is unknown, since "under $900" should not show a
 * post with no price.
 *
 * @param {FastifyRequest} req - Request with housing query parameters.
 * @param {FastifyReply} reply - Reply used to send the page of listings.
 * @returns {Promise<FastifyReply>} The sent reply.
 */
export async function getHousingListings(
    req: FastifyRequest,
    reply: FastifyReply
) {
    const { mongo } = req.server;

    try {
        const queryResult = querySchema.safeParse(req.query);
        if (!queryResult.success) {
            return reply.code(400).send({
                error: 'Invalid query parameters',
                details: queryResult.error.issues,
            });
        }

        const params = queryResult.data;
        const { kind, sortBy, maxRent, maxWalkMinutes, gender, page, limit } =
            params;
        const { today } = getHousingVisibilityWindow();

        const cacheKey = `housing:${today}:${JSON.stringify(params)}`;
        const cached = await getCached<HousingListingsResponse>(cacheKey);
        if (cached) {
            return reply.header('X-Cache', 'HIT').code(200).send(cached);
        }

        const filter: Filter<HousingListingDocument> = {
            ...buildVisibleHousingFilter(),
            kind,
        };
        if (maxRent !== undefined) {
            filter.monthly_rent = { $lte: maxRent };
        }
        if (maxWalkMinutes !== undefined) {
            filter.sort_minutes = { $lte: maxWalkMinutes };
        }
        if (gender) {
            // A post with no restriction is open to everyone.
            filter.gender_preference = { $in: [gender, null] };
        }

        const collection = mongo.db.collection<HousingListingDocument>(
            HOUSING_COLLECTIONS.LISTINGS
        );
        const total = await collection.countDocuments(filter);

        let sortStage: Document;
        const pipeline: Document[] = [{ $match: filter }];
        if (sortBy === 'closest') {
            pipeline.push({
                $addFields: {
                    sortKey: { $ifNull: ['$sort_minutes', UNKNOWN_SORT_VALUE] },
                },
            });
            sortStage = { sortKey: 1, last_posted_at: -1, _id: -1 };
        } else if (sortBy === 'cheapest') {
            pipeline.push({
                $addFields: {
                    sortKey: { $ifNull: ['$monthly_rent', UNKNOWN_SORT_VALUE] },
                },
            });
            sortStage = { sortKey: 1, last_posted_at: -1, _id: -1 };
        } else {
            sortStage = { last_posted_at: -1, _id: -1 };
        }
        pipeline.push(
            { $sort: sortStage },
            { $skip: (page - 1) * limit },
            { $limit: limit }
        );

        const docs = (await collection
            .aggregate(pipeline)
            .toArray()) as HousingListingDocument[];

        const totalPages = Math.ceil(total / limit);
        const response: HousingListingsResponse = {
            items: docs.map((doc) => toHousingListing(doc)),
            pagination: {
                page,
                limit,
                total,
                totalPages,
                hasMore: page < totalPages,
            },
        };

        await setCached(cacheKey, response, 60);
        return reply.header('X-Cache', 'MISS').code(200).send(response);
    } catch (error) {
        req.log.error({ error }, 'Error retrieving housing listings');
        return reply.code(500).send({
            error: 'An error occurred while retrieving housing listings',
        });
    }
}
