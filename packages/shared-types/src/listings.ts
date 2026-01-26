/**
 * Listing status values
 */
export type ListingStatus = 'active' | 'sold' | 'inactive';

/**
 * Listing condition values
 */
export type ListingCondition = 'new' | 'like-new' | 'good' | 'fair' | 'poor';

/**
 * Core listing document structure
 */
export interface Listing {
    /** Unique identifier for the listing */
    id: string;

    /** Source ID from GroupMe (format: 2XXXXXXXXXXXXX) */
    source_id: string;

    /** Listing title */
    title: string;

    /** Price in dollars (null for "Best Offer") */
    price: number | null;

    /** CloudFront signed URLs for listing images */
    image_urls: string[];

    /** Product categories (can have multiple) */
    productCategory: string[];

    /** Item condition */
    condition: ListingCondition | null;

    /** Current status of the listing */
    status: ListingStatus;

    /** Unix timestamp (seconds) when listing was created */
    created_at: number;

    /** Optional description */
    description?: string;

    /** Seller information */
    seller?: {
        name: string;
        user_id: string;
        avatar_url?: string;
    };
}

/**
 * Paginated listings response from API
 */
export interface ListingsResponse {
    /** Array of listings for current page */
    items: Listing[];

    /** Pagination metadata */
    pagination: {
        /** Current page number (1-indexed) */
        page: number;

        /** Number of items per page */
        limit: number;

        /** Total number of items matching filter */
        total: number;

        /** Total number of pages */
        totalPages: number;

        /** Whether there are more pages */
        hasMore: boolean;
    };
}

/**
 * Single listing detail response
 */
export interface ListingDetailResponse {
    listing: Listing;
}

/**
 * Listing query parameters for filtering/sorting
 */
export interface ListingQueryParams {
    /** Category filter (use 'all' for no filter) */
    category?: string;

    /** Sort option */
    sortBy?: 'newest' | 'price-asc' | 'price-desc';

    /** Page number (1-indexed) */
    page?: number;

    /** Items per page (default: 30) */
    limit?: number;

    /** Minimum price filter */
    minPrice?: number;

    /** Maximum price filter */
    maxPrice?: number;

    /** Condition filter */
    condition?: ListingCondition[];

    /** Include free items only */
    freeOnly?: boolean;
}
