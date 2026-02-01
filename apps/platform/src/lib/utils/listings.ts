/**
 * Listing utility functions
 */

/**
 * Get URL-safe listing ID
 * Converts colon format (gm:group:id) to underscore format (gm_group_id)
 * or returns the ID as-is if already in underscore format
 */
export function getListingUrlId(sourceId: string): string {
    // If already contains underscores and no colons, assume it's URL-safe
    if (sourceId.includes('_') && !sourceId.includes(':')) {
        return sourceId;
    }
    // Convert colons to underscores for URL safety
    return sourceId.replace(/:/g, '_');
}

/**
 * Get original listing ID from URL-safe format
 * Converts underscore format (gm_group_id) back to colon format (gm:group:id)
 */
export function getOriginalListingId(urlId: string): string {
    // If contains colons, assume it's already in original format
    if (urlId.includes(':')) {
        return urlId;
    }
    // Convert underscores back to colons
    return urlId.replace(/_/g, ':');
}
