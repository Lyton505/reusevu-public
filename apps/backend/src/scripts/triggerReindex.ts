/**
 * Script to trigger a full reindex of Meilisearch
 * Run this after changing filterable/searchable attributes
 * Usage: npm run reindex (from apps/backend)
 */

import { getRedisClient } from '../plugins/redis.js';
import { Queue } from 'bullmq';
import { SEARCH_QUEUE_NAMES } from '../services/searchConfig.js';
import type { FullReindexJobPayload } from '../services/searchConfig.js';
import logger from '../utils/logger.js';
import { configureIndexSettings } from '../services/searchConfig.js';
import { getListingsIndex } from '../services/meilisearch.js';

/**
 * Main reindex trigger function
 */
async function triggerReindex() {
    logger.info('Starting reindex process...');

    const redis = await getRedisClient();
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
        logger.info(
            'Waiting for job to complete... (this may take a few minutes)'
        );

        // Wait for job to complete
        const result = await job.waitUntilFinished(
            reindexQueue.events,
            60000 * 10 // 10 minute timeout
        );

        logger.info({ result }, 'Reindex completed successfully!');
        logger.info('Direct/Verified filter should now work correctly');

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
