/**
 * Discord Worker
 *
 * Processes Discord notification and moderation jobs.
 * Non-blocking worker that sends notifications to Discord webhooks
 * and handles moderation actions (ban/unban) with audit logging.
 */

import { Worker, Job } from 'bullmq';
import type { Db } from 'mongodb';
import { ObjectId } from 'mongodb';
import type Redis from 'ioredis';
import type { Logger } from 'pino';
import { v4 as uuidv4 } from 'uuid';
import type {
    DiscordJobData,
    DiscordModerationJobData,
    DiscordEmbed,
    DiscordActionRow,
    DiscordWebhookPayload,
    DiscordNotificationResult,
    DiscordModerationResult,
} from '../types/discord.js';
import { DISCORD_QUEUE_NAMES } from './queues/discord.js';
import { config } from '../config/env.js';

// Severity colors
const SEVERITY_COLORS = {
    info: 0x3498db, // Blue
    warn: 0xf39c12, // Orange
    critical: 0xe74c3c, // Red
} as const;

// Severity emojis
const SEVERITY_EMOJIS = {
    info: '🟢',
    warn: '🟠',
    critical: '🔴',
} as const;

// Worker configuration interface
export interface DiscordWorkerConfig {
    db: Db;
    redisConnection: Redis;
    logger: Logger;
    concurrency?: number;
}

/**
 * Create moderation buttons for user actions
 */
function createModerationButtons(userId: string): DiscordActionRow {
    return {
        type: 1,
        components: [
            {
                type: 2,
                style: 4, // Danger (red)
                label: 'Ban',
                custom_id: `ban:${userId}`,
            },
            {
                type: 2,
                style: 3, // Success (green)
                label: 'Unban',
                custom_id: `unban:${userId}`,
            },
        ],
    };
}

/**
 * Create moderation buttons for item actions
 */
function createItemModerationButtons(itemId: string): DiscordActionRow {
    return {
        type: 1,
        components: [
            {
                type: 2,
                style: 4, // Danger (red)
                label: 'Hide Item',
                custom_id: `hide_item:${itemId}`,
            },
            {
                type: 2,
                style: 3, // Success (green)
                label: 'Unhide Item',
                custom_id: `unhide_item:${itemId}`,
            },
        ],
    };
}

/**
 * Format field name from camelCase to Title Case
 */
function formatFieldName(name: string): string {
    return name
        .replace(/([A-Z])/g, ' $1')
        .replace(/^./, (str) => str.toUpperCase())
        .trim();
}

/**
 * Build embed fields from data object
 */
function buildEmbedFields(
    data: Record<string, any>
): Array<{ name: string; value: string; inline?: boolean }> {
    const fields: Array<{ name: string; value: string; inline?: boolean }> = [];

    for (const [key, value] of Object.entries(data)) {
        if (value === null || value === undefined) continue;
        if (key === 'image_urls' || key === 'images') continue; // Handle images separately

        let fieldValue: string;
        if (typeof value === 'object' && !Array.isArray(value)) {
            fieldValue = JSON.stringify(value);
        } else if (Array.isArray(value)) {
            fieldValue = value.join(', ');
        } else {
            fieldValue = String(value);
        }

        // Truncate long values
        if (fieldValue.length > 1024) {
            fieldValue = fieldValue.substring(0, 1021) + '...';
        }

        fields.push({
            name: formatFieldName(key),
            value: fieldValue,
            inline: true,
        });
    }

    return fields;
}

/**
 * Get webhook URL based on type
 */
function getWebhookUrl(
    webhookType: 'webhook_1' | 'webhook_2' | 'webhook_3'
): string | null {
    if (webhookType === 'webhook_1') {
        return config.DISCORD_WEBHOOK_1 || null;
    }
    if (webhookType === 'webhook_2') {
        return config.DISCORD_WEBHOOK_2 || null;
    }
    return config.DISCORD_WEBHOOK_3 || null;
}

/**
 * Send Discord webhook notification
 */
async function sendDiscordWebhook(
    webhookUrl: string,
    payload: DiscordWebhookPayload
): Promise<{ id: string; channel_id: string } | null> {
    const response = await fetch(`${webhookUrl}?wait=true`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
    });

    if (!response.ok) {
        const errorText = await response.text();
        throw new Error(
            `Discord webhook failed: ${response.status} ${response.statusText} - ${errorText}`
        );
    }

    return response.json();
}

