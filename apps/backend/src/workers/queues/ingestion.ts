/**
 * BullMQ Queue Definitions for Ingestion Pipeline
 *
 * Defines the queue for processing archived GroupMe messages into marketplace listings.
 */

import { Queue } from 'bullmq';
import type {
    IngestionJobPayload,
    CombinedIngestionJobPayload,
} from '../../types/ingestion.js';
import type { ArchivedMessagesCollection } from '../../types/groupme.js';
import type { DirectListingJobPayload } from '@reusevu/shared-types';
import { getRedisConnection, closeRedisConnection } from './groupme.js';

// ==================== Queue Names ====================

export const INGESTION_QUEUE_NAMES = {
    LISTINGS: 'groupme.ingestion.listings',
} as const;

// ==================== Queue Definitions ====================

/**
 * Queue for processing archived messages into marketplace listings
 * Each job processes a single message through:
 * 1. Load from MongoDB
 * 2. AWS Rekognition moderation (if text+images)
 * 3. LLM classification
 * 4. Write to appropriate collection
 */
export class IngestionListingsQueue {
    private queue: Queue<CombinedIngestionJobPayload>;

    constructor(redisUrl: string) {
        const connection = getRedisConnection(redisUrl);

        this.queue = new Queue<CombinedIngestionJobPayload>(
            INGESTION_QUEUE_NAMES.LISTINGS,
            {
                connection,
                defaultJobOptions: {
                    attempts: 5,
                    backoff: {
                        type: 'exponential',
                        delay: 5000, // Start with 5 second delay (5s, 10s, 20s, 40s, 80s)
                    },
                    removeOnComplete: {
                        count: 1000, // Keep last 1000 completed jobs
                        age: 7 * 24 * 3600, // Keep for 7 days
                    },
                    removeOnFail: {
                        count: 5000, // Keep more failed jobs for debugging
                    },
                },
            }
        );
    }

    /**
     * Enqueue a message for ingestion processing
     * @param groupId - GroupMe group ID
     * @param messageId - Message ID (ArchiveItem._id)
     * @param archiveCollection - Which archive collection the message is in
     */
    async add(
        groupId: string,
        messageId: string,
        archiveCollection: ArchivedMessagesCollection
    ) {
        // Deterministic job ID prevents duplicate jobs for same message
        const jobId = `${groupId}-${messageId}`;

        return this.queue.add(
            `ingestion-${jobId}`,
            {
                group_id: groupId,
                message_id: messageId,
                archive_collection: archiveCollection,
            },
            { jobId }
        );
    }

    /**
     * Enqueue multiple messages for ingestion
     * @param items - Array of items to enqueue
     */
    async addBulk(
        items: Array<{
            groupId: string;
            messageId: string;
            archiveCollection: ArchivedMessagesCollection;
        }>
    ) {
        const jobs = items.map((item) => {
            // Use hyphens instead of colons in job ID (BullMQ restriction)
            const jobId = `${item.groupId}-${item.messageId}`;

            return {
                name: `ingestion-${jobId}`,
                data: {
                    group_id: item.groupId,
                    message_id: item.messageId,
                    archive_collection: item.archiveCollection,
                },
                opts: {
                    jobId,
                },
            };
        });

        return this.queue.addBulk(jobs);
    }

    /**
     * Enqueue a direct listing for processing
     * @param jobName - Unique job name
     * @param payload - Direct listing job payload
     * @param opts - Job options (including jobId)
     */
    async addDirectListing(
        jobName: string,
        payload: DirectListingJobPayload,
        opts?: { jobId?: string }
    ) {
        return this.queue.add(jobName, payload, opts);
    }

    /**
     * Get the underlying BullMQ queue (for BullBoard integration)
     */
    getQueue(): Queue<CombinedIngestionJobPayload> {
        return this.queue;
    }

    /**
     * Close the queue
     */
    async close(): Promise<void> {
        await this.queue.close();
    }

    /**
     * Pause the queue
     */
    async pause(): Promise<void> {
        await this.queue.pause();
    }

    /**
     * Resume the queue
     */
    async resume(): Promise<void> {
        await this.queue.resume();
    }

    /**
     * Get queue statistics
     */
    async getStats() {
        return this.queue.getJobCounts();
    }

    /**
     * Drain the queue (remove all jobs)
     */
    async drain(): Promise<void> {
        await this.queue.drain();
    }
}

// ==================== Queue Manager ====================

/**
 * Manages ingestion queues
 * Provides centralized access and lifecycle management
 */
export class IngestionQueueManager {
    public listings: IngestionListingsQueue;
    private redisUrl: string;

    constructor(redisUrl: string) {
        this.redisUrl = redisUrl;
        this.listings = new IngestionListingsQueue(redisUrl);
    }

    /**
     * Close all queues and Redis connection
     */
    async closeAll(): Promise<void> {
        await this.listings.close();
        await closeRedisConnection();
    }

    /**
     * Pause all queues
     */
    async pauseAll(): Promise<void> {
        await this.listings.pause();
    }

    /**
     * Resume all queues
     */
    async resumeAll(): Promise<void> {
        await this.listings.resume();
    }

    /**
     * Get status of all queues
     */
    async getStatus() {
        const listingsStats = await this.listings.getStats();

        return {
            listings: listingsStats,
        };
    }
}
