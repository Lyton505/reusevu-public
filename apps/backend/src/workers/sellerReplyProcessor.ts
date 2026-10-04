/**
 * Listing Reply Processor
 *
 * Handles GroupMe messages that quote-reply to a listing. A reply by the
 * listing's seller is judged by the LLM and may mark the listing sold or cut
 * its price. A reply by anyone else is consumed without action. Neither kind
 * ever becomes a listing, and reply text and authors are only stored in the
 * internal `listing_status_signals` collection, never on the listing, so no
 * API can expose them.
 *
 * Writes are safe to repeat: the audit record carries a state machine keyed
 * by listing, message, and prompt version, and the listing write is a
 * compare-and-set guarded by a watermark of the newest judged reply, so
 * retries, concurrent workers, and out-of-order replies converge on the
 * state the newest reply implies.
 */

import { ObjectId, type Db, type Filter } from 'mongodb';
import type { Logger } from 'pino';

import { LLMParseError } from '../services/llmErrors.js';
import {
    REPLY_STATUS_PROMPT_VERSION,
    type ReplyJudgement,
    type ReplyJudgementInput,
} from '../services/replyStatus.js';
import type {
    ArchiveItemWithIngestion,
    IngestionResult,
    ListingDocument,
} from '../types/ingestion.js';
import { generateListingId } from '../utils/listingId.js';
import {
    planListingStatusUpdate,
    type ListingStatusUpdate,
} from '../utils/listingStatusUpdate.js';
import { getQuotedMessageIds } from '../utils/replyTarget.js';

export const STATUS_SIGNALS_COLLECTION = 'listing_status_signals';

/**
 * How long a claimed quoted message is assumed to still be ingesting. A
 * claim older than this is a stuck job, not one worth waiting for.
 */
const CLAIM_FRESHNESS_MS = 10 * 60 * 1000;

/**
 * Compare-and-set attempts before giving up on a listing write that keeps
 * losing to concurrent writers.
 */
const MAX_WRITE_ATTEMPTS = 3;

export interface SellerReplyJudge {
    judgeSellerReply(
        input: ReplyJudgementInput,
        jobContext?: { group_id?: string; message_id?: string }
    ): Promise<{
        judgement: ReplyJudgement;
        rawResponse: string;
        model: string;
    }>;
}

export interface ListingReplyDeps {
    db: Db;
    judge: SellerReplyJudge;
    logger: Logger;
    /** False for a dry run: judge and plan, but write nothing. */
    apply: boolean;
    /** False on a job's last attempt, so a pending quote is not retried. */
    mayDefer: boolean;
    /** Re-index and clear caches after a listing changes. */
    onListingUpdated?: (listingId: string) => Promise<void>;
    /**
     * Dry-run listing state, so later replies are planned against the
     * changes earlier replies would have made.
     */
    simulated?: Map<string, ListingDocument>;
    now?: () => Date;
}

export type ListingReplyOutcome =
    | { kind: 'not_listing_reply' }
    | { kind: 'deferred'; quotedMessageId: string }
    | { kind: 'unresolved'; quotedMessageId: string }
    | { kind: 'other_reply'; listingId: string }
    | { kind: 'unjudged'; listingId: string; error: string }
    | {
          kind: 'judged';
          listingId: string;
          judgement: ReplyJudgement;
          update: ListingStatusUpdate | null;
          state: SignalState;
      };

type SignalState = 'judged' | 'applied' | 'no_change' | 'stale' | 'planned';

interface StatusSignal {
    _id: string;
    state: SignalState;
    judgement: ReplyJudgement;
    update?: ListingStatusUpdate | null;
}

type Resolution =
    | { kind: 'listing'; listing: ListingDocument; direct: boolean }
    | { kind: 'other_listing'; listingId: string }
    | { kind: 'pending'; quotedMessageId: string }
    | { kind: 'none' };

