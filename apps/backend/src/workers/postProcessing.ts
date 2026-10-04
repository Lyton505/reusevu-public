/**
 * Shared Steps For GroupMe Post Processors
 *
 * The housing and lost and found processors run the same steps around their
 * own classification: record where a message ended up, pair a photo sent as
 * its own message, moderate photos, record a classifier that returned
 * garbage, and upload photos to S3. Those steps live here so the processors
 * only hold what is specific to them.
 */

import type { Job } from 'bullmq';
import type { Collection, Db } from 'mongodb';
import type { Logger } from 'pino';

import type {
    ArchiveItemWithIngestion,
    IngestionJobPayload,
    IngestionResult,
    IngestionStage,
} from '../types/ingestion.js';
import type { FailedImageUpload } from '../types/s3.js';
import { IngestionCollections } from '../utils/ingestionSchema.js';
import { generateDeadLetterId } from '../utils/listingId.js';
import {
    findAdjacentImageMessage,
    getArchivedMessageImageUrls,
} from '../utils/adjacentMessageImages.js';
import {
    RekognitionImageError,
    RekognitionRateLimitError,
    type RekognitionService,
} from '../services/rekognition.js';
import type { LLMParseError } from '../services/llm.js';
import { uploadImageToS3 } from '../services/s3.js';
import { notifyRekognitionRejected } from '../utils/discordWebhook.js';

/**
 * Records the terminal ingestion stage of an archived message.
 *
 * @param {Collection<ArchiveItemWithIngestion>} archiveCollection - Archive shard.
 * @param {string} messageId - The message.
 * @param {IngestionStage} stage - Where processing ended.
 * @param {Partial<ArchiveItemWithIngestion>} [extra] - Extra fields to set.
 * @returns {Promise<void>} Resolves once the archive item is updated.
 */
export async function setStage(
    archiveCollection: Collection<ArchiveItemWithIngestion>,
    messageId: string,
    stage: IngestionStage,
    extra: Partial<ArchiveItemWithIngestion> = {}
): Promise<void> {
    await archiveCollection.updateOne(
        { _id: messageId },
        {
            $set: {
                ingested_stage: stage,
                ingested_at: new Date().toISOString(),
                ...extra,
            },
        }
    );
}

/**
 * Releases a claimed message so a retry can pick it up again.
 *
 * @param {Collection<ArchiveItemWithIngestion>} archiveCollection - Archive shard.
 * @param {string} messageId - The message.
 * @returns {Promise<void>} Resolves once the claim is released.
 */
export async function releaseClaim(
    archiveCollection: Collection<ArchiveItemWithIngestion>,
    messageId: string
): Promise<void> {
    await archiveCollection.updateOne(
        { _id: messageId },
        { $set: { ingested: false, ingested_stage: undefined } }
    );
}

/**
 * Finds the photos for a post: its own, or those of an image-only message
 * the same person sent right before or after it.
 *
 * @param {Collection<ArchiveItemWithIngestion>} archiveCollection - Archive shard.
 * @param {ArchiveItemWithIngestion} archiveItem - The post.
 * @param {Logger} jobLogger - Logger bound to the job.
 * @returns {Promise<string[]>} GroupMe image URLs, possibly empty.
 */
export async function findPostImages(
    archiveCollection: Collection<ArchiveItemWithIngestion>,
    archiveItem: ArchiveItemWithIngestion,
    jobLogger: Logger
): Promise<string[]> {
    const own = getArchivedMessageImageUrls(archiveItem);
    if (own.length > 0) return own;

    const adjacent = await findAdjacentImageMessage(
        archiveCollection,
        archiveItem
    );
    if (!adjacent) return [];

    jobLogger.info(
        { image_source_message_id: adjacent._id },
        'adjacent_image_message_paired'
    );
    return getArchivedMessageImageUrls(adjacent);
}

/**
 * Runs Rekognition moderation over a post's photos.
 *
 * @param {object} params - What to moderate and where to record it.
 * @param {Db} params.db - Database holding the rejected input log.
 * @param {RekognitionService} params.rekognitionService - Moderation service.
 * @param {Collection<ArchiveItemWithIngestion>} params.archiveCollection - Archive shard.
 * @param {ArchiveItemWithIngestion} params.archiveItem - The post.
 * @param {string} params.text - The post text.
 * @param {string[]} params.imageUrls - Photos to check.
 * @param {Logger} params.jobLogger - Logger bound to the job.
 * @returns {Promise<IngestionResult | null>} The rejection result when a
 *   photo was flagged, otherwise null to carry on.
 * @throws {RekognitionRateLimitError} When rate limited; the claim is
 *   released so BullMQ can retry.
 */
