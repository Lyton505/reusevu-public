import 'fastify';
import { MongoClient, Db, ObjectId } from 'mongodb';

declare module 'fastify' {
    interface FastifyRequest {
        user?: {
            sub?: string;
            email?: string;
            [k: string]: unknown;
        };
        currentUser?: {
            _id: unknown;
            auth0Id: string;
            email?: string;
            [k: string]: unknown;
        };
    }
    interface FastifyInstance {
        mongo: {
            client: MongoClient;
            db: Db;
            ObjectId: typeof ObjectId;
        };
    }
}
