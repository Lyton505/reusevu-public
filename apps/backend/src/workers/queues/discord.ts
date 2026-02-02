/**
 * Discord Queue Definitions
 *
 * BullMQ queues for Discord notifications and moderation actions.
 */

import { Queue } from 'bullmq';
import type {
    DiscordJobData,
    DiscordModerationJobData,
} from '../../types/discord.js';

// Queue names
export const DISCORD_QUEUE_NAMES = {
    NOTIFICATIONS: 'discord.notifications',
    MODERATION: 'discord.moderation',
} as const;

/**
 * Discord Notifications Queue
 * General notifications: login, verification, listings
 */
export class DiscordNotificationsQueue {
    private queue: Queue<DiscordJobData>;

    constructor(redisUrl: string) {
        this.queue = new Queue<DiscordJobData>(
            DISCORD_QUEUE_NAMES.NOTIFICATIONS,
            {
                connection: {
                    host: new URL(redisUrl).hostname,
                    port: parseInt(new URL(redisUrl).port || '6379'),
                    maxRetriesPerRequest: null,
                },
                defaultJobOptions: {
                    attempts: 3,
                    backoff: {
                        type: 'exponential',
                        delay: 1000,
                    },
                    removeOnComplete: {
                        count: 100,
                        age: 86400,
                    },
                    removeOnFail: {
                        count: 500,
                    },
                },
            }
        );
    }

    async add(
        jobName: string,
        data: DiscordJobData,
        opts?: { jobId?: string }
    ): Promise<void> {
        await this.queue.add(jobName, data, opts);
    }

    getQueue(): Queue<DiscordJobData> {
        return this.queue;
    }

    async close(): Promise<void> {
        await this.queue.close();
    }
}

/**
 * Discord Moderation Queue
 * Moderation actions: ban/unban with audit logging
 */
export class DiscordModerationQueue {
    private queue: Queue<DiscordModerationJobData>;

    constructor(redisUrl: string) {
        this.queue = new Queue<DiscordModerationJobData>(
            DISCORD_QUEUE_NAMES.MODERATION,
            {
                connection: {
                    host: new URL(redisUrl).hostname,
                    port: parseInt(new URL(redisUrl).port || '6379'),
                    maxRetriesPerRequest: null,
                },
                defaultJobOptions: {
                    attempts: 3,
                    backoff: {
                        type: 'exponential',
                        delay: 1000,
                    },
                    removeOnComplete: {
                        count: 100,
                        age: 86400,
                    },
                    removeOnFail: {
                        count: 500,
                    },
                },
            }
        );
    }

    async add(
        jobName: string,
        data: DiscordModerationJobData,
        opts?: { jobId?: string }
    ): Promise<void> {
        await this.queue.add(jobName, data, opts);
    }

    getQueue(): Queue<DiscordModerationJobData> {
        return this.queue;
    }

    async close(): Promise<void> {
        await this.queue.close();
    }
}

/**
 * Queue Manager for centralized access
 */
export class DiscordQueueManager {
    public notifications: DiscordNotificationsQueue;
    public moderation: DiscordModerationQueue;

    constructor(redisUrl: string) {
        this.notifications = new DiscordNotificationsQueue(redisUrl);
        this.moderation = new DiscordModerationQueue(redisUrl);
    }

    async closeAll(): Promise<void> {
        await this.notifications.close();
        await this.moderation.close();
    }
}
