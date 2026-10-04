import { FastifyPluginAsync } from 'fastify';
import { getHousingListings } from 'src/controller/getHousingListings';
import { getHousingListingById } from 'src/controller/getHousingListingById';
import { blockNonVerifiedUsers } from 'src/utils/blockNonVerifiedUsers';

/**
 * Housing routes for verified platform users.
 */
const housingRoutes: FastifyPluginAsync = async (server) => {
    server.addHook('preHandler', async (request, reply) => {
        await blockNonVerifiedUsers(request, reply);
    });

    // Paginated housing feed with price, distance, and gender filters
    server.get('/housing', getHousingListings);

    // One housing listing with the full post
    server.get('/housing/:id', getHousingListingById);
};

export default housingRoutes;
