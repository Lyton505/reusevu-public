import { FastifyPluginAsync } from 'fastify';
import userRoutes from './users';
import itemsRoutes from './items';
import listingsRoutes from './listings';
import searchRoutes from './search';
import favoritesRoutes from './favorites';
import housingRoutes from './housing';
import lostFoundRoutes from './lostFound';
import { blockUnauthenticatedUsers } from '../utils/blockNonVerifiedUsers';

/**
 * API plugin to register all API routes
 */
const apiPlugin: FastifyPluginAsync = async (server) => {
    // Apply authentication hook to all routes in this plugin
    server.addHook('preHandler', server.requireAuth);

    // Reject requests with no authenticated user attached
    server.addHook('preHandler', async (request, reply) => {
        await blockUnauthenticatedUsers(request, reply);
    });

    // Register individual route plugins here
    // allow user routes even for non-verified users
    await server.register(userRoutes, { prefix: '/user' });

    //// all routes below require verified users !!!
    await server.register(itemsRoutes, { prefix: '/items' });

    // Register authenticated listings routes (requires auth)
    await server.register(listingsRoutes);

    // Register favorites/cart routes (requires auth + verification)
    await server.register(favoritesRoutes, { prefix: '/favorites' });

    // Register search routes (requires auth)
    await server.register(searchRoutes);

    // Register housing routes (requires auth + verification)
    await server.register(housingRoutes);

    // Register lost and found routes (requires auth + verification)
    await server.register(lostFoundRoutes);
};

export default apiPlugin;
