import { nanoid } from 'nanoid';

/**
 * Listing status values
 */
export type ListingStatus = 'active' | 'sold' | 'inactive' | 'pending';

/**
 * Listing condition values
 */
export type ListingCondition = 'new' | 'like-new' | 'good' | 'fair' | 'poor';

/**
 * Pickup location options for direct listings
 */
export type PickupLocation = 'Rand Hall' | 'FGH' | 'Buttrick' | 'Other';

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

    /**
     * Price before the seller's first price cut, or null when the price was
     * never reduced. Shown struck through beside `price`.
     */
    original_price?: number | null;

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
    user_object_id?: string;
    user_avatar_url?: string;
    /** GroupMe group ID this listing belongs to */
    group_id?: string;

    /** GroupMe group name */
    group_name?: string;

    /** GroupMe group share URL to join the group */
    group_share_url?: string;

    /** Contact details for direct listings (phone, email, etc.) */
    contact_details?: string;

    /** Seller's Vanderbilt email (for direct listings) */
    vanderbiltEmail?: string;

    /** Rejection reason if listing was rejected during processing */
    rejection_reason?: string;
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

/**
 * Payload for direct listing processing jobs
 */
export interface DirectListingJobPayload {
    /** Unique listing ID (generated with nano ID, starts with 98) */
    listing_id: string;

    /** Source ID (same as listing_id for direct listings) */
    source_id: string;

    /** Firebase user ID */
    user_id: string;

    /** User's display name */
    user_name: string;

    /** User's avatar URL */
    user_avatar_url?: string;

    /** Listing title from form */
    title: string;

    /** Listing description from form */
    description: string;

    /** Price in dollars (null for OBO) */
    price: number | null;

    /** User-selected condition */
    condition?: ListingCondition;

    /** Contact details (phone, email, etc.) */
    contact_details?: string;

    /** Image file buffers for async upload */
    image_buffers: Array<{
        buffer: Buffer;
        filename: string;
        mimetype: string;
    }>;

    /** Source type identifier */
    source: 'direct_listing';
}

/**
 * Generate a unique listing ID for direct listings
 * Format: 98 + 12-character nano ID
 * Example: 98abc123xyz789
 *
 * @returns Unique listing ID starting with "98"
 */
export function generateDirectListingId(): string {
    return `98${nanoid(12)}`;
}
