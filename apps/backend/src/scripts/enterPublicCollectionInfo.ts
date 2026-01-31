#!/usr/bin/env tsx
/**
 * Enter Information for Public Collection
 *
 * This script allows you to add new items to the public listings collection.
 * Supports both interactive mode and batch import from JSON.
 *
 * For JSON import, images are automatically downloaded from URLs, compressed,
 * converted to WebP, and uploaded to S3. The S3 keys are stored in listing_img_s3_keys.
 *
 * Usage:
 *   tsx src/scripts/enterPublicCollectionInfo.ts [options]
 *
 * Options:
 *   --interactive          Run in interactive mode (prompts for each field)
 *   --file=<path>          Import from JSON file (array of items)
 *   --create-indexes       Create indexes for public_listings collection
 *   --dry-run              Preview without saving to database
 *   --skip-images          Skip image upload (for testing)
 *   --help                 Show this help message
 *
 * Examples:
 *   # Interactive mode - prompts for all fields
 *   tsx src/scripts/enterPublicCollectionInfo.ts --interactive
 *
 *   # Import from JSON file with automatic image processing
 *   tsx src/scripts/enterPublicCollectionInfo.ts --file=./data/public_items.json
 *
 *   # Import without uploading images (dry run mode for images)
 *   tsx src/scripts/enterPublicCollectionInfo.ts --file=./data/public_items.json --skip-images
 *
 *   # Create indexes only
 *   tsx src/scripts/enterPublicCollectionInfo.ts --create-indexes
 *
 *   # Dry run to preview without saving
 *   tsx src/scripts/enterPublicCollectionInfo.ts --file=./data/items.json --dry-run
 *
 * JSON Format:
 *   [
 *     {
 *       "_id": "import:item:1",
 *       "title": "Item Title",
 *       "description": "Item description",
 *       "price": 50,
 *       "condition": "good",
 *       "intent": "sell",
 *       "status": "active",
 *       "productCategory": ["category1", "category2"],
 *       "image_urls": ["https://example.com/image.jpg", "./local/image.png"],
 *       "group_id": "manual",
 *       "source_id": "item-1",
 *       "source": "import",
 *       "user_id": "seller1",
 *       "user_name": "Seller Name",
 *       "created_at": 1738340000000,
 *       "hide": false
 *     }
 *   ]
 */

import { MongoClient, Db } from 'mongodb';
import { createInterface } from 'readline';
import { readFileSync, existsSync } from 'fs';
import { join, isAbsolute } from 'path';
import process from 'process';
// Use global fetch (available in Node.js 18+)

import { config } from '../config/env.js';
import { uploadImageToS3 } from '../services/s3.js';
import type { PublicListingItem } from '../types/archive.js';

// ==================== Configuration ====================

const COLLECTION_NAME = 'public_listings';

const args = process.argv.slice(2);

const getFlag = (name: string): boolean => {
    return args.includes(`--${name}`);
};

const getArg = (name: string, defaultValue?: string): string | undefined => {
    const arg = args.find((a) => a.startsWith(`--${name}=`));
    if (arg) {
        return arg.split('=')[1];
    }
    return defaultValue;
};

const isInteractive = getFlag('interactive');
const filePath = getArg('file');
const createIndexes = getFlag('create-indexes');
const isDryRun = getFlag('dry-run');
const skipImages = getFlag('skip-images');
const showHelp = getFlag('help');

// ==================== Help Message ====================

