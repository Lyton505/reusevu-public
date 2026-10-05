#!/usr/bin/env tsx
/**
 * Normalize Verification Emails Script
 *
 * PIN verification used to store the email exactly as typed, so
 * "Jane.Doe@vanderbilt.edu" and "jane.doe@vanderbilt.edu" became two
 * separate verification records. That split a user's pending code across
 * records, and let one address be verified twice (once per spelling), which
 * defeats the one-address-one-account rule. New requests are lowercased
 * (types/verification.ts); this script brings existing data in line.
 *
 * For each address (compared case-insensitively):
 * - every verification record's identifier is lowercased;
 * - when the address is verified, leftover pending records are retired;
 * - when it is not, only the newest pending record stays pending;
 * - records that exceeded their attempts are left as they are, so the
 *   address stays blocked.
 * Retired records are marked, not deleted: `consumed: true, valid: false,
 * superseded: 'email_normalization'`.
 *
 * Users' `vanderbiltEmail` is lowercased too. Addresses verified more than
 * once, and addresses held by more than one user, are listed for review;
 * the script does not change which account owns them.
 *
 * Usage:
 *   tsx src/scripts/normalizeVerificationEmails.ts [--execute]
 *
 * Defaults to a dry run (prints what would change). Pass --execute to write.
 */

import {
    MongoClient,
    type AnyBulkWriteOperation,
    type ObjectId,
} from 'mongodb';
import process from 'process';

import { config } from '../config/env.js';

const isExecute = process.argv.slice(2).includes('--execute');

/** Marker on records retired by this script, so they can be found later. */
const SUPERSEDED_MARKER = 'email_normalization';

interface VerificationRow {
    _id: ObjectId;
    identifier: string;
    consumed: boolean;
    valid: boolean;
    exceedRetries?: boolean;
    createdAt: Date;
    firebaseUid?: string;
}

interface UserRow {
    _id: ObjectId;
    firebaseUid?: string;
    vanderbiltEmail?: string;
}

/**
 * Normalizes verification records and user emails to lowercase.
 *
 * @returns {Promise<void>} Resolves once done and the connection is closed.
 */
async function main(): Promise<void> {
    console.log('Normalize Verification Emails');
    console.log('=============================');
    console.log(`Mode: ${isExecute ? 'EXECUTE (will write)' : 'DRY RUN'}`);
    console.log('');

    const mongoClient = new MongoClient(config.MONGO_URL);
    await mongoClient.connect();

    try {
        const db = mongoClient.db(config.MONGODB_DB_NAME);
        const verifications = db.collection<VerificationRow>('verifications');
        const users = db.collection<UserRow>('users');

        // ==================== Verifications ====================
        const rows = await verifications
            .find(
                {},
                {
                    projection: {
                        identifier: 1,
                        consumed: 1,
                        valid: 1,
                        exceedRetries: 1,
                        createdAt: 1,
                        firebaseUid: 1,
                    },
                }
            )
            .toArray();

        const groups = new Map<string, VerificationRow[]>();
        for (const row of rows) {
            if (typeof row.identifier !== 'string') continue;
            const key = row.identifier.trim().toLowerCase();
            groups.set(key, [...(groups.get(key) ?? []), row]);
        }

        const operations: AnyBulkWriteOperation<VerificationRow>[] = [];
        let lowercased = 0;
        let retired = 0;
        const verifiedTwice: Array<{ address: string; uids: string[] }> = [];

        for (const [address, records] of groups) {
            const verified = records.filter((r) => r.consumed && r.valid);
            const pending = records
                .filter((r) => !r.consumed && r.exceedRetries !== true)
                .sort(
                    (a, b) =>
                        new Date(b.createdAt).getTime() -
                        new Date(a.createdAt).getTime()
                );
            const keepPending = verified.length > 0 ? [] : pending.slice(0, 1);
            const toRetire = new Set(
                pending
                    .filter((r) => !keepPending.includes(r))
                    .map((r) => String(r._id))
            );

            if (verified.length > 1) {
                verifiedTwice.push({
                    address,
                    uids: verified.map((r) => r.firebaseUid ?? 'unknown'),
                });
            }

            for (const record of records) {
                const set: Partial<VerificationRow> & {
                    superseded?: string;
                } = {};
                if (record.identifier !== address) {
                    set.identifier = address;
                    lowercased++;
                }
                if (toRetire.has(String(record._id))) {
                    set.consumed = true;
                    set.valid = false;
                    set.superseded = SUPERSEDED_MARKER;
                    retired++;
                }
                if (Object.keys(set).length > 0) {
                    operations.push({
                        updateOne: {
                            filter: { _id: record._id },
                            update: { $set: set },
                        },
                    });
                }
            }
        }

        console.log(`Verification records: ${rows.length}`);
        console.log(`  identifiers to lowercase: ${lowercased}`);
        console.log(`  duplicate pending records to retire: ${retired}`);

        // ==================== Users ====================
        const userRows = await users
            .find(
                { vanderbiltEmail: { $type: 'string' } },
                { projection: { firebaseUid: 1, vanderbiltEmail: 1 } }
            )
            .toArray();

        const userOperations: AnyBulkWriteOperation<UserRow>[] = [];
        const owners = new Map<string, string[]>();
        for (const user of userRows) {
            const email = user.vanderbiltEmail!.trim().toLowerCase();
            owners.set(email, [
                ...(owners.get(email) ?? []),
                user.firebaseUid ?? String(user._id),
            ]);
            if (email !== user.vanderbiltEmail) {
                userOperations.push({
                    updateOne: {
                        filter: { _id: user._id },
                        update: { $set: { vanderbiltEmail: email } },
                    },
                });
            }
        }
        const sharedAddresses = [...owners].filter(
            ([, uids]) => uids.length > 1
        );

        console.log(`Users with a Vanderbilt email: ${userRows.length}`);
        console.log(`  emails to lowercase: ${userOperations.length}`);
        console.log('');

        console.log(
            `Addresses verified more than once (review): ${verifiedTwice.length}`
        );
        for (const { address, uids } of verifiedTwice) {
            console.log(`  ${address}  firebaseUids: ${uids.join(', ')}`);
        }
        console.log(
            `Addresses held by more than one user (review): ${sharedAddresses.length}`
        );
        for (const [address, uids] of sharedAddresses) {
            console.log(`  ${address}  firebaseUids: ${uids.join(', ')}`);
        }
        console.log('');

        if (!isExecute) {
            console.log(
                'Dry run: no changes written. Pass --execute to apply.'
            );
            return;
        }

        if (operations.length > 0) {
            const result = await verifications.bulkWrite(operations, {
                ordered: false,
            });
            console.log(
                `Updated ${result.modifiedCount} verification record(s).`
            );
        }
        if (userOperations.length > 0) {
            const result = await users.bulkWrite(userOperations, {
                ordered: false,
            });
            console.log(`Updated ${result.modifiedCount} user(s).`);
        }
    } finally {
        await mongoClient.close();
        console.log('MongoDB connection closed');
    }
}

main().catch((error) => {
    console.error('Fatal error:', error);
    process.exit(1);
});
