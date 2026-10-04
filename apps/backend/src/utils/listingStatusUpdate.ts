/**
 * Listing Updates From Seller Replies
 *
 * Turns a judgement of a seller's reply into the MongoDB update for their
 * listing. Pure, so every rule about what a reply may change lives here.
 */

import type { ReplyJudgement } from '../services/replyStatus.js';

export interface PlannableListing {
    status: string;
    price: number | null;
    original_price?: number | null;
    status_source?: string;
}

export type ListingChange = 'sold' | 'reactivated' | 'price_cut' | 'price_set';

export interface ListingStatusUpdate {
    set: Record<string, unknown>;
    unset: string[];
    changes: ListingChange[];
}

export interface PlanOptions {
    /**
     * Whether the reply may change the price. False when the seller is
     * answering someone else in the thread, where a number is usually an
     * offer to that one buyer rather than a new public price.
     */
    allowPriceChange: boolean;
}

/**
 * Statuses under which a stated price is a public price change. A price
 * mentioned alongside "pending" or a partial sale describes a deal or part
 * of the listing, not a new asking price for everything.
 */
const PRICE_CHANGE_STATUSES = new Set(['available', 'none']);

/**
 * Plans the listing update a seller's reply justifies.
 *
 * Only confident judgements act. "sold" closes an active listing. "available"
 * reopens a listing only when a reply closed it, so a seller's own manual
 * status is never overridden. A stated price applies only while the listing
 * stays active, the reply covers everything listed, and the reply quotes
 * the listing itself: a cut keeps the first original price, an increase is
 * ignored, and a best-offer listing simply gains a price.
 *
 * @param {PlannableListing} listing - Current listing state.
 * @param {ReplyJudgement} judgement - The judge's reading of the reply.
 * @param {string} replyIso - When the reply was posted; recorded for a sale.
 * @param {PlanOptions} [options] - Defaults to allowing price changes.
 * @returns {ListingStatusUpdate | null} The update, or null when nothing changes.
 */
export function planListingStatusUpdate(
    listing: PlannableListing,
    judgement: ReplyJudgement,
    replyIso: string,
    options: PlanOptions = { allowPriceChange: true }
): ListingStatusUpdate | null {
    if (judgement.confidence !== 'high') return null;

    if (judgement.status === 'sold') {
        if (listing.status !== 'active') return null;
        return {
            set: {
                status: 'sold',
                sold_at: replyIso,
                status_source: 'seller_reply',
            },
            unset: [],
            changes: ['sold'],
        };
    }

    const update: ListingStatusUpdate = { set: {}, unset: [], changes: [] };

    let staysActive = listing.status === 'active';
    if (
        judgement.status === 'available' &&
        listing.status === 'sold' &&
        listing.status_source === 'seller_reply'
    ) {
        update.set.status = 'active';
        update.unset.push('sold_at', 'status_source');
        update.changes.push('reactivated');
        staysActive = true;
    }

    const newPrice = judgement.new_price;
    if (
        staysActive &&
        newPrice !== null &&
        options.allowPriceChange &&
        PRICE_CHANGE_STATUSES.has(judgement.status)
    ) {
        if (listing.price === null) {
            update.set.price = newPrice;
            update.changes.push('price_set');
        } else if (newPrice < listing.price) {
            update.set.price = newPrice;
            update.set.original_price = listing.original_price ?? listing.price;
            update.changes.push('price_cut');
        }
    }

    return update.changes.length > 0 ? update : null;
}