if (showHelp) {
    console.log(`
Enter Information for Public Collection
========================================

This script allows you to add new items to the public listings collection.
Supports both interactive mode and batch import from JSON with automatic
image processing (download, compress, WebP conversion, S3 upload).

Usage:
  tsx src/scripts/enterPublicCollectionInfo.ts [options]

Options:
  --interactive          Run in interactive mode (prompts for each field)
  --file=<path>          Import from JSON file (array of items)
  --create-indexes       Create indexes for public_listings collection
  --dry-run              Preview without saving to database
  --skip-images          Skip image upload (for testing)
  --help                 Show this help message

Examples:
  # Interactive mode - prompts for all fields including images
  tsx src/scripts/enterPublicCollectionInfo.ts --interactive

  # Import from JSON file with automatic image processing
  tsx src/scripts/enterPublicCollectionInfo.ts --file=./data/public_items.json

  # Import without uploading images
  tsx src/scripts/enterPublicCollectionInfo.ts --file=./data/public_items.json --skip-images

  # Create indexes only
  tsx src/scripts/enterPublicCollectionInfo.ts --create-indexes

  # Dry run to preview without saving
  tsx src/scripts/enterPublicCollectionInfo.ts --file=./data/items.json --dry-run

JSON Format:
  [
    {
      "_id": "import:item:1",
      "title": "Item Title",
      "description": "Item description",
      "price": 50,
      "condition": "good",
      "intent": "sell",
      "status": "active",
      "productCategory": ["category1", "category2"],
      "image_urls": ["https://example.com/image.jpg", "./local/image.png"],
      "group_id": "manual",
      "source_id": "item-1",
      "source": "import",
      "user_id": "seller1",
      "user_name": "Seller Name",
      "created_at": 1738340000000,
      "hide": false
    }
  ]

Image URLs can be:
  - Remote URLs: "https://example.com/image.jpg"
  - Local file paths: "./images/item.jpg" or absolute "/home/user/images/item.jpg"

The script will:
  1. Download remote images or read local files
  2. Compress and convert to WebP format (85% quality, max 1920px width)
  3. Upload to S3 with path: jpegs/{user_id}/{filename}.webp
  4. Store S3 keys in listing_img_s3_keys field
`);
    process.exit(0);
}

// ==================== Readline Interface ====================

const rl = createInterface({
    input: process.stdin,
    output: process.stdout,
});

function ask(question: string): Promise<string> {
    return new Promise((resolve) => {
        rl.question(question, (answer) => resolve(answer.trim()));
    });
}

async function askRequired(question: string): Promise<string> {
    let answer = '';
    while (!answer) {
        answer = await ask(question);
        if (!answer) {
            console.log('  This field is required.');
        }
    }
    return answer;
}

async function askNumber(
    question: string,
    required = false
): Promise<number | null> {
    while (true) {
        const answer = await ask(question);
        if (!answer) {
            if (required) {
                console.log('  This field is required.');
                continue;
            }
            return null;
        }
        const num = parseFloat(answer);
        if (isNaN(num)) {
            console.log('  Please enter a valid number.');
            continue;
        }
        return num;
    }
}

async function askList(question: string): Promise<string[]> {
    const answer = await ask(question);
    if (!answer) return [];
    return answer
        .split(',')
        .map((s) => s.trim())
        .filter((s) => s);
}

async function askBoolean(
    question: string,
    defaultValue = false
): Promise<boolean> {
    const defaultStr = defaultValue ? 'Y/n' : 'y/N';
    const answer = await ask(`${question} [${defaultStr}]: `);
    if (!answer) return defaultValue;
    return answer.toLowerCase() === 'y' || answer.toLowerCase() === 'yes';
}

// ==================== Image Processing ====================

/**
 * Check if a string is a URL (http/https)
 */
function isUrl(str: string): boolean {
    return str.startsWith('http://') || str.startsWith('https://');
}

/**
 * Resolve a file path (handles both relative and absolute paths)
 */
function resolveFilePath(filePath: string): string {
    if (isAbsolute(filePath)) {
        return filePath;
    }
    return join(process.cwd(), filePath);
}

/**
 * Download an image from a URL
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
 * Process a single image: download/read, upload to S3, return S3 key
 */
