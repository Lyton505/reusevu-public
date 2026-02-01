/**
 * Search Index Queue Definitions
 *
 * BullMQ queues for managing search index operations:
 * 1. search.index.upsert - Incremental updates (add/update documents)
 * 2. search.index.delete - Document deletions
 * 3. search.index.full-reindex - Periodic full reindex jobs
 */

import { Queue } from 'bullmq';
import { getRedisConnection, closeRedisConnection } from './groupme.js';
import {
    SEARCH_QUEUE_NAMES,
    type SearchIndexJobPayload,
    type SearchDeleteJobPayload,
    type FullReindexJobPayload,
} from '../../services/searchConfig.js';

// ==================== Queue Definitions ====================

/**
 * Queue for upserting (adding/updating) documents to search index
 * Idempotent operations - safe to retry
 */
export class SearchIndexUpsertQueue {
    private queue: Queue<SearchIndexJobPayload>;

    constructor(redisUrl: string) {
        const connection = getRedisConnection(redisUrl);

        this.queue = new Queue<SearchIndexJobPayload>(
            SEARCH_QUEUE_NAMES.UPSERT,
            {
                connection,
                defaultJobOptions: {
                    attempts: 5,
                    backoff: {
                        type: 'exponential',
                        delay: 5000, // Start with 5 second delay
                    },
                    removeOnComplete: {
                        count: 1000,
                        age: 24 * 3600, // Keep for 24 hours
                    },
                    removeOnFail: {
                        count: 500,
                    },
                },
            }
        );
    }

    /**
     * Enqueue a document upsert job
     * @param listingId - Unique listing identifier
     * @param listingData - Search document data (omit for delete-only operations)
     */
    async add(
        listingId: string,
        listingData?: SearchIndexJobPayload['listingData']
    ) {
        return this.queue.add(
            `upsert-${listingId}`,
            { listingId, listingData },
            {
                jobId: `upsert-${listingId}-${Date.now()}`,
            }
        );
    }

    getQueue(): Queue<SearchIndexJobPayload> {
        return this.queue;
    }

    async close(): Promise<void> {
        await this.queue.close();
    }
}

/**
 * Queue for deleting documents from search index
 */
export class SearchIndexDeleteQueue {
    private queue: Queue<SearchDeleteJobPayload>;

    constructor(redisUrl: string) {
        const connection = getRedisConnection(redisUrl);

        this.queue = new Queue<SearchDeleteJobPayload>(
            SEARCH_QUEUE_NAMES.DELETE,
            {
                connection,
                defaultJobOptions: {
                    attempts: 3,
                    backoff: {
                        type: 'exponential',
                        delay: 3000,
                    },
                    removeOnComplete: {
                        count: 500,
                        age: 24 * 3600,
                    },
                    removeOnFail: {
                        count: 200,
                    },
                },
            }
        );
    }

    /**
     * Enqueue a document deletion job
     * @param listingId - Unique listing identifier to delete
     */
    async add(listingId: string) {
        return this.queue.add(
            `delete-${listingId}`,
            { listingId },
            {
                jobId: `delete-${listingId}-${Date.now()}`,
            }
        );
    }

    getQueue(): Queue<SearchDeleteJobPayload> {
        return this.queue;
    }

    async close(): Promise<void> {
        await this.queue.close();
    }
}

/**
 * Queue for full reindex operations
 * Used for nightly reindex or on-demand rebuilds
 */
export class SearchFullReindexQueue {
    private queue: Queue<FullReindexJobPayload>;

    constructor(redisUrl: string) {
        const connection = getRedisConnection(redisUrl);

        this.queue = new Queue<FullReindexJobPayload>(
            SEARCH_QUEUE_NAMES.FULL_REINDEX,
            {
                connection,
                defaultJobOptions: {
                    attempts: 2,
                    backoff: {
                        type: 'exponential',
                        delay: 10000,
                    },
                    removeOnComplete: {
                        count: 10,
                        age: 7 * 24 * 3600, // Keep for 7 days
                    },
                    removeOnFail: {
                        count: 10,
                    },
                },
            }
        );
    }

    /**
     * Enqueue a full reindex job
     * @param options - Optional configuration for the reindex
     */
    async add(options?: FullReindexJobPayload) {
        return this.queue.add('full-reindex', options || {}, {
            jobId: `full-reindex-${Date.now()}`,
        });
    }

    getQueue(): Queue<FullReindexJobPayload> {
        return this.queue;
    }

    async close(): Promise<void> {
        await this.queue.close();
    }
}

// ==================== Queue Manager ====================

/**
 * Manages all search index queues
 * Provides centralized access and lifecycle management
 */
export class SearchQueueManager {
    public upsert: SearchIndexUpsertQueue;
    public delete: SearchIndexDeleteQueue;
    public fullReindex: SearchFullReindexQueue;

    constructor(redisUrl: string) {
        this.upsert = new SearchIndexUpsertQueue(redisUrl);
        this.delete = new SearchIndexDeleteQueue(redisUrl);
        this.fullReindex = new SearchFullReindexQueue(redisUrl);
    }

    /**
     * Close all queues
     */
    async closeAll(): Promise<void> {
        await Promise.all([
            this.upsert.close(),
            this.delete.close(),
            this.fullReindex.close(),
        ]);
    }

    /**
     * Pause all queues (useful for maintenance)
     */
    async pauseAll(): Promise<void> {
        await Promise.all([
            this.upsert.getQueue().pause(),
            this.delete.getQueue().pause(),
            this.fullReindex.getQueue().pause(),
        ]);
    }

    /**
     * Resume all queues
     */
    async resumeAll(): Promise<void> {
        await Promise.all([
            this.upsert.getQueue().resume(),
            this.delete.getQueue().resume(),
            this.fullReindex.getQueue().resume(),
        ]);
    }

    /**
     * Get status of all queues
     */
    async getStatus() {
        const [upsertStats, deleteStats, reindexStats] = await Promise.all([
            this.upsert.getQueue().getJobCounts(),
            this.delete.getQueue().getJobCounts(),
            this.fullReindex.getQueue().getJobCounts(),
        ]);

        return {
            upsert: upsertStats,
            delete: deleteStats,
            fullReindex: reindexStats,
        };
    }
}

export { closeRedisConnection, SEARCH_QUEUE_NAMES };
