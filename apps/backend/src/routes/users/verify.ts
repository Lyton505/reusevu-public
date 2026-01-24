import { FastifyPluginAsync } from 'fastify';
import { verifyUserHandler } from 'src/controller/verifyUser';

const verificationUserRoutes: FastifyPluginAsync = async (fastify) => {
    fastify.post('/', verifyUserHandler);
};

export default verificationUserRoutes;
