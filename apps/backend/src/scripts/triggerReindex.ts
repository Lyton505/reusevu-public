/**
 * Script to trigger a full reindex of Meilisearch
 * Run this after changing filterable/searchable attributes
 * Usage: npm run reindex (from apps/backend)
 */

import Redis from 'ioredis';
import { Queue } from 'bullmq';
import { SEARCH_QUEUE_NAMES } from '../services/searchConfig.js';
import type { FullReindexJobPayload } from '../services/searchConfig.js';
import { logger } from '../utils/logger.js';
import { configureIndexSettings } from '../services/searchConfig.js';
import { getListingsIndex } from '../services/meilisearch.js';
import { config } from '../config/env.js';

/**
 * Main reindex trigger function
 */
async function triggerReindex() {
    logger.info('Starting reindex process...');

    const redis = new Redis(config.REDIS_URL, {
        maxRetriesPerRequest: 3,
    });
    const reindexQueue = new Queue<FullReindexJobPayload>(
        SEARCH_QUEUE_NAMES.FULL_REINDEX,
        {
            connection: redis,
        }
    );

    try {
        // First, reconfigure index settings
        logger.info('Updating Meilisearch index settings...');
        const index = getListingsIndex();
        await configureIndexSettings(index);
        logger.info('Index settings updated successfully');

        // Add reindex job to the queue
        logger.info('Adding reindex job to queue...');
        const job = await reindexQueue.add(
            'full-reindex',
            {
                batchSize: 100,
            },
            {
                removeOnComplete: false, // Keep for inspection
                removeOnFail: false,
            }
        );

        logger.info({ jobId: job.id }, 'Reindex job queued successfully');
        logger.info('The reindex job is now running in the background.');
        logger.info(
            'Make sure the search index worker is running to process the job.'
        );
        logger.info('Check the job progress at the BullMQ dashboard or logs.');

        process.exit(0);
    } catch (error) {
        logger.error({ error }, 'Reindex failed');
        process.exit(1);
    } finally {
        await reindexQueue.close();
        await redis.quit();
    }
}

// Run if executed directly
if (import.meta.url === `file://${process.argv[1]}`) {
    triggerReindex().catch((error) => {
        logger.error({ error }, 'Fatal error in reindex script');
        process.exit(1);
    });
}

export { triggerReindex };
