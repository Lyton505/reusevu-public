import { FastifyPluginAsync } from 'fastify';
import {
    saveOAuthStateHandler,
    validateOAuthStateHandler,
} from '../../controller/oauthState.js';

/**
 * OAuth routes for state management
 */
const oauthRoutes: FastifyPluginAsync = async (fastify) => {
    // All routes require authentication
    fastify.addHook('preHandler', fastify.requireAuth);

    // Save OAuth state to Redis
    fastify.post('/state', saveOAuthStateHandler);

    // Validate OAuth state from Redis
    fastify.get('/state/:state', validateOAuthStateHandler);
};

export default oauthRoutes;
