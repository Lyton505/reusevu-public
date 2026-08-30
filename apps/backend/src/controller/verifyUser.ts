import { FastifyRequest, FastifyReply } from 'fastify';
import {
    verificationBodySchema,
    VerificationBody,
    VerificationRecord,
    VerificationSuccessResponse,
    VerificationErrorResponse,
} from '../types/verification.js';
import {
    generatePin,
    generateSalt,
    hashPin,
    verifyPin,
    calculateExpiryDate,
    isExpired,
    validateEmail,
} from '../utils/pinHelpers.js';
import { sendPinEmail, sendWelcomeEmail } from '../services/zeptomail.js';
import { config } from '../config/env.js';
import { logger } from 'src/utils/logger.js';
import {
    notifyVerificationRequested,
    notifyVerificationSuccess,
    notifyVerificationFailed,
    notifyVerificationExhausted,
} from '../utils/discordWebhook.js';

const COLLECTION_NAME = 'verifications';
const RATE_LIMIT_WINDOW = 60000; // 60 seconds

/**
 * Verify User Handler
 * Handles both PIN request (no pin provided) and PIN verification (pin provided)
 *
 * @param req - Fastify request object
 * @param reply - Fastify reply object
 */
export async function verifyUserHandler(
    req: FastifyRequest,
    reply: FastifyReply
): Promise<VerificationSuccessResponse | VerificationErrorResponse> {
    const { mongo } = req.server;
    const db = mongo.db;
    const collection = db.collection<VerificationRecord>(COLLECTION_NAME);

    // logger.info(
    //     {
    //         ip: req.ip,
    //         user: req.user,
    //     },
    //     'Received user verification request'
    // );

    try {
        // Validate request body using Zod
        const validationResult = verificationBodySchema.safeParse(req.body);

        if (!validationResult.success) {
            return reply.status(400).send({
                error: 'Validation failed',
                details: validationResult.error.format(),
            });
        }

        const body: VerificationBody = validationResult.data;

        // Use vandy email as id
        const identifier = body.email!;
        const kind = 'email';

        // Check if email has already been verified (applies to both modes)
        const verifiedRecord = await collection.findOne({
            identifier,
            consumed: true,
            valid: true,
        });

        if (verifiedRecord) {
            logger.debug(
                { identifier },
                'Verification attempt blocked - already verified'
            );
            return reply.status(400).send({
                error: 'Error occured. Contact support',
            });
        }

        if (validateEmail(identifier) === false) {
            logger.debug(
                { identifier },
                'Verification attempt blocked - invalid email domain'
            );
            return reply.status(400).send({
                error: 'Invalid email domain. Please use a Vanderbilt University email address.',
            });
        }

        // Check if PIN is provided (verification mode) or not (request mode)
        if (!body.pin) {
            // REQUEST PIN MODE
            logger.info(
                { identifier, firebaseUid: req.user?.uid },
                'Processing PIN request for user'
            );
            return await handlePinRequest(
                reply,
                collection,
                identifier,
                kind,
                body.email,
                req.user?.uid
            );
        } else {
            // VERIFY PIN MODE
            return await handlePinVerification(
                reply,
                collection,
                identifier,
                body.pin,
                req.user?.email,
                req.user?.uid,
                typeof req.user?.customClaims?.name === 'string'
                    ? req.user.customClaims.name
                    : '',
                typeof req.user?.customClaims?.picture === 'string'
                    ? req.user.customClaims.picture
                    : ''
            );
        }
    } catch (error) {
        req.server.log.error({ err: error }, 'Verification handler error');
        return reply.status(500).send({
            error: 'Internal server error',
        });
    }
}

/**
 * Handle PIN request - Generate and send a new PIN
 *
 * @param reply - Fastify reply object
 * @param collection - MongoDB collection
 * @param identifier - User identifier (email or firebaseUid)
 * @param kind - Type of identifier
 * @param email - Email address (may be undefined if using firebaseUid)
 * @param firebaseUid - Firebase UID for associating verification with user
 */
