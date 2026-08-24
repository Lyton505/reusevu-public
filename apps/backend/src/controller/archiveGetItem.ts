import { FastifyRequest, FastifyReply } from 'fastify';
import { z } from 'zod';
import type { ArchiveItem } from '../types/archive';
import { getMessagesCollectionName } from '../utils/groupmeSchema.js';

// Zod schema to validate the requested group.
// The archived_messages collection is derived from the group ID rather than
// supplied by the caller, since multiple groups can hash into one collection.
const querySchema = z.object({
    group_id: z.string().min(1, 'group_id is required'),
});

type QueryParams = z.infer<typeof querySchema>;

/**
 * Get the next unprocessed item from the archive for a given GroupMe group.
 *
 * @param {FastifyRequest} req - Fastify request object carrying a `group_id` query parameter.
 * @param {FastifyReply} reply - Fastify reply object.
 * @returns {Promise<ArchiveItem>} The oldest un-ingested, non-system message for the group.
 */
export async function archiveItemHandler(
    req: FastifyRequest<{ Querystring: QueryParams }>,
    reply: FastifyReply
) {
    const { mongo } = req.server;

    // Validate query parameters
    const validationResult = querySchema.safeParse(req.query);

    if (!validationResult.success) {
        return reply.code(400).send({
            error: 'Invalid query parameters',
            details: validationResult.error.issues,
        });
    }

    const { group_id } = validationResult.data;

    try {
        // Derive the shard that holds this group's messages. Groups are
        // hash-distributed across the archived_messages collections, so the
        // group ID is the only reliable way to locate them.
        const collection = getMessagesCollectionName(group_id);

        // Find the next item that hasn't been ingested yet which is not a system message
        // Sort by created_at and _id to ensure consistent ordering
        const item = await mongo.db
            .collection<ArchiveItem>(collection)
            .find({
                group_id: group_id,
                system: false,
                $or: [{ ingested: { $exists: false } }, { ingested: false }],
            })
            .sort({ created_at: 1, _id: 1 })
            .limit(1)
            .toArray();

        if (item.length === 0) {
            return reply.code(404).send({
                error: 'No unprocessed items found',
            });
        }

        return reply.send(item[0]);
    } catch (error) {
        req.log.error(error, 'Error fetching archive item');
        return reply.code(500).send({
            error: 'Internal server error',
        });
    }
}
