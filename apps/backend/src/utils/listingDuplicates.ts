/**
 * Cross-Post Duplicate Detection
 *
 * Sellers often post the same item to more than one GroupMe group, and each
 * message would otherwise become its own listing. A post is treated as a
 * duplicate when the same seller already has a visible listing, posted within
 * DUPLICATE_WINDOW_SECONDS, that matches on any of:
 * - the same message text
 * - the same title and price
 * - a near-identical first photo and the same price
 *
 * Two checks cooperate in the ingestion worker:
 * - A Redis claim keyed on seller + normalized text, taken before the LLM
 *   call. It is atomic, so cross-posts ingested concurrently from different
 *   groups cannot both win, and it skips the LLM cost for exact copies.
 * - A MongoDB lookup after classification, which catches reworded reposts
 *   by comparing the LLM title, price, and photo, and covers listings created
 *   before the Redis claims existed.
 */

import { createHash } from 'node:crypto';
import type { Collection } from 'mongodb';
import type Redis from 'ioredis';

import type { ListingDocument } from '../types/ingestion.js';
import { MAX_IMAGE_HASH_DISTANCE, imageHashDistance } from './imageHash.js';

/**
 * How far apart two posts by the same seller can be and still count as one
 * item. Cross-posts land within minutes; this also absorbs reposts made to
 * bump an item that is still listed.
 */
export const DUPLICATE_WINDOW_SECONDS = 14 * 24 * 60 * 60;

const FINGERPRINT_KEY_PREFIX = 'listing-dedupe';

/**
 * The listing fields duplicate matching reads. Older documents in the
 * listings collection predate some of these fields, so all but the seller
 * and timestamp are optional.
 */
export interface DuplicateCandidate {
    user_id: string;
    created_at: number;
    title?: string;
    price?: number | null;
    original_text?: string;
    image_hash?: string; // dHash of the first photo, see utils/imageHash.ts
}

/**
 * Normalizes listing text so trivial edits between cross-posts (case,
 * punctuation, spacing, emoji) do not defeat matching.
 *
 * @param {string | undefined} text - Raw message text or listing title.
 * @returns {string} Lowercased alphanumeric words separated by single spaces.
 */
export function normalizeListingText(text: string | undefined): string {
    if (!text) return '';

    return text
        .toLowerCase()
        .replace(/[^\p{L}\p{N}]+/gu, ' ')
        .trim();
}

/**
 * Which rule identified two listings as the same item.
 */
export type DuplicateMatch = 'text' | 'title' | 'image';

/**
 * Decides whether two listings from the same seller describe the same item,
 * and by which rule.
 *
 * Does not check the seller or the time window; callers select candidates
 * by those first. Titles are short and generic, and sellers reuse one photo
 * for different items (one pair of shoes in two sizes), so a title or photo
 * match only counts when both listings state the same price.
 *
 * @param {DuplicateCandidate} a - One listing.
 * @param {DuplicateCandidate} b - The other listing.
 * @returns {DuplicateMatch | null} 'text' when the message text matches;
 *   'title' or 'image' when both state the same price and the title or the
 *   first photo matches; null when they are different items.
 */
export function matchSameItem(
    a: DuplicateCandidate,
    b: DuplicateCandidate
): DuplicateMatch | null {
    const textA = normalizeListingText(a.original_text);
    if (textA && textA === normalizeListingText(b.original_text)) {
        return 'text';
    }

    if ((a.price ?? null) === null || a.price !== b.price) {
        return null;
    }

    const titleA = normalizeListingText(a.title);
    if (titleA !== '' && titleA === normalizeListingText(b.title)) {
        return 'title';
    }

    if (
        a.image_hash !== undefined &&
        b.image_hash !== undefined &&
        imageHashDistance(a.image_hash, b.image_hash) <= MAX_IMAGE_HASH_DISTANCE
    ) {
        return 'image';
    }

    return null;
}

/**
 * Decides whether two listings from the same seller describe the same item.
 *
 * @param {DuplicateCandidate} a - One listing.
 * @param {DuplicateCandidate} b - The other listing.
 * @returns {boolean} True when matchSameItem finds any match.
 */
export function isSameItem(
    a: DuplicateCandidate,
    b: DuplicateCandidate
): boolean {
    return matchSameItem(a, b) !== null;
}

/**
 * Builds the Redis key that identifies one seller's message text.
 *
 * The text is hashed so long messages do not produce long keys.
 *
 * @param {string} userId - GroupMe user ID of the seller.
 * @param {string} text - Raw message text.
 * @returns {string} The fingerprint key.
 */
export function buildFingerprintKey(userId: string, text: string): string {
    const digest = createHash('sha256')
        .update(normalizeListingText(text))
        .digest('hex');

    return `${FINGERPRINT_KEY_PREFIX}:${userId}:${digest}`;
}

