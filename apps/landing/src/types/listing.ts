/**
 * Listing interface matching the backend schema
 *
 * ID Format:
 * - id: GroupMe message ID, unique platform-wide (e.g., "176892227048914543")
 */
export interface Listing {
    id: string; // GroupMe message ID (source_id)
    title: string;
    condition: string | null;
    created_at: number; // Unix timestamp
    image_urls: string[];
    price: number;
    productCategory: string[];
    status: 'active' | 'sold' | 'inactive';
}

/**
 * API response for recent listings endpoint
 */
export interface RecentListingsResponse {
    listings: Listing[];
    total: number;
}
