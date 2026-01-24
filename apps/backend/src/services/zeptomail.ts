// @ts-ignore - ZeptoMail v7 has package.json exports issue
import { SendMailClient } from 'zeptomail';
import { config } from '../config/env.js';
import { logger } from 'src/utils/logger.js';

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
                        address: 'user@example.com',
                        // address: email,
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
                    <p>The code expires in ${Math.floor(config.PIN_TTL_SECONDS / 60)} minutes. Please do not share the code.</p>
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
            logger.error(
                'Test error logging - before sending email'
            );
            return; // please remove sir
        }

        await zeptoMailClient.sendMail(emailPayload);
    } catch (error) {
        // Log the error but don't expose details to the caller
        logger.error({ err: error }, 'Failed to send PIN email');
        throw new Error('Failed to send verification email');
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
