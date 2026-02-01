/**
 * Search Types
 *
 * Type definitions for search functionality
 */

import type { Listing } from '@reusevu/shared-types';

/**
 * Search response structure
 */
export interface SearchResponse {
    items: Listing[];
    pagination: {
        page: number;
        limit: number;
        total: number;
        totalPages: number;
        hasMore: boolean;
    };
    query: string;
    processingTimeMs?: number;
}

/**
 * Autocomplete suggestion result
 */
export interface AutocompleteResult {
    id: string;
    title: string;
    price: number | null;
    imageUrl: string | null;
}

/**
 * Search query parameters
 */
export interface SearchQueryParams {
    q: string;
    category?: string;
    condition?: string;
    minPrice?: number;
    maxPrice?: number;
    freeOnly?: boolean;
    sort?: 'relevance' | 'newest' | 'price-asc' | 'price-desc';
    page?: number;
    limit?: number;
}
