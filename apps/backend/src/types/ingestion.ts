/**
 * Ingestion Worker Type Definitions
 *
 * Types for the GroupMe→Marketplace listing ingestion pipeline.
 */

import type { ArchiveItem } from './archive.js';
import type { ArchivedMessagesCollection } from './groupme.js';
import type { DirectListingJobPayload } from '@reusevu/shared-types';

// ==================== BullMQ Job Payload ====================

/**
 * BullMQ Job Payload for Ingestion Queue (GroupMe messages)
 */
export interface IngestionJobPayload {
    group_id: string;
    message_id: string;
    archive_collection: ArchivedMessagesCollection;
}

/**
 * Combined job payload type for ingestion worker
 * Can be either GroupMe message or direct listing
 */
export type CombinedIngestionJobPayload =
    | IngestionJobPayload
    | DirectListingJobPayload;

// ==================== Ingestion Stages ====================

/**
 * Ingestion stages for tracking processing state
 */
export type IngestionStage =
    | 'claimed'
    | 'system_skipped'
    | 'rekognition_reject'
    | 'llm_skipped'
    | 'empty_skipped'
    | 'llm_parse_error'
    | 'llm_invalid'
    | 'duplicate_skipped'
    | 'seller_reply' // Seller's reply under their own listing, judged
    | 'listing_reply' // Someone else's reply under a listing; never listed
    | 'reply_unresolved' // Quoted message never finished ingesting
    | 'listing_created';

/**
 * Extended ArchiveItem with ingestion tracking
 */
export interface ArchiveItemWithIngestion extends ArchiveItem {
    ingested?: boolean;
    ingested_stage?: IngestionStage;
    ingested_at?: string; // ISO timestamp
    ingested_by?: string; // Worker ID
    duplicate_of?: string; // Listing this message was a cross-post of
    reply_listing_id?: string; // Listing a seller reply updated
}

// ==================== Dead Letter Queue ====================

/**
 * Dead Letter Queue Entry for permanent failures
 */
export interface DeadLetterDocument {
    _id: string; // ${group_id}:${message_id}
    group_id: string;
    message_id: string;
    archive_collection: string;
    error_type: 'not_found' | 'parse_error' | 'schema_error' | 'unknown';
    error_message: string;
    error_stack?: string;
    created_at: string; // ISO timestamp
    job_data: IngestionJobPayload;
}

// ==================== AWS Rekognition Records ====================

/**
 * AWS Rekognition Moderation Label
 */
export interface ModerationLabel {
    Name: string;
    Confidence: number;
    ParentName?: string;
}

/**
 * AWS Rekognition Vision Label (from DetectLabels)
 * Used as non-authoritative hints for LLM categorization
 */
export interface VisionLabel {
    Name: string;
    Confidence: number;
    Categories?: string[];
}

/**
 * AWS Rekognition Rejection Record
 */
export interface AWSRejectedInputDocument {
    _id: string; // ${group_id}:${message_id}
    group_id: string;
    message_id: string;
    created_at: number; // From original message
    text: string;
    image_urls: string[];
    moderation_labels: ModerationLabel[];
    rejected_at: string; // ISO timestamp
}

// ==================== Invalid Listings ====================

/**
 * Invalid Listing (LLM classified as invalid)
 */
export interface InvalidListingDocument {
    _id: string; // gm:${group_id}:${message_id}
    group_id: string;
    message_id: string;
    text: string;
    created_at: number;
    llm_reason?: string; // Extracted from LLM response
    rejected_at: string; // ISO timestamp
}

// ==================== LLM Output Storage ====================

/**
 * LLM Classifier Output Schema
 */
