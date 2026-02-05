/**
 * Search Listings Controller
 *
 * Handles full-text search requests with filters and caching.
 * GET /apiv1/search?q=keyword&filters...
 */

import type { FastifyRequest, FastifyReply } from 'fastify';
import {
    searchListings,
    type SearchParams,
} from '../services/searchService.js';
import type { SearchQueryParams } from '../types/search.js';

/**
 * Parse query parameters into search params
 */
function parseSearchParams(query: SearchQueryParams): SearchParams {
    const filters: SearchParams['filters'] = {};

    // Parse category filter
    if (query.category && query.category !== 'all') {
        filters.category = query.category.split(',').filter(Boolean);
    }

    // Parse condition filter
    if (query.condition) {
        filters.condition = query.condition.split(',').filter(Boolean);
    }

    // Parse price filters
    if (query.minPrice !== undefined) {
        filters.priceMin = query.minPrice;
    }
    if (query.maxPrice !== undefined) {
        filters.priceMax = query.maxPrice;
    }
    if (query.freeOnly) {
        filters.freeOnly = true;
    }

    // Status always active for public search - exclude sold items
    filters.status = ['active'];

    return {
        query: query.q || '',
        filters,
        sortBy: query.sort || 'relevance',
        page: query.page || 1,
        limit: Math.min(query.limit || 30, 100),
    };
}

/**
 * GET /apiv1/search
 * Search listings with full-text query and filters
 */
export async function getSearchListings(
    request: FastifyRequest<{ Querystring: SearchQueryParams }>,
    reply: FastifyReply
): Promise<void> {
    try {
        const searchParams = parseSearchParams(request.query);

        // Validate query
        if (!searchParams.query || searchParams.query.trim().length === 0) {
            return reply.status(400).send({
                error: 'Bad Request',
                message: 'Query parameter "q" is required',
            });
        }

        const results = await searchListings(searchParams);

        return reply.send(results);
    } catch (error) {
        request.log.error({ error }, 'Search listings failed');
        return reply.status(500).send({
            error: 'Internal Server Error',
            message: 'Search operation failed',
        });
    }
}
