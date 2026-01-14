import { FastifyPluginAsync } from 'fastify';
import getUserRoute from './[id]';

const userRoutes: FastifyPluginAsync = async (server) => {
    await server.register(getUserRoute);
};

export default userRoutes;
