/**
 * LLM Error Types
 *
 * Kept apart from llm.ts, which loads validated environment config on import,
 * so pure modules and their tests can use these without a configured env.
 */

/**
 * Error thrown when LLM rate limit is hit
 * Worker should retry with backoff
 */
export class LLMRateLimitError extends Error {
    constructor(message: string) {
        super(message);
        this.name = 'LLMRateLimitError';
    }
}

/**
 * Error thrown when LLM response cannot be parsed
 * This is a permanent error - should not retry
 */
export class LLMParseError extends Error {
    public rawResponse: string;

    constructor(message: string, rawResponse: string) {
        super(message);
        this.name = 'LLMParseError';
        this.rawResponse = rawResponse;
    }
}
