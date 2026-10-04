/**
 * Favorites/Cart API Routes
 * Allows authenticated users to add/remove items from their cart (favorites)
 */

import { FastifyPluginAsync } from 'fastify';
import { blockNonVerifiedUsers } from '../../utils/blockNonVerifiedUsers.js';
import type { Listing } from '@reusevu/shared-types';
import type { PublicListingItem } from '../../types/archive.js';
import { getCached, setCached, invalidateCache } from '../../utils/redis.js';
import { logger } from 'src/utils/logger.js';
import { getSignedListingImages } from '../../services/s3.js';
import { maskPersonalEmails } from '../../utils/maskEmail.js';
import { getListingAgeCutoffSeconds } from '../../utils/listingAge.js';

const favoritesRoutes: FastifyPluginAsync = async (fastify) => {
    // Require authentication and verification for all favorites routes
    fastify.addHook('preHandler', async (request, reply) => {
        await blockNonVerifiedUsers(request, reply);
    });

    /**
     * Get all favorited listings for the authenticated user
     * GET /apiv1/favorites
     */
    fastify.get('/', async (request, reply) => {
        const { uid } = request.user!;
        const { mongo } = request.server;

        try {
            // Check cache first
            const cacheKey = `favorites:${uid}`;
            const cached = await getCached<{ items: Listing[]; count: number }>(
                cacheKey
            );

            if (cached) {
                request.log.info(`Cache hit for favorites: ${uid}`);
                return reply.send(cached);
            }

            // Get user's favorites array
            const user = await mongo.db
                .collection('users')
                .findOne({ firebaseUid: uid });

            if (!user || !user.favorites || user.favorites.length === 0) {
                const emptyResponse = { items: [], count: 0 };
                // Cache empty response for 1 minute
                logger.info(`No favorites found for user: ${uid}`);
                await setCached(cacheKey, emptyResponse, 60);
                return reply.send(emptyResponse);
            }

            // Fetch all favorited listings (only active ones, exclude sold)
            const listings = await mongo.db
                .collection<PublicListingItem>('listings')
                .find({
                    _id: { $in: user.favorites },
                    status: 'active', // Only include active listings, automatically remove sold ones
                    // Hide stale listings, so a saved item does not outlive
                    // what the feeds and detail page will show
                    created_at: { $gte: getListingAgeCutoffSeconds() },
                })
                .toArray();

            // Get unique group IDs from listings
            const groupIds = [
                ...new Set(listings.map((doc) => doc.group_id).filter(Boolean)),
            ];

            // Fetch group names from groupme_groups collection
            const groups = await mongo.db
                .collection('groupme_groups')
                .find({ group_id: { $in: groupIds } })
                .toArray();

            // Create maps for group_id to group_name and group_id to share_url
            const groupNameMap = new Map(
                groups.map((g) => [g.group_id, g.name])
            );
            const groupShareUrlMap = new Map(
                groups.map((g) => [g.group_id, g.raw?.share_url])
            );

            // Log first listing to debug
            if (listings.length > 0) {
                logger.info(
                    `First favorite listing fetched: ${listings[0].source_id} - ${listings[0].title}`
                );
            }

            // Fetch vanderbilt emails for direct listings
            const directListingUserIds = listings
                .filter((doc) => doc.source === 'direct_listing')
                .map((doc) => doc.user_id)
                .filter(Boolean);

            const vanderbiltEmailMap = new Map<string, string>();
            if (directListingUserIds.length > 0) {
                const users = await mongo.db
                    .collection('users')
                    .find(
                        { firebaseUid: { $in: directListingUserIds } },
                        { projection: { firebaseUid: 1, vanderbiltEmail: 1 } }
                    )
                    .toArray();

                users.forEach((user) => {
                    if (user.vanderbiltEmail) {
                        vanderbiltEmailMap.set(
                            user.firebaseUid,
                            user.vanderbiltEmail
                        );
                    }
                });
            }

            // Transform to Listing type
            const items: Listing[] = listings.map((doc) => ({
                id: doc.source_id,
                source_id: doc.source_id,
                title: doc.title,
                price: doc.price,
                original_price: doc.original_price ?? null,
                image_urls: getSignedListingImages(doc),
                productCategory: doc.productCategory || [],
                condition: doc.condition as any,
                status: doc.status,
                created_at: doc.created_at,
                description: doc.description,
                user_name: doc.user_name,
                user_id: doc.user_id,
                user_avatar_url: doc.user_avatar_url,
                group_id: doc.group_id,
                group_name: groupNameMap.get(doc.group_id) || 'Unknown Group',
                group_share_url: groupShareUrlMap.get(doc.group_id),
                contact_details: maskPersonalEmails(doc.contact_details),
                vanderbiltEmail: doc.user_id
                    ? vanderbiltEmailMap.get(doc.user_id)
                    : undefined,
            }));

            const response = { items, count: items.length };

            // Cache for 5 minutes
            await setCached(cacheKey, response, 300);

            return reply.send(response);
        } catch (error) {
            request.log.error(error, 'Error fetching favorites');
            return reply.code(500).send({
                error: 'internal_server_error',
                message: 'Failed to fetch favorites',
            });
        }
    });

    /**
     * Add a listing to user's favorites
     * POST /apiv1/favorites/:listingId
     */
    fastify.post('/:listingId', async (request, reply) => {
        const { uid } = request.user!;
        const { listingId } = request.params as { listingId: string };
        const { mongo } = request.server;

        logger.info(`Adding to favorites: ${uid} -> ${listingId}`);

        try {
            // Find listing by source_id (GroupMe message ID) - unique platform-wide
            const listing = await mongo.db.collection('listings').findOne({
                source_id: listingId,
                status: 'active',
            });

            if (!listing) {
                return reply.code(404).send({
                    error: 'not_found',
                    message: 'Listing not found or no longer available',
                });
            }

            // Store the actual _id in favorites
            const actualId = listing._id.toString();

            // Add to user's favorites array (if not already present)
            const result = await mongo.db.collection('users').updateOne(
                { firebaseUid: uid },
                {
                    $addToSet: { favorites: actualId }, // Only adds if not already present
                }
            );

            logger.info(
                `Favorite ${result.modifiedCount > 0 ? 'added' : 'already exists'}: ${actualId}`
            );

            // Invalidate cache
            const cacheKey = `favorites:${uid}`;
            await invalidateCache(cacheKey);

            return reply.send({
                success: true,
                added: result.modifiedCount > 0,
            });
        } catch (error) {
            request.log.error(error, 'Error adding to favorites');
            return reply.code(500).send({
                error: 'internal_server_error',
                message: 'Failed to add to favorites',
            });
        }
    });

    /**
     * Remove a listing from user's favorites
     * DELETE /apiv1/favorites/:listingId
     */
    fastify.delete('/:listingId', async (request, reply) => {
        const { uid } = request.user!;
        const { listingId } = request.params as { listingId: string };
        const { mongo } = request.server;

        try {
            // Find listing by source_id (GroupMe message ID) - unique platform-wide
            const listing = await mongo.db
                .collection('listings')
                .findOne({ source_id: listingId });

            if (!listing) {
                return reply.code(404).send({
                    error: 'not_found',
                    message: 'Listing not found',
                });
            }

            const actualId = listing._id.toString();

            // Remove from user's favorites array
            const result = await mongo.db.collection('users').updateOne(
                { firebaseUid: uid },
                {
                    $pull: { favorites: actualId } as any,
                }
            );

            // Invalidate cache
            const cacheKey = `favorites:${uid}`;
            await invalidateCache(cacheKey);

            return reply.send({
                success: true,
                removed: result.modifiedCount > 0,
            });
        } catch (error) {
            request.log.error(error, 'Error removing from favorites');
            return reply.code(500).send({
                error: 'internal_server_error',
                message: 'Failed to remove from favorites',
            });
        }
    });
};

export default favoritesRoutes;
