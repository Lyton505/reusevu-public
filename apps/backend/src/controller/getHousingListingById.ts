import { FastifyRequest, FastifyReply } from 'fastify';
import type { HousingListingDetailResponse } from '@reusevu/shared-types';
import {
    HOUSING_COLLECTIONS,
    type HousingListingDocument,
} from '../types/housing.js';
import { toHousingListing } from './getHousingListings.js';

/**
 * Returns one housing listing with its full post text and the GroupMe group
 * to join to message the poster.
 *
 * Filled or expired listings are still returned, so a saved link shows the
 * listing's state rather than a missing page.
 *
 * @param {FastifyRequest<{ Params: { id: string } }>} req - Request with the
 *   GroupMe message ID of the post.
 * @param {FastifyReply} reply - Reply used to send the listing.
 * @returns {Promise<FastifyReply>} The sent reply.
 */
export async function getHousingListingById(
    req: FastifyRequest<{ Params: { id: string } }>,
    reply: FastifyReply
) {
    const { mongo } = req.server;
    const { id } = req.params;

    if (!/^\d+$/.test(id)) {
        return reply.code(404).send({ error: 'Housing listing not found' });
    }

    try {
        const doc = await mongo.db
            .collection<HousingListingDocument>(HOUSING_COLLECTIONS.LISTINGS)
            .findOne({ source_id: id, hide: { $ne: true } });

        if (!doc) {
            return reply.code(404).send({ error: 'Housing listing not found' });
        }

        const group = await mongo.db
            .collection('groupme_groups')
            .findOne({ group_id: doc.group_id });

        const response: HousingListingDetailResponse = {
            listing: toHousingListing(doc, {
                groupName: group?.name,
                groupShareUrl: group?.raw?.share_url,
            }),
        };
        return reply.code(200).send(response);
    } catch (error) {
        req.log.error({ error, id }, 'Error retrieving housing listing');
        return reply.code(500).send({
            error: 'An error occurred while retrieving the housing listing',
        });
    }
}
