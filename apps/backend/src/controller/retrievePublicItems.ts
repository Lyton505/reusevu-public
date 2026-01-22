import { FastifyRequest, FastifyReply } from 'fastify';
import { z } from 'zod';
import type { PublicListingItem } from '../types/archive';
import { getSignedListingImages } from '../services/s3.js';

/**
 * Get the public items from the archive
 * @param req - Fastify request object
 * @param reply - Fastify reply object
 */
export async function getPublicItems(req: FastifyRequest, reply: FastifyReply) {
    const { mongo } = req.server;

    try {
        // Fetch public items from the archive collection
        const daysAgo = 10;
        const durationDaysAgo =
            Math.floor(Date.now() / 1000) - daysAgo * 24 * 60 * 60;

        const items = await mongo.db
            .collection<PublicListingItem>('listings')
            .find(
                {
                    created_at: { $gte: durationDaysAgo },
                    hide: { $ne: true },
                    intent: 'sell',
                    listing_img_s3_keys: { $exists: true, $ne: [] },

                    // be ready to uncomment this filter if we want to exclude
                    // GroupMe listings
                    // source: { $ne: 'groupme' },
                },
                {
                    projection: {
                        group_id: 0,
                        description: 0,
                        hide: 0,
                    },
                }
            )
            .sort({ _id: -1 })
            .limit(25)
            .toArray();

        const publicItems = items.map((item) => ({
            id: (Number(item._id.toString().slice(19)) * 23).toString(), // Convert ObjectId to string
            title: item.title,
            price: item.price,
            image_urls: getSignedListingImages(item),
            productCategory: item.productCategory,
            condition: item.condition,
            status: item.status,
            created_at: item.created_at,
        }));

        return reply.code(200).send({ items: publicItems });
    } catch (error) {
        console.error('Error retrieving public items:', error);
        return reply.code(500).send({
            error: 'An error occurred while retrieving public items',
        });
    }
}
