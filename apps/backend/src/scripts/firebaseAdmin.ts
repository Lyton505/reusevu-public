/**
 * Firebase Admin CLI Script
 *
 * CLI tool for managing Firebase Auth users and custom claims.
 *
 * Usage:
 *   tsx src/scripts/firebaseAdmin.ts <command> [args] [options]
 *
 * Commands:
 *   set-claims <uid> [options]    Set custom claims for a user
 *   view-claims <uid>             View custom claims for a user
 *   list-unverified [options]     List users without schoolEmailVerified
 *   list-verified [options]       List users with schoolEmailVerified
 *   disable <uid>                 Disable a user account
 *   enable <uid>                  Enable a user account
 *   get-user <uid>                Get full user info from Firebase Auth
 *
 * Options:
 *   --admin=true|false           Set admin claim
 *   --verified=true|false        Set schoolEmailVerified claim
 *   --limit=N                    Limit number of results (default: 100)
 *
 * Examples:
 *   tsx src/scripts/firebaseAdmin.ts set-claims abc123 --admin=true
 *   tsx src/scripts/firebaseAdmin.ts view-claims abc123
 *   tsx src/scripts/firebaseAdmin.ts list-unverified --limit=50
 *   tsx src/scripts/firebaseAdmin.ts disable abc123
 *   tsx src/scripts/firebaseAdmin.ts get-user abc123
 */

import { initializeApp, cert, getApps } from 'firebase-admin/app';
import { getAuth, UserRecord } from 'firebase-admin/auth';
import { config } from '../config/env.js';

// Initialize Firebase Admin if not already initialized
if (getApps().length === 0) {
    // Use the same credentials as the main app
    initializeApp({
        credential: cert({
            projectId: config.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
            clientEmail: config.FIREBASE_CLIENT_EMAIL,
            privateKey: config.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
        }),
    });
}

const auth = getAuth();

// Helper to output JSON
function outputJSON(data: any) {
    console.log(JSON.stringify(data, null, 2));
}

// Helper to handle errors
function handleError(error: any) {
    outputJSON({
        success: false,
        error: error.message || 'Unknown error',
        code: error.code || 'UNKNOWN',
    });
    process.exit(1);
}

/**
 * Set custom claims for a user
 * Merges new claims with existing ones to preserve all claims
 */
async function setClaims(uid: string, options: Record<string, string>) {
    try {
        // Get existing claims first
        const user = await auth.getUser(uid);
        const claims: Record<string, any> = { ...(user.customClaims || {}) };

        // Parse boolean options
        if (options.admin !== undefined) {
            claims.admin = options.admin === 'true';
        }
        if (options.verified !== undefined) {
            claims.schoolEmailVerified = options.verified === 'true';
        }

        // Add any other custom claims passed as options
        for (const [key, value] of Object.entries(options)) {
            if (key !== 'admin' && key !== 'verified') {
                // Try to parse as JSON, otherwise use as string
                try {
                    claims[key] = JSON.parse(value);
                } catch {
                    claims[key] = value;
                }
            }
        }

        // Add timestamp
        claims.updatedAt = Date.now();

        await auth.setCustomUserClaims(uid, claims);

        // Fetch updated user to confirm
        const updatedUser = await auth.getUser(uid);

        outputJSON({
            success: true,
            uid,
            customClaims: updatedUser.customClaims,
            message:
                'Custom claims updated successfully. User must re-authenticate to see changes.',
        });
    } catch (error) {
        handleError(error);
    }
}

/**
 * View custom claims for a user
 */
async function viewClaims(uid: string) {
    try {
        const user = await auth.getUser(uid);

        outputJSON({
            success: true,
            uid,
            email: user.email,
            disabled: user.disabled,
            customClaims: user.customClaims || {},
        });
    } catch (error) {
        handleError(error);
    }
}

/**
 * List users by verification status
 */
async function listUsersByVerification(verified: boolean, limit: number = 100) {
    try {
        const users: UserRecord[] = [];
        let nextPageToken: string | undefined;

        // Firebase Auth listUsers returns batches of max 1000
        // We'll fetch and filter
        do {
            const listResult = await auth.listUsers(1000, nextPageToken);

            for (const user of listResult.users) {
                const isVerified =
                    user.customClaims?.schoolEmailVerified === true;

                if (verified === isVerified) {
                    users.push(user);
                }

                if (users.length >= limit) {
                    break;
                }
            }

            nextPageToken = listResult.pageToken;
        } while (nextPageToken && users.length < limit);

        // Trim to limit
        const trimmedUsers = users.slice(0, limit);

        outputJSON({
            success: true,
            verified,
            count: trimmedUsers.length,
            users: trimmedUsers.map((user) => ({
                uid: user.uid,
                email: user.email,
                displayName: user.displayName,
                disabled: user.disabled,
                customClaims: user.customClaims || {},
                metadata: {
                    creationTime: user.metadata.creationTime,
                    lastSignInTime: user.metadata.lastSignInTime,
                },
            })),
        });
    } catch (error) {
        handleError(error);
    }
}

