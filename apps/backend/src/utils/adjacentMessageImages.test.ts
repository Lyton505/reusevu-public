import assert from 'node:assert/strict';

import { describe, it } from 'node:test';

import type { ArchiveItemWithIngestion } from '../types/ingestion.js';
import { selectAdjacentImageMessage } from './adjacentMessageImages.js';

interface MessageOverrides {
    createdAt: number;
    id?: string;
    groupId?: string;
    userId?: string;
    text?: string;
    imageUrls?: string[];
    system?: boolean;
}

/**
 * Build the minimum archived GroupMe message needed by the pairing rules.
 * @param overrides - Message fields that vary between test cases.
 * @returns A complete archive item suitable for selection tests.
 */
function makeMessage(overrides: MessageOverrides): ArchiveItemWithIngestion {
    const {
        id = `message-${overrides.createdAt}`,
        groupId = 'group-1',
        userId = 'user-1',
        createdAt,
        text = '',
        imageUrls = [],
        system = false,
    } = overrides;

    return {
        _id: id,
        avatar_url: null,
        created_at: createdAt,
        favorited_by: [],
        group_id: groupId,
        ingestion: {
            source: 'webhook',
            fetched_at: '2026-09-05T00:00:00.000Z',
        },
        name: 'Seller',
        raw: {
            attachments: imageUrls.map((url) => ({ type: 'image', url })),
        },
        system,
        text,
        user_id: userId,
    } as unknown as ArchiveItemWithIngestion;
}

describe('selectAdjacentImageMessage', () => {
    it('pairs an immediately previous image-only message from the same user', () => {
        const current = makeMessage({ createdAt: 100, text: 'Desk for sale' });
        const image = makeMessage({
            id: 'image',
            createdAt: 99,
            imageUrls: ['https://example.com/desk.jpg'],
        });

        assert.equal(selectAdjacentImageMessage(current, [image, null]), image);
    });

    it('pairs an immediately next image-only message from the same user', () => {
        const current = makeMessage({ createdAt: 100, text: 'Desk for sale' });
        const image = makeMessage({
            id: 'image',
            createdAt: 101,
            imageUrls: ['https://example.com/desk.jpg'],
        });

        assert.equal(selectAdjacentImageMessage(current, [null, image]), image);
    });

    it('chooses the closest qualifying neighbor', () => {
        const current = makeMessage({ createdAt: 100, text: 'Desk for sale' });
        const previous = makeMessage({
            id: 'previous',
            createdAt: 95,
            imageUrls: ['https://example.com/previous.jpg'],
        });
        const next = makeMessage({
            id: 'next',
            createdAt: 102,
            imageUrls: ['https://example.com/next.jpg'],
        });

        assert.equal(
            selectAdjacentImageMessage(current, [previous, next]),
            next
        );
    });

    it('rejects a neighbor from another user', () => {
        const current = makeMessage({ createdAt: 100, text: 'Desk for sale' });
        const image = makeMessage({
            createdAt: 101,
            userId: 'user-2',
            imageUrls: ['https://example.com/desk.jpg'],
        });

        assert.equal(selectAdjacentImageMessage(current, [image]), null);
    });

    it('rejects image messages outside the pairing window', () => {
        const current = makeMessage({ createdAt: 100, text: 'Desk for sale' });
        const image = makeMessage({
            createdAt: 161,
            imageUrls: ['https://example.com/desk.jpg'],
        });

        assert.equal(selectAdjacentImageMessage(current, [image]), null);
    });

    it('rejects neighbors that also contain text', () => {
        const current = makeMessage({ createdAt: 100, text: 'Desk for sale' });
        const image = makeMessage({
            createdAt: 101,
            text: 'Unrelated listing',
            imageUrls: ['https://example.com/desk.jpg'],
        });

        assert.equal(selectAdjacentImageMessage(current, [image]), null);
    });

    it('rejects system-message neighbors', () => {
        const current = makeMessage({ createdAt: 100, text: 'Desk for sale' });
        const image = makeMessage({
            createdAt: 101,
            imageUrls: ['https://example.com/desk.jpg'],
            system: true,
        });

        assert.equal(selectAdjacentImageMessage(current, [image]), null);
    });

    it('does not add companion images to a message that has its own image', () => {
        const current = makeMessage({
            createdAt: 100,
            text: 'Desk for sale',
            imageUrls: ['https://example.com/desk.jpg'],
        });
        const image = makeMessage({
            createdAt: 101,
            imageUrls: ['https://example.com/other.jpg'],
        });

        assert.equal(selectAdjacentImageMessage(current, [image]), null);
    });
});