async function handlePinRequest(
    reply: FastifyReply,
    collection: any,
    identifier: string,
    kind: 'email' | 'firebaseUid',
    email?: string,
    firebaseUid?: string
): Promise<VerificationSuccessResponse | VerificationErrorResponse> {
    // Check if email has already been verified
    const verifiedRecord = await collection.findOne({
        identifier,
        consumed: true,
        valid: true,
    });

    if (verifiedRecord) {
        logger.debug(
            { identifier },
            'PIN request fn blocked - already verified'
        );
        return reply.status(400).send({
            error: 'Email already verified',
        });
    }

    // Check if user has exceeded retries
    const exceededRetriesRecord = await collection.findOne({
        identifier,
        exceedRetries: true,
    });

    if (exceededRetriesRecord) {
        logger.debug(
            { identifier },
            'PIN request fn blocked - exceeded retries'
        );
        return reply.status(400).send({
            error: 'Too many failed attempts. Please contact support.',
        });
    }

    // Check for existing unconsumed record (valid or invalid, expired or not)
    // We'll reuse this record instead of creating duplicates
    // Exclude records that have exceeded retries - those should remain blocked
    const existingRecord = await collection.findOne({
        identifier,
        consumed: false,
        exceedRetries: { $ne: true },
    });

    // Rate limiting: If a record was created less than 60 seconds ago, don't send another email
    if (existingRecord) {
        const createdAt = new Date(existingRecord.createdAt);
        const timeSinceCreation = Date.now() - createdAt.getTime();

        if (timeSinceCreation < RATE_LIMIT_WINDOW) {
            // Return success without sending another email (prevent spam)
            return reply.status(200).send({ ok: true });
        }

        // If record exists but is older than rate limit window, update and reset it
        const pin = generatePin();
        const salt = generateSalt();
        const pinHash = hashPin(pin, salt);
        const expiresAt = calculateExpiryDate();

        // Only reset attemptsLeft if it hasn't been decremented (no failed attempts yet)
        // This prevents users from gaming the system by going back and requesting a new PIN
        const shouldResetAttempts =
            existingRecord.attemptsLeft === config.PIN_ATTEMPTS;

        await collection.updateOne(
            { _id: existingRecord._id },
            {
                $set: {
                    salt,
                    pinHash,
                    ...(shouldResetAttempts && {
                        attemptsLeft: config.PIN_ATTEMPTS,
                    }),
                    createdAt: new Date(),
                    expiresAt,
                    valid: true,
                    consumed: false,
                },
            }
        );

        // Send email if email is available
        if (kind === 'email' && email) {
            notifyVerificationRequested(identifier);
            try {
                logger.debug(
                    { email, pin },
                    'Sending PIN email to existing user'
                );
                await sendPinEmail(email, pin);
            } catch (error) {
                // Log error but don't expose to user
                reply.log.error({ err: error }, 'Failed to send PIN email');
            }
        }

        return reply.status(200).send({ ok: true });
    }

    // Create new verification record
    const pin = generatePin();
    const salt = generateSalt();
    const pinHash = hashPin(pin, salt);
    const expiresAt = calculateExpiryDate();

    const newRecord: VerificationRecord = {
        identifier,
        kind,
        salt,
        pinHash,
        attemptsLeft: config.PIN_ATTEMPTS,
        createdAt: new Date(),
        expiresAt,
        consumed: false,
        valid: true,
        firebaseUid,
    };

    await collection.insertOne(newRecord);

    // Send email if email is available
    if (kind === 'email' && email) {
        notifyVerificationRequested(identifier);
        try {
            await sendPinEmail(email, pin);
        } catch (error) {
            // Log error but don't expose to user
            reply.log.error({ err: error }, 'Failed to send PIN email');
        }
    }

    // Always return success to avoid user enumeration
    return reply.status(200).send({ ok: true });
}

/**
 * Handle PIN verification - Verify a provided PIN
 *
 * @param reply - Fastify reply object
 * @param collection - MongoDB collection
 * @param identifier - User identifier (email or firebaseUid)
 * @param pin - PIN to verify
 */
