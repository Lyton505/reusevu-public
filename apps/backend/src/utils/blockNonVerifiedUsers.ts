/**
 * Middleware to block non-verified users from accessing certain routes.
 */
import { FastifyRequest, FastifyReply } from 'fastify';

export async function blockNonVerifiedUsers(
    request: FastifyRequest,
    reply: FastifyReply
) {
    const user = request.user;

    if (!user || !request.user?.customClaims?.schoolEmailVerified) {
        reply.status(403).send({ error: 'Action not permitted.' });
        return;
    }

    // toDo: allow everyone else.
    // for now only lyton
    if (!user || !request.user?.email?.includes('user@example.com')) {
        reply.status(403).send({ error: 'Action not permitted.' });
        return;
    }
}
