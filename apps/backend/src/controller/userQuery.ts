import fastify, { FastifyRequest, FastifyReply } from 'fastify';
import { ObjectId } from 'mongodb';

/**
 * Query user by Firebase UID or MongoDB ObjectId
 * @param req - Fastify request object
 * @param reply - Fastify reply object
 */
export async function queryUserHandler(
    req: FastifyRequest,
    reply: FastifyReply
) {
    const { firebaseUid } = req.params as { firebaseUid: string };
    const { mongo } = req.server;

    req.server.log.debug(
        { firebaseUid },
        'Looking up user by Firebase UID or MongoDB ObjectId'
    );

    // Try to query by MongoDB ObjectId first, then fallback to Firebase UID
    let user;
    let lookedUpByObjectId = false;
    try {
        // Try as MongoDB ObjectId
        user = await mongo.db
            .collection('users')
            .findOne({ _id: new ObjectId(firebaseUid) });
        lookedUpByObjectId = true;
    } catch (error) {
        // Not a valid ObjectId, try as Firebase UID
        req.server.log.debug(
            { firebaseUid },
            'Not a valid ObjectId, trying as Firebase UID'
        );
        user = await mongo.db
            .collection('users')
            .findOne({ firebaseUid: firebaseUid });
    }

    if (!user) {
        req.server.log.warn(
            { firebaseUid, lookedUpByObjectId },
            'User not found'
        );
        return reply.code(404).send({ error: 'Not found' });
    }

    req.server.log.debug(
        { firebaseUid: user.firebaseUid, lookedUpByObjectId },
        'User found'
    );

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
