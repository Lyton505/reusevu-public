import { z } from 'zod';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import process from 'process';

// NOTE: Do NOT import logger here - it creates a circular dependency
// Use console for early startup validation logs

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const envPath = path.resolve(__dirname, '../../.env.local');
const result = dotenv.config({ path: envPath });

console.log(`[env] Loading environment variables from ${envPath}`);

if (result.error) {
    console.warn(
        `[env] No .env.local file found at ${envPath}. Falling back to process.env variables.`
    );
}

const configSchema = z
    .object({
        BODY_LIMIT: z.coerce.number().default(1048576), // 1MB
        BACKEND_PORT: z.coerce.number().default(3045),
        LOG_LEVEL: z.string().default('info'),
        MONGODB_DB_NAME: z.string().default('reusedb'),

        NODE_ENV: z.enum(['development', 'staging', 'production']),
        MONGO_URL: z.string().min(1, 'MongoDB URL is required'),
        MONGO_CLOUD_URL: z.string().min(1, 'MongoDB Cloud URL is required'),
        REDIS_URL: z.string().min(1, 'Redis URL is required'),

        // Resend Email Configuration
        // RESEND_API_KEY: z.string().min(1, 'Resend API Key is required'),

        AUTH0_AUDIENCE_MANAGEMENT: z
            .string()
            .min(1, 'Auth0 Management Audience is required'),
        AUTH0_DOMAIN: z.string().min(1, 'Auth0 Domain is required'),

        // S3 Configuration
        // AWS_REGION: z.string().default('us-east-1'),
        // AWS_S3_BUCKET: z.string().min(1, 'S3 bucket name is required'),
        // AWS_ACCESS_KEY_ID: z.string().min(1, 'AWS access key is required'),
        // AWS_SECRET_ACCESS_KEY: z
        //     .string()
        //     .min(1, 'AWS secret access key is required'),

        // CloudFront Configuration
        // AWS_CLOUDFRONT_DISTRIBUTION_DOMAIN: z
        //     .string()
        //     .min(1, 'CloudFront distribution domain is required'),
        // AWS_CLOUDFRONT_KEY_PAIR_ID: z
        //     .string()
        //     .min(1, 'CloudFront key pair ID is required'),
        // AWS_CLOUDFRONT_PRIVATE_KEY: z
        //     .string()
        //     .min(1, 'CloudFront private key is required'),

        // AWS Rekognition Configuration
        // AWS_REKOGNITION_MIN_MODERATION_CONFIDENCE: z.coerce
        //     .number()
        //     .default(80),

        // NEXT_PUBLIC_GOOGLE_MAPS_API_KEY: z
        //     .string()
        //     .min(1, 'Google Maps API Key is required'),

        // Discord Webhook Configuration
        // DISCORD_DEVMAP_WEBHOOK_URL: z
        //     .string()
        //     .url()
        //     .min(1, 'Discord Webhook URL is required'),
        // DISCORD_PROD_IMAGES_WEBHOOK: z
        //     .string()
        //     .url()
        //     .min(1, 'Discord Webhook URL is required'),

        // // Discord Bot Configuration
        // DISCORD_BOT_PUBLIC_KEY: z
        //     .string()
        //     .min(1, 'Discord Public Key is required'),
        // DISCORD_BOT_TOKEN: z.string().min(1, 'Discord Bot Token is required'),

        SENTRY_DSN: z.string().default('123'),
        GROUPME_TOKEN: z.string().min(1, 'GroupMe Token is required'),
    })
    .strip();

const parsed = configSchema.safeParse(process.env);

if (!parsed.success) {
    console.error('Invalid environment variables:', parsed.error.format());
    process.exit(1);
}

if (parsed.data.NODE_ENV === 'production') {
    console.log(
        'Running in production mode. Ensure all environment variables are set correctly.'
    );
} else if (parsed.data.NODE_ENV === 'development') {
    console.log(
        'Running in development mode. Ensure development environment variables are set correctly.'
    );

    // set mongo url to cloud url(for testing purposes)
    parsed.data.MONGO_URL = parsed.data.MONGO_CLOUD_URL;
} else if (parsed.data.NODE_ENV === 'staging') {
    console.log(
        'Running in staging mode. Ensure staging environment variables are set correctly.'
    );
} else {
    console.log('Running in unknown mode.');
}

const config = parsed.data;

export { config };
