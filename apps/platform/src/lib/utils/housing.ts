import type {
    HousingGender,
    HousingKind,
    HousingListing,
    HousingListingType,
    HousingLeaseType,
    HousingSortOption,
} from '@reusevu/shared-types';

const LISTING_TYPE_LABELS: Record<HousingListingType, string> = {
    entire_place: 'Entire place',
    private_room: 'Private room',
    shared_room: 'Shared room',
    roommate_search: 'Roommate search',
};

const LEASE_TYPE_LABELS: Record<HousingLeaseType, string> = {
    sublet: 'Sublet',
    lease_transfer: 'Lease takeover',
    lease: 'Lease',
};

/**
 * Formats a dollar amount without cents.
 *
 * @param {number} amount - Amount in dollars.
 * @returns {string} e.g. "$1,250".
 */
function formatDollars(amount: number): string {
    return `$${Math.round(amount).toLocaleString()}`;
}

/**
 * Formats what one person pays per month, or a seeker's budget.
 *
 * @param {Pick<HousingListing, 'kind' | 'monthly_rent' | 'monthly_rent_max'>} listing - The listing.
 * @returns {string | null} e.g. "$890/mo", "$550-600/mo", "Up to $1,000/mo",
 *   or null when no price was given.
 */
export function formatRent(
    listing: Pick<HousingListing, 'kind' | 'monthly_rent' | 'monthly_rent_max'>
): string | null {
    const { monthly_rent: low, monthly_rent_max: high } = listing;
    if (low !== null && high !== null) {
        return `${formatDollars(low)}-${Math.round(high).toLocaleString()}/mo`;
    }
    if (low !== null) {
        return listing.kind === 'seeking'
            ? `Up to ${formatDollars(low)}/mo`
            : `${formatDollars(low)}/mo`;
    }
    if (high !== null) {
        return `Up to ${formatDollars(high)}/mo`;
    }
    return null;
}

/**
 * Formats how far a listing is from Rand Dining Hall.
 *
 * Computed walking times are shown plainly. A poster's own claim is marked
 * as theirs, since they may measure to a different landmark.
 *
 * @param {Pick<HousingListing, 'walk_minutes_to_rand' | 'distance_source' | 'stated_minutes_to_campus' | 'stated_travel_mode'>} listing - The listing.
 * @returns {string | null} e.g. "12 min walk to Rand", "5 min drive to campus
 *   (per poster)", or null when unknown.
 */
export function formatDistance(
    listing: Pick<
        HousingListing,
        | 'walk_minutes_to_rand'
        | 'distance_source'
        | 'stated_minutes_to_campus'
        | 'stated_travel_mode'
    >
): string | null {
    if (
        listing.distance_source === 'geocoded' &&
        listing.walk_minutes_to_rand !== null
    ) {
        if (listing.walk_minutes_to_rand > 45) {
            const miles = (listing.walk_minutes_to_rand / 20).toFixed(1);
            return `~${miles} mi from Rand`;
        }
        return `${listing.walk_minutes_to_rand} min walk to Rand`;
    }
    if (
        listing.distance_source === 'stated' &&
        listing.stated_minutes_to_campus !== null &&
        listing.stated_travel_mode !== null
    ) {
        return `${listing.stated_minutes_to_campus} min ${listing.stated_travel_mode} to campus (per poster)`;
    }
    return null;
}

/**
 * Formats an ISO date as a short month and day.
 *
 * @param {string} isoDate - YYYY-MM-DD date.
 * @returns {string} e.g. "Aug 1".
 */
function formatShortDate(isoDate: string): string {
    return new Date(`${isoDate}T00:00:00Z`).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        timeZone: 'UTC',
    });
}

/**
 * Formats when a place is available or needed.
 *
 * @param {Pick<HousingListing, 'available_from' | 'available_until'>} listing - The listing.
 * @returns {string | null} e.g. "Aug 1 - May 31", "From Aug 1", "Until Aug 7",
 *   or null when no dates were given.
 */
export function formatDateRange(
    listing: Pick<HousingListing, 'available_from' | 'available_until'>
): string | null {
    const { available_from: from, available_until: until } = listing;
    if (from && until) {
        return `${formatShortDate(from)} - ${formatShortDate(until)}`;
    }
    if (from) return `From ${formatShortDate(from)}`;
    if (until) return `Until ${formatShortDate(until)}`;
    return null;
}

/**
 * Labels what kind of place a listing is.
 *
 * @param {HousingListingType | null} type - Listing type.
 * @returns {string | null} Display label, or null when unknown.
 */
export function formatListingType(
    type: HousingListingType | null
): string | null {
    return type ? LISTING_TYPE_LABELS[type] : null;
}

/**
 * Labels the kind of agreement on offer.
 *
 * @param {HousingLeaseType | null} type - Lease type.
 * @returns {string | null} Display label, or null when unknown.
 */
export function formatLeaseType(type: HousingLeaseType | null): string | null {
    return type ? LEASE_TYPE_LABELS[type] : null;
}

/**
 * Formats a unit layout from bedroom and bathroom counts.
 *
 * @param {Pick<HousingListing, 'bedrooms' | 'bathrooms'>} listing - The listing.
 * @returns {string | null} e.g. "2B2B", "Studio", or null when unknown.
 */
export function formatLayout(
    listing: Pick<HousingListing, 'bedrooms' | 'bathrooms'>
): string | null {
    if (listing.bedrooms === 0) return 'Studio';
    if (listing.bedrooms === null) return null;
    return listing.bathrooms !== null
        ? `${listing.bedrooms}B${listing.bathrooms}B`
        : `${listing.bedrooms} bed`;
}

/**
 * Filters and paging for the Housing view, mirrored in the URL.
 */
export interface HousingFilters {
    kind: HousingKind;
    sortBy: HousingSortOption;
    maxRent: number | null;
    maxWalkMinutes: number | null;
    gender: HousingGender | null;
    page: number;
}

export const DEFAULT_HOUSING_FILTERS: HousingFilters = {
    kind: 'offering',
    sortBy: 'newest',
    maxRent: null,
    maxWalkMinutes: null,
    gender: null,
    page: 1,
};

/**
 * Builds the home page URL for a set of housing filters, leaving defaults
 * out so URLs stay short.
 *
 * @param {HousingFilters} filters - The filters to encode.
 * @returns {string} A URL such as "/?view=housing&maxRent=1000".
 */
export function buildHousingHref(filters: HousingFilters): string {
    const params = new URLSearchParams({ view: 'housing' });
    if (filters.kind !== DEFAULT_HOUSING_FILTERS.kind) {
        params.set('kind', filters.kind);
    }
    if (filters.sortBy !== DEFAULT_HOUSING_FILTERS.sortBy) {
        params.set('sortBy', filters.sortBy);
    }
    if (filters.maxRent !== null)
        params.set('maxRent', String(filters.maxRent));
    if (filters.maxWalkMinutes !== null) {
        params.set('maxWalk', String(filters.maxWalkMinutes));
    }
    if (filters.gender !== null) params.set('gender', filters.gender);
    if (filters.page > 1) params.set('page', String(filters.page));
    return `/?${params.toString()}`;
}
