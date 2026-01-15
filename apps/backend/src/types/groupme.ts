/**
 * GroupMe API Type Definitions
 *
 * These types represent the structure of GroupMe API responses and data models
 * used for backfilling historical messages into MongoDB.
 */

// ==================== GroupMe API Response Types ====================

/**
 * Represents a GroupMe message as returned by the API
 */
export interface GroupMeMessage {
    id: string;
    source_guid: string;
    created_at: number;
    user_id: string;
    group_id: string;
    name: string;
    avatar_url: string | null;
    text: string;
    system: boolean;
    favorited_by: string[];
    attachments: GroupMeAttachment[];
}

/**
 * Represents a GroupMe attachment (image, location, emoji, reply, etc.)
 */
export interface GroupMeAttachment {
    type:
        | 'image'
        | 'location'
        | 'emoji'
        | 'mentions'
        | 'reply'
        | 'split'
        | 'event';
    url?: string;
    lat?: string;
    lng?: string;
    name?: string;
    placeholder?: string;
    charmap?: Array<[number, number]>;
    user_ids?: string[];
    loci?: Array<[number, number]>;
    // Reply attachment fields
    reply_id?: string;
    base_reply_id?: string;
    // Event attachment fields
    event?: {
        type: string;
        data?: Record<string, unknown>;
    };
}

/**
 * GroupMe API response wrapper for messages
 */
export interface GroupMeMessagesResponse {
    meta: {
        code: number;
    };
    response: {
        count: number;
        messages: GroupMeMessage[];
    };
}

/**
 * Represents a GroupMe group/conversation
 */
export interface GroupMeGroup {
    id: string;
    group_id: string;
    name: string;
    type: string;
    description: string;
    image_url: string | null;
    creator_user_id: string;
    created_at: number;
    updated_at: number;
    muted_until: number | null;
    office_mode: boolean;
    share_url: string;
    share_qr_code_url: string;
    members: GroupMeMember[];
    messages: {
        count: number;
        last_message_id: string;
        last_message_created_at: number;
        preview: {
            nickname: string;
            text: string;
            image_url: string | null;
            attachments: GroupMeAttachment[];
        };
    };
    max_members: number;
}

/**
 * GroupMe API response wrapper for group info
 */
export interface GroupMeGroupResponse {
    meta: {
        code: number;
    };
    response: GroupMeGroup;
}

/**
 * Represents a member of a GroupMe group
 */
export interface GroupMeMember {
    user_id: string;
    nickname: string;
    muted: boolean;
    image_url: string | null;
    autokicked: boolean;
    app_installed: boolean;
    guid: string;
    id: string;
    roles?: string[];
}

// ==================== MongoDB Document Types ====================

/**
 * MongoDB document for storing archived messages
 * Stored in archived_messages1 or archived_messages2 based on group_id
 */
export interface ArchivedMessageDocument {
    _id: string; // Same as message.id from GroupMe
    group_id: string;
    user_id: string;
    created_at: number;
    text: string;
    name: string;
    avatar_url: string | null;
    system: boolean;
    favorited_by: string[];

    // Reply metadata (extracted from attachments)
    base_reply_id?: string;
    reply_id?: string;

    // Raw message for future-proofing
    raw: GroupMeMessage;

    // Ingestion metadata
    ingestion: {
        source: 'backfill' | 'webhook';
        fetched_at: string; // ISO timestamp
        before_id?: string; // Pagination cursor used for this fetch
    };
}

/**
 * MongoDB document for storing group information
 */
export interface GroupMeGroupDocument {
    _id: string; // Same as group.id
    group_id: string;
    name: string;
    description: string;
    image_url: string | null;
    creator_user_id: string;
    created_at: number;
    updated_at: number;
    member_count: number;
    message_count: number;

    // Raw group data for future-proofing
    raw: GroupMeGroup;

    // Backfill metadata
    backfill: {
        last_backfill_at: string; // ISO timestamp
        total_messages_backfilled: number;
        backfill_completed: boolean;
    };
}

/**
 * MongoDB document for storing group members
 */
export interface GroupMeMemberDocument {
    _id: string; // Composite: `${group_id}:${user_id}`
    group_id: string;
    user_id: string;
    nickname: string;
    muted: boolean;
    image_url: string | null;
    autokicked: boolean;
    app_installed: boolean;
    roles: string[];

    // Raw member data
    raw: GroupMeMember;

    // Metadata
    first_seen_at: string; // ISO timestamp
    last_updated_at: string; // ISO timestamp
}

// ==================== BullMQ Job Payload Types ====================

/**
 * Job payload for groupme.backfill.groups queue
 */
export interface BackfillGroupJobPayload {
    group_id: string;
    message_limit?: number; // Max messages to backfill (default: 1000)
}

/**
 * Job payload for groupme.backfill.messages queue
 */
export interface BackfillMessagesJobPayload {
    group_id: string;
    before_id: string | null; // null for initial fetch
    message_limit?: number; // Total limit for this group
    messages_fetched_so_far?: number; // Running count
}

/**
 * Job payload for groupme.backfill.members queue
 */
export interface BackfillMembersJobPayload {
    group_id: string;
}

// ==================== Utility Types ====================

/**
 * Determines which collection to use based on group_id
 */
export type ArchivedMessagesCollection =
    | 'archived_messages1'
    | 'archived_messages2';

/**
 * Helper to extract reply metadata from attachments
 */
export interface ReplyMetadata {
    base_reply_id?: string;
    reply_id?: string;
}
