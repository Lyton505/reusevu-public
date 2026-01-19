import { FastifyPluginAsync } from 'fastify';
import { archiveItemHandler } from 'src/controller/archiveGetItem';

const getItemRoutes: FastifyPluginAsync = async (fastify) => {
    fastify.get('/archive', archiveItemHandler);
};

export default getItemRoutes;
