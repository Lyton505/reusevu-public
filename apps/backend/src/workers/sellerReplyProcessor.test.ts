import assert from 'node:assert/strict';

import { describe, it } from 'node:test';

import type { Db } from 'mongodb';
import pino from 'pino';

import type {
    ReplyJudgement,
    ReplyJudgementInput,
} from '../services/replyStatus.js';
import type {
    ArchiveItemWithIngestion,
    ListingDocument,
} from '../types/ingestion.js';
import {
    QuotedMessagePendingError,
    processListingReply,
    routeListingReply,
    type ListingReplyDeps,
    type SellerReplyJudge,
} from './sellerReplyProcessor.js';

type Doc = Record<string, unknown> & { _id: unknown };

type Update = {
    $set?: Record<string, unknown>;
    $setOnInsert?: Record<string, unknown>;
    $unset?: Record<string, unknown>;
};

/**
 * Report whether a stored document matches an equality filter the way
 * MongoDB does: a null filter value also matches a missing field.
 * @param doc - Stored document.
 * @param filter - Equality filter.
 * @returns True when every filter field matches.
 */
function matches(doc: Doc, filter: Record<string, unknown>): boolean {
    return Object.entries(filter).every(([key, expected]) => {
        const actual = doc[key];
        if (expected === null) return actual === null || actual === undefined;
        return String(actual) === String(expected);
    });
}

/**
 * In-memory stand-in for the Mongo calls the processor makes. Supports
 * equality filters, $set, $setOnInsert, $unset, and upsert.
 */
class FakeDb {
    readonly collections = new Map<string, Map<string, Doc>>();

    /** Number of listing writes to reject, simulating a concurrent writer. */
    rejectListingWrites = 0;

    /**
     * Seed a document.
     * @param name - Collection name.
     * @param doc - Document to store.
     */
    seed(name: string, doc: Doc): void {
        this.store(name).set(String(doc._id), { ...doc });
    }

    /**
     * Read a stored document.
     * @param name - Collection name.
     * @param id - Document ID.
     * @returns The document, if present.
     */
    get(name: string, id: string): Doc | undefined {
        return this.store(name).get(id);
    }

    /**
     * Get or create a collection's backing map.
     * @param name - Collection name.
     * @returns The backing map.
     */
    private store(name: string): Map<string, Doc> {
        if (!this.collections.has(name)) {
            this.collections.set(name, new Map());
        }
        return this.collections.get(name)!;
    }

    /**
     * Mirror the collection methods the processor calls.
     * @param name - Collection name.
     * @returns An object with findOne and updateOne.
     */
    collection(name: string) {
        const docs = this.store(name);
        return {
            findOne: async (filter: Record<string, unknown>) =>
                [...docs.values()].find((doc) => matches(doc, filter)) ?? null,
            updateOne: async (
                filter: Record<string, unknown>,
                update: Update,
                options?: { upsert?: boolean }
            ) => {
                if (name === 'listings' && this.rejectListingWrites > 0) {
                    this.rejectListingWrites--;
                    return { matchedCount: 0, modifiedCount: 0 };
                }
                const existing = [...docs.values()].find((doc) =>
                    matches(doc, filter)
                );
                if (!existing && !options?.upsert) {
                    return { matchedCount: 0, modifiedCount: 0 };
                }
                const next: Doc = existing
                    ? { ...existing }
                    : { _id: filter._id, ...update.$setOnInsert };
                Object.assign(next, update.$set);
                for (const key of Object.keys(update.$unset ?? {})) {
                    delete next[key];
                }
                docs.set(String(next._id), next);
                return { matchedCount: existing ? 1 : 0, modifiedCount: 1 };
            },
        };
    }
}

const ARCHIVE = 'archived_messages1';
const LISTING_ID = 'gm:g1:listing-msg';
const NOW = new Date('2026-10-03T12:00:00.000Z');

/**
 * Build a reply message from the seller unless overridden.
 * @param overrides - Fields that vary between cases.
 * @returns An archived reply.
 */
function reply(
    overrides: Partial<ArchiveItemWithIngestion> & {
        quotes?: string;
        root?: string;
    } = {}
): ArchiveItemWithIngestion {
    const { quotes = 'listing-msg', root, ...rest } = overrides;
    return {
        _id: 'reply-msg',
        group_id: 'g1',
        user_id: 'seller',
        created_at: 200,
        text: 'Sold',
        system: false,
        reply_id: quotes,
        base_reply_id: root ?? quotes,
        raw: {},
        ...rest,
    } as unknown as ArchiveItemWithIngestion;
}

/**
 * Build a judge that returns the queued judgements in order and records
 * each call's input.
 * @param judgements - Judgements to return, the last one repeating.
 * @returns The fake judge and its call log.
 */
