/**
 * Fresh drops: the daily rotation of listings shown on the landing page.
 *
 * Every visitor sees the same picks for a given day, and the picks change
 * the next day. Listings are drawn from a 5 to 30 day age window so the
 * section skips items posted in the last few days (already visible in the
 * marketplace feed) and items old enough to probably be gone.
 */

/**
 * Youngest listing age shown, in days.
 */
export const FRESH_DROPS_MIN_AGE_DAYS = 5;

/**
 * Oldest listing age shown, in days.
 */
export const FRESH_DROPS_MAX_AGE_DAYS = 30;

/**
 * How many listings the section shows.
 */
export const FRESH_DROPS_LIMIT = 25;

/**
 * The day boundary that the rotation follows. Campus is in Nashville.
 */
export const FRESH_DROPS_TIME_ZONE = 'America/Chicago';

const MS_PER_DAY = 86_400_000;

/**
 * Returns today's calendar date in the given time zone as `YYYY-MM-DD`.
 * This is the rotation seed, so it decides when the picks change.
 *
 * @param {Date} [now] - Clock override, for tests.
 * @param {string} [timeZone] - IANA time zone for the day boundary.
 * @returns {string} The local calendar date, for example `2026-10-04`.
 */
export function getFreshDropsDay(
    now: Date = new Date(),
    timeZone: string = FRESH_DROPS_TIME_ZONE
): string {
    // en-CA formats dates as YYYY-MM-DD
    return new Intl.DateTimeFormat('en-CA', {
        timeZone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
    }).format(now);
}

/**
 * Returns the `created_at` range, in milliseconds, for a rotation day.
 *
 * The range is anchored to UTC midnight of the calendar date rather than
 * to the current instant, so it stays fixed for the whole day. A range that
 * slid with the clock would let listings enter and leave mid-day and change
 * the shuffle for later visitors.
 *
 * @param {string} day - Rotation day as `YYYY-MM-DD`.
 * @returns {{ minCreatedAtMs: number, maxCreatedAtMs: number }} Inclusive
 *   lower bound and exclusive upper bound for `created_at` in milliseconds.
 * @throws {Error} If `day` is not a valid `YYYY-MM-DD` date.
 */
export function getFreshDropsWindow(day: string): {
    minCreatedAtMs: number;
    maxCreatedAtMs: number;
} {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day);
    if (!match) {
        throw new Error(`Invalid fresh drops day: ${day}`);
    }
    const anchorMs = Date.UTC(
        Number(match[1]),
        Number(match[2]) - 1,
        Number(match[3])
    );
    return {
        minCreatedAtMs: anchorMs - FRESH_DROPS_MAX_AGE_DAYS * MS_PER_DAY,
        maxCreatedAtMs: anchorMs - FRESH_DROPS_MIN_AGE_DAYS * MS_PER_DAY,
    };
}

/**
 * Hashes a string to an unsigned 32-bit integer (FNV-1a).
 *
 * @param {string} value - The string to hash.
 * @returns {number} The 32-bit hash.
 */
function hashString(value: string): number {
    let hash = 0x811c9dc5;
    for (let i = 0; i < value.length; i += 1) {
        hash ^= value.charCodeAt(i);
        hash = Math.imul(hash, 0x01000193);
    }
    return hash >>> 0;
}

/**
 * Creates a deterministic pseudo-random generator (mulberry32).
 *
 * @param {number} seed - 32-bit seed.
 * @returns {() => number} A function returning floats in [0, 1).
 */
function createRandom(seed: number): () => number {
    let state = seed;
    return () => {
        state = (state + 0x6d2b79f5) | 0;
        let t = Math.imul(state ^ (state >>> 15), 1 | state);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

/**
 * Shuffles items in a way that depends only on the seed and the items.
 *
 * Items are sorted by key before shuffling, so the database's return order
 * does not affect the result. The input array is not modified.
 *
 * @param {T[]} items - Items to shuffle.
 * @param {(item: T) => string} getKey - Returns a unique, stable key per item.
 * @param {string} seed - Seed, usually the rotation day.
 * @returns {T[]} A new, shuffled array.
 */
export function seededShuffle<T>(
    items: T[],
    getKey: (item: T) => string,
    seed: string
): T[] {
    const sorted = [...items].sort((a, b) => {
        const keyA = getKey(a);
        const keyB = getKey(b);
        if (keyA < keyB) return -1;
        if (keyA > keyB) return 1;
        return 0;
    });
    const random = createRandom(hashString(seed));
    for (let i = sorted.length - 1; i > 0; i -= 1) {
        const j = Math.floor(random() * (i + 1));
        [sorted[i], sorted[j]] = [sorted[j], sorted[i]];
    }
    return sorted;
}
