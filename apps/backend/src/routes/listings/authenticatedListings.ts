import { FastifyPluginAsync } from 'fastify';
import { getAuthenticatedListings } from 'src/controller/getAuthenticatedListings';
import { getAuthenticatedListingById } from 'src/controller/getAuthenticatedListingById';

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
};

export default authenticatedListingsRoutes;
