import assert from 'node:assert/strict';

import { describe, it } from 'node:test';

import { planPollingSeeds, type PendingPollJob } from './pollingSeeds.js';

/**
 * Build a pending poll job.
 * @param id - Job ID.
 * @param groupId - Group the job polls.
 * @param state - Queue state.
 * @param timestamp - Creation time in milliseconds.
 * @returns A pending poll job.
 */
function job(
    id: string,
    groupId: string,
    state: PendingPollJob['state'],
    timestamp: number
): PendingPollJob {
    return { id, groupId, state, timestamp };
}

describe('planPollingSeeds', () => {
    it('seeds a group with no pending job', () => {
        assert.deepEqual(planPollingSeeds(['g1'], []), {
            seed: ['g1'],
            remove: [],
        });
    });

    it('leaves a group with exactly one chain alone', () => {
        assert.deepEqual(
            planPollingSeeds(['g1'], [job('a', 'g1', 'delayed', 1)]),
            { seed: [], remove: [] }
        );
    });

    it('keeps the newest queued job when there are several', () => {
        assert.deepEqual(
            planPollingSeeds(
                ['g1'],
                [
                    job('old', 'g1', 'delayed', 1),
                    job('new', 'g1', 'delayed', 3),
                    job('mid', 'g1', 'waiting', 2),
                ]
            ),
            { seed: [], remove: ['mid', 'old'] }
        );
    });

    it('removes every queued job when one is already running', () => {
        assert.deepEqual(
            planPollingSeeds(
                ['g1'],
                [
                    job('running', 'g1', 'active', 1),
                    job('queued', 'g1', 'delayed', 2),
                ]
            ),
            { seed: [], remove: ['queued'] }
        );
    });

    it('plans each group independently and ignores unknown groups', () => {
        assert.deepEqual(
            planPollingSeeds(
                ['g1', 'g2'],
                [
                    job('a', 'g1', 'delayed', 1),
                    job('b', 'g1', 'delayed', 2),
                    job('x', 'retired-group', 'delayed', 1),
                ]
            ),
            { seed: ['g2'], remove: ['a'] }
        );
    });
});
