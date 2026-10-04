import assert from 'node:assert/strict';

import { describe, it } from 'node:test';

import type { ArchiveItemWithIngestion } from '../types/ingestion.js';
import { getQuotedMessageIds } from './replyTarget.js';

/**
 * Build an archived message carrying the given attachments.
 * @param attachments - Raw GroupMe attachments.
 * @returns An archived message for reply extraction tests.
 */
function makeMessage(
    attachments: Array<Record<string, unknown>>
): ArchiveItemWithIngestion {
    return {
        _id: 'm-1',
        group_id: 'g-1',
        user_id: 'u-1',
        created_at: 1,
        text: 'Sold',
        raw: { attachments },
    } as unknown as ArchiveItemWithIngestion;
}

describe('getQuotedMessageIds', () => {
    it('returns the quoted message for a direct reply', () => {
        assert.deepEqual(
            getQuotedMessageIds(
                makeMessage([
                    { type: 'reply', reply_id: 'a', base_reply_id: 'a' },
                ])
            ),
            ['a']
        );
    });

    it('returns the quoted message then the thread root', () => {
        assert.deepEqual(
            getQuotedMessageIds(
                makeMessage([
                    { type: 'reply', reply_id: 'b', base_reply_id: 'a' },
                ])
            ),
            ['b', 'a']
        );
    });

    it('returns nothing for a message that is not a reply', () => {
        assert.deepEqual(
            getQuotedMessageIds(makeMessage([{ type: 'image', url: 'x' }])),
            []
        );
    });

    it('reads the top-level reply fields when the attachment is missing', () => {
        assert.deepEqual(
            getQuotedMessageIds({
                reply_id: 'b',
                base_reply_id: 'a',
                raw: {},
            } as unknown as ArchiveItemWithIngestion),
            ['b', 'a']
        );
    });

    it('prefers the top-level fields over the attachment', () => {
        assert.deepEqual(
            getQuotedMessageIds({
                reply_id: 'top',
                raw: {
                    attachments: [
                        {
                            type: 'reply',
                            reply_id: 'raw',
                            base_reply_id: 'raw',
                        },
                    ],
                },
            } as unknown as ArchiveItemWithIngestion),
            ['top', 'raw']
        );
    });

    it('returns nothing when attachments are missing', () => {
        assert.deepEqual(
            getQuotedMessageIds({
                raw: {},
            } as unknown as ArchiveItemWithIngestion),
            []
        );
    });
});
