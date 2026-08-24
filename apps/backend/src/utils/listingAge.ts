/**
 * Listing age cutoff.
 *
 * Listings older than one year are not shown to buyers. Items posted that long
 * ago are almost always gone, and surfacing them wastes people's time
 * contacting sellers about things that no longer exist.
 *
 * The cutoff is applied at query time rather than by deleting or unindexing
 * rows, so a listing becomes visible again immediately if the window is ever
 * widened, and sellers can still see their own old listings.
 */

/**
 * How long a listing stays visible, in days.
 */
export const MAX_LISTING_AGE_DAYS = 365;

const SECONDS_PER_DAY = 86400;

/**
 * Returns the oldest `created_at` a listing may have and still be shown.
 *
 * Listing timestamps are Unix seconds in both MongoDB and MeiliSearch, so the
 * returned value can be compared directly against `created_at` in either.
 *
 * The result is floored to a UTC day boundary rather than being exactly
 * "now minus a year". Search and listing responses are cached in Redis by a
 * key derived from the query, so a cutoff that changed every second would
 * make every request a cache miss. Rounding to a day keeps the key stable and
 * costs at most one day of extra visibility at the boundary.
 *
 * @param {Date} [now] - Clock override, for tests.
 * @returns {number} Unix timestamp in seconds; listings must be at or after it.
 */
export function getListingAgeCutoffSeconds(now: Date = new Date()): number {
    const nowSeconds = Math.floor(now.getTime() / 1000);
    const cutoff = nowSeconds - MAX_LISTING_AGE_DAYS * SECONDS_PER_DAY;
    return Math.floor(cutoff / SECONDS_PER_DAY) * SECONDS_PER_DAY;
}
