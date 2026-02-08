/**
 * Direct Listing Processing Handler
 *
 * Processes direct user-submitted listings through the same pipeline as GroupMe listings:
 * 1. Upload images to S3 (from buffers)
 * 2. Run AWS Rekognition moderation
 * 3. Run LLM classification for category/condition validation
 * 4. Update pending listing document to active status
 */

import { Job } from 'bullmq';
import type { Db } from 'mongodb';
import type { DirectListingJobPayload } from '@reusevu/shared-types';
import type { Logger } from 'pino';
import type { IngestionResult } from '../types/ingestion.js';
import type { RekognitionService } from '../services/rekognition.js';
import { LLMService, PROMPT_VERSION } from '../services/llm.js';
import type { SearchQueueManager } from './queues/searchIndex.js';
import { IngestionCollections } from '../utils/ingestionSchema.js';
import {
    uploadImageToS3,
    generateCloudFrontSignedUrl,
} from '../services/s3.js';
import type { PublicListingItem } from '../types/archive.js';
import { transformListingForSearch } from '../services/searchConfig.js';

interface ProcessDirectListingConfig {
    db: Db;
    rekognitionService: RekognitionService;
    llmService: LLMService;
    logger: Logger;
    searchQueueManager?: SearchQueueManager;
}

/**
 * Process a direct listing submission
 */
