import { FastifyPluginAsync } from 'fastify';
import { getAuthenticatedListings } from 'src/controller/getAuthenticatedListings';
import { getAuthenticatedListingById } from 'src/controller/getAuthenticatedListingById';
import { createDirectListing } from 'src/controller/createDirectListing';
import { getMyListings } from 'src/controller/getMyListings';
import { updateListing } from 'src/controller/updateListing';
import { getSellerListings } from 'src/controller/getSellerListings';

/**
 * Authenticated listings routes for platform users
 * All routes in this plugin require authentication
 */
const authenticatedListingsRoutes: FastifyPluginAsync = async (fastify) => {
    // Apply authentication to all routes in this plugin
    fastify.addHook('preHandler', fastify.requireAuth);

    // Get paginated listings with filters
    fastify.get('/listings', getAuthenticatedListings);

    // Get individual listing by ID
    fastify.get('/listings/:id', getAuthenticatedListingById);

    // Get user's own listings
    fastify.get('/my-listings', getMyListings);

    // Get seller's active listings (public profile)
    fastify.get('/listings/seller/:firebaseUid', getSellerListings);

    // Update listing status (mark sold/delete)
    fastify.patch('/listings/:id', updateListing);

    // Create new direct listing (multipart form data handled by @fastify/multipart)
    fastify.post('/listings', createDirectListing);
};

export default authenticatedListingsRoutes;
