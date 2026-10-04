import { FastifyPluginAsync } from 'fastify';
import { getLostFoundItems } from 'src/controller/getLostFoundItems';
import { getLostFoundItemById } from 'src/controller/getLostFoundItemById';
import { blockNonVerifiedUsers } from 'src/utils/blockNonVerifiedUsers';

/**
 * Lost and found routes for verified platform users.
 */
const lostFoundRoutes: FastifyPluginAsync = async (server) => {
    server.addHook('preHandler', async (request, reply) => {
        await blockNonVerifiedUsers(request, reply);
    });

    // Open lost and found items with category and text search
    server.get('/lost-found', getLostFoundItems);

    // One item with the full post
    server.get('/lost-found/:id', getLostFoundItemById);
};

export default lostFoundRoutes;
