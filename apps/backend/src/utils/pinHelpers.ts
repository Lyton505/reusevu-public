import crypto from 'crypto';
import { config } from '../config/env.js';

/**
 * Generate a random numeric PIN of specified length
 * @param length - Length of the PIN (default from config)
 * @returns A numeric PIN as a string
 */
export function generatePin(length: number = config.PIN_LENGTH): string {
    const min = Math.pow(10, length - 1);
    const max = Math.pow(10, length) - 1;

    // Use crypto.randomInt for cryptographically secure random numbers
    const pin = crypto.randomInt(min, max + 1).toString();
    return pin.padStart(length, '0');
}

/**
 * Generate a random salt for PIN hashing
 * @returns A hex-encoded salt string
 */
export function generateSalt(): string {
    return crypto.randomBytes(32).toString('hex');
}

/**
 * Hash a PIN using PBKDF2 with salt and optional pepper
 * @param pin - The PIN to hash
 * @param salt - The salt for this specific record
 * @param pepper - Optional server-side pepper for additional security
 * @returns The hashed PIN as a hex string
 */
export function hashPin(
    pin: string,
    salt: string,
    pepper: string = config.PIN_PEPPER
): string {
    // Combine PIN with pepper for additional security
    const pinWithPepper = pin + pepper;

    // Use PBKDF2 with configured iteration count
    const hash = crypto.pbkdf2Sync(
        pinWithPepper,
        salt,
        config.PBKDF2_ITER,
        64, // output length in bytes
        'sha256'
    );

    return hash.toString('hex');
}

/**
 * Verify a PIN against a stored hash using constant-time comparison
 * @param pin - The PIN to verify
 * @param salt - The salt from the database record
 * @param storedHash - The stored hash from the database
 * @param pepper - Optional server-side pepper
 * @returns True if the PIN matches, false otherwise
 */
export function verifyPin(
    pin: string,
    salt: string,
    storedHash: string,
    pepper: string = config.PIN_PEPPER
): boolean {
    try {
        // Hash the provided PIN with the same salt and pepper
        const computedHash = hashPin(pin, salt, pepper);

        // Convert both hashes to buffers for constant-time comparison
        const storedBuffer = Buffer.from(storedHash, 'hex');
        const computedBuffer = Buffer.from(computedHash, 'hex');

        // Ensure both buffers are the same length
        if (storedBuffer.length !== computedBuffer.length) {
            return false;
        }

        // Use crypto.timingSafeEqual for constant-time comparison
        return crypto.timingSafeEqual(storedBuffer, computedBuffer);
    } catch (error) {
        // If any error occurs during comparison, return false
        return false;
    }
}

/**
 * Calculate expiration date for a PIN
 * @param ttlSeconds - Time to live in seconds (default from config)
 * @returns The expiration Date
 */
export function calculateExpiryDate(
    ttlSeconds: number = config.PIN_TTL_SECONDS
): Date {
    return new Date(Date.now() + ttlSeconds * 1000);
}

/**
 * Check if a verification record has expired
 * @param expiresAt - The expiration date from the record
 * @returns True if expired, false otherwise
 */
export function isExpired(expiresAt: Date): boolean {
    return new Date() > expiresAt;
}

/**
 * Validate if the email belongs to Vanderbilt University domain
 * Requirements:
 * - Must contain exactly one @ symbol
 * - Local part (before @) must contain at least one dot (.)
 * - Domain must be @vanderbilt.edu
 * @param email - The email address to validate
 * @returns True if valid, false otherwise
 */
export function validateEmail(email: string): boolean {
    // Check for exactly one @ symbol
    const atCount = (email.match(/@/g) || []).length;
    if (atCount !== 1) {
        return false;
    }

    const parts = email.split('@');
    const localPart = parts[0];
    const domain = parts[1]?.toLowerCase();

    // Check domain is vanderbilt.edu
    if (domain !== 'vanderbilt.edu') {
        return false;
    }

    // Check local part contains at least one dot
    if (!localPart?.includes('.')) {
        return false;
    }

    return true;
}
