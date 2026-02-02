/**
 * Discord Notification Types
 *
 * Type definitions for Discord notification job payloads and related structures.
 */

export type DiscordSeverity = 'info' | 'warn' | 'critical';

export type DiscordWebhookType = 'webhook_1' | 'webhook_2' | 'webhook_3';

export interface DiscordJobData {
    event: string;
    severity: DiscordSeverity;
    timestamp: string;
    environment: 'production' | 'staging' | 'development';
    webhook: DiscordWebhookType;
    data: Record<string, any>;
}

export interface DiscordModerationJobData {
    auditId: string;
    targetUserId?: string;
    itemId?: string;
    performedByDiscordId: string;
    action: 'ban' | 'unban' | 'hide' | 'unhide';
    guildId?: string;
    messageLink?: string;
    reason?: string;
    timestamp: string;
}

export interface DiscordNotificationResult {
    success: boolean;
    event?: string;
    reason?: string;
}

export interface DiscordModerationResult {
    success: boolean;
    action?: 'ban' | 'unban' | 'hide' | 'unhide';
    targetUserId?: string;
    itemId?: string;
    auditId?: string;
}

export interface DiscordEmbed {
    title: string;
    color: number;
    fields: Array<{ name: string; value: string; inline?: boolean }>;
    timestamp: string;
    footer: { text: string };
    image?: { url: string };
    thumbnail?: { url: string };
}

export interface DiscordButton {
    type: 2;
    style: 1 | 2 | 3 | 4 | 5;
    label: string;
    custom_id?: string;
    url?: string;
}

export interface DiscordActionRow {
    type: 1;
    components: DiscordButton[];
}

export interface DiscordWebhookPayload {
    embeds: DiscordEmbed[];
    components?: DiscordActionRow[];
}

export interface DiscordInteractionBody {
    id: string;
    application_id: string;
    type: number;
    data?: {
        custom_id: string;
        component_type: number;
    };
    guild_id?: string;
    channel_id?: string;
    member?: {
        user: {
            id: string;
            username: string;
            discriminator?: string;
            global_name?: string;
        };
        roles: string[];
    };
    user?: {
        id: string;
        username: string;
        discriminator?: string;
        global_name?: string;
    };
    token: string;
    message?: {
        id: string;
        channel_id: string;
    };
}
