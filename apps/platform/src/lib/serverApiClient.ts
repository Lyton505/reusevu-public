import { cookies } from 'next/headers';
import { appConfig } from './config';

const API_BASE_URL = appConfig.backendBaseUrl;

/**
 * Server-side API client for use in Server Components and Server Actions
 * Automatically includes Firebase auth token from cookies
 * @param endpoint - API endpoint (e.g., '/listings')
 * @param options - Fetch options
 */
export async function serverApiClient(
    endpoint: string,
    options: RequestInit = {}
): Promise<Response> {
    const cookieStore = await cookies();
    const token = cookieStore.get('firebase-token')?.value;

    // console.log(
    //     `[Server API] ${options.method || 'GET'} ${API_BASE_URL}${endpoint}`
    // );

    const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        ...((options.headers as Record<string, string>) || {}),
    };

    // Attach bearer token if available
    if (token) {
        // console.log('[Server API] Attaching auth token to request');
        headers['Authorization'] = `Bearer ${token}`;
    } else {
        // console.log('[Server API] No auth token available');
    }

    const startTime = Date.now();
    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
        ...options,
        headers,
        // Enable Next.js caching - controlled by page-level revalidate
        // Defaults to page's revalidate setting (e.g., 60 seconds)
        cache: options.cache || 'force-cache',
    });

    // const duration = Date.now() - startTime;
    // console.log(
    //     `[Server API] ${response.status} ${options.method || 'GET'} ${endpoint} (${duration}ms)`
    // );

    // if (!response.ok) {
    //     console.error(
    //         `[Server API] Error response: ${response.status} ${response.statusText}`
    //     );
    // }

    return response;
}
