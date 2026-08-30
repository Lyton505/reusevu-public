/**
 * Discord Webhook Utility
 *
 * Fire-and-forget utility to enqueue Discord notifications.
 * Used throughout the app to send non-blocking notifications.
 */

import type { DiscordSeverity, DiscordWebhookType } from '../types/discord.js';
import { DiscordQueueManager } from '../workers/queues/discord.js';
import { config } from '../config/env.js';

// Singleton queue manager
let discordQueueManager: DiscordQueueManager | null = null;

function getQueueManager(): DiscordQueueManager | null {
    if (!discordQueueManager && config.REDIS_URL) {
        discordQueueManager = new DiscordQueueManager(config.REDIS_URL);
    }
    return discordQueueManager;
}

/**
 * Send a Discord notification (fire-and-forget)
 * @param event - Event name (e.g., 'user.login', 'listing.created')
 * @param severity - Severity level (info, warn, critical)
 * @param webhook - Which webhook to use (webhook_1 for user events, webhook_2 for listings, webhook_3 for logins)
 * @param data - Event data to include in the notification
 */
export function notifyDiscord(
    event: string,
    severity: DiscordSeverity,
    webhook: DiscordWebhookType,
    data: Record<string, any>
): void {
    const manager = getQueueManager();
    if (!manager) {
        console.warn('[Discord] Queue manager not initialized');
        return;
    }

    const webhookUrl =
        webhook === 'webhook_1'
            ? config.DISCORD_WEBHOOK_1
            : webhook === 'webhook_2'
              ? config.DISCORD_WEBHOOK_2
              : config.DISCORD_WEBHOOK_3;
    if (!webhookUrl) {
        console.warn(`[Discord] Webhook ${webhook} not configured`);
        return;
    }

    const jobData = {
        event,
        severity,
        timestamp: new Date().toISOString(),
        environment: config.NODE_ENV,
        webhook,
        data,
    };

    // Fire and forget - don't await
    manager.notifications.add(`discord-${event}`, jobData).catch((error) => {
        console.error('[Discord] Failed to enqueue notification:', error);
    });
}

/**
 * Convenience functions for common events
 */

export function notifyGeneralEvent(email: string, firebaseUid: string): void {
    notifyDiscord('general.event', 'info', 'webhook_1', {
        email,
        firebaseUid,
    });
}

export function notifyUserLogin(email: string, firebaseUid: string): void {
    notifyDiscord('user.login', 'info', 'webhook_3', {
        email,
        firebaseUid,
    });
}

export function notifyVerificationRequested(email: string, ip?: string): void {
    notifyDiscord('user.verification.requested', 'info', 'webhook_1', {
        email,
        ip,
    });
}

export function notifyVerificationEmailAccepted(email: string): void {
    notifyDiscord('email.verification.accepted', 'info', 'webhook_1', {
        email,
        provider: 'zeptomail',
    });
}

export function notifyVerificationEmailFailed(email: string): void {
    notifyDiscord('email.verification.failed', 'critical', 'webhook_1', {
        email,
        provider: 'zeptomail',
    });
}

export function notifyVerificationSuccess(
    email: string,
    firebaseUid: string,
    name?: string
): void {
    notifyDiscord('user.verification.success', 'info', 'webhook_1', {
        email,
        firebaseUid,
        name,
    });
}

export function notifyVerificationFailed(
    email: string,
    attemptsLeft: number
): void {
    notifyDiscord('user.verification.failed', 'warn', 'webhook_1', {
        email,
        attemptsLeft,
    });
}

export function notifyVerificationExhausted(email: string): void {
    notifyDiscord('user.verification.exhausted', 'critical', 'webhook_1', {
        email,
    });
}

export function notifyUserBanned(
    firebaseUid: string,
    bannedBy: string,
    reason?: string
): void {
    notifyDiscord('user.banned', 'critical', 'webhook_1', {
        firebaseUid,
        bannedBy,
        reason,
    });
}

export function notifyUserUnbanned(
    firebaseUid: string,
    unbannedBy: string
): void {
    notifyDiscord('user.unbanned', 'info', 'webhook_1', {
        firebaseUid,
        unbannedBy,
    });
}

export function notifyListingCreated(
    listingId: string,
    title: string,
    userName: string,
    groupId: string,
    images?: string[]
): void {
    notifyDiscord('listing.created', 'info', 'webhook_2', {
        listingId,
        title,
        userName,
        groupId,
        image_urls: images,
    });
}

export function notifyRekognitionRejected(
    messageId: string,
    groupId: string,
    text: string,
    imageUrls: string[],
    labels: string[]
): void {
    notifyDiscord('content.rekognition.rejected', 'critical', 'webhook_1', {
        messageId,
        groupId,
        text: text.substring(0, 200), // Truncate text
        image_urls: imageUrls,
        moderationLabels: labels,
    });
}

// Rate limiting for GroupMe 401 notifications
const lastGroupMe401Notification: Map<string, number> = new Map();
const GROUPME_401_NOTIFICATION_COOLDOWN = 10 * 60 * 1000; // 10 minutes

/**
 * Notify Discord when GroupMe API returns a 401 error (token invalid/expired)
 * Rate limited to once every 10 minutes per group to avoid flooding Discord.
 * @param groupId - The GroupMe group ID that was being polled
 * @param afterId - The message ID that was being used as the cursor
 * @param errorMessage - The error message from the API
 */
export function notifyGroupMe401Error(
    groupId: string,
    afterId: string,
    errorMessage: string
): void {
    const now = Date.now();
    const lastNotification = lastGroupMe401Notification.get(groupId) || 0;

    // Check if we're still in cooldown period
    if (now - lastNotification < GROUPME_401_NOTIFICATION_COOLDOWN) {
        console.warn(
            `[Discord] Skipping GroupMe 401 notification for group ${groupId} (cooldown active)`
        );
        return;
    }

    // Update last notification time
    lastGroupMe401Notification.set(groupId, now);

    notifyDiscord('groupme.api.401', 'critical', 'webhook_1', {
        groupId,
        afterId,
        errorMessage,
        message:
            'GroupMe API returned 401 Unauthorized. Token may be invalid or expired. Polling has stopped.',
    });
}
