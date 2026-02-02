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

    /**
     * Masks Vanderbilt email address for privacy.
     * @param email - The vanderbilt email to mask
     * @returns Masked email or 'Not verified' if email is undefined
     */
    const maskVandyEmail = (email: string | undefined): string => {
        if (!email) return 'Not verified';
        const localPart = email.split('@')[0];
        if (!localPart) return 'Not verified';
        const masked = localPart.slice(0, 5) + '***';
        return `${masked}@vanderbilt.edu`;
    };

    // Remove sensitive fields and mask vandy email
    const { _id, createdAt, ...userResponse } = user;
    const sanitizedUser = {
        ...userResponse,
        vanderbiltEmail: maskVandyEmail(user.vanderbiltEmail),
        email: user.email,
    };

    return reply.send(sanitizedUser);
}
