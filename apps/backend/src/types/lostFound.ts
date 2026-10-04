/**
 * Lost And Found Storage Types
 *
 * Items from the "Lost and Found, Vandy!" GroupMe group live in their own
 * collection, separate from marketplace and housing listings.
 */

import type {
    LostFoundCategory,
    LostFoundKind,
    LostFoundStatus,
} from '@reusevu/shared-types';
import type { LostFoundClassifierOutput } from '../services/lostFoundPrompt.js';

export const LOST_FOUND_COLLECTIONS = {
    ITEMS: 'lost_found_items',
    LLM_OUTPUTS: 'lost_found_llm_outputs',
} as const;

/**
 * A lost or found item as stored in MongoDB.
 */
export interface LostFoundItemDocument {
    _id: string; // gm:${group_id}:${message_id}
    source: 'groupme';
    source_id: string; // message_id of the first post
    group_id: string;

    kind: LostFoundKind;
    item: string;
    category: LostFoundCategory;
    description: string;
    color: string | null;
    brand: string | null;
    location: string | null;
    current_location: string | null;
    happened_on: string | null; // YYYY-MM-DD

    // Original message data
    original_text: string;
    image_urls: string[];
    listing_img_s3_keys?: string[];
    created_at: number; // Unix seconds of the first post
    last_posted_at: number; // Unix seconds of the newest follow-up
    followup_message_ids: string[];

    // Poster info from GroupMe
    user_id: string;
    user_name: string;
    user_avatar_url: string | null;

    // Processing metadata
    ingested_at: string; // ISO timestamp
    llm_model: string;
    llm_prompt_version: string;

    status: LostFoundStatus;
    resolved_at?: string; // ISO timestamp of the follow-up that resolved it
    hide?: boolean;
    hideReason?: string;
}

/**
 * Raw classifier output kept for auditing and prompt tuning.
 */
export interface LostFoundLLMOutputDocument {
    _id: string; // gm:${group_id}:${message_id}
    group_id: string;
    message_id: string;
    prompt_version: string;
    model: string;
    input_text: string;
    raw_response: string;
    parsed_output: LostFoundClassifierOutput;
    created_at: string; // ISO timestamp
    tokens_used?: number;
}
