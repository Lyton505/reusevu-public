import { FastifyPluginAsync } from 'fastify';
import { queryUserHandler } from 'src/controller/userQuery';

const getUserRoutes: FastifyPluginAsync = async (fastify) => {
    fastify.get('/:auth0Id', queryUserHandler);
};

export default getUserRoutes;
