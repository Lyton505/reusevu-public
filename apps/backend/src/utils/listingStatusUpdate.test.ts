import assert from 'node:assert/strict';

import { describe, it } from 'node:test';

import type { ReplyJudgement } from '../services/replyStatus.js';
import {
    planListingStatusUpdate,
    type PlannableListing,
} from './listingStatusUpdate.js';

const NOW = '2026-10-03T12:00:00.000Z';

/**
 * Build a judgement with high confidence unless overridden.
 * @param overrides - Fields that vary between cases.
 * @returns A judgement.
 */
function judge(overrides: Partial<ReplyJudgement>): ReplyJudgement {
    return {
        status: 'none',
        new_price: null,
        confidence: 'high',
        ...overrides,
    };
}

/**
 * Build an active $50 listing unless overridden.
 * @param overrides - Fields that vary between cases.
 * @returns A listing to plan against.
 */
function listing(overrides: Partial<PlannableListing> = {}): PlannableListing {
    return { status: 'active', price: 50, ...overrides };
}

describe('planListingStatusUpdate', () => {
    it('marks an active listing sold', () => {
        assert.deepEqual(
            planListingStatusUpdate(listing(), judge({ status: 'sold' }), NOW),
            {
                set: {
                    status: 'sold',
                    sold_at: NOW,
                    status_source: 'seller_reply',
                },
                unset: [],
                changes: ['sold'],
            }
        );
    });

    it('ignores a low confidence judgement', () => {
        assert.equal(
            planListingStatusUpdate(
                listing(),
                judge({ status: 'sold', confidence: 'low' }),
                NOW
            ),
            null
        );
    });

    it('keeps a partially sold listing active and its price unchanged', () => {
        assert.equal(
            planListingStatusUpdate(
                listing(),
                judge({ status: 'partially_sold', new_price: 15 }),
                NOW
            ),
            null
        );
    });

    it('does not act on a pending item', () => {
        assert.equal(
            planListingStatusUpdate(
                listing(),
                judge({ status: 'pending' }),
                NOW
            ),
            null
        );
    });

    it('leaves a listing the seller took down alone', () => {
        assert.equal(
            planListingStatusUpdate(
                listing({ status: 'inactive' }),
                judge({ status: 'sold' }),
                NOW
            ),
            null
        );
    });

    it('reactivates a listing a reply marked sold', () => {
        assert.deepEqual(
            planListingStatusUpdate(
                listing({ status: 'sold', status_source: 'seller_reply' }),
                judge({ status: 'available' }),
                NOW
            ),
            {
                set: { status: 'active' },
                unset: ['sold_at', 'status_source'],
                changes: ['reactivated'],
            }
        );
    });

    it('does not reactivate a listing sold some other way', () => {
        assert.equal(
            planListingStatusUpdate(
                listing({ status: 'sold' }),
                judge({ status: 'available' }),
                NOW
            ),
            null
        );
    });

    it('records the original price on a price cut', () => {
        assert.deepEqual(
            planListingStatusUpdate(
                listing(),
                judge({ status: 'available', new_price: 40 }),
                NOW
            ),
            {
                set: { price: 40, original_price: 50 },
                unset: [],
                changes: ['price_cut'],
            }
        );
    });

    it('keeps the first original price across repeated cuts', () => {
        assert.deepEqual(
            planListingStatusUpdate(
                listing({ price: 40, original_price: 50 }),
                judge({ new_price: 30 }),
                NOW
            )?.set,
            { price: 30, original_price: 50 }
        );
    });

    it('ignores a price increase', () => {
        assert.equal(
            planListingStatusUpdate(listing(), judge({ new_price: 60 }), NOW),
            null
        );
    });

    it('ignores a cut stated with low confidence', () => {
        assert.equal(
            planListingStatusUpdate(
                listing(),
                judge({ new_price: 40, confidence: 'low' }),
                NOW
            ),
            null
        );
    });

    it('sets a price on a best offer listing without an original', () => {
        assert.deepEqual(
            planListingStatusUpdate(
                listing({ price: null }),
                judge({ new_price: 15 }),
                NOW
            ),
            { set: { price: 15 }, unset: [], changes: ['price_set'] }
        );
    });

    it('treats going free as a price cut', () => {
        assert.deepEqual(
            planListingStatusUpdate(listing(), judge({ new_price: 0 }), NOW)
                ?.set,
            { price: 0, original_price: 50 }
        );
    });

    it('applies a reactivation and a price cut together', () => {
        assert.deepEqual(
            planListingStatusUpdate(
                listing({ status: 'sold', status_source: 'seller_reply' }),
                judge({ status: 'available', new_price: 20 }),
                NOW
            ),
            {
                set: { status: 'active', price: 20, original_price: 50 },
                unset: ['sold_at', 'status_source'],
                changes: ['reactivated', 'price_cut'],
            }
        );
    });

    it('does not reprice on a pending reply', () => {
        assert.equal(
            planListingStatusUpdate(
                listing(),
                judge({ status: 'pending', new_price: 20 }),
                NOW
            ),
            null
        );
    });

    it('does not reprice when the seller is answering someone else', () => {
        assert.equal(
            planListingStatusUpdate(
                listing(),
                judge({ status: 'available', new_price: 20 }),
                NOW,
                { allowPriceChange: false }
            ),
            null
        );
    });

    it('still marks sold when the seller is answering someone else', () => {
        assert.deepEqual(
            planListingStatusUpdate(listing(), judge({ status: 'sold' }), NOW, {
                allowPriceChange: false,
            })?.changes,
            ['sold']
        );
    });

    it('does not reprice a sold listing', () => {
        assert.equal(
            planListingStatusUpdate(
                listing({ status: 'sold' }),
                judge({ new_price: 10 }),
                NOW
            ),
            null
        );
    });
});
