/**
 * S3 and CloudFront service for image upload and signed URL generation
 * Handles image compression, WebP conversion, and secure CloudFront delivery
 */

import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/cloudfront-signer';
import sharp from 'sharp';
import crypto from 'crypto';
import { config } from '../config/env.js';
import type {
    S3UploadResult,
    CloudFrontSignedUrlResult,
    ImageUploadOptions,
} from '../types/s3.js';

// Initialize S3 client
const s3Client = new S3Client({
    region: config.AWS_REGION,
    credentials: {
        accessKeyId: config.AWS_ACCESS_KEY_ID,
        secretAccessKey: config.AWS_SECRET_ACCESS_KEY,
    },
});

/**
 * Downloads an image from a URL
 *
 * @param url - The URL to download from
 * @returns Buffer containing the image data
 * @throws Error if download fails
 */
async function downloadImage(url: string): Promise<Buffer> {
    const response = await fetch(url);
    if (!response.ok) {
        throw new Error(
            `Failed to download image: ${response.status} ${response.statusText}`
        );
    }
    const arrayBuffer = await response.arrayBuffer();
    return Buffer.from(arrayBuffer);
}

/**
 * Compresses and converts an image to WebP format
 *
 * @param buffer - Source image buffer
 * @param quality - WebP quality (1-100, default 85)
 * @param maxWidth - Maximum width in pixels (default 1920)
 * @returns Object containing compressed buffer and metadata
 */
async function compressToWebP(
    buffer: Buffer,
    quality = 85,
    maxWidth = 1920
): Promise<{ buffer: Buffer; width: number; height: number }> {
    const image = sharp(buffer);
    const metadata = await image.metadata();

    const width = metadata.width || maxWidth;
    const targetWidth = Math.min(width, maxWidth);

    const compressed = await image
        .rotate() // Normalize EXIF orientation before resizing to maintain orientation
        .resize(targetWidth, null, {
            withoutEnlargement: true,
            fit: 'inside',
        })
        .webp({ quality, effort: 6 })
        .toBuffer({ resolveWithObject: true });

    return {
        buffer: compressed.data,
        width: compressed.info.width,
        height: compressed.info.height,
    };
}

/**
 * Generates a unique filename for S3 storage
 *
 * @param originalFilename - Optional original filename
 * @returns Unique filename with .webp extension
 */
function generateFilename(originalFilename?: string): string {
    const timestamp = Date.now();
    const randomHash = crypto.randomBytes(8).toString('hex');

    if (originalFilename) {
        const nameWithoutExt = originalFilename
            .replace(/\.[^/.]+$/, '')
            .replace(/[^a-zA-Z0-9-_]/g, '_')
            .substring(0, 50);
        return `${nameWithoutExt}_${timestamp}_${randomHash}.webp`;
    }

    return `image_${timestamp}_${randomHash}.webp`;
}

/**
 * Uploads an image to S3 with compression and WebP conversion
 *
 * @param options - Upload configuration options
 * @returns Upload result with S3 key and metadata
 * @throws Error if upload fails
 *
 * @example
 * ```typescript
 * const result = await uploadImageToS3({
 *   userId: 'user123',
 *   source: 'https://example.com/image.jpg',
 *   quality: 90,
 * });
 * console.log(result.s3Key); // jpegs/user123/image_1234567890_abc123.webp
 * ```
 */
export async function uploadImageToS3(
    options: ImageUploadOptions
): Promise<S3UploadResult> {
    const { userId, source, filename, quality = 85, maxWidth = 1920 } = options;

    // Download if source is a URL, otherwise use buffer
    const sourceBuffer =
        typeof source === 'string' ? await downloadImage(source) : source;

    // Compress and convert to WebP
    const { buffer, width, height } = await compressToWebP(
        sourceBuffer,
        quality,
        maxWidth
    );

    // Generate S3 key: jpegs/{userId}/{filename}.webp
    const fileName = generateFilename(filename);
    const s3Key = `jpegs/${userId}/${fileName}`;

    // Upload to S3
    const command = new PutObjectCommand({
        Bucket: config.AWS_S3_BUCKET,
        Key: s3Key,
        Body: buffer,
        ContentType: 'image/webp',
        CacheControl: 'public, max-age=31536000, immutable',
    });

    await s3Client.send(command);

    return {
        s3Key,
        size: buffer.length,
        originalFilename: filename || 'unknown',
        format: 'webp',
        dimensions: {
            width,
            height,
        },
    };
}

/**
 * Generates a CloudFront signed URL with 2-day expiration
 *
 * @param s3Key - S3 key/path of the file
 * @param expirationDays - Number of days until expiration (default: 2)
 * @returns Signed URL and expiration info
 *
 * @example
 * ```typescript
 * const signed = generateCloudFrontSignedUrl('jpegs/user123/image.webp');
 * console.log(signed.url); // https://d123.cloudfront.net/jpegs/user123/image.webp?Expires=...
 * console.log(new Date(signed.expiresAt)); // 2 days from now
 * ```
 */
