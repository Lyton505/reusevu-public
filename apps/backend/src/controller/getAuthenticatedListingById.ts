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
 * The ID is the source_id (GroupMe message ID) which is unique platform-wide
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

        // Lookup by source_id (GroupMe message ID) - unique platform-wide
        const item = await mongo.db
            .collection<PublicListingItem>('listings')
            .findOne({
                source_id: id,
                hide: { $ne: true },
                $or: [{ intent: 'sell' }, { category: 'sell' }],
            });

        if (!item) {
            return reply.code(404).send({
                error: 'Listing not found',
            });
        }

        // Fetch group information if group_id exists
        let groupName = 'Unknown Group';
        let groupShareUrl: string | undefined;

        if (item.group_id) {
            const group = await mongo.db
                .collection('groupme_groups')
                .findOne({ group_id: item.group_id });

            if (group) {
                groupName = group.name;
                groupShareUrl = group.raw?.share_url;
            }
        }

        // Transform to response format
        const listing = {
            id: item.source_id,
            source_id: item.source_id,
            title: item.title,
            price: item.price,
            image_urls: getSignedListingImages(item),
            productCategory: item.productCategory,
            condition: item.condition as any,
            status: item.status,
            created_at: item.created_at,
            description: item.description,
            user_name: item.user_name,
            user_id: item.user_id,
            user_avatar_url: item.user_avatar_url,
            group_id: item.group_id,
            group_name: groupName,
            group_share_url: groupShareUrl,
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
