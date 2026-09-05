import type { Collection } from 'mongodb';
import type { ArchiveItemWithIngestion } from '../types/ingestion.js';
import type { GroupMeAttachment } from '../types/groupme.js';

export const ADJACENT_IMAGE_WINDOW_SECONDS = 60;

/**
 * Extract image URLs from an archived GroupMe message.
 * @param message - Archived message whose attachments should be inspected.
 * @returns Image attachment URLs in their original order.
 */
export function getArchivedMessageImageUrls(
    message: ArchiveItemWithIngestion
): string[] {
    const attachments = message.raw?.attachments as
        | GroupMeAttachment[]
        | undefined;

    if (!Array.isArray(attachments)) return [];

    return attachments
        .filter((attachment) => attachment.type === 'image' && attachment.url)
        .map((attachment) => attachment.url!);
}

/**
 * Select a safe image-only companion for a text-only GroupMe message.
 * @param current - Text-only message being converted into a listing.
 * @param candidates - Immediate previous and next messages in the group.
 * @param maxSeparationSeconds - Maximum time allowed between paired messages.
 * @returns The closest qualifying companion, or null.
 */
export function selectAdjacentImageMessage(
    current: ArchiveItemWithIngestion,
    candidates: Array<ArchiveItemWithIngestion | null>,
    maxSeparationSeconds = ADJACENT_IMAGE_WINDOW_SECONDS
): ArchiveItemWithIngestion | null {
    if (!current.text?.trim() || getArchivedMessageImageUrls(current).length) {
        return null;
    }

    const matches = candidates.filter(
        (candidate): candidate is ArchiveItemWithIngestion =>
            candidate !== null &&
            candidate.group_id === current.group_id &&
            candidate.user_id === current.user_id &&
            !candidate.system &&
            !candidate.text?.trim() &&
            getArchivedMessageImageUrls(candidate).length > 0 &&
            Math.abs(candidate.created_at - current.created_at) <=
                maxSeparationSeconds
    );

    matches.sort(
        (left, right) =>
            Math.abs(left.created_at - current.created_at) -
                Math.abs(right.created_at - current.created_at) ||
            left.created_at - right.created_at
    );

    return matches[0] ?? null;
}

/**
 * Find an immediately adjacent image-only message for a text-only listing.
 * Fetching neighbors before checking the sender ensures an intervening message
 * from another user prevents an incorrect pairing.
 * @param collection - Archived messages collection for the current group.
 * @param current - Text-only message being converted into a listing.
 * @returns A qualifying companion message, or null.
 */
export async function findAdjacentImageMessage(
    collection: Collection<ArchiveItemWithIngestion>,
    current: ArchiveItemWithIngestion
): Promise<ArchiveItemWithIngestion | null> {
    const commonFilter = {
        group_id: current.group_id,
    };

    const [previous, next] = await Promise.all([
        collection.findOne(
            {
                ...commonFilter,
                $or: [
                    { created_at: { $lt: current.created_at } },
                    {
                        created_at: current.created_at,
                        _id: { $lt: current._id },
                    },
                ],
            },
            { sort: { created_at: -1, _id: -1 } }
        ),
        collection.findOne(
            {
                ...commonFilter,
                $or: [
                    { created_at: { $gt: current.created_at } },
                    {
                        created_at: current.created_at,
                        _id: { $gt: current._id },
                    },
                ],
            },
            { sort: { created_at: 1, _id: 1 } }
        ),
    ]);

    return selectAdjacentImageMessage(current, [previous, next]);
}
