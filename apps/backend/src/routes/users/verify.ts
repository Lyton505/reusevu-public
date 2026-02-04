import { FastifyPluginAsync } from 'fastify';
import { verifyUserHandler } from 'src/controller/verifyUser';
import { verifyMicrosoftHandler } from 'src/controller/verifyMicrosoft';

const verificationUserRoutes: FastifyPluginAsync = async (fastify) => {
    fastify.post('/', verifyUserHandler);
    fastify.post('/microsoft', verifyMicrosoftHandler);
};

export default verificationUserRoutes;
