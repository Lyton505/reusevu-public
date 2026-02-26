/**
 * Search Index Worker
 *
 * Processes search index operations from BullMQ queues:
 * - Upsert: Add or update documents in Meilisearch
 * - Delete: Remove documents from Meilisearch
 * - Full Reindex: Batch rebuild entire index
 *
 * Features:
 * - Rate limiting to protect Meilisearch
 * - Retry logic with exponential backoff
 * - Cache invalidation on successful updates
 * - Throttled batch processing for full reindex
 */

import { Worker, Job } from 'bullmq';
import type { Db, Document } from 'mongodb';
import type Redis from 'ioredis';
import type { Logger } from 'pino';

import { getListingsIndex } from '../services/meilisearch.js';
import {
    type SearchIndexJobPayload,
    type SearchDeleteJobPayload,
    type FullReindexJobPayload,
    transformListingForSearch,
} from '../services/searchConfig.js';
import { SEARCH_QUEUE_NAMES } from './queues/searchIndex.js';
import { invalidateCachePattern } from '../utils/redis.js';
import { config as envConfig } from '../config/env.js';

// ==================== Worker Configuration ====================

export interface SearchIndexWorkerConfig {
    db: Db;
    redisConnection: Redis;
    logger: Logger;
    concurrency?: number;
    limiterMax?: number;
    limiterDuration?: number;
}

// ==================== Helper Functions ====================

/**
 * Generate unique worker ID
 */
function generateWorkerId(): string {
    return `search-index-worker-${process.pid}-${Date.now()}`;
}

/**
 * Invalidate search cache after index updates
 */
async function invalidateSearchCache(logger: Logger): Promise<void> {
    try {
        await invalidateCachePattern('search:*');
        logger.debug('Invalidated search cache');
    } catch (error) {
        logger.warn({ error }, 'Failed to invalidate search cache');
    }
}

// ==================== Worker Factory ====================

/**
 * Creates and configures the search index worker
 * Handles upsert, delete, and full reindex operations
 */
export function createSearchIndexWorker(
    config: SearchIndexWorkerConfig
): Worker {
    const {
        db,
        redisConnection,
        logger,
        concurrency = envConfig.SEARCH_INDEX_WORKER_CONCURRENCY,
        limiterMax = envConfig.SEARCH_INDEX_RATE_LIMIT,
        limiterDuration = 60000, // 100 ops per minute
    } = config;

    const workerId = generateWorkerId();
    const listingsCollection = db.collection('listings');

    logger.info(
        {
            workerId,
            concurrency,
            limiterMax,
            limiterDuration,
        },
        'Creating search index worker'
    );

    const worker = new Worker(
        SEARCH_QUEUE_NAMES.UPSERT,
        async (
            job: Job<SearchIndexJobPayload>
        ): Promise<{ success: boolean; operation: string }> => {
            const { listingId, listingData } = job.data;

            const jobLogger = logger.child({
                job_id: job.id,
                listing_id: listingId,
                worker_id: workerId,
            });

            jobLogger.info('search_index_job_start');

            try {
                const index = getListingsIndex();

                // If listingData provided, use it directly
                // Otherwise, fetch from MongoDB
                let document = listingData;
                if (!document) {
                    jobLogger.info('fetching_listing_from_db');
                    const listing = await listingsCollection.findOne({
                        _id: listingId as any,
                    });

                    if (!listing) {
                        jobLogger.warn('listing_not_found_in_db');
                        return { success: false, operation: 'upsert' };
                    }

                    document = transformListingForSearch(listing as any);
                }

                // Add/update document in Meilisearch
                await index.addDocuments([document], { primaryKey: 'id' });

                jobLogger.info('document_upserted_to_meilisearch');

                // Invalidate cache
                await invalidateSearchCache(jobLogger);

                return { success: true, operation: 'upsert' };
            } catch (error) {
                jobLogger.error({ error }, 'search_index_job_failed');
                throw error; // Let BullMQ handle retry
            }
        },
        {
            connection: redisConnection,
            concurrency,
            limiter: {
                max: limiterMax,
                duration: limiterDuration,
            },
        }
    );

    // ==================== Event Handlers ====================

    worker.on('completed', (job, result) => {
        logger.info(
            {
                job_id: job.id,
                listing_id: job.data.listingId,
                result,
            },
            'search_index_job_completed'
        );
    });

    worker.on('failed', (job, err) => {
        logger.error(
            {
                job_id: job?.id,
                listing_id: job?.data?.listingId,
                error: err.message,
                attempts: job?.attemptsMade,
            },
            'search_index_job_failed'
        );
    });

    worker.on('error', (err) => {
        logger.error({ error: err.message }, 'search_index_worker_error');
    });

    return worker;
}