/**
 * Disable user account
 */
async function disableUser(uid: string) {
    try {
        await auth.updateUser(uid, { disabled: true });
        const user = await auth.getUser(uid);

        outputJSON({
            success: true,
            uid,
            disabled: user.disabled,
            message: 'User account disabled successfully',
        });
    } catch (error) {
        handleError(error);
    }
}

/**
 * Enable user account
 */
async function enableUser(uid: string) {
    try {
        await auth.updateUser(uid, { disabled: false });
        const user = await auth.getUser(uid);

        outputJSON({
            success: true,
            uid,
            disabled: user.disabled,
            message: 'User account enabled successfully',
        });
    } catch (error) {
        handleError(error);
    }
}

/**
 * Get full user info
 */
async function getUser(uid: string) {
    try {
        const user = await auth.getUser(uid);

        outputJSON({
            success: true,
            user: {
                uid: user.uid,
                email: user.email,
                emailVerified: user.emailVerified,
                displayName: user.displayName,
                photoURL: user.photoURL,
                phoneNumber: user.phoneNumber,
                disabled: user.disabled,
                customClaims: user.customClaims || {},
                providerData: user.providerData.map((provider) => ({
                    providerId: provider.providerId,
                    uid: provider.uid,
                    email: provider.email,
                    displayName: provider.displayName,
                    photoURL: provider.photoURL,
                })),
                metadata: {
                    creationTime: user.metadata.creationTime,
                    lastSignInTime: user.metadata.lastSignInTime,
                    lastRefreshTime: user.metadata.lastRefreshTime,
                },
                tokensValidAfterTime: user.tokensValidAfterTime,
                tenantId: user.tenantId,
            },
        });
    } catch (error) {
        handleError(error);
    }
}

/**
 * Parse command line arguments
 */
function parseArgs() {
    const args = process.argv.slice(2);

    if (args.length < 1) {
        outputJSON({
            error: 'No command specified',
            usage: 'tsx src/scripts/firebaseAdmin.ts <command> [args] [options]',
            commands: [
                'set-claims <uid> [--admin=true] [--verified=true]',
                'view-claims <uid>',
                'list-unverified [--limit=N]',
                'list-verified [--limit=N]',
                'disable <uid>',
                'enable <uid>',
                'get-user <uid>',
            ],
        });
        process.exit(1);
    }

    const command = args[0];
    const uid = args[1];

    // Parse options (format: --key=value or --key value)
    const options: Record<string, string> = {};
    for (let i = 2; i < args.length; i++) {
        const arg = args[i];
        if (arg.startsWith('--')) {
            const eqIndex = arg.indexOf('=');
            if (eqIndex > -1) {
                const key = arg.substring(2, eqIndex);
                const value = arg.substring(eqIndex + 1);
                options[key] = value;
            } else {
                const key = arg.substring(2);
                const value = args[i + 1];
                if (value && !value.startsWith('--')) {
                    options[key] = value;
                    i++;
                } else {
                    options[key] = 'true';
                }
            }
        }
    }

    return { command, uid, options };
}

/**
 * Main function
 */
async function main() {
    const { command, uid, options } = parseArgs();

    switch (command) {
        case 'set-claims':
            if (!uid) {
                outputJSON({ error: 'UID required for set-claims command' });
                process.exit(1);
            }
            await setClaims(uid, options);
            break;

        case 'view-claims':
            if (!uid) {
                outputJSON({ error: 'UID required for view-claims command' });
                process.exit(1);
            }
            await viewClaims(uid);
            break;

        case 'list-unverified':
            await listUsersByVerification(
                false,
                parseInt(options.limit || '100')
            );
            break;

        case 'list-verified':
            await listUsersByVerification(
                true,
                parseInt(options.limit || '100')
            );
            break;

        case 'disable':
            if (!uid) {
                outputJSON({ error: 'UID required for disable command' });
                process.exit(1);
            }
            await disableUser(uid);
            break;

        case 'enable':
            if (!uid) {
                outputJSON({ error: 'UID required for enable command' });
                process.exit(1);
            }
            await enableUser(uid);
            break;

        case 'get-user':
            if (!uid) {
                outputJSON({ error: 'UID required for get-user command' });
                process.exit(1);
            }
            await getUser(uid);
            break;

        default:
            outputJSON({
                error: `Unknown command: ${command}`,
                usage: 'tsx src/scripts/firebaseAdmin.ts <command> [args] [options]',
                commands: [
                    'set-claims <uid> [--admin=true] [--verified=true]',
                    'view-claims <uid>',
                    'list-unverified [--limit=N]',
                    'list-verified [--limit=N]',
                    'disable <uid>',
                    'enable <uid>',
                    'get-user <uid>',
                ],
            });
            process.exit(1);
    }
}

main().catch(handleError);
