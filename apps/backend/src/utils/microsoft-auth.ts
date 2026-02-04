import * as jose from 'jose';
import { config } from '../config/env.js';

// fix for crypto is not defined - with jose
import { createHash, webcrypto as nodeWebCrypto } from 'node:crypto';
if (!(globalThis as any).crypto) {
    (globalThis as any).crypto = nodeWebCrypto;
}

/**
 * Microsoft OAuth token response type
 */
interface MicrosoftTokenResponse {
    access_token: string;
    id_token: string;
    token_type: string;
    expires_in: number;
    scope: string;
}

/**
 * Microsoft ID token claims
 */
export interface MicrosoftIdTokenClaims {
    aud: string; // Audience - should match client ID
    iss: string; // Issuer - Microsoft's identity provider
    iat: number; // Issued at time (Unix timestamp)
    nbf: number; // Not before time
    exp: number; // Expiration time (Unix timestamp)
    email?: string; // User's email address
    email_verified?: boolean; // Whether Microsoft verified the email
    name?: string; // User's display name
    preferred_username?: string; // User's preferred username
    sub: string; // Subject - unique user identifier
    tid: string; // Tenant ID
    ver: string; // Token version
}

/**
 * JWKS cache for Microsoft public keys
 */
let jwksCache: jose.JWTVerifyGetKey | null = null;
let jwksCacheTime = 0;
const JWKS_CACHE_TTL = 3600000; // 1 hour in milliseconds

/**
 * Fetch and cache JWKS from Microsoft
 * Uses jose's createRemoteJWKSet for automatic key fetching and caching
 *
 * @returns JWKS key fetcher function
 */
function getJwks(): jose.JWTVerifyGetKey {
    const now = Date.now();

    // Return cached JWKS if still valid
    if (jwksCache && now - jwksCacheTime < JWKS_CACHE_TTL) {
        return jwksCache;
    }

    // Create new JWKS fetcher
    const jwksUrl = new URL(
        'https://login.microsoftonline.com/organizations/discovery/v2.0/keys'
    );

    jwksCache = jose.createRemoteJWKSet(jwksUrl);
    jwksCacheTime = now;

    return jwksCache;
}

/**
 * Verify Microsoft ID token signature and claims
 *
 * @param idToken - JWT ID token from Microsoft
 * @param clientId - Expected audience (client ID)
 * @returns Decoded and verified token claims
 * @throws Error if token is invalid or verification fails
 */
export async function verifyIdToken(
    idToken: string,
    clientId: string
): Promise<MicrosoftIdTokenClaims> {
    try {
        const jwks = getJwks();

        // Verify token signature and claims
        const { payload } = await jose.jwtVerify(idToken, jwks, {
            audience: clientId,
            // Issuer validation - Microsoft can use different tenant IDs
            // We'll validate manually after verification
        });

        // Manually validate issuer pattern for Microsoft
        const issuer = payload.iss as string;
        if (
            !issuer ||
            !issuer.match(
                /^https:\/\/login\.microsoftonline\.com\/[a-f0-9-]+\/v2\.0$/
            )
        ) {
            throw new Error('Invalid issuer in ID token');
        }

        // Validate required claims exist
        if (!payload.sub || !payload.email) {
            throw new Error('Missing required claims in ID token');
        }

        // Return typed claims
        return payload as unknown as MicrosoftIdTokenClaims;
    } catch (error) {
        throw new Error(
            `Failed to verify ID token: ${error instanceof Error ? error.message : 'Unknown error'}`
        );
    }
}

/**
 * Exchange authorization code for tokens from Microsoft
 *
 * @param code - Authorization code from OAuth callback
 * @param redirectUri - Redirect URI used in the authorization request
 * @returns Token response with access_token and id_token
 * @throws Error if token exchange fails or times out
 */
export async function exchangeCodeForTokens(
    code: string,
    redirectUri: string
): Promise<MicrosoftTokenResponse> {
    const tokenEndpoint =
        'https://login.microsoftonline.com/organizations/oauth2/v2.0/token';

    const params = new URLSearchParams({
        client_id: config.MICROSOFT_CLIENT_ID,
        client_secret: config.MICROSOFT_CLIENT_SECRET,
        code,
        redirect_uri: redirectUri,
        grant_type: 'authorization_code',
    });

    // Create AbortController for timeout
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 3000); // 3 second timeout

    try {
        const response = await fetch(tokenEndpoint, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/x-www-form-urlencoded',
            },
            body: params.toString(),
            signal: controller.signal,
        });

        clearTimeout(timeoutId);

        if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            throw new Error(
                `Token exchange failed: ${errorData.error_description || errorData.error || response.statusText}`
            );
        }

        const tokens: MicrosoftTokenResponse = await response.json();

        if (!tokens.id_token) {
            throw new Error('No ID token returned from Microsoft');
        }

        return tokens;
    } catch (error) {
        clearTimeout(timeoutId);

        if (error instanceof Error && error.name === 'AbortError') {
            throw new Error('Token exchange timed out after 3 seconds');
        }

        throw error;
    }
}

/**
 * Compute SHA256 hash of a token for secure storage
 *
 * @param token - Token string to hash
 * @returns Hex-encoded SHA256 hash
 */
export function hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
}