async function processImage(
    imageSource: string,
    userId: string,
    itemTitle: string,
    imageIndex: number
): Promise<string> {
    console.log(`    Processing image ${imageIndex + 1}: ${imageSource}`);

    let imageBuffer: Buffer;
    let filename: string;

    if (isUrl(imageSource)) {
        // Download from URL
        console.log(`      Downloading from remote URL...`);
        imageBuffer = await downloadImage(imageSource);
        // Extract filename from URL or generate one
        const urlObj = new URL(imageSource);
        const pathParts = urlObj.pathname.split('/');
        filename = pathParts[pathParts.length - 1] || `image_${imageIndex}`;
    } else {
        // Read local file
        const resolvedPath = resolveFilePath(imageSource);
        if (!existsSync(resolvedPath)) {
            throw new Error(`Local file not found: ${resolvedPath}`);
        }
        console.log(`      Reading local file...`);
        imageBuffer = readFileSync(resolvedPath);
        filename = imageSource.split('/').pop() || `image_${imageIndex}`;
    }

    console.log(
        `      Uploading to S3 (${(imageBuffer.length / 1024).toFixed(1)} KB)...`
    );

    // Upload to S3 with compression
    const uploadResult = await uploadImageToS3({
        userId,
        source: imageBuffer,
        filename: `${itemTitle.replace(/[^a-zA-Z0-9]/g, '_').substring(0, 30)}_${imageIndex}`,
        quality: 85,
        maxWidth: 1920,
    });

    console.log(
        `      ✓ Uploaded: ${uploadResult.s3Key} (${(uploadResult.size / 1024).toFixed(1)} KB WebP)`
    );

    return uploadResult.s3Key;
}

/**
 * Process all images for an item
 */
async function processItemImages(
    imageUrls: string[],
    userId: string,
    itemTitle: string,
    skipUpload: boolean
): Promise<string[]> {
    if (imageUrls.length === 0) {
        console.log('    No images to process');
        return [];
    }

    console.log(`    Processing ${imageUrls.length} image(s)...`);

    if (skipUpload) {
        console.log('    [SKIPPED] --skip-images flag is set');
        return [];
    }

    const s3Keys: string[] = [];

    for (let i = 0; i < imageUrls.length; i++) {
        try {
            const s3Key = await processImage(
                imageUrls[i],
                userId,
                itemTitle,
                i
            );
            s3Keys.push(s3Key);
        } catch (error) {
            console.error(
                `    ✗ Failed to process image ${i + 1}:`,
                error instanceof Error ? error.message : error
            );
            // Continue with other images
        }
    }

    console.log(
        `    ✓ Successfully processed ${s3Keys.length}/${imageUrls.length} images`
    );
    return s3Keys;
}

// ==================== Index Creation ====================

async function createPublicIndexes(db: Db) {
    const collection = db.collection(COLLECTION_NAME);

    console.log('Creating indexes for public_listings collection...');

    await collection.createIndexes([
        { key: { group_id: 1, created_at: -1 }, name: 'group_created' },
        { key: { status: 1, created_at: -1 }, name: 'status_created' },
        { key: { user_id: 1, created_at: -1 }, name: 'user_created' },
        { key: { productCategory: 1, status: 1 }, name: 'category_status' },
        { key: { hide: 1, status: 1 }, name: 'hide_status' },
        { key: { intent: 1, status: 1 }, name: 'intent_status' },
    ]);

    console.log('  ✓ public_listings indexes created');
}

// ==================== Interactive Mode ====================

