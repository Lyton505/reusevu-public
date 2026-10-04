/**
 * Housing Post Classification
 *
 * Prompt and parser for reading a post from the Vandy Housing GroupMe group.
 * Kept out of llm.ts, like the seller reply judge, so the marketplace prompt
 * and this one evolve independently.
 *
 * Posts go both ways: people offering a sublet, lease, or room, and people
 * looking for one. Prices come in many shapes (per person or for the whole
 * unit, per day, for the whole stay, with or without utilities), so the model
 * normalizes them to what one person pays per month. Location is extracted as
 * a geocodable query; the distance to Rand is computed afterwards.
 */

import { LLMParseError } from './llmErrors.js';
import type {
    HousingGender,
    HousingKind,
    HousingLeaseType,
    HousingListingType,
} from '@reusevu/shared-types';

export const HOUSING_PROMPT_VERSION = 'housing-v1';

const KINDS = ['offering', 'seeking', 'invalid'] as const;
const LISTING_TYPES = [
    'entire_place',
    'private_room',
    'shared_room',
    'roommate_search',
] as const;
const LEASE_TYPES = ['sublet', 'lease_transfer', 'lease'] as const;
const GENDERS = ['female', 'male'] as const;
const TRAVEL_MODES = ['walk', 'drive', 'bus', 'bike'] as const;

export type HousingTravelMode = (typeof TRAVEL_MODES)[number];

/**
 * Parsed classification of one housing post.
 */
export interface HousingClassifierOutput {
    kind: HousingKind | 'invalid';
    reason: string | null;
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
    available_from: string | null;
    available_until: string | null;
    location_query: string | null;
    location_label: string | null;
    stated_minutes_to_campus: number | null;
    stated_travel_mode: HousingTravelMode | null;
}

export const HOUSING_SYSTEM_PROMPT = `You read one post from "Vandy Housing", a GroupMe group where Vanderbilt University students and staff in Nashville, TN find housing, sublets, and roommates. Extract structured data from it.

KIND
- "offering": the poster has a place, room, sublet, or lease to give. This includes "looking for a roommate" when the poster already has the apartment, "looking to sublet my room", "looking for someone to take over my lease", and posts made on a friend's behalf.
- "seeking": the poster needs a place, or wants a roommate to look for a place together with no place yet. Phrases: "looking for housing", "anyone subletting", "need a place from June to August".
- "invalid": anything else: selling furniture or other items, moving help, tickets, surveys, questions about a building, complaints, bumps or one-line follow-ups that carry no listing details, deleted messages.
Read direction carefully: "looking to sublet MY room" is offering; "looking to sublet A room" is seeking.

FIELDS (use null when the post does not say; never guess)
- title: at most 70 characters, specific, e.g. "Private room in 2B2B on Elliston Place" or "Grad student seeking studio near campus for August".
- summary: one or two plain sentences with the key facts.
- listing_type: "entire_place" (whole studio/apartment/house), "private_room" (own bedroom in a shared unit), "shared_room" (sharing a bedroom), "roommate_search" (seeking a co-signer with no place yet).
- lease_type: "sublet" (temporary, original tenant keeps the lease), "lease_transfer" (taking over the lease), "lease" (a new or ongoing lease).
- monthly_rent: what ONE person pays per month, in US dollars.
  - "$1,780/month total ($890 per room)" for one room -> 890.
  - "$35/day" -> 1050. "$450 for the full period" of about one month -> 450; divide a whole-stay price by the number of months when the dates show it.
  - A range "$550-600" -> monthly_rent 550, monthly_rent_max 600.
  - For "seeking", put the top of their budget in monthly_rent ("budget 800-1000" -> monthly_rent 800, monthly_rent_max 1000; "under a grand" -> monthly_rent null, monthly_rent_max 1000).
- monthly_rent_max: upper end of a range, otherwise null.
- rent_note: the price exactly as the poster phrased it, at most 60 characters, e.g. "$825/person incl. water".
- utilities_included: true when rent includes utilities, false when stated as extra.
- bedrooms, bathrooms: of the whole unit. "1b1b in a 2b2b" -> bedrooms 2, bathrooms 2.
- private_bathroom: true when the room has its own bathroom.
- furnished, in_unit_laundry, parking, pets_allowed: true or false only when stated.
- gender_preference: "female" or "male" when the post restricts who can live there or who the poster wants as a roommate; for "seeking", the poster's own requirement for roommates.
- available_from, available_until: ISO dates YYYY-MM-DD. Resolve month names against the posting date given below, choosing the next occurrence. "early August" -> the 1st, "mid" -> the 15th, "late"/"end of" -> the last day.
- location_query: the most specific geocodable location, written so a map search finds it: a street address ("2517 Fairfax Ave, Nashville, TN"), a building or complex ("The Broadview, Nashville, TN", "Twenty and Grand apartments, Nashville, TN"), or a street ("Acklen Park Dr, Nashville, TN"). Use a neighborhood ("Hillsboro Village, Nashville, TN") only when nothing more specific is given. Null when the post names no place. Never use campus landmarks the place is merely near (Vanderbilt, Peabody, VUMC, Owen, Fisk) as the location.
- location_label: a short human label, e.g. "Elliston Place", "The Broadview", "Brentwood". Null when location_query is null.
- stated_minutes_to_campus, stated_travel_mode: the poster's own claim of how far the place is from Vanderbilt, e.g. "15 min walk to campus" -> 15 and "walk", "5 min drive to Vanderbilt" -> 5 and "drive". "0.5 mi from campus" -> 10 and "walk". When several are given, use the one to main campus.

If the post lists several distinct places, describe the first one.

Respond with RAW JSON ONLY, exactly these keys:
{"kind": "...", "reason": string or null, "title": "...", "summary": "...", "listing_type": ..., "lease_type": ..., "monthly_rent": ..., "monthly_rent_max": ..., "rent_note": ..., "utilities_included": ..., "bedrooms": ..., "bathrooms": ..., "private_bathroom": ..., "furnished": ..., "in_unit_laundry": ..., "parking": ..., "pets_allowed": ..., "gender_preference": ..., "available_from": ..., "available_until": ..., "location_query": ..., "location_label": ..., "stated_minutes_to_campus": ..., "stated_travel_mode": ...}
For "invalid", give a short reason and set every other field except kind to null (title and summary may be empty strings).`;

