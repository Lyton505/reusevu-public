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
 *
 * ID Format Note:
 * - id: GroupMe message ID (source_id), unique platform-wide
 * - source_id: Same as id, kept for backward compatibility
 * - Both are numeric strings like "176892227048914543"
 */
export interface Listing {
    /**
     * Unique identifier for the listing
     * This is the GroupMe message ID (source_id), which is unique across all groups
     */
    id: string;

    /**
     * Source ID from GroupMe (same as id)
     * Kept for backward compatibility
     */
    source_id: string;

    /** Listing title */
    title: string;

    /** Price in dollars (null for "Best Offer") */
    price: number | null;

    /** Signed CloudFront URLs for listing images */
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
    user_name?: string;
    user_id?: string;
    user_avatar_url?: string;
    /** GroupMe group ID this listing belongs to */
    group_id?: string;

    /** GroupMe group name */
    group_name?: string;

    /** GroupMe group share URL to join the group */
    group_share_url?: string;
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
