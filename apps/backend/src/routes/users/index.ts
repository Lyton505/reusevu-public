import { FastifyPluginAsync } from 'fastify';
import getUserRoute from './[id]';
import verificationUserRoutes from './verify';

const userRoutes: FastifyPluginAsync = async (server) => {
    await server.register(getUserRoute);
    await server.register(verificationUserRoutes, { prefix: '/verify' });
};

export default userRoutes;
