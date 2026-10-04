import assert from 'node:assert/strict';

import { describe, it } from 'node:test';

import { LLMParseError } from './llmErrors.js';
import {
    buildLostFoundUserContent,
    parseLostFoundClassification,
} from './lostFoundPrompt.js';

const FOUND = {
    kind: 'found',
    previous_item: null,
    reason: null,
    item: 'AirPods Pro case',
    category: 'earbuds',
    description: 'White AirPods Pro case on a bench.',
    color: 'white',
    brand: 'Apple',
    location: 'Stevenson Center 4',
    current_location: null,
    happened_on: '2026-09-08',
};

describe('buildLostFoundUserContent', () => {
    it('lists previous items with how long ago they were posted', () => {
        const content = buildLostFoundUserContent(
            'It was last in alumni hall',
            1790000000,
            null,
            [
                {
                    kind: 'lost',
                    item: 'Brown Beats Studio Pro',
                    location: null,
                    current_location: null,
                    posted_at: 1790000000 - 60,
                },
            ]
        );
        assert.match(content, /Photo attached: no/);
        assert.match(
            content,
            /1\. lost: Brown Beats Studio Pro, posted 1 minutes earlier/
        );
        assert.match(content, /Message:\nIt was last in alumni hall$/);
    });

    it('says none when the poster has no open items', () => {
        const content = buildLostFoundUserContent(
            'Morgan laundry room',
            1790000000,
            ['Key', 'Metal'],
            []
        );
        assert.match(content, /PREVIOUS ITEMS from this poster:\nnone/);
        assert.match(
            content,
            /Photo attached: yes \(detected in photo: Key, Metal\)/
        );
    });
});

describe('parseLostFoundClassification', () => {
    it('parses a found item', () => {
        const parsed = parseLostFoundClassification(JSON.stringify(FOUND), 0);
        assert.equal(parsed.kind, 'found');
        assert.equal(parsed.category, 'earbuds');
        assert.equal(parsed.location, 'Stevenson Center 4');
        assert.equal(parsed.previous_item, null);
    });

    it('rejects output without a valid kind', () => {
        assert.throws(
            () => parseLostFoundClassification('{"kind": "stolen"}', 0),
            LLMParseError
        );
        assert.throws(
            () => parseLostFoundClassification('nope', 0),
            LLMParseError
        );
    });

    it('applies an update to a listed previous item', () => {
        const parsed = parseLostFoundClassification(
            JSON.stringify({
                ...FOUND,
                kind: 'update',
                previous_item: 1,
                item: null,
                location: 'Alumni Hall',
            }),
            1
        );
        assert.equal(parsed.kind, 'update');
        assert.equal(parsed.previous_item, 1);
        assert.equal(parsed.location, 'Alumni Hall');
    });

    it('downgrades an update or resolution with no matching item', () => {
        const update = parseLostFoundClassification(
            JSON.stringify({ ...FOUND, kind: 'update', previous_item: 2 }),
            1
        );
        assert.equal(update.kind, 'invalid');

        const resolved = parseLostFoundClassification(
            JSON.stringify({ ...FOUND, kind: 'resolved', previous_item: null }),
            1
        );
        assert.equal(resolved.kind, 'invalid');
    });

    it('marks a new item with no name invalid', () => {
        const parsed = parseLostFoundClassification(
            JSON.stringify({ ...FOUND, item: '' }),
            0
        );
        assert.equal(parsed.kind, 'invalid');
        assert.equal(parsed.reason, 'no item named');
    });

    it('falls back to other for an unknown category', () => {
        const parsed = parseLostFoundClassification(
            JSON.stringify({ ...FOUND, category: 'umbrella' }),
            0
        );
        assert.equal(parsed.category, 'other');
    });

    it('drops an invalid date', () => {
        const parsed = parseLostFoundClassification(
            JSON.stringify({ ...FOUND, happened_on: 'yesterday' }),
            0
        );
        assert.equal(parsed.happened_on, null);
    });
});
