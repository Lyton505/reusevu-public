/**
 * Archive Item Type Definitions
 *
 * These types represent the structure of archived items retrieved from the database.
 */

/**
 * Represents a reply attachment within an archived message
 */
export interface ArchiveReplyAttachment {
    type: 'file' | 'image' | 'mentions' | 'reply' | 'video';
    user_id: string;
    reply_id: string;
    base_reply_id: string;
}

/**
 * Raw message data as stored in the archive
 */
export interface ArchiveRawMessage {
    attachments: ArchiveReplyAttachment[];
    avatar_url: string | null;
    created_at: number;
    favorited_by: string[];
    group_id: string;
    id: string;
    name: string;
    sender_id: string;
    sender_type: 'user' | 'system';
    source_guid: string;
    system: boolean;
    text: string;
    user_id: string;
    platform: string;
    pinned_at: string | null;
    pinned_by: string;
}

/**
 * Ingestion metadata for archived messages
 */
export interface ArchiveIngestionMetadata {
    source: 'backfill' | 'webhook';
    fetched_at: string; // ISO timestamp
}

/**
 * Represents an archived item retrieved from the database
 */
export interface ArchiveItem {
    _id: string;
    avatar_url: string | null;
    base_reply_id?: string;
    created_at: number;
    favorited_by: string[];
    group_id: string;
    ingestion: ArchiveIngestionMetadata;
    name: string;
    raw: ArchiveRawMessage;
    reply_id?: string;
    system: boolean;
    text: string;
    user_id: string;
    ingested?: boolean; // Set to true by the ingestion engine once processed
}

/**
 * Represents a public listing item created from ingested messages
 */
export interface PublicListingItem {
    _id: string; // Format: "gm:group_id:source_id" or "direct:source_id"
    condition: string | null;
    created_at: number; // Unix timestamp
    description: string;
    group_id?: string; // Optional for direct listings
    hide?: boolean; // Optional field to hide item from public view
    image_urls: string[];
    ingested_at: string; // ISO timestamp
    intent: 'sell' | 'buy' | null;
    llm_model: string;
    llm_prompt_version: string;
    original_text: string;
    price: number | null; // null for "Best Offer"
    original_price?: number | null; // Price before a seller's first cut
    productCategory: string[];
    source: 'groupme' | 'direct_listing' | string;
    source_id: string;
    status: 'active' | 'sold' | 'inactive' | 'pending';
    title: string;
    user_avatar_url?: string; // Optional for direct listings
    user_id: string;
    user_name: string;
    listing_img_s3_keys?: string[]; // S3 keys for dynamic URL generation
    listing_img_urls?: string[]; // Deprecated: Pre-generated CloudFront URLs
    last_url_refresh?: string; // Deprecated: Last refresh timestamp
    contact_details?: string; // Contact info for direct listings
    rejection_reason?: string; // Reason if listing was rejected
    updated_at?: number; // Unix timestamp of last update
}
