/**
 * Search Autocomplete Controller
 *
 * Handles autocomplete/suggestion requests.
 * GET /apiv1/search/autocomplete?q=keyword&limit=5
 */

import type { FastifyRequest, FastifyReply } from 'fastify';
import { getAutocompleteSuggestions } from '../services/searchService.js';

interface AutocompleteQueryParams {
    q: string;
    limit?: number;
}

/**
 * GET /apiv1/search/autocomplete
 * Get autocomplete suggestions for search input
 */
export async function getSearchAutocomplete(
    request: FastifyRequest<{ Querystring: AutocompleteQueryParams }>,
    reply: FastifyReply
): Promise<void> {
    try {
        const { q, limit = 5 } = request.query;

        // Validate query
        if (!q || q.trim().length < 2) {
            return reply.send({
                suggestions: [],
                query: q || '',
            });
        }

        const suggestions = await getAutocompleteSuggestions(
            q,
            Math.min(limit, 8)
        );

        return reply.send({
            suggestions,
            query: q,
        });
    } catch (error) {
        request.log.error({ error }, 'Autocomplete failed');
        return reply.status(500).send({
            error: 'Internal Server Error',
            message: 'Autocomplete operation failed',
        });
    }
}