async function interactiveMode(db: Db): Promise<void> {
    const items: Array<Omit<PublicListingItem, '_id' | 'listing_img_s3_keys'>> =
        [];
    let addMore = true;

    console.log('\nInteractive Mode - Enter Public Listing Information');
    console.log('='.repeat(50));
    console.log('Press Ctrl+C at any time to cancel\n');

    while (addMore) {
        console.log(`\n--- Item #${items.length + 1} ---`);

        const item = {
            title: await askRequired('Title: '),
            description: await askRequired('Description: '),
            price: (await askNumber('Price (USD): ', true)) ?? 0,
            condition:
                (await ask(
                    'Condition [new/like-new/good/fair/poor/leave blank]: '
                )) || null,
            intent: 'sell' as const,
            status: 'active' as const,
            productCategory: await askList('Categories (comma-separated): '),
            image_urls: await askList('Image URLs/paths (comma-separated): '),
            group_id: await askRequired('Group ID: '),
            source_id: await askRequired('Source ID: '),
            source: 'manual' as const,
            user_id: await askRequired('User ID: '),
            user_name: await askRequired('User Name: '),
            user_avatar_url: (await ask('User Avatar URL: ')) || '',
            created_at: Date.now(),
            ingested_at: new Date().toISOString(),
            original_text: '',
            llm_model: 'manual-entry',
            llm_prompt_version: '1.0',
            hide: await askBoolean('Hide from public view?', false),
        };

        // Store original text as combination of title and description
        item.original_text = `${item.title}\n${item.description}`;

        items.push(item);

        addMore = await askBoolean('Add another item?', false);
    }

    if (items.length === 0) {
        console.log('No items to add.');
        return;
    }

    // Preview items
    console.log(`\nPreview - ${items.length} item(s) to add:`);
    console.log('='.repeat(50));
    items.forEach((item, index) => {
        console.log(`\n[${index + 1}] ${item.title}`);
        console.log(`    Price: $${item.price}`);
        console.log(`    Condition: ${item.condition || 'N/A'}`);
        console.log(
            `    Categories: ${item.productCategory.join(', ') || 'N/A'}`
        );
        console.log(`    Images: ${item.image_urls.length} to process`);
        console.log(`    Group: ${item.group_id}`);
        console.log(`    User: ${item.user_name} (${item.user_id})`);
        console.log(`    Hidden: ${item.hide ? 'Yes' : 'No'}`);
    });

    const confirm = await askBoolean('\nConfirm and save to database?', true);

    if (!confirm) {
        console.log('Cancelled. No items were saved.');
        return;
    }

    if (isDryRun) {
        console.log(
            `\n[DRY RUN] Would insert ${items.length} item(s) to ${COLLECTION_NAME}`
        );
        return;
    }

    // Process each item: upload images and create listing
    const collection = db.collection<PublicListingItem>(COLLECTION_NAME);
    let successCount = 0;

    for (let i = 0; i < items.length; i++) {
        const item = items[i];
        console.log(`\n[${i + 1}/${items.length}] Processing: ${item.title}`);

        try {
            // Process images
            const s3Keys = await processItemImages(
                item.image_urls,
                item.user_id,
                item.title,
                skipImages
            );

            // Create listing document
            const listing: PublicListingItem = {
                ...item,
                _id: `manual:${item.group_id}:${item.source_id}:${Date.now()}`,
                listing_img_s3_keys: s3Keys,
            };

            // Insert to database
            await collection.insertOne(listing);
            console.log(`  ✓ Saved to database`);
            successCount++;
        } catch (error) {
            console.error(
                `  ✗ Error:`,
                error instanceof Error ? error.message : error
            );
        }
    }

    console.log(
        `\n✓ Successfully inserted ${successCount}/${items.length} item(s)`
    );
    console.log(`  Collection: ${COLLECTION_NAME}`);
}

// ==================== File Import Mode ====================

