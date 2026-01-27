/**
 * Middleware to block non-verified users from accessing certain routes.
 */
import { FastifyRequest, FastifyReply } from 'fastify';
import { logger } from './logger';

export async function blockNonVerifiedUsers(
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

    // toDo: allow everyone else.
    // for now only lyton
    if (!user || !request.user?.email?.includes('user@example.com')) {
        reply.status(403).send({ error: 'Action not permitted.' });
        logger.info(
            `Blocked non-Lyton user from accessing route: ${request.method} ${request.url}`
        );
        return;
    }
}