/**
 * Send message with buttons using Bot API
 */
async function sendMessageWithButtons(
    channelId: string,
    embed: DiscordEmbed,
    components: DiscordActionRow[],
    botToken: string
): Promise<void> {
    const response = await fetch(
        `https://discord.com/api/v10/channels/${channelId}/messages`,
        {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Authorization: `Bot ${botToken}`,
            },
            body: JSON.stringify({
                embeds: [embed],
                components,
            }),
        }
    );

    if (!response.ok) {
        const errorText = await response.text();
        throw new Error(
            `Failed to send message with buttons: ${response.status} ${errorText}`
        );
    }
}

/**
 * Extract channel ID from webhook URL
 */
async function getChannelIdFromWebhook(
    webhookUrl: string
): Promise<string | null> {
    try {
        const url = new URL(webhookUrl);
        const pathParts = url.pathname.split('/');
        const webhookId = pathParts[3];
        const webhookToken = pathParts[4];

        if (!webhookId || !webhookToken) {
            return null;
        }

        const response = await fetch(
            `https://discord.com/api/v10/webhooks/${webhookId}/${webhookToken}`
        );

        if (!response.ok) {
            return null;
        }

        const webhookData = await response.json();
        return webhookData.channel_id || null;
    } catch {
        return null;
    }
}

/**
 * Process Discord notification job
 */
async function processDiscordJob(
    job: Job<DiscordJobData>,
    _db: Db,
    logger: Logger
): Promise<DiscordNotificationResult> {
    const { event, severity, timestamp, environment, webhook, data } = job.data;

    const webhookUrl = getWebhookUrl(webhook);
    if (!webhookUrl) {
        logger.warn(
            `[Discord Worker] No webhook URL configured for ${webhook}`
        );
        return { success: false, reason: 'no_webhook_url' };
    }

    const jobLogger = logger.child({ job_id: job.id, event });
    jobLogger.info(`Processing Discord notification for ${event}`);

    const emoji = SEVERITY_EMOJIS[severity] || '⚪';
    const color = SEVERITY_COLORS[severity] || 0x95a5a6;

    const embed: DiscordEmbed = {
        title: `${emoji} ${event}`,
        color,
        fields: buildEmbedFields(data),
        timestamp,
        footer: { text: `${environment} | ReUseVU` },
    };

    // Add images if present
    if (
        data.image_urls &&
        Array.isArray(data.image_urls) &&
        data.image_urls.length > 0
    ) {
        embed.image = { url: data.image_urls[0] };
    }

    const payload: DiscordWebhookPayload = {
        embeds: [embed],
    };

    // Determine if we need moderation buttons for users
    const needsUserButtons =
        (event === 'user.verification.success' ||
            event === 'user.banned' ||
            event === 'user.unbanned') &&
        data.firebaseUid;

    // Determine if we need moderation buttons for items
    const needsItemButtons = event === 'listing.created' && data.listingId;

    try {
        if (needsUserButtons && config.DISCORD_BOT_TOKEN) {
            const channelId = await getChannelIdFromWebhook(webhookUrl);

            if (channelId) {
                await sendMessageWithButtons(
                    channelId,
                    embed,
                    [createModerationButtons(data.firebaseUid)],
                    config.DISCORD_BOT_TOKEN
                );
                jobLogger.info(
                    `Sent notification with user buttons for ${event}`
                );
            } else {
                await sendDiscordWebhook(webhookUrl, payload);
                jobLogger.warn(
                    `Could not extract channel ID, sent without buttons`
                );
            }
        } else if (needsItemButtons && config.DISCORD_BOT_TOKEN) {
            const channelId = await getChannelIdFromWebhook(webhookUrl);

            if (channelId) {
                await sendMessageWithButtons(
                    channelId,
                    embed,
                    [createItemModerationButtons(data.listingId)],
                    config.DISCORD_BOT_TOKEN
                );
                jobLogger.info(
                    `Sent notification with item buttons for ${event}`
                );
            } else {
                await sendDiscordWebhook(webhookUrl, payload);
                jobLogger.warn(
                    `Could not extract channel ID, sent without buttons`
                );
            }
        } else {
            await sendDiscordWebhook(webhookUrl, payload);
            jobLogger.info(`Sent notification for ${event}`);
        }

        return { success: true, event };
    } catch (error) {
        jobLogger.error({ error }, `Failed to send Discord notification`);
        throw error;
    }
}

