/**
 * Listing interface matching the backend schema
 */
export interface Listing {
    id: string; // Format: "gm:group_id:source_id"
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
