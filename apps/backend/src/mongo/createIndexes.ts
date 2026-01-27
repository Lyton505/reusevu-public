import { MongoClient, Db, Collection } from 'mongodb';
import { config } from '../config/env.js';
import * as readline from 'readline';

const MONGODB_URI = config.MONGO_URL;
const DB_NAME = config.MONGODB_DB_NAME;

// ============================================================================
// INDEX DEFINITIONS
// ============================================================================

interface IndexSpec {
    indexName: string;
    indexSpec: Record<string, any>;
    options?: Record<string, any>;
}

interface IndexDefinition {
    id: number;
    name: string;
    description: string;
    collection: string;
    indexes: IndexSpec[];
}

const INDEX_DEFINITIONS: IndexDefinition[] = [
    {
        id: 1,
        name: 'Dead Letters',
        description: 'Error tracking and lookup indexes',
        collection: 'dead_letters',
        indexes: [
            {
                indexName: 'error_type_created',
                indexSpec: { error_type: 1, created_at: -1 },
            },
            {
                indexName: 'created_at',
                indexSpec: { created_at: -1 },
            },
        ],
    },
    {
        id: 2,
        name: 'Archived Messages (2)',
        description: 'Message queries, ingestion, replies, tracking',
        collection: 'archived_messages2',
        indexes: [
            {
                indexName: 'group_id_1_created_at_-1',
                indexSpec: { group_id: 1, created_at: -1 },
            },
            {
                indexName: 'user_id_1_created_at_-1',
                indexSpec: { user_id: 1, created_at: -1 },
            },
            {
                indexName: 'ingestion.fetched_at_-1',
                indexSpec: { 'ingestion.fetched_at': -1 },
            },
            {
                indexName: 'base_reply_id_1',
                indexSpec: { base_reply_id: 1 },
                options: { sparse: true },
            },
            {
                indexName: 'reply_id_1',
                indexSpec: { reply_id: 1 },
                options: { sparse: true },
            },
            {
                indexName: 'group_id_1_created_at_1__id_1',
                indexSpec: { group_id: 1, created_at: 1, _id: 1 },
            },
            {
                indexName: 'ingestion_tracking',
                indexSpec: {
                    system: 1,
                    ingested: 1,
                    group_id: 1,
                    created_at: 1,
                    _id: 1,
                },
            },
        ],
    },
    {
        id: 3,
        name: 'Archived Messages (1)',
        description: 'Message queries, ingestion, replies (legacy)',
        collection: 'archived_messages1',
        indexes: [
            {
                indexName: 'group_id_1_created_at_-1',
                indexSpec: { group_id: 1, created_at: -1 },
            },
            {
                indexName: 'user_id_1_created_at_-1',
                indexSpec: { user_id: 1, created_at: -1 },
            },
            {
                indexName: 'ingestion.fetched_at_-1',
                indexSpec: { 'ingestion.fetched_at': -1 },
            },
            {
                indexName: 'base_reply_id_1',
                indexSpec: { base_reply_id: 1 },
                options: { sparse: true },
            },
            {
                indexName: 'reply_id_1',
                indexSpec: { reply_id: 1 },
                options: { sparse: true },
            },
            {
                indexName: 'ingestion_tracking',
                indexSpec: {
                    system: 1,
                    ingested: 1,
                    group_id: 1,
                    created_at: 1,
                    _id: 1,
                },
            },
        ],
    },
    {
        id: 4,
        name: 'LLM Outputs',
        description: 'Group, model, and prompt version tracking',
        collection: 'llm_outputs',
        indexes: [
            {
                indexName: 'group_created',
                indexSpec: { group_id: 1, created_at: -1 },
            },
            {
                indexName: 'model_created',
                indexSpec: { model: 1, created_at: -1 },
            },
            {
                indexName: 'prompt_version_created',
                indexSpec: { prompt_version: 1, created_at: -1 },
            },
        ],
    },
    {
        id: 5,
        name: 'GroupMe Members',
        description: 'Member lookup, uniqueness, and updates',
        collection: 'groupme_members',
        indexes: [
            {
                indexName: 'group_id_1_user_id_1',
                indexSpec: { group_id: 1, user_id: 1 },
                options: { unique: true },
            },
            {
                indexName: 'group_id_1',
                indexSpec: { group_id: 1 },
            },
            {
                indexName: 'user_id_1',
                indexSpec: { user_id: 1 },
            },
            {
                indexName: 'last_updated_at_-1',
                indexSpec: { last_updated_at: -1 },
            },
        ],
    },
    {
        id: 6,
        name: 'Listings',
        description: 'Group, category/status, user, and status queries',
        collection: 'listings',
        indexes: [
            {
                indexName: 'group_created',
                indexSpec: { group_id: 1, created_at: -1 },
            },
            {
                indexName: 'category_status_created',
                indexSpec: { category: 1, status: 1, created_at: -1 },
            },
            {
                indexName: 'user_created',
                indexSpec: { user_id: 1, created_at: -1 },
            },
            {
                indexName: 'status_created',
                indexSpec: { status: 1, created_at: -1 },
            },
        ],
    },
    {
        id: 7,
        name: 'Invalid Listings',
        description: 'Rejected listing tracking',
        collection: 'invalid_listings',
        indexes: [
            {
                indexName: 'group_rejected',
                indexSpec: { group_id: 1, rejected_at: -1 },
            },
            {
                indexName: 'rejected_at',
                indexSpec: { rejected_at: -1 },
            },
        ],
    },
    {
        id: 8,
        name: 'AWS Rejected Inputs',
        description: 'AWS moderation rejection tracking',
        collection: 'aws_rejected_inputs',
        indexes: [
            {
                indexName: 'group_rejected',
                indexSpec: { group_id: 1, rejected_at: -1 },
            },
            {
                indexName: 'rejected_at',
                indexSpec: { rejected_at: -1 },
            },
        ],
    },
    {
        id: 9,
        name: 'Verifications',
        description: 'PIN verification identifier and consumption tracking',
        collection: 'verifications',
        indexes: [
            {
                indexName: 'identifier_1_consumed_1',
                indexSpec: { identifier: 1, consumed: 1 },
            },
        ],
    },
    {
        id: 10,
        name: 'GroupMe Groups',
        description: 'Group lookup, uniqueness, backfill status',
        collection: 'groupme_groups',
        indexes: [
            {
                indexName: 'group_id_1',
                indexSpec: { group_id: 1 },
                options: { unique: true },
            },
            {
                indexName: 'backfill.backfill_completed_1',
                indexSpec: { 'backfill.backfill_completed': 1 },
            },
            {
                indexName: 'created_at_-1',
                indexSpec: { created_at: -1 },
            },
        ],
    },
];

