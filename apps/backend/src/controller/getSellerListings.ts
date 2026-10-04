import { FastifyRequest, FastifyReply } from 'fastify';
import type { PublicListingItem } from '../types/archive';
import { getSignedListingImages } from '../services/s3.js';
import type { Listing, ListingCondition } from '@reusevu/shared-types';
import { maskPersonalEmails } from '../utils/maskEmail.js';
import { getListingAgeCutoffSeconds } from '../utils/listingAge.js';

/**
 * Query parameters for seller listings
 */
interface SellerListingsQueryParams {
    page?: number;
    limit?: number;
}

/**
 * Route parameters for seller listings
 */
interface SellerListingsParams {
    firebaseUid: string;
}

/**
 * Get all active listings created by a specific seller
 * Returns paginated listings sorted by newest first
 * Only returns active listings (excludes sold, pending, inactive)
 *
 * @param req - Fastify request object with firebaseUid param
 * @param reply - Fastify reply object
 */
export async function getSellerListings(
    req: FastifyRequest<{
        Params: SellerListingsParams;
        Querystring: SellerListingsQueryParams;
    }>,
    reply: FastifyReply
) {
    const { mongo } = req.server;

    try {
        const { firebaseUid } = req.params;
        const page = req.query.page || 1;
        const limit = Math.min(req.query.limit || 20, 100); // Max 100, default 20

        if (!firebaseUid) {
            return reply.code(400).send({
                error: 'Bad Request',
                message: 'Firebase UID is required',
            });
        }

        req.server.log.debug(
            { firebaseUid },
            'Fetching listings for seller by Firebase UID'
        );

        const listingsCollection =
            mongo.db?.collection<PublicListingItem>('listings');

        if (!listingsCollection) {
            return reply.code(500).send({
                error: 'Database error',
            });
        }

        // Build filter for active listings by this seller using Firebase UID
        const filter = {
            user_id: firebaseUid,
            status: 'active' as const,
            // Hide stale listings, matching the feeds
            created_at: { $gte: getListingAgeCutoffSeconds() },
        };

        req.server.log.debug(
            { firebaseUid, filter },
            'Querying seller listings'
        );

        // Get total count for pagination
        const total = await listingsCollection.countDocuments(filter);

        req.server.log.debug(
            { firebaseUid, total, page, limit },
            'Found seller listings'
        );

        // Calculate pagination
        const skip = (page - 1) * limit;
        const totalPages = Math.ceil(total / limit);

        // Find listings sorted by newest first
        const sellerListings = await listingsCollection
            .find(filter)
            .sort({ created_at: -1 }) // Newest first
            .skip(skip)
            .limit(limit)
            .toArray();

        // Transform to API format with signed URLs
        const listings: Listing[] = await Promise.all(
            sellerListings.map(async (item) => {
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
                    contact_details: maskPersonalEmails(item.contact_details),
                };
            })
        );

        return reply.send({
            listings,
            pagination: {
                page,
                limit,
                total,
                totalPages,
                hasMore: page < totalPages,
            },
        });
    } catch (error) {
        req.server.log.error(error, 'Error fetching seller listings');
        return reply.code(500).send({
            error: 'Failed to fetch seller listings',
            message: error instanceof Error ? error.message : 'Unknown error',
        });
    }
}
