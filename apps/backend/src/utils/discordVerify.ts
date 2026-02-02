/**
 * Discord Signature Verification
 *
 * Verifies Ed25519 signatures from Discord webhook interactions.
 * Used to verify that button clicks actually came from Discord.
 */

import { webcrypto } from 'crypto';

/**
 * Verify Discord Ed25519 signature
 * @param publicKey - Discord application public key (hex string)
 * @param body - Raw request body as string or Buffer
 * @param signature - x-signature-ed25519 header value (hex string)
 * @param timestamp - x-signature-timestamp header value
 * @returns true if signature is valid
 */
export async function verifyDiscordSignature(
    publicKey: string,
    body: string | Buffer,
    signature: string,
    timestamp: string
): Promise<boolean> {
    try {
        // Construct message: timestamp + body
        const message =
            timestamp +
            (typeof body === 'string' ? body : body.toString('utf8'));

        // Convert hex strings to Uint8Arrays
        const publicKeyBytes = hexToBytes(publicKey);
        const signatureBytes = hexToBytes(signature);
        const messageBytes = new TextEncoder().encode(message);

        // Import the public key
        const cryptoKey = await webcrypto.subtle.importKey(
            'raw',
            publicKeyBytes,
            { name: 'Ed25519' },
            false,
            ['verify']
        );

        // Verify the signature
        return await webcrypto.subtle.verify(
            'Ed25519',
            cryptoKey,
            signatureBytes,
            messageBytes
        );
    } catch (error) {
        console.error('[Discord Verify] Signature verification error:', error);
        return false;
    }
}

/**
 * Convert hex string to Uint8Array
 */
function hexToBytes(hex: string): Uint8Array {
    const bytes = new Uint8Array(hex.length / 2);
    for (let i = 0; i < hex.length; i += 2) {
        bytes[i / 2] = parseInt(hex.substring(i, i + 2), 16);
    }
    return bytes;
}

/**
 * Get raw body from Fastify request
 * Note: Fastify must be configured with rawBody option
 */
export function getRawBody(body: any): Buffer {
    if (Buffer.isBuffer(body)) {
        return body;
    }
    if (typeof body === 'string') {
        return Buffer.from(body);
    }
    // If already parsed JSON, stringify it back
    return Buffer.from(JSON.stringify(body));
}
