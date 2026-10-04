#!/usr/bin/env tsx
/**
 * Apply Seller Replies Script
 *
 * Runs archived quote-replies under listings through the same processor the
 * ingestion worker uses, for replies archived before that processor existed.
 * Seller replies are judged and may mark their listing sold or cut its
 * price. Listings the old pipeline created from a seller's own follow-up
 * replies are hidden, since they restate an item that is already listed;
 * listings other people posted as replies in a thread stay up.
 *
 * Replies are processed oldest first, one at a time, so a later "still
 * available" lands after an earlier "sold". In a dry run each planned change
 * is carried forward in memory, so later replies are planned against it.
 *
 * Usage:
 *   tsx src/scripts/applySellerReplies.ts [--days=120] [--labels=<path>] [--execute]
 *
 * Defaults to a dry run. Pass --execute to write. With --labels, also scores
 * the judge against hand labels and exits non-zero if any labelled reply
 * was not judged for an unexpected reason. The labels file maps message IDs
 * to accepted answers:
 *   { "<message_id>": { "status": ["sold"], "new_price": [null] } }
 */

import { readFileSync } from 'node:fs';
import { MongoClient, type Db } from 'mongodb';
import pino from 'pino';
import process from 'process';

import { config } from '../config/env.js';
import { LLMService } from '../services/llm.js';
import type { ReplyJudgement, ReplyStatus } from '../services/replyStatus.js';
import type {
    ArchiveItemWithIngestion,
    ListingDocument,
} from '../types/ingestion.js';
import { COLLECTIONS } from '../utils/groupmeSchema.js';
import { generateListingId } from '../utils/listingId.js';
import { closeRedisConnection } from '../workers/queues/groupme.js';
import { SearchQueueManager } from '../workers/queues/searchIndex.js';
import {
    processListingReply,
    type ListingReplyOutcome,
} from '../workers/sellerReplyProcessor.js';

// ==================== Configuration ====================

const args = process.argv.slice(2);

const getStringArg = (name: string): string | undefined => {
    const arg = args.find((a) => a.startsWith(`--${name}=`));
    return arg ? arg.split('=').slice(1).join('=') : undefined;
};

const isExecute = args.includes('--execute');
const days = Number(getStringArg('days') ?? '120');
const labelsPath = getStringArg('labels');

const ARCHIVES = [
    COLLECTIONS.ARCHIVED_MESSAGES_1,
    COLLECTIONS.ARCHIVED_MESSAGES_2,
] as const;

/**
 * Hide reason recorded on listings that were created from a reply.
 */
const REPLY_LISTING_HIDE_REASON = 'listing_reply';

interface Label {
    status: ReplyStatus[];
    new_price: Array<number | null>;
}

interface ProcessedReply {
    message: ArchiveItemWithIngestion;
    archive: string;
    outcome: ListingReplyOutcome;
    listingTitle?: string;
    listingPrice?: number | null;
}

// ==================== Helpers ====================

/**
 * Loads every archived quote-reply in the window, oldest first.
 *
 * @param {Db} db - Database handle.
 * @param {number} sinceSeconds - Window start, in Unix seconds.
 * @returns {Promise<Array<{ message: ArchiveItemWithIngestion; archive: string }>>}
 *   Replies with the archive shard each came from.
 */
async function loadReplies(
    db: Db,
    sinceSeconds: number
): Promise<Array<{ message: ArchiveItemWithIngestion; archive: string }>> {
    const replies: Array<{
        message: ArchiveItemWithIngestion;
        archive: string;
    }> = [];

    for (const archive of ARCHIVES) {
        const docs = await db
            .collection<ArchiveItemWithIngestion>(archive)
            .find({
                created_at: { $gte: sinceSeconds },
                system: { $ne: true },
                $or: [
                    { reply_id: { $exists: true, $ne: null } },
                    { 'raw.attachments.type': 'reply' },
                ],
            } as Record<string, unknown>)
            .toArray();
        for (const message of docs) replies.push({ message, archive });
    }

    return replies.sort((a, b) => a.message.created_at - b.message.created_at);
}

/**
 * Formats a judgement for the report.
 *
 * @param {ReplyJudgement} judgement - The judgement.
 * @returns {string} A compact description.
 */
function describeJudgement(judgement: ReplyJudgement): string {
    const price =
        judgement.new_price === null ? '' : ` new_price=${judgement.new_price}`;
    return `${judgement.status}/${judgement.confidence}${price}`;
}

