/**
 * Housing listing types shared by the backend and the platform.
 *
 * Housing posts come from the Vandy Housing GroupMe group. Unlike marketplace
 * listings they go both ways: people offering a place, and people looking for
 * one. What renters weigh first is price and how close the place is to
 * campus, measured to Rand Dining Hall.
 */

/**
 * Whether a post offers a place or asks for one.
 */
export type HousingKind = 'offering' | 'seeking';

/**
 * What is being offered or sought.
 * - entire_place: a whole studio, apartment, or house
 * - private_room: own bedroom in a shared unit
 * - shared_room: sharing a bedroom
 * - roommate_search: someone with no place yet looking for a co-signer
 */
export type HousingListingType =
    | 'entire_place'
    | 'private_room'
    | 'shared_room'
    | 'roommate_search';

/**
 * The kind of agreement on offer.
 * - sublet: temporary, the original tenant keeps the lease
 * - lease_transfer: someone takes over the lease outright
 * - lease: a new lease, usually signed alongside the poster
 */
export type HousingLeaseType = 'sublet' | 'lease_transfer' | 'lease';

/**
 * Gender a post restricts the place or roommate to.
 */
export type HousingGender = 'female' | 'male';

/**
 * Where a listing's walking time to Rand came from.
 * - geocoded: computed from a geocoded address or building
 * - stated: the poster's own "N min walk" claim
 */
export type HousingDistanceSource = 'geocoded' | 'stated';

/**
 * Lifecycle of a housing listing.
 */
export type HousingStatus = 'active' | 'filled' | 'inactive';

/**
 * Housing listing as returned by the API.
 */
export interface HousingListing {
    /** GroupMe message ID of the post. */
    id: string;
    kind: HousingKind;
    title: string;
    summary: string;
    listing_type: HousingListingType | null;
    lease_type: HousingLeaseType | null;

    /**
     * Monthly rent one person pays, or for a seeker the top of their budget.
     * Null when the post gives no usable figure.
     */
    monthly_rent: number | null;
    /** Upper end when the post gives a range. */
    monthly_rent_max: number | null;
    /** The price as the poster phrased it, e.g. "$35/day" or "$1,780 total". */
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

    /** ISO date (YYYY-MM-DD) the place becomes available or is needed. */
    available_from: string | null;
    /** ISO date (YYYY-MM-DD) the place stops being available or needed. */
    available_until: string | null;

    /** Short place name for display, e.g. "Elliston Place". */
    location_label: string | null;
    /** Estimated minutes on foot to Rand Dining Hall. */
    walk_minutes_to_rand: number | null;
    /** Straight-line distance to Rand Dining Hall in miles. */
    miles_to_rand: number | null;
    distance_source: HousingDistanceSource | null;
    /**
     * Compass direction from Rand in degrees clockwise from north, when the
     * location was geocoded. Places the listing on the walking map.
     */
    bearing_from_rand: number | null;
    /** The poster's own travel claim, e.g. 5 (minutes) by "drive". */
    stated_minutes_to_campus: number | null;
    stated_travel_mode: 'walk' | 'drive' | 'bus' | 'bike' | null;

    image_urls: string[];
    status: HousingStatus;
    /** Unix seconds of the original post. */
    created_at: number;
    /** Unix seconds of the latest repost of the same listing. */
    last_posted_at: number;

    poster: {
        name: string;
        user_id: string;
        avatar_url: string | null;
    };

    /** Full post text, only included on the detail endpoint. */
    original_text?: string;
    /** GroupMe group name, only included on the detail endpoint. */
    group_name?: string;
    /** GroupMe share URL to join the group, only on the detail endpoint. */
    group_share_url?: string;
}

/**
 * Sort orders for the housing feed.
 */
export type HousingSortOption = 'closest' | 'cheapest' | 'newest';

/**
 * Paginated housing listings response.
 */
export interface HousingListingsResponse {
    items: HousingListing[];
    pagination: {
        page: number;
        limit: number;
        total: number;
        totalPages: number;
        hasMore: boolean;
    };
}

/**
 * Single housing listing response.
 */
export interface HousingListingDetailResponse {
    listing: HousingListing;
}
