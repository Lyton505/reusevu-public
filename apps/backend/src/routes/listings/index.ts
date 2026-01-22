import { FastifyPluginAsync } from 'fastify';
import getPublicItemsRoutes from './publicListings';

const publicItemsRoutes: FastifyPluginAsync = async (server) => {
    await server.register(getPublicItemsRoutes);
};

export default publicItemsRoutes;