/**
 * Scores judged replies against hand labels.
 *
 * @param {Record<string, Label>} labels - Accepted answers by message ID.
 * @param {Map<string, ProcessedReply>} processed - Results by message ID.
 * @returns {boolean} True when every labelled reply was accounted for.
 */
function scoreAgainstLabels(
    labels: Record<string, Label>,
    processed: Map<string, ProcessedReply>
): boolean {
    let judged = 0;
    let statusCorrect = 0;
    let priceCorrect = 0;
    let falseSold = 0;
    let falsePrice = 0;
    const skippedByDesign: string[] = [];
    const unaccounted: string[] = [];
    const mismatches: string[] = [];

    for (const [messageId, label] of Object.entries(labels)) {
        const entry = processed.get(messageId);
        if (!entry) {
            unaccounted.push(`${messageId}: not found in the window`);
            continue;
        }
        if (entry.outcome.kind === 'other_reply') {
            skippedByDesign.push(
                `${messageId}: quoted listing is not the seller's sale (buy request or other author)`
            );
            continue;
        }
        if (entry.outcome.kind !== 'judged') {
            unaccounted.push(`${messageId}: ${entry.outcome.kind}`);
            continue;
        }

        judged++;
        const { judgement } = entry.outcome;
        const statusOk = label.status.includes(judgement.status);
        const priceOk = label.new_price.includes(judgement.new_price);
        if (statusOk) statusCorrect++;
        if (priceOk) priceCorrect++;
        if (
            judgement.status === 'sold' &&
            judgement.confidence === 'high' &&
            !label.status.includes('sold')
        ) {
            falseSold++;
        }
        if (judgement.new_price !== null && !priceOk) falsePrice++;

        if (!statusOk || !priceOk) {
            mismatches.push(
                `  ${messageId} "${entry.listingTitle}" <- ${JSON.stringify(entry.message.text)}\n` +
                    `      expected ${label.status.join('|')} price ${label.new_price.join('|')}, got ${describeJudgement(judgement)}`
            );
        }
    }

    const total = Object.keys(labels).length;
    const pct = (n: number): string =>
        judged === 0 ? 'n/a' : `${((100 * n) / judged).toFixed(1)}%`;

    console.log('Evaluation');
    console.log('----------');
    console.log(`Labelled replies: ${total}`);
    console.log(`Judged: ${judged}`);
    console.log(`Skipped by design: ${skippedByDesign.length}`);
    console.log(`Unaccounted: ${unaccounted.length}`);
    console.log(
        `Status accuracy: ${statusCorrect}/${judged} (${pct(statusCorrect)})`
    );
    console.log(
        `Price accuracy: ${priceCorrect}/${judged} (${pct(priceCorrect)})`
    );
    console.log(`False "sold" (high confidence): ${falseSold}`);
    console.log(`False price changes: ${falsePrice}`);

    for (const line of skippedByDesign) console.log(`  skipped ${line}`);
    for (const line of unaccounted) console.log(`  UNACCOUNTED ${line}`);
    if (mismatches.length > 0) {
        console.log('Mismatches:');
        for (const line of mismatches) console.log(line);
    }
    console.log('');

    return unaccounted.length === 0;
}

// ==================== Main ====================

/**
 * Processes archived listing replies and, with --execute, applies them.
 *
 * @returns {Promise<void>} Resolves once the run completes and connections
 *   are closed.
 */
