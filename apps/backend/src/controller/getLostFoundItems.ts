import { FastifyRequest, FastifyReply } from 'fastify';
import { z } from 'zod';
import type { Filter } from 'mongodb';
import {
    LOST_FOUND_CATEGORIES,
    type LostFoundItem,
    type LostFoundItemsResponse,
} from '@reusevu/shared-types';
import {
    LOST_FOUND_COLLECTIONS,
    type LostFoundItemDocument,
} from '../types/lostFound.js';
import { getSignedListingImages } from '../services/s3.js';
import { getCached, setCached } from '../utils/redis.js';

/**
 * How long an item stays on the feed after its last post, in days. Found
 * items sit in building lost and found bins for months, so this is longer
 * than housing.
 */
export const MAX_LOST_FOUND_AGE_DAYS = 120;

const SECONDS_PER_DAY = 86400;

/**
 * Longest search text accepted, so a pasted paragraph cannot build a huge
 * regular expression.
 */
const MAX_SEARCH_LENGTH = 60;

const querySchema = z.object({
    category: z
        .enum(['all', ...LOST_FOUND_CATEGORIES])
        .optional()
        .default('all'),
    q: z.string().trim().max(MAX_SEARCH_LENGTH).optional(),
    page: z.coerce.number().int().positive().optional().default(1),
    limit: z.coerce.number().int().positive().max(100).optional().default(30),
});

/**
 * Returns the oldest visible post time, floored to a UTC day so cache keys
 * stay stable through the day.
 *
 * @param {Date} [now] - Clock override, for tests.
 * @returns {number} Unix seconds; items must have been posted at or after it.
 */
export function getLostFoundCutoffSeconds(now: Date = new Date()): number {
    const dayStart =
        Math.floor(now.getTime() / 1000 / SECONDS_PER_DAY) * SECONDS_PER_DAY;
    return dayStart - MAX_LOST_FOUND_AGE_DAYS * SECONDS_PER_DAY;
}

/**
 * Escapes text for use inside a regular expression.
 *
 * @param {string} text - Raw search text.
 * @returns {string} The text with regex metacharacters escaped.
 */
export function escapeRegex(text: string): string {
    return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Converts a stored item to its API shape.
 *
 * @param {LostFoundItemDocument} doc - The stored item.
 * @param {{ groupName?: string; groupShareUrl?: string }} [detail] - Extra
 *   fields for the detail endpoint; when given, the full text is included.
 * @returns {LostFoundItem} The item as the platform receives it.
 */
export function toLostFoundItem(
    doc: LostFoundItemDocument,
    detail?: { groupName?: string; groupShareUrl?: string }
): LostFoundItem {
    return {
        id: doc.source_id,
        kind: doc.kind,
        item: doc.item,
        category: doc.category,
        description: doc.description,
        color: doc.color,
        brand: doc.brand,
        location: doc.location,
        current_location: doc.current_location,
        happened_on: doc.happened_on,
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
 * Lists open lost and found items, lost and found together, newest first.
 *
 * @param {FastifyRequest} req - Request with category, search, and paging.
 * @param {FastifyReply} reply - Reply used to send the page of items.
 * @returns {Promise<FastifyReply>} The sent reply.
 */
export async function getLostFoundItems(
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
        const { category, q, page, limit } = params;
        const cutoff = getLostFoundCutoffSeconds();

        const cacheKey = `lost-found:${cutoff}:${JSON.stringify(params)}`;
        const cached = await getCached<LostFoundItemsResponse>(cacheKey);
        if (cached) {
            return reply.header('X-Cache', 'HIT').code(200).send(cached);
        }

        const filter: Filter<LostFoundItemDocument> = {
            status: 'active',
            hide: { $ne: true },
            last_posted_at: { $gte: cutoff },
        };
        if (category !== 'all') {
            filter.category = category;
        }
        if (q) {
            const pattern = new RegExp(escapeRegex(q), 'i');
            filter.$or = [
                { item: pattern },
                { description: pattern },
                { location: pattern },
                { current_location: pattern },
                { brand: pattern },
                { color: pattern },
            ];
        }

        const collection = mongo.db.collection<LostFoundItemDocument>(
            LOST_FOUND_COLLECTIONS.ITEMS
        );
        const [total, docs] = await Promise.all([
            collection.countDocuments(filter),
            collection
                .find(filter)
                .sort({ last_posted_at: -1, _id: -1 })
                .skip((page - 1) * limit)
                .limit(limit)
                .toArray(),
        ]);

        const totalPages = Math.ceil(total / limit);
        const response: LostFoundItemsResponse = {
            items: docs.map((doc) => toLostFoundItem(doc)),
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
        req.log.error({ error }, 'Error retrieving lost and found items');
        return reply.code(500).send({
            error: 'An error occurred while retrieving lost and found items',
        });
    }
}