function fakeJudge(...judgements: Array<Partial<ReplyJudgement>>) {
    const calls: ReplyJudgementInput[] = [];
    return {
        calls,
        judge: {
            judgeSellerReply: async (input: ReplyJudgementInput) => {
                const next =
                    judgements[Math.min(calls.length, judgements.length - 1)];
                calls.push(input);
                return {
                    judgement: {
                        status: 'none',
                        new_price: null,
                        confidence: 'high',
                        ...next,
                    } as ReplyJudgement,
                    rawResponse: '{}',
                    model: 'test-model',
                };
            },
        },
    };
}

/**
 * Seed a database with one active $30 listing by "seller".
 * @returns The seeded fake database.
 */
function seededDb(): FakeDb {
    const db = new FakeDb();
    db.seed('listings', {
        _id: LISTING_ID,
        source_id: 'listing-msg',
        user_id: 'seller',
        intent: 'sell',
        title: 'Carpet',
        original_text: 'Carpet $30',
        price: 30,
        status: 'active',
        created_at: 100,
    });
    return db;
}

/**
 * Build processor dependencies with test defaults.
 * @param db - Fake database.
 * @param judge - Fake judge.
 * @param overrides - Dependency overrides.
 * @returns Processor dependencies.
 */
function deps(
    db: FakeDb,
    judge: SellerReplyJudge,
    overrides: Partial<ListingReplyDeps> = {}
): ListingReplyDeps {
    return {
        db: db as unknown as Db,
        judge,
        logger: pino({ level: 'silent' }),
        apply: true,
        mayDefer: true,
        now: () => NOW,
        ...overrides,
    };
}

/**
 * Read the seeded listing.
 * @param db - Fake database.
 * @returns The listing document.
 */
function carpet(db: FakeDb): Doc {
    return db.get('listings', LISTING_ID)!;
}

