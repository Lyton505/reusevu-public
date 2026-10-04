/**
 * Lost And Found Message Processor
 *
 * Turns a claimed message from a lost and found GroupMe group into a lost or
 * found item, or applies it to one of the poster's open items. The ingestion
 * worker claims the message and skips system messages before handing off.
 *
 * People post in pieces (a photo, the item, then where it is a minute later)
 * and close their posts with follow-ups ("found it, thanks"). So each message
 * is classified alongside the poster's open items, and can:
 * - report a new lost or found item,
 * - update an open item (location, where it is now, details, or a repost),
 * - resolve an open item, which takes it off the feed.
 *
 * Processing Pipeline:
 * 1. Skip quote-replies from anyone but the item's poster
 * 2. Wait for the poster's earlier messages to finish first
 * 3. Pair photos and moderate them
 * 4. Classify with the poster's open items as context
 * 5. Create, update, or resolve the item
 */

import type { Job } from 'bullmq';
import type { Collection, Db } from 'mongodb';
import type { Logger } from 'pino';

import type {
    ArchiveItemWithIngestion,
    IngestionJobPayload,
    IngestionResult,
} from '../types/ingestion.js';
import {
    LOST_FOUND_COLLECTIONS,
    type LostFoundItemDocument,
    type LostFoundLLMOutputDocument,
} from '../types/lostFound.js';
import { generateListingId } from '../utils/listingId.js';
import { getQuotedMessageIds } from '../utils/replyTarget.js';
import {
    RekognitionRateLimitError,
    type RekognitionService,
} from '../services/rekognition.js';
import {
    LLMParseError,
    LLMRateLimitError,
    type LLMService,
} from '../services/llm.js';
import {
    LOST_FOUND_PROMPT_VERSION,
    type LostFoundClassifierOutput,
} from '../services/lostFoundPrompt.js';
import { notifyListingCreated } from '../utils/discordWebhook.js';
import { invalidateCachePattern } from '../utils/redis.js';
import { QuotedMessagePendingError } from './sellerReplyProcessor.js';
import {
    findPostImages,
    moderatePostImages,
    recordInvalidPost,
    recordParseError,
    releaseClaim,
    setStage,
    uploadPostImages,
} from './postProcessing.js';

/**
 * How far back a follow-up can refer to an open item, in seconds (30 days).
 * People repost a lost item for weeks.
 */
const FOLLOW_UP_WINDOW_SECONDS = 30 * 24 * 60 * 60;

/**
 * Photo labels passed to the classifier, most confident first.
 */
const MAX_PHOTO_LABELS = 6;

/**
 * Open items shown to the classifier as context, newest first.
 */
const MAX_CONTEXT_ITEMS = 3;

/**
 * An earlier message from the same poster this recent must be processed
 * first, so a follow-up sent a minute after its post finds the item.
 */
const PENDING_PREDECESSOR_SECONDS = 30 * 60;

export interface LostFoundProcessorDeps {
    db: Db;
    llmService: LLMService;
    rekognitionService: RekognitionService;
    logger: Logger;
}

/**
 * Clears cached lost and found feed responses after an item changes.
 *
 * @returns {Promise<void>} Resolves once the cache is cleared.
 */
async function invalidateLostFoundCache(): Promise<void> {
    await invalidateCachePattern('lost-found:*');
}

/**
 * Finds an earlier text message from the same poster that has not finished
 * processing yet.
 *
 * @param {Collection<ArchiveItemWithIngestion>} archiveCollection - Archive shard.
 * @param {ArchiveItemWithIngestion} archiveItem - The current message.
 * @returns {Promise<string | null>} The pending message ID, or null.
 */
