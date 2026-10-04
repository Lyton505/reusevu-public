/**
 * Housing Message Processor
 *
 * Turns a claimed message from a housing GroupMe group into a housing
 * listing. The ingestion worker claims the message and skips system messages
 * before handing off here, the same way direct listings branch off.
 *
 * Processing Pipeline:
 * 1. Quote-replies: the poster's reply under their own listing can mark it
 *    filled or bump it; no reply becomes a listing
 * 2. Pair images from the message or an image-only message next to it
 * 3. Run AWS Rekognition moderation on the images
 * 4. Classify with the housing prompt (offering, seeking, or invalid)
 * 5. Fold reposts into the poster's existing listing instead of duplicating
 * 6. Geocode the location and compute walking time to Rand
 * 7. Upload images to S3 and create the housing listing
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
import {
    HOUSING_COLLECTIONS,
    type HousingListingDocument,
    type HousingLLMOutputDocument,
} from '../types/housing.js';
import type { FailedImageUpload } from '../types/s3.js';
import { IngestionCollections } from '../utils/ingestionSchema.js';
import { generateDeadLetterId, generateListingId } from '../utils/listingId.js';
import {
    findAdjacentImageMessage,
    getArchivedMessageImageUrls,
} from '../utils/adjacentMessageImages.js';
import { getQuotedMessageIds } from '../utils/replyTarget.js';
import { computeCampusDistance } from '../utils/campusDistance.js';
import {
    REPOST_WINDOW_SECONDS,
    isHousingRepost,
} from '../utils/housingReposts.js';
import {
    RekognitionRateLimitError,
    RekognitionImageError,
    type RekognitionService,
} from '../services/rekognition.js';
import {
    LLMParseError,
    LLMRateLimitError,
    type LLMService,
} from '../services/llm.js';
import { HOUSING_PROMPT_VERSION } from '../services/housingPrompt.js';
import {
    GeocodingError,
    type GeocodeResult,
    type GeocodingService,
} from '../services/geocoding.js';
import { uploadImageToS3 } from '../services/s3.js';
import {
    notifyListingCreated,
    notifyRekognitionRejected,
} from '../utils/discordWebhook.js';
import { invalidateCachePattern } from '../utils/redis.js';

/**
 * Replies from someone other than the poster at least this long are
 * classified as posts in their own right.
 */
const MIN_CLASSIFIED_REPLY_LENGTH = 80;

export interface HousingProcessorDeps {
    db: Db;
    llmService: LLMService;
    rekognitionService: RekognitionService;
    geocodingService: GeocodingService;
    logger: Logger;
}

/**
 * Records the terminal ingestion stage of an archived message.
 *
 * @param {Collection<ArchiveItemWithIngestion>} archiveCollection - Archive shard.
 * @param {string} messageId - The message.
 * @param {IngestionStage} stage - Where processing ended.
 * @param {Partial<ArchiveItemWithIngestion>} [extra] - Extra fields to set.
 * @returns {Promise<void>} Resolves once the archive item is updated.
 */
