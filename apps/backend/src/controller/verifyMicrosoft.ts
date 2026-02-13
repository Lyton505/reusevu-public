import { FastifyRequest, FastifyReply } from 'fastify';
import { z } from 'zod';
import {
    exchangeCodeForTokens,
    verifyIdToken,
    hashToken,
    MicrosoftIdTokenClaims,
} from '../utils/microsoft-auth.js';
import { VerificationRecord } from '../types/verification.js';
import { config } from '../config/env.js';
import { logger } from '../utils/logger.js';
import {
    notifyVerificationSuccess,
    notifyVerificationFailed,
    notifyGeneralEvent,
} from '../utils/discordWebhook.js';
import { sendWelcomeEmail } from '../services/zeptomail.js';

const COLLECTION_NAME = 'verifications';

/**
 * Request body schema for Microsoft verification
 */
const microsoftVerifyBodySchema = z.object({
    code: z.string().min(1, 'Authorization code is required'),
    redirectUri: z.string().url('Valid redirect URI is required'),
});

type MicrosoftVerifyBody = z.infer<typeof microsoftVerifyBodySchema>;

/**
 * Microsoft Verification Handler
 * Exchanges authorization code for ID token, validates it, and verifies Vanderbilt email
 *
 * @param req - Fastify request object
 * @param reply - Fastify reply object
 */
