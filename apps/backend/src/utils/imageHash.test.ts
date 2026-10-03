import assert from 'node:assert/strict';

import { describe, it } from 'node:test';

import sharp from 'sharp';

import {
    MAX_IMAGE_HASH_DISTANCE,
    computeImageHash,
    imageHashDistance,
} from './imageHash.js';

/**
 * Render a test photo: a light background with dark shapes, encoded as PNG.
 * @param shapes - SVG markup for the dark shapes.
 * @returns PNG bytes of a 400x300 image.
 */
async function renderPhoto(shapes: string): Promise<Buffer> {
    const svg =
        '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300">' +
        `<rect width="400" height="300" fill="#eeeeee"/>${shapes}</svg>`;
    return sharp(Buffer.from(svg)).png().toBuffer();
}

const LAMP = '<rect x="180" y="40" width="40" height="220" fill="#222"/>';
const RUG =
    '<circle cx="300" cy="150" r="70" fill="#225"/>' +
    '<rect x="20" y="20" width="80" height="80" fill="#522"/>';

describe('computeImageHash', () => {
    it('returns 16 hexadecimal characters', async () => {
        const hash = await computeImageHash(await renderPhoto(LAMP));
        assert.match(hash, /^[0-9a-f]{16}$/);
    });

    it('matches the same photo after resizing and recompression', async () => {
        const original = await renderPhoto(LAMP);
        const reuploaded = await sharp(original)
            .resize(180)
            .jpeg({ quality: 40 })
            .toBuffer();

        const distance = imageHashDistance(
            await computeImageHash(original),
            await computeImageHash(reuploaded)
        );

        assert.ok(distance <= MAX_IMAGE_HASH_DISTANCE, `distance ${distance}`);
    });

    it('separates different photos', async () => {
        const distance = imageHashDistance(
            await computeImageHash(await renderPhoto(LAMP)),
            await computeImageHash(await renderPhoto(RUG))
        );

        assert.ok(distance > MAX_IMAGE_HASH_DISTANCE, `distance ${distance}`);
    });
});

describe('imageHashDistance', () => {
    it('counts differing bits', () => {
        assert.equal(
            imageHashDistance('0000000000000000', '0000000000000000'),
            0
        );
        assert.equal(
            imageHashDistance('0000000000000000', '000000000000000f'),
            4
        );
        assert.equal(
            imageHashDistance('0000000000000000', 'ffffffffffffffff'),
            64
        );
    });
});