async function fileImportMode(db: Db, filePath: string): Promise<void> {
    console.log(`\nFile Import Mode: ${filePath}`);
    console.log('='.repeat(50));

    // Resolve file path
    const resolvedPath = filePath.startsWith('/')
        ? filePath
        : join(process.cwd(), filePath);

    if (!existsSync(resolvedPath)) {
        throw new Error(`File not found: ${resolvedPath}`);
    }

    let items: Array<Partial<PublicListingItem>>;
    try {
        const content = readFileSync(resolvedPath, 'utf-8');
        items = JSON.parse(content);
    } catch (error) {
        throw new Error(`Failed to parse JSON file: ${error}`);
    }

    if (!Array.isArray(items)) {
        throw new Error('JSON file must contain an array of items');
    }

    console.log(`Found ${items.length} item(s) in file`);

    // Validate required fields
    const requiredFields: (keyof PublicListingItem)[] = [
        'title',
        'description',
        'price',
        'group_id',
        'source_id',
        'user_id',
        'user_name',
    ];
    const invalidItems: { index: number; missing: string[] }[] = [];

    items.forEach((item, index) => {
        const missing = requiredFields.filter((field) => {
            const value = item[field];
            return value === undefined || value === null || value === '';
        });
        if (missing.length > 0) {
            invalidItems.push({ index, missing });
        }
    });

    if (invalidItems.length > 0) {
        console.error('\n✗ Validation errors found:');
        invalidItems.forEach(({ index, missing }) => {
            console.error(
                `  [${index + 1}] Missing required fields: ${missing.join(', ')}`
            );
        });
        throw new Error('File contains invalid items');
    }

    // Preview
    console.log('\nPreview:');
    items.slice(0, 5).forEach((item, index) => {
        console.log(`\n[${index + 1}] ${item.title} - $${item.price}`);
        console.log(`    Images: ${item.image_urls?.length || 0} to process`);
    });
    if (items.length > 5) {
        console.log(`\n... and ${items.length - 5} more`);
    }

    if (isDryRun) {
        console.log(
            `\n[DRY RUN] Would process ${items.length} item(s) with ${skipImages ? 'images skipped' : 'image upload'} and insert to ${COLLECTION_NAME}`
        );
        return;
    }

    // Confirm with user
    const proceed = await askBoolean(
        `\nProcess ${items.length} item(s) with image upload and insert to database?`,
        true
    );
    if (!proceed) {
        console.log('Cancelled.');
        return;
    }

    // Process and insert items
    const collection = db.collection<PublicListingItem>(COLLECTION_NAME);
    const now = Date.now();
    const isoTimestamp = new Date().toISOString();
    let successCount = 0;

    for (let i = 0; i < items.length; i++) {
        const item = items[i];
        console.log(`\n[${i + 1}/${items.length}] Processing: ${item.title}`);

        try {
            // Process images
            const imageUrls = item.image_urls || [];
            const s3Keys = await processItemImages(
                imageUrls,
                item.user_id!,
                item.title!,
                skipImages
            );

            // Create complete listing document
            const listing: PublicListingItem = {
                _id:
                    item._id ||
                    `import:${item.group_id}:${item.source_id}:${now + i}`,
                title: item.title!,
                description: item.description!,
                price: item.price!,
                condition: item.condition || null,
                intent: (item.intent as 'sell' | 'buy' | null) || 'sell',
                status:
                    (item.status as 'active' | 'sold' | 'inactive') || 'active',
                productCategory: item.productCategory || [],
                image_urls: imageUrls,
                listing_img_s3_keys: s3Keys,
                source: (item.source as string) || 'import',
                group_id: item.group_id!,
                source_id: item.source_id!,
                user_id: item.user_id!,
                user_name: item.user_name!,
                created_at: item.created_at || now,
                ingested_at: item.ingested_at || isoTimestamp,
                original_text:
                    item.original_text || `${item.title}\n${item.description}`,
                llm_model: item.llm_model || 'import',
                llm_prompt_version: item.llm_prompt_version || '1.0',
                user_avatar_url: item.user_avatar_url || '',
                hide: item.hide || false,
            };

            // Insert to database
            await collection.insertOne(listing);
            console.log(
                `  ✓ Saved to database with ${s3Keys.length} S3 image(s)`
            );
            successCount++;
        } catch (error) {
            console.error(
                `  ✗ Error:`,
                error instanceof Error ? error.message : error
            );
        }
    }

    console.log(
        `\n✓ Successfully inserted ${successCount}/${items.length} item(s)`
    );
    console.log(`  Collection: ${COLLECTION_NAME}`);
}

// ==================== Main ====================

async function main() {
    console.log('Enter Information for Public Collection');
    console.log('=======================================\n');

    // Validate mode
    if (!isInteractive && !filePath && !createIndexes) {
        console.error('Error: No mode specified');
        console.error('Run with --help for usage information');
        console.error('\nQuick start:');
        console.error(
            '  tsx src/scripts/enterPublicCollectionInfo.ts --interactive'
        );
        console.error(
            '  tsx src/scripts/enterPublicCollectionInfo.ts --file=./data/items.json'
        );
        process.exit(1);
    }

    // Connect to MongoDB
    console.log('Connecting to MongoDB...');
    const mongoClient = new MongoClient(config.MONGO_URL);
    await mongoClient.connect();
    const db = mongoClient.db(config.MONGODB_DB_NAME);
    console.log(`✓ Connected to database: ${config.MONGODB_DB_NAME}\n`);

    try {
        // Create indexes if requested
        if (createIndexes) {
            await createPublicIndexes(db);
            console.log('');
        }

        // Run interactive mode
        if (isInteractive) {
            await interactiveMode(db);
        }

        // Run file import mode
        if (filePath) {
            await fileImportMode(db, filePath);
        }
    } catch (error) {
        console.error('\n✗ Error:', error);
        throw error;
    } finally {
        await mongoClient.close();
        rl.close();
        console.log('\nDisconnected from MongoDB');
    }

    console.log('\nDone!');
}

main().catch((error) => {
    console.error('\nFatal error:', error);
    rl.close();
    process.exit(1);
});
