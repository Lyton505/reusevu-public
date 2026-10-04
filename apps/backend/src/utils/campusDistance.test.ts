import assert from 'node:assert/strict';

import { describe, it } from 'node:test';

import {
    RAND_DINING_HALL,
    bearingFromRand,
    computeCampusDistance,
    haversineKm,
    isNearCampus,
} from './campusDistance.js';

// About 1 km north of Rand along the meridian.
const ONE_KM_NORTH = {
    lat: RAND_DINING_HALL.lat + 0.008993,
    lng: RAND_DINING_HALL.lng,
};

describe('haversineKm', () => {
    it('measures zero between a point and itself', () => {
        assert.equal(haversineKm(RAND_DINING_HALL, RAND_DINING_HALL), 0);
    });

    it('measures about 1 km for 0.009 degrees of latitude', () => {
        const km = haversineKm(RAND_DINING_HALL, ONE_KM_NORTH);
        assert.ok(Math.abs(km - 1) < 0.01, `expected ~1 km, got ${km}`);
    });
});

describe('computeCampusDistance', () => {
    it('estimates walking time from a geocoded point', () => {
        const distance = computeCampusDistance(ONE_KM_NORTH, 5, 'drive');
        assert.equal(distance.distance_source, 'geocoded');
        // 1 km * 1.3 detour / 80 m per minute
        assert.equal(distance.walk_minutes_to_rand, 16);
        assert.equal(distance.sort_minutes, 16);
        assert.equal(distance.miles_to_rand, 0.6);
    });

    it('never reports less than a minute', () => {
        const distance = computeCampusDistance(RAND_DINING_HALL, null, null);
        assert.equal(distance.walk_minutes_to_rand, 1);
    });

    it('uses a stated walking time when there is no point', () => {
        const distance = computeCampusDistance(null, 15, 'walk');
        assert.deepEqual(distance, {
            walk_minutes_to_rand: 15,
            miles_to_rand: null,
            distance_source: 'stated',
            sort_minutes: 15,
        });
    });

    it('sorts a stated drive time without showing it as a walk', () => {
        const distance = computeCampusDistance(null, 5, 'drive');
        assert.equal(distance.walk_minutes_to_rand, null);
        assert.equal(distance.distance_source, 'stated');
        assert.equal(distance.sort_minutes, 20);
    });

    it('reports nothing without a point or a full claim', () => {
        assert.equal(
            computeCampusDistance(null, 10, null).distance_source,
            null
        );
        assert.equal(
            computeCampusDistance(null, null, null).sort_minutes,
            null
        );
    });
});

describe('bearingFromRand', () => {
    it('points north, east, south, and west', () => {
        const { lat, lng } = RAND_DINING_HALL;
        assert.equal(bearingFromRand({ lat: lat + 0.01, lng }), 0);
        assert.equal(bearingFromRand({ lat, lng: lng + 0.01 }), 90);
        assert.equal(bearingFromRand({ lat: lat - 0.01, lng }), 180);
        assert.equal(bearingFromRand({ lat, lng: lng - 0.01 }), 270);
    });

    it('places 2517 Fairfax Ave south-southwest of Rand', () => {
        const bearing = bearingFromRand({ lat: 36.1346449, lng: -86.8092666 });
        assert.ok(bearing > 190 && bearing < 240, `got ${bearing}`);
    });
});

describe('isNearCampus', () => {
    it('accepts a point in Nashville', () => {
        assert.equal(isNearCampus({ lat: 36.1627, lng: -86.7816 }), true);
    });

    it('rejects a point in another city', () => {
        // Elliston Place, Memphis
        assert.equal(isNearCampus({ lat: 35.1417, lng: -90.0254 }), false);
    });
});
