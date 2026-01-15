import fp from 'fastify-plugin';
import { FastifyPluginAsync } from 'fastify';
import { MongoClient, ObjectId } from 'mongodb';
import { config } from 'src/config/env';
import { logger } from 'src/utils/logger';

const mongoPlugin: FastifyPluginAsync = async (fastify) => {
    let mongo_url = config.MONGO_URL;

    if (config.NODE_ENV === 'development' || config.NODE_ENV === 'production') {
        mongo_url = config.MONGO_URL;
    } else if (config.NODE_ENV === 'staging') {
        mongo_url = config.MONGO_CLOUD_URL;
    }

    const client = new MongoClient(mongo_url, {
        serverSelectionTimeoutMS: 5000,
        connectTimeoutMS: 10000,
    });
    await client.connect();

    const db = client.db(config.MONGODB_DB_NAME);

    fastify.decorate('mongo', {
        client,
        db,
        ObjectId,
    });

    fastify.addHook('onReady', async () => {
        logger.debug(
            {
                url: mongo_url.slice(0, 30) + '...',
                dbName: config.MONGODB_DB_NAME,
            },
            'MongoDB plugin configured and ready'
        );
    });

    fastify.addHook('onClose', async () => {
        await client.close();
    });
};

export default fp(mongoPlugin);
