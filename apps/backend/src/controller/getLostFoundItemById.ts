import { FastifyRequest, FastifyReply } from 'fastify';
import type { LostFoundItemDetailResponse } from '@reusevu/shared-types';
import {
    LOST_FOUND_COLLECTIONS,
    type LostFoundItemDocument,
} from '../types/lostFound.js';
import { toLostFoundItem } from './getLostFoundItems.js';

/**
 * Returns one lost or found item with its full post text and the GroupMe
 * group to join to message the poster.
 *
 * Resolved items are still returned, so a saved link shows that the item
 * was returned rather than a missing page.
 *
 * @param {FastifyRequest<{ Params: { id: string } }>} req - Request with the
 *   GroupMe message ID of the post.
 * @param {FastifyReply} reply - Reply used to send the item.
 * @returns {Promise<FastifyReply>} The sent reply.
 */
export async function getLostFoundItemById(
    req: FastifyRequest<{ Params: { id: string } }>,
    reply: FastifyReply
) {
    const { mongo } = req.server;
    const { id } = req.params;

    if (!/^\d+$/.test(id)) {
        return reply.code(404).send({ error: 'Item not found' });
    }

    try {
        const doc = await mongo.db
            .collection<LostFoundItemDocument>(LOST_FOUND_COLLECTIONS.ITEMS)
            .findOne({ source_id: id, hide: { $ne: true } });

        if (!doc) {
            return reply.code(404).send({ error: 'Item not found' });
        }

        const group = await mongo.db
            .collection('groupme_groups')
            .findOne({ group_id: doc.group_id });

        const response: LostFoundItemDetailResponse = {
            item: toLostFoundItem(doc, {
                groupName: group?.name,
                groupShareUrl: group?.raw?.share_url,
            }),
        };
        return reply.code(200).send(response);
    } catch (error) {
        req.log.error({ error, id }, 'Error retrieving lost and found item');
        return reply.code(500).send({
            error: 'An error occurred while retrieving the item',
        });
    }
}
