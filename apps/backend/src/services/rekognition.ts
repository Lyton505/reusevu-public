/**
 * AWS Rekognition Image Moderation Service
 *
 * Provides image content moderation using AWS Rekognition DetectModerationLabels API.
 * Used to filter inappropriate images before LLM processing.
 */

import {
    RekognitionClient,
    DetectModerationLabelsCommand,
    DetectLabelsCommand,
} from '@aws-sdk/client-rekognition';
import sharp from 'sharp';
import { config } from '../config/env.js';
import type { ModerationLabel, VisionLabel } from '../types/ingestion.js';
import type { Logger } from 'pino';

// Size threshold for compression (4.5MB)
const COMPRESSION_THRESHOLD = 4.5 * 1024 * 1024;
// Rekognition max size (5MB)
const REKOGNITION_MAX_SIZE = 5 * 1024 * 1024;

// ==================== Custom Errors ====================

/**
 * Error thrown when Rekognition rate limit is hit
 * Worker should retry with backoff
 */
export class RekognitionRateLimitError extends Error {
    constructor(message: string) {
        super(message);
        this.name = 'RekognitionRateLimitError';
    }
}

/**
 * Error thrown when image cannot be processed (malformed, inaccessible)
 * This is a permanent error - should not retry
 */
export class RekognitionImageError extends Error {
    constructor(message: string) {
        super(message);
        this.name = 'RekognitionImageError';
    }
}

// ==================== Service ====================

export interface RekognitionModerationResult {
    isFlagged: boolean;
    flaggedImages: Array<{ url: string; labels: ModerationLabel[] }>;
    allLabels: ModerationLabel[];
}

export class RekognitionService {
    private client: RekognitionClient | null = null;
    private logger: Logger;
    private minConfidence: number;
    private enabled: boolean;

    constructor(logger: Logger) {
        this.logger = logger.child({ service: 'rekognition' });
        this.minConfidence = config.AWS_REKOGNITION_MIN_MODERATION_CONFIDENCE;

        // Only initialize if AWS credentials are provided
        this.enabled = !!(
            config.AWS_ACCESS_KEY_ID && config.AWS_SECRET_ACCESS_KEY
        );

        if (this.enabled) {
            this.client = new RekognitionClient({
                region: config.AWS_REGION,
                credentials: {
                    accessKeyId: config.AWS_ACCESS_KEY_ID!,
                    secretAccessKey: config.AWS_SECRET_ACCESS_KEY!,
                },
            });
            this.logger.info('Rekognition service initialized');
        } else {
            this.logger.warn(
                'AWS credentials not configured - Rekognition service disabled'
            );
        }
    }

    /**
     * Check if service is enabled
     */
    isEnabled(): boolean {
        return this.enabled;
    }

    /**
     * Compress an image to reduce file size while maintaining quality
     * Uses progressive quality reduction until under the Rekognition limit
     */
    private async compressImage(buffer: Buffer): Promise<Buffer> {
        const qualities = [50, 35, 20, 5];

        for (const quality of qualities) {
            const compressed = await sharp(buffer)
                .jpeg({ quality, mozjpeg: true })
                .toBuffer();

            if (compressed.length <= REKOGNITION_MAX_SIZE) {
                this.logger.info(
                    `Image compressed to ${compressed.length} bytes at quality ${quality}`
                );
                return compressed;
            }
        }

        // If still too large, resize the image as well
        const metadata = await sharp(buffer).metadata();
        const width = metadata.width || 1920;
        const targetWidth = Math.min(width, 1920);

        return sharp(buffer)
            .resize(targetWidth, null, { withoutEnlargement: true })
            .jpeg({ quality: 60, mozjpeg: true })
            .toBuffer();
    }

