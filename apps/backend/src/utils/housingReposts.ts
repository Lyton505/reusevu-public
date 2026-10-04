/**
 * Housing Repost Detection
 *
 * Posters in the housing group repost the same listing every few days until
 * it is filled, sometimes with "#Repost" prepended or a word changed. A
 * repost is not a new listing, but it is a signal the place is still
 * available, so the existing listing is bumped instead of duplicated.
 */

import { normalizeListingText } from './listingDuplicates.js';
import type { HousingKind } from '@reusevu/shared-types';

/**
 * How far back a repost may refer to, in seconds (45 days).
 */
export const REPOST_WINDOW_SECONDS = 45 * 24 * 60 * 60;

/**
 * Share of word overlap above which two posts are the same text.
 */
const TEXT_SIMILARITY_THRESHOLD = 0.8;

/**
 * The fields compared between a new post and an earlier listing.
 */
export interface RepostCandidate {
    user_id: string;
    kind: HousingKind;
    original_text: string;
    title: string;
    monthly_rent: number | null;
    location_label: string | null;
}

/**
 * Normalizes post text for repost comparison, dropping repost markers.
 *
 * @param {string} text - Raw post text.
 * @returns {string} Normalized text without "repost" tags.
 */
export function normalizeHousingText(text: string): string {
    return normalizeListingText(text)
        .replace(/\b(re ?post(ing|ed)?|bump(ing)?)\b/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

/**
 * Measures how much two texts share, as Jaccard overlap of their words.
 *
 * @param {string} a - First normalized text.
 * @param {string} b - Second normalized text.
 * @returns {number} Overlap from 0 (none) to 1 (same words).
 */
export function wordOverlap(a: string, b: string): number {
    const wordsA = new Set(a.split(' ').filter(Boolean));
    const wordsB = new Set(b.split(' ').filter(Boolean));
    if (wordsA.size === 0 || wordsB.size === 0) return 0;

    let shared = 0;
    for (const word of wordsA) {
        if (wordsB.has(word)) shared++;
    }
    return shared / (wordsA.size + wordsB.size - shared);
}

/**
 * Decides whether a new post repeats an earlier listing by the same person.
 *
 * Either the text is nearly the same, or the classified facts agree: same
 * rent and the same place or title. Rent alone is not enough, since one
 * person can post two rooms at the same price.
 *
 * @param {RepostCandidate} post - The newly classified post.
 * @param {RepostCandidate} existing - An earlier active listing.
 * @returns {boolean} True when the post is a repost of the listing.
 */
export function isHousingRepost(
    post: RepostCandidate,
    existing: RepostCandidate
): boolean {
    if (post.user_id !== existing.user_id || post.kind !== existing.kind) {
        return false;
    }

    const overlap = wordOverlap(
        normalizeHousingText(post.original_text),
        normalizeHousingText(existing.original_text)
    );
    if (overlap >= TEXT_SIMILARITY_THRESHOLD) return true;

    if (
        post.monthly_rent === null ||
        post.monthly_rent !== existing.monthly_rent
    ) {
        return false;
    }

    const sameLabel =
        post.location_label !== null &&
        existing.location_label !== null &&
        normalizeListingText(post.location_label) ===
            normalizeListingText(existing.location_label);
    const sameTitle =
        normalizeListingText(post.title) !== '' &&
        normalizeListingText(post.title) ===
            normalizeListingText(existing.title);

    return sameLabel || sameTitle;
}
