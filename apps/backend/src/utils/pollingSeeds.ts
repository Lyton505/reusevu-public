/**
 * Polling Chain Seeding
 *
 * Each group is polled by a self-perpetuating chain: a polling job re-enqueues
 * the next one when it finishes. The polling worker seeds one job per group
 * on startup, so every restart used to start an extra chain for every group,
 * multiplying GroupMe API calls. Deploys restart the worker routinely, so
 * startup now keeps exactly one chain per group.
 */

export interface PendingPollJob {
    id: string;
    groupId: string;
    state: 'active' | 'waiting' | 'delayed';
    /** When the job was created, in milliseconds. */
    timestamp: number;
}

export interface PollingSeedPlan {
    /** Groups with no chain, which need a first job. */
    seed: string[];
    /** Queued jobs that are extra chains for a group already polled. */
    remove: string[];
}

/**
 * Decides which groups need a polling chain started and which queued jobs
 * are surplus chains.
 *
 * A running job will re-enqueue itself, so it is the group's chain and every
 * queued job for that group is surplus. Otherwise the newest queued job is
 * kept, since it carries the most recent message cursor.
 *
 * @param {string[]} groupIds - Groups that should be polled.
 * @param {PendingPollJob[]} pending - Active, waiting, and delayed poll jobs.
 * @returns {PollingSeedPlan} Groups to seed and job IDs to remove.
 */
export function planPollingSeeds(
    groupIds: string[],
    pending: PendingPollJob[]
): PollingSeedPlan {
    const plan: PollingSeedPlan = { seed: [], remove: [] };

    for (const groupId of groupIds) {
        const jobs = pending.filter((job) => job.groupId === groupId);
        if (jobs.length === 0) {
            plan.seed.push(groupId);
            continue;
        }

        const queued = jobs
            .filter((job) => job.state !== 'active')
            .sort((a, b) => b.timestamp - a.timestamp);
        const hasActive = jobs.some((job) => job.state === 'active');
        const surplus = hasActive ? queued : queued.slice(1);

        plan.remove.push(...surplus.map((job) => job.id));
    }

    return plan;
}