    /**
     * Check if image contains inappropriate content
     * @param imageUrl - URL to image (GroupMe CDN)
     * @returns Array of moderation labels if flagged, empty array if safe
     */
    async moderateImageByUrl(imageUrl: string): Promise<ModerationLabel[]> {
        if (!this.client) {
            this.logger.warn(
                'Rekognition not enabled, skipping moderation check'
            );
            return [];
        }

        try {
            // Download image into buffer (required by Rekognition)
            const response = await fetch(imageUrl, {
                signal: AbortSignal.timeout(30000), // 30 second timeout
            });

            if (!response.ok) {
                throw new RekognitionImageError(
                    `Failed to download image: ${response.status} ${response.statusText}`
                );
            }

            const arrayBuffer = await response.arrayBuffer();
            let buffer: Buffer = Buffer.from(new Uint8Array(arrayBuffer));

            this.logger.info(
                { imageUrl, size: buffer.length },
                'Image downloaded for moderation'
            );

            // Compress image if over 4.5MB threshold
            if (buffer.length > COMPRESSION_THRESHOLD) {
                this.logger.info(
                    { imageUrl, originalSize: buffer.length },
                    'Compressing large image'
                );

                buffer = Buffer.from(await this.compressImage(buffer));

                this.logger.info(
                    { imageUrl, compressedSize: buffer.length },
                    'Image compressed'
                );

                // If still too large after compression, skip
                if (buffer.length > REKOGNITION_MAX_SIZE) {
                    this.logger.warn(
                        { imageUrl, size: buffer.length },
                        'Image still too large after compression'
                    );
                    return [];
                }
            }

            // Call Rekognition
            const command = new DetectModerationLabelsCommand({
                Image: { Bytes: buffer },
                MinConfidence: this.minConfidence,
            });

            const result = await this.client.send(command);

            const labels: ModerationLabel[] = (
                result.ModerationLabels || []
            ).map((label) => ({
                Name: label.Name || 'Unknown',
                Confidence: label.Confidence || 0,
                ParentName: label.ParentName,
            }));

            this.logger.info(
                {
                    imageUrl,
                    labelCount: labels.length,
                    modelVersion: result.ModerationModelVersion,
                },
                'Rekognition moderation check completed'
            );

            return labels;
        } catch (error) {
            // Handle specific AWS errors
            if (error instanceof Error) {
                if (
                    error.name === 'ThrottlingException' ||
                    error.name === 'ProvisionedThroughputExceededException'
                ) {
                    throw new RekognitionRateLimitError(
                        `Rekognition rate limit exceeded: ${error.message}`
                    );
                }

                if (
                    error.name === 'InvalidImageFormatException' ||
                    error.name === 'ImageTooLargeException'
                ) {
                    throw new RekognitionImageError(
                        `Invalid image format: ${error.message}`
                    );
                }
            }

            this.logger.error(
                { error, imageUrl },
                'Rekognition moderation failed'
            );
            throw error;
        }
    }

    /**
     * Detect object/scene labels in an image using DetectLabels API
     * Returns non-authoritative hints for LLM categorization
     * @param imageUrl - URL to image
     * @param maxLabels - Maximum number of labels to return (default 10)
     * @param minConfidence - Minimum confidence threshold (default 70)
     * @returns Array of vision labels
     */
    async detectLabels(
        imageUrl: string,
        maxLabels: number = 10,
        minConfidence: number = 70
    ): Promise<VisionLabel[]> {
        if (!this.client) {
            this.logger.warn(
                'Rekognition not enabled, skipping label detection'
            );
            return [];
        }

        try {
            // Download image into buffer
            const response = await fetch(imageUrl, {
                signal: AbortSignal.timeout(30000),
            });

            if (!response.ok) {
                throw new RekognitionImageError(
                    `Failed to download image: ${response.status} ${response.statusText}`
                );
            }

            const arrayBuffer = await response.arrayBuffer();
            let buffer: Buffer = Buffer.from(new Uint8Array(arrayBuffer));

            // Compress if needed
            if (buffer.length > COMPRESSION_THRESHOLD) {
                buffer = Buffer.from(await this.compressImage(buffer));

                if (buffer.length > REKOGNITION_MAX_SIZE) {
                    this.logger.warn(
                        { imageUrl, size: buffer.length },
                        'Image too large for label detection'
                    );
                    return [];
                }
            }

            const command = new DetectLabelsCommand({
                Image: { Bytes: buffer },
                MaxLabels: maxLabels,
                MinConfidence: minConfidence,
            });

            const result = await this.client.send(command);

            const labels: VisionLabel[] = (result.Labels || []).map(
                (label) => ({
                    Name: label.Name || 'Unknown',
                    Confidence: label.Confidence || 0,
                    Categories: label.Categories?.map(
                        (c) => c.Name || ''
                    ).filter(Boolean),
                })
            );

            this.logger.info(
                {
                    imageUrl,
                    labelCount: labels.length,
                    topLabels: labels.slice(0, 3).map((l) => l.Name),
                },
                'DetectLabels completed'
            );

            return labels;
        } catch (error) {
            if (error instanceof Error) {
                if (
                    error.name === 'ThrottlingException' ||
                    error.name === 'ProvisionedThroughputExceededException'
                ) {
                    throw new RekognitionRateLimitError(
                        `Rekognition rate limit exceeded: ${error.message}`
                    );
                }

                if (
                    error.name === 'InvalidImageFormatException' ||
                    error.name === 'ImageTooLargeException'
                ) {
                    this.logger.warn(
                        { imageUrl, error: error.message },
                        'Invalid image for label detection'
                    );
                    return [];
                }
            }

            this.logger.error({ error, imageUrl }, 'DetectLabels failed');
            throw error;
        }
    }

