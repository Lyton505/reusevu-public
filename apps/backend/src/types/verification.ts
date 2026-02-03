import { z } from 'zod';

/**
 * Zod schema for PIN request body (request new PIN)
 */
export const requestPinBodySchema = z
    .object({
        email: z.string().email('Valid email is required').optional(),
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
        email: z.string().email('Valid email is required').optional(),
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
        email: z.string().email('Valid email is required').optional(),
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
    kind: 'email' | 'firebaseUid';
    salt: string;
    pinHash: string;
    attemptsLeft: number;
    createdAt: Date;
    expiresAt: Date;
    consumed: boolean;
    valid: boolean;
    exceedRetries?: boolean;
    firebaseUid?: string; // Firebase UID associated with this verification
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
