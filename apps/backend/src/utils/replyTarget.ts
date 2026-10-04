/**
 * GroupMe Reply Targets
 *
 * A GroupMe quote-reply names the message it quotes (`reply_id`) and the
 * message that started the thread (`base_reply_id`). Either can be the
 * listing a seller is updating. Archiving copies both to the top level of
 * the document; older documents may only have them in the raw attachment.
 */

import type { ArchiveItemWithIngestion } from '../types/ingestion.js';
import type { GroupMeAttachment } from '../types/groupme.js';

/**
 * Lists the messages a reply quotes, nearest first.
 *
 * @param {ArchiveItemWithIngestion} message - Archived GroupMe message.
 * @returns {string[]} The quoted message ID, then the thread root when it
 *   differs; empty when the message is not a reply.
 */
export function getQuotedMessageIds(
    message: ArchiveItemWithIngestion
): string[] {
    const attachments = message.raw?.attachments as
        | GroupMeAttachment[]
        | undefined;
    const attachment = Array.isArray(attachments)
        ? attachments.find((candidate) => candidate.type === 'reply')
        : undefined;

    const replyId = message.reply_id || attachment?.reply_id;
    if (!replyId) return [];

    const baseReplyId = message.base_reply_id || attachment?.base_reply_id;
    return baseReplyId && baseReplyId !== replyId
        ? [replyId, baseReplyId]
        : [replyId];
}
