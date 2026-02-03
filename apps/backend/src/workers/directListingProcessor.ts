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
                const uploadResult = await uploadImageToS3({
                    source: imageBuffer.buffer,
                    userId: user_id,
                    filename: imageBuffer.filename,
                });

                s3Keys.push(uploadResult.s3Key);

                const urlResult = generateCloudFrontSignedUrl(
                    uploadResult.s3Key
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

                    // Update listing to inactive with rejection reason
                    await listingsCollection.updateOne(
                        { source_id },
                        {
                            $set: {
                                status: 'inactive',
                                rejection_reason:
                                    'Image violates content policy',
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
            llmResult = await llmService.classifyMessage(description);

            jobLogger.info(
                {
                    intent: llmResult.output.intent,
                    has_category: !!llmResult.output.productCategory,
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

            // Update listing with error status
            await listingsCollection.updateOne(
                { source_id },
                {
                    $set: {
                        status: 'inactive',
                        rejection_reason: 'Processing error - please try again',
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

        // Check if LLM marked as invalid
        if (llmResult.output.intent === 'invalid') {
            jobLogger.info(
                { reason: llmResult.output.reason },
                'llm_marked_invalid'
            );

            await listingsCollection.updateOne(
                { source_id },
                {
                    $set: {
                        status: 'inactive',
                        rejection_reason:
                            'Listing does not meet marketplace guidelines',
                        updated_at: Math.floor(Date.now() / 1000),
                    },
                }
            );

            return {
                success: true,
                reason: 'llm_invalid',
                listing_id,
            };
        }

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
                    productCategory: llmResult.output.productCategory || [],
                    // Use LLM condition if it extracted one, otherwise use user's
                    condition: llmResult.output.condition || condition || null,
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