/**
 * Atomically claims a message fingerprint for a listing.
 *
 * The first listing to claim a fingerprint owns it for the duplicate window.
 * A later claimant is a duplicate unless the owner's listing has since been
 * taken down, in which case the claim moves to the new listing so a seller
 * can relist an item. Retries of the owning job reclaim their own key.
 *
 * @param {Redis} redis - Redis client.
 * @param {string} key - Fingerprint key from buildFingerprintKey.
 * @param {string} listingId - ID of the listing being ingested.
 * @param {(ownerId: string) => Promise<boolean>} isOwnerListed - Resolves
 *   true while the owning listing should still suppress duplicates.
 * @returns {Promise<string | null>} The owning listing ID when this listing
 *   is a duplicate, otherwise null.
 */
export async function claimFingerprint(
    redis: Redis,
    key: string,
    listingId: string,
    isOwnerListed: (ownerId: string) => Promise<boolean>
): Promise<string | null> {
    const claimed = await redis.set(
        key,
        listingId,
        'EX',
        DUPLICATE_WINDOW_SECONDS,
        'NX'
    );
    if (claimed === 'OK') return null;

    const ownerId = await redis.get(key);
    if (ownerId && ownerId !== listingId && (await isOwnerListed(ownerId))) {
        return ownerId;
    }

    await redis.set(key, listingId, 'EX', DUPLICATE_WINDOW_SECONDS);
    return null;
}

/**
 * Finds a visible listing by the same seller, inside the duplicate window,
 * that describes the same item.
 *
 * @param {Collection<ListingDocument>} listings - The listings collection.
 * @param {DuplicateCandidate & { _id: string }} incoming - The listing about
 *   to be created.
 * @returns {Promise<ListingDocument | null>} The existing listing, or null
 *   if none matches.
 */
export async function findDuplicateListing(
    listings: Collection<ListingDocument>,
    incoming: DuplicateCandidate & { _id: string }
): Promise<ListingDocument | null> {
    // Sellers post a handful of items a fortnight, so matching in memory
    // over their recent listings is cheaper than an index on derived text.
    const recent = await listings
        .find({
            user_id: incoming.user_id,
            _id: { $ne: incoming._id },
            status: 'active',
            hide: { $ne: true },
            created_at: {
                $gte: incoming.created_at - DUPLICATE_WINDOW_SECONDS,
                $lte: incoming.created_at + DUPLICATE_WINDOW_SECONDS,
            },
        })
        .sort({ created_at: 1 })
        .limit(100)
        .toArray();

    return recent.find((listing) => isSameItem(listing, incoming)) ?? null;
}

/**
 * A listing to suppress, paired with the earlier listing it duplicates.
 */
export interface DuplicatePair<T> {
    duplicate: T;
    original: T;
    match: DuplicateMatch;
}

/**
 * Pairs every duplicate in a set of listings with the earliest listing it
 * copies, so existing cross-posts can be suppressed in bulk.
 *
 * Each seller's listings are walked oldest first. A listing is a duplicate
 * when it matches a listing already kept for that seller within the window;
 * otherwise it is kept. Comparing only against kept listings means a chain of
 * reposts all resolve to the first post rather than to each other.
 *
 * @param {T[]} listings - Visible listings, in any order.
 * @returns {DuplicatePair<T>[]} One entry per listing to suppress.
 */
export function pairDuplicates<T extends DuplicateCandidate>(
    listings: T[]
): DuplicatePair<T>[] {
    const keptBySeller = new Map<string, T[]>();
    const pairs: DuplicatePair<T>[] = [];

    const oldestFirst = [...listings].sort(
        (a, b) => a.created_at - b.created_at
    );

    for (const listing of oldestFirst) {
        const kept = keptBySeller.get(listing.user_id) ?? [];
        let paired = false;

        for (const original of kept) {
            if (
                listing.created_at - original.created_at >
                DUPLICATE_WINDOW_SECONDS
            ) {
                continue;
            }

            const match = matchSameItem(original, listing);
            if (match) {
                pairs.push({ duplicate: listing, original, match });
                paired = true;
                break;
            }
        }

        if (!paired) {
            kept.push(listing);
            keptBySeller.set(listing.user_id, kept);
        }
    }

    return pairs;
}

/**
 * Selects the listings whose photo could decide a match: those sharing a
 * seller and a stated price with another listing inside the window. Photos
 * only count alongside an equal stated price, so hashing anything else is
 * wasted work.
 *
 * @param {T[]} listings - Visible listings, in any order.
 * @returns {T[]} The listings worth hashing, in input order.
 */
export function selectImageMatchCandidates<T extends DuplicateCandidate>(
    listings: T[]
): T[] {
    return listings.filter(
        (listing) =>
            (listing.price ?? null) !== null &&
            listings.some(
                (other) =>
                    other !== listing &&
                    other.user_id === listing.user_id &&
                    other.price === listing.price &&
                    Math.abs(other.created_at - listing.created_at) <=
                        DUPLICATE_WINDOW_SECONDS
            )
    );
}