export async function verifyMicrosoftHandler(
    req: FastifyRequest,
    reply: FastifyReply
): Promise<void> {
    const { mongo } = req.server;
    const db = mongo.db;
    const collection = db.collection<VerificationRecord>(COLLECTION_NAME);

    try {
        // Check if user is already verified
        if (req.user?.customClaims?.schoolEmailVerified === true) {
            logger.debug(
                { firebaseUid: req.user.uid },
                'Microsoft verification blocked - already verified'
            );
            return reply.status(400).send({
                error: 'Verification failed. Please try another method or contact support.',
            });
        }

        // Validate request body
        const validationResult = microsoftVerifyBodySchema.safeParse(req.body);

        if (!validationResult.success) {
            return reply.status(400).send({
                error: 'Verification failed. Please try another method or contact support.',
                details: validationResult.error.format(),
            });
        }

        const body: MicrosoftVerifyBody = validationResult.data;

        logger.info(
            { firebaseUid: req.user?.uid },
            'Processing Microsoft verification'
        );

        // Exchange authorization code for tokens
        let tokens;
        try {
            tokens = await exchangeCodeForTokens(body.code, body.redirectUri);
        } catch (error) {
            logger.error(
                { err: error, firebaseUid: req.user?.uid },
                'Failed to exchange authorization code'
            );
            return reply.status(400).send({
                error: 'Verification failed. Please try another method or contact support.',
            });
        }

        // Verify ID token signature and claims
        let claims: MicrosoftIdTokenClaims;
        try {
            claims = await verifyIdToken(
                tokens.id_token,
                config.MICROSOFT_CLIENT_ID
            );
        } catch (error) {
            logger.error(
                { err: error, firebaseUid: req.user?.uid },
                'Failed to verify ID token'
            );
            return reply.status(400).send({
                error: 'Verification failed. Please try another method or contact support.',
            });
        }

        // Extract and validate email
        const email = claims.email?.toLowerCase();
        if (!email) {
            logger.warn(
                { firebaseUid: req.user?.uid, claims },
                'No email in Microsoft token claims'
            );
            return reply.status(400).send({
                error: 'Verification failed. Please try another method or contact support.',
            });
        }

        // Check if email is @vanderbilt.edu
        if (!email.endsWith('@vanderbilt.edu')) {
            logger.warn(
                { email, firebaseUid: req.user?.uid },
                'Non-Vanderbilt email attempted Microsoft verification'
            );

            // Create failed verification record
            const failedRecord: VerificationRecord = {
                identifier: email,
                kind: 'microsoft',
                email,
                email_verified_by_ms: true, // Microsoft provided email in signed token
                subject: claims.sub,
                issuer: claims.iss,
                tenant_id: claims.tid,
                aud: claims.aud,
                issued_at: new Date(claims.iat * 1000),
                expires_at: new Date(claims.exp * 1000),
                token_hash: hashToken(tokens.id_token),
                method: 'microsoft',
                status: 'failed',
                consumed: false,
                valid: false,
                createdAt: new Date(),
                expiresAt: new Date(claims.exp * 1000),
                firebaseUid: req.user?.uid,
                // Required fields for schema compatibility
                salt: '',
                pinHash: '',
                attemptsLeft: 0,
            };

            await collection.insertOne(failedRecord);

            notifyVerificationFailed(email, 0);

            return reply.status(400).send({
                error: 'Verification failed. Please try another method or contact support.',
            });
        }

        // Microsoft doesn't return email_verified claim, but if they provide the email
        // in the ID token, we trust it since the token signature was verified
        logger.info(
            { email, firebaseUid: req.user?.uid },
            'Microsoft email verified via signed ID token'
        );

        // Create successful verification record
        const verificationRecord: VerificationRecord = {
            identifier: email,
            kind: 'microsoft',
            email,
            email_verified_by_ms: true, // Microsoft provided email in signed token
            subject: claims.sub,
            issuer: claims.iss,
            tenant_id: claims.tid,
            aud: claims.aud,
            issued_at: new Date(claims.iat * 1000),
            expires_at: new Date(claims.exp * 1000),
            token_hash: hashToken(tokens.id_token),
            method: 'microsoft',
            status: 'verified',
            consumed: true,
            valid: true,
            createdAt: new Date(),
            expiresAt: new Date(claims.exp * 1000),
            firebaseUid: req.user?.uid,
            // Required fields for schema compatibility
            salt: '',
            pinHash: '',
            attemptsLeft: 0,
        };

        await collection.insertOne(verificationRecord);

        logger.info(
            { email, firebaseUid: req.user?.uid },
            'Microsoft verification record created'
        );

        notifyGeneralEvent(email, req.user?.uid || 'unknown uid');

        // Create or update user in users collection
        await collection.db.collection('users').updateOne(
            { firebaseUid: req.user?.uid },
            {
                $setOnInsert: {
                    createdAt: new Date(),
                    firebaseUid: req.user?.uid,
                    gmail: req.user?.email,
                    name: claims.name || req.user?.customClaims?.name || '',
                    picture: req.user?.customClaims?.picture || '',
                },
                $set: {
                    vanderbiltEmail: email,
                },
            },
            { upsert: true }
        );

        // Set Firebase custom claim
        if (req.user?.uid) {
            try {
                const userRecord = await reply.server.firebaseAdmin
                    .auth()
                    .getUser(req.user.uid);

                const existingClaims = userRecord.customClaims || {};

                await reply.server.firebaseAdmin
                    .auth()
                    .setCustomUserClaims(req.user.uid, {
                        ...existingClaims,
                        schoolEmailVerified: true,
                    });

                logger.info(
                    { firebaseUid: req.user.uid, vanderbiltEmail: email },
                    'Set schoolEmailVerified custom claim via Microsoft'
                );
            } catch (error) {
                logger.error(
                    { err: error, firebaseUid: req.user?.uid },
                    'Failed to set custom claim'
                );
                // Continue despite error - user is verified in DB
            }
        }

        // Send welcome email to user's Gmail
        if (req.user?.email) {
            try {
                await sendWelcomeEmail(req.user.email, req.user.uid);
                logger.info(
                    { gmail: req.user.email, vanderbiltEmail: email },
                    'Sent welcome email after Microsoft verification'
                );
            } catch (error) {
                logger.error(
                    { err: error, gmail: req.user?.email },
                    'Failed to send welcome email, continuing with verification'
                );
                // Don't fail the verification if email send fails
            }
        }

        // Notify Discord
        notifyVerificationSuccess(
            email,
            req.user?.uid || 'unknown',
            claims.name ||
                (typeof req.user?.customClaims?.name === 'string'
                    ? req.user.customClaims.name
                    : '') ||
                'Unknown User'
        );

        return reply.status(200).send({ ok: true });
    } catch (error) {
        logger.error(
            { err: error, firebaseUid: req.user?.uid },
            'Microsoft verification handler error'
        );
        return reply.status(500).send({
            error: 'Verification failed. Please try another method or contact support.',
        });
    }
}
