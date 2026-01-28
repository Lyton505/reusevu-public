import Redis from 'ioredis';
import { config } from '../config/env.js';

/**
 * Shared Redis client for caching operations
 * Separate from BullMQ Redis connection
 */
let cacheRedisClient: Redis | null = null;

/**
 * Gets or creates the Redis client for caching
 * @returns Redis client instance
 */
export function getCacheRedisClient(): Redis {
    if (!cacheRedisClient) {
        cacheRedisClient = new Redis(config.REDIS_URL, {
            maxRetriesPerRequest: null,
            retryStrategy: (times: number) => {
                const delay = Math.min(times * 50, 2000);
                return delay;
            },
            lazyConnect: false,
        });

        cacheRedisClient.on('error', (err) => {
            console.error('[Redis Cache] Connection error:', err);
        });

        cacheRedisClient.on('connect', () => {
            console.log('[Redis Cache] ✅ Connected successfully');
        });
    }

    return cacheRedisClient;
}

/**
 * Closes the Redis cache client
 */
export async function closeCacheRedisClient(): Promise<void> {
    if (cacheRedisClient) {
        await cacheRedisClient.quit();
        cacheRedisClient = null;
    }
}

/**
 * Generic cache get with automatic JSON parsing
 * @param key - Cache key
 * @returns Parsed data or null if not found/expired
 */
export async function getCached<T>(key: string): Promise<T | null> {
    try {
        const client = getCacheRedisClient();
        const data = await client.get(key);

        if (!data) {
            return null;
        }

        return JSON.parse(data) as T;
    } catch (error) {
        console.error(`[Redis Cache] Error getting key ${key}:`, error);
        return null;
    }
}

/**
 * Generic cache set with automatic JSON serialization
 * @param key - Cache key
 * @param value - Data to cache
 * @param ttlSeconds - Time to live in seconds (default: 60)
 */
export async function setCached<T>(
    key: string,
    value: T,
    ttlSeconds: number = 60
): Promise<void> {
    try {
        const client = getCacheRedisClient();
        const serialized = JSON.stringify(value);
        await client.setex(key, ttlSeconds, serialized);
    } catch (error) {
        console.error(`[Redis Cache] Error setting key ${key}:`, error);
    }
}

/**
 * Invalidate a cache key
 * @param key - Cache key to delete
 */
export async function invalidateCache(key: string): Promise<void> {
    try {
        const client = getCacheRedisClient();
        await client.del(key);
    } catch (error) {
        console.error(`[Redis Cache] Error deleting key ${key}:`, error);
    }
}

/**
 * Invalidate all cache keys matching a pattern
 * @param pattern - Redis key pattern (e.g., 'listings:*')
 */
export async function invalidateCachePattern(pattern: string): Promise<void> {
    try {
        const client = getCacheRedisClient();
        const keys = await client.keys(pattern);

        if (keys.length > 0) {
            await client.del(...keys);
            console.log(
                `[Redis Cache] Invalidated ${keys.length} keys matching ${pattern}`
            );
        }
    } catch (error) {
        console.error(
            `[Redis Cache] Error deleting pattern ${pattern}:`,
            error
        );
    }
}

/**
 * Generate cache key for listings query
 * @param params - Query parameters
 * @returns Cache key string
 */
export function generateListingsCacheKey(params: {
    category?: string;
    sortBy?: string;
    page?: number;
    limit?: number;
    minPrice?: number;
    maxPrice?: number;
    freeOnly?: boolean;
}): string {
    const parts = ['listings'];

    if (params.category && params.category !== 'all') {
        parts.push(`cat:${params.category}`);
    }
    if (params.sortBy) {
        parts.push(`sort:${params.sortBy}`);
    }
    if (params.page) {
        parts.push(`page:${params.page}`);
    }
    if (params.limit) {
        parts.push(`limit:${params.limit}`);
    }
    if (params.minPrice !== undefined) {
        parts.push(`min:${params.minPrice}`);
    }
    if (params.maxPrice !== undefined) {
        parts.push(`max:${params.maxPrice}`);
    }
    if (params.freeOnly) {
        parts.push('free');
    }

    return parts.join(':');
}
