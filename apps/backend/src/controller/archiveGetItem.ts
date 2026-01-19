import { FastifyRequest, FastifyReply } from 'fastify';
import { z } from 'zod';
import type { ArchiveItem } from '../types/archive';

// Zod schema to validate collection name
const querySchema = z.object({
    collection: z
        .enum(['archived_messages1', 'archived_messages2'])
        .default('archived_messages2'),
});

type QueryParams = z.infer<typeof querySchema>;

/**
 * Get the next unprocessed item from the archive
 * @param req - Fastify request object
 * @param reply - Fastify reply object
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

    const { collection } = validationResult.data;

    let group_id = '0';

    if (collection === 'archived_messages2') {
        group_id = '98899089';
    } else if (collection === 'archived_messages1') {
        group_id = '60823944';
    }

    try {
        if (group_id === null || group_id === undefined || group_id === '0') {
            return reply.code(400).send({
                error: 'Invalid collection specified',
            });
        }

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