/**
 * Process Discord moderation job
 */
async function processDiscordModerationJob(
    job: Job<DiscordModerationJobData>,
    db: Db,
    logger: Logger
): Promise<DiscordModerationResult> {
    const {
        auditId,
        targetUserId,
        itemId,
        performedByDiscordId,
        action,
        guildId,
        messageLink,
        reason,
    } = job.data;

    const jobLogger = logger.child({
        job_id: job.id,
        action,
        targetUserId,
        itemId,
    });
    jobLogger.info(`Processing moderation action ${action}`);

    try {
        // Handle item moderation actions (hide/unhide)
        if (action === 'hide' || action === 'unhide') {
            if (!itemId) {
                throw new Error('itemId required for hide/unhide actions');
            }

            // Log audit entry to item_moderation_audits collection
            const auditEntry = {
                auditId,
                itemId,
                performedByDiscordId,
                action,
                guildId,
                messageLink,
                reason,
                createdAt: new Date(),
            };

            await db.collection('item_moderation_audits').insertOne(auditEntry);

            // Get item details
            const item = await db.collection('listings').findOne(
                { _id: new ObjectId(itemId) },
                {
                    projection: {
                        _id: 1,
                        title: 1,
                        hide: 1,
                    },
                }
            );

            // Apply action
            if (action === 'hide') {
                await db.collection('listings').updateOne(
                    { _id: new ObjectId(itemId) },
                    {
                        $set: {
                            hide: true,
                            hiddenAt: new Date(),
                            hiddenByDiscordId: performedByDiscordId,
                            hideReason: reason || 'discord_moderation',
                        },
                    }
                );

                jobLogger.info(`Item ${itemId} hidden`);
            } else if (action === 'unhide') {
                await db.collection('listings').updateOne(
                    { _id: new ObjectId(itemId) },
                    {
                        $set: {
                            hide: false,
                            unhiddenAt: new Date(),
                            unhiddenByDiscordId: performedByDiscordId,
                        },
                        $unset: {
                            hideReason: '',
                        },
                    }
                );

                jobLogger.info(`Item ${itemId} unhidden`);
            }

            // Send confirmation to Discord
            if (config.DISCORD_WEBHOOK_2) {
                const itemTitle = item?.title || 'Unknown';

                const embed: DiscordEmbed = {
                    title: `📦 Item ${action === 'hide' ? 'Hidden' : 'Unhidden'}`,
                    color: action === 'hide' ? 0xe74c3c : 0x2ecc71,
                    fields: [
                        {
                            name: 'Item ID',
                            value: itemId,
                            inline: true,
                        },
                        {
                            name: 'Title',
                            value: itemTitle,
                            inline: true,
                        },
                        {
                            name: 'Action',
                            value:
                                action === 'hide' ? '🔴 Hidden' : '🟢 Unhidden',
                            inline: true,
                        },
                        {
                            name: 'Performed By',
                            value: `<@${performedByDiscordId}>`,
                            inline: true,
                        },
                    ],
                    timestamp: new Date().toISOString(),
                    footer: { text: `${config.NODE_ENV} | ReUseVU` },
                };

                await sendDiscordWebhook(config.DISCORD_WEBHOOK_2, {
                    embeds: [embed],
                });
            }

            return {
                success: true,
                action,
                itemId,
                auditId,
            };
        }

        // Handle user moderation actions (ban/unban)
        if (!targetUserId) {
            throw new Error('targetUserId required for ban/unban actions');
        }

        // Log audit entry to moderation_audits collection
        const auditEntry = {
            auditId,
            targetUserId,
            performedByDiscordId,
            action,
            guildId,
            messageLink,
            reason,
            createdAt: new Date(),
        };

        await db.collection('moderation_audits').insertOne(auditEntry);

        // Get user details
        const user = await db.collection('users').findOne(
            { firebaseUid: targetUserId },
            {
                projection: {
                    firebaseUid: 1,
                    vanderbiltEmail: 1,
                    gmail: 1,
                    name: 1,
                    banned: 1,
                },
            }
        );

        // Apply action
        if (action === 'ban') {
            // Ban in Firebase
            if (config.NODE_ENV === 'production') {
                // Note: Firebase Admin SDK should be available via fastify.firebaseAdmin
                // but we don't have access to it in the worker context
                // The ban/unban via Discord button should use the moderation queue
                // which is processed here, but the actual Firebase update happens
                // in the route handler before queuing
            }

            await db.collection('users').updateOne(
                { firebaseUid: targetUserId },
                {
                    $set: {
                        banned: true,
                        bannedAt: new Date(),
                        bannedByDiscordId: performedByDiscordId,
                        bannedReason: reason || 'discord_moderation',
                    },
                }
            );

            jobLogger.info(`User ${targetUserId} banned`);
        } else if (action === 'unban') {
            await db.collection('users').updateOne(
                { firebaseUid: targetUserId },
                {
                    $set: {
                        banned: false,
                        unbannedAt: new Date(),
                        unbannedByDiscordId: performedByDiscordId,
                    },
                    $unset: {
                        bannedReason: '',
                    },
                }
            );

            jobLogger.info(`User ${targetUserId} unbanned`);
        }

        // Send confirmation to Discord
        if (config.DISCORD_WEBHOOK_1) {
            const userName = user?.name || 'Unknown';
            const userEmail = user?.vanderbiltEmail || user?.gmail || 'N/A';

            const embed: DiscordEmbed = {
                title: `👤 User ${action === 'ban' ? 'Banned' : 'Unbanned'}`,
                color: action === 'ban' ? 0xe74c3c : 0x2ecc71,
                fields: [
                    {
                        name: 'Firebase UID',
                        value: targetUserId,
                        inline: true,
                    },
                    {
                        name: 'Email',
                        value: userEmail,
                        inline: true,
                    },
                    {
                        name: 'Name',
                        value: userName,
                        inline: true,
                    },
                    {
                        name: 'Action',
                        value: action === 'ban' ? '🔴 Banned' : '🟢 Unbanned',
                        inline: true,
                    },
                    {
                        name: 'Performed By',
                        value: `<@${performedByDiscordId}>`,
                        inline: true,
                    },
                ],
                timestamp: new Date().toISOString(),
                footer: { text: `${config.NODE_ENV} | ReUseVU` },
            };

            await sendDiscordWebhook(config.DISCORD_WEBHOOK_1, {
                embeds: [embed],
            });
        }

        return {
            success: true,
            action,
            targetUserId,
            auditId,
        };
    } catch (error) {
        jobLogger.error({ error }, `Failed to process moderation job`);
        throw error;
    }
}

