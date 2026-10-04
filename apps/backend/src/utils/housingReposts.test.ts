import assert from 'node:assert/strict';

import { describe, it } from 'node:test';

import {
    isHousingRepost,
    normalizeHousingText,
    wordOverlap,
    type RepostCandidate,
} from './housingReposts.js';

const ORIGINAL: RepostCandidate = {
    user_id: 'u-1',
    kind: 'offering',
    original_text:
        "Hi everyone! I'm subleasing in June, a private bedroom in an all female shared housing at 2517 Fairfax Avenue. Rent is $800 per month (utilities not included).",
    title: 'Private room on Fairfax Ave for June sublet',
    monthly_rent: 800,
    location_label: 'Fairfax Avenue',
};

describe('normalizeHousingText', () => {
    it('drops repost markers', () => {
        assert.equal(
            normalizeHousingText('#Repost Room available'),
            'room available'
        );
        assert.equal(
            normalizeHousingText('Reposting: room available'),
            'room available'
        );
    });
});

describe('wordOverlap', () => {
    it('is 1 for the same words and 0 for none shared', () => {
        assert.equal(wordOverlap('a b c', 'c b a'), 1);
        assert.equal(wordOverlap('a b', 'c d'), 0);
        assert.equal(wordOverlap('', 'a'), 0);
    });
});

describe('isHousingRepost', () => {
    it('matches a tagged repost with a word changed', () => {
        const repost = {
            ...ORIGINAL,
            original_text:
                '#Repost ' +
                ORIGINAL.original_text.replace('in June', 'this June'),
        };
        assert.equal(isHousingRepost(repost, ORIGINAL), true);
    });

    it('matches a reworded post with the same rent and place', () => {
        const reworded = {
            ...ORIGINAL,
            original_text: 'June sublet on Fairfax, $800, female only, DM me',
            title: 'Female-only June sublet on Fairfax',
        };
        assert.equal(isHousingRepost(reworded, ORIGINAL), true);
    });

    it('does not match another poster', () => {
        assert.equal(
            isHousingRepost({ ...ORIGINAL, user_id: 'u-2' }, ORIGINAL),
            false
        );
    });

    it('does not match a seeker against an offer', () => {
        assert.equal(
            isHousingRepost({ ...ORIGINAL, kind: 'seeking' }, ORIGINAL),
            false
        );
    });

    it('does not match a second room at the same rent elsewhere', () => {
        const other = {
            ...ORIGINAL,
            original_text:
                'Also have a room on Blair Blvd, $800 a month, males only.',
            title: 'Room on Blair Blvd',
            location_label: 'Blair Blvd',
        };
        assert.equal(isHousingRepost(other, ORIGINAL), false);
    });

    it('does not match on rent when neither place nor title agree', () => {
        const other = {
            ...ORIGINAL,
            original_text: 'Different place entirely, $800.',
            title: 'Studio downtown',
            location_label: null,
        };
        assert.equal(isHousingRepost(other, ORIGINAL), false);
    });
});
