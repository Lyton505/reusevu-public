/**
 * Search Configuration
 *
 * Index settings and data transformation for Meilisearch.
 * Defines searchable attributes, filters, ranking rules, etc.
 */

import type { ListingDocument } from '../types/ingestion.js';
import type { PublicListingItem } from '../types/archive.js';

/**
 * Search document structure for Meilisearch
 */
export interface SearchDocument {
    id: string;
    source_id: string;
    title: string;
    description: string;
    price: number | null;
    original_price: number | null;
    price_bucket: string;
    category: string[];
    condition: string | null;
    status: string;
    intent: 'buy' | 'sell';
    created_at: number;
    image_s3_keys: string[];
    seller_name: string;
}

/**
 * Price buckets for faceted filtering
 */
export function getPriceBucket(price: number | null): string {
    if (price === null || price === 0) return 'free';
    if (price < 50) return 'under-50';
    if (price < 100) return '50-100';
    if (price < 500) return '100-500';
    return '500-plus';
}

/**
 * Transforms a ListingDocument to SearchDocument format
 */
export function transformListingForSearch(
    listing: ListingDocument | PublicListingItem
): SearchDocument {
    const doc = listing as any;

    return {
        // Use source_id as the document ID - GroupMe message IDs are unique platform-wide
        // This is compatible with MeiliSearch (alphanumeric only)
        id: doc.source_id,
        source_id: doc.source_id,
        title: doc.title || '',
        description: doc.description || '',
        price: doc.price ?? null,
        original_price: doc.original_price ?? null,
        price_bucket: getPriceBucket(doc.price),
        category: doc.productCategory || [],
        condition: doc.condition || null,
        status: doc.status || 'active',
        intent: doc.intent || 'sell',
        created_at: doc.created_at || Math.floor(Date.now() / 1000),
        image_s3_keys: doc.listing_img_s3_keys || [],
        seller_name: doc.user_name || '',
    };
}

/**
 * Initial index settings for Meilisearch
 * Call this once during setup or when reindexing
 */
export async function configureIndexSettings(index: any): Promise<void> {
    // Configure searchable attributes with weights
    await index.updateSettings({
        searchableAttributes: [
            'title', // Primary search field
            'description', // Secondary search field
        ],
        displayedAttributes: [
            'id',
            'source_id',
            'title',
            'price',
            'original_price',
            'price_bucket',
            'category',
            'condition',
            'status',
            'intent',
            'created_at',
            'image_s3_keys',
            'seller_name',
        ],
        filterableAttributes: [
            'source_id',
            'category',
            'condition',
            'status',
            'intent',
            'price_bucket',
            'created_at',
            'image_s3_keys',
        ],
        sortableAttributes: ['created_at', 'price'],
        rankingRules: [
            'words', // Number of query words matching
            'typo', // Typo tolerance
            'proximity', // Word proximity
            'attribute', // Attribute priority (title > description)
            'sort', // User-chosen sort order
            'exactness', // Exact word matches
        ],
        typoTolerance: {
            enabled: true,
            minWordSizeForTypos: {
                oneTypo: 4,
                twoTypos: 8,
            },
        },
        faceting: {
            maxValuesPerFacet: 100,
            sortFacetValuesBy: {
                '*': 'alpha',
            },
        },
        pagination: {
            maxTotalHits: 10000,
        },
    });

    // Configure synonyms if needed in the future
    // await index.updateSynonyms({
    //     'sofa': ['couch'],
    //     'couch': ['sofa'],
    // });
}

/**
 * Queue names for search indexing
 */
export const SEARCH_QUEUE_NAMES = {
    UPSERT: 'search.index.upsert',
    DELETE: 'search.index.delete',
    FULL_REINDEX: 'search.index.full-reindex',
} as const;

/**
 * Job payloads for search indexing
 */
export interface SearchIndexJobPayload {
    listingId: string;
    listingData?: SearchDocument;
}

export interface SearchDeleteJobPayload {
    listingId: string;
}

export interface FullReindexJobPayload {
    batchSize?: number;
    startFrom?: string;
}
