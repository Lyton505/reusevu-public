import { FastifyRequest, FastifyReply } from 'fastify';
import type { PublicListingItem } from '../types/archive';
import { getSignedListingImages } from '../services/s3.js';
import {
    FRESH_DROPS_LIMIT,
    getFreshDropsDay,
    getFreshDropsWindow,
    seededShuffle,
} from '../utils/freshDrops.js';

/**
 * Timestamps at or above this value are milliseconds, not seconds.
 * Matches the threshold used by the listing age clause.
 */
const MILLISECOND_SCALE_THRESHOLD = 100_000_000_000;

/**
 * Get today's fresh drops for the landing page.
 *
 * Picks active listings that are 5 to 30 days old and orders them with a
 * shuffle seeded by the Nashville calendar date, so every visitor gets the
 * same picks for a day and the picks rotate daily.
 *
 * @param req - Fastify request object
 * @param reply - Fastify reply object
 */
export async function getFreshDrops(req: FastifyRequest, reply: FastifyReply) {
    const { mongo } = req.server;

    try {
        const day = getFreshDropsDay();
        const { minCreatedAtMs, maxCreatedAtMs } = getFreshDropsWindow(day);

        // public_listings stores milliseconds, but tolerate seconds too.
        // any: same loose Mongo filter shape as getPublicItems uses.
        const filter: any = {
            hide: { $ne: true },
            $or: [{ intent: 'sell' }, { category: 'sell' }],
            listing_img_s3_keys: { $exists: true, $ne: [] },
            status: 'active',
            $and: [
                {
                    $or: [
                        {
                            created_at: {
                                $gte: minCreatedAtMs,
                                $lt: maxCreatedAtMs,
                            },
                        },
                        {
                            created_at: {
                                $gte: Math.floor(minCreatedAtMs / 1000),
                                $lt: Math.min(
                                    Math.floor(maxCreatedAtMs / 1000),
                                    MILLISECOND_SCALE_THRESHOLD
                                ),
                            },
                        },
                    ],
                },
            ],
        };

        const collection =
            mongo.db.collection<PublicListingItem>('public_listings');

        // Shuffle ids only, then load the picked listings in full
        const candidates = await collection
            .find(filter, { projection: { _id: 1 } })
            .toArray();
        const pickedIds = seededShuffle(
            candidates,
            (candidate) => String(candidate._id),
            day
        )
            .slice(0, FRESH_DROPS_LIMIT)
            .map((candidate) => candidate._id);

        // any: the driver's Filter type rejects $in on a string _id here
        const pickedItems = await collection
            .find({ _id: { $in: pickedIds } } as any)
            .toArray();
        const itemsById = new Map(
            pickedItems.map((item) => [String(item._id), item])
        );

        const items = pickedIds
            .map((id) => itemsById.get(String(id)))
            .filter((item): item is NonNullable<typeof item> => Boolean(item))
            .map((item) => ({
                id: item.source_id,
                title: item.title,
                price: item.price,
                original_price: item.original_price ?? null,
                image_urls: getSignedListingImages(item),
                productCategory: item.productCategory,
                // any: matches getPublicItems; condition values are not narrowed
                condition: item.condition as any,
                created_at: item.created_at,
            }));

        return reply.send({ items, day });
    } catch (error) {
        console.error('Error retrieving fresh drops:', error);
        return reply.code(500).send({
            error: 'An error occurred while retrieving fresh drops',
        });
    }
}