    /**
     * Detect labels for multiple images and return combined unique labels
     * @param imageUrls - Array of image URLs
     * @param maxLabelsPerImage - Max labels per image (default 10)
     * @param minConfidence - Min confidence threshold (default 70)
     * @returns Combined array of unique vision labels (highest confidence kept for duplicates)
     */
    async detectLabelsForImages(
        imageUrls: string[],
        maxLabelsPerImage: number = 10,
        minConfidence: number = 70
    ): Promise<VisionLabel[]> {
        if (!this.enabled || imageUrls.length === 0) {
            return [];
        }

        const results = await Promise.all(
            imageUrls.map(async (url) => {
                try {
                    return await this.detectLabels(
                        url,
                        maxLabelsPerImage,
                        minConfidence
                    );
                } catch (error) {
                    if (error instanceof RekognitionImageError) {
                        this.logger.warn(
                            { url, error: error.message },
                            'Skipping image for label detection'
                        );
                        return [];
                    }
                    throw error;
                }
            })
        );

        // Combine and deduplicate labels, keeping highest confidence
        const labelMap = new Map<string, VisionLabel>();
        for (const labels of results) {
            for (const label of labels) {
                const existing = labelMap.get(label.Name);
                if (!existing || label.Confidence > existing.Confidence) {
                    labelMap.set(label.Name, label);
                }
            }
        }

        // Sort by confidence descending
        return Array.from(labelMap.values()).sort(
            (a, b) => b.Confidence - a.Confidence
        );
    }

    /**
     * Check multiple images and return combined results
     * @param imageUrls - Array of image URLs to check
     * @returns Result with flagged status and all labels
     */
    async moderateImages(
        imageUrls: string[]
    ): Promise<RekognitionModerationResult> {
        if (!this.enabled || imageUrls.length === 0) {
            return {
                isFlagged: false,
                flaggedImages: [],
                allLabels: [],
            };
        }

        const results = await Promise.all(
            imageUrls.map(async (url) => {
                try {
                    const labels = await this.moderateImageByUrl(url);
                    return { url, labels, error: null };
                } catch (error) {
                    // For image-specific errors, log and skip
                    if (error instanceof RekognitionImageError) {
                        this.logger.warn(
                            { url, error: error.message },
                            'Skipping invalid image'
                        );
                        return { url, labels: [], error };
                    }
                    // Re-throw rate limit and other errors
                    throw error;
                }
            })
        );

        const flaggedImages = results.filter((r) => r.labels.length > 0);
        const allLabels = results.flatMap((r) => r.labels);

        return {
            isFlagged: flaggedImages.length > 0,
            flaggedImages: flaggedImages.map((r) => ({
                url: r.url,
                labels: r.labels,
            })),
            allLabels,
        };
    }
}