async function findPendingPredecessor(
    archiveCollection: Collection<ArchiveItemWithIngestion>,
    archiveItem: ArchiveItemWithIngestion
): Promise<string | null> {
    const pending = await archiveCollection.findOne(
        {
            group_id: archiveItem.group_id,
            user_id: archiveItem.user_id,
            system: false,
            text: { $gt: '' },
            created_at: {
                $gte: archiveItem.created_at - PENDING_PREDECESSOR_SECONDS,
                $lte: archiveItem.created_at,
            },
            // Messages sent in the same second are ordered by ID, which
            // GroupMe issues in sending order, so two of them never wait on
            // each other.
            $and: [
                {
                    $or: [
                        { created_at: { $lt: archiveItem.created_at } },
                        { _id: { $lt: archiveItem._id } },
                    ],
                },
                {
                    $or: [
                        { ingested: { $ne: true } },
                        { ingested_stage: 'claimed' },
                    ],
                },
            ],
        },
        { projection: { _id: 1 } }
    );
    return pending?._id ?? null;
}

/**
 * Applies a follow-up to one of the poster's open items: new details, a
 * repost, or resolution.
 *
 * @param {Collection<LostFoundItemDocument>} items - Item collection.
 * @param {LostFoundItemDocument} target - The item the follow-up is about.
 * @param {LostFoundClassifierOutput} output - The classification.
 * @param {ArchiveItemWithIngestion} archiveItem - The follow-up message.
 * @param {string[]} s3Keys - Photos uploaded from the follow-up, if any.
 * @param {string[]} imageUrls - GroupMe URLs of those photos.
 * @returns {Promise<void>} Resolves once the item is updated.
 */
async function applyFollowUp(
    items: Collection<LostFoundItemDocument>,
    target: LostFoundItemDocument,
    output: LostFoundClassifierOutput,
    archiveItem: ArchiveItemWithIngestion,
    s3Keys: string[],
    imageUrls: string[]
): Promise<void> {
    if (output.kind === 'resolved') {
        await items.updateOne(
            { _id: target._id },
            {
                $set: {
                    status: 'resolved',
                    resolved_at: new Date(
                        archiveItem.created_at * 1000
                    ).toISOString(),
                },
                $addToSet: { followup_message_ids: archiveItem._id },
            }
        );
        return;
    }

    // An update only fills in what the follow-up says; it never blanks a
    // field the original post set.
    const changes: Partial<LostFoundItemDocument> = {};
    if (output.item) changes.item = output.item;
    if (output.description) changes.description = output.description;
    if (output.color) changes.color = output.color;
    if (output.brand) changes.brand = output.brand;
    if (output.location) changes.location = output.location;
    if (output.current_location) {
        changes.current_location = output.current_location;
    }
    if (output.happened_on) changes.happened_on = output.happened_on;
    if (s3Keys.length > 0 && !target.listing_img_s3_keys?.length) {
        changes.listing_img_s3_keys = s3Keys;
        changes.image_urls = imageUrls;
    }

    await items.updateOne(
        { _id: target._id },
        {
            ...(Object.keys(changes).length > 0 && { $set: changes }),
            $max: { last_posted_at: archiveItem.created_at },
            $addToSet: { followup_message_ids: archiveItem._id },
        }
    );
}

/**
 * Processes one claimed message from a lost and found group.
 *
 * @param {Job<IngestionJobPayload>} job - The ingestion job.
 * @param {ArchiveItemWithIngestion} archiveItem - The claimed, non-system message.
 * @param {Collection<ArchiveItemWithIngestion>} archiveCollection - Archive shard.
 * @param {LostFoundProcessorDeps} deps - Shared services.
 * @returns {Promise<IngestionResult>} What became of the message.
 * @throws {QuotedMessagePendingError} When an earlier message from the
 *   poster is still being processed; the claim is released so BullMQ can
 *   retry once it has finished.
 * @throws {LLMRateLimitError} When OpenRouter rate limits; the claim is
 *   released so BullMQ can retry.
 */
