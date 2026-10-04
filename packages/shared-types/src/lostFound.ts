/**
 * Lost and found types shared by the backend and the platform.
 *
 * Items come from the "Lost and Found, Vandy!" GroupMe group. People post
 * both things they found (usually with a photo and where it is now) and
 * things they lost; the platform shows both in one feed.
 */

/**
 * Whether the poster found the item or lost it.
 */
export type LostFoundKind = 'lost' | 'found';

/**
 * What sort of thing the item is. Drives the icon on cards without photos.
 */
export const LOST_FOUND_CATEGORIES = [
    'earbuds',
    'keys',
    'id_card',
    'wallet',
    'phone',
    'electronics',
    'water_bottle',
    'jewelry',
    'glasses',
    'bag',
    'clothing',
    'other',
] as const;

export type LostFoundCategory = (typeof LOST_FOUND_CATEGORIES)[number];

/**
 * Lifecycle of an item. A poster's follow-up such as "found it, thanks"
 * marks it resolved, which takes it off the feed.
 */
export type LostFoundStatus = 'active' | 'resolved';

/**
 * Lost or found item as returned by the API.
 */
export interface LostFoundItem {
    /** GroupMe message ID of the post. */
    id: string;
    kind: LostFoundKind;
    /** Short name of the item, e.g. "Left AirPod Pro". */
    item: string;
    category: LostFoundCategory;
    /** One or two sentences with the identifying details. */
    description: string;
    color: string | null;
    brand: string | null;
    /** Where it was found, or last seen when lost, e.g. "Stevenson Library". */
    location: string | null;
    /** Where a found item is waiting now, e.g. "Sarratt front desk". */
    current_location: string | null;
    /** ISO date (YYYY-MM-DD) it was found or lost, when the post says. */
    happened_on: string | null;

    image_urls: string[];
    status: LostFoundStatus;
    /** Unix seconds of the original post. */
    created_at: number;
    /** Unix seconds of the poster's latest follow-up or repost. */
    last_posted_at: number;

    poster: {
        name: string;
        user_id: string;
        avatar_url: string | null;
    };

    /** Full post text, only included on the detail endpoint. */
    original_text?: string;
    /** GroupMe group name, only included on the detail endpoint. */
    group_name?: string;
    /** GroupMe share URL to join the group, only on the detail endpoint. */
    group_share_url?: string;
}

/**
 * Paginated lost and found response.
 */
export interface LostFoundItemsResponse {
    items: LostFoundItem[];
    pagination: {
        page: number;
        limit: number;
        total: number;
        totalPages: number;
        hasMore: boolean;
    };
}

/**
 * Single lost and found item response.
 */
export interface LostFoundItemDetailResponse {
    item: LostFoundItem;
}
