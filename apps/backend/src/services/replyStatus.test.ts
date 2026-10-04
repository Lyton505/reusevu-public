import assert from 'node:assert/strict';

import { describe, it } from 'node:test';

import { LLMParseError } from './llmErrors.js';
import {
    buildReplyStatusUserContent,
    parseReplyJudgement,
} from './replyStatus.js';

describe('parseReplyJudgement', () => {
    it('parses a plain JSON judgement', () => {
        assert.deepEqual(
            parseReplyJudgement(
                '{"status":"sold","new_price":null,"confidence":"high"}'
            ),
            { status: 'sold', new_price: null, confidence: 'high' }
        );
    });

    it('strips a markdown code fence', () => {
        assert.deepEqual(
            parseReplyJudgement(
                '```json\n{"status":"available","new_price":"40","confidence":"high"}\n```'
            ),
            { status: 'available', new_price: 40, confidence: 'high' }
        );
    });

    it('treats an unreadable or negative price as no price', () => {
        assert.equal(
            parseReplyJudgement(
                '{"status":"none","new_price":"cheap","confidence":"low"}'
            ).new_price,
            null
        );
        assert.equal(
            parseReplyJudgement(
                '{"status":"none","new_price":-5,"confidence":"low"}'
            ).new_price,
            null
        );
    });

    it('treats a blank price as no price rather than zero', () => {
        assert.equal(
            parseReplyJudgement(
                '{"status":"none","new_price":"","confidence":"high"}'
            ).new_price,
            null
        );
    });

    it('treats booleans, arrays, and huge numbers as no price', () => {
        for (const value of ['false', '[]', '1000000']) {
            assert.equal(
                parseReplyJudgement(
                    `{"status":"none","new_price":${value},"confidence":"high"}`
                ).new_price,
                null,
                value
            );
        }
    });

    it('accepts a status with stray case or whitespace', () => {
        assert.equal(
            parseReplyJudgement(
                '{"status":" Sold ","new_price":null,"confidence":"high"}'
            ).status,
            'sold'
        );
    });

    it('defaults an unknown confidence to low', () => {
        assert.equal(
            parseReplyJudgement('{"status":"sold","new_price":null}')
                .confidence,
            'low'
        );
    });

    it('rejects an unknown status', () => {
        assert.throws(
            () =>
                parseReplyJudgement(
                    '{"status":"maybe","new_price":null,"confidence":"high"}'
                ),
            LLMParseError
        );
    });

    it('rejects text that is not JSON', () => {
        assert.throws(() => parseReplyJudgement('Sold!'), LLMParseError);
    });
});

describe('buildReplyStatusUserContent', () => {
    it('includes the listing, its price, and the reply', () => {
        const content = buildReplyStatusUserContent({
            listingTitle: 'Carpet',
            listingText: 'Carpet like new, $30 obo',
            listingPrice: 30,
            replyText: 'Carpet is gone',
        });

        assert.match(content, /Carpet like new, \$30 obo/);
        assert.match(content, /Listed price: \$30/);
        assert.match(content, /Carpet is gone/);
    });

    it('includes the quoted thread message only when given', () => {
        const input = {
            listingTitle: 'Desk',
            listingText: 'Desk $40',
            listingPrice: 40,
            replyText: 'Yes still available',
        };

        assert.doesNotMatch(
            buildReplyStatusUserContent(input),
            /answering this message/
        );
        assert.match(
            buildReplyStatusUserContent({
                ...input,
                quotedText: 'Is this still available?',
            }),
            /answering this message in the thread:\nIs this still available\?/
        );
    });

    it('describes a missing price as best offer', () => {
        assert.match(
            buildReplyStatusUserContent({
                listingTitle: 'Desk',
                listingText: 'Desk',
                listingPrice: null,
                replyText: 'Sold',
            }),
            /Listed price: best offer/
        );
    });
});
