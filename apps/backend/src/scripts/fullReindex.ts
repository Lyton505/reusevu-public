#!/usr/bin/env tsx
/**
 * Full Reindex Script for Meilisearch
 *
 * Manually triggers a complete reindex of all listings from MongoDB to Meilisearch.
 * Useful for:
 * - Initial Meilisearch setup
 * - Index corruption recovery
 * - Schema changes
 * - Periodic full reindex (run via cron)
 *
 * Usage:
 *   tsx src/scripts/fullReindex.ts                    # Full reindex with progress
 *   tsx src/scripts/fullReindex.ts --batch-size 50    # Custom batch size
 *   tsx src/scripts/fullReindex.ts --dry-run          # Preview without indexing
 *   tsx src/scripts/fullReindex.ts --clear-only       # Just clear the index
 *
 * Environment Variables Required:
 *   MEILISEARCH_URL      - Meilisearch instance URL
 *   MEILISEARCH_ADMIN_KEY - Admin API key
 *   MONGO_URL            - MongoDB connection URL
 *   REDIS_URL            - Redis connection URL (for cache invalidation)
 */

import { MongoClient } from 'mongodb';
import { pino } from 'pino';
import { parseArgs } from 'node:util';

import { config } from '../config/env.js';
import { getListingsIndex } from '../services/meilisearch.js';
import {
    configureIndexSettings,
    transformListingForSearch,
} from '../services/searchConfig.js';
import { invalidateCachePattern } from '../utils/redis.js';

// ==================== Logger Setup ====================

const isProd = config.NODE_ENV === 'production';

const logger = pino(
    isProd
        ? { level: config.LOG_LEVEL }
        : {
              level: config.LOG_LEVEL,
              transport: {
                  target: 'pino-pretty',
                  options: {
                      colorize: true,
                      translateTime: 'SYS:standard',
                      ignore: 'pid,hostname',
                  },
              },
          }
);

// ==================== Types ====================

interface ReindexOptions {
    batchSize: number;
    dryRun: boolean;
    clearOnly: boolean;
    statusFilter?: string[];
}

interface ReindexStats {
    totalProcessed: number;
    batchesProcessed: number;
    errors: number;
    startTime: number;
    endTime?: number;
}

// ==================== Parse Arguments ====================

function parseArguments(): ReindexOptions {
    const { values } = parseArgs({
        args: process.argv.slice(2),
        options: {
            'batch-size': {
                type: 'string',
                short: 'b',
                default: '100',
            },
            'dry-run': {
                type: 'boolean',
                short: 'd',
                default: false,
            },
            'clear-only': {
                type: 'boolean',
                short: 'c',
                default: false,
            },
            'status-filter': {
                type: 'string',
                short: 's',
            },
            help: {
                type: 'boolean',
                short: 'h',
                default: false,
            },
        },
    });

    if (values.help) {
        console.log(`
Full Reindex Script for Meilisearch

Usage: tsx src/scripts/fullReindex.ts [options]

Options:
  -b, --batch-size <n>    Batch size for processing (default: 100)
  -d, --dry-run          Preview mode - don't actually index
  -c, --clear-only       Only clear the index, don't reindex
  -s, --status-filter    Filter by status (comma-separated, e.g., "active,sold")
  -h, --help            Show this help message

Examples:
  tsx src/scripts/fullReindex.ts                    # Full reindex
  tsx src/scripts/fullReindex.ts --batch-size 50    # Custom batch size
  tsx src/scripts/fullReindex.ts --dry-run          # Preview only
  tsx src/scripts/fullReindex.ts --clear-only       # Just clear index
  tsx src/scripts/fullReindex.ts -s active          # Only active listings
`);
        process.exit(0);
    }

    return {
        batchSize: parseInt(values['batch-size'] as string, 10) || 100,
        dryRun: values['dry-run'] as boolean,
        clearOnly: values['clear-only'] as boolean,
        statusFilter: values['status-filter']
            ? (values['status-filter'] as string).split(',').filter(Boolean)
            : undefined,
    };
}

// ==================== Progress Bar ====================

function createProgressBar(total: number, label: string) {
    const width = 40;
    let current = 0;

    return {
        update: (processed: number, totalDocs: number) => {
            current = processed;
            const percentage =
                totalDocs > 0 ? (processed / totalDocs) * 100 : 0;
            const filled = Math.round((percentage / 100) * width);
            const empty = width - filled;
            const bar = '█'.repeat(filled) + '░'.repeat(empty);

            process.stdout.write(
                `\r${label} [${bar}] ${percentage.toFixed(1)}% (${processed}/${totalDocs})`
            );
        },
        complete: () => {
            process.stdout.write('\n');
        },
    };
}

// ==================== Reindex Logic ====================

