/**
 * Lost And Found Post Classification
 *
 * Prompt and parser for reading a post from the "Lost and Found, Vandy!"
 * GroupMe group. Kept out of llm.ts, like the housing and reply prompts.
 *
 * Posts are short and written in campus shorthand ("Carm", "LOTL", "commons
 * gym"). People often post in pieces: a photo, then the item, then a minute
 * later where it is, then later "found it, thanks". So the classifier is
 * shown the poster's recent open items and can mark a message as an update
 * to one of them, or as resolving it, instead of a new item.
 */

import { LLMParseError } from './llmErrors.js';
import {
    LOST_FOUND_CATEGORIES,
    type LostFoundCategory,
    type LostFoundKind,
} from '@reusevu/shared-types';

export const LOST_FOUND_PROMPT_VERSION = 'lost-found-v1';

const KINDS = ['lost', 'found', 'update', 'resolved', 'invalid'] as const;

/**
 * What a message does: report a new item, add to or close one of the
 * poster's open items, or nothing.
 */
export type LostFoundMessageKind = (typeof KINDS)[number];

/**
 * One of the poster's open items, shown to the classifier as context.
 */
export interface PreviousLostFoundItem {
    kind: LostFoundKind;
    item: string;
    location: string | null;
    current_location: string | null;
    /** Unix seconds of the item's latest post. */
    posted_at: number;
}

/**
 * Parsed classification of one lost and found message.
 */
export interface LostFoundClassifierOutput {
    kind: LostFoundMessageKind;
    /** 1-based index into the previous items, for "update" and "resolved". */
    previous_item: number | null;
    reason: string | null;
    item: string | null;
    category: LostFoundCategory | null;
    description: string | null;
    color: string | null;
    brand: string | null;
    location: string | null;
    current_location: string | null;
    happened_on: string | null;
}

export const LOST_FOUND_SYSTEM_PROMPT = `You read one message from "Lost and Found, Vandy!", a GroupMe group at Vanderbilt University in Nashville, TN, where students post things they found or lost on campus. Extract structured data from it.

KIND
- "found": the poster found an item, or is holding or has turned one in. Often just the item and a place, e.g. "AirPods on bench in Stevenson 4", "Carm window", "Key in Sarratt Relaxation Lounge".
- "lost": the poster lost an item or is asking if anyone has seen it, e.g. "anyone see a kindle (dark green case) at rand yesterday?".
- "update": the message adds details to one of the poster's PREVIOUS ITEMS listed below, or reposts it: where it was last seen, where it is now ("dropped it off at Sarratt"), what it looks like, or the same request again.
- "resolved": the message says one of the poster's PREVIOUS ITEMS is settled: "found it, thanks!", "returned to owner", "it's been claimed", "got it back".
- A message that only names a place and comes with a photo is someone showing what they found there, e.g. "Morgan laundry room", "At commons gym": kind "found", location is the place, and item comes from the objects detected in the photo ("Keys", "Wallet", "Water bottle"). When nothing useful was detected, use item "Item in photo" and category "other".
- "invalid": anything else: selling things, tickets, advice to others ("give it to VUPD"), comments on someone else's post, jokes, deleted messages, a message with no item.
Only use "update" or "resolved" when a PREVIOUS ITEM is listed and the message is clearly about it. A message about a different item is a new "lost" or "found".

FIELDS (null when the message does not say; never guess)
- previous_item: for "update" and "resolved", the number of the previous item it refers to. Otherwise null.
- item: a short, specific name, at most 50 characters, e.g. "Left AirPod Pro", "Subaru car key on a keychain", "White Owala bottle with stickers". For "update", only if the message renames the item.
- category: one of ${LOST_FOUND_CATEGORIES.map((category) => `"${category}"`).join(', ')}. AirPods, Beats, and headphones are "earbuds"; key fobs and keys are "keys"; Commodore Cards, IDs, and credit cards are "id_card"; laptops, tablets, Kindles, chargers, and calculators are "electronics"; Hydro Flasks, Owalas, Stanleys, and tumblers are "water_bottle"; rings, earrings, bracelets, and necklaces are "jewelry"; glasses and sunglasses are "glasses"; backpacks, purses, totes, and makeup bags are "bag".
- description: one or two plain sentences with the identifying details. Do not include names, phone numbers, or ID numbers.
- color, brand: when stated.
- location: where it was found, or where it was lost or last seen. Expand campus shorthand to the full name: "Carm" -> "Carmichael Towers", "Rand" -> "Rand Dining Center", "commons" -> "Commons Center", "Stevenson 4" -> "Stevenson Center 4", "EBI" -> "E. Bronson Ingram College", "LOTL" -> "Last One to Leave (LOTL)". Keep room numbers and details like "1st floor by ping pong".
- current_location: for a found item, where it is waiting now when that differs from where it was found, e.g. "Sarratt front desk", "Chaffin 512", "security desk in Lewis lobby", "with the poster".
- happened_on: ISO date YYYY-MM-DD it was found or lost, resolved against the posting date ("yesterday" is the day before). Null when not stated.

Respond with RAW JSON ONLY, exactly these keys:
{"kind": "...", "previous_item": number or null, "reason": string or null, "item": ..., "category": ..., "description": ..., "color": ..., "brand": ..., "location": ..., "current_location": ..., "happened_on": ...}
For "invalid", give a short reason and set the other fields to null.`;

