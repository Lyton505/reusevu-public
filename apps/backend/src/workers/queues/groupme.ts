/**
 * BullMQ Queue Definitions for GroupMe Backfill
 *
 * Defines three queues for orchestrating GroupMe data backfill:
 * 1. groupme.backfill.groups - Fetch and store group metadata
 * 2. groupme.backfill.messages - Fetch and store messages with pagination
 * 3. groupme.backfill.members - Fetch and store group members
 */

import { Queue } from 'bullmq';
import Redis from 'ioredis';
import type {
    BackfillGroupJobPayload,
    BackfillMessagesJobPayload,
    BackfillMembersJobPayload,
} from '../../types/groupme.js';

// ==================== Queue Names ====================

export const QUEUE_NAMES = {
    GROUPS: 'groupme.backfill.groups',
    MESSAGES: 'groupme.backfill.messages',
    MEMBERS: 'groupme.backfill.members',
    POLLING: 'groupme.polling',
} as const;

// ==================== Redis Connection ====================

let redisConnection: Redis | null = null;

/**
 * Gets or creates a shared Redis connection for all queues
 * @param redisUrl - Redis connection URL (e.g., redis://localhost:6379)
 * @returns Redis connection instance
 */
export function getRedisConnection(redisUrl: string): Redis {
    if (!redisConnection) {
        redisConnection = new Redis(redisUrl, {
            maxRetriesPerRequest: null, // Required for BullMQ
            retryStrategy: (times: number) => {
                const delay = Math.min(times * 50, 2000);
                return delay;
            },
        });

        redisConnection.on('error', (err) => {
            console.error('Redis connection error:', err);
        });

        redisConnection.on('connect', () => {
            console.log('✅ Redis connected successfully');
        });
    }

    return redisConnection;
}

/**
 * Closes the shared Redis connection
 */
export async function closeRedisConnection(): Promise<void> {
    if (redisConnection) {
        await redisConnection.quit();
        redisConnection = null;
    }
}

// ==================== Queue Definitions ====================

/**
 * Queue for backfilling group metadata
 * One job per group to fetch and store group info
 */
export class GroupsBackfillQueue {
    private queue: Queue<BackfillGroupJobPayload>;

    constructor(redisUrl: string) {
        const connection = getRedisConnection(redisUrl);

        this.queue = new Queue<BackfillGroupJobPayload>(QUEUE_NAMES.GROUPS, {
            connection,
            defaultJobOptions: {
                attempts: 3,
                backoff: {
                    type: 'exponential',
                    delay: 5000, // Start with 5 second delay
                },
                removeOnComplete: {
                    count: 100, // Keep last 100 completed jobs
                    age: 24 * 3600, // Keep for 24 hours
                },
                removeOnFail: {
                    count: 500, // Keep last 500 failed jobs
                },
            },
        });
    }

    /**
     * Enqueue a group backfill job
     * @param groupId - GroupMe group ID to backfill
     * @param messageLimit - Maximum number of messages to fetch (default: 1000)
     */
    async add(groupId: string, messageLimit: number = 1000) {
        return this.queue.add(
            `backfill-group-${groupId}`,
            { group_id: groupId, message_limit: messageLimit },
            {
                jobId: `group-${groupId}`, // Prevent duplicate jobs for same group
            }
        );
    }

    getQueue(): Queue<BackfillGroupJobPayload> {
        return this.queue;
    }

    async close(): Promise<void> {
        await this.queue.close();
    }
}

/**
 * Queue for backfilling messages with pagination support
 * Multiple jobs per group for paginated message fetching
 */
export class MessagesBackfillQueue {
    private queue: Queue<BackfillMessagesJobPayload>;

    constructor(redisUrl: string) {
        const connection = getRedisConnection(redisUrl);

        this.queue = new Queue<BackfillMessagesJobPayload>(
            QUEUE_NAMES.MESSAGES,
            {
                connection,
                defaultJobOptions: {
                    attempts: 5, // More attempts for message fetching
                    backoff: {
                        type: 'exponential',
                        delay: 3000,
                    },
                    removeOnComplete: {
                        count: 500,
                        age: 24 * 3600,
                    },
                    removeOnFail: {
                        count: 1000,
                    },
                },
            }
        );
    }

    /**
     * Enqueue a messages backfill job
     * @param groupId - GroupMe group ID
     * @param beforeId - Pagination cursor (null for first page)
     * @param messageLimit - Total message limit for this group
     * @param messagesFetchedSoFar - Running count of messages fetched
     */
    async add(
        groupId: string,
        beforeId: string | null = null,
        messageLimit: number = 1000,
        messagesFetchedSoFar: number = 0
    ) {
        const jobId = beforeId
            ? `messages-${groupId}-${beforeId}`
            : `messages-${groupId}-initial`;

        return this.queue.add(
            `backfill-messages-${groupId}`,
            {
                group_id: groupId,
                before_id: beforeId,
                message_limit: messageLimit,
                messages_fetched_so_far: messagesFetchedSoFar,
            },
            { jobId }
        );
    }

