/**
 * Seller Reply Judgement
 *
 * Prompt and parser for judging what a seller's quote-reply under their own
 * listing says about availability and price. Kept out of llm.ts so the
 * listing classifier prompt and this one evolve independently.
 */

import { LLMParseError } from './llmErrors.js';

export const REPLY_STATUS_PROMPT_VERSION = 'reply-v1';

const REPLY_STATUSES = [
    'sold',
    'partially_sold',
    'pending',
    'available',
    'none',
] as const;

export type ReplyStatus = (typeof REPLY_STATUSES)[number];

export interface ReplyJudgement {
    status: ReplyStatus;
    new_price: number | null;
    confidence: 'high' | 'low';
}

export interface ReplyJudgementInput {
    listingTitle: string;
    listingText: string;
    listingPrice: number | null;
    replyText: string;
    /**
     * The thread message the seller quoted, when it is not the listing
     * itself (typically a buyer's question). Context for the judge only.
     */
    quotedText?: string | null;
}

export const REPLY_STATUS_SYSTEM_PROMPT = `You read a reply that a seller posted under their own marketplace listing in a college GroupMe chat, and decide what the reply says about the listing.

Choose exactly one status:
- "sold": everything in the listing is sold, gone, taken, claimed, or no longer available.
- "partially_sold": some items in the listing are gone and others are still for sale.
- "pending": the item is promised to a buyer but not handed over yet ("spoken for", "on hold", "pending pickup").
- "available": the seller says it is still available or still selling, including "not sold yet".
- "none": the reply says nothing about availability (answers, details, logistics, questions).

new_price: the new asking price in US dollars when the reply sets one for everything still listed ("price reduced to $40", "selling for $15", "now free" means 0). Use null when no new price is stated, when the price is unchanged from the listed price, when the price covers only some of the items, or when it is an offer to one buyer rather than a new public price.

When the seller is answering someone else's message in the thread, judge only what the seller's reply says about the listing; the other message is context.

confidence: "high" when the reply is unambiguous, otherwise "low".

Respond with RAW JSON ONLY, exactly these keys:
{"status": "...", "new_price": number or null, "confidence": "high" or "low"}`;

/**
 * Formats a listing and the seller's reply for the judge.
 *
 * @param {ReplyJudgementInput} input - The listing and the reply.
 * @returns {string} The user message for the judge prompt.
 */
export function buildReplyStatusUserContent(
    input: ReplyJudgementInput
): string {
    const price =
        input.listingPrice === null ? 'best offer' : `$${input.listingPrice}`;

    const sections = [
        `Listing title: ${input.listingTitle}`,
        `Listed price: ${price}`,
        `Original listing post:\n${input.listingText}`,
    ];
    if (input.quotedText) {
        sections.push(
            `The seller is answering this message in the thread:\n${input.quotedText}`
        );
    }
    sections.push(`Seller's reply:\n${input.replyText}`);

    return sections.join('\n\n');
}

/**
 * Highest price a reply may set, matching the listing classifier's ceiling,
 * so a misread number cannot publish an absurd price.
 */
const MAX_REPLY_PRICE = 100000;

/**
 * Reads a price the model returned, accepting numbers and numeric strings.
 *
 * Anything else, including booleans, arrays, and blank strings that
 * `Number()` would silently turn into 0, is treated as no price.
 *
 * @param {unknown} value - The `new_price` value from the model.
 * @returns {number | null} A price from 0 to MAX_REPLY_PRICE, or null.
 */
function readPrice(value: unknown): number | null {
    let price: number;
    if (typeof value === 'number') {
        price = value;
    } else if (typeof value === 'string' && value.trim() !== '') {
        price = Number(value.replace(/[$,\s]/g, ''));
    } else {
        return null;
    }

    return Number.isFinite(price) && price >= 0 && price <= MAX_REPLY_PRICE
        ? price
        : null;
}

/**
 * Parses the judge's response, tolerating a markdown code fence.
 *
 * @param {string} rawResponse - Raw model output.
 * @returns {ReplyJudgement} The validated judgement.
 * @throws {LLMParseError} If the output is not JSON or has an unknown status.
 */
export function parseReplyJudgement(rawResponse: string): ReplyJudgement {
    const cleaned = rawResponse
        .trim()
        .replace(/^```(?:json)?/, '')
        .replace(/```$/, '')
        .trim();

    let parsed: Record<string, unknown>;
    try {
        parsed = JSON.parse(cleaned) as Record<string, unknown>;
    } catch (error) {
        throw new LLMParseError(
            `Reply judgement is not JSON: ${(error as Error).message}`,
            rawResponse
        );
    }

    const status =
        typeof parsed.status === 'string'
            ? parsed.status.trim().toLowerCase()
            : parsed.status;
    if (
        typeof status !== 'string' ||
        !(REPLY_STATUSES as readonly string[]).includes(status)
    ) {
        throw new LLMParseError(
            `Unknown reply status: ${String(status)}`,
            rawResponse
        );
    }

    return {
        status: status as ReplyStatus,
        new_price: readPrice(parsed.new_price),
        confidence: parsed.confidence === 'high' ? 'high' : 'low',
    };
}