export async function processDirectListing(
    job: Job<DirectListingJobPayload>,
    config: ProcessDirectListingConfig
): Promise<IngestionResult> {
    const { db, rekognitionService, llmService, logger, searchQueueManager } =
        config;
    const {
        listing_id,
        source_id,
        user_id,
        user_name,
        user_avatar_url,
        title,
        description,
        price,
        condition,
        contact_details,
        image_buffers,
    } = job.data;

    const jobLogger = logger.child({
        job_id: job.id,
        listing_id,
        user_id,
        source: 'direct_listing',
    });

    jobLogger.info('job_start_direct_listing');

    const collections = new IngestionCollections(db);
    const listingsCollection = db.collection<PublicListingItem>('listings');

    try {
        // ==================== STEP 1: Upload Images to S3 ====================
        await job.updateProgress(10);
        jobLogger.info(
            { image_count: image_buffers.length },
            'uploading_images_to_s3'
        );

        const s3Keys: string[] = [];
        const signedUrls: string[] = [];

        for (const imageBuffer of image_buffers) {
            try {
                // Convert serialized buffer object back to Buffer
                // BullMQ JSON serialization converts Buffer to {type: "Buffer", data: [...]}
                // which is not automatically converted back when job is retrieved
                let bufferData: Buffer;

                if (Buffer.isBuffer(imageBuffer.buffer)) {
                    bufferData = imageBuffer.buffer;
                } else if (
                    imageBuffer.buffer &&
                    typeof imageBuffer.buffer === 'object' &&
                    'data' in imageBuffer.buffer &&
                    Array.isArray((imageBuffer.buffer as any).data)
                ) {
                    // Handle BullMQ serialized buffer: {type: "Buffer", data: number[]}
                    bufferData = Buffer.from((imageBuffer.buffer as any).data);
                } else {
                    const bufferType = typeof imageBuffer.buffer;
                    const hasData =
                        imageBuffer.buffer &&
                        typeof imageBuffer.buffer === 'object' &&
                        'data' in imageBuffer.buffer;
                    jobLogger.error(
                        {
                            filename: imageBuffer.filename,
                            bufferType,
                            hasData,
                            isBuffer: Buffer.isBuffer(imageBuffer.buffer),
                            bufferKeys:
                                imageBuffer.buffer &&
                                typeof imageBuffer.buffer === 'object'
                                    ? Object.keys(imageBuffer.buffer)
                                    : [],
                        },
                        'invalid_buffer_format_details'
                    );
                    throw new Error(
                        `Invalid buffer format for image: ${imageBuffer.filename}`
                    );
                }

                jobLogger.debug(
                    {
                        filename: imageBuffer.filename,
                        size: bufferData.length,
                    },
                    'buffer_deserialized_successfully'
                );

                const uploadResult = await uploadImageToS3({
                    source: bufferData,
                    userId: user_id,
                    filename: imageBuffer.filename,
                });

                s3Keys.push(uploadResult.s3Key);

                // Generate signed URL with 30-day expiration for Discord embeds
                // (pending listings may remain in Discord for extended periods)
                const urlResult = generateCloudFrontSignedUrl(
                    uploadResult.s3Key,
                    30
                );
                signedUrls.push(urlResult.url);

                jobLogger.debug(
                    {
                        s3_key: uploadResult.s3Key,
                        size: uploadResult.size,
                    },
                    'image_uploaded'
                );
            } catch (error) {
                jobLogger.error(
                    {
                        error:
                            error instanceof Error
                                ? error.message
                                : String(error),
                        stack: error instanceof Error ? error.stack : undefined,
                        filename: imageBuffer.filename,
                    },
                    'image_upload_failed'
                );
            }
        }

        if (s3Keys.length === 0) {
            throw new Error('All image uploads failed');
        }

        // ==================== STEP 2: AWS Rekognition Moderation ====================
        await job.updateProgress(30);
        jobLogger.info('running_rekognition_moderation');

        if (rekognitionService.isEnabled()) {
            try {
                // Check moderation for all images at once
                const moderationResult =
                    await rekognitionService.moderateImages(signedUrls);

                if (moderationResult.isFlagged) {
                    jobLogger.warn(
                        {
                            flagged_images: moderationResult.flaggedImages,
                        },
                        'rekognition_rejected_direct_listing'
                    );

                    // Update listing to inactive with rejection reason, but still save the images
                    await listingsCollection.updateOne(
                        { source_id },
                        {
                            $set: {
                                status: 'inactive',
                                rejection_reason:
                                    'Image violates content policy',
                                image_urls: signedUrls,
                                listing_img_s3_keys: s3Keys,
                                updated_at: Math.floor(Date.now() / 1000),
                            },
                        }
                    );

                    return {
                        success: true,
                        reason: 'rekognition_reject',
                        listing_id,
                    };
                }
            } catch (error) {
                jobLogger.warn(
                    {
                        error:
                            error instanceof Error
                                ? error.message
                                : String(error),
                    },
                    'rekognition_check_failed_continuing'
                );
            }
        }

        // ==================== STEP 3: LLM Classification ====================
        await job.updateProgress(50);
        jobLogger.info('running_llm_classification');

        let llmResult;
        try {
            llmResult = await llmService.classifyMessage(
                description,
                undefined, // visionLabels (not used for direct listings yet)
                { job_id: job.id },
                'direct_listing',
                title // Pass user-provided title for enhancement
            );

            // Log detailed LLM output for debugging
            jobLogger.info(
                {
                    job_id: job.id,
                    intent: llmResult.output.intent,
                    title: llmResult.output.title,
                    description_preview:
                        llmResult.output.description?.substring(0, 100),
                    productCategory: llmResult.output.productCategory,
                    reason: llmResult.output.reason,
                    model: llmResult.model,
                },
                'llm_classification_complete'
            );
        } catch (error) {
            jobLogger.error(
                {
                    error:
                        error instanceof Error ? error.message : String(error),
                },
                'llm_error'
            );

            // Update listing with error status, but still save the uploaded images
            await listingsCollection.updateOne(
                { source_id },
                {
                    $set: {
                        status: 'inactive',
                        rejection_reason: 'Processing error - please try again',
                        image_urls: signedUrls,
                        listing_img_s3_keys: s3Keys,
                        updated_at: Math.floor(Date.now() / 1000),
                    },
                }
            );

            return {
                success: true,
                reason: 'parse_error',
                listing_id,
            };
        }

        // Store original LLM output before any overrides for audit trail
        const originalLLMOutput = JSON.parse(JSON.stringify(llmResult.output));

        // For direct listings, be lenient - default to 'other' category if LLM marked as invalid
        if (llmResult.output.intent === 'invalid') {
            jobLogger.info(
                { reason: llmResult.output.reason },
                'llm_marked_invalid_defaulting_to_sell'
            );

            // Override invalid intent - treat as sell with 'other' category
            llmResult.output.intent = 'sell';
            llmResult.output.productCategory = ['other'];
            llmResult.output.title = title; // Use user's original title
            llmResult.output.description = description; // Use user's original description
            delete llmResult.output.reason;
        }

        // ==================== STEP 3.5: Store LLM Output for Audit ====================
        await job.updateProgress(75);
        jobLogger.info('storing_llm_output');

        await collections.llmOutputs().updateOne(
            { _id: listing_id },
            {
                $setOnInsert: {
                    _id: listing_id,
                    source: 'direct_listing',
                    group_id: 'direct_listing', // Placeholder for direct listings
                    message_id: source_id, // Use source_id as message_id
                    prompt_version: PROMPT_VERSION,
                    model: llmResult.model,
                    input: {
                        text: description,
                        has_images: image_buffers.length > 0,
                        image_count: image_buffers.length,
                        vision_labels: [], // Empty for now, ready for future Rekognition integration
                    },
                    user_provided_title: title, // Store user's original title for comparison
                    raw_response: llmResult.rawResponse,
                    parsed_output: originalLLMOutput, // Store original before overrides
                    created_at: new Date().toISOString(),
                    tokens_used: llmResult.tokensUsed,
                    rate_limit: llmResult.rateLimit
                        ? {
                              limit_requests: llmResult.rateLimit.limitRequests,
                              remaining_requests:
                                  llmResult.rateLimit.remainingRequests,
                              limit_tokens: llmResult.rateLimit.limitTokens,
                              remaining_tokens:
                                  llmResult.rateLimit.remainingTokens,
                              reset_time: llmResult.rateLimit.resetTime,
                          }
                        : undefined,
                },
            },
            { upsert: true }
        );

        jobLogger.info('llm_output_stored');

        // ==================== STEP 4: Update Listing to Active ====================
        await job.updateProgress(80);
        jobLogger.info('updating_listing_to_active');

        const now = Math.floor(Date.now() / 1000);

        await listingsCollection.updateOne(
            { source_id },
            {
                $set: {
                    status: 'active',
                    image_urls: signedUrls,
                    listing_img_s3_keys: s3Keys,
                    // Use LLM-enhanced title if available, otherwise user's original
                    title: llmResult.output.title || title,
                    // Always use user's original description for direct listings
                    description: description,
                    productCategory: llmResult.output.productCategory || [
                        'other',
                    ],
                    // Use user-provided condition (LLM doesn't extract condition for direct listings)
                    condition: condition || null,
                    llm_model: llmResult.model || 'unknown',
                    llm_prompt_version: PROMPT_VERSION,
                    updated_at: now,
                },
            }
        );

        jobLogger.info('listing_activated');

        // ==================== STEP 5: Enqueue for Search Indexing ====================
        await job.updateProgress(90);

        if (searchQueueManager) {
            try {
                const updatedListing = (await listingsCollection.findOne({
                    source_id,
                })) as PublicListingItem;

                if (updatedListing) {
                    const searchDoc = transformListingForSearch(updatedListing);
                    await searchQueueManager.upsert.add(
                        updatedListing._id,
                        searchDoc
                    );

                    jobLogger.info('enqueued_for_search_indexing');
                }
            } catch (error) {
                jobLogger.warn(
                    {
                        error:
                            error instanceof Error
                                ? error.message
                                : String(error),
                    },
                    'failed_to_enqueue_search_indexing'
                );
            }
        }

        await job.updateProgress(100);
        jobLogger.info('job_complete_direct_listing');

        return {
            success: true,
            reason: 'listing_created',
            listing_id,
        };
    } catch (error) {
        jobLogger.error(
            {
                error: error instanceof Error ? error.message : String(error),
                stack: error instanceof Error ? error.stack : undefined,
            },
            'job_failed_direct_listing'
        );

        throw error;
    }
}
