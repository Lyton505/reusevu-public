import { FastifyPluginAsync } from 'fastify';
import getItemRoute from './archive';

const itemsRoutes: FastifyPluginAsync = async (server) => {
    await server.register(getItemRoute);
};

export default itemsRoutes;
