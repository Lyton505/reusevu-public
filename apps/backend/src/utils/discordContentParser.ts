import Fastify, { FastifyInstance } from 'fastify';

// Store raw body for Discord signature verification (only for POST/PUT/PATCH)
// this parser captures the raw body and parses JSON safely
// toDo: add to main server file
const server: FastifyInstance = Fastify();

server.addContentTypeParser(
    'application/json',
    { parseAs: 'buffer' },
    async (request: any, body: Buffer) => {
        // Store raw body for signature verification
        request.rawBody = body;
        const bodyString = body.toString('utf8');

        // Handle empty body gracefully (for GET requests, etc.)
        if (!bodyString || bodyString.trim() === '') {
            return {};
        }

        try {
            return JSON.parse(bodyString);
        } catch (error) {
            // If JSON parsing fails, log and re-throw for proper error handling
            request.log.error(
                {
                    error,
                    body: bodyString,
                    url: request.url,
                    method: request.method,
                },
                'Failed to parse JSON body'
            );
            throw error; // Re-throw the original error
        }
    }
);
