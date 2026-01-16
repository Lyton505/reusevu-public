import fastify, { FastifyRequest, FastifyReply } from 'fastify';

/**
 * Query user by Firebase UID
 * @param req - Fastify request object
 * @param reply - Fastify reply object
 */
export async function queryUserHandler(
    req: FastifyRequest,
    reply: FastifyReply
) {
    const { firebaseUid } = req.params as { firebaseUid: string };
    const { mongo } = req.server;

    const user = await mongo.db
        .collection('users')
        .findOne({ firebaseUid: firebaseUid });

    req.log.warn(`Queried user with firebaseUid: ${firebaseUid}`);
    if (!user) return reply.code(404).send({ error: 'Not found' });

    // Check if user is deleted
    if (user.deleted === true) {
        return reply.code(403).send({
            error: 'account_deleted',
            message:
                'Your account has been deleted. Please contact support to reactivate.',
        });
    }

    // Check if user is requesting their own data
    const requestingUserFirebaseUid = req.user?.uid;
    const isOwnProfile = requestingUserFirebaseUid === firebaseUid;

    return reply.send(user);
}
