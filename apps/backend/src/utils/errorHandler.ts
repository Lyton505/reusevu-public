import fp from 'fastify-plugin';
import * as Sentry from '@sentry/node';
import { FastifyInstance } from 'fastify';

// initialize Sentry instrumentation
import '../utils/instrument.ts';

async function errorHandlerPlugin(server: FastifyInstance) {
    server.setErrorHandler((error, request, reply) => {
        server.log.info('Error handler invoked');

        Sentry.captureException(error);

        server.log.info(error);

        reply.status(500).send({
            statusCode: 500,
            error: 'Internal Server Error',
            message: 'Something went wrong. Please try again later.',
        });
    });

    server.addHook('onReady', async () => {
        server.log.info('Error handler plugin configured and ready');
    });
}

export default fp(errorHandlerPlugin, {
    name: 'error-handler',
});
