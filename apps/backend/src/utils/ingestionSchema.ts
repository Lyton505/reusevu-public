/**
 * MongoDB Collection Helpers for Ingestion Pipeline
 *
 * Provides typed collection accessors and index creation for all ingestion-related collections.
 */

import type { Collection, Db } from 'mongodb';
import type {
    ListingDocument,
    InvalidListingDocument,
    AWSRejectedInputDocument,
    LLMOutputDocument,
    DeadLetterDocument,
    INGESTION_COLLECTIONS,
} from '../types/ingestion.js';
import { HOUSING_COLLECTIONS } from '../types/housing.js';
import { LOST_FOUND_COLLECTIONS } from '../types/lostFound.js';

/**
 * Collection names for ingestion pipeline
 */
export const COLLECTION_NAMES = {
    LISTINGS: 'listings',
    INVALID_LISTINGS: 'invalid_listings',
    AWS_REJECTED_INPUTS: 'aws_rejected_inputs',
    LLM_OUTPUTS: 'llm_outputs',
    DEAD_LETTERS: 'dead_letters',
} as const satisfies typeof INGESTION_COLLECTIONS;

/**
 * Typed collection accessors for ingestion pipeline
 */
export class IngestionCollections {
    private db: Db;

    constructor(db: Db) {
        this.db = db;
    }

    /**
     * Collection for marketplace listings (buy/sell posts)
     */
    listings(): Collection<ListingDocument> {
        return this.db.collection(COLLECTION_NAMES.LISTINGS);
    }

    /**
     * Collection for LLM-classified invalid messages
     */
    invalidListings(): Collection<InvalidListingDocument> {
        return this.db.collection(COLLECTION_NAMES.INVALID_LISTINGS);
    }

    /**
     * Collection for AWS Rekognition rejected inputs
     */
    awsRejected(): Collection<AWSRejectedInputDocument> {
        return this.db.collection(COLLECTION_NAMES.AWS_REJECTED_INPUTS);
    }

    /**
     * Collection for LLM output audit trail
     */
    llmOutputs(): Collection<LLMOutputDocument> {
        return this.db.collection(COLLECTION_NAMES.LLM_OUTPUTS);
    }

    /**
     * Collection for permanent failure records
     */
    deadLetters(): Collection<DeadLetterDocument> {
        return this.db.collection(COLLECTION_NAMES.DEAD_LETTERS);
    }
}

/**
 * Create all required indexes for ingestion collections
 */
export async function createIngestionIndexes(db: Db): Promise<void> {
    const collections = new IngestionCollections(db);

    console.log('Creating indexes for ingestion collections...');

    // Listings indexes
    await collections.listings().createIndexes([
        { key: { group_id: 1, created_at: -1 }, name: 'group_created' },
        {
            key: { category: 1, status: 1, created_at: -1 },
            name: 'category_status_created',
        },
        { key: { user_id: 1, created_at: -1 }, name: 'user_created' },
        { key: { status: 1, created_at: -1 }, name: 'status_created' },
    ]);
    console.log('  ✓ listings indexes created');

    // Invalid listings indexes
    await collections.invalidListings().createIndexes([
        { key: { group_id: 1, rejected_at: -1 }, name: 'group_rejected' },
        { key: { rejected_at: -1 }, name: 'rejected_at' },
    ]);
    console.log('  ✓ invalid_listings indexes created');

    // AWS rejected inputs indexes
    await collections.awsRejected().createIndexes([
        { key: { group_id: 1, rejected_at: -1 }, name: 'group_rejected' },
        { key: { rejected_at: -1 }, name: 'rejected_at' },
    ]);
    console.log('  ✓ aws_rejected_inputs indexes created');

    // LLM outputs indexes
    await collections.llmOutputs().createIndexes([
        { key: { group_id: 1, created_at: -1 }, name: 'group_created' },
        { key: { model: 1, created_at: -1 }, name: 'model_created' },
        {
            key: { prompt_version: 1, created_at: -1 },
            name: 'prompt_version_created',
        },
    ]);
    console.log('  ✓ llm_outputs indexes created');

    // Dead letters indexes
    await collections.deadLetters().createIndexes([
        { key: { error_type: 1, created_at: -1 }, name: 'error_type_created' },
        { key: { created_at: -1 }, name: 'created_at' },
    ]);
    console.log('  ✓ dead_letters indexes created');

    // Housing listings indexes: the feed filters on status and kind, and the
    // repost check looks up a poster's recent listings.
    await db.collection(HOUSING_COLLECTIONS.LISTINGS).createIndexes([
        {
            key: { status: 1, kind: 1, last_posted_at: -1 },
            name: 'status_kind_posted',
        },
        {
            key: { user_id: 1, kind: 1, status: 1, last_posted_at: -1 },
            name: 'user_kind_status_posted',
        },
        { key: { repost_message_ids: 1 }, name: 'repost_message_ids' },
    ]);
    console.log('  ✓ housing_listings indexes created');

    // Lost and found items: the feed filters on status and recency, and
    // follow-ups look up a poster's open items.
    await db.collection(LOST_FOUND_COLLECTIONS.ITEMS).createIndexes([
        { key: { status: 1, last_posted_at: -1 }, name: 'status_posted' },
        {
            key: { group_id: 1, user_id: 1, status: 1, last_posted_at: -1 },
            name: 'group_user_status_posted',
        },
        { key: { followup_message_ids: 1 }, name: 'followup_message_ids' },
    ]);
    console.log('  ✓ lost_found_items indexes created');

    console.log('All ingestion indexes created successfully');
}

/**
 * Add ingestion tracking index to archive collections
 */
export async function createArchiveIngestionIndex(
    db: Db,
    collectionName: 'archived_messages1' | 'archived_messages2'
): Promise<void> {
    const collection = db.collection(collectionName);

    // Index optimized for query pattern: system=false, ingested=false, sort by created_at+_id
    // Also supports optional group_id filter
    await collection.createIndex(
        { system: 1, ingested: 1, group_id: 1, created_at: 1, _id: 1 },
        { name: 'ingestion_tracking' }
    );

    console.log(`  ✓ ${collectionName} ingestion index created`);
}
