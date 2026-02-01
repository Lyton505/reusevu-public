/**
 * Meilisearch Client Service
 *
 * Singleton client instance for Meilisearch operations.
 * All search and indexing operations go through this service.
 */

import { MeiliSearch } from 'meilisearch';
import { config } from '../config/env.js';

let meilisearchClient: MeiliSearch | null = null;

/**
 * Gets or creates the Meilisearch client instance
 * @returns Meilisearch client
 */
export function getMeilisearchClient(): MeiliSearch {
    if (!meilisearchClient) {
        meilisearchClient = new MeiliSearch({
            host: config.MEILISEARCH_URL,
            apiKey: config.MEILISEARCH_ADMIN_KEY,
        });
    }

    return meilisearchClient;
}

/**
 * Gets the listings index
 * @returns Meilisearch index instance
 */
export function getListingsIndex() {
    const client = getMeilisearchClient();
    return client.index(config.MEILISEARCH_INDEX_NAME);
}

/**
 * Checks if Meilisearch connection is healthy
 * @returns boolean indicating health status
 */
export async function isMeilisearchHealthy(): Promise<boolean> {
    try {
        const client = getMeilisearchClient();
        await client.health();
        return true;
    } catch {
        return false;
    }
}

/**
 * Closes the Meilisearch client connection
 */
export async function closeMeilisearchClient(): Promise<void> {
    // Meilisearch client doesn't require explicit cleanup
    meilisearchClient = null;
}