export async function moderatePostImages(params: {
    db: Db;
    rekognitionService: RekognitionService;
    archiveCollection: Collection<ArchiveItemWithIngestion>;
    archiveItem: ArchiveItemWithIngestion;
    text: string;
    imageUrls: string[];
    jobLogger: Logger;
}): Promise<IngestionResult | null> {
    const {
        db,
        rekognitionService,
        archiveCollection,
        archiveItem,
        text,
        imageUrls,
        jobLogger,
    } = params;
    if (imageUrls.length === 0 || !rekognitionService.isEnabled()) {
        return null;
    }

    const { group_id, _id: message_id } = archiveItem;
    try {
        const moderation = await rekognitionService.moderateImages(imageUrls);
        if (!moderation.isFlagged) return null;

        const labels = moderation.allLabels.map((l) => l.Name || 'unknown');
        jobLogger.warn({ labels }, 'rekognition_reject');
        await new IngestionCollections(db).awsRejected().updateOne(
            { _id: generateDeadLetterId(group_id, message_id) },
            {
                $setOnInsert: {
                    _id: generateDeadLetterId(group_id, message_id),
                    group_id,
                    message_id,
                    created_at: archiveItem.created_at,
                    text,
                    image_urls: imageUrls,
                    moderation_labels: moderation.allLabels,
                    rejected_at: new Date().toISOString(),
                },
            },
            { upsert: true }
        );
        await setStage(archiveCollection, message_id, 'rekognition_reject');
        notifyRekognitionRejected(
            message_id,
            group_id,
            text,
            imageUrls,
            labels
        );
        return {
            success: true,
            reason: 'rekognition_reject',
            flagged_images: moderation.flaggedImages.length,
        };
    } catch (error) {
        if (error instanceof RekognitionRateLimitError) {
            await releaseClaim(archiveCollection, message_id);
            throw error;
        }
        if (!(error instanceof RekognitionImageError)) {
            throw error;
        }
        jobLogger.warn(
            { error: (error as Error).message },
            'rekognition_image_error_skipping'
        );
        return null;
    }
}

/**
 * Records a classifier reply that could not be parsed and finishes the
 * message, so it is not retried forever.
 *
 * @param {Db} db - Database holding the dead letter log.
 * @param {Job<IngestionJobPayload>} job - The ingestion job.
 * @param {Collection<ArchiveItemWithIngestion>} archiveCollection - Archive shard.
 * @param {LLMParseError} error - The parse failure.
 * @param {Logger} jobLogger - Logger bound to the job.
 * @returns {Promise<IngestionResult>} The parse error result.
 */
export async function recordParseError(
    db: Db,
    job: Job<IngestionJobPayload>,
    archiveCollection: Collection<ArchiveItemWithIngestion>,
    error: LLMParseError,
    jobLogger: Logger
): Promise<IngestionResult> {
    const { group_id, message_id, archive_collection } = job.data;
    jobLogger.error(
        { error: error.message, raw_response: error.rawResponse },
        'llm_parse_error'
    );
    await new IngestionCollections(db).deadLetters().updateOne(
        { _id: generateDeadLetterId(group_id, message_id) },
        {
            $setOnInsert: {
                _id: generateDeadLetterId(group_id, message_id),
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
    await setStage(archiveCollection, message_id, 'llm_parse_error');
    return { success: true, reason: 'parse_error' };
}

/**
 * Records a message the classifier judged not to be a post, for auditing.
 *
 * @param {Db} db - Database holding the invalid listing log.
 * @param {Collection<ArchiveItemWithIngestion>} archiveCollection - Archive shard.
 * @param {ArchiveItemWithIngestion} archiveItem - The message.
 * @param {string} listingId - ID the post would have had.
 * @param {string | null} reason - Why the classifier rejected it.
 * @returns {Promise<IngestionResult>} The invalid result.
 */
export async function recordInvalidPost(
    db: Db,
    archiveCollection: Collection<ArchiveItemWithIngestion>,
    archiveItem: ArchiveItemWithIngestion,
    listingId: string,
    reason: string | null
): Promise<IngestionResult> {
    await new IngestionCollections(db).invalidListings().updateOne(
        { _id: listingId },
        {
            $setOnInsert: {
                _id: listingId,
                group_id: archiveItem.group_id,
                message_id: archiveItem._id,
                text: archiveItem.text ?? '',
                created_at: archiveItem.created_at,
                llm_reason: reason ?? undefined,
                rejected_at: new Date().toISOString(),
            },
        },
        { upsert: true }
    );
    await setStage(archiveCollection, archiveItem._id, 'llm_invalid');
    return { success: true, reason: 'llm_invalid' };
}

/**
 * Uploads a post's images to S3, recording any that fail.
 *
 * @param {Db} db - Database holding the failed upload log.
 * @param {string} listingId - Listing the images belong to.
 * @param {string} filenamePrefix - Prefix for the S3 file names, e.g. "housing".
 * @param {string} userId - GroupMe user ID, used in the S3 key.
 * @param {string[]} imageUrls - GroupMe image URLs.
 * @param {Logger} jobLogger - Logger bound to the job.
 * @returns {Promise<string[]>} S3 keys of the images that uploaded.
 */
export async function uploadPostImages(
    db: Db,
    listingId: string,
    filenamePrefix: string,
    userId: string,
    imageUrls: string[],
    jobLogger: Logger
): Promise<string[]> {
    const s3Keys: string[] = [];
    const failedUploads: Collection<FailedImageUpload> =
        db.collection('failed_img_uploads');

    for (let i = 0; i < imageUrls.length; i++) {
        try {
            const upload = await uploadImageToS3({
                userId,
                source: imageUrls[i],
                filename: `${filenamePrefix}_${listingId}_${i}`,
                quality: 85,
                maxWidth: 1920,
            });
            s3Keys.push(upload.s3Key);
        } catch (error) {
            const message =
                error instanceof Error ? error.message : String(error);
            jobLogger.warn(
                { index: i, imageUrl: imageUrls[i], error: message },
                's3_upload_failed'
            );
            await failedUploads.updateOne(
                { _id: `${listingId}_img_${i}` },
                {
                    $set: {
                        listingId,
                        originalUrl: imageUrls[i],
                        error: message,
                        failedAt: new Date().toISOString(),
                        userId,
                    },
                },
                { upsert: true }
            );
        }
    }

    return s3Keys;
}
