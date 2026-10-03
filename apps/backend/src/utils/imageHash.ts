/**
 * Perceptual Image Hashing
 *
 * Computes a difference hash (dHash) of an image: a 64-bit fingerprint that
 * stays nearly the same when the same photo is re-uploaded, resized, or
 * re-compressed, as happens when a seller cross-posts to another GroupMe
 * group or when a listing image is converted to WebP for S3. Similar images
 * produce hashes that differ in only a few bits.
 */

import sharp from 'sharp';

/**
 * Largest number of differing bits (out of 64) at which two hashes are
 * treated as the same photo. Re-encodes of one photo typically land within a
 * few bits; unrelated photos land far apart.
 */
export const MAX_IMAGE_HASH_DISTANCE = 6;

const HASH_WIDTH = 8;
const HASH_HEIGHT = 8;

/**
 * Computes the difference hash of an image.
 *
 * The image is shrunk to a 9x8 grayscale grid, and each bit records whether
 * a pixel is darker than its right-hand neighbour, which captures the photo's
 * structure while discarding size, compression, and color shifts.
 *
 * @param {Buffer} image - Encoded image bytes in any format sharp reads.
 * @returns {Promise<string>} The hash as 16 hexadecimal characters.
 * @throws {Error} If the image cannot be decoded.
 */
export async function computeImageHash(image: Buffer): Promise<string> {
    const pixels = await sharp(image)
        .rotate() // Apply EXIF orientation so rotated copies still match
        .grayscale()
        .resize(HASH_WIDTH + 1, HASH_HEIGHT, { fit: 'fill' })
        .raw()
        .toBuffer();

    let hash = 0n;
    for (let row = 0; row < HASH_HEIGHT; row++) {
        for (let col = 0; col < HASH_WIDTH; col++) {
            const left = pixels[row * (HASH_WIDTH + 1) + col];
            const right = pixels[row * (HASH_WIDTH + 1) + col + 1];
            hash = (hash << 1n) | (left < right ? 1n : 0n);
        }
    }

    return hash.toString(16).padStart(16, '0');
}

/**
 * Downloads an image and computes its difference hash.
 *
 * @param {string} url - Publicly fetchable image URL.
 * @returns {Promise<string>} The hash as 16 hexadecimal characters.
 * @throws {Error} If the download fails or the image cannot be decoded.
 */
export async function fetchImageHash(url: string): Promise<string> {
    const response = await fetch(url);
    if (!response.ok) {
        throw new Error(
            `Failed to download image: ${response.status} ${response.statusText}`
        );
    }

    return computeImageHash(Buffer.from(await response.arrayBuffer()));
}

/**
 * Counts the bits that differ between two image hashes.
 *
 * @param {string} a - Hash from computeImageHash.
 * @param {string} b - Hash from computeImageHash.
 * @returns {number} Hamming distance, from 0 (identical) to 64.
 */
export function imageHashDistance(a: string, b: string): number {
    let diff = BigInt(`0x${a}`) ^ BigInt(`0x${b}`);
    let count = 0;

    while (diff > 0n) {
        count += Number(diff & 1n);
        diff >>= 1n;
    }

    return count;
}