describe('processListingReply', () => {
    it('marks the listing sold at the reply time and audits it', async () => {
        const db = seededDb();
        const { judge } = fakeJudge({ status: 'sold' });
        const refreshed: string[] = [];

        const outcome = await processListingReply(
            deps(db, judge, {
                onListingUpdated: async (id) => {
                    refreshed.push(id);
                },
            }),
            reply(),
            ARCHIVE
        );

        assert.equal(outcome.kind, 'judged');
        assert.equal(carpet(db).status, 'sold');
        assert.equal(carpet(db).sold_at, new Date(200 * 1000).toISOString());
        assert.deepEqual(refreshed, [LISTING_ID]);
        const signal = db.get(
            'listing_status_signals',
            `${LISTING_ID}:reply-msg:reply-v1`
        );
        assert.equal(signal?.state, 'applied');
        assert.equal(signal?.reply_text, 'Sold');
    });

    it('consumes replies from anyone but the seller without judging', async () => {
        const db = seededDb();
        const { judge, calls } = fakeJudge({ status: 'sold' });

        const outcome = await processListingReply(
            deps(db, judge),
            reply({ user_id: 'buyer' }),
            ARCHIVE
        );

        assert.deepEqual(outcome, {
            kind: 'other_reply',
            listingId: LISTING_ID,
        });
        assert.equal(calls.length, 0);
        assert.equal(carpet(db).status, 'active');
    });

    it('does not judge replies under a buy request', async () => {
        const db = seededDb();
        db.seed('listings', { ...carpet(db), intent: 'buy' });
        const { judge, calls } = fakeJudge({ status: 'sold' });

        const outcome = await processListingReply(
            deps(db, judge),
            reply(),
            ARCHIVE
        );

        assert.equal(outcome.kind, 'other_reply');
        assert.equal(calls.length, 0);
    });

    it('leaves replies to ordinary messages to the listing pipeline', async () => {
        const db = seededDb();
        db.seed(ARCHIVE, {
            _id: 'chat-msg',
            ingested: true,
            ingested_stage: 'llm_invalid',
        });
        const { judge } = fakeJudge({ status: 'sold' });

        assert.deepEqual(
            await processListingReply(
                deps(db, judge),
                reply({ quotes: 'chat-msg' }),
                ARCHIVE
            ),
            { kind: 'not_listing_reply' }
        );
    });

    it('defers when the quoted message is still being ingested', async () => {
        const db = seededDb();
        db.seed(ARCHIVE, {
            _id: 'new-msg',
            ingested: true,
            ingested_stage: 'claimed',
            ingested_at: new Date(NOW.getTime() - 60_000).toISOString(),
        });
        const { judge } = fakeJudge({ status: 'sold' });

        assert.deepEqual(
            await processListingReply(
                deps(db, judge),
                reply({ quotes: 'new-msg' }),
                ARCHIVE
            ),
            { kind: 'deferred', quotedMessageId: 'new-msg' }
        );
    });

    it('stops waiting on a job’s last attempt', async () => {
        const db = seededDb();
        db.seed(ARCHIVE, { _id: 'new-msg', ingested: false });
        const { judge } = fakeJudge({ status: 'sold' });

        assert.deepEqual(
            await processListingReply(
                deps(db, judge, { mayDefer: false }),
                reply({ quotes: 'new-msg' }),
                ARCHIVE
            ),
            { kind: 'unresolved', quotedMessageId: 'new-msg' }
        );
    });

    it('does not wait on a claim that has been stuck for a long time', async () => {
        const db = seededDb();
        db.seed(ARCHIVE, {
            _id: 'stuck-msg',
            ingested: true,
            ingested_stage: 'claimed',
            ingested_at: new Date(NOW.getTime() - 3_600_000).toISOString(),
        });
        const { judge } = fakeJudge({ status: 'sold' });

        assert.deepEqual(
            await processListingReply(
                deps(db, judge),
                reply({ quotes: 'stuck-msg' }),
                ARCHIVE
            ),
            { kind: 'not_listing_reply' }
        );
    });

    it('resolves a reply in a buyer sub-thread to the root listing', async () => {
        const db = seededDb();
        db.seed(ARCHIVE, {
            _id: 'buyer-question',
            ingested: false,
            text: 'Can I get it for $20?',
        });
        const { judge, calls } = fakeJudge({ status: 'sold' });

        await processListingReply(
            deps(db, judge),
            reply({ quotes: 'buyer-question', root: 'listing-msg' }),
            ARCHIVE
        );

        assert.equal(carpet(db).status, 'sold');
        assert.equal(calls[0].quotedText, 'Can I get it for $20?');
    });

    it('does not reprice from an answer to a buyer', async () => {
        const db = seededDb();
        db.seed(ARCHIVE, {
            _id: 'buyer-question',
            ingested: true,
            ingested_stage: 'llm_invalid',
        });
        const { judge } = fakeJudge({ status: 'available', new_price: 20 });

        await processListingReply(
            deps(db, judge),
            reply({ quotes: 'buyer-question', root: 'listing-msg' }),
            ARCHIVE
        );

        assert.equal(carpet(db).price, 30);
    });

    it('cuts the price from a direct reply and keeps the original', async () => {
        const db = seededDb();
        const { judge, calls } = fakeJudge({
            status: 'available',
            new_price: 20,
        });

        await processListingReply(deps(db, judge), reply(), ARCHIVE);

        assert.equal(carpet(db).price, 20);
        assert.equal(carpet(db).original_price, 30);
        assert.equal(calls[0].quotedText, null);
    });

    it('applies a reply on a hidden cross-post copy to the kept listing', async () => {
        const db = seededDb();
        db.seed('listings', {
            _id: 'gm:g1:copy-msg',
            user_id: 'seller',
            status: 'inactive',
            hide: true,
            duplicate_of: LISTING_ID,
            price: 30,
        });
        const { judge } = fakeJudge({ status: 'sold' });

        await processListingReply(
            deps(db, judge),
            reply({ quotes: 'copy-msg' }),
            ARCHIVE
        );

        assert.equal(carpet(db).status, 'sold');
        assert.equal(db.get('listings', 'gm:g1:copy-msg')?.status, 'inactive');
    });

    it('applies a reply to a message skipped as a cross-post', async () => {
        const db = seededDb();
        db.seed(ARCHIVE, {
            _id: 'skipped-msg',
            ingested: true,
            ingested_stage: 'duplicate_skipped',
            duplicate_of: LISTING_ID,
        });
        const { judge } = fakeJudge({ status: 'sold' });

        await processListingReply(
            deps(db, judge),
            reply({ quotes: 'skipped-msg' }),
            ARCHIVE
        );

        assert.equal(carpet(db).status, 'sold');
    });

    it('ignores a reply older than one already applied', async () => {
        const db = seededDb();
        const { judge } = fakeJudge(
            { status: 'available' },
            { status: 'sold' }
        );

        await processListingReply(
            deps(db, judge),
            reply({ _id: 'newer', created_at: 300 }),
            ARCHIVE
        );
        const outcome = await processListingReply(
            deps(db, judge),
            reply({ _id: 'older', created_at: 200 }),
            ARCHIVE
        );

        assert.equal(outcome.kind === 'judged' && outcome.state, 'stale');
        assert.equal(carpet(db).status, 'active');
        assert.equal(carpet(db).last_reply_at, 300);
    });

    it('re-plans after losing a write to a concurrent update', async () => {
        const db = seededDb();
        db.rejectListingWrites = 1;
        const { judge } = fakeJudge({ status: 'sold' });

        await processListingReply(deps(db, judge), reply(), ARCHIVE);

        assert.equal(carpet(db).status, 'sold');
    });

    it('reuses a stored judgement on retry instead of judging again', async () => {
        const db = seededDb();
        const { judge, calls } = fakeJudge({ status: 'sold' });

        await processListingReply(deps(db, judge), reply(), ARCHIVE);
        await processListingReply(deps(db, judge), reply(), ARCHIVE);

        assert.equal(calls.length, 1);
    });

    it('finishes a judgement a crashed attempt left unapplied', async () => {
        const db = seededDb();
        db.seed('listing_status_signals', {
            _id: `${LISTING_ID}:reply-msg:reply-v1`,
            state: 'judged',
            judgement: { status: 'sold', new_price: null, confidence: 'high' },
        });
        const { judge, calls } = fakeJudge({ status: 'available' });

        await processListingReply(deps(db, judge), reply(), ARCHIVE);

        assert.equal(calls.length, 0);
        assert.equal(carpet(db).status, 'sold');
    });

    it('writes nothing in a dry run but carries state forward', async () => {
        const db = seededDb();
        const simulated = new Map<string, ListingDocument>();
        const { judge } = fakeJudge(
            { status: 'available', new_price: 25 },
            { status: 'available', new_price: 20 }
        );
        const dry = deps(db, judge, { apply: false, simulated });

        await processListingReply(dry, reply({ _id: 'cut-1' }), ARCHIVE);
        const second = await processListingReply(
            dry,
            reply({ _id: 'cut-2', created_at: 300 }),
            ARCHIVE
        );

        assert.equal(carpet(db).price, 30);
        assert.equal(
            db.collections.get('listing_status_signals')?.size ?? 0,
            0
        );
        assert.deepEqual(second.kind === 'judged' && second.update?.set, {
            price: 20,
            original_price: 30,
        });
    });
});

