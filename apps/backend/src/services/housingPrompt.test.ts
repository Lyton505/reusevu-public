import assert from 'node:assert/strict';

import { describe, it } from 'node:test';

import { LLMParseError } from './llmErrors.js';
import {
    buildHousingUserContent,
    parseHousingClassification,
} from './housingPrompt.js';

const OFFER = {
    kind: 'offering',
    reason: null,
    title: 'Private room in 2B2B on Elliston Place',
    summary: 'One room in an unfurnished 2B2B, lease from August 1.',
    listing_type: 'private_room',
    lease_type: 'lease',
    monthly_rent: 890,
    monthly_rent_max: null,
    rent_note: '$1,780 total ($890 per room)',
    utilities_included: false,
    bedrooms: 2,
    bathrooms: 2,
    private_bathroom: true,
    furnished: false,
    in_unit_laundry: null,
    parking: null,
    pets_allowed: null,
    gender_preference: null,
    available_from: '2026-08-01',
    available_until: null,
    location_query: '2325 Elliston Place, Nashville, TN',
    location_label: 'Elliston Place',
    stated_minutes_to_campus: 1,
    stated_travel_mode: 'walk',
};

describe('buildHousingUserContent', () => {
    it('includes the posting date so months resolve to a year', () => {
        const content = buildHousingUserContent('Room available', 1783641600);
        assert.match(content, /^Posted on: 2026-07-10/);
        assert.match(content, /Room available$/);
    });
});

describe('parseHousingClassification', () => {
    it('parses a full offering', () => {
        const parsed = parseHousingClassification(JSON.stringify(OFFER));
        assert.equal(parsed.kind, 'offering');
        assert.equal(parsed.monthly_rent, 890);
        assert.equal(parsed.location_label, 'Elliston Place');
        assert.equal(parsed.available_from, '2026-08-01');
        assert.equal(parsed.stated_travel_mode, 'walk');
    });

    it('strips a markdown code fence', () => {
        const parsed = parseHousingClassification(
            '```json\n' + JSON.stringify(OFFER) + '\n```'
        );
        assert.equal(parsed.kind, 'offering');
    });

    it('rejects output without a valid kind', () => {
        assert.throws(
            () => parseHousingClassification('{"kind": "selling"}'),
            LLMParseError
        );
        assert.throws(
            () => parseHousingClassification('not json'),
            LLMParseError
        );
    });

    it('nulls unusable fields instead of failing', () => {
        const parsed = parseHousingClassification(
            JSON.stringify({
                ...OFFER,
                listing_type: 'castle',
                furnished: 'yes',
                available_from: 'August 1',
                bedrooms: -1,
            })
        );
        assert.equal(parsed.listing_type, null);
        assert.equal(parsed.furnished, null);
        assert.equal(parsed.available_from, null);
        assert.equal(parsed.bedrooms, null);
    });

    it('reads dollar strings as numbers', () => {
        const parsed = parseHousingClassification(
            JSON.stringify({ ...OFFER, monthly_rent: '$1,050' })
        );
        assert.equal(parsed.monthly_rent, 1050);
    });

    it('orders a reversed range and collapses an equal one', () => {
        const reversed = parseHousingClassification(
            JSON.stringify({
                ...OFFER,
                monthly_rent: 600,
                monthly_rent_max: 550,
            })
        );
        assert.equal(reversed.monthly_rent, 550);
        assert.equal(reversed.monthly_rent_max, 600);

        const equal = parseHousingClassification(
            JSON.stringify({
                ...OFFER,
                monthly_rent: 600,
                monthly_rent_max: 600,
            })
        );
        assert.equal(equal.monthly_rent_max, null);
    });

    it("uses a seeker's budget cap as their rent", () => {
        const parsed = parseHousingClassification(
            JSON.stringify({
                ...OFFER,
                kind: 'seeking',
                monthly_rent: null,
                monthly_rent_max: 1000,
            })
        );
        assert.equal(parsed.monthly_rent, 1000);
        assert.equal(parsed.monthly_rent_max, null);
    });

    it('drops a location label without a query', () => {
        const parsed = parseHousingClassification(
            JSON.stringify({ ...OFFER, location_query: null })
        );
        assert.equal(parsed.location_label, null);
    });

    it('keeps the reason for an invalid post', () => {
        const parsed = parseHousingClassification(
            JSON.stringify({
                kind: 'invalid',
                reason: 'Selling a couch',
                title: '',
                summary: '',
            })
        );
        assert.equal(parsed.kind, 'invalid');
        assert.equal(parsed.reason, 'Selling a couch');
        assert.equal(parsed.monthly_rent, null);
    });
});
