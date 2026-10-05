import { z } from 'zod';

/**
 * Email as sent by the verify page, normalized to lowercase. Vanderbilt
 * addresses are case-insensitive, so one address must map to one
 * verification record however it is typed. Microsoft verification
 * lowercases too (verifyMicrosoft.ts).
 */
const emailField = z
    .string()
    .trim()
    .toLowerCase()
    .email('Valid email is required')
    .optional();

/**
 * Zod schema for PIN request body (request new PIN)
 */
export const requestPinBodySchema = z
    .object({
        email: emailField,
        firebaseUid: z
            .string()
            .min(1, 'Firebase UID cannot be empty')
            .optional(),
    })
    .refine((data) => data.email || data.firebaseUid, {
        message: 'Either email or firebaseUid must be provided',
    });

/**
 * Zod schema for PIN verification body
 */
export const verifyPinBodySchema = z
    .object({
        email: emailField,
        firebaseUid: z
            .string()
            .min(1, 'Firebase UID cannot be empty')
            .optional(),
        pin: z
            .string()
            .regex(/^\d{4,8}$/, 'PIN must be a numeric string of 4-8 digits'),
    })
    .refine((data) => data.email || data.firebaseUid, {
        message: 'Either email or firebaseUid must be provided',
    });

/**
 * Combined schema that handles both request and verification
 * Accepts email (required) and firebaseUid (optional)
 */
export const verificationBodySchema = z
    .object({
        email: emailField,
        firebaseUid: z
            .string()
            .min(1, 'Firebase UID cannot be empty')
            .optional(),
        pin: z
            .string()
            .regex(/^\d{4,8}$/, 'PIN must be a numeric string of 4-8 digits')
            .optional(),
    })
    .refine((data) => data.email, {
        message: 'Email must be provided',
    });

export type RequestPinBody = z.infer<typeof requestPinBodySchema>;
export type VerifyPinBody = z.infer<typeof verifyPinBodySchema>;
export type VerificationBody = z.infer<typeof verificationBodySchema>;

/**
 * Database record for PIN verification
 */
export interface VerificationRecord {
    _id?: string;
    identifier: string; // canonical identifier: email or firebaseUid
    kind: 'email' | 'firebaseUid' | 'microsoft';
    salt: string;
    pinHash: string;
    attemptsLeft: number;
    createdAt: Date;
    expiresAt: Date;
    consumed: boolean;
    valid: boolean;
    exceedRetries?: boolean;
    firebaseUid?: string; // Firebase UID associated with this verification

    // Microsoft OAuth specific fields
    email?: string; // lowercase email from Microsoft
    email_verified_by_ms?: boolean; // Microsoft's email_verified claim
    subject?: string; // Microsoft subject (sub claim)
    issuer?: string; // Microsoft issuer (iss claim)
    tenant_id?: string; // Microsoft tenant ID (tid claim)
    aud?: string; // Audience claim
    issued_at?: Date; // Token issue time (iat claim)
    expires_at?: Date; // Token expiry time (exp claim)
    token_hash?: string; // SHA256 hash of the id_token
    method?: string; // Verification method (e.g., "microsoft")
    status?: 'verified' | 'failed'; // Verification status
}

/**
 * Response types
 */
export interface VerificationSuccessResponse {
    ok: true;
}

export interface VerificationErrorResponse {
    error: string;
    details?: unknown;
}
