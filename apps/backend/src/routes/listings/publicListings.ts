import { FastifyPluginAsync } from 'fastify';
import { getPublicItems } from 'src/controller/retrievePublicItems';

const getPublicItemsRoutes: FastifyPluginAsync = async (fastify) => {
    fastify.get('/publicItems', getPublicItems);
};

export default getPublicItemsRoutes;