/**
 * Create Discord notification worker
 */
export function createDiscordNotificationWorker(
    config: DiscordWorkerConfig
): Worker<DiscordJobData, DiscordNotificationResult> {
    const { db, redisConnection, logger, concurrency = 2 } = config;

    const worker = new Worker<DiscordJobData, DiscordNotificationResult>(
        DISCORD_QUEUE_NAMES.NOTIFICATIONS,
        async (job) => processDiscordJob(job, db, logger),
        {
            connection: redisConnection,
            concurrency,
            limiter: {
                max: 25, // Max 25 requests
                duration: 60000, // Per 60 seconds (discord 30/min)
            },
        }
    );

    worker.on('completed', (job, result) => {
        logger.info(
            { job_id: job.id, result },
            'Discord notification completed'
        );
    });

    worker.on('failed', (job, err) => {
        logger.error(
            { job_id: job?.id, error: err.message },
            'Discord notification failed'
        );
    });

    return worker;
}

/**
 * Create Discord moderation worker
 */
export function createDiscordModerationWorker(
    config: DiscordWorkerConfig
): Worker<DiscordModerationJobData, DiscordModerationResult> {
    const { db, redisConnection, logger, concurrency = 3 } = config;

    const worker = new Worker<
        DiscordModerationJobData,
        DiscordModerationResult
    >(
        DISCORD_QUEUE_NAMES.MODERATION,
        async (job) => processDiscordModerationJob(job, db, logger),
        {
            connection: redisConnection,
            concurrency,
            limiter: {
                max: 20, // Max 20 requests
                duration: 60000, // Per 60 seconds
            },
        }
    );

    worker.on('completed', (job, result) => {
        logger.info({ job_id: job.id, result }, 'Discord moderation completed');
    });

    worker.on('failed', (job, err) => {
        logger.error(
            { job_id: job?.id, error: err.message },
            'Discord moderation failed'
        );
    });

    return worker;
}
