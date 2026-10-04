import type { Listing } from '@reusevu/shared-types';

/**
 * Returns the price to show struck through beside the current one, when the
 * seller cut the price of a listing that is still for sale.
 *
 * @param {Pick<Listing, 'price' | 'original_price' | 'status'>} listing - The listing.
 * @returns {number | null} The original price, or null when there is none to show.
 */
export function getStruckOriginalPrice(
    listing: Pick<Listing, 'price' | 'original_price' | 'status'>
): number | null {
    const original = listing.original_price ?? null;
    if (
        listing.status === 'sold' ||
        original === null ||
        listing.price === null
    ) {
        return null;
    }
    return original > listing.price ? original : null;
}