describe('routeListingReply', () => {
    it('finishes a seller reply without creating a listing', async () => {
        const db = seededDb();
        db.seed(ARCHIVE, {
            ...reply(),
            ingested: true,
            ingested_stage: 'claimed',
        });
        const { judge } = fakeJudge({ status: 'none' });

        const result = await routeListingReply(
            deps(db, judge),
            reply(),
            ARCHIVE
        );

        assert.deepEqual(result, {
            success: true,
            reason: 'seller_reply',
            listing_id: LISTING_ID,
        });
        assert.equal(
            db.get(ARCHIVE, 'reply-msg')?.ingested_stage,
            'seller_reply'
        );
    });

    it('marks a buyer reply finished so it is never listed', async () => {
        const db = seededDb();
        const { judge } = fakeJudge({ status: 'sold' });
        const buyerReply = reply({ user_id: 'buyer' });
        db.seed(ARCHIVE, {
            ...buyerReply,
            ingested: true,
            ingested_stage: 'claimed',
        });

        const result = await routeListingReply(
            deps(db, judge),
            buyerReply,
            ARCHIVE
        );

        assert.equal(result?.reason, 'listing_reply');
        assert.equal(
            db.get(ARCHIVE, 'reply-msg')?.ingested_stage,
            'listing_reply'
        );
    });

    it('returns null for a message that is not a listing reply', async () => {
        const db = seededDb();
        const { judge } = fakeJudge({ status: 'sold' });
        const plain = {
            ...reply(),
            reply_id: undefined,
            base_reply_id: undefined,
        };

        assert.equal(
            await routeListingReply(
                deps(db, judge),
                plain as unknown as ArchiveItemWithIngestion,
                ARCHIVE
            ),
            null
        );
    });

    it('releases the claim and throws to retry a pending quote', async () => {
        const db = seededDb();
        db.seed(ARCHIVE, { _id: 'new-msg', ingested: false });
        const pendingReply = reply({ quotes: 'new-msg' });
        db.seed(ARCHIVE, {
            ...pendingReply,
            ingested: true,
            ingested_stage: 'claimed',
        });
        const { judge } = fakeJudge({ status: 'sold' });

        await assert.rejects(
            routeListingReply(deps(db, judge), pendingReply, ARCHIVE),
            QuotedMessagePendingError
        );
        assert.equal(db.get(ARCHIVE, 'reply-msg')?.ingested, false);
        assert.equal(db.get(ARCHIVE, 'reply-msg')?.ingested_stage, undefined);
    });

    it('releases the claim when judging fails', async () => {
        const db = seededDb();
        db.seed(ARCHIVE, {
            ...reply(),
            ingested: true,
            ingested_stage: 'claimed',
        });
        const failing = {
            judgeSellerReply: async () => {
                throw new Error('network down');
            },
        };

        await assert.rejects(
            routeListingReply(deps(db, failing), reply(), ARCHIVE),
            /network down/
        );
        assert.equal(db.get(ARCHIVE, 'reply-msg')?.ingested, false);
    });
});
