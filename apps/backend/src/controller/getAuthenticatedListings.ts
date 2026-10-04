import { FastifyRequest, FastifyReply } from 'fastify';
import { z } from 'zod';
import type { PublicListingItem } from '../types/archive';
import { getSignedListingImages } from '../services/s3.js';
import type { ListingsResponse } from '@reusevu/shared-types';
import { getListingAgeCutoffSeconds } from '../utils/listingAge.js';
import {
    getCached,
    setCached,
    generateListingsCacheKey,
} from '../utils/redis.js';

/**
 * Query parameters schema for listing filters
 */
const querySchema = z.object({
    category: z.string().optional(),
    sortBy: z
        .enum(['newest', 'price-asc', 'price-desc', 'direct'])
        .optional()
        .default('direct'),
    page: z.coerce.number().int().positive().optional().default(1),
    limit: z.coerce.number().int().positive().max(100).optional().default(30),
    minPrice: z.coerce.number().nonnegative().optional(),
    maxPrice: z.coerce.number().nonnegative().optional(),
    freeOnly: z.coerce.boolean().optional(),
});

/**
 * Get listings for authenticated users on the platform
 * Similar to public endpoint but requires authentication
 * @param req - Fastify request object
 * @param reply - Fastify reply object
 */
export async function getAuthenticatedListings(
    req: FastifyRequest,
    reply: FastifyReply
) {
    const { mongo } = req.server;

    try {
        // Parse and validate query parameters
        const queryResult = querySchema.safeParse(req.query);

        if (!queryResult.success) {
            return reply.code(400).send({
                error: 'Invalid query parameters',
                details: queryResult.error.issues,
            });
        }

        const { category, sortBy, page, limit, minPrice, maxPrice, freeOnly } =
            queryResult.data;

        // Generate cache key for this query
        const cacheKey = generateListingsCacheKey({
            category,
            sortBy,
            page,
            limit,
            minPrice,
            maxPrice,
            freeOnly,
        });

        // Try to get from cache first
        const cachedResponse = await getCached<ListingsResponse>(cacheKey);
        if (cachedResponse) {
            req.log.info(
                { cacheKey, page, category, sortBy },
                'Cache hit for listings'
            );
            return reply
                .header('X-Cache', 'HIT')
                .code(200)
                .send(cachedResponse);
        }

        req.log.info(
            { cacheKey, page, category, sortBy },
            'Cache miss for listings'
        );

        // Build filter query
        const filter: any = {
            hide: { $ne: true },
            $or: [{ intent: 'sell' }, { category: 'sell' }],
            listing_img_s3_keys: { $exists: true, $ne: [] },
            status: { $ne: 'sold' }, // Filter out sold listings
            created_at: { $gte: getListingAgeCutoffSeconds() }, // Hide stale listings
        };

        // Direct/Verified filter - only show listings with source_id starting with "98"
        if (sortBy === 'direct') {
            filter.source_id = { $regex: /^98/ };
        }

        // Category filter (if not 'all')
        if (category && category !== 'all') {
            filter.productCategory = category;
        }

        // Price filters
        if (freeOnly) {
            filter.$or = [{ price: 0 }, { price: null }];
        } else {
            if (minPrice !== undefined || maxPrice !== undefined) {
                filter.price = {};
                if (minPrice !== undefined) filter.price.$gte = minPrice;
                if (maxPrice !== undefined) filter.price.$lte = maxPrice;
            }
        }

        // Get total count for pagination
        const total = await mongo.db
            .collection<PublicListingItem>('listings')
            .countDocuments(filter);

        // Calculate pagination
        const skip = (page - 1) * limit;
        const totalPages = Math.ceil(total / limit);

        // Build sort criteria
        // For price sorts, we need to handle nulls (Best Offer) specially
        // MongoDB sorts nulls first in ascending order, but we want them last
        let items: PublicListingItem[];

        if (
            sortBy === 'direct' ||
            sortBy === 'price-asc' ||
            sortBy === 'price-desc'
        ) {
            // Use aggregation for special sorts
            let sortCriteria: any;

            if (sortBy === 'direct') {
                // For direct sort, sort by created_at descending (newest first)
                sortCriteria = { created_at: -1, _id: -1 };
            } else {
                // For price sorts, handle nulls specially
                const sortOrder = sortBy === 'price-asc' ? 1 : -1;
                sortCriteria = { sortPrice: sortOrder, _id: -1 };
            }

            const pipeline: any[] = [{ $match: filter }];

            // Add sortPrice field only for price sorts
            if (sortBy === 'price-asc' || sortBy === 'price-desc') {
                const sortOrder = sortBy === 'price-asc' ? 1 : -1;
                pipeline.push({
                    $addFields: {
                        sortPrice: {
                            $ifNull: [
                                '$price',
                                sortBy === 'price-asc' ? 999999999 : -999999999,
                            ],
                        },
                    },
                });
                sortCriteria = { sortPrice: sortOrder, _id: -1 };
            }

            pipeline.push(
                { $sort: sortCriteria },
                { $skip: skip },
                { $limit: limit },
                {
                    $project: {
                        group_id: 0,
                        hide: 0,
                        sortPrice: 0,
                    },
                }
            );

            items = (await mongo.db
                .collection<PublicListingItem>('listings')
                .aggregate(pipeline)
                .toArray()) as PublicListingItem[];
        } else {
            // For newest sort, use regular find
            items = await mongo.db
                .collection<PublicListingItem>('listings')
                .find(filter, {
                    projection: {
                        group_id: 0,
                        hide: 0,
                    },
                })
                .sort({ created_at: -1 })
                .skip(skip)
                .limit(limit)
                .toArray();
        }

        // Transform items to response format
        const listings = items.map((item) => ({
            id: item.source_id,
            source_id: item.source_id,
            title: item.title,
            price: item.price,
            original_price: item.original_price ?? null,
            image_urls: getSignedListingImages(item),
            productCategory: item.productCategory,
            condition: item.condition as any,
            status: item.status,
            created_at: item.created_at,
            description: item.description,
            seller: {
                name: item.user_name,
                user_id: item.user_id,
                avatar_url: item.user_avatar_url,
            },
        }));

        const response: ListingsResponse = {
            items: listings,
            pagination: {
                page,
                limit,
                total,
                totalPages,
                hasMore: page < totalPages,
            },
        };

        // Cache the response for 60 seconds
        await setCached(cacheKey, response, 60);

        return reply.header('X-Cache', 'MISS').code(200).send(response);
    } catch (error) {
        console.error('Error retrieving listings:', error);
        return reply.code(500).send({
            error: 'An error occurred while retrieving listings',
        });
    }
}
