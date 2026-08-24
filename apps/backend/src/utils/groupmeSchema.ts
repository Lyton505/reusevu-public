/**
 * MongoDB Schema Definitions for GroupMe Data
 *
 * This file contains MongoDB schema setup and helper functions for working with
 * GroupMe collections. Uses native MongoDB driver (not Mongoose) to avoid ODM overhead.
 */

import type {
    Collection,
    Db,
    MongoClient,
    CreateIndexesOptions,
} from 'mongodb';
import type {
    ArchivedMessageDocument,
    GroupMeGroupDocument,
    GroupMeMemberDocument,
    ArchivedMessagesCollection,
} from '../types/groupme.js';

// ==================== Collection Names ====================

export const COLLECTIONS = {
    GROUPME_GROUPS: 'groupme_groups',
    ARCHIVED_MESSAGES_1: 'archived_messages1',
    ARCHIVED_MESSAGES_2: 'archived_messages2',
    GROUPME_MEMBERS: 'groupme_members',
} as const;

// ==================== Collection Type Helpers ====================

/**
 * Determines which archived_messages collection holds a group's messages.
 *
 * Groups are hash-distributed across the two collections, so more than one
 * group can share a collection. The mapping is one-way: a collection name
 * alone never identifies a group.
 *
 * @param {string} group_id - The GroupMe group ID.
 * @returns {ArchivedMessagesCollection} The collection name holding that group's messages.
 */
export function getMessagesCollectionName(
    group_id: string
): ArchivedMessagesCollection {
    // Simple hash: if group_id's first character code is even, use collection 1, else 2
    const hash = group_id.charCodeAt(0);
    return hash % 2 === 0
        ? COLLECTIONS.ARCHIVED_MESSAGES_1
        : COLLECTIONS.ARCHIVED_MESSAGES_2;
}

/**
 * Gets typed collection references for GroupMe data
 */
export class GroupMeCollections {
    private db: Db;

    constructor(db: Db) {
        this.db = db;
    }

    /**
     * Get the groupme_groups collection
     */
    groups(): Collection<GroupMeGroupDocument> {
        return this.db.collection<GroupMeGroupDocument>(
            COLLECTIONS.GROUPME_GROUPS
        );
    }

    /**
     * Get the groupme_members collection
     */
    members(): Collection<GroupMeMemberDocument> {
        return this.db.collection<GroupMeMemberDocument>(
            COLLECTIONS.GROUPME_MEMBERS
        );
    }

    /**
     * Get the appropriate archived_messages collection based on group_id
     * Uses simple hash to distribute groups across two collections
     */
    messages(group_id: string): Collection<ArchivedMessageDocument> {
        const collectionName = this.getMessagesCollectionName(group_id);
        return this.db.collection<ArchivedMessageDocument>(collectionName);
    }

    /**
     * Determines which archived_messages collection to use based on group_id
     * @param group_id - The GroupMe group ID
     * @returns The collection name (archived_messages1 or archived_messages2)
     */
    getMessagesCollectionName(group_id: string): ArchivedMessagesCollection {
        return getMessagesCollectionName(group_id);
    }
}

// ==================== Index Definitions ====================

/**
 * Creates all necessary indexes for GroupMe collections
 * Should be run once during setup or migration
 */
export async function createGroupMeIndexes(db: Db): Promise<void> {
    const collections = new GroupMeCollections(db);

    // Indexes for groupme_groups
    await collections.groups().createIndexes([
        {
            key: { group_id: 1 },
            unique: true,
        },
        {
            key: { 'backfill.backfill_completed': 1 },
        },
        {
            key: { created_at: -1 },
        },
    ]);

    // Indexes for archived_messages1 and archived_messages2
    const messageIndexes: any[] = [
        {
            key: { group_id: 1, created_at: -1 } as const,
        },
        {
            key: { user_id: 1, created_at: -1 } as const,
        },
        {
            key: { 'ingestion.fetched_at': -1 } as const,
        },
        {
            key: { base_reply_id: 1 } as const,
            sparse: true, // Only index documents with base_reply_id
        },
        {
            key: { reply_id: 1 } as const,
            sparse: true, // Only index documents with reply_id
        },
    ];

    await db
        .collection(COLLECTIONS.ARCHIVED_MESSAGES_1)
        .createIndexes(messageIndexes);
    await db
        .collection(COLLECTIONS.ARCHIVED_MESSAGES_2)
        .createIndexes(messageIndexes);

    // Indexes for groupme_members
    await collections.members().createIndexes([
        {
            key: { group_id: 1, user_id: 1 },
            unique: true,
        },
        {
            key: { group_id: 1 },
        },
        {
            key: { user_id: 1 },
        },
        {
            key: { last_updated_at: -1 },
        },
    ]);

    console.log('✅ GroupMe indexes created successfully');
}