/**
 * Loads a listing by ID. `duplicate_of` stores IDs as strings even when the
 * listing predates string keys and uses an ObjectId.
 *
 * @param {Db} db - Database handle.
 * @param {string} id - Listing ID.
 * @returns {Promise<ListingDocument | null>} The listing, if found.
 */
async function findListingById(
    db: Db,
    id: string
): Promise<ListingDocument | null> {
    const listings = db.collection<ListingDocument>('listings');
    const byString = await listings.findOne({ _id: id });
    if (byString || !ObjectId.isValid(id) || id.length !== 24) {
        return byString;
    }

    // Older listings are keyed by ObjectId; the cast is confined to this
    // lookup because ListingDocument types _id as a string.
    return listings.findOne({ _id: new ObjectId(id) as unknown as string });
}

/**
 * Loads the listing a quoted message became, following a cross-post copy to
 * the listing that was kept.
 *
 * @param {Db} db - Database handle.
 * @param {string} groupId - Group the reply was posted in.
 * @param {string} quotedId - Quoted message ID.
 * @param {ArchiveItemWithIngestion | null} quoted - The quoted archived
 *   message, if archived.
 * @returns {Promise<ListingDocument | null>} The live listing, if any.
 */
async function findQuotedListing(
    db: Db,
    groupId: string,
    quotedId: string,
    quoted: ArchiveItemWithIngestion | null
): Promise<ListingDocument | null> {
    const listing = await findListingById(
        db,
        generateListingId(groupId, quotedId)
    );
    if (listing) {
        const kept = listing.duplicate_of
            ? await findListingById(db, listing.duplicate_of)
            : null;
        return kept ?? listing;
    }

    return quoted?.duplicate_of
        ? findListingById(db, quoted.duplicate_of)
        : null;
}

/**
 * Reports whether a quoted message is still on its way to becoming a
 * listing, so a reply to it is worth retrying.
 *
 * @param {ArchiveItemWithIngestion | null} quoted - Quoted archived message.
 * @param {Date} now - Current time.
 * @returns {boolean} True when ingestion is queued or freshly claimed.
 */
function isStillIngesting(
    quoted: ArchiveItemWithIngestion | null,
    now: Date
): boolean {
    if (!quoted || quoted.system) return false;
    if (quoted.ingested !== true) return true;
    if (quoted.ingested_stage !== 'claimed' || !quoted.ingested_at) {
        return false;
    }
    return now.getTime() - Date.parse(quoted.ingested_at) < CLAIM_FRESHNESS_MS;
}

/**
 * Finds the listing a reply belongs to. Every quoted ID is checked before
 * concluding the reply must wait, so a reply inside a buyer's sub-thread
 * still resolves to the listing at the thread root.
 *
 * @param {Db} db - Database handle.
 * @param {ArchiveItemWithIngestion} message - The reply.
 * @param {string} archiveCollectionName - Archive shard holding the group.
 * @param {Date} now - Current time.
 * @returns {Promise<Resolution>} The seller's listing, another listing,
 *   a pending quote, or none.
 */
async function resolveReply(
    db: Db,
    message: ArchiveItemWithIngestion,
    archiveCollectionName: string,
    now: Date
): Promise<Resolution> {
    const archive = db.collection<ArchiveItemWithIngestion>(
        archiveCollectionName
    );
    const quotedIds = getQuotedMessageIds(message);

    let otherListingId: string | null = null;
    let pendingId: string | null = null;

    for (const [index, quotedId] of quotedIds.entries()) {
        const quoted = await archive.findOne({ _id: quotedId });
        const listing = await findQuotedListing(
            db,
            message.group_id,
            quotedId,
            quoted
        );

        if (listing) {
            const isSellersOwnSale =
                listing.user_id === message.user_id &&
                (listing.intent ?? 'sell') === 'sell';
            if (isSellersOwnSale) {
                return { kind: 'listing', listing, direct: index === 0 };
            }
            otherListingId ??= String(listing._id);
        } else if (isStillIngesting(quoted, now)) {
            pendingId ??= quotedId;
        }
    }

    if (otherListingId)
        return { kind: 'other_listing', listingId: otherListingId };
    if (pendingId) return { kind: 'pending', quotedMessageId: pendingId };
    return { kind: 'none' };
}