export function generateCloudFrontSignedUrl(
    s3Key: string,
    expirationDays = 2
): CloudFrontSignedUrlResult {
    // CloudFront URL expires in specified days
    const expirationMs = expirationDays * 24 * 60 * 60 * 1000;
    const expiresAt = Date.now() + expirationMs;

    const resourceUrl = `https://${config.AWS_CLOUDFRONT_DISTRIBUTION_DOMAIN}/${s3Key}`;

    // Parse CloudFront private key (handle newlines in env var)
    const privateKey = config.AWS_CLOUDFRONT_PRIVATE_KEY.replace(/\\n/g, '\n');

    const url = getSignedUrl({
        url: resourceUrl,
        keyPairId: config.AWS_CLOUDFRONT_KEY_PAIR_ID,
        privateKey,
        dateLessThan: new Date(expiresAt).toISOString(),
    });

    return {
        url,
        expiresAt,
    };
}

/**
 * Uploads an image and returns a signed CloudFront URL
 * Convenience function that combines upload and URL generation
 *
 * @param options - Upload configuration options
 * @returns Object with upload result and signed URL
 *
 * @example
 * ```typescript
 * const result = await uploadAndGetSignedUrl({
 *   userId: 'user123',
 *   source: 'https://example.com/image.jpg',
 * });
 * console.log(result.uploadResult.s3Key);
 * console.log(result.signedUrl.url);
 * ```
 */
export async function uploadAndGetSignedUrl(
    options: ImageUploadOptions
): Promise<{
    uploadResult: S3UploadResult;
    signedUrl: CloudFrontSignedUrlResult;
}> {
    const uploadResult = await uploadImageToS3(options);
    const signedUrl = generateCloudFrontSignedUrl(uploadResult.s3Key);

    return {
        uploadResult,
        signedUrl,
    };
}

/**
 * Refreshes CloudFront signed URLs from S3 keys
 * Useful for regenerating expired URLs without re-uploading images
 *
 * @param s3Keys - Array of S3 keys to generate new signed URLs for
 * @returns Array of new signed URLs with expiration info
 *
 * @example
 * ```typescript
 * const s3Keys = ['jpegs/user123/image1.webp', 'jpegs/user123/image2.webp'];
 * const refreshed = refreshSignedUrls(s3Keys);
 * refreshed.forEach(({ url, expiresAt }) => {
 *   console.log(`New URL valid until: ${new Date(expiresAt)}`);
 * });
 * ```
 */
export function refreshSignedUrls(
    s3Keys: string[]
): CloudFrontSignedUrlResult[] {
    return s3Keys.map((s3Key) => generateCloudFrontSignedUrl(s3Key));
}

/**
 * Checks if a CloudFront URL needs refresh (expires within threshold)
 * Extracts expiration from URL query params
 *
 * @param url - CloudFront signed URL to check
 * @param thresholdHours - Hours before expiration to consider "needs refresh" (default 12)
 * @returns True if URL expires within threshold or is already expired
 *
 * @example
 * ```typescript
 * if (needsUrlRefresh(listing.listing_img_urls[0])) {
 *   // Regenerate URL from S3 key
 *   const newUrl = generateCloudFrontSignedUrl(listing.listing_img_s3_keys[0]);
 * }
 * ```
 */
export function needsUrlRefresh(
    url: string,
    thresholdHours: number = 12
): boolean {
    try {
        const urlObj = new URL(url);
        const expires = urlObj.searchParams.get('Expires');

        if (!expires) {
            // No expiration found, assume needs refresh
            return true;
        }

        const expiresAt = parseInt(expires, 10) * 1000; // Convert to milliseconds
        const thresholdMs = Date.now() + thresholdHours * 60 * 60 * 1000;

        return expiresAt < thresholdMs;
    } catch {
        // Invalid URL, assume needs refresh
        return true;
    }
}

/**
 * Generates signed CloudFront URLs from S3 keys
 * Returns array of URL strings for convenience in API responses
 *
 * @param s3Keys - Array of S3 keys
 * @returns Array of signed CloudFront URL strings
 *
 * @example
 * ```typescript
 * const urls = generateSignedUrlsForListing(['jpegs/user123/img1.webp', 'jpegs/user123/img2.webp']);
 * // ['https://d123.cloudfront.net/jpegs/user123/img1.webp?Expires=...', ...]
 * ```
 */
export function generateSignedUrlsForListing(s3Keys: string[]): string[] {
    return s3Keys.map((s3Key) => generateCloudFrontSignedUrl(s3Key).url);
}

/**
 * Interface for listing with S3 keys
 */
interface ListingWithS3Keys {
    listing_img_s3_keys?: string[];
    image_urls: string[];
}

/**
 * Gets signed CloudFront URLs for a listing
 * Generates fresh signed URLs from S3 keys if available,
 * otherwise falls back to original image_urls
 *
 * @param listing - Listing object with S3 keys and/or image URLs
 * @returns Array of image URLs (signed CloudFront URLs or original URLs)
 *
 * @example
 * ```typescript
 * const listing = await db.collection('listings').findOne({ _id: listingId });
 * const imageUrls = getSignedListingImages(listing);
 * // Fresh CloudFront signed URLs valid for 2 days
 * ```
 */
export function getSignedListingImages(listing: ListingWithS3Keys): string[] {
    // If S3 keys exist, generate fresh signed URLs
    if (listing.listing_img_s3_keys && listing.listing_img_s3_keys.length > 0) {
        return generateSignedUrlsForListing(listing.listing_img_s3_keys);
    }

    // Fall back to original image URLs (for non-migrated listings)
    return listing.image_urls;
}