export interface LLMClassifierOutput {
    intent: 'buy' | 'sell' | 'invalid';
    title?: string;
    description?: string;
    price?: number | null;
    condition?: 'new' | 'like-new' | 'good' | 'fair' | 'poor' | null;
    reason?: string; // For invalid category
    productCategory?: Array<
        | 'electronics'
        | 'furniture'
        | 'clothing'
        | 'textbooks'
        | 'appliances'
        | 'sports-equipment'
        | 'musical-instruments'
        | 'tools'
        | 'toys'
        | 'games'
        | 'vehicles'
        | 'other'
    >;
}

/**
 * LLM Output Storage (for audit trail)
 */
export interface LLMOutputDocument {
    _id: string; // gm:${group_id}:${message_id}
    group_id: string;
    message_id: string;
    prompt_version: string; // e.g., "v1.0"
    model: string; // e.g., "openai/gpt-4o-mini"
    input: {
        text: string;
        has_images: boolean;
        image_count: number;
        vision_labels?: VisionLabel[];
    };
    raw_response: string; // Full LLM response
    parsed_output: LLMClassifierOutput | null;
    parse_error?: string;
    created_at: string; // ISO timestamp
    tokens_used?: number;
    rate_limit?: {
        limit_requests?: number;
        remaining_requests?: number;
        limit_tokens?: number;
        remaining_tokens?: number;
        reset_time?: string;
    };
}

// ==================== Marketplace Listings ====================

/**
 * Marketplace Listing Document
 */
export interface ListingDocument {
    _id: string; // gm:${group_id}:${message_id}
    source: 'groupme';
    source_id: string; // message_id
    group_id: string;

    // Listing metadata
    intent: 'buy' | 'sell';
    title: string;
    description: string;
    price: number | null;
    condition: 'new' | 'like-new' | 'good' | 'fair' | 'poor' | null;
    productCategory: string[];

    // Original message data
    original_text: string;
    image_urls: string[];
    created_at: number; // Original message timestamp

    // User info from GroupMe
    user_id: string;
    user_name: string;
    user_avatar_url: string | null;

    // Processing metadata
    ingested_at: string; // ISO timestamp
    llm_model: string;
    llm_prompt_version: string;

    // Marketplace status. 'sold' and 'inactive' are written by the seller
    // reply processor, the seller dashboard, and the dedupe script.
    status: 'active' | 'sold' | 'inactive' | 'archived' | 'deleted';
    archived_at?: string;
    sold_at?: string; // ISO timestamp of the reply that marked it sold
    status_source?: 'seller_reply'; // Set while a reply holds the status
    last_reply_at?: number; // created_at of the newest judged seller reply

    // Price before the first cut; see Listing.original_price
    original_price?: number | null;

    // Moderation and duplicate suppression
    hide?: boolean;
    hideReason?: string;
    duplicate_of?: string; // Earlier listing this one cross-posts

    // S3 and CloudFront
    listing_img_s3_keys?: string[]; // S3 keys for dynamic URL generation
    listing_img_urls?: string[]; // Deprecated: Pre-generated CloudFront URLs
    image_hash?: string; // dHash of the first image, for duplicate matching
    last_url_refresh?: string; // Deprecated: Last refresh timestamp
}

// ==================== Worker Result Types ====================

/**
 * Result returned from worker processing
 */
export interface IngestionResult {
    success: boolean;
    reason:
        | 'already_processed'
        | 'system_message'
        | 'rekognition_reject'
        | 'llm_invalid'
        | 'duplicate'
        | 'seller_reply'
        | 'listing_reply'
        | 'listing_created'
        | 'parse_error'
        | 'dead_letter';
    intent?: 'buy' | 'sell' | 'invalid';
    listing_id?: string;
    flagged_images?: number;
}

// ==================== Collection Names ====================

export const INGESTION_COLLECTIONS = {
    LISTINGS: 'listings',
    INVALID_LISTINGS: 'invalid_listings',
    AWS_REJECTED_INPUTS: 'aws_rejected_inputs',
    LLM_OUTPUTS: 'llm_outputs',
    DEAD_LETTERS: 'dead_letters',
} as const;
