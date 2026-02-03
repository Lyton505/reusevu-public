/**
 * User favorites/cart types for ReuseVU platform
 */

import { Listing } from './listings';

/**
 * User favorite item (stored in user document)
 */
export interface UserFavorite {
    /** Firebase UID of the user */
    userId: string;

    /** Listing ID that was favorited */
    listingId: string;

    /** Timestamp when item was added to favorites */
    addedAt: Date;
}

/**
 * Response from GET /favorites endpoint
 */
export interface FavoritesResponse {
    /** Array of favorited listings with full details */
    items: Listing[];

    /** Total count of favorited items */
    count: number;
}

/**
 * User document structure with favorites
 */
export interface UserDocument {
    /** Vanderbilt email address (unique identifier) */
    email: string;

    /** Vanderbilt email (same as email) */
    vanderbiltEmail: string;

    /** Firebase Auth UID */
    firebaseUid: string;

    /** Google account email */
    gmail?: string;

    /** Display name from Google */
    name?: string;

    /** Profile picture URL */
    picture?: string;

    /** Account creation timestamp */
    createdAt: Date;

    /** Soft delete flag */
    deleted?: boolean;

    /** User banned status */
    banned?: boolean;

    /** Timestamp when user was banned */
    bannedAt?: Date;

    /** UID of admin who banned the user */
    bannedBy?: string;

    /** Array of favorited listing IDs */
    favorites?: string[];
}
