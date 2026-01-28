/**
 * S3 and CloudFront type definitions for image upload and delivery
 */

/**
 * Result of uploading an image to S3
 */
export interface S3UploadResult {
    /** S3 key/path of the uploaded file */
    s3Key: string;
    /** Size of uploaded file in bytes */
    size: number;
    /** Original filename */
    originalFilename: string;
    /** Image format (webp) */
    format: 'webp';
    /** Image dimensions */
    dimensions: {
        width: number;
        height: number;
    };
}

/**
 * Result of generating a CloudFront signed URL
 */
export interface CloudFrontSignedUrlResult {
    /** The signed URL that can be used to access the resource */
    url: string;
    /** Expiration timestamp (Unix milliseconds) */
    expiresAt: number;
}

/**
 * Options for uploading images to S3
 */
export interface ImageUploadOptions {
    /** User ID for organizing files in S3 */
    userId: string;
    /** Original image URL or buffer */
    source: string | Buffer;
    /** Optional filename (generated if not provided) */
    filename?: string;
    /** WebP quality (1-100, default 85) */
    quality?: number;
    /** Maximum width in pixels (default 1920) */
    maxWidth?: number;
}

/**
 * Failed image upload record
 */
export interface FailedImageUpload {
    /** Unique ID: {listingId}_img_{index} */
    _id: string;
    /** Listing ID that failed */
    listingId: string;
    /** Original image URL that failed */
    originalUrl: string;
    /** Error message */
    error: string;
    /** Timestamp of failure */
    failedAt: string;
    /** User ID associated with the listing */
    userId: string;
}
