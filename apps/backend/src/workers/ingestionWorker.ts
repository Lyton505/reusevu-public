/**
 * GroupMe→Marketplace Ingestion Worker
 *
 * Processes archived GroupMe messages into marketplace listings.
 *
 * Processing Pipeline:
 * 1. Claim message from MongoDB (atomic update to prevent double-processing)
 * 2. Skip system messages; finish quote-replies under a listing here (the
 *    seller's reply may mark it sold or cut its price; none become listings)
 * 3. Extract image URLs from attachments
 * 4. Run AWS Rekognition moderation (if text + images)
 * 5. Detect vision labels for LLM hints (if images)
 * 6. Skip exact cross-posts of an existing listing (Redis text claim)
 * 7. Run LLM classification and store the output for audit
 * 8. Skip reworded cross-posts (same seller and price, plus title or photo)
 * 9. Upload images to S3 and generate CloudFront URLs (if images)
 * 10. Create listing document with S3 keys and URLs
 *
 * Idempotency: Uses atomic MongoDB updates with `ingested` flag to prevent
 * duplicate processing across workers and retries.
 */

import { Worker, Job } from 'bullmq';
import { ObjectId, type Db, type Collection } from 'mongodb';
import type Redis from 'ioredis';
import type { Logger } from 'pino';

import type {
    IngestionJobPayload,
    IngestionResult,
    ArchiveItemWithIngestion,
    VisionLabel,
    CombinedIngestionJobPayload,
    ListingDocument,
} from '../types/ingestion.js';
import type { DirectListingJobPayload } from '@reusevu/shared-types';

import { IngestionCollections } from '../utils/ingestionSchema.js';
import { generateListingId, generateDeadLetterId } from '../utils/listingId.js';

import { config as envConfig } from '../config/env.js';
import {
    RekognitionService,
    RekognitionRateLimitError,
    RekognitionImageError,
} from '../services/rekognition.js';
import {
    LLMService,
    LLMRateLimitError,
    LLMParseError,
    PROMPT_VERSION,
} from '../services/llm.js';

import { INGESTION_QUEUE_NAMES } from './queues/ingestion.js';
import { SearchQueueManager } from './queues/searchIndex.js';
import {
    uploadImageToS3,
    generateCloudFrontSignedUrl,
} from '../services/s3.js';
import type { FailedImageUpload } from '../types/s3.js';
import { transformListingForSearch } from '../services/searchConfig.js';
import {
    notifyListingCreated,
    notifyRekognitionRejected,
} from '../utils/discordWebhook.js';
import { processDirectListing } from './directListingProcessor.js';
import { processHousingMessage } from './housingProcessor.js';
import { processLostFoundMessage } from './lostFoundProcessor.js';
import { GeocodingService } from '../services/geocoding.js';
import {
    findAdjacentImageMessage,
    getArchivedMessageImageUrls,
} from '../utils/adjacentMessageImages.js';
import { fetchImageHash } from '../utils/imageHash.js';
import {
    buildFingerprintKey,
    claimFingerprint,
    findDuplicateListing,
} from '../utils/listingDuplicates.js';
import { invalidateCachePattern } from '../utils/redis.js';
import { routeListingReply } from './sellerReplyProcessor.js';

// ==================== Worker Configuration ====================

export interface IngestionWorkerConfig {
    db: Db;
    redisConnection: Redis;
    logger: Logger;
    concurrency?: number;
    limiterMax?: number;
    limiterDuration?: number;
    searchQueueManager?: SearchQueueManager;
}

// ==================== Helper Functions ====================

/**
 * Reports whether a listing is still visible to buyers, and so should keep
 * suppressing cross-posts of it.
 *
 * A listing that does not exist yet is treated as listed: its job holds the
 * claim and is still being classified.
 *
 * @param {IngestionCollections} collections - Ingestion collection accessors.
 * @param {string} listingId - ID of the listing that owns a claim.
 * @returns {Promise<boolean>} False only once the listing has been taken down.
 */
