/**
 * Archive Item Type Definitions
 *
 * These types represent the structure of archived items retrieved from the database.
 */

/**
 * Represents a reply attachment within an archived message
 */
export interface ArchiveReplyAttachment {
    type: 'file' | 'image' | 'mentions' | 'reply' | 'video';
    user_id: string;
    reply_id: string;
    base_reply_id: string;
}

/**
 * Raw message data as stored in the archive
 */
export interface ArchiveRawMessage {
    attachments: ArchiveReplyAttachment[];
    avatar_url: string | null;
    created_at: number;
    favorited_by: string[];
    group_id: string;
    id: string;
    name: string;
    sender_id: string;
    sender_type: 'user' | 'system';
    source_guid: string;
    system: boolean;
    text: string;
    user_id: string;
    platform: string;
    pinned_at: string | null;
    pinned_by: string;
}

/**
 * Ingestion metadata for archived messages
 */
export interface ArchiveIngestionMetadata {
    source: 'backfill' | 'webhook';
    fetched_at: string; // ISO timestamp
}

/**
 * Represents an archived item retrieved from the database
 */
export interface ArchiveItem {
    _id: string;
    avatar_url: string | null;
    base_reply_id?: string;
    created_at: number;
    favorited_by: string[];
    group_id: string;
    ingestion: ArchiveIngestionMetadata;
    name: string;
    raw: ArchiveRawMessage;
    reply_id?: string;
    system: boolean;
    text: string;
    user_id: string;
    ingested?: boolean; // Set to true by the ingestion engine once processed
}
