/**
 * Login Tracking Route
 *
 * Tracks user logins and sends Discord notifications via webhook_3.
 * Called by frontend when Firebase auth state changes to a logged-in user.
 */

import type { FastifyPluginAsync } from 'fastify';
import { notifyUserLogin } from '../../utils/discordWebhook.js';

const loginRoute: FastifyPluginAsync = async (fastify) => {
    /**
     * Track user login and notify Discord
     * POST /auth/login
     */
    fastify.post(
        '/login',
        {
            preHandler: fastify.requireAuth,
        },
        async (request, reply) => {
            const { uid, email } = request.user!;

            // Fire-and-forget Discord notification to webhook_3
            notifyUserLogin(email || 'unknown', uid);

            return reply.send({ success: true });
        }
    );
};

export default loginRoute;
