import { FastifyPluginAsync } from 'fastify';
import { getPublicItems } from 'src/controller/retrievePublicItems';
import { getListingById } from 'src/controller/getListingById';

const getPublicItemsRoutes: FastifyPluginAsync = async (fastify) => {
    fastify.get('/publicItems', getPublicItems);
    fastify.get('/listings/:id', getListingById);
};

export default getPublicItemsRoutes;
