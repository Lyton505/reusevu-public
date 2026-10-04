import assert from 'node:assert/strict';

import { describe, it } from 'node:test';

import {
    FRESH_DROPS_MAX_AGE_DAYS,
    FRESH_DROPS_MIN_AGE_DAYS,
    getFreshDropsDay,
    getFreshDropsWindow,
    seededShuffle,
} from './freshDrops.js';

const MS_PER_DAY = 86_400_000;

/**
 * Builds a list of simple items with string ids.
 * @param count - How many items to build.
 * @returns Items with ids `item-0` through `item-(count - 1)`.
 */
function makeItems(count: number): Array<{ id: string }> {
    return Array.from({ length: count }, (_, index) => ({
        id: `item-${index}`,
    }));
}

describe('getFreshDropsDay', () => {
    it('uses the Nashville calendar date, not UTC', () => {
        // 03:00 UTC on Oct 4 is still the evening of Oct 3 in Chicago
        const lateEvening = new Date('2026-10-04T03:00:00Z');
        assert.equal(getFreshDropsDay(lateEvening), '2026-10-03');
    });

    it('rolls over after Nashville midnight', () => {
        // 06:00 UTC on Oct 4 is 01:00 CDT on Oct 4
        const afterMidnight = new Date('2026-10-04T06:00:00Z');
        assert.equal(getFreshDropsDay(afterMidnight), '2026-10-04');
    });
});

describe('getFreshDropsWindow', () => {
    it('spans listings 5 to 30 days old', () => {
        const { minCreatedAtMs, maxCreatedAtMs } =
            getFreshDropsWindow('2026-10-04');
        const anchor = Date.UTC(2026, 9, 4);
        assert.equal(
            minCreatedAtMs,
            anchor - FRESH_DROPS_MAX_AGE_DAYS * MS_PER_DAY
        );
        assert.equal(
            maxCreatedAtMs,
            anchor - FRESH_DROPS_MIN_AGE_DAYS * MS_PER_DAY
        );
    });

    it('rejects malformed days', () => {
        assert.throws(() => getFreshDropsWindow('10/04/2026'));
    });
});

describe('seededShuffle', () => {
    it('gives the same order for the same seed', () => {
        const items = makeItems(40);
        const first = seededShuffle(items, (item) => item.id, '2026-10-04');
        const second = seededShuffle(items, (item) => item.id, '2026-10-04');
        assert.deepEqual(first, second);
    });

    it('ignores the order items arrive in', () => {
        const items = makeItems(40);
        const reversed = [...items].reverse();
        assert.deepEqual(
            seededShuffle(items, (item) => item.id, '2026-10-04'),
            seededShuffle(reversed, (item) => item.id, '2026-10-04')
        );
    });

    it('changes the order on a different day', () => {
        const items = makeItems(40);
        const today = seededShuffle(items, (item) => item.id, '2026-10-04');
        const tomorrow = seededShuffle(items, (item) => item.id, '2026-10-05');
        assert.notDeepEqual(today, tomorrow);
    });

    it('keeps every item exactly once and leaves the input alone', () => {
        const items = makeItems(40);
        const snapshot = [...items];
        const shuffled = seededShuffle(items, (item) => item.id, 'seed');
        assert.deepEqual(items, snapshot);
        assert.deepEqual(
            shuffled.map((item) => item.id).sort(),
            snapshot.map((item) => item.id).sort()
        );
    });
});
