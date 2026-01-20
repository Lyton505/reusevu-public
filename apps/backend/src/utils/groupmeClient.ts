/**
 * GroupMe API Client
 *
 * Handles all HTTP communication with the GroupMe API, including:
 * - Rate limiting and retry logic
 * - Error handling and HTTP 420 responses
 * - Type-safe API methods
 */

import type {
    GroupMeMessagesResponse,
    GroupMeGroupResponse,
    GroupMeMessage,
    GroupMeGroup,
} from '../types/groupme.js';

// ==================== Configuration ====================

const GROUPME_API_BASE = 'https://api.groupme.com/v3';
const MAX_MESSAGES_PER_REQUEST = 200; //
const RATE_LIMIT_DELAY_MS = 1000; // 1 second between requests

// ==================== Error Types ====================

/**
 * Custom error for GroupMe API rate limiting
 */
export class GroupMeRateLimitError extends Error {
    constructor(message: string) {
        super(message);
        this.name = 'GroupMeRateLimitError';
    }
}

/**
 * Custom error for GroupMe API errors
 */
export class GroupMeApiError extends Error {
    statusCode: number;

    constructor(message: string, statusCode: number) {
        super(message);
        this.name = 'GroupMeApiError';
        this.statusCode = statusCode;
    }
}

// ==================== GroupMe API Client ====================

/**
 * Client for interacting with the GroupMe API
 * Implements rate limiting and error handling
 */
export class GroupMeClient {
    private token: string;
    private lastRequestTime: number = 0;

    constructor(token: string) {
        if (!token) {
            throw new Error('GroupMe token is required');
        }
        this.token = token;
    }

    /**
     * Implements rate limiting by ensuring minimum time between requests
     */
    private async waitForRateLimit(): Promise<void> {
        const now = Date.now();
        const timeSinceLastRequest = now - this.lastRequestTime;

        if (timeSinceLastRequest < RATE_LIMIT_DELAY_MS) {
            const delay = RATE_LIMIT_DELAY_MS - timeSinceLastRequest;
            await new Promise((resolve) => setTimeout(resolve, delay));
        }

        this.lastRequestTime = Date.now();
    }

    /**
     * Makes an HTTP GET request to the GroupMe API with error handling
     * @param endpoint - API endpoint (e.g., '/groups/12345')
     * @param params - Query parameters
     * @returns Parsed JSON response
     */
    private async request<T>(
        endpoint: string,
        params: Record<string, string> = {}
    ): Promise<T> {
        await this.waitForRateLimit();

        const url = new URL(`${GROUPME_API_BASE}${endpoint}`);
        url.searchParams.set('token', this.token);

        for (const [key, value] of Object.entries(params)) {
            if (value !== null && value !== undefined) {
                url.searchParams.set(key, value);
            }
        }

        try {
            const response = await fetch(url.toString(), {
                method: 'GET',
                headers: {
                    Accept: 'application/json',
                },
            });

            // Handle rate limiting (HTTP 420 or 429)
            if (response.status === 420 || response.status === 429) {
                throw new GroupMeRateLimitError(
                    'GroupMe API rate limit exceeded. Retry later.'
                );
            }

            // Handle other HTTP errors
            if (!response.ok) {
                const errorText = await response
                    .text()
                    .catch(() => 'Unknown error');
                throw new GroupMeApiError(
                    `GroupMe API error: ${response.status} - ${errorText}`,
                    response.status
                );
            }

            const data = await response.json();

            // Check for API-level errors in response
            if (data.meta && data.meta.code !== 200) {
                throw new GroupMeApiError(
                    `GroupMe API returned error code: ${data.meta.code}`,
                    data.meta.code
                );
            }

            return data as T;
        } catch (error) {
            // Re-throw our custom errors
            if (
                error instanceof GroupMeRateLimitError ||
                error instanceof GroupMeApiError
            ) {
                throw error;
            }

            // Wrap other errors
            throw new Error(
                `Failed to fetch from GroupMe API: ${(error as Error).message}`
            );
        }
    }

