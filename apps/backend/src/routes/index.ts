import { FastifyPluginAsync } from 'fastify';
import userRoutes from './users';

/**
 * API plugin to register all API routes
 */
const apiPlugin: FastifyPluginAsync = async (server) => {
    server.addHook('preHandler', server.requireAuth());

    // Register individual route plugins here
    await server.register(userRoutes, { prefix: '/user' });
};

export default apiPlugin;