/**
 * Creates a worker for delete operations
 */
export function createSearchDeleteWorker(
    config: SearchIndexWorkerConfig
): Worker {
    const { redisConnection, logger, concurrency = 3 } = config;

    const workerId = generateWorkerId();

    logger.info({ workerId, concurrency }, 'Creating search delete worker');

    const worker = new Worker(
        SEARCH_QUEUE_NAMES.DELETE,
        async (
            job: Job<SearchDeleteJobPayload>
        ): Promise<{ success: boolean; operation: string }> => {
            const { listingId } = job.data;

            const jobLogger = logger.child({
                job_id: job.id,
                listing_id: listingId,
                worker_id: workerId,
            });

            try {
                const index = getListingsIndex();

                await index.deleteDocument(listingId);

                jobLogger.info('document_deleted_from_meilisearch');

                // Invalidate cache
                await invalidateSearchCache(jobLogger);

                return { success: true, operation: 'delete' };
            } catch (error) {
                jobLogger.error({ error }, 'search_delete_job_failed');
                throw error;
            }
        },
        {
            connection: redisConnection,
            concurrency,
        }
    );

    worker.on('completed', (job) => {
        logger.info(
            { job_id: job.id, listing_id: job.data.listingId },
            'search_delete_completed'
        );
    });

    worker.on('failed', (job, err) => {
        logger.error(
            { job_id: job?.id, error: err.message },
            'search_delete_failed'
        );
    });

    return worker;
}

/**
 * Creates a worker for full reindex operations
 */
export function createFullReindexWorker(
    config: SearchIndexWorkerConfig
): Worker {
    const {
        db,
        redisConnection,
        logger,
        concurrency = 1, // Single threaded for full reindex
    } = config;

    const workerId = generateWorkerId();
    const listingsCollection = db.collection('listings');

    logger.info({ workerId }, 'Creating full reindex worker');

    const worker = new Worker(
        SEARCH_QUEUE_NAMES.FULL_REINDEX,
        async (
            job: Job<FullReindexJobPayload>
        ): Promise<{ success: boolean; processed: number }> => {
            const batchSize = job.data.batchSize || 100;

            const jobLogger = logger.child({
                job_id: job.id,
                worker_id: workerId,
                batch_size: batchSize,
            });

            jobLogger.info('full_reindex_job_start');

            try {
                const index = getListingsIndex();
                let processed = 0;
                let hasMore = true;
                const lastId = job.data.startFrom;

                // Clear existing index
                jobLogger.info('clearing_existing_index');
                await index.deleteAllDocuments();

                // Process in batches using skip/limit pagination
                let skip = 0;
                while (hasMore) {
                    const listings = await listingsCollection
                        .find({} as any)
                        .sort({ _id: 1 })
                        .skip(skip)
                        .limit(batchSize)
                        .toArray();

                    if (listings.length === 0) {
                        hasMore = false;
                        break;
                    }

                    // Transform and batch upload
                    const documents = listings.map((l: any) =>
                        transformListingForSearch(l)
                    );
                    await index.addDocuments(documents, { primaryKey: 'id' });

                    processed += listings.length;
                    skip += batchSize;

                    await job.updateProgress(
                        Math.min((processed / 1000) * 100, 99)
                    ); // Estimate progress

                    jobLogger.info(
                        { processed, last_id: lastId },
                        'reindex_batch_processed'
                    );

                    // Small delay to prevent overwhelming Meilisearch
                    await new Promise((resolve) => setTimeout(resolve, 100));
                }

                await job.updateProgress(100);

                // Invalidate all search cache
                await invalidateCachePattern('search:*');

                jobLogger.info({ processed }, 'full_reindex_job_complete');

                return { success: true, processed };
            } catch (error) {
                jobLogger.error({ error }, 'full_reindex_job_failed');
                throw error;
            }
        },
        {
            connection: redisConnection,
            concurrency,
        }
    );

    worker.on('completed', (job, result) => {
        logger.info(
            { job_id: job.id, processed: result.processed },
            'full_reindex_completed'
        );
    });

    worker.on('failed', (job, err) => {
        logger.error(
            { job_id: job?.id, error: err.message },
            'full_reindex_failed'
        );
    });

    return worker;
}
