import { FastifyPluginAsync } from 'fastify';
import getPublicItemsRoutes from './publicListings';
import authenticatedListingsRoutes from './authenticatedListings';

/**
 * Public listings routes (no authentication required)
 * For landing page public display
 */
export const publicListingsRoutes: FastifyPluginAsync = async (server) => {
    await server.register(getPublicItemsRoutes);
};

/**
 * Authenticated listings routes (authentication required)
 * For platform users
 */
const listingsRoutes: FastifyPluginAsync = async (server) => {
    await server.register(authenticatedListingsRoutes);
};

export default listingsRoutes;
