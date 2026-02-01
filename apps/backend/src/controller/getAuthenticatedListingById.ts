import { FastifyRequest, FastifyReply } from 'fastify';
import { z } from 'zod';
import type { PublicListingItem } from '../types/archive';
import { getSignedListingImages } from '../services/s3.js';
import type { ListingDetailResponse } from '@reusevu/shared-types';

/**
 * Params schema for listing detail route
 */
const paramsSchema = z.object({
    id: z.string(),
});

/**
 * Get a single listing by its ID (authenticated endpoint)
 * The ID is derived from source_id by removing the first 2 digits
 * @param req - Fastify request object
 * @param reply - Fastify reply object
 */
export async function getAuthenticatedListingById(
    req: FastifyRequest,
    reply: FastifyReply
) {
    const { mongo } = req.server;

    try {
        // Parse and validate params
        const paramsResult = paramsSchema.safeParse(req.params);

        if (!paramsResult.success) {
            return reply.code(400).send({
                error: 'Invalid listing ID',
            });
        }

        const { id } = paramsResult.data;

        // Convert URL-safe underscore format back to colon format for _id lookup
        // e.g., gm_98899089_175926083839608575 -> gm:98899089:175926083839608575
        const actualId = id.replace(/_/g, ':');

        // Try multiple lookup strategies to find the listing
        let item: PublicListingItem | null = null;

        // Strategy 1: Direct _id lookup (for IDs from search results like gm:98899089:...)
        item = await mongo.db
            .collection<PublicListingItem>('listings')
            .findOne({
                _id: actualId,
                hide: { $ne: true },
                $or: [{ intent: 'sell' }, { category: 'sell' }],
            });

        // Strategy 2: Direct source_id lookup (for numeric IDs from page 1)
        if (!item && /^\d+$/.test(id)) {
            item = await mongo.db
                .collection<PublicListingItem>('listings')
                .findOne({
                    source_id: id,
                    hide: { $ne: true },
                    $or: [{ intent: 'sell' }, { category: 'sell' }],
                });
        }

        // Strategy 3: source_id pattern match (legacy format with first 2 digits removed)
        if (!item && /^\d+$/.test(id)) {
            item = await mongo.db
                .collection<PublicListingItem>('listings')
                .findOne({
                    source_id: new RegExp(`^\\d{2}${id}$`),
                    hide: { $ne: true },
                    $or: [{ intent: 'sell' }, { category: 'sell' }],
                });
        }

        if (!item) {
            return reply.code(404).send({
                error: 'Listing not found',
            });
        }

        // Transform to response format
        const listing = {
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
        };

        const response: ListingDetailResponse = {
            listing,
        };

        return reply.code(200).send(response);
    } catch (error) {
        console.error('Error retrieving listing:', error);
        return reply.code(500).send({
            error: 'An error occurred while retrieving the listing',
        });
    }
}