async function setStage(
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
async function releaseClaim(
    archiveCollection: Collection<ArchiveItemWithIngestion>,
    messageId: string
): Promise<void> {
    await archiveCollection.updateOne(
        { _id: messageId },
        { $set: { ingested: false, ingested_stage: undefined } }
    );
}

/**
 * Clears cached housing feed responses after a listing changes.
 *
 * @returns {Promise<void>} Resolves once the cache is cleared.
 */
async function invalidateHousingCache(): Promise<void> {
    await invalidateCachePattern('housing:*');
}

/**
 * Handles a quote-reply in a housing group.
 *
 * The poster's own reply under their listing is judged: "taken" or "lease
 * signed" marks it filled, and "still available" bumps it like a repost.
 * Short replies from anyone else are questions or chatter and are skipped;
 * longer ones are left for classification.
 *
 * @param {ArchiveItemWithIngestion} archiveItem - The reply message.
 * @param {Collection<ArchiveItemWithIngestion>} archiveCollection - Archive shard.
 * @param {HousingProcessorDeps} deps - Shared services.
 * @param {Logger} jobLogger - Logger bound to the job.
 * @returns {Promise<IngestionResult | null>} The outcome, or null when the
 *   message should be classified as a post.
 */
async function handleHousingReply(
    archiveItem: ArchiveItemWithIngestion,
    archiveCollection: Collection<ArchiveItemWithIngestion>,
    deps: HousingProcessorDeps,
    jobLogger: Logger
): Promise<IngestionResult | null> {
    const quotedIds = getQuotedMessageIds(archiveItem);
    if (quotedIds.length === 0) return null;

    const listings = deps.db.collection<HousingListingDocument>(
        HOUSING_COLLECTIONS.LISTINGS
    );
    const listing = await listings.findOne({
        $or: [
            {
                _id: {
                    $in: quotedIds.map((id) =>
                        generateListingId(archiveItem.group_id, id)
                    ),
                },
            },
            { repost_message_ids: { $in: quotedIds } },
        ],
    });

    const replyText = archiveItem.text?.trim() ?? '';

    if (!listing || listing.user_id !== archiveItem.user_id) {
        // People answer seekers by replying with their own place, so a
        // substantial reply is classified like any post; short ones are
        // "interested!" or "DM'd you".
        if (replyText.length >= MIN_CLASSIFIED_REPLY_LENGTH) {
            return null;
        }
        await setStage(archiveCollection, archiveItem._id, 'listing_reply');
        return { success: true, reason: 'listing_reply' };
    }

    if (!replyText) {
        await setStage(archiveCollection, archiveItem._id, 'seller_reply', {
            reply_listing_id: listing._id,
        });
        return {
            success: true,
            reason: 'seller_reply',
            listing_id: listing._id,
        };
    }

    let judgement;
    try {
        ({ judgement } = await deps.llmService.judgeSellerReply(
            {
                listingTitle: listing.title,
                listingText: listing.original_text,
                listingPrice: listing.monthly_rent,
                replyText,
            },
            { group_id: archiveItem.group_id, message_id: archiveItem._id }
        ));
    } catch (error) {
        if (error instanceof LLMRateLimitError) {
            await releaseClaim(archiveCollection, archiveItem._id);
        }
        throw error;
    }

    if (judgement.status === 'sold' && judgement.confidence === 'high') {
        await listings.updateOne(
            { _id: listing._id },
            {
                $set: {
                    status: 'filled',
                    filled_at: new Date().toISOString(),
                },
            }
        );
        await invalidateHousingCache();
    } else if (judgement.status === 'available') {
        await listings.updateOne(
            { _id: listing._id },
            { $max: { last_posted_at: archiveItem.created_at } }
        );
        await invalidateHousingCache();
    }

    jobLogger.info(
        { listing_id: listing._id, status: judgement.status },
        'housing_reply_judged'
    );
    await setStage(archiveCollection, archiveItem._id, 'seller_reply', {
        reply_listing_id: listing._id,
    });
    return { success: true, reason: 'seller_reply', listing_id: listing._id };
}

/**
 * Uploads a post's images to S3, recording any that fail.
 *
 * @param {Db} db - Database holding the failed upload log.
 * @param {string} listingId - Listing the images belong to.
 * @param {string} userId - GroupMe user ID, used in the S3 key.
 * @param {string[]} imageUrls - GroupMe image URLs.
 * @param {Logger} jobLogger - Logger bound to the job.
 * @returns {Promise<string[]>} S3 keys of the images that uploaded.
 */
async function uploadHousingImages(
    db: Db,
    listingId: string,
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
                filename: `housing_${listingId}_${i}`,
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

/**
 * Processes one claimed message from a housing group.
 *
 * @param {Job<IngestionJobPayload>} job - The ingestion job.
 * @param {ArchiveItemWithIngestion} archiveItem - The claimed, non-system message.
 * @param {Collection<ArchiveItemWithIngestion>} archiveCollection - Archive shard.
 * @param {HousingProcessorDeps} deps - Shared services.
 * @returns {Promise<IngestionResult>} What became of the message.
 * @throws {LLMRateLimitError} When OpenRouter rate limits; the claim is
 *   released so BullMQ can retry.
 * @throws {RekognitionRateLimitError} When Rekognition rate limits; the claim
 *   is released so BullMQ can retry.
 */
export async function processHousingMessage(
    job: Job<IngestionJobPayload>,
    archiveItem: ArchiveItemWithIngestion,
    archiveCollection: Collection<ArchiveItemWithIngestion>,
    deps: HousingProcessorDeps
): Promise<IngestionResult> {
    const { db, llmService, rekognitionService, geocodingService } = deps;
    const { group_id, message_id, archive_collection } = job.data;
    const jobLogger = deps.logger.child({
        job_id: job.id,
        group_id,
        message_id,
        pipeline: 'housing',
    });
    const collections = new IngestionCollections(db);
    const listings = db.collection<HousingListingDocument>(
        HOUSING_COLLECTIONS.LISTINGS
    );

    // ==================== STEP 1: Replies ====================
    const replyResult = await handleHousingReply(
        archiveItem,
        archiveCollection,
        deps,
        jobLogger
    );
    if (replyResult) return replyResult;

    const messageText = archiveItem.text?.trim() ?? '';
    if (!messageText) {
        await setStage(archiveCollection, message_id, 'empty_skipped');
        return { success: true, reason: 'llm_invalid' };
    }

    // ==================== STEP 2: Images ====================
    await job.updateProgress(20);
    let imageUrls = getArchivedMessageImageUrls(archiveItem);
    if (imageUrls.length === 0) {
        const adjacent = await findAdjacentImageMessage(
            archiveCollection,
            archiveItem
        );
        if (adjacent) {
            imageUrls = getArchivedMessageImageUrls(adjacent);
            jobLogger.info(
                { image_source_message_id: adjacent._id },
                'adjacent_image_message_paired'
            );
        }
    }

    // ==================== STEP 3: Moderation ====================
    if (imageUrls.length > 0 && rekognitionService.isEnabled()) {
        await job.updateProgress(30);
        try {
            const moderation =
                await rekognitionService.moderateImages(imageUrls);
            if (moderation.isFlagged) {
                const labels = moderation.allLabels.map(
                    (l) => l.Name || 'unknown'
                );
                jobLogger.warn({ labels }, 'rekognition_reject');
                await collections.awsRejected().updateOne(
                    { _id: generateDeadLetterId(group_id, message_id) },
                    {
                        $setOnInsert: {
                            _id: generateDeadLetterId(group_id, message_id),
                            group_id,
                            message_id,
                            created_at: archiveItem.created_at,
                            text: messageText,
                            image_urls: imageUrls,
                            moderation_labels: moderation.allLabels,
                            rejected_at: new Date().toISOString(),
                        },
                    },
                    { upsert: true }
                );
                await setStage(
                    archiveCollection,
                    message_id,
                    'rekognition_reject'
                );
                notifyRekognitionRejected(
                    message_id,
                    group_id,
                    messageText,
                    imageUrls,
                    labels
                );
                return {
                    success: true,
                    reason: 'rekognition_reject',
                    flagged_images: moderation.flaggedImages.length,
                };
            }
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
        }
    }

    // ==================== STEP 4: Classification ====================
    await job.updateProgress(50);
    const listingId = generateListingId(group_id, message_id);

    let llmResult;
    try {
        llmResult = await llmService.classifyHousingMessage(
            messageText,
            archiveItem.created_at,
            { job_id: job.id, group_id, message_id }
        );
    } catch (error) {
        if (error instanceof LLMRateLimitError) {
            await releaseClaim(archiveCollection, message_id);
            throw error;
        }
        if (error instanceof LLMParseError) {
            jobLogger.error(
                { error: error.message, raw_response: error.rawResponse },
                'housing_llm_parse_error'
            );
            await collections.deadLetters().updateOne(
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
        throw error;
    }

    const output = llmResult.output;
    await db
        .collection<HousingLLMOutputDocument>(HOUSING_COLLECTIONS.LLM_OUTPUTS)
        .updateOne(
            { _id: listingId },
            {
                $setOnInsert: {
                    _id: listingId,
                    group_id,
                    message_id,
                    prompt_version: HOUSING_PROMPT_VERSION,
                    model: llmResult.model,
                    input_text: messageText,
                    raw_response: llmResult.rawResponse,
                    parsed_output: output,
                    created_at: new Date().toISOString(),
                    tokens_used: llmResult.tokensUsed,
                },
            },
            { upsert: true }
        );

    jobLogger.info(
        { kind: output.kind, tokens_used: llmResult.tokensUsed },
        'housing_llm_complete'
    );

    if (output.kind === 'invalid') {
        await collections.invalidListings().updateOne(
            { _id: listingId },
            {
                $setOnInsert: {
                    _id: listingId,
                    group_id,
                    message_id,
                    text: messageText,
                    created_at: archiveItem.created_at,
                    llm_reason: output.reason ?? undefined,
                    rejected_at: new Date().toISOString(),
                },
            },
            { upsert: true }
        );
        await setStage(archiveCollection, message_id, 'llm_invalid');
        return { success: true, reason: 'llm_invalid' };
    }

    const kind = output.kind;
    const title = output.title || messageText.substring(0, 70);

    // ==================== STEP 5: Reposts ====================
    await job.updateProgress(60);
    const recent = await listings
        .find({
            user_id: archiveItem.user_id,
            kind,
            status: 'active',
            last_posted_at: {
                $gte: archiveItem.created_at - REPOST_WINDOW_SECONDS,
            },
            _id: { $ne: listingId },
        })
        .sort({ last_posted_at: -1 })
        .limit(20)
        .toArray();

    const original = recent.find((existing) =>
        isHousingRepost(
            {
                user_id: archiveItem.user_id,
                kind,
                original_text: messageText,
                title,
                monthly_rent: output.monthly_rent,
                location_label: output.location_label,
            },
            existing
        )
    );

    if (original) {
        await listings.updateOne(
            { _id: original._id },
            {
                $max: { last_posted_at: archiveItem.created_at },
                $addToSet: { repost_message_ids: message_id },
            }
        );
        await invalidateHousingCache();
        jobLogger.info({ duplicate_of: original._id }, 'housing_repost_bumped');
        await setStage(archiveCollection, message_id, 'duplicate_skipped', {
            duplicate_of: original._id,
        });
        return { success: true, reason: 'duplicate', listing_id: original._id };
    }

    // ==================== STEP 6: Distance To Rand ====================
    await job.updateProgress(70);
    let geocoded: GeocodeResult | null = null;
    if (output.location_query) {
        try {
            geocoded = await geocodingService.geocode(output.location_query);
        } catch (error) {
            // A refused lookup only costs precision; the stated time is
            // still used, so the listing goes ahead.
            if (!(error instanceof GeocodingError)) throw error;
            jobLogger.warn({ error: error.message }, 'geocoding_failed');
        }
    }
    const distance = computeCampusDistance(
        geocoded?.point ?? null,
        output.stated_minutes_to_campus,
        output.stated_travel_mode
    );

    // ==================== STEP 7: Images And Listing ====================
    await job.updateProgress(80);
    const s3Keys = await uploadHousingImages(
        db,
        listingId,
        archiveItem.user_id,
        imageUrls,
        jobLogger
    );

    const document: HousingListingDocument = {
        _id: listingId,
        source: 'groupme',
        source_id: message_id,
        group_id,

        kind,
        title,
        summary: output.summary || messageText.substring(0, 300),
        listing_type: output.listing_type,
        lease_type: output.lease_type,
        monthly_rent: output.monthly_rent,
        monthly_rent_max: output.monthly_rent_max,
        rent_note: output.rent_note,
        utilities_included: output.utilities_included,
        bedrooms: output.bedrooms,
        bathrooms: output.bathrooms,
        private_bathroom: output.private_bathroom,
        furnished: output.furnished,
        in_unit_laundry: output.in_unit_laundry,
        parking: output.parking,
        pets_allowed: output.pets_allowed,
        gender_preference: output.gender_preference,
        available_from: output.available_from,
        available_until: output.available_until,

        location_query: output.location_query,
        location_label: output.location_label,
        location: geocoded
            ? {
                  type: 'Point',
                  coordinates: [geocoded.point.lng, geocoded.point.lat],
              }
            : null,
        formatted_address: geocoded?.formatted_address ?? null,
        geocode_provider: geocoded?.provider ?? null,
        walk_minutes_to_rand: distance.walk_minutes_to_rand,
        miles_to_rand: distance.miles_to_rand,
        distance_source: distance.distance_source,
        sort_minutes: distance.sort_minutes,
        stated_minutes_to_campus: output.stated_minutes_to_campus,
        stated_travel_mode: output.stated_travel_mode,

        original_text: messageText,
        image_urls: imageUrls,
        ...(s3Keys.length > 0 && { listing_img_s3_keys: s3Keys }),
        created_at: archiveItem.created_at,
        last_posted_at: archiveItem.created_at,
        repost_message_ids: [],

        user_id: archiveItem.user_id,
        user_name: archiveItem.name,
        user_avatar_url: archiveItem.avatar_url ?? null,

        ingested_at: new Date().toISOString(),
        llm_model: llmResult.model,
        llm_prompt_version: HOUSING_PROMPT_VERSION,

        status: 'active',
    };

    await listings.updateOne(
        { _id: listingId },
        { $setOnInsert: document },
        { upsert: true }
    );
    await setStage(archiveCollection, message_id, 'listing_created');
    await invalidateHousingCache();

    notifyListingCreated(
        listingId,
        `[housing:${kind}] ${title}`,
        archiveItem.name,
        group_id,
        imageUrls
    );

    await job.updateProgress(100);
    jobLogger.info(
        {
            listing_id: listingId,
            kind,
            monthly_rent: output.monthly_rent,
            walk_minutes_to_rand: distance.walk_minutes_to_rand,
            distance_source: distance.distance_source,
        },
        'housing_listing_created'
    );

    return { success: true, reason: 'listing_created', listing_id: listingId };
}