/**
 * Formats a housing post for the classifier.
 *
 * The posting date is included so relative dates such as "August 1st" can be
 * resolved to the right year.
 *
 * @param {string} text - The post text.
 * @param {number} postedAtSeconds - Unix seconds when the post was made.
 * @returns {string} The user message for the housing prompt.
 */
export function buildHousingUserContent(
    text: string,
    postedAtSeconds: number
): string {
    const postedOn = new Date(postedAtSeconds * 1000)
        .toISOString()
        .slice(0, 10);
    return `Posted on: ${postedOn}\n\nPost:\n${text}`;
}

/**
 * Removes a markdown code fence the model may wrap its JSON in.
 *
 * @param {string} rawResponse - The raw model output.
 * @returns {string} The bare JSON text.
 */
function stripCodeFence(rawResponse: string): string {
    let cleaned = rawResponse.trim();
    if (cleaned.startsWith('```json')) {
        cleaned = cleaned.slice(7);
    } else if (cleaned.startsWith('```')) {
        cleaned = cleaned.slice(3);
    }
    if (cleaned.endsWith('```')) {
        cleaned = cleaned.slice(0, -3);
    }
    return cleaned.trim().replace(/:\s*undefined\b/g, ': null');
}

/**
 * Reads a value as one of an allowed set of strings.
 *
 * @param {unknown} value - Raw value from the model.
 * @param {readonly T[]} allowed - The accepted values.
 * @returns {T | null} The value when allowed, otherwise null.
 */
function readEnum<T extends string>(
    value: unknown,
    allowed: readonly T[]
): T | null {
    return typeof value === 'string' && allowed.includes(value as T)
        ? (value as T)
        : null;
}

/**
 * Reads a value as a non-negative number within a sane bound.
 *
 * @param {unknown} value - Raw value from the model; numeric strings such as
 *   "$1,200" are accepted.
 * @param {number} max - Largest plausible value; anything above is dropped.
 * @returns {number | null} The number, or null when absent or implausible.
 */
function readNumber(value: unknown, max: number): number | null {
    if (value === null || value === undefined || value === '') return null;
    const parsed =
        typeof value === 'number'
            ? value
            : Number(String(value).replace(/[$,\s]/g, ''));
    if (!Number.isFinite(parsed) || parsed < 0 || parsed > max) return null;
    return parsed;
}

