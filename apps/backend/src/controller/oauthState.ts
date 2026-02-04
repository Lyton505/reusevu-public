import { FastifyRequest, FastifyReply } from 'fastify';
import { z } from 'zod';
import { nanoid } from 'nanoid';
import { logger } from '../utils/logger.js';

const STATE_TTL = 300; // 5 minutes in seconds
const STATE_PREFIX = 'oauth:state:';

/**
 * Request body schema for saving OAuth state
 */
const saveStateBodySchema = z.object({
    firebaseUid: z.string().min(1, 'Firebase UID is required'),
});

/**
 * Save OAuth state to Redis
 * Generates a secure random state token and stores it with the user's Firebase UID
 *
 * @param req - Fastify request object
 * @param reply - Fastify reply object
 */
export async function saveOAuthStateHandler(
    req: FastifyRequest,
    reply: FastifyReply
): Promise<void> {
    try {
        // Validate request body
        const validationResult = saveStateBodySchema.safeParse(req.body);

        if (!validationResult.success) {
            return reply.status(400).send({
                error: 'Invalid request',
                details: validationResult.error.format(),
            });
        }

        const { firebaseUid } = validationResult.data;

        // Verify the authenticated user matches the request
        if (req.user?.uid !== firebaseUid) {
            logger.warn(
                { requestedUid: firebaseUid, authenticatedUid: req.user?.uid },
                'Firebase UID mismatch in OAuth state save'
            );
            return reply.status(403).send({
                error: 'Forbidden',
            });
        }

        // Generate secure random state token
        const state = nanoid(32);

        // Store state in Redis with TTL
        const redisKey = `${STATE_PREFIX}${state}`;
        await req.server.redis.setex(
            redisKey,
            STATE_TTL,
            JSON.stringify({
                firebaseUid,
                createdAt: new Date().toISOString(),
            })
        );

        logger.info(
            { firebaseUid, state: state.substring(0, 8) + '...' },
            'OAuth state saved to Redis'
        );

        return reply.status(200).send({ state });
    } catch (error) {
        logger.error({ err: error }, 'Error saving OAuth state');
        return reply.status(500).send({
            error: 'Internal server error',
        });
    }
}

/**
 * Validate OAuth state from Redis
 * Verifies the state exists, hasn't expired, and belongs to the authenticated user
 * Deletes the state after successful validation (one-time use)
 *
 * @param req - Fastify request object
 * @param reply - Fastify reply object
 */
export async function validateOAuthStateHandler(
    req: FastifyRequest<{
        Params: { state: string };
    }>,
    reply: FastifyReply
): Promise<void> {
    try {
        const { state } = req.params;

        if (!state || state.length !== 32) {
            logger.warn({ state }, 'Invalid OAuth state format');
            return reply.status(400).send({
                error: 'Invalid state',
                valid: false,
            });
        }

        // Retrieve state from Redis
        const redisKey = `${STATE_PREFIX}${state}`;
        const stateData = await req.server.redis.get(redisKey);

        if (!stateData) {
            logger.warn(
                { state: state.substring(0, 8) + '...' },
                'OAuth state not found or expired'
            );
            return reply.status(404).send({
                error: 'State not found or expired',
                valid: false,
            });
        }

        // Parse stored data
        const { firebaseUid, createdAt } = JSON.parse(stateData);

        // Verify the state belongs to the authenticated user
        if (req.user?.uid !== firebaseUid) {
            logger.warn(
                {
                    storedUid: firebaseUid,
                    authenticatedUid: req.user?.uid,
                    state: state.substring(0, 8) + '...',
                },
                'OAuth state Firebase UID mismatch'
            );
            return reply.status(403).send({
                error: 'State validation failed',
                valid: false,
            });
        }

        // Delete state from Redis (one-time use)
        await req.server.redis.del(redisKey);

        logger.info(
            {
                firebaseUid,
                state: state.substring(0, 8) + '...',
                age: Date.now() - new Date(createdAt).getTime(),
            },
            'OAuth state validated and deleted'
        );

        return reply.status(200).send({
            valid: true,
            firebaseUid,
        });
    } catch (error) {
        logger.error({ err: error }, 'Error validating OAuth state');
        return reply.status(500).send({
            error: 'Internal server error',
            valid: false,
        });
    }
}
