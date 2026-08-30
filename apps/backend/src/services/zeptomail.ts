// @ts-ignore - ZeptoMail v7 has package.json exports issue
import { SendMailClient } from 'zeptomail';
import { config } from '../config/env.js';
import { logger } from 'src/utils/logger.js';
import {
    notifyGeneralEvent,
    notifyVerificationEmailAccepted,
    notifyVerificationEmailFailed,
} from '../utils/discordWebhook.js';

/**
 * ZeptoMail client configuration
 * Using ZeptoMail v7.0.0 API
 */
const zeptoMailClient = new SendMailClient({
    url: config.ZEPTO_URL,
    token: config.ZEPTO_TOKEN,
});

/**
 * Send a PIN verification email to the user
 * @param email - Recipient email address
 * @param pin - The PIN to send
 * @returns Promise that resolves when email is sent
 * @throws Error if email sending fails
 */
export async function sendPinEmail(email: string, pin: string): Promise<void> {
    try {
        const emailPayload = {
            from: {
                // address: 'noreply@reusevu.com',
                address: 'verify@verifications.reusevu.com',
                name: 'ReuseVU',
            },
            to: [
                {
                    email_address: {
                        // toDo: change back to email
                        // address: 'user@example.com',
                        address: email,
                        name: 'User',
                    },
                },
            ],
            subject: 'Your ReuseVU Verification Code is Here',
            htmlbody: `
                <!DOCTYPE html>
                <html>
                <head>
                    <meta charset="utf-8">
                    <meta name="viewport" content="width=device-width, initial-scale=1.0">
                    <title>Verification Code</title>
                </head>
                <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; padding: 20px;">
                    <p>Hi,</p>
                    <p>Your verification code for ReuseVU is: <strong>${pin}</strong></p>
                    <p>The code expires in ${Math.floor(config.PIN_TTL_SECONDS / 3600)} hours. Please do not share the code.</p>
                    <p>Best,</p>
                    <p>ReuseVU</p>
                </body>
                </html>
            `,
            textbody: `
Hi,

Your verification code for ReuseVU is: ${pin}

The code expires in ${Math.floor(config.PIN_TTL_SECONDS / 60)} minutes. Please do not share the code.

Best,

ReuseVU
            `.trim(),
        };

        logger.debug(
            {
                email,
                pin,
            },
            'Sending email with zepto'
        );

        if (config.NODE_ENV === 'development') {
            // toDo: remove test error logging and return
            logger.error('Test error logging - before sending email');
            return; // please remove sir
        }

        await zeptoMailClient.sendMail(emailPayload);
        notifyVerificationEmailAccepted(email);
    } catch (error) {
        // Log the error but don't expose details to the caller
        logger.error({ err: error }, 'Failed to send PIN email');
        notifyVerificationEmailFailed(email);
        throw new Error('Failed to send verification email');
    }
}

/**
 * Send a welcome email to the user after successful verification
 * @param email - Recipient email address (Gmail)
 * @param firebaseUid - Firebase UID for Discord notification (optional)
 * @returns Promise that resolves when email is sent
 * @throws Error if email sending fails
 */
export async function sendWelcomeEmail(
    email: string,
    firebaseUid?: string
): Promise<void> {
    try {
        const emailPayload = {
            from: {
                address: 'verify@verifications.reusevu.com',
                name: 'ReuseVU',
            },
            to: [
                {
                    email_address: {
                        address: email,
                        name: 'User',
                    },
                },
            ],
            subject: 'Welcome to ReuseVU!',
            htmlbody: `
                <!DOCTYPE html>
                <html>
                <head>
                    <meta charset="utf-8">
                    <meta name="viewport" content="width=device-width, initial-scale=1.0">
                    <title>Welcome to ReuseVU</title>
                </head>
                <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; padding: 20px;">
                    <p>Welcome to Vandy's student marketplace!</p>
                    <p>Join the GroupMe here: <a href="https://groupme.com/join_group/113035525/jTaRZkdk" style="color: #0066cc;">https://groupme.com/join_group/113035525/jTaRZkdk</a></p>
                    <p>Share with other classmates(only the Commodores, please), and anchor down!</p>
                    <p>Best,</p>
                    <p>ReuseVU Team</p>
                </body>
                </html>
            `,
            textbody: `
Welcome to Vandy's student marketplace!

Join the GroupMe here: https://groupme.com/join_group/113035525/jTaRZkdk

Share with other classmates, and anchor down!

Best,

ReuseVU Team
            `.trim(),
        };

        logger.debug(
            {
                email,
            },
            'Sending welcome email with zepto'
        );

        if (config.NODE_ENV === 'development') {
            logger.info(
                { email },
                'Development mode: Skipping welcome email send'
            );
            return;
        }

        await zeptoMailClient.sendMail(emailPayload);

        // Notify Discord about welcome email sent
        notifyGeneralEvent(email, firebaseUid || 'unknown');
    } catch (error) {
        // Log the error but don't expose details to the caller
        logger.error({ err: error }, 'Failed to send welcome email');
        // Don't throw - we don't want to block verification success
    }
}

/**
 * Test the ZeptoMail configuration
 * @returns Promise that resolves to true if configuration is valid
 */
export async function testZeptoMailConnection(): Promise<boolean> {
    try {
        // ZeptoMail doesn't have a direct health check,
        // so we just verify the client is initialized
        return !!zeptoMailClient;
    } catch (error) {
        console.error('ZeptoMail configuration error:', error);
        return false;
    }
}
