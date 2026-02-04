import fp from 'fastify-plugin';
import { FastifyPluginAsync, FastifyRequest, FastifyReply } from 'fastify';
import { config } from '../config/env';
import admin from 'firebase-admin';
import { logger } from '../utils/logger';

/**
 * Firebase Admin SDK plugin for Fastify
 * Initializes Firebase Admin and provides authentication middleware
 */
const firebasePlugin: FastifyPluginAsync = async (fastify) => {
    // Initialize Firebase Admin SDK with service account credentials
    // Secrets are injected via Doppler
    admin.initializeApp({
        credential: admin.credential.cert({
            projectId: config.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
            clientEmail: config.FIREBASE_CLIENT_EMAIL,
            // Private key may contain escaped newlines, ensure they're properly formatted
            privateKey: config.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
        }),
    });

    // Decorate fastify instance with Firebase Admin instance
    fastify.decorate('firebaseAdmin', admin);

    /**
     * Authentication middleware to verify Firebase ID tokens
     * Extracts and verifies the Bearer token from Authorization header
     * Sets req.user with the decoded token payload
     */
    const requireAuth = async (
        request: FastifyRequest,
        reply: FastifyReply
    ) => {
        try {
            const authHeader = request.headers.authorization;

            if (!authHeader || !authHeader.startsWith('Bearer ')) {
                return reply.code(401).send({
                    error: 'unauthorized',
                    message: 'Missing or invalid authorization header',
                });
            }

            // Extract token from "Bearer <token>"
            const idToken = authHeader.split('Bearer ')[1];

            if (!idToken) {
                logger.debug({ uid: 'unknown' }, 'Verifying Firebase ID token');

                return reply.code(401).send({
                    error: 'unauthorized',
                    message: 'No token provided',
                });
            }

            // Verify the ID token with Firebase Admin
            const decodedToken = await admin.auth().verifyIdToken(idToken);

            // Extract custom claims (everything except standard Firebase claims)
            const standardClaims = new Set([
                'aud',
                'auth_time',
                'email',
                'email_verified',
                'exp',
                'firebase',
                'iat',
                'iss',
                'sub',
                'uid',
                'user_id',
            ]);

            const customClaims: Record<string, any> = {};
            for (const [key, value] of Object.entries(decodedToken)) {
                if (!standardClaims.has(key)) {
                    customClaims[key] = value;
                }
            }

            // Attach decoded user info to request
            request.user = {
                uid: decodedToken.uid,
                email: decodedToken.email,
                emailVerified: decodedToken.email_verified,
                customClaims,
            };

            logger.debug(
                {
                    uid: decodedToken.uid,
                    customClaims,
                },
                'User authenticated via Firebase'
            );
        } catch (error: any) {
            request.log.error(
                {
                    error: error.message,
                    code: error.code,
                },
                'Firebase token verification failed'
            );

            if (config.NODE_ENV === 'development') {
                logger.error(
                    { error },
                    'Error details for Firebase token verification'
                );
                return reply.code(401).send({
                    error: 'unauthorized',
                    message: `Refetch or regenerate your token. Token verification failed: ${error.message}.`,
                });
            }

            return reply.code(401).send({
                error: 'unauthorized',
                message: 'Invalid or expired token',
            });
        }
    };

    // Register the requireAuth hook as a decorator so routes can use it
    fastify.decorate('requireAuth', requireAuth);

    fastify.addHook('onReady', async () => {
        logger.info(
            {
                projectId:
                    config.NEXT_PUBLIC_FIREBASE_PROJECT_ID.slice(0, 4) + '...',
                clientEmail: config.FIREBASE_CLIENT_EMAIL.slice(0, 4) + '...',
            },
            'Firebase Admin plugin configured and ready'
        );
    });
};

export default fp(firebasePlugin);
