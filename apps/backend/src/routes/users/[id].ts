import { FastifyPluginAsync } from 'fastify';
import { queryUserHandler } from 'src/controller/userQuery';

const getUserRoutes: FastifyPluginAsync = async (fastify) => {
    fastify.get('/:firebaseUid', queryUserHandler);
};

export default getUserRoutes;