async function isListingStillListed(
    collections: IngestionCollections,
    listingId: string
): Promise<boolean> {
    const listing = await collections
        .listings()
        .findOne({ _id: listingId }, { projection: { status: 1, hide: 1 } });

    if (!listing) return true;
    return listing.status === 'active' && listing.hide !== true;
}

/**
 * Closes out an archived message that cross-posts an existing listing.
 *
 * @param {Collection<ArchiveItemWithIngestion>} archiveCollection - The
 *   archive shard holding the message.
 * @param {string} messageId - ID of the duplicate message.
 * @param {string} duplicateOf - ID of the listing it duplicates.
 * @returns {Promise<void>} Resolves once the archive item is updated.
 */
async function markArchiveItemDuplicate(
    archiveCollection: Collection<ArchiveItemWithIngestion>,
    messageId: string,
    duplicateOf: string
): Promise<void> {
    await archiveCollection.updateOne(
        { _id: messageId },
        {
            $set: {
                ingested_stage: 'duplicate_skipped',
                ingested_at: new Date().toISOString(),
                duplicate_of: duplicateOf,
            },
        }
    );
}

/**
 * Generate unique worker ID
 */
function generateWorkerId(): string {
    return `ingestion-worker-${process.pid}-${Date.now()}`;
}

/**
 * Type guard to check if job is a direct listing
 */
function isDirectListingJob(
    payload: CombinedIngestionJobPayload
): payload is DirectListingJobPayload {
    return (payload as DirectListingJobPayload).source === 'direct_listing';
}

// ==================== Worker Factory ====================

/**
 * Creates and configures the ingestion worker
 */
