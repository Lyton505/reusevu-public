import { FastifyInstance } from 'fastify';

export default async function notFoundHandlerPlugin(server: FastifyInstance) {
    server.setNotFoundHandler((request, reply) => {
        reply.status(404).send({
            statusCode: 404,
            error: 'Not Found',
            message:
                'The requested resource was not found, has either been removed or is temporarily unavailable.',
        });
    });
}
