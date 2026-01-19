/**
 * Deterministic Listing ID Generation
 *
 * Utilities for generating and parsing listing IDs from GroupMe message data.
 */

/**
 * Generate deterministic listing ID
 * Format: gm:{group_id}:{message_id}
 */
export function generateListingId(groupId: string, messageId: string): string {
    return `gm:${groupId}:${messageId}`;
}

/**
 * Parse listing ID back into components
 */
export function parseListingId(
    listingId: string
): { source: 'groupme'; groupId: string; messageId: string } | null {
    const match = listingId.match(/^gm:(.+):(.+)$/);
    if (!match) return null;

    return {
        source: 'groupme',
        groupId: match[1],
        messageId: match[2],
    };
}

/**
 * Generate dead letter document ID
 * Format: {group_id}:{message_id}
 */
export function generateDeadLetterId(
    groupId: string,
    messageId: string
): string {
    return `${groupId}:${messageId}`;
}