// ============================================================================
// UTILITY FUNCTIONS
// ============================================================================

/**
 * Display the interactive menu
 */
function displayMenu(): void {
    console.log('\n');
    console.log(
        '╔════════════════════════════════════════════════════════════════════════════╗'
    );
    console.log(
        '║                        MONGODB INDEX MANAGEMENT                            ║'
    );
    console.log(
        '╠════════════════════════════════════════════════════════════════════════════╣'
    );
    console.log(
        '║  Select indexes to create by entering their numbers                        ║'
    );
    console.log(
        '║  Example: "125" creates indexes 1, 2, and 5                                ║'
    );
    console.log(
        '╠════════════════════════════════════════════════════════════════════════════╣'
    );

    INDEX_DEFINITIONS.forEach((def) => {
        const idStr = def.id.toString().padStart(2, ' ');
        const nameStr = def.name.padEnd(22);
        const descStr = def.description.substring(0, 45);
        console.log(`║  ${idStr}. ${nameStr} - ${descStr.padEnd(45)}  ║`);
    });

    console.log(
        '╠════════════════════════════════════════════════════════════════════════════╣'
    );
    console.log(
        '║  0 = Run ALL indexes                      q = Quit                         ║'
    );
    console.log(
        '╚════════════════════════════════════════════════════════════════════════════╝'
    );
    console.log('');
}

/**
 * Parse user selection into array of index IDs
 */
function parseSelection(input: string): number[] {
    const trimmed = input.trim().toLowerCase();

    if (trimmed === 'q' || trimmed === 'quit' || trimmed === 'exit') {
        return [];
    }

    if (trimmed === '0' || trimmed === 'all') {
        return INDEX_DEFINITIONS.map((d) => d.id);
    }

    const selected: Set<number> = new Set();
    for (const char of trimmed) {
        const num = parseInt(char, 10);
        if (!isNaN(num) && INDEX_DEFINITIONS.some((d) => d.id === num)) {
            selected.add(num);
        }
    }

    // Also support comma-separated values
    const parts = trimmed.split(/[\s,]+/);
    for (const part of parts) {
        const num = parseInt(part, 10);
        if (!isNaN(num) && INDEX_DEFINITIONS.some((d) => d.id === num)) {
            selected.add(num);
        }
    }

    return Array.from(selected).sort((a, b) => a - b);
}

/**
 * Prompt user for confirmation in production environment
 */
function confirmProduction(): Promise<boolean> {
    if (config.NODE_ENV !== 'production') {
        return Promise.resolve(true);
    }

    const rl = readline.createInterface({
        input: process.stdin,
        output: process.stdout,
    });

    return new Promise((resolve) => {
        console.log('');
        console.warn(
            '⚠️  WARNING: You are about to create indexes in PRODUCTION environment!'
        );
        console.warn(
            '   This may cause temporary performance degradation and lock the database.\n'
        );
        rl.question(
            'Are you sure you want to continue? (yes/no): ',
            (answer) => {
                rl.close();
                resolve(
                    answer.toLowerCase() === 'yes' ||
                        answer.toLowerCase() === 'y'
                );
            }
        );
    });
}

