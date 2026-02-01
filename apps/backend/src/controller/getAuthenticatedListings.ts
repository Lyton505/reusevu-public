import { FastifyRequest, FastifyReply } from 'fastify';
import { z } from 'zod';
import type { PublicListingItem } from '../types/archive';
import { getSignedListingImages } from '../services/s3.js';
import type { ListingsResponse } from '@reusevu/shared-types';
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
        .enum(['newest', 'price-asc', 'price-desc'])
        .optional()
        .default('newest'),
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
        };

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

        if (sortBy === 'price-asc' || sortBy === 'price-desc') {
            // Use aggregation to sort nulls last
            const sortOrder = sortBy === 'price-asc' ? 1 : -1;
            items = (await mongo.db
                .collection<PublicListingItem>('listings')
                .aggregate([
                    { $match: filter },
                    {
                        $addFields: {
                            // Create a sort key that treats null as a very high value
                            sortPrice: {
                                $ifNull: [
                                    '$price',
                                    sortBy === 'price-asc'
                                        ? 999999999
                                        : -999999999,
                                ],
                            },
                        },
                    },
                    { $sort: { sortPrice: sortOrder, _id: -1 } },
                    { $skip: skip },
                    { $limit: limit },
                    {
                        $project: {
                            group_id: 0,
                            hide: 0,
                            sortPrice: 0, // Remove the temporary field
                        },
                    },
                ])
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
            id: (Number(item._id.toString().slice(19)) * 23).toString(),
            source_id: item.source_id,
            title: item.title,
            price: item.price,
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