// ==================== Helper Functions ====================

/**
 * Extracts reply metadata from message attachments
 */
export function extractReplyMetadata(
    attachments: Array<{
        type: string;
        reply_id?: string;
        base_reply_id?: string;
    }>
) {
    const replyAttachment = attachments?.find((att) => att.type === 'reply');

    if (!replyAttachment) {
        return {};
    }

    return {
        base_reply_id: replyAttachment.base_reply_id,
        reply_id: replyAttachment.reply_id,
    };
}

/**
 * Builds a message document for insertion into MongoDB
 * @param message - Raw GroupMe message from API
 * @param beforeId - The pagination cursor used to fetch this message (optional)
 * @returns Document ready for insertion
 */
export function buildMessageDocument(
    message: any,
    beforeId?: string | null
): ArchivedMessageDocument {
    const replyMetadata = extractReplyMetadata(message.attachments || []);

    return {
        _id: message.id,
        group_id: message.group_id,
        user_id: message.user_id,
        created_at: message.created_at,
        text: message.text,
        name: message.name,
        avatar_url: message.avatar_url,
        system: message.system,
        favorited_by: message.favorited_by || [],
        ...replyMetadata,
        raw: message,
        ingestion: {
            source: 'backfill',
            fetched_at: new Date().toISOString(),
            ...(beforeId && { before_id: beforeId }),
        },
    };
}

/**
 * Builds a group document for insertion into MongoDB
 * @param group - Raw GroupMe group from API
 * @returns Document ready for insertion
 */
export function buildGroupDocument(group: any): GroupMeGroupDocument {
    return {
        _id: group.id,
        group_id: group.group_id || group.id,
        name: group.name,
        description: group.description || '',
        image_url: group.image_url,
        creator_user_id: group.creator_user_id,
        created_at: group.created_at,
        updated_at: group.updated_at,
        member_count: group.members?.length || 0,
        message_count: group.messages?.count || 0,
        raw: group,
        backfill: {
            last_backfill_at: new Date().toISOString(),
            total_messages_backfilled: 0,
            backfill_completed: false,
        },
    };
}

/**
 * Builds a member document for insertion into MongoDB
 * @param groupId - The group ID this member belongs to
 * @param member - Raw GroupMe member from API
 * @returns Document ready for insertion
 */
export function buildMemberDocument(
    groupId: string,
    member: any
): GroupMeMemberDocument {
    return {
        _id: `${groupId}:${member.user_id}`,
        group_id: groupId,
        user_id: member.user_id,
        nickname: member.nickname,
        muted: member.muted || false,
        image_url: member.image_url,
        autokicked: member.autokicked || false,
        app_installed: member.app_installed || false,
        roles: member.roles || [],
        raw: member,
        first_seen_at: new Date().toISOString(),
        last_updated_at: new Date().toISOString(),
    };
}

/**
 * Initialize GroupMe collections and indexes
 * Call this during application startup or as part of a migration
 */
export async function initializeGroupMeCollections(
    client: MongoClient,
    dbName: string
): Promise<void> {
    const db = client.db(dbName);

    // Create collections if they don't exist
    const existingCollections = await db.listCollections().toArray();
    const collectionNames = existingCollections.map((c) => c.name);

    for (const collectionName of Object.values(COLLECTIONS)) {
        if (!collectionNames.includes(collectionName)) {
            await db.createCollection(collectionName);
            console.log(`✅ Created collection: ${collectionName}`);
        }
    }

    // Create indexes
    await createGroupMeIndexes(db);
}
