import { FastifyRequest, FastifyReply } from 'fastify';
import { z } from 'zod';
import type { PublicListingItem } from '../types/archive';

/**
 * Request parameters validation
 */
const paramsSchema = z.object({
    id: z.string(),
});

/**
 * Request body validation for listing updates
 */
const updateListingSchema = z.object({
    status: z.enum(['sold', 'inactive']).optional(),
    delete: z.boolean().optional(),
});

/**
 * Update a listing's status or delete it
 * Users can only update their own listings
 *
 * @param req - Fastify request object
 * @param reply - Fastify reply object
 */
export async function updateListing(
    req: FastifyRequest<{
        Params: { id: string };
        Body: { status?: 'sold' | 'inactive'; delete?: boolean };
    }>,
    reply: FastifyReply
) {
    const { mongo } = req.server;

    try {
        // Get authenticated user
        const user = req.user;
        if (!user) {
            return reply.code(401).send({
                error: 'Unauthorized',
                message: 'You must be logged in to update listings',
            });
        }

        // Validate parameters
        const paramsResult = paramsSchema.safeParse(req.params);
        if (!paramsResult.success) {
            return reply.code(400).send({
                error: 'Invalid parameters',
                details: paramsResult.error.issues,
            });
        }

        const { id } = paramsResult.data;

        // Validate body
        const bodyResult = updateListingSchema.safeParse(req.body);
        if (!bodyResult.success) {
            return reply.code(400).send({
                error: 'Invalid request body',
                details: bodyResult.error.issues,
            });
        }

        const { status, delete: shouldDelete } = bodyResult.data;

        const listingsCollection =
            mongo.db?.collection<PublicListingItem>('listings');

        // Find the listing and verify ownership
        const listing = await listingsCollection?.findOne({
            source_id: id,
        });

        if (!listing) {
            return reply.code(404).send({
                error: 'Listing not found',
            });
        }

        // Verify user owns this listing
        if (listing.user_id !== user.uid) {
            return reply.code(403).send({
                error: 'Forbidden',
                message: 'You can only update your own listings',
            });
        }

        // Handle deletion
        if (shouldDelete) {
            await listingsCollection?.deleteOne({ source_id: id });

            req.server.log.info(
                {
                    listing_id: id,
                    user_id: user.uid,
                },
                'Listing deleted by user'
            );

            return reply.send({
                success: true,
                message: 'Listing deleted successfully',
            });
        }

        // Handle status update
        if (status) {
            await listingsCollection?.updateOne(
                { source_id: id },
                {
                    $set: {
                        status,
                        updated_at: Math.floor(Date.now() / 1000),
                    },
                    // The seller now owns the status, so a later reply
                    // saying "still available" must not reopen it.
                    $unset: { status_source: '' },
                }
            );

            req.server.log.info(
                {
                    listing_id: id,
                    user_id: user.uid,
                    new_status: status,
                },
                'Listing status updated by user'
            );

            return reply.send({
                success: true,
                message: `Listing marked as ${status}`,
                status,
            });
        }

        return reply.code(400).send({
            error: 'No action specified',
            message: 'Provide either status or delete parameter',
        });
    } catch (error) {
        req.server.log.error(error, 'Error updating listing');
        return reply.code(500).send({
            error: 'Failed to update listing',
            message: error instanceof Error ? error.message : 'Unknown error',
        });
    }
}
