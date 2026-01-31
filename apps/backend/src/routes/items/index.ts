import { FastifyPluginAsync } from 'fastify';
import getItemRoute from './archive';
import { blockNonVerifiedUsers } from 'src/utils/blockNonVerifiedUsers';

const itemsRoutes: FastifyPluginAsync = async (server) => {
    server.addHook('preHandler', async (request, reply) => {
        await blockNonVerifiedUsers(request, reply);
    });

    await server.register(getItemRoute);
};

export default itemsRoutes;
