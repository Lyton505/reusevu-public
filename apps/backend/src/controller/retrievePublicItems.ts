import { FastifyRequest, FastifyReply } from 'fastify';
import { z } from 'zod';
import type { PublicListingItem } from '../types/archive';
import { getSignedListingImages } from '../services/s3.js';
import type {
    ListingsResponse,
    ListingQueryParams,
} from '@reusevu/shared-types';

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
 * Get the public items from the archive with filtering, sorting, and pagination
 * @param req - Fastify request object
 * @param reply - Fastify reply object
 */
export async function getPublicItems(req: FastifyRequest, reply: FastifyReply) {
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

        const {
            category,
            sortBy,
            page,
            limit: queryLimit,
            minPrice,
            maxPrice,
            freeOnly,
        } = queryResult.data;

        const limit = 25; // Override limit to 25 per request

        // Build filter query
        const filter: any = {
            hide: { $ne: true },
            intent: 'sell',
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
            .collection<PublicListingItem>('public_listings') //TODO: Change collection name
            .countDocuments(filter);

        // Calculate pagination
        const skip = (page - 1) * limit;
        const totalPages = Math.ceil(total / limit);

        // Use aggregation with $sample for random ordering
        let items: PublicListingItem[];

        items = (await mongo.db
            .collection<PublicListingItem>('public_listings')
            .aggregate([
                { $match: filter },
                { $sample: { size: limit } },
                {
                    $project: {
                        group_id: 0,
                        hide: 0,
                    },
                },
            ])
            .toArray()) as PublicListingItem[];

        // Transform items to public format with randomized created_at
        // Random date between last week (7 days) and last 30 minutes (in seconds)
        const thirtyMinutesSec = 30 * 60;
        const oneWeekSec = 7 * 24 * 60 * 60;
        const nowSec = Math.floor(Date.now() / 1000);

        const publicItems = items.map((item) => {
            // Random timestamp between 30 minutes ago and 1 week ago (in seconds)
            const randomOffset =
                thirtyMinutesSec +
                Math.random() * (oneWeekSec - thirtyMinutesSec);
            const randomizedCreatedAt = Math.floor(nowSec - randomOffset);

            return {
                id: item._id.toString(),
                title: item.title,
                price: item.price,
                image_urls: getSignedListingImages(item),
                productCategory: item.productCategory,
                condition: item.condition as any,
                created_at: randomizedCreatedAt,
                // source_id: item.source_id,
                // status: item.status,
                // description: item.description,
                // seller: {
                //     name: item.user_name,
                //     user_id: item.user_id,
                //     avatar_url: item.user_avatar_url,
                // },
            };
        });

        const response = {
            items: publicItems,
            pagination: {
                page,
                limit,
                total,
                totalPages,
                hasMore: page < totalPages,
            },
        };

        return reply.code(200).send(response);
    } catch (error) {
        console.error('Error retrieving public items:', error);
        return reply.code(500).send({
            error: 'An error occurred while retrieving public items',
        });
    }
}
