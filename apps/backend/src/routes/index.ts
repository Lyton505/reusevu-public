import { FastifyPluginAsync } from 'fastify';
import userRoutes from './users';
import itemsRoutes from './items';
import publicItemsRoutes from './listings';

/**
 * API plugin to register all API routes
 */
const apiPlugin: FastifyPluginAsync = async (server) => {
    // Apply authentication hook to all routes in this plugin
    server.addHook('preHandler', server.requireAuth);

    // Register individual route plugins here
    await server.register(userRoutes, { prefix: '/user' });
    await server.register(itemsRoutes, { prefix: '/items' });
};

export default apiPlugin;
