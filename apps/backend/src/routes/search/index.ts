/**
 * Search Routes
 *
 * API routes for search functionality:
 * - GET /apiv1/search - Full-text search with filters
 * - GET /apiv1/search/autocomplete - Autocomplete suggestions
 */

import { FastifyPluginAsync } from 'fastify';
import { getSearchListings } from '../../controller/searchListings.js';
import { getSearchAutocomplete } from '../../controller/searchAutocomplete.js';
import { blockNonVerifiedUsers } from 'src/utils/blockNonVerifiedUsers.js';

/**
 * Search routes plugin
 * All routes require authentication (applied by parent plugin)
 */
const searchRoutes: FastifyPluginAsync = async (fastify) => {
    // Require authentication and verification for all favorites routes
    fastify.addHook('preHandler', async (request, reply) => {
        await blockNonVerifiedUsers(request, reply);
    });

    // Full-text search endpoint
    fastify.get('/search', getSearchListings);

    // Autocomplete suggestions endpoint
    fastify.get('/search/autocomplete', getSearchAutocomplete);
};

export default searchRoutes;
