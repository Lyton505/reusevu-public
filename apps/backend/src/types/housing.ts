/**
 * Housing Listing Storage Types
 *
 * Housing posts from the Vandy Housing GroupMe group live in their own
 * collection, since they share almost no fields with marketplace items.
 */

import type {
    HousingDistanceSource,
    HousingGender,
    HousingKind,
    HousingLeaseType,
    HousingListingType,
    HousingStatus,
} from '@reusevu/shared-types';
import type {
    HousingClassifierOutput,
    HousingTravelMode,
} from '../services/housingPrompt.js';
import type { GeocodeProvider } from '../services/geocoding.js';

export const HOUSING_COLLECTIONS = {
    LISTINGS: 'housing_listings',
    LLM_OUTPUTS: 'housing_llm_outputs',
} as const;

/**
 * A housing listing as stored in MongoDB.
 */
export interface HousingListingDocument {
    _id: string; // gm:${group_id}:${message_id}
    source: 'groupme';
    source_id: string; // message_id
    group_id: string;

    kind: HousingKind;
    title: string;
    summary: string;
    listing_type: HousingListingType | null;
    lease_type: HousingLeaseType | null;
    monthly_rent: number | null;
    monthly_rent_max: number | null;
    rent_note: string | null;
    utilities_included: boolean | null;
    bedrooms: number | null;
    bathrooms: number | null;
    private_bathroom: boolean | null;
    furnished: boolean | null;
    in_unit_laundry: boolean | null;
    parking: boolean | null;
    pets_allowed: boolean | null;
    gender_preference: HousingGender | null;
    available_from: string | null; // YYYY-MM-DD
    available_until: string | null; // YYYY-MM-DD

    // Location and distance to Rand
    location_query: string | null;
    location_label: string | null;
    location: { type: 'Point'; coordinates: [number, number] } | null; // [lng, lat]
    formatted_address: string | null;
    geocode_provider: GeocodeProvider | null;
    walk_minutes_to_rand: number | null;
    miles_to_rand: number | null;
    distance_source: HousingDistanceSource | null;
    sort_minutes: number | null; // see CampusDistance.sort_minutes
    stated_minutes_to_campus: number | null;
    stated_travel_mode: HousingTravelMode | null;

    // Original message data
    original_text: string;
    image_urls: string[];
    listing_img_s3_keys?: string[];
    created_at: number; // Unix seconds of the original post
    last_posted_at: number; // Unix seconds of the newest repost
    repost_message_ids: string[];

    // Poster info from GroupMe
    user_id: string;
    user_name: string;
    user_avatar_url: string | null;

    // Processing metadata
    ingested_at: string; // ISO timestamp
    llm_model: string;
    llm_prompt_version: string;

    status: HousingStatus;
    filled_at?: string; // ISO timestamp of the reply that marked it filled
    hide?: boolean;
    hideReason?: string;
}

/**
 * Raw classifier output kept for auditing and prompt tuning.
 */
export interface HousingLLMOutputDocument {
    _id: string; // gm:${group_id}:${message_id}
    group_id: string;
    message_id: string;
    prompt_version: string;
    model: string;
    input_text: string;
    raw_response: string;
    parsed_output: HousingClassifierOutput;
    created_at: string; // ISO timestamp
    tokens_used?: number;
}
