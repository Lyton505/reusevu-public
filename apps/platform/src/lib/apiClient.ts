import { appConfig } from './config';
import { auth } from './firebase';

const API_BASE_URL = appConfig.backendBaseUrl;

/**
 * Simple API client that returns Response objects
 * Automatically includes Firebase auth token if user is logged in
 * Handles token refresh on 401 errors
 * @param endpoint - API endpoint
 * @param options - Fetch options
 * @param retryCount - Internal retry counter
 */
export async function apiClient(
    endpoint: string,
    options: RequestInit = {},
    retryCount = 0
): Promise<Response> {
    // Get fresh token, with force refresh on retry
    const token = auth?.currentUser
        ? await auth.currentUser.getIdToken(retryCount > 0).catch((error) => {
              console.error('Error getting auth token:', error);
              return null;
          })
        : null;

    const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        ...((options.headers as Record<string, string>) || {}),
    };

    // Attach bearer token if user is authenticated
    if (token) {
        console.log('Attaching auth token to API request');
        headers['Authorization'] = `Bearer ${token}`;
    } else {
        console.log('No auth token available for API request');
    }

    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
        ...options,
        headers,
    });

    // Retry once with fresh token if we get a 401 and haven't retried yet
    if (response.status === 401 && retryCount === 0 && auth?.currentUser) {
        console.log('Got 401, refreshing token and retrying...');
        return apiClient(endpoint, options, retryCount + 1);
    }

    return response;
}
