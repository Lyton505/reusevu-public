import fastify, { FastifyRequest, FastifyReply } from 'fastify';

export async function queryUserHandler(
    req: FastifyRequest,
    reply: FastifyReply
) {
    const { auth0Id } = req.params as { auth0Id: string };
    const { mongo } = req.server;

    const user = await mongo.db
        .collection('users')
        .findOne({ auth0Id: auth0Id });

    req.log.warn(
        `Queried user with auth0Id: ${auth0Id}, gender: ${user?.gender}, lookingFor: ${JSON.stringify(user?.lookingFor)}`
    );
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
    const requestingUserAuth0Id = req.user?.sub;
    const isOwnProfile = requestingUserAuth0Id === auth0Id;

    return reply.send(user);
}