/**
 * Reads a value as a boolean, accepting only real booleans.
 *
 * @param {unknown} value - Raw value from the model.
 * @returns {boolean | null} The boolean, or null when not stated.
 */
function readBoolean(value: unknown): boolean | null {
    return typeof value === 'boolean' ? value : null;
}

/**
 * Reads a value as trimmed text, capped at a length.
 *
 * @param {unknown} value - Raw value from the model.
 * @param {number} maxLength - Longest text kept.
 * @returns {string | null} The text, or null when empty.
 */
function readText(value: unknown, maxLength: number): string | null {
    if (typeof value !== 'string') return null;
    const trimmed = value.trim();
    return trimmed ? trimmed.substring(0, maxLength) : null;
}

/**
 * Reads a value as an ISO calendar date.
 *
 * @param {unknown} value - Raw value from the model.
 * @returns {string | null} The YYYY-MM-DD date, or null when invalid.
 */
function readDate(value: unknown): string | null {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        return null;
    }
    const parsed = new Date(`${value}T00:00:00Z`);
    return Number.isNaN(parsed.getTime()) ? null : value;
}

/**
 * Parses the model's reply into a housing classification.
 *
 * Fields the model fills with something unusable become null rather than
 * failing the whole post, since a listing with a missing amenity is still
 * worth showing. Only an unreadable reply or a missing kind is an error.
 *
 * @param {string} rawResponse - The raw model output.
 * @returns {HousingClassifierOutput} The normalized classification.
 * @throws {LLMParseError} When the output is not JSON or has no valid kind.
 */
export function parseHousingClassification(
    rawResponse: string
): HousingClassifierOutput {
    let parsed: Record<string, unknown>;
    try {
        parsed = JSON.parse(stripCodeFence(rawResponse));
    } catch (error) {
        throw new LLMParseError(
            `Failed to parse housing response: ${(error as Error).message}`,
            rawResponse
        );
    }

    const kind = readEnum(parsed.kind, KINDS);
    if (!kind) {
        throw new LLMParseError(
            `Invalid housing kind: ${String(parsed.kind)}`,
            rawResponse
        );
    }

    let monthlyRent = readNumber(parsed.monthly_rent, 20000);
    let monthlyRentMax = readNumber(parsed.monthly_rent_max, 20000);
    if (
        monthlyRent !== null &&
        monthlyRentMax !== null &&
        monthlyRentMax < monthlyRent
    ) {
        [monthlyRent, monthlyRentMax] = [monthlyRentMax, monthlyRent];
    }
    if (monthlyRentMax !== null && monthlyRentMax === monthlyRent) {
        monthlyRentMax = null;
    }
    // A seeker's "under $1,000" has no lower bound; the cap is their budget,
    // which is what the feed filters and sorts seekers by.
    if (kind === 'seeking' && monthlyRent === null && monthlyRentMax !== null) {
        monthlyRent = monthlyRentMax;
        monthlyRentMax = null;
    }

    const locationQuery = readText(parsed.location_query, 200);

    return {
        kind,
        reason: readText(parsed.reason, 300),
        title: readText(parsed.title, 70) ?? '',
        summary: readText(parsed.summary, 600) ?? '',
        listing_type: readEnum(parsed.listing_type, LISTING_TYPES),
        lease_type: readEnum(parsed.lease_type, LEASE_TYPES),
        monthly_rent: monthlyRent,
        monthly_rent_max: monthlyRentMax,
        rent_note: readText(parsed.rent_note, 60),
        utilities_included: readBoolean(parsed.utilities_included),
        bedrooms: readNumber(parsed.bedrooms, 20),
        bathrooms: readNumber(parsed.bathrooms, 20),
        private_bathroom: readBoolean(parsed.private_bathroom),
        furnished: readBoolean(parsed.furnished),
        in_unit_laundry: readBoolean(parsed.in_unit_laundry),
        parking: readBoolean(parsed.parking),
        pets_allowed: readBoolean(parsed.pets_allowed),
        gender_preference: readEnum(parsed.gender_preference, GENDERS),
        available_from: readDate(parsed.available_from),
        available_until: readDate(parsed.available_until),
        location_query: locationQuery,
        location_label: locationQuery
            ? readText(parsed.location_label, 60)
            : null,
        stated_minutes_to_campus: readNumber(
            parsed.stated_minutes_to_campus,
            180
        ),
        stated_travel_mode: readEnum(parsed.stated_travel_mode, TRAVEL_MODES),
    };
}
