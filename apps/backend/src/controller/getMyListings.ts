import { FastifyRequest, FastifyReply } from 'fastify';
import type { PublicListingItem } from '../types/archive';
import { getSignedListingImages } from '../services/s3.js';
import type { Listing, ListingCondition } from '@reusevu/shared-types';

/**
 * Get all listings created by the authenticated user
 * Returns listings grouped by status: active, pending, rejected (inactive)
 *
 * @param req - Fastify request object
 * @param reply - Fastify reply object
 */
export async function getMyListings(req: FastifyRequest, reply: FastifyReply) {
    const { mongo } = req.server;

    try {
        // Get authenticated user
        const user = req.user;
        if (!user) {
            return reply.code(401).send({
                error: 'Unauthorized',
                message: 'You must be logged in to view your listings',
            });
        }

        const listingsCollection =
            mongo.db?.collection<PublicListingItem>('listings');

        // Find all listings for this user (both GroupMe and direct)
        const userListings = await listingsCollection
            ?.find({
                user_id: user.uid,
            })
            .sort({ created_at: -1 }) // Newest first
            .toArray();

        if (!userListings) {
            return reply.code(500).send({
                error: 'Database error',
            });
        }

        // Transform to API format with signed URLs
        const listings: Listing[] = await Promise.all(
            userListings.map(async (item) => {
                const signedImages = await getSignedListingImages(item);

                return {
                    id: item.source_id,
                    source_id: item.source_id,
                    title: item.title,
                    price: item.price,
                    original_price: item.original_price ?? null,
                    image_urls: signedImages,
                    productCategory: item.productCategory || [],
                    condition: item.condition as ListingCondition | null,
                    status: item.status,
                    created_at: item.created_at,
                    description: item.description,
                    user_name: item.user_name,
                    user_id: item.user_id,
                    user_avatar_url: item.user_avatar_url,
                    group_id: item.group_id,
                    group_name: (item as any).group_name,
                    group_share_url: (item as any).group_share_url,
                    contact_details: item.contact_details,
                    rejection_reason: item.rejection_reason,
                };
            })
        );

        // Group by status for easier frontend handling
        const grouped = {
            active: listings.filter((l) => l.status === 'active'),
            pending: listings.filter((l) => l.status === 'pending'),
            sold: listings.filter((l) => l.status === 'sold'),
            rejected: listings.filter((l) => l.status === 'inactive'),
        };

        return reply.send({
            listings,
            grouped,
            total: listings.length,
        });
    } catch (error) {
        req.server.log.error(error, 'Error fetching user listings');
        return reply.code(500).send({
            error: 'Failed to fetch listings',
            message: error instanceof Error ? error.message : 'Unknown error',
        });
    }
}