/**
 * Loads the thread message the seller quoted when it is not the listing, as
 * context for the judge.
 *
 * @param {Db} db - Database handle.
 * @param {ArchiveItemWithIngestion} message - The reply.
 * @param {string} archiveCollectionName - Archive shard holding the group.
 * @returns {Promise<string | null>} The quoted message text, if any.
 */
async function loadQuotedText(
    db: Db,
    message: ArchiveItemWithIngestion,
    archiveCollectionName: string
): Promise<string | null> {
    const [quotedId] = getQuotedMessageIds(message);
    const quoted = await db
        .collection<ArchiveItemWithIngestion>(archiveCollectionName)
        .findOne({ _id: quotedId });
    return quoted?.text?.trim() || null;
}

/**
 * Applies the update a judgement implies with a compare-and-set, so a
 * concurrent writer or a newer reply is never overwritten. Every judged
 * reply advances the `last_reply_at` watermark even when it changes
 * nothing, so an older reply processed late cannot undo it.
 *
 * @param {ListingReplyDeps} deps - Database and options.
 * @param {ListingDocument} listing - The listing as first read.
 * @param {ReplyJudgement} judgement - The judgement to apply.
 * @param {number} replyAt - The reply's created_at, in seconds.
 * @param {boolean} allowPriceChange - Whether the reply quoted the listing.
 * @returns {Promise<{ state: SignalState; update: ListingStatusUpdate | null }>}
 *   What was written.
 */
async function applyJudgement(
    deps: ListingReplyDeps,
    listing: ListingDocument,
    judgement: ReplyJudgement,
    replyAt: number,
    allowPriceChange: boolean
): Promise<{ state: SignalState; update: ListingStatusUpdate | null }> {
    const listingId = String(listing._id);
    const replyIso = new Date(replyAt * 1000).toISOString();
    const listings = deps.db.collection<ListingDocument>('listings');

    let current: ListingDocument | null = listing;
    for (let attempt = 0; attempt < MAX_WRITE_ATTEMPTS && current; attempt++) {
        if ((current.last_reply_at ?? -Infinity) >= replyAt) {
            return { state: 'stale', update: null };
        }

        const update = planListingStatusUpdate(current, judgement, replyIso, {
            allowPriceChange,
        });

        // A null watermark matches a listing that has never had one, which
        // the typed filter cannot express without the cast.
        const unchanged = {
            _id: current._id,
            status: current.status,
            price: current.price ?? null,
            last_reply_at: current.last_reply_at ?? null,
        } as Filter<ListingDocument>;

        const result = await listings.updateOne(unchanged, {
            $set: { ...update?.set, last_reply_at: replyAt },
            ...(update &&
                update.unset.length > 0 && {
                    $unset: Object.fromEntries(
                        update.unset.map((key) => [key, ''])
                    ),
                }),
        });

        if (result.matchedCount === 1) {
            if (update && deps.onListingUpdated) {
                try {
                    await deps.onListingUpdated(listingId);
                } catch (error) {
                    // The listing itself is correct; search and caches
                    // catch up on their own, so this must not fail the reply.
                    deps.logger.warn(
                        { error, listing_id: listingId },
                        'listing_reply_refresh_failed'
                    );
                }
            }
            return { state: update ? 'applied' : 'no_change', update };
        }

        current = await findListingById(deps.db, listingId);
    }

    throw new Error(
        `Listing ${listingId} kept changing; could not apply reply after ${MAX_WRITE_ATTEMPTS} attempts`
    );
}

/**
 * Plans a judgement against simulated dry-run state and records the result
 * there, so later replies see the changes earlier ones would make.
 *
 * @param {Map<string, ListingDocument>} simulated - Dry-run listing state.
 * @param {ListingDocument} listing - The listing as stored.
 * @param {ReplyJudgement} judgement - The judgement to plan.
 * @param {number} replyAt - The reply's created_at, in seconds.
 * @param {boolean} allowPriceChange - Whether the reply quoted the listing.
 * @returns {ListingStatusUpdate | null} The planned update.
 */
