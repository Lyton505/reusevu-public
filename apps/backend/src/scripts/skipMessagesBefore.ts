#!/usr/bin/env tsx
/**
 * Skip Archived Messages Before A Cutoff Script
 *
 * Marks archived GroupMe messages older than a cutoff as already handled, so
 * the ingestion sync loop never picks them up. Both the sync loop and
 * enqueueIngestion.ts select on `ingested` being false or missing, so setting
 * `ingested: true` with a terminal stage takes a message permanently out of
 * the queue without deleting anything.
 *
 * This exists because onboarding a large, long-lived group archives its whole
 * history, and classifying years of backlog through the LLM is neither useful
 * nor cheap. Only recent messages are worth ingesting.
 *
 * The messages themselves are left intact; only the ingestion bookkeeping
 * changes, so a future backfill can reverse this by resetting the stage.
 *
 * Usage:
 *   tsx src/scripts/skipMessagesBefore.ts --group-id=<id> --before=<date> [--execute]
 *
 * Defaults to a dry run (prints what would change). Pass --execute to write.
 *
 * Examples:
 *   # Preview skipping everything before Aug 15 2026 for group 60823944
 *   tsx src/scripts/skipMessagesBefore.ts --group-id=60823944 --before=2026-08-15T00:00:00-05:00
 *
 *   # Actually apply it
 *   tsx src/scripts/skipMessagesBefore.ts --group-id=60823944 --before=2026-08-15T00:00:00-05:00 --execute
 */

import { MongoClient } from 'mongodb';
import process from 'process';

import { config } from '../config/env.js';
import { getMessagesCollectionName } from '../utils/groupmeSchema.js';

// ==================== Configuration ====================

const args = process.argv.slice(2);

const getFlag = (name: string): boolean => args.includes(`--${name}`);

const getStringArg = (name: string): string | undefined => {
    const arg = args.find((a) => a.startsWith(`--${name}=`));
    return arg ? arg.split('=').slice(1).join('=') : undefined;
};

const groupId = getStringArg('group-id');
const before = getStringArg('before');
const isExecute = getFlag('execute');

/**
 * The stage recorded on messages retired by this script. Distinct from the
 * worker's own terminal stages so these are easy to find and reverse later.
 */
const SKIP_STAGE = 'pre_cutoff_skipped';

/**
 * Converts a cutoff argument into a Unix timestamp in seconds.
 *
 * Archived messages store `created_at` as Unix seconds, matching what the
 * GroupMe API returns, so a millisecond value here would silently match
 * nothing.
 *
 * @param {string} value - An ISO 8601 date string, or a Unix seconds value.
 * @returns {number} The cutoff as Unix seconds.
 * @throws {Error} If the value cannot be parsed as a date.
 */
function parseCutoffSeconds(value: string): number {
    if (/^\d+$/.test(value)) {
        return parseInt(value, 10);
    }

    const parsed = Date.parse(value);
    if (isNaN(parsed)) {
        throw new Error(
            `Could not parse --before='${value}'. Use an ISO date (2026-08-15T00:00:00-05:00) or Unix seconds.`
        );
    }

    return Math.floor(parsed / 1000);
}

// ==================== Main ====================

/**
 * Marks every un-ingested message older than the cutoff as skipped.
 *
 * @returns {Promise<void>} Resolves once the update completes and the
 *   connection is closed.
 */
async function main(): Promise<void> {
    if (!groupId || !before) {
        console.error('Error: --group-id and --before are both required');
        console.error(
            'Usage: tsx src/scripts/skipMessagesBefore.ts --group-id=<id> --before=<date> [--execute]'
        );
        process.exit(1);
    }

    const cutoffSeconds = parseCutoffSeconds(before);

    // Derive the shard rather than accepting it, so the collection can never
    // disagree with the group.
    const collectionName = getMessagesCollectionName(groupId);

    console.log('Skip Archived Messages Before Cutoff');
    console.log('=====================================');
    console.log(`Group ID: ${groupId}`);
    console.log(`Collection: ${collectionName}`);
    console.log(
        `Cutoff: ${new Date(cutoffSeconds * 1000).toISOString()} (${cutoffSeconds})`
    );
    console.log(`Mode: ${isExecute ? 'EXECUTE (will write)' : 'DRY RUN'}`);
    console.log('');

    console.log('Connecting to MongoDB...');
    const mongoClient = new MongoClient(config.MONGO_URL);
    await mongoClient.connect();

    try {
        const db = mongoClient.db(config.MONGODB_DB_NAME);
        const archiveCollection = db.collection(collectionName);

        // Only touch messages the sync loop would still pick up. Already
        // ingested messages keep whatever stage the worker gave them.
        const filter = {
            group_id: groupId,
            created_at: { $lt: cutoffSeconds },
            $or: [{ ingested: { $exists: false } }, { ingested: false }],
        };

        const matched = await archiveCollection.countDocuments(filter);
        const remaining = await archiveCollection.countDocuments({
            group_id: groupId,
            created_at: { $gte: cutoffSeconds },
            $or: [{ ingested: { $exists: false } }, { ingested: false }],
        });

        console.log(`Messages before cutoff still queued: ${matched}`);
        console.log(`Messages on/after cutoff left to ingest: ${remaining}`);
        console.log('');

        if (!isExecute) {
            console.log('Dry run: no changes written. Pass --execute to apply.');
            return;
        }

        if (matched === 0) {
            console.log('Nothing to skip.');
            return;
        }

        const result = await archiveCollection.updateMany(filter, {
            $set: {
                ingested: true,
                ingested_stage: SKIP_STAGE,
                ingested_at: new Date().toISOString(),
                ingested_by: 'skipMessagesBefore',
            },
        });

        console.log(`Modified ${result.modifiedCount} message(s).`);
    } finally {
        await mongoClient.close();
        console.log('MongoDB connection closed');
    }
}

main().catch((error) => {
    console.error('Fatal error:', error);
    process.exit(1);
});
