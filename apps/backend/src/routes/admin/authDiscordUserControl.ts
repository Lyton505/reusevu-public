/**
 * Admin Discord User Control Routes
 *
 * Handles:
 * - Ban/unban endpoints for admin users
 * - Discord interaction webhook for button clicks
 */

import { FastifyPluginAsync } from 'fastify';
import {
    verifyDiscordSignature,
    getRawBody,
} from '../../utils/discordVerify.js';
import { config } from '../../config/env.js';
import {
    notifyUserBanned,
    notifyUserUnbanned,
} from '../../utils/discordWebhook.js';
import { v4 as uuidv4 } from 'uuid';
import type { DiscordInteractionBody } from '../../types/discord.js';
import { logger } from 'src/utils/logger.js';

const adminDiscordUserControlRoutes: FastifyPluginAsync = async (fastify) => {
    // Middleware to check if user is admin
    const requireAdmin = async (request: any, reply: any) => {
        const customClaims = request.user?.customClaims || {};
        if (!customClaims.admin) {
            return reply.code(403).send({
                error: 'forbidden',
                message: 'Admin access required',
            });
        }
    };

    /**
     * Ban a user
     * POST /admin/users/:uid/ban
     */
    fastify.post(
        '/users/:uid/ban',
        {
            preHandler: [fastify.requireAuth, requireAdmin],
        },
        async (request, reply) => {
            const { uid } = request.params as { uid: string };
            const { reason } = request.body as { reason?: string };
            const adminUid = request.user!.uid;

            try {
                // Ban in Firebase Auth
                await fastify.firebaseAdmin.auth().updateUser(uid, {
                    disabled: true,
                });

                // Update database
                await fastify.mongo.db.collection('users').updateOne(
                    { firebaseUid: uid },
                    {
                        $set: {
                            banned: true,
                            bannedAt: new Date(),
                            bannedBy: adminUid,
                            bannedReason: reason || 'admin_action',
                        },
                    }
                );

                // Notify Discord
                notifyUserBanned(uid, adminUid, reason);

                return { success: true, message: 'User banned successfully' };
            } catch (error) {
                request.log.error({ error, uid }, 'Failed to ban user');
                return reply.code(500).send({
                    error: 'internal_error',
                    message: 'Failed to ban user',
                });
            }
        }
    );

    /**
     * Unban a user
     * POST /admin/users/:uid/unban
     */
    fastify.post(
        '/users/:uid/unban',
        {
            preHandler: [fastify.requireAuth, requireAdmin],
        },
        async (request, reply) => {
            const { uid } = request.params as { uid: string };
            const adminUid = request.user!.uid;

            try {
                // Unban in Firebase Auth
                await fastify.firebaseAdmin.auth().updateUser(uid, {
                    disabled: false,
                });

                // Update database
                await fastify.mongo.db.collection('users').updateOne(
                    { firebaseUid: uid },
                    {
                        $set: {
                            banned: false,
                            unbannedAt: new Date(),
                            unbannedBy: adminUid,
                        },
                        $unset: {
                            bannedReason: '',
                        },
                    }
                );

                // Notify Discord
                notifyUserUnbanned(uid, adminUid);

                return { success: true, message: 'User unbanned successfully' };
            } catch (error) {
                request.log.error({ error, uid }, 'Failed to unban user');
                return reply.code(500).send({
                    error: 'internal_error',
                    message: 'Failed to unban user',
                });
            }
        }
    );

    /**
     * Discord Interaction Webhook
     * POST /admin/discord/interactions
     *
     * Handles button clicks from Discord
     */
    fastify.post('/discord/interactions', async (request, reply) => {
        // Check if Discord is configured
        if (!config.DISCORD_BOT_PUBLIC_KEY) {
            return reply.code(501).send({
                error: 'not_configured',
                message: 'Discord integration not configured',
            });
        }

        try {
            // Get raw body for signature verification
            const rawBody = (request as any).rawBody;
            if (!rawBody) {
                request.log.error(
                    'Raw body not available for signature verification'
                );
                return reply.code(400).send({
                    error: 'bad_request',
                    message: 'Raw body required',
                });
            }

            const signature = request.headers['x-signature-ed25519'] as string;
            const timestamp = request.headers[
                'x-signature-timestamp'
            ] as string;

            if (!signature || !timestamp) {
                return reply.code(401).send({
                    error: 'unauthorized',
                    message: 'Missing signature headers',
                });
            }

            // Verify signature
            const isValid = await verifyDiscordSignature(
                config.DISCORD_BOT_PUBLIC_KEY,
                rawBody,
                signature,
                timestamp
            );

            if (!isValid) {
                request.log.warn('Invalid Discord signature');
                return reply.code(401).send({
                    error: 'unauthorized',
                    message: 'Invalid signature',
                });
            }

            const body = request.body as DiscordInteractionBody;

            // Handle ping (Discord verification)
            if (body.type === 1) {
                logger.info('Received Discord ping (type 1)');
                return reply.code(200).send({ type: 1 });
                // return { type: 1 }; // Pong
            }

            // Handle button clicks
            if (body.type === 3 && body.data?.custom_id) {
                const customId = body.data.custom_id;
                const discordUserId = body.member?.user.id || body.user?.id;
                const memberRoles = body.member?.roles || [];

                // Parse allowed role IDs from config
                const allowedRoles = config.DISCORD_ALLOWED_ROLE_IDS.split(',')
                    .map((id) => id.trim())
                    .filter(Boolean);

                // Check if user has any allowed role
                const hasPermission = memberRoles.some((roleId) =>
                    allowedRoles.includes(roleId)
                );

                if (!hasPermission) {
                    return reply.send({
                        type: 4,
                        data: {
                            content:
                                '❌ You do not have permission to perform this action. Requires Moderator role.',
                            flags: 64, // Ephemeral
                        },
                    });
                }

                // Parse custom_id format: "action:userId" or "hide_item:itemId"
                const [action, targetId] = customId.split(':');

                if (!action || !targetId) {
                    return reply.code(400).send({
                        error: 'bad_request',
                        message: 'Invalid custom_id format',
                    });
                }

                // Handle user moderation actions (ban/unban)
                if (action === 'ban' || action === 'unban') {
                    // Get the moderation queue from the server
                    const moderationQueue = (fastify as any)
                        .discordModerationQueue;
                    if (!moderationQueue) {
                        return reply.code(500).send({
                            error: 'internal_error',
                            message: 'Moderation queue not available',
                        });
                    }

                    // Queue the moderation action
                    const auditId = uuidv4();
                    await moderationQueue.add(
                        action,
                        {
                            auditId,
                            targetUserId: targetId,
                            performedByDiscordId: discordUserId || 'unknown',
                            action,
                            guildId: body.guild_id,
                            messageLink: body.message
                                ? `https://discord.com/channels/${body.guild_id}/${body.message.channel_id}/${body.message.id}`
                                : undefined,
                            reason: `Discord moderation action via button`,
                            timestamp: new Date().toISOString(),
                        },
                        {
                            jobId: `${action}-${auditId}`,
                        }
                    );

                    // Return immediate response to Discord
                    return reply.send({
                        type: 4, // Channel message with source
                        data: {
                            content: `⏳ ${action === 'ban' ? 'Banning' : 'Unbanning'} user ${targetId}...`,
                            flags: 64, // Ephemeral message
                        },
                    });
                }

                // Handle item moderation actions (hide/unhide)
                if (action === 'hide_item' || action === 'unhide_item') {
                    // Get the moderation queue from the server
                    const moderationQueue = (fastify as any)
                        .discordModerationQueue;
                    if (!moderationQueue) {
                        return reply.code(500).send({
                            error: 'internal_error',
                            message: 'Moderation queue not available',
                        });
                    }

                    const itemAction =
                        action === 'hide_item' ? 'hide' : 'unhide';

                    // Queue the item moderation action
                    const auditId = uuidv4();
                    await moderationQueue.add(
                        itemAction,
                        {
                            auditId,
                            itemId: targetId,
                            performedByDiscordId: discordUserId || 'unknown',
                            action: itemAction,
                            guildId: body.guild_id,
                            messageLink: body.message
                                ? `https://discord.com/channels/${body.guild_id}/${body.message.channel_id}/${body.message.id}`
                                : undefined,
                            reason: `Discord item moderation via button`,
                            timestamp: new Date().toISOString(),
                        },
                        {
                            jobId: `${itemAction}-${auditId}`,
                        }
                    );

                    // Return immediate response to Discord
                    return reply.send({
                        type: 4,
                        data: {
                            content: `⏳ ${action === 'hide_item' ? 'Hiding' : 'Unhiding'} item ${targetId}...`,
                            flags: 64, // Ephemeral message
                        },
                    });
                }
            }

            // Unknown interaction type
            return reply.code(400).send({
                error: 'bad_request',
                message: 'Unknown interaction type',
            });
        } catch (error) {
            request.log.error({ error }, 'Error handling Discord interaction');
            return reply.code(500).send({
                error: 'internal_error',
                message: 'Failed to process interaction',
            });
        }
    });
};

export default adminDiscordUserControlRoutes;