    /**
     * Fetches group information
     * @param groupId - GroupMe group ID
     * @returns Group information
     */
    async getGroup(groupId: string): Promise<GroupMeGroup> {
        const response = await this.request<GroupMeGroupResponse>(
            `/groups/${groupId}`
        );
        return response.response;
    }

    /**
     * Fetches messages for a group with pagination support
     * @param groupId - GroupMe group ID
     * @param beforeId - Message ID to fetch messages before (for pagination)
     * @param limit - Number of messages to fetch (max 100 for safety)
     * @returns Array of messages and count
     */
    async getMessages(
        groupId: string,
        beforeId?: string | null,
        limit: number = MAX_MESSAGES_PER_REQUEST
    ): Promise<{ messages: GroupMeMessage[]; count: number }> {
        const params: Record<string, string> = {
            limit: Math.min(limit, MAX_MESSAGES_PER_REQUEST).toString(),
        };

        if (beforeId) {
            params.before_id = beforeId;
        }

        const response = await this.request<GroupMeMessagesResponse>(
            `/groups/${groupId}/messages`,
            params
        );

        return {
            messages: response.response.messages,
            count: response.response.count,
        };
    }

    /**
     * Fetches messages created after a specific message ID (for polling)
     * @param groupId - GroupMe group ID
     * @param afterId - Message ID to fetch messages after
     * @param limit - Number of messages to fetch (default 1 for polling)
     * @returns Array of messages and count
     */
    async getMessagesAfter(
        groupId: string,
        afterId: string,
        limit: number = 1
    ): Promise<{ messages: GroupMeMessage[]; count: number }> {
        const params: Record<string, string> = {
            limit: Math.min(limit, MAX_MESSAGES_PER_REQUEST).toString(),
            after_id: afterId,
        };

        const response = await this.request<GroupMeMessagesResponse>(
            `/groups/${groupId}/messages`,
            params
        );

        return {
            messages: response.response.messages,
            count: response.response.count,
        };
    }

    /**
     * Fetches all messages for a group up to a limit
     * Uses pagination internally
     * @param groupId - GroupMe group ID
     * @param maxMessages - Maximum number of messages to fetch
     * @param onProgress - Callback for progress updates
     * @returns All fetched messages
     */
    async getAllMessages(
        groupId: string,
        maxMessages: number = 1000,
        onProgress?: (fetched: number, total: number) => void
    ): Promise<GroupMeMessage[]> {
        const allMessages: GroupMeMessage[] = [];
        let beforeId: string | null = null;
        let hasMore = true;

        while (hasMore && allMessages.length < maxMessages) {
            const remaining = maxMessages - allMessages.length;
            const limit = Math.min(remaining, MAX_MESSAGES_PER_REQUEST);

            const { messages, count } = await this.getMessages(
                groupId,
                beforeId,
                limit
            );

            if (messages.length === 0) {
                hasMore = false;
                break;
            }

            allMessages.push(...messages);

            // Update progress
            if (onProgress) {
                onProgress(allMessages.length, maxMessages);
            }

            // Check if there are more messages
            if (messages.length < limit) {
                hasMore = false;
            } else {
                // Set beforeId to oldest message for next page
                beforeId = messages[messages.length - 1].id;
            }

            // Safety check to prevent infinite loops
            if (messages.length === 0) {
                hasMore = false;
            }
        }

        return allMessages;
    }

    /**
     * Checks if the API token is valid by making a test request
     * @returns true if token is valid, false otherwise
     */
    async validateToken(): Promise<boolean> {
        try {
            // Try to fetch groups endpoint (this requires authentication)
            await this.request('/groups');
            return true;
        } catch (error) {
            if (error instanceof GroupMeApiError && error.statusCode === 401) {
                return false;
            }
            // If it's another error, we can't determine token validity
            throw error;
        }
    }
}

/**
 * Creates a GroupMe client instance with the configured token
 * @param token - GroupMe API token
 * @returns GroupMe client instance
 */
export function createGroupMeClient(token: string): GroupMeClient {
    return new GroupMeClient(token);
}