function simulateJudgement(
    simulated: Map<string, ListingDocument>,
    listing: ListingDocument,
    judgement: ReplyJudgement,
    replyAt: number,
    allowPriceChange: boolean
): ListingStatusUpdate | null {
    const listingId = String(listing._id);
    const current = simulated.get(listingId) ?? listing;
    const update = planListingStatusUpdate(
        current,
        judgement,
        new Date(replyAt * 1000).toISOString(),
        { allowPriceChange }
    );

    const next: ListingDocument = {
        ...current,
        ...update?.set,
    } as ListingDocument;
    for (const key of update?.unset ?? []) {
        delete (next as unknown as Record<string, unknown>)[key];
    }
    next.last_reply_at = replyAt;
    simulated.set(listingId, next);

    return update;
}

/**
 * Handles a message that may quote-reply to a listing.
 *
 * @param {ListingReplyDeps} deps - Database, judge, logger, and options.
 * @param {ArchiveItemWithIngestion} message - Archived GroupMe message.
 * @param {string} archiveCollectionName - Archive shard holding the group.
 * @returns {Promise<ListingReplyOutcome>} What happened to the message.
 * @throws {LLMRateLimitError} When the judge is rate limited; callers retry.
 */
export async function processListingReply(
    deps: ListingReplyDeps,
    message: ArchiveItemWithIngestion,
    archiveCollectionName: string
): Promise<ListingReplyOutcome> {
    if (getQuotedMessageIds(message).length === 0) {
        return { kind: 'not_listing_reply' };
    }

    const now = (deps.now ?? (() => new Date()))();
    const resolution = await resolveReply(
        deps.db,
        message,
        archiveCollectionName,
        now
    );

    if (resolution.kind === 'none') return { kind: 'not_listing_reply' };
    if (resolution.kind === 'other_listing') {
        return { kind: 'other_reply', listingId: resolution.listingId };
    }
    if (resolution.kind === 'pending') {
        return deps.mayDefer
            ? { kind: 'deferred', quotedMessageId: resolution.quotedMessageId }
            : {
                  kind: 'unresolved',
                  quotedMessageId: resolution.quotedMessageId,
              };
    }

    const { listing, direct } = resolution;
    const listingId = String(listing._id);
    const replyText = message.text?.trim();
    if (!replyText) {
        // A photo-only reply under the seller's own listing says nothing
        // the judge can read, and must not become a listing either.
        return { kind: 'other_reply', listingId };
    }

    const signals = deps.db.collection<StatusSignal>(STATUS_SIGNALS_COLLECTION);
    const signalId = `${listingId}:${message._id}:${REPLY_STATUS_PROMPT_VERSION}`;
    const existing = await signals.findOne({ _id: signalId });

    if (existing && existing.state !== 'judged') {
        return {
            kind: 'judged',
            listingId,
            judgement: existing.judgement,
            update: existing.update ?? null,
            state: existing.state,
        };
    }

    let judgement = existing?.judgement;
    if (!judgement) {
        try {
            const result = await deps.judge.judgeSellerReply(
                {
                    listingTitle: listing.title,
                    listingText:
                        listing.original_text || listing.description || '',
                    listingPrice: listing.price ?? null,
                    replyText,
                    quotedText: direct
                        ? null
                        : await loadQuotedText(
                              deps.db,
                              message,
                              archiveCollectionName
                          ),
                },
                { group_id: message.group_id, message_id: message._id }
            );
            judgement = result.judgement;

            if (deps.apply) {
                await signals.updateOne(
                    { _id: signalId },
                    {
                        $setOnInsert: {
                            listing_id: listingId,
                            message_id: message._id,
                            group_id: message.group_id,
                            reply_text: replyText,
                            reply_created_at: message.created_at,
                            quotes_listing_directly: direct,
                            prompt_version: REPLY_STATUS_PROMPT_VERSION,
                            created_at: now.toISOString(),
                        },
                        $set: {
                            state: 'judged',
                            judgement,
                            raw_response: result.rawResponse,
                            model: result.model,
                        },
                    },
                    { upsert: true }
                );
            }
        } catch (error) {
            if (!(error instanceof LLMParseError)) throw error;
            deps.logger.warn(
                { error: error.message, listing_id: listingId },
                'seller_reply_unparseable'
            );
            return { kind: 'unjudged', listingId, error: error.message };
        }
    }

    let state: SignalState;
    let update: ListingStatusUpdate | null;
    if (deps.apply) {
        ({ state, update } = await applyJudgement(
            deps,
            listing,
            judgement,
            message.created_at,
            direct
        ));
        await signals.updateOne(
            { _id: signalId },
            { $set: { state, update, settled_at: now.toISOString() } }
        );
    } else {
        state = 'planned';
        update = simulateJudgement(
            deps.simulated ?? new Map(),
            listing,
            judgement,
            message.created_at,
            direct
        );
    }

    deps.logger.info(
        {
            listing_id: listingId,
            message_id: message._id,
            judgement,
            changes: update?.changes ?? [],
            state,
        },
        'seller_reply_judged'
    );

    return { kind: 'judged', listingId, judgement, update, state };
}