/**
 * Formats a message for the classifier, with the poster's open items.
 *
 * @param {string} text - The message text.
 * @param {number} postedAtSeconds - Unix seconds when the message was sent.
 * @param {string[] | null} photoLabels - Objects detected in the photo
 *   that came with the message, or null when there was no photo.
 * @param {PreviousLostFoundItem[]} previousItems - The poster's open items,
 *   newest first.
 * @returns {string} The user message for the lost and found prompt.
 */
export function buildLostFoundUserContent(
    text: string,
    postedAtSeconds: number,
    photoLabels: string[] | null,
    previousItems: PreviousLostFoundItem[]
): string {
    const postedOn = new Date(postedAtSeconds * 1000)
        .toISOString()
        .slice(0, 10);

    const previous =
        previousItems.length === 0
            ? 'none'
            : previousItems
                  .map((prior, index) => {
                      const minutesBefore = Math.max(
                          0,
                          Math.round((postedAtSeconds - prior.posted_at) / 60)
                      );
                      const where = [prior.location, prior.current_location]
                          .filter(Boolean)
                          .join(', now at ');
                      return `${index + 1}. ${prior.kind}: ${prior.item}${where ? ` (${where})` : ''}, posted ${minutesBefore} minutes earlier`;
                  })
                  .join('\n');

    return [
        `Posted on: ${postedOn}`,
        `Photo attached: ${
            photoLabels === null
                ? 'no'
                : photoLabels.length > 0
                  ? `yes (detected in photo: ${photoLabels.join(', ')})`
                  : 'yes'
        }`,
        `PREVIOUS ITEMS from this poster:\n${previous}`,
        `Message:\n${text}`,
    ].join('\n\n');
}

/**
 * Removes a markdown code fence the model may wrap its JSON in.
 *
 * @param {string} rawResponse - The raw model output.
 * @returns {string} The bare JSON text.
 */
function stripCodeFence(rawResponse: string): string {
    let cleaned = rawResponse.trim();
    if (cleaned.startsWith('```json')) {
        cleaned = cleaned.slice(7);
    } else if (cleaned.startsWith('```')) {
        cleaned = cleaned.slice(3);
    }
    if (cleaned.endsWith('```')) {
        cleaned = cleaned.slice(0, -3);
    }
    return cleaned.trim().replace(/:\s*undefined\b/g, ': null');
}

/**
 * Reads a value as trimmed text, capped at a length.
 *
 * @param {unknown} value - Raw value from the model.
 * @param {number} maxLength - Longest text kept.
 * @returns {string | null} The text, or null when empty.
 */
function readText(value: unknown, maxLength: number): string | null {
    if (typeof value !== 'string') return null;
    const trimmed = value.trim();
    return trimmed ? trimmed.substring(0, maxLength) : null;
}

/**
 * Reads a value as an ISO calendar date.
 *
 * @param {unknown} value - Raw value from the model.
 * @returns {string | null} The YYYY-MM-DD date, or null when invalid.
 */
function readDate(value: unknown): string | null {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        return null;
    }
    const parsed = new Date(`${value}T00:00:00Z`);
    return Number.isNaN(parsed.getTime()) ? null : value;
}

/**
 * Parses the model's reply into a lost and found classification.
 *
 * An "update" or "resolved" that does not point at a listed previous item
 * cannot be applied, so it is downgraded to "invalid" rather than guessed.
 * A new item without a name cannot be shown, so it is also invalid.
 *
 * @param {string} rawResponse - The raw model output.
 * @param {number} previousCount - How many previous items were shown.
 * @returns {LostFoundClassifierOutput} The normalized classification.
 * @throws {LLMParseError} When the output is not JSON or has no valid kind.
 */
export function parseLostFoundClassification(
    rawResponse: string,
    previousCount: number
): LostFoundClassifierOutput {
    let parsed: Record<string, unknown>;
    try {
        parsed = JSON.parse(stripCodeFence(rawResponse));
    } catch (error) {
        throw new LLMParseError(
            `Failed to parse lost and found response: ${(error as Error).message}`,
            rawResponse
        );
    }

    let kind = KINDS.find((candidate) => candidate === parsed.kind);
    if (!kind) {
        throw new LLMParseError(
            `Invalid lost and found kind: ${String(parsed.kind)}`,
            rawResponse
        );
    }

    const previousItem =
        typeof parsed.previous_item === 'number' &&
        Number.isInteger(parsed.previous_item) &&
        parsed.previous_item >= 1 &&
        parsed.previous_item <= previousCount
            ? parsed.previous_item
            : null;

    const item = readText(parsed.item, 50);
    let reason = readText(parsed.reason, 300);

    if ((kind === 'update' || kind === 'resolved') && previousItem === null) {
        reason = `${kind} without a matching previous item`;
        kind = 'invalid';
    }
    if ((kind === 'lost' || kind === 'found') && item === null) {
        reason = 'no item named';
        kind = 'invalid';
    }

    const category = LOST_FOUND_CATEGORIES.find(
        (candidate) => candidate === parsed.category
    );

    return {
        kind,
        previous_item:
            kind === 'update' || kind === 'resolved' ? previousItem : null,
        reason: kind === 'invalid' ? reason : null,
        item,
        category:
            category ?? (kind === 'lost' || kind === 'found' ? 'other' : null),
        description: readText(parsed.description, 400),
        color: readText(parsed.color, 40),
        brand: readText(parsed.brand, 40),
        location: readText(parsed.location, 120),
        current_location: readText(parsed.current_location, 120),
        happened_on: readDate(parsed.happened_on),
    };
}