export function createIngestionWorker(
    config: IngestionWorkerConfig
): Worker<CombinedIngestionJobPayload, IngestionResult> {
    const {
        db,
        redisConnection,
        logger,
        concurrency = 5,
        limiterMax = 10,
        limiterDuration = 60000, // 10 jobs per minute default
        searchQueueManager,
    } = config;

    const collections = new IngestionCollections(db);
    const rekognitionService = new RekognitionService(logger);
    const llmService = new LLMService(logger);
    const geocodingService = new GeocodingService(db, logger);

    const workerId = generateWorkerId();

    /**
     * Brings search and cached feeds up to date after a seller reply
     * changes a listing.
     *
     * @param {string} listingId - The listing that changed.
     * @returns {Promise<void>} Resolves once re-indexing is queued and the
     *   feed and favorites caches are cleared.
     */
    const refreshListing = async (listingId: string): Promise<void> => {
        if (searchQueueManager) {
            // String IDs are looked up by the search worker, so it indexes
            // the current state rather than a snapshot taken here that a
            // newer reply may already have superseded. Older ObjectId keys
            // cannot be looked up that way, so they still need a snapshot.
            const snapshot = /^[0-9a-f]{24}$/.test(listingId)
                ? await db
                      .collection('listings')
                      .findOne({ _id: new ObjectId(listingId) })
                : null;
            await searchQueueManager.upsert.add(
                listingId,
                snapshot
                    ? transformListingForSearch(
                          snapshot as unknown as ListingDocument
                      )
                    : undefined
            );
        }
        await Promise.all([
            invalidateCachePattern('listings:*'),
            invalidateCachePattern('favorites:*'),
        ]);
    };

    logger.info(
        {
            workerId,
            concurrency,
            limiterMax,
            limiterDuration,
            rekognitionEnabled: rekognitionService.isEnabled(),
            llmEnabled: llmService.isEnabled(),
        },
        'Creating ingestion worker'
    );

    const worker = new Worker<CombinedIngestionJobPayload, IngestionResult>(
        INGESTION_QUEUE_NAMES.LISTINGS,
        async (
            job: Job<CombinedIngestionJobPayload>
        ): Promise<IngestionResult> => {
            // Route to appropriate handler based on job type
            if (isDirectListingJob(job.data)) {
                return processDirectListing(
                    job as Job<DirectListingJobPayload>,
                    {
                        db,
                        rekognitionService,
                        llmService,
                        logger,
                        searchQueueManager,
                    }
                );
            }

            // Process GroupMe listing (existing flow)
            const { group_id, message_id, archive_collection } =
                job.data as IngestionJobPayload;

            const jobLogger = logger.child({
                job_id: job.id,
                group_id,
                message_id,
                archive_collection,
            });

            jobLogger.info('job_start');

            try {
                // ==================== STEP 1: Claim and Load ArchiveItem ====================
                await job.updateProgress(10);
                jobLogger.info('claiming_message');

                const archiveCollection: Collection<ArchiveItemWithIngestion> =
                    db.collection(archive_collection);

                // Atomic update to claim the message
                const claimResult = await archiveCollection.findOneAndUpdate(
                    {
                        _id: message_id,
                        group_id: group_id,
                        $or: [
                            { ingested: { $exists: false } },
                            { ingested: false },
                        ],
                    },
                    {
                        $set: {
                            ingested: true,
                            ingested_stage: 'claimed',
                            ingested_at: new Date().toISOString(),
                            ingested_by: workerId,
                        },
                    },
                    { returnDocument: 'after' }
                );

                // Check if message was found and claimed
                if (!claimResult) {
                    // Message either doesn't exist or already processed
                    const exists = await archiveCollection.findOne({
                        _id: message_id,
                        group_id: group_id,
                    });

                    if (exists) {
                        jobLogger.info('message_already_processed');
                        return { success: true, reason: 'already_processed' };
                    }

                    // Message doesn't exist - write to dead letter
                    jobLogger.warn('message_not_found');
                    await collections.deadLetters().updateOne(
                        { _id: generateDeadLetterId(group_id, message_id) },
                        {
                            $setOnInsert: {
                                _id: generateDeadLetterId(group_id, message_id),
                                group_id,
                                message_id,
                                archive_collection,
                                error_type: 'not_found',
                                error_message:
                                    'ArchiveItem not found in MongoDB',
                                created_at: new Date().toISOString(),
                                job_data: job.data,
                            },
                        },
                        { upsert: true }
                    );

                    return { success: true, reason: 'dead_letter' };
                }

                const archiveItem = claimResult;

                // Skip system messages
                if (archiveItem.system) {
                    jobLogger.info('skipping_system_message');

                    // Update to mark as processed
                    await archiveCollection.updateOne(
                        { _id: message_id },
                        {
                            $set: {
                                ingested_stage: 'system_skipped',
                                ingested_at: new Date().toISOString(),
                            },
                        }
                    );

                    return { success: true, reason: 'system_message' };
                }

                jobLogger.info(
                    {
                        text_length: archiveItem.text?.length || 0,
                        user_name: archiveItem.name,
                    },
                    'claimed'
                );

                // Lost and found groups hold lost and found items, not
                // items for sale, so they take their own pipeline from here.
                if (envConfig.LOST_FOUND_GROUP_IDS?.includes(group_id)) {
                    return processLostFoundMessage(
                        job as Job<IngestionJobPayload>,
                        archiveItem,
                        archiveCollection,
                        {
                            db,
                            llmService,
                            rekognitionService,
                            logger,
                        }
                    );
                }

                // Housing groups hold sublets and roommate posts, not items
                // for sale, so they take their own pipeline from here.
                if (envConfig.HOUSING_GROUP_IDS?.includes(group_id)) {
                    return processHousingMessage(
                        job as Job<IngestionJobPayload>,
                        archiveItem,
                        archiveCollection,
                        {
                            db,
                            llmService,
                            rekognitionService,
                            geocodingService,
                            logger,
                        }
                    );
                }

                // ==================== STEP 1.5: Listing Replies ====================
                // A quote-reply under a listing is never a listing itself. The
                // seller's own reply ("Sold", "price reduced to $40") updates
                // the listing; anyone else's is finished with untouched.
                if (llmService.isEnabled()) {
                    const replyResult = await routeListingReply(
                        {
                            db,
                            judge: llmService,
                            logger: jobLogger,
                            apply: true,
                            // On the last attempt stop waiting for the quoted
                            // message: job IDs are fixed, so an exhausted job
                            // would never be enqueued again.
                            mayDefer:
                                job.attemptsMade + 1 < (job.opts.attempts ?? 1),
                            onListingUpdated: refreshListing,
                        },
                        archiveItem,
                        archive_collection
                    );
                    if (replyResult) {
                        jobLogger.info(
                            {
                                reason: replyResult.reason,
                                listing_id: replyResult.listing_id,
                            },
                            'listing_reply_handled'
                        );
                        return replyResult;
                    }
                }

                // ==================== STEP 2: Extract Image URLs ====================
                await job.updateProgress(20);

                let imageUrls = getArchivedMessageImageUrls(archiveItem);
                let imageSourceMessageId = archiveItem._id;

                if (archiveItem.text?.trim() && imageUrls.length === 0) {
                    const adjacentImageMessage = await findAdjacentImageMessage(
                        archiveCollection,
                        archiveItem
                    );

                    if (adjacentImageMessage) {
                        imageUrls =
                            getArchivedMessageImageUrls(adjacentImageMessage);
                        imageSourceMessageId = adjacentImageMessage._id;

                        jobLogger.info(
                            {
                                image_source_message_id: imageSourceMessageId,
                                image_count: imageUrls.length,
                                separation_seconds: Math.abs(
                                    adjacentImageMessage.created_at -
                                        archiveItem.created_at
                                ),
                            },
                            'adjacent_image_message_paired'
                        );
                    }
                }

                jobLogger.info(
                    {
                        image_count: imageUrls.length,
                        image_source_message_id: imageSourceMessageId,
                    },
                    'extracted_images'
                );

                // ==================== STEP 3: Routing Decision ====================
                const hasText =
                    archiveItem.text && archiveItem.text.trim().length > 0;
                const hasImages = imageUrls.length > 0;
                const shouldRunRekognition =
                    hasText && hasImages && rekognitionService.isEnabled();

                if (!rekognitionService.isEnabled()) {
                    jobLogger.warn('rekognition_disabled_skipping');
                    throw new Error('Rekognition service is disabled');
                }

                // ==================== STEP 4: AWS Rekognition (if applicable) ====================
                if (shouldRunRekognition) {
                    await job.updateProgress(30);
                    jobLogger.info('rekognition_start');

                    try {
                        const moderationResult =
                            await rekognitionService.moderateImages(imageUrls);

                        if (moderationResult.isFlagged) {
                            jobLogger.warn(
                                {
                                    flagged_count:
                                        moderationResult.flaggedImages.length,
                                    labels: moderationResult.allLabels.map(
                                        (l) => l.Name
                                    ),
                                },
                                'rekognition_reject'
                            );

                            // Write to aws_rejected_inputs
                            await collections.awsRejected().updateOne(
                                {
                                    _id: generateDeadLetterId(
                                        group_id,
                                        message_id
                                    ),
                                },
                                {
                                    $setOnInsert: {
                                        _id: generateDeadLetterId(
                                            group_id,
                                            message_id
                                        ),
                                        group_id,
                                        message_id,
                                        created_at: archiveItem.created_at,
                                        text: archiveItem.text || '',
                                        image_urls: imageUrls,
                                        moderation_labels:
                                            moderationResult.allLabels,
                                        rejected_at: new Date().toISOString(),
                                    },
                                },
                                { upsert: true }
                            );

                            // Update archive item
                            await archiveCollection.updateOne(
                                { _id: message_id },
                                {
                                    $set: {
                                        ingested_stage: 'rekognition_reject',
                                        ingested_at: new Date().toISOString(),
                                    },
                                }
                            );

                            // Notify Discord about rejected content
                            notifyRekognitionRejected(
                                message_id,
                                group_id,
                                archiveItem.text || '',
                                imageUrls,
                                moderationResult.allLabels.map(
                                    (l) => l.Name || 'unknown'
                                )
                            );

                            return {
                                success: true,
                                reason: 'rekognition_reject',
                                flagged_images:
                                    moderationResult.flaggedImages.length,
                            };
                        }

                        jobLogger.info('rekognition_pass');
                    } catch (error) {
                        if (error instanceof RekognitionRateLimitError) {
                            // Release the lock by resetting ingested flag
                            await archiveCollection.updateOne(
                                { _id: message_id },
                                {
                                    $set: {
                                        ingested: false,
                                        ingested_stage: undefined,
                                    },
                                }
                            );
                            throw error; // Let BullMQ retry
                        }

                        if (error instanceof RekognitionImageError) {
                            // Image error - log and continue to LLM (skip image moderation)
                            jobLogger.warn(
                                { error: (error as Error).message },
                                'rekognition_image_error_skipping'
                            );
                        } else {
                            throw error;
                        }
                    }
                }

                // ==================== STEP 4.5: Detect Vision Labels (for LLM hints) ====================
                let visionLabels: VisionLabel[] = [];
                if (hasImages && rekognitionService.isEnabled()) {
                    await job.updateProgress(45);
                    jobLogger.info('detecting_vision_labels');

                    // Limit images to process for label detection
                    const maxLabelImages =
                        envConfig.AWS_REKOGNITION_MAX_LABEL_IMAGES;
                    const imagesToAnalyze = imageUrls.slice(0, maxLabelImages);

                    try {
                        visionLabels =
                            await rekognitionService.detectLabelsForImages(
                                imagesToAnalyze,
                                10, // max labels per image
                                70 // min confidence
                            );

                        jobLogger.info(
                            {
                                labelCount: visionLabels.length,
                                topLabels: visionLabels
                                    .slice(0, 5)
                                    .map((l) => l.Name),
                            },
                            'vision_labels_detected'
                        );
                    } catch (error) {
                        if (error instanceof RekognitionRateLimitError) {
                            // Release the lock and retry
                            await archiveCollection.updateOne(
                                { _id: message_id },
                                {
                                    $set: {
                                        ingested: false,
                                        ingested_stage: undefined,
                                    },
                                }
                            );
                            throw error;
                        }

                        // For other errors, log and continue without labels
                        jobLogger.warn(
                            { error: (error as Error).message },
                            'vision_labels_error_continuing'
                        );
                    }
                }

                // ==================== STEP 5: LLM Classification (LAST STAGE) ====================
                await job.updateProgress(60);
                jobLogger.info('llm_start');

                if (!llmService.isEnabled()) {
                    jobLogger.error('llm_disabled_critical_error');
                    throw new Error(
                        'LLM service is disabled - cannot process messages without classification'
                    );
                }

                const messageText = archiveItem.text || '';

                // Skip empty messages
                if (!messageText.trim()) {
                    jobLogger.info('empty_message_skipping');

                    await archiveCollection.updateOne(
                        { _id: message_id },
                        {
                            $set: {
                                ingested_stage: 'empty_skipped',
                                ingested_at: new Date().toISOString(),
                            },
                        }
                    );

                    return { success: true, reason: 'llm_invalid' };
                }

                const listingId = generateListingId(group_id, message_id);

                // Exact cross-posts are settled here, before paying for the
                // LLM. The claim is atomic, so copies ingested concurrently
                // from different groups cannot both become listings.
                const textOwnerId = await claimFingerprint(
                    redisConnection,
                    buildFingerprintKey(archiveItem.user_id, messageText),
                    listingId,
                    (ownerId) => isListingStillListed(collections, ownerId)
                );

                if (textOwnerId) {
                    jobLogger.info(
                        { duplicate_of: textOwnerId, match: 'text' },
                        'duplicate_skipped'
                    );
                    await markArchiveItemDuplicate(
                        archiveCollection,
                        message_id,
                        textOwnerId
                    );
                    return { success: true, reason: 'duplicate' };
                }

                let llmResult;
                try {
                    llmResult = await llmService.classifyMessage(
                        messageText,
                        visionLabels,
                        {
                            job_id: job.id,
                            group_id,
                            message_id,
                        },
                        'groupme' // Use strict GroupMe classification
                    );
                } catch (error) {
                    if (error instanceof LLMRateLimitError) {
                        // Release the lock by resetting ingested flag
                        await archiveCollection.updateOne(
                            { _id: message_id },
                            {
                                $set: {
                                    ingested: false,
                                    ingested_stage: undefined,
                                },
                            }
                        );
                        throw error; // Let BullMQ retry
                    }

                    if (error instanceof LLMParseError) {
                        // Permanent parse error - log and throw to crash
                        jobLogger.error(
                            {
                                error: error.message,
                                raw_response: error.rawResponse,
                            },
                            'llm_parse_error_critical'
                        );

                        await collections.deadLetters().updateOne(
                            { _id: generateDeadLetterId(group_id, message_id) },
                            {
                                $setOnInsert: {
                                    _id: generateDeadLetterId(
                                        group_id,
                                        message_id
                                    ),
                                    group_id,
                                    message_id,
                                    archive_collection,
                                    error_type: 'parse_error',
                                    error_message: error.message,
                                    created_at: new Date().toISOString(),
                                    job_data: job.data,
                                },
                            },
                            { upsert: true }
                        );

                        // Mark as processed but throw to stop processing
                        await archiveCollection.updateOne(
                            { _id: message_id },
                            {
                                $set: {
                                    ingested_stage: 'llm_parse_error',
                                    ingested_at: new Date().toISOString(),
                                },
                            }
                        );

                        throw error; // Crash the program
                    }

                    throw error;
                }

                jobLogger.info(
                    {
                        intent: llmResult.output.intent,
                        model: llmResult.model,
                        tokens_used: llmResult.tokensUsed,
                        vision_labels_count: visionLabels.length,
                    },
                    'llm_complete'
                );

                // ==================== STEP 6: Store LLM Output for Audit ====================
                await job.updateProgress(80);

                await collections.llmOutputs().updateOne(
                    { _id: listingId },
                    {
                        $setOnInsert: {
                            _id: listingId,
                            group_id,
                            message_id,
                            prompt_version: PROMPT_VERSION,
                            model: llmResult.model,
                            input: {
                                text: messageText,
                                has_images: hasImages,
                                image_count: imageUrls.length,
                                vision_labels: visionLabels,
                            },
                            raw_response: llmResult.rawResponse,
                            parsed_output: llmResult.output,
                            created_at: new Date().toISOString(),
                            tokens_used: llmResult.tokensUsed,
                            rate_limit: llmResult.rateLimit
                                ? {
                                      limit_requests:
                                          llmResult.rateLimit.limitRequests,
                                      remaining_requests:
                                          llmResult.rateLimit.remainingRequests,
                                      limit_tokens:
                                          llmResult.rateLimit.limitTokens,
                                      remaining_tokens:
                                          llmResult.rateLimit.remainingTokens,
                                      reset_time: llmResult.rateLimit.resetTime,
                                  }
                                : undefined,
                        },
                    },
                    { upsert: true }
                );

                // ==================== STEP 7: Route Based on Classification ====================

                if (llmResult.output.intent === 'invalid') {
                    jobLogger.info(
                        { reason: llmResult.output.reason },
                        'llm_invalid'
                    );

                    // Write to invalid_listings
                    await collections.invalidListings().updateOne(
                        { _id: listingId },
                        {
                            $setOnInsert: {
                                _id: listingId,
                                group_id,
                                message_id,
                                text: messageText,
                                created_at: archiveItem.created_at,
                                llm_reason: llmResult.output.reason,
                                rejected_at: new Date().toISOString(),
                            },
                        },
                        { upsert: true }
                    );

                    // Update archive item
                    await archiveCollection.updateOne(
                        { _id: message_id },
                        {
                            $set: {
                                ingested_stage: 'llm_invalid',
                                ingested_at: new Date().toISOString(),
                            },
                        }
                    );

                    return { success: true, reason: 'llm_invalid' };
                }

                // Hash the first photo so a reworded cross-post of the same
                // photo can still be matched. A failure here only weakens
                // matching, so it must not fail the listing.
                let imageHash: string | undefined;
                if (imageUrls.length > 0) {
                    try {
                        imageHash = await fetchImageHash(imageUrls[0]);
                    } catch (error) {
                        jobLogger.warn(
                            { error: (error as Error).message },
                            'image_hash_failed_continuing'
                        );
                    }
                }

                // Reworded cross-posts slip past the text claim, so compare
                // the classified title, price, and photo against the seller's
                // recent listings before spending S3 uploads on a copy.
                const itemOwner = await findDuplicateListing(
                    collections.listings(),
                    {
                        _id: listingId,
                        user_id: archiveItem.user_id,
                        created_at: archiveItem.created_at,
                        title:
                            llmResult.output.title ||
                            messageText.substring(0, 60),
                        price: llmResult.output.price ?? null,
                        original_text: messageText,
                        image_hash: imageHash,
                    }
                );

                if (itemOwner) {
                    jobLogger.info(
                        { duplicate_of: String(itemOwner._id), match: 'item' },
                        'duplicate_skipped'
                    );
                    await markArchiveItemDuplicate(
                        archiveCollection,
                        message_id,
                        String(itemOwner._id)
                    );
                    return { success: true, reason: 'duplicate' };
                }

                // Valid listing (buy or sell)
                jobLogger.info(
                    {
                        intent: llmResult.output.intent,
                        title: llmResult.output.title,
                        price: llmResult.output.price,
                        productCategory: llmResult.output.productCategory,
                    },
                    'creating_listing'
                );

                // ==================== STEP 8: Upload Images to S3 (if any) ====================
                const s3Keys: string[] = [];
                const cloudFrontUrls: string[] = [];

                if (imageUrls.length > 0) {
                    await job.updateProgress(85);
                    jobLogger.info(
                        { imageCount: imageUrls.length },
                        's3_upload_start'
                    );

                    const failedUploadsCollection: Collection<FailedImageUpload> =
                        db.collection('failed_img_uploads');

                    for (let i = 0; i < imageUrls.length; i++) {
                        const imageUrl = imageUrls[i];
                        try {
                            // Upload to S3
                            const uploadResult = await uploadImageToS3({
                                userId: archiveItem.user_id,
                                source: imageUrl,
                                filename: `listing_${listingId}_${i}`,
                                quality: 85,
                                maxWidth: 1920,
                            });

                            s3Keys.push(uploadResult.s3Key);

                            // Generate CloudFront signed URL
                            const signedUrl = generateCloudFrontSignedUrl(
                                uploadResult.s3Key
                            );
                            cloudFrontUrls.push(signedUrl.url);

                            jobLogger.info(
                                {
                                    index: i,
                                    s3Key: uploadResult.s3Key,
                                    size: uploadResult.size,
                                },
                                's3_upload_success'
                            );
                        } catch (error) {
                            // Log failed upload but continue processing
                            const errorMessage =
                                error instanceof Error
                                    ? error.message
                                    : String(error);

                            jobLogger.warn(
                                {
                                    index: i,
                                    imageUrl,
                                    error: errorMessage,
                                },
                                's3_upload_failed'
                            );

                            // Track failed upload
                            await failedUploadsCollection.updateOne(
                                {
                                    _id: `${listingId}_img_${i}`,
                                },
                                {
                                    $set: {
                                        listingId,
                                        originalUrl: imageUrl,
                                        error: errorMessage,
                                        failedAt: new Date().toISOString(),
                                        userId: archiveItem.user_id,
                                    },
                                },
                                { upsert: true }
                            );
                        }
                    }

                    jobLogger.info(
                        {
                            total: imageUrls.length,
                            successful: s3Keys.length,
                            failed: imageUrls.length - s3Keys.length,
                        },
                        's3_upload_complete'
                    );
                }

                // ==================== STEP 9: Create Listing Document ====================
                await job.updateProgress(90);

                await collections.listings().updateOne(
                    { _id: listingId },
                    {
                        $setOnInsert: {
                            _id: listingId,
                            source: 'groupme',
                            source_id: message_id,
                            group_id,

                            // Listing metadata from LLM
                            intent: llmResult.output.intent as 'buy' | 'sell',
                            title:
                                llmResult.output.title ||
                                messageText.substring(0, 60),
                            description:
                                llmResult.output.description || messageText,
                            price: llmResult.output.price ?? null,
                            condition: llmResult.output.condition ?? null,
                            productCategory:
                                llmResult.output.productCategory || [],

                            // Original message data
                            original_text: messageText,
                            image_urls: imageUrls,
                            created_at: archiveItem.created_at,

                            // User info from GroupMe
                            user_id: archiveItem.user_id,
                            user_name: archiveItem.name,
                            user_avatar_url: archiveItem.avatar_url,

                            // Processing metadata
                            ingested_at: new Date().toISOString(),
                            llm_model: llmResult.model,
                            llm_prompt_version: PROMPT_VERSION,

                            // S3 and CloudFront
                            ...(s3Keys.length > 0 && {
                                listing_img_s3_keys: s3Keys,
                                listing_img_urls: cloudFrontUrls,
                            }),
                            ...(imageHash && { image_hash: imageHash }),

                            // Marketplace status
                            status: 'active',
                        },
                    },
                    { upsert: true }
                );

                // Update archive item
                await archiveCollection.updateOne(
                    { _id: message_id },
                    {
                        $set: {
                            ingested_stage: 'listing_created',
                            ingested_at: new Date().toISOString(),
                        },
                    }
                );

                // Notify Discord about new listing
                notifyListingCreated(
                    listingId,
                    llmResult.output.title || messageText.substring(0, 60),
                    archiveItem.name,
                    group_id,
                    cloudFrontUrls.length > 0 ? cloudFrontUrls : imageUrls
                );

                // ==================== STEP 10: Enqueue Search Index Job ====================
                if (searchQueueManager) {
                    try {
                        const listingForSearch = transformListingForSearch({
                            _id: listingId,
                            source: 'groupme',
                            source_id: message_id,
                            group_id,
                            intent: llmResult.output.intent as 'buy' | 'sell',
                            title:
                                llmResult.output.title ||
                                messageText.substring(0, 60),
                            description:
                                llmResult.output.description || messageText,
                            price: llmResult.output.price ?? null,
                            condition: llmResult.output.condition ?? null,
                            productCategory:
                                llmResult.output.productCategory || [],
                            original_text: messageText,
                            image_urls: imageUrls,
                            created_at: archiveItem.created_at,
                            user_id: archiveItem.user_id,
                            user_name: archiveItem.name,
                            user_avatar_url: archiveItem.avatar_url,
                            ingested_at: new Date().toISOString(),
                            llm_model: llmResult.model,
                            llm_prompt_version: PROMPT_VERSION,
                            status: 'active',
                            listing_img_s3_keys:
                                s3Keys.length > 0 ? s3Keys : undefined,
                            listing_img_urls:
                                cloudFrontUrls.length > 0
                                    ? cloudFrontUrls
                                    : undefined,
                        } as any);

                        await searchQueueManager.upsert.add(
                            listingId,
                            listingForSearch
                        );
                        jobLogger.info(
                            { listing_id: listingId },
                            'enqueued_search_index_job'
                        );
                    } catch (error) {
                        // Don't fail ingestion if search indexing fails
                        jobLogger.warn(
                            { error, listing_id: listingId },
                            'failed_to_enqueue_search_index_job'
                        );
                    }
                }

                await job.updateProgress(100);

                jobLogger.info(
                    {
                        listing_id: listingId,
                        intent: llmResult.output.intent,
                    },
                    'job_done'
                );

                return {
                    success: true,
                    reason: 'listing_created',
                    intent: llmResult.output.intent as 'buy' | 'sell',
                    listing_id: listingId,
                };
            } catch (error) {
                jobLogger.error({ error }, 'job_failed');

                // For rate limit errors, they've already been handled above
                // For other errors, let BullMQ handle retries
                throw error;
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

    // ==================== Worker Event Handlers ====================

    worker.on('completed', (job, result) => {
        logger.info(
            {
                job_id: job.id,
                result_reason: result.reason,
            },
            'worker_job_completed'
        );
    });

    worker.on('failed', (job, err) => {
        logger.error(
            {
                job_id: job?.id,
                error: err.message,
                attempts: job?.attemptsMade,
            },
            'worker_job_failed'
        );
    });

    worker.on('error', (err) => {
        logger.error({ error: err.message }, 'worker_error');
    });

    worker.on('stalled', (jobId) => {
        logger.warn({ job_id: jobId }, 'worker_job_stalled');
    });

    return worker;
}
