/**
 * Middleware to block non-verified users from accessing certain routes.
 */
import { FastifyRequest, FastifyReply } from 'fastify';
import { logger } from './logger';

/**
 * Rejects requests from users whose school email is not verified.
 *
 * @param {FastifyRequest} request - The incoming request; `request.user` is set by the auth hook.
 * @param {FastifyReply} reply - The reply used to send the 403 response.
 * @returns {Promise<void>} Resolves once the request is allowed or a 403 has been sent.
 */
async function blockNonVerifiedUsers(
    request: FastifyRequest,
    reply: FastifyReply
) {
    const user = request.user;

    if (!user || !request.user?.customClaims?.schoolEmailVerified) {
        reply.status(403).send({ error: 'Action not permitted.' });
        logger.info(
            `Blocked non-verified user from accessing route: ${request.method} ${request.url}`
        );
        return;
    }
}

/**
 * Rejects requests that have no authenticated user attached.
 *
 * @param {FastifyRequest} request - The incoming request; `request.user` is set by the auth hook.
 * @param {FastifyReply} reply - The reply used to send the 403 response.
 * @returns {Promise<void>} Resolves once the request is allowed or a 403 has been sent.
 */
async function blockUnauthenticatedUsers(
    request: FastifyRequest,
    reply: FastifyReply
) {
    if (!request.user) {
        reply.status(403).send({ error: 'Action not permitted.' });
        logger.info(
            `Blocked non-authenticated user from accessing route: ${request.method} ${request.url}`
        );
        return;
    }
}

export { blockNonVerifiedUsers, blockUnauthenticatedUsers };