export async function processLostFoundMessage(
    job: Job<IngestionJobPayload>,
    archiveItem: ArchiveItemWithIngestion,
    archiveCollection: Collection<ArchiveItemWithIngestion>,
    deps: LostFoundProcessorDeps
): Promise<IngestionResult> {
    const { db, llmService, rekognitionService } = deps;
    const { group_id, message_id } = job.data;
    const jobLogger = deps.logger.child({
        job_id: job.id,
        group_id,
        message_id,
        pipeline: 'lost_found',
    });
    const items = db.collection<LostFoundItemDocument>(
        LOST_FOUND_COLLECTIONS.ITEMS
    );
    const itemId = generateListingId(group_id, message_id);

    const messageText = archiveItem.text?.trim() ?? '';
    if (!messageText) {
        await setStage(archiveCollection, message_id, 'empty_skipped');
        return { success: true, reason: 'llm_invalid' };
    }

    // ==================== STEP 1: Replies ====================
    // A quote-reply only matters from the poster of the item it quotes;
    // anyone else is saying "that's mine" or giving advice.
    const quotedIds = getQuotedMessageIds(archiveItem);
    let quotedItem: LostFoundItemDocument | null = null;
    if (quotedIds.length > 0) {
        quotedItem = await items.findOne({
            $or: [
                {
                    _id: {
                        $in: quotedIds.map((id) =>
                            generateListingId(group_id, id)
                        ),
                    },
                },
                { followup_message_ids: { $in: quotedIds } },
            ],
        });
        if (!quotedItem || quotedItem.user_id !== archiveItem.user_id) {
            await setStage(archiveCollection, message_id, 'listing_reply');
            return { success: true, reason: 'listing_reply' };
        }
    }

    // ==================== STEP 2: Wait For Earlier Messages ====================
    const pendingId = await findPendingPredecessor(
        archiveCollection,
        archiveItem
    );
    const mayDefer = job.attemptsMade + 1 < (job.opts.attempts ?? 1);
    if (pendingId && mayDefer) {
        jobLogger.info(
            { pending_message_id: pendingId },
            'waiting_for_earlier'
        );
        await releaseClaim(archiveCollection, message_id);
        throw new QuotedMessagePendingError(pendingId);
    }

    // ==================== STEP 3: Photos ====================
    await job.updateProgress(20);
    const imageUrls = await findPostImages(
        archiveCollection,
        archiveItem,
        jobLogger
    );
    const rejection = await moderatePostImages({
        db,
        rekognitionService,
        archiveCollection,
        archiveItem,
        text: messageText,
        imageUrls,
        jobLogger,
    });
    if (rejection) return rejection;

    // Found posts are often just a place and a photo ("Carm window"), so
    // what the photo shows is the only way to name the item.
    let photoLabels: string[] | null = null;
    if (imageUrls.length > 0) {
        photoLabels = [];
        if (rekognitionService.isEnabled()) {
            try {
                const labels = await rekognitionService.detectLabelsForImages(
                    imageUrls.slice(0, 1),
                    10,
                    70
                );
                photoLabels = labels
                    .slice(0, MAX_PHOTO_LABELS)
                    .map((label) => label.Name);
            } catch (error) {
                if (error instanceof RekognitionRateLimitError) {
                    await releaseClaim(archiveCollection, message_id);
                    throw error;
                }
                jobLogger.warn(
                    { error: (error as Error).message },
                    'photo_labels_failed_continuing'
                );
            }
        }
    }

    // ==================== STEP 4: Classification ====================
    await job.updateProgress(50);
    const recent = await items
        .find({
            group_id,
            user_id: archiveItem.user_id,
            status: 'active',
            last_posted_at: {
                $gte: archiveItem.created_at - FOLLOW_UP_WINDOW_SECONDS,
                $lte: archiveItem.created_at,
            },
        })
        .sort({ last_posted_at: -1 })
        .limit(MAX_CONTEXT_ITEMS)
        .toArray();
    const context = quotedItem
        ? [
              quotedItem,
              ...recent.filter((open) => open._id !== quotedItem!._id),
          ].slice(0, MAX_CONTEXT_ITEMS)
        : recent;

    let llmResult;
    try {
        llmResult = await llmService.classifyLostFoundMessage(
            messageText,
            archiveItem.created_at,
            photoLabels,
            context.map((open) => ({
                kind: open.kind,
                item: open.item,
                location: open.location,
                current_location: open.current_location,
                posted_at: open.last_posted_at,
            })),
            { job_id: job.id, group_id, message_id }
        );
    } catch (error) {
        if (error instanceof LLMRateLimitError) {
            await releaseClaim(archiveCollection, message_id);
            throw error;
        }
        if (error instanceof LLMParseError) {
            return recordParseError(
                db,
                job,
                archiveCollection,
                error,
                jobLogger
            );
        }
        throw error;
    }

    const output = llmResult.output;
    await db
        .collection<LostFoundLLMOutputDocument>(
            LOST_FOUND_COLLECTIONS.LLM_OUTPUTS
        )
        .updateOne(
            { _id: itemId },
            {
                $setOnInsert: {
                    _id: itemId,
                    group_id,
                    message_id,
                    prompt_version: LOST_FOUND_PROMPT_VERSION,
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
        {
            kind: output.kind,
            context_items: context.length,
            tokens_used: llmResult.tokensUsed,
        },
        'lost_found_llm_complete'
    );

    if (output.kind === 'invalid') {
        return recordInvalidPost(
            db,
            archiveCollection,
            archiveItem,
            itemId,
            output.reason
        );
    }

    // ==================== STEP 5: Apply ====================
    await job.updateProgress(70);

    if (output.kind === 'update' || output.kind === 'resolved') {
        const target = context[output.previous_item! - 1];
        const s3Keys =
            output.kind === 'update' &&
            imageUrls.length > 0 &&
            !target.listing_img_s3_keys?.length
                ? await uploadPostImages(
                      db,
                      target._id,
                      'lostfound',
                      archiveItem.user_id,
                      imageUrls,
                      jobLogger
                  )
                : [];
        await applyFollowUp(
            items,
            target,
            output,
            archiveItem,
            s3Keys,
            imageUrls
        );
        await invalidateLostFoundCache();
        jobLogger.info(
            { item_id: target._id, kind: output.kind },
            'lost_found_follow_up_applied'
        );
        await setStage(archiveCollection, message_id, 'seller_reply', {
            reply_listing_id: target._id,
        });
        return {
            success: true,
            reason: 'seller_reply',
            listing_id: target._id,
        };
    }

    const s3Keys = await uploadPostImages(
        db,
        itemId,
        'lostfound',
        archiveItem.user_id,
        imageUrls,
        jobLogger
    );

    const document: LostFoundItemDocument = {
        _id: itemId,
        source: 'groupme',
        source_id: message_id,
        group_id,

        kind: output.kind,
        item: output.item!,
        category: output.category ?? 'other',
        description: output.description ?? messageText.substring(0, 300),
        color: output.color,
        brand: output.brand,
        location: output.location,
        current_location: output.current_location,
        happened_on: output.happened_on,

        original_text: messageText,
        image_urls: imageUrls,
        ...(s3Keys.length > 0 && { listing_img_s3_keys: s3Keys }),
        created_at: archiveItem.created_at,
        last_posted_at: archiveItem.created_at,
        followup_message_ids: [],

        user_id: archiveItem.user_id,
        user_name: archiveItem.name,
        user_avatar_url: archiveItem.avatar_url ?? null,

        ingested_at: new Date().toISOString(),
        llm_model: llmResult.model,
        llm_prompt_version: LOST_FOUND_PROMPT_VERSION,

        status: 'active',
    };

    await items.updateOne(
        { _id: itemId },
        { $setOnInsert: document },
        { upsert: true }
    );
    await setStage(archiveCollection, message_id, 'listing_created');
    await invalidateLostFoundCache();

    notifyListingCreated(
        itemId,
        `[${output.kind}] ${document.item}`,
        archiveItem.name,
        group_id,
        imageUrls
    );

    await job.updateProgress(100);
    jobLogger.info(
        {
            item_id: itemId,
            kind: output.kind,
            category: document.category,
            location: document.location,
        },
        'lost_found_item_created'
    );

    return { success: true, reason: 'listing_created', listing_id: itemId };
}