    getQueue(): Queue<BackfillMessagesJobPayload> {
        return this.queue;
    }

    async close(): Promise<void> {
        await this.queue.close();
    }
}

/**
 * Queue for backfilling group members
 * One job per group to fetch and store all members
 */
export class MembersBackfillQueue {
    private queue: Queue<BackfillMembersJobPayload>;

    constructor(redisUrl: string) {
        const connection = getRedisConnection(redisUrl);

        this.queue = new Queue<BackfillMembersJobPayload>(QUEUE_NAMES.MEMBERS, {
            connection,
            defaultJobOptions: {
                attempts: 3,
                backoff: {
                    type: 'exponential',
                    delay: 5000,
                },
                removeOnComplete: {
                    count: 100,
                    age: 24 * 3600,
                },
                removeOnFail: {
                    count: 500,
                },
            },
        });
    }

    /**
     * Enqueue a members backfill job
     * @param groupId - GroupMe group ID
     */
    async add(groupId: string) {
        return this.queue.add(
            `backfill-members-${groupId}`,
            { group_id: groupId },
            {
                jobId: `members-${groupId}`, // Prevent duplicate jobs
            }
        );
    }

    getQueue(): Queue<BackfillMembersJobPayload> {
        return this.queue;
    }

    async close(): Promise<void> {
        await this.queue.close();
    }
}

/**
 * Queue for polling new messages from GroupMe
 * Continuously monitors groups for new messages using after_id
 */
export class PollingQueue {
    private queue: Queue<{ group_id: string; after_id: string }>;

    constructor(redisUrl: string) {
        const connection = getRedisConnection(redisUrl);

        this.queue = new Queue<{ group_id: string; after_id: string }>(
            QUEUE_NAMES.POLLING,
            {
                connection,
                defaultJobOptions: {
                    attempts: 5,
                    backoff: {
                        type: 'exponential',
                        delay: 2000,
                    },
                    removeOnComplete: {
                        count: 1000,
                        age: 24 * 3600,
                    },
                    removeOnFail: {
                        count: 100,
                    },
                },
            }
        );
    }

    /**
     * Enqueue a polling job for a group
     * @param groupId - GroupMe group ID
     * @param afterId - Last known message ID to poll after
     * @param delayMs - Delay before the job becomes runnable. Preferred over
     *   sleeping inside the worker, which would hold a concurrency slot and
     *   serialize polling across groups.
     */
    async add(groupId: string, afterId: string, delayMs: number = 0) {
        return this.queue.add(
            `poll-${groupId}`,
            { group_id: groupId, after_id: afterId },
            {
                jobId: `poll-${groupId}-${Date.now()}`, // Allow multiple jobs per group
                delay: delayMs,
            }
        );
    }

    getQueue(): Queue<{ group_id: string; after_id: string }> {
        return this.queue;
    }

    async close(): Promise<void> {
        await this.queue.close();
    }
}

// ==================== Queue Manager ====================

/**
 * Manages all GroupMe backfill queues
 * Provides centralized access and lifecycle management
 */
export class GroupMeQueueManager {
    public groups: GroupsBackfillQueue;
    public messages: MessagesBackfillQueue;
    public members: MembersBackfillQueue;
    public polling: PollingQueue;

    constructor(redisUrl: string) {
        this.groups = new GroupsBackfillQueue(redisUrl);
        this.messages = new MessagesBackfillQueue(redisUrl);
        this.members = new MembersBackfillQueue(redisUrl);
        this.polling = new PollingQueue(redisUrl);
    }

    /**
     * Close all queues and Redis connection
     */
    async closeAll(): Promise<void> {
        await Promise.all([
            this.groups.close(),
            this.messages.close(),
            this.members.close(),
            this.polling.close(),
        ]);
        await closeRedisConnection();
    }

    /**
     * Pause all queues (useful for maintenance)
     */
    async pauseAll(): Promise<void> {
        await Promise.all([
            this.groups.getQueue().pause(),
            this.messages.getQueue().pause(),
            this.members.getQueue().pause(),
            this.polling.getQueue().pause(),
        ]);
    }

    /**
     * Resume all queues
     */
    async resumeAll(): Promise<void> {
        await Promise.all([
            this.groups.getQueue().resume(),
            this.messages.getQueue().resume(),
            this.members.getQueue().resume(),
            this.polling.getQueue().resume(),
        ]);
    }

    /**
     * Get status of all queues
     */
    async getStatus() {
        const [groupsStats, messagesStats, membersStats, pollingStats] =
            await Promise.all([
                this.groups.getQueue().getJobCounts(),
                this.messages.getQueue().getJobCounts(),
                this.members.getQueue().getJobCounts(),
                this.polling.getQueue().getJobCounts(),
            ]);

        return {
            groups: groupsStats,
            messages: messagesStats,
            members: membersStats,
            polling: pollingStats,
        };
    }
}
