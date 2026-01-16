import Fastify, { FastifyInstance } from 'fastify';
import { loggerOptions } from './utils/logger';
import { fastifyHelmet } from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import mongoPlugin from './plugins/mongodb';
import firebasePlugin from './plugins/firebase';
import errorHandlerPlugin from './utils/errorHandler';
import { config } from './config/env';
import notFoundHandlerPlugin from './utils/notFoundHandler';
import apiPlugin from './routes';
import bullBoardPlugin from './plugins/bullboard.js';
import cors from '@fastify/cors';

const server: FastifyInstance = Fastify({
    logger: loggerOptions,
    trustProxy: ['127.0.0.1', '::1'],
    bodyLimit: config.BODY_LIMIT,
});

const start = async () => {
    // Store raw body for Discord signature verification (only for POST/PUT/PATCH)
    // server.addContentTypeParser(
    //     'application/json',
    //     { parseAs: 'buffer' },
    //     async (request: any, body: Buffer) => {
    //         // Store raw body for signature verification
    //         request.rawBody = body;
    //         const bodyString = body.toString('utf8');

    //         // Handle empty body gracefully (for GET requests, etc.)
    //         if (!bodyString || bodyString.trim() === '') {
    //             return {};
    //         }

    //         try {
    //             return JSON.parse(bodyString);
    //         } catch (error) {
    //             // If JSON parsing fails, log and re-throw for proper error handling
    //             request.log.error(
    //                 {
    //                     error,
    //                     body: bodyString,
    //                     url: request.url,
    //                     method: request.method,
    //                 },
    //                 'Failed to parse JSON body'
    //             );
    //             throw error; // Re-throw the original error
    //         }
    //     }
    // );

    // order matters here
    try {
        // Add global error logging hook
        server.addHook('onError', async (request, reply, error: any) => {
            server.log.error(
                {
                    error: error.message,
                    stack: error.stack,
                    code: error.code,
                    statusCode: error.statusCode,
                    url: request.url,
                    method: request.method,
                    headers: request.headers,
                },
                'Global onError hook caught error'
            );
        });
        // Enable CORS
        await server.register(cors, {
            // Reflect request origin
            methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],

            // toDo: add prod frontend domains
            origin: ['http://localhost:4040', 'https://frontend-domain.com'],
        });

        // Register security headers with strict CSP
        await server.register(fastifyHelmet, {
            contentSecurityPolicy: false,
            crossOriginEmbedderPolicy: false,
            crossOriginResourcePolicy: { policy: 'cross-origin' },
        });

        // rate limiting
        await server.register(rateLimit, {
            global: true,
            max: 1000,
            timeWindow: '1 minute',
        });

        // Register plugins
        await server.register(mongoPlugin);
        await server.register(firebasePlugin);
        await server.register(bullBoardPlugin);

        // Register error handler BEFORE routes so it catches all errors
        await server.register(errorHandlerPlugin);

        // Register health endpoint BEFORE auth-protected routes
        server.route({
            method: 'GET',
            url: '/apiv1/health',
            handler: async (request, reply) => {
                request.log.info(
                    {
                        hasInternalCheck: request.headers['x-internal-check'],
                        ip: request.ip,
                    },
                    'Health endpoint called'
                );

                if (request.headers['x-internal-check'] !== 'true') {
                    request.log.info('Rejecting healthcheck - missing header');
                    return reply.code(404).send();
                }
                request.log.info('Healthcheck passed - returning 200');
                return reply.code(200).send({ status: 'ok' });
            },
        });

        // Register routes (with auth protection)
        await server.register(apiPlugin, { prefix: '/apiv1' });

        // Register not found handler after routes
        await server.register(notFoundHandlerPlugin);

        await server.listen({
            port: config.BACKEND_PORT,
            host: '0.0.0.0',
            listenTextResolver: () => '', // Disable default listen logs
        });

        server.log.info(`🚀 Server listening on port ${config.BACKEND_PORT}`);
        server.log.info(
            'Routes: \n' + server.printRoutes({ commonPrefix: false })
        );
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
