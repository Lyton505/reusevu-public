import assert from 'node:assert/strict';

import { describe, it } from 'node:test';

import type Redis from 'ioredis';

import {
    DUPLICATE_WINDOW_SECONDS,
    buildFingerprintKey,
    claimFingerprint,
    isSameItem,
    matchSameItem,
    normalizeListingText,
    pairDuplicates,
    selectImageMatchCandidates,
    type DuplicateCandidate,
} from './listingDuplicates.js';

/**
 * Build a listing with only the fields duplicate matching reads.
 * @param overrides - Fields that vary between test cases.
 * @returns A duplicate candidate for one seller.
 */
function makeListing(
    overrides: Partial<DuplicateCandidate> = {}
): DuplicateCandidate {
    return {
        user_id: 'user-1',
        created_at: 1_700_000_000,
        title: 'Dimmable Floor Lamp',
        price: 25,
        original_text: 'Selling a dimmable floor lamp, like new. $25',
        ...overrides,
    };
}

/**
 * In-memory stand-in for the two Redis commands the claim uses.
 *
 * Expiry is ignored; the claim logic never depends on it within one test.
 */
class FakeRedis {
    readonly store = new Map<string, string>();

    /**
     * Mirrors SET key value EX seconds [NX].
     * @param key - Key to write.
     * @param value - Value to store.
     * @param args - Expiry arguments, optionally followed by 'NX'.
     * @returns 'OK' when written, null when NX found an existing key.
     */
    async set(
        key: string,
        value: string,
        ...args: Array<string | number>
    ): Promise<'OK' | null> {
        if (args.includes('NX') && this.store.has(key)) return null;
        this.store.set(key, value);
        return 'OK';
    }

    /**
     * Mirrors GET key.
     * @param key - Key to read.
     * @returns The stored value, or null.
     */
    async get(key: string): Promise<string | null> {
        return this.store.get(key) ?? null;
    }
}

/**
 * Narrow the fake to the client type the claim accepts.
 * @param fake - The in-memory fake.
 * @returns The fake typed as an ioredis client.
 */
function asRedis(fake: FakeRedis): Redis {
    // The claim only calls set and get, which the fake implements.
    return fake as unknown as Redis;
}

describe('normalizeListingText', () => {
    it('ignores case, punctuation, emoji, and spacing', () => {
        assert.equal(
            normalizeListingText('  Carpet!!  $30 \u{1F525}\nDM me '),
            normalizeListingText('carpet 30 dm me')
        );
    });

    it('returns an empty string for missing text', () => {
        assert.equal(normalizeListingText(undefined), '');
    });
});

describe('isSameItem', () => {
    it('matches identical message text posted to another group', () => {
        assert.ok(isSameItem(makeListing(), makeListing({ title: 'Lamp' })));
    });

    it('matches reworded posts with the same title and price', () => {
        assert.ok(
            isSameItem(
                makeListing(),
                makeListing({ original_text: 'Floor lamp for sale $25 dm' })
            )
        );
    });

    it('keeps the same title at a different price apart', () => {
        assert.equal(
            isSameItem(
                makeListing({ original_text: 'a' }),
                makeListing({ original_text: 'b', price: 40 })
            ),
            false
        );
    });

    it('does not match two listings on empty text alone', () => {
        assert.equal(
            isSameItem(
                makeListing({ original_text: '', title: 'Desk' }),
                makeListing({ original_text: '', title: 'Chair' })
            ),
            false
        );
    });

    it('needs a stated price to match on title', () => {
        // Same title, two different pairs of shoes, neither priced.
        assert.equal(
            isSameItem(
                makeListing({
                    title: 'Sabrina 3s',
                    original_text: 'Selling sabrina 3s size 12',
                    price: null,
                }),
                makeListing({
                    title: 'Sabrina 3s',
                    original_text: 'Selling sabrina 3s size 10.5',
                    price: undefined,
                })
            ),
            false
        );
    });

    it('needs a stated price to match on photo', () => {
        // One photo reused for the same shoe in two sizes, neither priced.
        assert.equal(
            isSameItem(
                makeListing({
                    original_text: 'Selling sabrina 3s size 12',
                    price: undefined,
                    image_hash: 'f0f0f0f0f0f0f0f0',
                }),
                makeListing({
                    original_text: 'Selling sabrina 3s size 10.5',
                    price: null,
                    image_hash: 'f0f0f0f0f0f0f0f0',
                })
            ),
            false
        );
    });
});

