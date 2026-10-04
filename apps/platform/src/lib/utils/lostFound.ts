import type { LostFoundCategory, LostFoundItem } from '@reusevu/shared-types';

/**
 * Display names for item categories, in the order the filter chips show.
 */
export const LOST_FOUND_CATEGORY_LABELS: Record<LostFoundCategory, string> = {
    earbuds: 'Earbuds',
    keys: 'Keys',
    id_card: 'IDs & cards',
    wallet: 'Wallets',
    phone: 'Phones',
    electronics: 'Electronics',
    water_bottle: 'Water bottles',
    jewelry: 'Jewelry',
    glasses: 'Glasses',
    bag: 'Bags',
    clothing: 'Clothing',
    other: 'Other',
};

/**
 * Filters and paging for the Lost & Found view, mirrored in the URL.
 */
export interface LostFoundFilters {
    category: LostFoundCategory | 'all';
    q: string;
    page: number;
}

export const DEFAULT_LOST_FOUND_FILTERS: LostFoundFilters = {
    category: 'all',
    q: '',
    page: 1,
};

/**
 * Builds the home page URL for a set of lost and found filters, leaving
 * defaults out so URLs stay short.
 *
 * @param {LostFoundFilters} filters - The filters to encode.
 * @returns {string} A URL such as "/?view=lost-found&category=keys".
 */
export function buildLostFoundHref(filters: LostFoundFilters): string {
    const params = new URLSearchParams({ view: 'lost-found' });
    if (filters.category !== 'all') params.set('category', filters.category);
    if (filters.q) params.set('q', filters.q);
    if (filters.page > 1) params.set('page', String(filters.page));
    return `/?${params.toString()}`;
}

/**
 * Says where an item was found or lost, in words that fit its kind.
 *
 * @param {Pick<LostFoundItem, 'kind' | 'location'>} item - The item.
 * @returns {string | null} e.g. "Found at Stevenson Center 4", "Lost near
 *   Rand Dining Center", or null when no place was given.
 */
export function formatWhere(
    item: Pick<LostFoundItem, 'kind' | 'location'>
): string | null {
    if (!item.location) return null;
    return item.kind === 'found'
        ? `Found at ${item.location}`
        : `Lost near ${item.location}`;
}

/**
 * Says where a found item is waiting now.
 *
 * @param {Pick<LostFoundItem, 'current_location'>} item - The item.
 * @returns {string | null} e.g. "Now at Sarratt front desk", or null.
 */
export function formatNowAt(
    item: Pick<LostFoundItem, 'current_location'>
): string | null {
    return item.current_location ? `Now at ${item.current_location}` : null;
}
