import 'fastify';
import { MongoClient, Db, ObjectId } from 'mongodb';
import type admin from 'firebase-admin';

declare module 'fastify' {
    interface FastifyRequest {
        /**
         * Firebase authenticated user information from decoded ID token
         */
        user?: {
            uid: string;
            email?: string;
            emailVerified?: boolean;
            customClaims?: {
                [key: string]: unknown;
            };
        };
        /**
         * Current user data fetched from database
         */
        currentUser?: {
            _id: unknown;
            firebaseUid: string;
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
        firebaseAdmin: typeof admin;
        requireAuth: (
            request: FastifyRequest,
            reply: FastifyReply
        ) => Promise<void>;
    }
}
