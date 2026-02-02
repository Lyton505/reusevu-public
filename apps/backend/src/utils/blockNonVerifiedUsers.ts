/**
 * Middleware to block non-verified users from accessing certain routes.
 */
import { FastifyRequest, FastifyReply } from 'fastify';
import { logger } from './logger';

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
 * Whitelisted emails allowed to access restricted routes.
 * TODO: allow everyone else.
 * For now only a short allowlist
 */
const WHITELISTED_EMAILS = [
    'user@example.com',
    'user@example.com',
    'user@example.com',
];

async function blockNonLytonUsers(
    request: FastifyRequest,
    reply: FastifyReply
) {
    const user = request.user;

    // allow all - gates open
    if (!user) {
        reply.status(403).send({ error: 'Action not permitted.' });
        logger.info(
            `Blocked non-authenticated user from accessing route: ${request.method} ${request.url}`
        );
        return;
    } else {
        return;
    }

    // this would only allow a small minority of whitelisted
    if (!user || !WHITELISTED_EMAILS.includes(request.user?.email || '')) {
        reply
            .status(403)
            .send({ error: 'Action not permitted. You are not admin' });
        logger.info(
            `Blocked non-Lyton user from accessing route: ${request.method} ${request.url}`
        );
        return;
    }
}

export { blockNonVerifiedUsers, blockNonLytonUsers };
