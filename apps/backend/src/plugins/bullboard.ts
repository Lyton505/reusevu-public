/**
 * Bull Board Plugin for Fastify
 *
 * Provides a web-based dashboard for monitoring BullMQ queues.
 * Accessible at: http://localhost:3045/admin/queues
 *
 * Features:
 * - Real-time queue status
 * - Job inspection and logs
 * - Manual job retry/removal
 * - Queue pause/resume controls
 */

import { createBullBoard } from '@bull-board/api';
import { BullMQAdapter } from '@bull-board/api/bullMQAdapter';
import { FastifyAdapter } from '@bull-board/fastify';
import fastifyPlugin from 'fastify-plugin';
import type { FastifyInstance } from 'fastify';
import { GroupMeQueueManager } from '../workers/queues/groupme.js';
import { IngestionQueueManager } from '../workers/queues/ingestion.js';
import { DiscordQueueManager } from '../workers/queues/discord.js';
import { config } from '../config/env.js';
import { logger } from 'src/utils/logger.js';

/**
 * Registers Bull Board dashboard for monitoring GroupMe backfill queues
 * Only available in development mode for security
 * @param fastify - Fastify instance
 */
async function bullBoardPlugin(fastify: FastifyInstance) {
    // Only enable Bull Board in development
    if (config.NODE_ENV !== 'development') {
        logger.info(
            '🐂 Bull Board dashboard disabled (only available in development)'
        );
        return;
    }

    const serverAdapter = new FastifyAdapter();

    // Initialize queue managers to get queue instances
    const groupMeQueueManager = new GroupMeQueueManager(config.REDIS_URL);
    const ingestionQueueManager = new IngestionQueueManager(config.REDIS_URL);
    const discordQueueManager = new DiscordQueueManager(config.REDIS_URL);

    // Create Bull Board with all queues
    createBullBoard({
        queues: [
            // GroupMe backfill queues
            new BullMQAdapter(groupMeQueueManager.groups.getQueue()),
            new BullMQAdapter(groupMeQueueManager.messages.getQueue()),
            new BullMQAdapter(groupMeQueueManager.members.getQueue()),
            // Ingestion pipeline queues
            new BullMQAdapter(ingestionQueueManager.listings.getQueue()),
            // Discord queues
            new BullMQAdapter(discordQueueManager.notifications.getQueue()),
            new BullMQAdapter(discordQueueManager.moderation.getQueue()),
        ],
        // @ts-expect-error - Bull Board types don't match perfectly with our setup
        serverAdapter,
    });

    // Set base path for the dashboard
    serverAdapter.setBasePath('/admin/queues');

    // Register the dashboard routes with Fastify under /admin/queues prefix
    await fastify.register(serverAdapter.registerPlugin(), {
        prefix: '/admin/queues',
    });

    logger.info(
        `🐂 Bull Board dashboard available at http://localhost:${config.BACKEND_PORT}/admin/queues`
    );
}

export default fastifyPlugin(bullBoardPlugin, {
    name: 'bull-board',
    dependencies: [],
    encapsulate: false, // Don't encapsulate routes
});
