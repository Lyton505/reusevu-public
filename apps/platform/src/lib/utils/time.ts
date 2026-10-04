/**
 * Format Unix timestamp to friendly relative time
 * Handles both seconds and milliseconds timestamps
 * @param timestamp - Unix timestamp (seconds or milliseconds)
 * @returns Friendly time string (e.g., "2h ago", "3 days ago", "2 weeks ago")
 */
export function formatRelativeTime(timestamp: number): string {
    // Convert milliseconds to seconds if needed (timestamps after year 2000 in ms are > 1 trillion)
    const normalizedTimestamp =
        timestamp > 1000000000000 ? Math.floor(timestamp / 1000) : timestamp;
    const now = Math.floor(Date.now() / 1000);
    const diff = now - normalizedTimestamp;

    const minutes = Math.floor(diff / 60);
    const hours = Math.floor(diff / 3600);
    const days = Math.floor(diff / 86400);

    if (minutes < 60) {
        return `${minutes} min${minutes !== 1 ? 's' : ''} ago`;
    }

    if (hours < 24) {
        return `${hours} hour${hours !== 1 ? 's' : ''} ago`;
    }

    if (days === 1) {
        return 'yesterday';
    }

    if (days < 7) {
        return `${days} day${days !== 1 ? 's' : ''} ago`;
    }

    if (days < 30) {
        const weeks = Math.floor(days / 7);
        return `${weeks} week${weeks > 1 ? 's' : ''} ago`;
    }

    if (days < 365) {
        const months = Math.floor(days / 30);
        return `${months} month${months > 1 ? 's' : ''} ago`;
    }

    return '1+ year ago';
}
