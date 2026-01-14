import Fastify, { FastifyInstance } from 'fastify';
import { loggerOptions } from './utils/logger';
import { fastifyHelmet } from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import mongoPlugin from './plugins/mongodb';
import auth0Plugin from './plugins/auth0';
import errorHandlerPlugin from './utils/errorHandler';
import { config } from './config/env';
import notFoundHandlerPlugin from './utils/notFoundHandler';
import apiPlugin from './routes';

const server: FastifyInstance = Fastify({
    logger: loggerOptions,
    trustProxy: ['127.0.0.1', '::1'],
    bodyLimit: 1048576, // 1MB limit
});

const start = async () => {
    // Store raw body for Discord signature verification
    server.addContentTypeParser(
        'application/json',
        { parseAs: 'buffer' },
        async (request: any, body: Buffer) => {
            // Store raw body for signature verification
            request.rawBody = body;
            const bodyString = body.toString('utf8');

            // Handle empty body gracefully
            if (!bodyString || bodyString.trim() === '') {
                return {};
            }
            return JSON.parse(bodyString);
        }
    );

    // order matters here
    try {
        // Register security headers with strict CSP
        server.register(fastifyHelmet, {
            contentSecurityPolicy: {
                directives: {
                    defaultSrc: ["'self'"],
                    scriptSrc: ["'self'", "'unsafe-inline'", "'unsafe-eval'"], // Needed for Next.js dev
                    styleSrc: ["'self'", "'unsafe-inline'"], // Needed for inline styles
                    imgSrc: ["'self'", 'data:', 'https:', 'blob:'], // Allow images from HTTPS sources
                    connectSrc: ["'self'", 'https:'], // Allow API calls to HTTPS endpoints
                    fontSrc: ["'self'", 'data:', 'https:'],
                    objectSrc: ["'none'"], // Block plugins
                    mediaSrc: ["'self'", 'https:'],
                    frameSrc: ["'none'"], // Block iframes
                    frameAncestors: ["'none'"], // Prevent clickjacking
                    baseUri: ["'self'"], // Prevent base tag injection
                    formAction: ["'self'"], // Lock form submissions to same origin
                },
            },
            crossOriginEmbedderPolicy: false, // Disable if needed for third-party embeds
            crossOriginResourcePolicy: { policy: 'cross-origin' }, // Allow cross-origin requests
        });

        // health check endpoint
        server.get('/health', async () => ({ status: 'ok' }));

        // rate limiting
        await server.register(rateLimit, {
            global: false,
        });

        // Register plugins
        await server.register(mongoPlugin);
        await server.register(auth0Plugin);

        // Register error handler BEFORE routes so it catches all errors
        await server.register(errorHandlerPlugin);

        // Register routes
        await server.register(apiPlugin, { prefix: '/apiv1' });

        // Register not found handler after routes
        await server.register(notFoundHandlerPlugin);

        server.log.info(`🚀 Server listening on port ${config.BACKEND_PORT}`);
        server.log.info(server.printRoutes({ commonPrefix: false }));

        await server.listen({ port: config.BACKEND_PORT, host: '0.0.0.0' });
    } catch (err) {
        server.log.error(err);
        process.exit(1);
    }
};

start();

/**
 * Graceful shutdown handling
 */
process.on('SIGTERM', async () => {
    server.log.info('Received SIGTERM, shutting down gracefully...');
    await server.close();
    server.log.info('Server shutdown complete');
    process.exit(0);
});

process.on('SIGINT', async () => {
    server.log.info('Received SIGINT, shutting down gracefully...');
    await server.close();
    server.log.info('Server shutdown complete');
    process.exit(0);
});
