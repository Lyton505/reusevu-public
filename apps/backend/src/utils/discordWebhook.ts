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
