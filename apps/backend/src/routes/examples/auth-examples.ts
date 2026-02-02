import { FastifyPluginAsync } from 'fastify';
import { notifyUserBanned } from '../../utils/discordWebhook.js';

/**
 * Example routes demonstrating Firebase authentication usage
 * This file shows different patterns for protecting routes
 */
const exampleAuthRoutes: FastifyPluginAsync = async (fastify) => {
    // Example 1: Single protected route
    fastify.get(
        '/profile',
        {
            preHandler: fastify.requireAuth,
        },
        async (request, reply) => {
            // User is authenticated, access user info from request.user
            const { uid, email, emailVerified } = request.user!;

            return {
                uid,
                email,
                emailVerified,
                message: 'This is your protected profile',
            };
        }
    );

    // Example 2: Multiple protected routes in a plugin
    // Apply auth to all routes in this block
    const protectedRoutes: FastifyPluginAsync = async (server) => {
        // This hook runs for all routes in this plugin
        server.addHook('preHandler', server.requireAuth);

        server.get('/me', async (request, reply) => {
            const user = await server.mongo.db
                .collection('users')
                .findOne({ firebaseUid: request.user!.uid });

            if (!user) {
                return reply.code(404).send({ error: 'User not found' });
            }

            return user;
        });

        server.put('/me', async (request, reply) => {
            const updates = request.body as Record<string, unknown>;

            const result = await server.mongo.db
                .collection('users')
                .updateOne(
                    { firebaseUid: request.user!.uid },
                    { $set: updates }
                );

            return { success: result.modifiedCount > 0 };
        });
    };

    await fastify.register(protectedRoutes, { prefix: '/user' });

    // Example 3: Admin-only route using custom claims
    fastify.post(
        '/admin/users/:uid/ban',
        {
            preHandler: fastify.requireAuth,
        },
        async (request, reply) => {
            const customClaims = request.user!.customClaims || {};

            // Check if user has admin role
            if (!customClaims.admin) {
                return reply.code(403).send({
                    error: 'forbidden',
                    message: 'Admin access required',
                });
            }

            const { uid } = request.params as { uid: string };

            // Ban the user
            await fastify.firebaseAdmin.auth().updateUser(uid, {
                disabled: true,
            });

            // Update database
            await fastify.mongo.db.collection('users').updateOne(
                { firebaseUid: uid },
                {
                    $set: {
                        banned: true,
                        bannedAt: new Date(),
                        bannedBy: request.user!.uid,
                    },
                }
            );

            // Notify Discord about ban
            notifyUserBanned(uid, request.user!.uid);

            return { success: true };
        }
    );

    // Example 4: Set custom claims
    fastify.post(
        '/admin/users/:uid/role',
        {
            preHandler: fastify.requireAuth,
        },
        async (request, reply) => {
            const customClaims = request.user!.customClaims || {};

            if (!customClaims.admin) {
                return reply.code(403).send({
                    error: 'forbidden',
                    message: 'Admin access required',
                });
            }

            const { uid } = request.params as { uid: string };
            const { role } = request.body as { role: string };

            // Set custom claims for the user
            await fastify.firebaseAdmin.auth().setCustomUserClaims(uid, {
                role,
                updatedAt: Date.now(),
            });

            request.log.info(
                { targetUid: uid, role, adminUid: request.user!.uid },
                'Custom claims updated'
            );

            return {
                success: true,
                message: 'User must re-authenticate to receive new claims',
            };
        }
    );

    // Example 5: Public endpoint (no auth required)
    fastify.get('/public/stats', async (request, reply) => {
        const userCount = await fastify.mongo.db
            .collection('users')
            .countDocuments();

        return {
            totalUsers: userCount,
            public: true,
        };
    });

    // Example 6: Optional auth (works with or without token)
    fastify.get('/posts', async (request, reply) => {
        // Try to authenticate, but don't fail if token is missing
        const authHeader = request.headers.authorization;

        if (authHeader?.startsWith('Bearer ')) {
            try {
                const token = authHeader.split('Bearer ')[1];
                const decodedToken = await fastify.firebaseAdmin
                    .auth()
                    .verifyIdToken(token);
                request.user = {
                    uid: decodedToken.uid,
                    email: decodedToken.email,
                    emailVerified: decodedToken.email_verified,
                    customClaims: decodedToken,
                };
            } catch (error) {
                // Token invalid, but endpoint is public so continue
                request.log.warn('Invalid token on optional auth endpoint');
            }
        }

        // Query posts, showing different data for authenticated users
        const posts = await fastify.mongo.db
            .collection('posts')
            .find({
                // Show only public posts to unauthenticated users
                ...(request.user ? {} : { public: true }),
            })
            .toArray();

        return {
            posts,
            authenticated: !!request.user,
        };
    });
};

export default exampleAuthRoutes;