/**
 * Error thrown to make BullMQ retry a reply whose quoted message is still
 * being ingested.
 */
export class QuotedMessagePendingError extends Error {
    constructor(quotedMessageId: string) {
        super(`Quoted message ${quotedMessageId} is still being ingested`);
        this.name = 'QuotedMessagePendingError';
    }
}

/**
 * Ingestion step for listing replies. Returns the job result when the
 * message was a listing reply and is now finished with, or null when it is
 * an ordinary message the listing pipeline should continue with.
 *
 * On any error the archive claim is released before rethrowing, so the
 * BullMQ retry can claim the message again instead of skipping it.
 *
 * @param {ListingReplyDeps} deps - Processor dependencies.
 * @param {ArchiveItemWithIngestion} message - The claimed archived message.
 * @param {string} archiveCollectionName - Archive shard holding the group.
 * @returns {Promise<IngestionResult | null>} The result, or null to continue.
 * @throws {QuotedMessagePendingError} To retry a reply that must wait.
 */
export async function routeListingReply(
    deps: ListingReplyDeps,
    message: ArchiveItemWithIngestion,
    archiveCollectionName: string
): Promise<IngestionResult | null> {
    const archive = deps.db.collection<ArchiveItemWithIngestion>(
        archiveCollectionName
    );

    let outcome: ListingReplyOutcome;
    try {
        outcome = await processListingReply(
            deps,
            message,
            archiveCollectionName
        );
        if (outcome.kind === 'deferred') {
            throw new QuotedMessagePendingError(outcome.quotedMessageId);
        }
    } catch (error) {
        await archive.updateOne(
            { _id: message._id, ingested_stage: 'claimed' },
            { $set: { ingested: false }, $unset: { ingested_stage: '' } }
        );
        throw error;
    }

    if (outcome.kind === 'not_listing_reply') return null;

    const stage =
        outcome.kind === 'judged' || outcome.kind === 'unjudged'
            ? 'seller_reply'
            : outcome.kind === 'other_reply'
              ? 'listing_reply'
              : 'reply_unresolved';
    const listingId = 'listingId' in outcome ? outcome.listingId : undefined;

    await archive.updateOne(
        { _id: message._id },
        {
            $set: {
                ingested_stage: stage,
                ingested_at: new Date().toISOString(),
                ...(listingId && { reply_listing_id: listingId }),
            },
        }
    );

    return {
        success: true,
        reason: stage === 'seller_reply' ? 'seller_reply' : 'listing_reply',
        ...(listingId && { listing_id: listingId }),
    };
}