async function performFullReindex(
    options: ReindexOptions
): Promise<ReindexStats> {
    const stats: ReindexStats = {
        totalProcessed: 0,
        batchesProcessed: 0,
        errors: 0,
        startTime: Date.now(),
    };

    const mongoClient = new MongoClient(config.MONGO_URL);

    try {
        // Connect to MongoDB
        logger.info('Connecting to MongoDB...');
        await mongoClient.connect();
        const db = mongoClient.db(config.MONGODB_DB_NAME);
        const listingsCollection = db.collection('listings');
        logger.info('Connected to MongoDB');

        // Get total count for progress
        const filter: any = {};
        if (options.statusFilter?.length) {
            filter.status = { $in: options.statusFilter };
        }

        const totalDocs = await listingsCollection.countDocuments(filter);
        logger.info({ totalDocs, filter }, 'Total documents to process');

        if (totalDocs === 0) {
            logger.warn('No documents found to index');
            return stats;
        }

        // Get Meilisearch index
        const index = getListingsIndex();

        // Clear existing index
        logger.info('Clearing existing Meilisearch index...');
        if (!options.dryRun) {
            await index.deleteAllDocuments();
            logger.info('Index cleared');

            // Configure index settings
            logger.info('Configuring index settings...');
            await configureIndexSettings(index);
            logger.info('Index settings configured');
        } else {
            logger.info('[DRY RUN] Would clear index and configure settings');
        }

        if (options.clearOnly) {
            logger.info('Clear-only mode - exiting after index clear');
            return stats;
        }

        // Create progress bar
        const progressBar = createProgressBar(totalDocs, 'Reindexing');

        // Process in batches
        let skip = 0;
        let hasMore = true;

        logger.info(
            { batchSize: options.batchSize },
            'Starting batch processing...'
        );

        while (hasMore) {
            // Fetch batch from MongoDB
            const listings = await listingsCollection
                .find(filter)
                .sort({ _id: 1 })
                .skip(skip)
                .limit(options.batchSize)
                .toArray();

            if (listings.length === 0) {
                hasMore = false;
                break;
            }

            // Transform documents
            const documents = listings.map((listing) =>
                transformListingForSearch(listing as any)
            );

            // Index in Meilisearch
            if (!options.dryRun) {
                try {
                    await index.addDocuments(documents, { primaryKey: 'id' });
                } catch (error) {
                    logger.error(
                        { error, batch: stats.batchesProcessed },
                        'Batch indexing failed'
                    );
                    stats.errors++;
                    // Continue with next batch
                }
            }

            stats.totalProcessed += listings.length;
            stats.batchesProcessed++;
            skip += options.batchSize;

            // Update progress
            progressBar.update(stats.totalProcessed, totalDocs);

            // Log progress every 10 batches
            if (stats.batchesProcessed % 10 === 0) {
                logger.info(
                    {
                        processed: stats.totalProcessed,
                        batches: stats.batchesProcessed,
                        errors: stats.errors,
                    },
                    'Progress update'
                );
            }

            // Small delay to prevent overwhelming Meilisearch
            if (!options.dryRun) {
                await new Promise((resolve) => setTimeout(resolve, 50));
            }
        }

        progressBar.complete();

        // Invalidate cache
        if (!options.dryRun) {
            logger.info('Invalidating search cache...');
            await invalidateCachePattern('search:*');
            logger.info('Cache invalidated');
        } else {
            logger.info('[DRY RUN] Would invalidate cache');
        }

        stats.endTime = Date.now();

        return stats;
    } finally {
        await mongoClient.close();
    }
}

// ==================== Main ====================

async function main(): Promise<void> {
    logger.info('========================================');
    logger.info('Meilisearch Full Reindex Script');
    logger.info('========================================');
    logger.info(`Meilisearch URL: ${config.MEILISEARCH_URL}`);
    logger.info(`Index name: ${config.MEILISEARCH_INDEX_NAME}`);
    logger.info(`MongoDB: ${config.MONGODB_DB_NAME}`);

    const options = parseArguments();

    logger.info(
        {
            batchSize: options.batchSize,
            dryRun: options.dryRun,
            clearOnly: options.clearOnly,
            statusFilter: options.statusFilter,
        },
        'Configuration'
    );

    if (options.dryRun) {
        logger.info('🔍 DRY RUN MODE - No changes will be made');
    }

    try {
        const stats = await performFullReindex(options);

        const duration = stats.endTime
            ? (stats.endTime - stats.startTime) / 1000
            : 0;

        logger.info('========================================');
        logger.info('Reindex Complete!');
        logger.info('========================================');
        logger.info(
            {
                totalProcessed: stats.totalProcessed,
                batchesProcessed: stats.batchesProcessed,
                errors: stats.errors,
                durationSeconds: duration,
                docsPerSecond: stats.totalProcessed / duration,
            },
            'Final statistics'
        );

        if (stats.errors > 0) {
            logger.warn(`${stats.errors} batches had errors`);
            process.exit(1);
        }

        logger.info('✅ Full reindex completed successfully');
        process.exit(0);
    } catch (error) {
        logger.error({ error }, 'Fatal error during reindex');
        process.exit(1);
    }
}

// Handle graceful shutdown
process.on('SIGINT', () => {
    logger.info('Received SIGINT, shutting down gracefully...');
    process.exit(0);
});

process.on('SIGTERM', () => {
    logger.info('Received SIGTERM, shutting down gracefully...');
    process.exit(0);
});

// Run main
main();