async function handlePinVerification(
    reply: FastifyReply,
    collection: any,
    identifier: string,
    pin: string,
    gmail?: string,
    firebaseUid?: string,
    name?: string,
    picture?: string
): Promise<VerificationSuccessResponse | VerificationErrorResponse> {
    // Check if email has already been verified
    const verifiedRecord = await collection.findOne({
        identifier,
        consumed: true,
        valid: true,
    });

    if (verifiedRecord) {
        return reply.status(400).send({
            error: 'Email already verified',
        });
    }

    // Check if user has exceeded retries
    const exceededRetriesRecord = await collection.findOne({
        identifier,
        exceedRetries: true,
    });

    if (exceededRetriesRecord) {
        logger.debug(
            { identifier },
            'Verification attempt blocked - exceeded retries'
        );
        return reply.status(400).send({
            error: 'Too many failed attempts. Please contact support.',
        });
    }

    // Look up the verification record
    const record = await collection.findOne({
        identifier,
        consumed: false,
        valid: true,
    });

    // Generic error message to avoid user enumeration
    const genericError = 'Invalid or expired code';

    // Check if record exists
    if (!record) {
        return reply.status(400).send({ error: genericError });
    }

    // Check if expired
    if (isExpired(record.expiresAt)) {
        // Mark expired record as invalid
        await collection.updateOne(
            { _id: record._id },
            { $set: { valid: false } }
        );
        return reply.status(400).send({ error: genericError });
    }

    // Check if attempts exhausted
    if (record.attemptsLeft <= 0) {
        // Mark exhausted record as invalid
        await collection.updateOne(
            { _id: record._id },
            { $set: { valid: false } }
        );
        return reply.status(400).send({ error: genericError });
    }

    // Verify the PIN using constant-time comparison
    const isValid = verifyPin(pin, record.salt, record.pinHash);

    if (isValid) {
        // PIN is correct - mark as consumed
        await collection.updateOne(
            { _id: record._id },
            { $set: { consumed: true } }
        );

        // add user to users collection if not already present
        await collection.db.collection('users').updateOne(
            { email: identifier },
            {
                $setOnInsert: {
                    vanderbiltEmail: identifier,
                    createdAt: new Date(),
                    firebaseUid: firebaseUid,
                    gmail: gmail,
                    name: name,
                    picture: picture,
                },
            },
            { upsert: true }
        );

        // Set custom claim in Firebase Auth to indicate Vanderbilt email is verified
        if (firebaseUid) {
            try {
                // Get existing claims first to preserve them
                const userRecord = await reply.server.firebaseAdmin
                    .auth()
                    .getUser(firebaseUid);

                const existingClaims = userRecord.customClaims || {};

                // Merge with new claim
                await reply.server.firebaseAdmin
                    .auth()
                    .setCustomUserClaims(firebaseUid, {
                        ...existingClaims,
                        schoolEmailVerified: true,
                    });
                logger.info(
                    { firebaseUid, vanderbiltEmail: identifier },
                    'Set schoolEmailVerified custom claim'
                );
            } catch (error) {
                logger.error(
                    { err: error, firebaseUid },
                    'Failed to set custom claim'
                );
                // Continue despite error - user is verified in DB
            }
        }

        // Send welcome email to user's Gmail
        if (gmail) {
            try {
                await sendWelcomeEmail(gmail, firebaseUid);
                logger.info(
                    { gmail, vanderbiltEmail: identifier },
                    'Sent welcome email after PIN verification'
                );
            } catch (error) {
                logger.error(
                    { err: error, gmail },
                    'Failed to send welcome email, continuing with verification'
                );
                // Don't fail the verification if email send fails
            }
        }

        // Notify Discord about successful verification
        notifyVerificationSuccess(identifier, firebaseUid || 'unknown', name);

        return reply.status(200).send({ ok: true });
    } else {
        // PIN is incorrect - decrement attempts
        const newAttemptsLeft = record.attemptsLeft - 1;

        if (config.NODE_ENV === 'development') {
            // newAttemptsLeft += 1; // Don't decrement in dev for easier testing
            logger.debug(
                {
                    identifier,
                    attemptsLeft: newAttemptsLeft,
                },
                'Development: Incorrect PIN attempt'
            );
        }

        if (newAttemptsLeft <= 0) {
            // No more attempts - mark as exceeded retries
            await collection.updateOne(
                { _id: record._id },
                { $set: { attemptsLeft: 0, exceedRetries: true } }
            );

            // Notify Discord about exhausted attempts
            notifyVerificationExhausted(identifier);

            return reply.status(400).send({
                error: 'Too many failed attempts. Please contact support.',
            });
        } else {
            // Update attempts left
            await collection.updateOne(
                { _id: record._id },
                { $set: { attemptsLeft: newAttemptsLeft } }
            );

            // Notify Discord about failed verification
            notifyVerificationFailed(identifier, newAttemptsLeft);
        }

        return reply.status(400).send({ error: genericError });
    }
}
