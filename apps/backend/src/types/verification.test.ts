import assert from 'node:assert/strict';

import { describe, it } from 'node:test';

import { verificationBodySchema } from './verification.js';

describe('verificationBodySchema', () => {
    it('lowercases and trims the email', () => {
        const parsed = verificationBodySchema.parse({
            email: '  Jane.Doe@Vanderbilt.edu ',
        });
        assert.equal(parsed.email, 'jane.doe@vanderbilt.edu');
    });

    it('maps differently cased spellings to the same email', () => {
        const upper = verificationBodySchema.parse({
            email: 'Jane.doe@vanderbilt.edu',
        });
        const lower = verificationBodySchema.parse({
            email: 'jane.doe@vanderbilt.edu',
        });
        assert.equal(upper.email, lower.email);
    });

    it('still rejects an invalid email', () => {
        assert.equal(
            verificationBodySchema.safeParse({ email: 'not an email' }).success,
            false
        );
    });

    it('keeps the PIN as sent', () => {
        const parsed = verificationBodySchema.parse({
            email: 'a.b@vanderbilt.edu',
            pin: '01234',
        });
        assert.equal(parsed.pin, '01234');
    });
});