async function main(): Promise<void> {
    if (!Number.isFinite(days) || days <= 0) {
        console.error(`Invalid --days=${getStringArg('days')}`);
        process.exit(1);
    }

    console.log('Apply Seller Replies');
    console.log('====================');
    console.log(`Window: last ${days} days`);
    console.log(`Mode: ${isExecute ? 'EXECUTE (will write)' : 'DRY RUN'}`);
    console.log('');

    const logger = pino({ level: 'warn' });
    const llmService = new LLMService(logger);
    if (!llmService.isEnabled()) {
        console.error('OPENROUTER_API_KEY is not configured');
        process.exit(1);
    }

    const mongoClient = new MongoClient(config.MONGO_URL);
    await mongoClient.connect();
    let searchQueues: SearchQueueManager | null = null;
    let labelsAccountedFor = true;

    try {
        const db = mongoClient.db(config.MONGODB_DB_NAME);
        const listings = db.collection<ListingDocument>('listings');
        if (isExecute) searchQueues = new SearchQueueManager(config.REDIS_URL);

        const sinceSeconds = Math.floor(Date.now() / 1000) - days * 86400;
        const replies = await loadReplies(db, sinceSeconds);
        console.log(`Quote-replies in window: ${replies.length}`);
        console.log('');

        const simulated = new Map<string, ListingDocument>();
        const processed = new Map<string, ProcessedReply>();
        const counts: Record<string, number> = {};

        for (const { message, archive } of replies) {
            const outcome = await processListingReply(
                {
                    db,
                    judge: llmService,
                    logger,
                    apply: isExecute,
                    mayDefer: false,
                    simulated,
                    onListingUpdated: async (listingId) => {
                        await searchQueues?.upsert.add(listingId);
                    },
                },
                message,
                archive
            );
            counts[outcome.kind] = (counts[outcome.kind] ?? 0) + 1;

            const entry: ProcessedReply = { message, archive, outcome };
            if (outcome.kind === 'judged') {
                const listing = await listings.findOne({
                    _id: outcome.listingId,
                });
                entry.listingTitle = listing?.title;
                entry.listingPrice = listing?.price ?? null;
                console.log(
                    `[${describeJudgement(outcome.judgement)}] ${message._id} "${entry.listingTitle}" ($${entry.listingPrice ?? 'best offer'})`
                );
                console.log(
                    `    reply: ${JSON.stringify(message.text)}  changes: ${outcome.update?.changes.join(', ') || 'none'}${outcome.state === 'stale' ? ' (older than a reply already applied)' : ''}`
                );
            }
            processed.set(message._id, entry);

            if (
                isExecute &&
                (outcome.kind === 'judged' ||
                    outcome.kind === 'unjudged' ||
                    outcome.kind === 'other_reply')
            ) {
                await db
                    .collection<ArchiveItemWithIngestion>(archive)
                    .updateOne(
                        { _id: message._id },
                        { $set: { reply_listing_id: outcome.listingId } }
                    );
            }
        }

        console.log('');
        console.log('Outcomes:', JSON.stringify(counts));
        console.log('');

        // Listings the old pipeline created from replies under a listing.
        // Only the seller's own follow-ups are hidden: they restate an item
        // that is already listed. A listing someone else posted inside
        // another seller's thread is their own item, so it stays up.
        const replyListings: ListingDocument[] = [];
        const keptReplyListings: ListingDocument[] = [];
        for (const { message, outcome } of processed.values()) {
            const isSellerFollowUp =
                outcome.kind === 'judged' || outcome.kind === 'unjudged';
            if (!isSellerFollowUp && outcome.kind !== 'other_reply') {
                continue;
            }
            const listing = await listings.findOne({
                _id: generateListingId(message.group_id, message._id),
                hide: { $ne: true },
            });
            if (!listing) continue;
            if (isSellerFollowUp) {
                replyListings.push(listing);
            } else {
                keptReplyListings.push(listing);
            }
        }

        console.log(
            `Visible listings created from seller follow-ups (to hide): ${replyListings.length}`
        );
        for (const listing of replyListings) {
            console.log(`  ${listing._id} "${listing.title}"`);
        }
        console.log(
            `Visible listings created from other people's replies (kept): ${keptReplyListings.length}`
        );
        for (const listing of keptReplyListings) {
            console.log(`  ${listing._id} "${listing.title}"`);
        }
        console.log('');

        if (isExecute) {
            for (const listing of replyListings) {
                await listings.updateOne(
                    { _id: listing._id },
                    {
                        $set: {
                            hide: true,
                            hideReason: REPLY_LISTING_HIDE_REASON,
                            status: 'inactive',
                        },
                    }
                );
                await searchQueues?.delete.add(listing.source_id);
            }
            console.log(
                `Hid ${replyListings.length} listing(s) created from replies.`
            );
        } else {
            console.log(
                'Dry run: no changes written. Pass --execute to apply.'
            );
        }
        console.log('');

        if (labelsPath) {
            const labels = JSON.parse(
                readFileSync(labelsPath, 'utf8')
            ) as Record<string, Label>;
            labelsAccountedFor = scoreAgainstLabels(labels, processed);
        }
    } finally {
        if (searchQueues) {
            await searchQueues.closeAll();
            await closeRedisConnection();
        }
        await mongoClient.close();
    }

    if (!labelsAccountedFor) {
        console.error('Some labelled replies were not judged; see above.');
        process.exit(1);
    }
}

main().catch((error) => {
    console.error('Fatal error:', error);
    process.exit(1);
});
