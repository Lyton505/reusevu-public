import fp from 'fastify-plugin';
import { FastifyPluginAsync } from 'fastify';
import { config } from '../config/env';
import Auth0 from '@auth0/auth0-fastify-api';
import { logger } from 'src/utils/logger';

const auth0Plugin: FastifyPluginAsync = async (fastify) => {
    fastify.register(Auth0, {
        domain: config.AUTH0_DOMAIN,
        audience: config.AUTH0_AUDIENCE_MANAGEMENT,
    });

    fastify.addHook('onReady', async () => {
        logger.debug(
            {
                domain: config.AUTH0_DOMAIN,
                audience: config.AUTH0_AUDIENCE_MANAGEMENT,
            },
            'Auth0 plugin configured and ready'
        );
    });
};

export default fp(auth0Plugin);