/**
 * Check if an index exists on a collection
 */
async function indexExists(
    collection: Collection,
    indexName: string
): Promise<boolean> {
    const indexes = await collection.indexes();
    return indexes.some((idx: any) => idx.name === indexName);
}

/**
 * Create all indexes for a single definition
 */
async function createIndexesForDefinition(
    db: Db,
    definition: IndexDefinition
): Promise<void> {
    const collection = db.collection(definition.collection);

    console.log(`\n📁 ${definition.name} (${definition.collection})`);
    console.log('─'.repeat(60));

    for (const idx of definition.indexes) {
        if (await indexExists(collection, idx.indexName)) {
            console.log(`   ⊘ ${idx.indexName} - already exists, skipping`);
        } else {
            await collection.createIndex(idx.indexSpec, {
                ...idx.options,
                name: idx.indexName,
            });
            console.log(`   ✓ ${idx.indexName} - created successfully`);
        }
    }
}

/**
 * Show all indexes for collections that were modified
 */
async function showCollectionIndexes(
    db: Db,
    collectionNames: string[]
): Promise<void> {
    console.log('\n📋 Current indexes:');
    console.log('═'.repeat(60));

    for (const collectionName of collectionNames) {
        const collection = db.collection(collectionName);
        const indexes = await collection.indexes();

        console.log(`\n${collectionName}:`);
        indexes.forEach((index) => {
            const keyStr = JSON.stringify(index.key);
            const optStr = index.expireAfterSeconds
                ? ` (TTL: ${index.expireAfterSeconds}s)`
                : index.unique
                  ? ' (unique)'
                  : index.sparse
                    ? ' (sparse)'
                    : '';
            console.log(`   - ${index.name}: ${keyStr}${optStr}`);
        });
    }
}

/**
 * Create readline interface for user input
 */
function createReadlineInterface(): readline.Interface {
    return readline.createInterface({
        input: process.stdin,
        output: process.stdout,
    });
}

/**
 * Prompt user for input
 */
function prompt(rl: readline.Interface, question: string): Promise<string> {
    return new Promise((resolve) => {
        rl.question(question, (answer) => {
            resolve(answer);
        });
    });
}

// ============================================================================
// MAIN EXECUTION
// ============================================================================

async function main(): Promise<void> {
    console.log(`\n🗄️  MongoDB Index Master Script - ReuseVU Backend`);
    console.log(`   Environment: ${config.NODE_ENV}`);
    console.log(`   Database: ${DB_NAME}`);

    const rl = createReadlineInterface();

    try {
        // Display menu
        displayMenu();

        // Get user selection
        const input = await prompt(rl, 'Enter your selection: ');
        const selectedIds = parseSelection(input);

        if (selectedIds.length === 0) {
            console.log('\n❌ No indexes selected. Exiting.');
            rl.close();
            process.exit(0);
        }

        const selectedDefinitions = INDEX_DEFINITIONS.filter((d) =>
            selectedIds.includes(d.id)
        );

        // Show selected indexes
        console.log('\n📋 Selected indexes to create:');
        selectedDefinitions.forEach((d) => {
            console.log(`   ${d.id}. ${d.name} (${d.collection})`);
            d.indexes.forEach((idx) => {
                console.log(`      - ${idx.indexName}`);
            });
        });

        // Confirm selection
        const confirm = await prompt(
            rl,
            '\nProceed with these indexes? (yes/no): '
        );
        rl.close();

        if (confirm.toLowerCase() !== 'yes' && confirm.toLowerCase() !== 'y') {
            console.log('\n❌ Operation cancelled by user');
            process.exit(0);
        }

        // Production confirmation
        const prodConfirmed = await confirmProduction();
        if (!prodConfirmed) {
            console.log('\n❌ Operation cancelled by user');
            process.exit(0);
        }

        // Connect to MongoDB
        const client = new MongoClient(MONGODB_URI);

        try {
            await client.connect();
            console.log('\n✓ Connected to MongoDB');

            const db = client.db(DB_NAME);

            // Create indexes for each selected definition
            for (const definition of selectedDefinitions) {
                await createIndexesForDefinition(db, definition);
            }

            // Get unique collection names for summary
            const collectionNames = Array.from(
                new Set(selectedDefinitions.map((d) => d.collection))
            );

            // Show all indexes
            await showCollectionIndexes(db, collectionNames);

            console.log('\n');
            console.log('═'.repeat(60));
            console.log('✓ All selected indexes processed successfully!');
            console.log('═'.repeat(60));
            console.log('');
        } catch (error) {
            console.error('\n❌ Error creating indexes:', error);
            process.exit(1);
        } finally {
            await client.close();
            console.log('Disconnected from MongoDB');
        }
    } catch (error) {
        rl.close();
        console.error('\n❌ Error:', error);
        process.exit(1);
    }
}

main();
