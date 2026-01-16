import { MongoClient } from 'mongodb';
import Redis from 'ioredis';

/**
 * Test MongoDB connection
 * @param mongoUrl - MongoDB connection URL
 * @returns Promise that resolves if connection is successful
 */
async function testMongoConnection(mongoUrl: string): Promise<void> {
    const client = new MongoClient(mongoUrl, {
        serverSelectionTimeoutMS: 5000, // 5 second timeout
    });
    try {
        await client.connect();
        await client.db('admin').command({ ping: 1 });
        console.log('[testServices] ✓ MongoDB connection successful');
    } catch (error) {
        console.error('[testServices] ✗ MongoDB connection failed:', error);
        throw new Error(
            `MongoDB connection failed: ${error instanceof Error ? error.message : 'Unknown error'}`
        );
    } finally {
        await client.close();
    }
}

/**
 * Test Redis connection
 * @param redisUrl - Redis connection URL
 * @returns Promise that resolves if connection is successful
 */
async function testRedisConnection(redisUrl: string): Promise<void> {
    const redis = new Redis(redisUrl, {
        maxRetriesPerRequest: 1,
        connectTimeout: 5000,
    });

    try {
        const pong = await redis.ping();
        if (pong !== 'PONG') {
            throw new Error('Redis ping did not return PONG');
        }
        console.log('[testServices] ✓ Redis connection successful');
    } catch (error) {
        console.error('[testServices] ✗ Redis connection failed:', error);
        throw new Error(
            `Redis connection failed: ${error instanceof Error ? error.message : 'Unknown error'}`
        );
    } finally {
        redis.disconnect();
    }
}

/**
 * Test all required service connections
 * Throws an error if any service fails to connect
 * @param services - Object containing service URLs
 */
export async function testServices(services: {
    mongoUrl: string;
    redisUrl: string;
}): Promise<void> {
    console.log('[testServices] Testing service connections...');

    const tests = [
        testMongoConnection(services.mongoUrl),
        testRedisConnection(services.redisUrl),
    ];

    try {
        await Promise.all(tests);
        console.log('[testServices] ✓ All services are accessible');
    } catch (error) {
        console.error(
            '[testServices] ✗ Service connection test failed:',
            error
        );
        throw error;
    }
}
