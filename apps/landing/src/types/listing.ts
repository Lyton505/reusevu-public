/**
 * Listing interface matching the backend schema
 */
export interface Listing {
    _id: string;
    source: 'groupme';
    source_id: string;
    group_id: string;

    // Listing metadata
    category: 'buy' | 'sell';
    title: string;
    description: string;
    price: number | null;
    condition: 'new' | 'like-new' | 'good' | 'fair' | 'poor' | null;
    productCategory: string[];

    // Original message data
    original_text: string;
    image_urls: string[];
    created_at: number; // Unix timestamp

    // User info
    user_id: string;
    user_name: string;
    user_avatar_url: string | null;

    // Processing metadata
    ingested_at: string; // ISO timestamp
    llm_model: string;
    llm_prompt_version: string;

    // Marketplace status
    status: 'active' | 'archived' | 'deleted';
}

/**
 * API response for recent listings endpoint
 */
export interface RecentListingsResponse {
    listings: Listing[];
    total: number;
}
