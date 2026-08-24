#!/usr/bin/env tsx
/**
 * Reset Stuck Ingestion Items Script
 *
 * When a claimed archive message throws an error that isn't LLMRateLimitError
 * or LLMParseError (e.g. an upstream OpenRouter model outage), the worker
 * marks it `ingested: true, ingested_stage: 'claimed'` and never advances or
 * resets it. Those messages are permanently invisible to the sync loop and to
 * enqueueIngestion.ts, both of which only look for `ingested: false` (or
 * missing). This script finds messages stuck in that state and resets them
 * back to unprocessed so they get picked up and reclassified.
 *
 * Usage:
 *   tsx src/scripts/resetStuckIngestion.ts [--collection=archived_messages2] [--group-id=98899089] [--since=2026-08-21T00:00:00Z] [--before=2026-08-24T00:00:00Z] [--limit=1000] [--execute]
 *
 * Defaults to a dry run (prints what would be reset). Pass --execute to
 * actually write the reset.
 *
 * Examples:
 *   # Preview everything stuck in group 98899089's archive
 *   tsx src/scripts/resetStuckIngestion.ts --group-id=98899089
 *
 *   # Preview only messages claimed during the outage window
 *   tsx src/scripts/resetStuckIngestion.ts --group-id=98899089 --since=2026-08-21T00:00:00Z --before=2026-08-24T03:20:00Z
 *
 *   # Actually reset them
 *   tsx src/scripts/resetStuckIngestion.ts --group-id=98899089 --since=2026-08-21T00:00:00Z --before=2026-08-24T03:20:00Z --execute
 */

import { MongoClient } from 'mongodb';
import process from 'process';

import { config } from '../config/env.js';
import type { ArchivedMessagesCollection } from '../types/groupme.js';

// ==================== Configuration ====================

const args = process.argv.slice(2);

const getFlag = (name: string): boolean => args.includes(`--${name}`);

const getStringArg = (name: string): string | undefined => {
    const arg = args.find((a) => a.startsWith(`--${name}=`));
    return arg ? arg.split('=').slice(1).join('=') : undefined;
};

const getArg = (name: string, defaultValue: number): number => {
    const arg = args.find((a) => a.startsWith(`--${name}=`));
    if (arg) {
        const value = parseInt(arg.split('=')[1], 10);
        return isNaN(value) ? defaultValue : value;
    }
    return defaultValue;
};

const collectionName = (getStringArg('collection') ||
    'archived_messages2') as ArchivedMessagesCollection;
const groupId = getStringArg('group-id');
const since = getStringArg('since');
const before = getStringArg('before');
const limit = getArg('limit', 1000);
const isExecute = getFlag('execute');

// ==================== Main ====================

async function main() {
    console.log('Reset Stuck Ingestion Items');
    console.log('============================');
    console.log(`Collection: ${collectionName}`);
    console.log(`Group ID: ${groupId ?? '(all)'}`);
    console.log(`Since: ${since ?? '(no lower bound)'}`);
    console.log(`Before: ${before ?? '(no upper bound)'}`);
    console.log(`Limit: ${limit}`);
    console.log(`Mode: ${isExecute ? 'EXECUTE (will write)' : 'DRY RUN'}`);
    console.log('');

    console.log('Connecting to MongoDB...');
    const mongoClient = new MongoClient(config.MONGO_URL);
    await mongoClient.connect();
    const db = mongoClient.db(config.MONGODB_DB_NAME);
    console.log('MongoDB connected');
    console.log('');

    const archiveCollection = db.collection(collectionName);

    const filter: Record<string, unknown> = {
        ingested: true,
        ingested_stage: 'claimed',
    };

    if (groupId) {
        filter.group_id = groupId;
    }

    if (since || before) {
        const ingestedAtFilter: Record<string, string> = {};
        if (since) ingestedAtFilter.$gte = since;
        if (before) ingestedAtFilter.$lte = before;
        filter.ingested_at = ingestedAtFilter;
    }

    const stuckMessages = await archiveCollection
        .find(filter)
        .sort({ ingested_at: 1, _id: 1 })
        .limit(limit)
        .project({ _id: 1, group_id: 1, text: 1, ingested_at: 1 })
        .toArray();

    console.log(`Found ${stuckMessages.length} stuck message(s)`);
    console.log('');

    if (stuckMessages.length === 0) {
        console.log('Nothing to do.');
        await mongoClient.close();
        return;
    }

    console.log('Sample:');
    for (const msg of stuckMessages.slice(0, 10)) {
        const textPreview = msg.text
            ? String(msg.text).substring(0, 60) +
              (String(msg.text).length > 60 ? '...' : '')
            : '(no text)';
        console.log(`  - ${msg._id} [${msg.ingested_at}] ${textPreview}`);
    }
    if (stuckMessages.length > 10) {
        console.log(`  ... and ${stuckMessages.length - 10} more`);
    }
    console.log('');

    if (!isExecute) {
        console.log(
            'Dry run only - no changes made. Re-run with --execute to reset these messages.'
        );
        await mongoClient.close();
        return;
    }

    const ids = stuckMessages.map((msg) => msg._id);
    const result = await archiveCollection.updateMany(
        { _id: { $in: ids } },
        {
            $set: { ingested: false },
            $unset: { ingested_stage: '', ingested_at: '', ingested_by: '' },
        }
    );

    console.log(`Reset ${result.modifiedCount} message(s) to unprocessed.`);
    console.log(
        'They will be picked up by the ingestion worker sync loop on its next cycle.'
    );

    await mongoClient.close();
    console.log('');
    console.log('Done!');
}

main().catch((error) => {
    console.error('Fatal error:', error);
    process.exit(1);
});
