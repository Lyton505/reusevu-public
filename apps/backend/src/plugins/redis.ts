import { FastifyPluginAsync } from 'fastify';
import fastifyPlugin from 'fastify-plugin';
import Redis from 'ioredis';
import { config } from '../config/env.js';

/**
 * Augment FastifyInstance with redis property
 */
declare module 'fastify' {
    interface FastifyInstance {
        redis: Redis;
    }
}

/**
 * Redis plugin for Fastify
 * Provides a shared Redis client instance for the application
 */
const redisPlugin: FastifyPluginAsync = async (server) => {
    const redis = new Redis(config.REDIS_URL, {
        maxRetriesPerRequest: 3,
        retryStrategy(times) {
            const delay = Math.min(times * 50, 2000);
            return delay;
        },
        reconnectOnError(err) {
            const targetError = 'READONLY';
            if (err.message.includes(targetError)) {
                // Only reconnect when the error contains "READONLY"
                return true;
            }
            return false;
        },
    });

    // Wait for Redis to be ready
    await new Promise<void>((resolve, reject) => {
        redis.once('ready', () => {
            server.log.info('✅ Redis connection established');
            resolve();
        });

        redis.once('error', (err) => {
            server.log.error({ err }, '❌ Redis connection failed');
            reject(err);
        });
    });

    // Decorate server with Redis client
    server.decorate('redis', redis);

    // Graceful shutdown
    server.addHook('onClose', async () => {
        await redis.quit();
        server.log.info('Redis connection closed');
    });
};

export default fastifyPlugin(redisPlugin, {
    name: 'redis-plugin',
    fastify: '5.x',
});