describe('matchSameItem', () => {
    const photo = 'f0f0f0f0f0f0f0f0';
    const recompressed = 'f0f0f0f0f0f0f0f1';
    const otherPhoto = '0f0f0f0f0f0f0f0f';

    it('matches a reworded post with the same photo and price', () => {
        assert.equal(
            matchSameItem(
                makeListing({ title: 'Carpet', image_hash: photo }),
                makeListing({
                    original_text: 'Area rug for sale, 25',
                    title: 'Area Rug',
                    image_hash: recompressed,
                })
            ),
            'image'
        );
    });

    it('keeps the same photo at a different price apart', () => {
        assert.equal(
            matchSameItem(
                makeListing({ title: 'Carpet', image_hash: photo }),
                makeListing({
                    original_text: 'Area rug for sale, 30',
                    title: 'Area Rug',
                    image_hash: recompressed,
                    price: 30,
                })
            ),
            null
        );
    });

    it('keeps different photos at the same price apart', () => {
        assert.equal(
            matchSameItem(
                makeListing({ title: 'Desk', image_hash: photo }),
                makeListing({
                    original_text: 'b',
                    title: 'Chair',
                    image_hash: otherPhoto,
                })
            ),
            null
        );
    });

    it('ignores the photo when either listing has no hash', () => {
        assert.equal(
            matchSameItem(
                makeListing({ title: 'Desk', image_hash: photo }),
                makeListing({ original_text: 'b', title: 'Chair' })
            ),
            null
        );
    });
});

describe('selectImageMatchCandidates', () => {
    it('selects only listings sharing a seller and price in the window', () => {
        const lamp = makeListing({ created_at: 0 });
        const lampRepost = makeListing({ created_at: 100 });
        const pricier = makeListing({ created_at: 200, price: 90 });
        const otherSeller = makeListing({ user_id: 'user-2' });
        const early = makeListing({ user_id: 'user-3', created_at: 0 });
        const tooLate = makeListing({
            user_id: 'user-3',
            created_at: DUPLICATE_WINDOW_SECONDS + 1,
        });

        assert.deepEqual(
            selectImageMatchCandidates([
                lamp,
                lampRepost,
                pricier,
                otherSeller,
                early,
                tooLate,
            ]),
            [lamp, lampRepost]
        );
    });
});

describe('buildFingerprintKey', () => {
    it('gives cross-posts with cosmetic edits the same key', () => {
        assert.equal(
            buildFingerprintKey('user-1', 'Carpet $30!'),
            buildFingerprintKey('user-1', 'carpet 30')
        );
    });

    it('scopes keys to the seller', () => {
        assert.notEqual(
            buildFingerprintKey('user-1', 'Carpet $30'),
            buildFingerprintKey('user-2', 'Carpet $30')
        );
    });
});

describe('claimFingerprint', () => {
    const key = buildFingerprintKey('user-1', 'Carpet $30');

    it('lets the first listing claim the text', async () => {
        const redis = new FakeRedis();
        const owner = await claimFingerprint(
            asRedis(redis),
            key,
            'gm:a:1',
            async () => true
        );

        assert.equal(owner, null);
        assert.equal(redis.store.get(key), 'gm:a:1');
    });

    it('reports the owner to a cross-post from another group', async () => {
        const redis = new FakeRedis();
        await claimFingerprint(asRedis(redis), key, 'gm:a:1', async () => true);

        const owner = await claimFingerprint(
            asRedis(redis),
            key,
            'gm:b:2',
            async () => true
        );

        assert.equal(owner, 'gm:a:1');
        assert.equal(redis.store.get(key), 'gm:a:1');
    });

    it('lets a retry of the owning job through', async () => {
        const redis = new FakeRedis();
        await claimFingerprint(asRedis(redis), key, 'gm:a:1', async () => true);

        const owner = await claimFingerprint(
            asRedis(redis),
            key,
            'gm:a:1',
            async () => true
        );

        assert.equal(owner, null);
    });

    it('hands the claim over once the owner is taken down', async () => {
        const redis = new FakeRedis();
        await claimFingerprint(asRedis(redis), key, 'gm:a:1', async () => true);

        const owner = await claimFingerprint(
            asRedis(redis),
            key,
            'gm:b:2',
            async () => false
        );

        assert.equal(owner, null);
        assert.equal(redis.store.get(key), 'gm:b:2');
    });
});

describe('pairDuplicates', () => {
    it('keeps the earliest post and pairs every repost with it', () => {
        const first = makeListing({ created_at: 100 });
        const second = makeListing({ created_at: 200 });
        const third = makeListing({ created_at: 300 });

        const pairs = pairDuplicates([third, first, second]);

        assert.deepEqual(pairs, [
            { duplicate: second, original: first, match: 'text' },
            { duplicate: third, original: first, match: 'text' },
        ]);
    });

    it('leaves the same item from different sellers alone', () => {
        const pairs = pairDuplicates([
            makeListing({ user_id: 'user-1' }),
            makeListing({ user_id: 'user-2' }),
        ]);

        assert.deepEqual(pairs, []);
    });

    it('leaves reposts outside the window alone', () => {
        const pairs = pairDuplicates([
            makeListing({ created_at: 0 }),
            makeListing({ created_at: DUPLICATE_WINDOW_SECONDS + 1 }),
        ]);

        assert.deepEqual(pairs, []);
    });
});
