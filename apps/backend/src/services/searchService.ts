/**
 * Search Service
 *
 * Handles all search operations with Meilisearch including:
 * - Full-text search with filters
 * - Autocomplete/suggestions
 * - Faceted search results
 * - Cache integration for performance
 */

import { getListingsIndex } from './meilisearch.js';
import { config } from '../config/env.js';
import {
    getCached,
    setCached,
    generateListingsCacheKey,
} from '../utils/redis.js';
import { generateCloudFrontSignedUrl } from './s3.js';
import type { Listing } from '@reusevu/shared-types';
import type { SearchResponse, AutocompleteResult } from '../types/search.js';
import { getListingAgeCutoffSeconds } from '../utils/listingAge.js';

// ==================== Types ====================

export interface SearchFilters {
    category?: string[];
    condition?: string[];
    status?: string[];
    priceMin?: number;
    priceMax?: number;
    freeOnly?: boolean;
}

export interface SearchParams {
    query: string;
    filters?: SearchFilters;
    sortBy?: 'relevance' | 'newest' | 'price-asc' | 'price-desc' | 'direct';
    page?: number;
    limit?: number;
}

// ==================== Helper Functions ====================

/**
 * Generates cache key for search query
 */
function generateSearchCacheKey(params: SearchParams): string {
    const parts = ['search', params.query.toLowerCase().trim()];

    if (params.filters?.category?.length) {
        parts.push(`cat:${params.filters.category.join(',')}`);
    }
    if (params.filters?.condition?.length) {
        parts.push(`cond:${params.filters.condition.join(',')}`);
    }
    if (params.filters?.priceMin !== undefined) {
        parts.push(`min:${params.filters.priceMin}`);
    }
    if (params.filters?.priceMax !== undefined) {
        parts.push(`max:${params.filters.priceMax}`);
    }
    if (params.filters?.freeOnly) {
        parts.push('free');
    }
    if (params.sortBy && params.sortBy !== 'relevance') {
        parts.push(`sort:${params.sortBy}`);
    }
    parts.push(`page:${params.page || 1}`);
    parts.push(`limit:${params.limit || 30}`);

    return parts.join(':');
}

/**
 * Build Meilisearch filter string from filters
 */
function buildFilterString(
    filters: SearchFilters,
    sortBy?: string
): string | undefined {
    const filterParts: string[] = [];

    // Status filter (default to active)
    if (filters.status?.length) {
        filterParts.push(
            `status IN [${filters.status.map((s) => `'${s}'`).join(', ')}]`
        );
    } else {
        filterParts.push(`status = 'active'`);
    }

    // Intent filter - only show 'sell' listings (items for sale)
    filterParts.push(`intent = 'sell'`);

    // Image filter - only show items with images
    filterParts.push(`image_s3_keys IS NOT EMPTY`);

    // Age filter - hide listings older than the visibility window
    filterParts.push(`created_at >= ${getListingAgeCutoffSeconds()}`);

    // Direct/Verified filter - only show listings with source_id starting with "98"
    if (sortBy === 'direct') {
        filterParts.push(`source_id >= '98' AND source_id < '99'`);
    }

    // Category filter
    if (filters.category?.length) {
        // Meilisearch array contains filter
        const catFilters = filters.category.map((cat) => `category = '${cat}'`);
        filterParts.push(`(${catFilters.join(' OR ')})`);
    }

    // Condition filter
    if (filters.condition?.length) {
        const condFilters = filters.condition.map((c) => `condition = '${c}'`);
        filterParts.push(`(${condFilters.join(' OR ')})`);
    }

    // Price filters
    if (filters.freeOnly) {
        filterParts.push(`(price = 0 OR price IS NULL)`);
    } else {
        if (filters.priceMin !== undefined && filters.priceMax !== undefined) {
            filterParts.push(
                `price >= ${filters.priceMin} AND price <= ${filters.priceMax}`
            );
        } else if (filters.priceMin !== undefined) {
            filterParts.push(`price >= ${filters.priceMin}`);
        } else if (filters.priceMax !== undefined) {
            filterParts.push(`price <= ${filters.priceMax}`);
        }
    }

    return filterParts.length > 0 ? filterParts.join(' AND ') : undefined;
}

/**
 * Get sort configuration for Meilisearch
 */
function getSortConfig(sortBy: SearchParams['sortBy']): string[] | undefined {
    switch (sortBy) {
        case 'direct':
        case 'newest':
            return ['created_at:desc'];
        case 'price-asc':
            return ['price:asc'];
        case 'price-desc':
            return ['price:desc'];
        case 'relevance':
        default:
            // Default ranking (includes time-based via rankingRules)
            return undefined;
    }
}

/**
 * Transform Meilisearch hit to Listing format
 */
function transformHitToListing(hit: any): Listing {
    // hit.id is now the source_id (GroupMe message ID) - unique platform-wide
    const sourceId = hit.id;

    // Generate signed CloudFront URLs from S3 keys
    const imageUrls = (hit.image_s3_keys || []).map((s3Key: string) => {
        return generateCloudFrontSignedUrl(s3Key).url;
    });

    return {
        id: sourceId,
        source_id: sourceId,
        title: hit.title,
        price: hit.price,
        original_price: hit.original_price ?? null,
        image_urls: imageUrls,
        productCategory: hit.category || [],
        condition: hit.condition,
        status: hit.status,
        created_at: hit.created_at,
        description: hit.description,
        seller: {
            name: hit.seller_name || 'Unknown',
            user_id: '', // Not exposed in search
        },
    };
}

// ==================== Search Functions ====================

/**
 * Perform full search with caching
 */
export async function searchListings(
    params: SearchParams
): Promise<SearchResponse> {
    const cacheKey = generateSearchCacheKey(params);
    const page = params.page || 1;
    const limit = Math.min(params.limit || 30, 100);

    // Try cache first
    const cached = await getCached<SearchResponse>(cacheKey);
    if (cached) {
        return cached;
    }

    // Build query
    const index = getListingsIndex();
    const filterString = buildFilterString(params.filters || {}, params.sortBy);
    const sortConfig = getSortConfig(params.sortBy);

    // Execute search
    const searchResults = await index.search(params.query, {
        filter: filterString,
        sort: sortConfig,
        limit,
        offset: (page - 1) * limit,
        attributesToRetrieve: [
            'id',
            'title',
            'price',
            'original_price',
            'category',
            'condition',
            'status',
            'created_at',
            'image_s3_keys',
            'seller_name',
            'description',
        ],
    });

    // Transform results
    const listings = searchResults.hits.map(transformHitToListing);
    const total = searchResults.estimatedTotalHits ?? 0;
    const totalPages = Math.ceil(total / limit);

    const response: SearchResponse = {
        items: listings,
        pagination: {
            page,
            limit,
            total,
            totalPages,
            hasMore: page < totalPages,
        },
        query: params.query,
        processingTimeMs: searchResults.processingTimeMs,
    };

    // Cache results
    await setCached(cacheKey, response, config.SEARCH_CACHE_TTL_SEARCH);

    return response;
}

/**
 * Get autocomplete suggestions
 */
export async function getAutocompleteSuggestions(
    query: string,
    limit: number = 5
): Promise<AutocompleteResult[]> {
    if (!query || query.trim().length < 2) {
        return [];
    }

    const cacheKey = `search:autocomplete:${query.toLowerCase().trim()}:${limit}`;

    // Try cache first
    const cached = await getCached<AutocompleteResult[]>(cacheKey);
    if (cached) {
        return cached;
    }

    // Build query
    const index = getListingsIndex();

    const searchResults = await index.search(query, {
        limit,
        attributesToRetrieve: [
            'id',
            'title',
            'price',
            'image_s3_keys',
            'status',
        ],
        filter: `status = 'active' AND intent = 'sell' AND image_s3_keys IS NOT EMPTY AND created_at >= ${getListingAgeCutoffSeconds()}`,
    });

    const suggestions: AutocompleteResult[] = searchResults.hits.map(
        (hit: any) => {
            // Generate signed URL from first S3 key if available
            const imageUrl = hit.image_s3_keys?.[0]
                ? generateCloudFrontSignedUrl(hit.image_s3_keys[0]).url
                : null;

            return {
                id: hit.id,
                title: hit.title,
                price: hit.price,
                imageUrl,
            };
        }
    );

    // Cache results (shorter TTL for autocomplete)
    await setCached(
        cacheKey,
        suggestions,
        config.SEARCH_CACHE_TTL_AUTOCOMPLETE
    );

    return suggestions;
}

/**
 * Get facet counts for filters
 */
export async function getFacetCounts(
    query: string,
    filters: SearchFilters,
    sortBy?: string
): Promise<{
    categories: Record<string, number>;
    conditions: Record<string, number>;
    priceBuckets: Record<string, number>;
}> {
    const index = getListingsIndex();
    const filterString = buildFilterString(filters, sortBy);

    const searchResults = await index.search(query, {
        filter: filterString,
        facets: ['category', 'condition', 'price_bucket'],
        limit: 0, // Don't need hits, just facets
    });

    const facetDistribution = searchResults.facetDistribution || {};

    return {
        categories: facetDistribution.category || {},
        conditions: facetDistribution.condition || {},
        priceBuckets: facetDistribution.price_bucket || {},
    };
}
