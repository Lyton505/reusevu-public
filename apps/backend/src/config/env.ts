import { z } from 'zod';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import process from 'process';
import { testServices } from '../utils/testServices.js';

// NOTE: Do NOT import logger here - it creates a circular dependency
// Use console for early startup validation logs

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const envPath = path.resolve(__dirname, '../../.env.local');
const result = dotenv.config({ path: envPath, quiet: true });

console.log(`[env] Loading environment variables from ${envPath}`);

if (result.error) {
    console.warn(
        `[env] No .env.local file found at ${envPath}. Falling back to process.env variables.`
    );
}

const configSchema = z
    .object({
        BODY_LIMIT: z.coerce.number().default(20971520), // 20MB
        BACKEND_PORT: z.coerce.number().default(4040),
        LOG_LEVEL: z.string().default('info'),
        MONGODB_DB_NAME: z.string().default('reusedb'),

        NODE_ENV: z.enum(['development', 'staging', 'production']),
        MONGO_URL: z.string().min(1, 'MongoDB URL is required'),
        MONGO_CLOUD_URL: z.string().min(1, 'MongoDB Cloud URL is required'),
        REDIS_URL: z.string().min(1, 'Redis URL is required'),

        // Resend Email Configuration
        // RESEND_API_KEY: z.string().min(1, 'Resend API Key is required'),

        // Firebase Admin SDK Configuration (secrets injected via Doppler)
        NEXT_PUBLIC_FIREBASE_PROJECT_ID: z
            .string()
            .min(1, 'Firebase Project ID is required'),
        FIREBASE_CLIENT_EMAIL: z
            .string()
            .min(1, 'Firebase Client Email is required'),
        FIREBASE_PRIVATE_KEY: z
            .string()
            .min(1, 'Firebase Private Key is required'),
        NEXT_PUBLIC_FIREBASE_APIKEY: z
            .string()
            .optional()
            .describe(
                'Firebase Web API Key for token exchange in test scripts'
            ),

        // S3 Configuration
        AWS_REGION: z.string().default('us-east-1'),
        AWS_S3_BUCKET: z.string().min(1, 'S3 bucket name is required'),
        AWS_ACCESS_KEY_ID: z.string().min(1, 'AWS access key is required'),
        AWS_SECRET_ACCESS_KEY: z
            .string()
            .min(1, 'AWS secret access key is required'),

        // CloudFront Configuration
        AWS_CLOUDFRONT_DISTRIBUTION_DOMAIN: z
            .string()
            .min(1, 'CloudFront distribution domain is required'),
        AWS_CLOUDFRONT_KEY_PAIR_ID: z
            .string()
            .min(1, 'CloudFront key pair ID is required'),
        AWS_CLOUDFRONT_PRIVATE_KEY: z
            .string()
            .min(1, 'CloudFront private key is required'),

        // AWS Rekognition Configuration
        // AWS_REKOGNITION_MIN_MODERATION_CONFIDENCE: z.coerce
        //     .number()
        //     .default(80),

        // NEXT_PUBLIC_GOOGLE_MAPS_API_KEY: z
        //     .string()
        //     .min(1, 'Google Maps API Key is required'),

        // Discord Webhook Configuration
        DISCORD_WEBHOOK_1: z.string().min(1, 'Discord Webhook 1 is required'),
        DISCORD_WEBHOOK_2: z.string().min(1, 'Discord Webhook 2 is required'),
        DISCORD_WEBHOOK_3: z.string().min(1, 'Discord Webhook 3 is required'),

        // Discord Bot Configuration
        DISCORD_BOT_PUBLIC_KEY: z
            .string()
            .min(1, 'Discord Bot Public Key is required'),
        DISCORD_BOT_TOKEN: z.string().min(1, 'Discord Bot Token is required'),
        DISCORD_ALLOWED_ROLE_IDS: z
            .string()
            .min(1, 'Discord Allowed Role IDs is required')
            .describe(
                'Comma-separated list of Discord role IDs allowed to use moderation buttons'
            ),

        SENTRY_DSN: z.string().min(1, 'Sentry DSN is required'),
        GROUPME_TOKEN: z.string().min(1, 'GroupMe Token is required'),

        // ZeptoMail Configuration
        ZEPTO_URL: z.string().default('https://api.zeptomail.com/v1.1/email'),
        ZEPTO_TOKEN: z.string().min(1, 'ZeptoMail token is required'),

        // PIN Verification Configuration
        PIN_LENGTH: z.coerce
            .number()
            .default(5)
            .describe('PIN length (4-8 digits)'),
        PIN_TTL_SECONDS: z.coerce
            .number()
            .default(21600)
            .describe('PIN expiry time in seconds (default: 6 hours)'),
        PIN_ATTEMPTS: z.coerce
            .number()
            .default(5)
            .describe('Maximum PIN verification attempts'),
        PBKDF2_ITER: z.coerce
            .number()
            .default(120000)
            .describe('PBKDF2 iteration count for PIN hashing'),
        PIN_PEPPER: z
            .string()
            .min(32, 'PIN pepper must be at least 32 characters')
            .describe('Server-side pepper for additional PIN security'),

        // Microsoft OAuth Configuration
        MICROSOFT_CLIENT_ID: z
            .string()
            .min(1, 'Microsoft Client ID is required'),
        MICROSOFT_CLIENT_SECRET: z
            .string()
            .min(1, 'Microsoft Client Secret is required'),

        // AWS Rekognition Configuration
        AWS_REKOGNITION_MIN_MODERATION_CONFIDENCE: z.coerce
            .number()
            .default(80),
        AWS_REKOGNITION_MAX_LABEL_IMAGES: z.coerce.number().default(5),

        // OpenRouter LLM Configuration
        OPENROUTER_API_KEY: z.string().min(1, 'OpenRouter API Key is required'),
        OPENROUTER_MODEL: z.string().default('google/gemini-3.7-flash'),

        // Ingestion Worker Configuration
        INGESTION_GROUP_IDS: z
            .string()
            .optional()
            .transform((val) =>
                val
                    ?.split(',')
                    .map((id) => id.trim())
                    .filter(Boolean)
            )
            .describe(
                'Comma-separated list of GroupMe group IDs to process. If empty, processes all groups.'
            ),

        HOUSING_GROUP_IDS: z
            .string()
            .optional()
            .transform((val) =>
                val
                    ?.split(',')
                    .map((id) => id.trim())
                    .filter(Boolean)
            )
            .describe(
                'Comma-separated list of GroupMe group IDs whose messages are housing posts rather than marketplace listings. They must also be in INGESTION_GROUP_IDS to be ingested.'
            ),
        LOST_FOUND_GROUP_IDS: z
            .string()
            .optional()
            .transform((val) =>
                val
                    ?.split(',')
                    .map((id) => id.trim())
                    .filter(Boolean)
            )
            .describe(
                'Comma-separated list of GroupMe group IDs whose messages are lost and found posts. They must also be in INGESTION_GROUP_IDS to be ingested.'
            ),
        GOOGLE_MAPS_API_KEY: z
            .string()
            .optional()
            .describe(
                'Google Maps Platform key with the Geocoding API and Places API (New) enabled. Without it, housing distance falls back to what posters state.'
            ),

        // Polling Worker Configuration
        POLLING_ENABLED: z
            .string()
            .optional()
            .default('false')
            .transform((val) => val === 'true')
            .describe('Enable continuous polling for new GroupMe messages'),
        POLLING_INTERVAL: z.coerce
            .number()
            .default(20000)
            .describe(
                'Interval in milliseconds between polling cycles (default: 20 seconds)'
            ),
        POLLING_GROUP_IDS: z
            .string()
            .optional()
            .transform((val) =>
                val
                    ?.split(',')
                    .map((id) => id.trim())
                    .filter(Boolean)
            )
            .describe(
                'Comma-separated list of GroupMe group IDs to poll for new messages'
            ),

        // Meilisearch Configuration
        MEILISEARCH_URL: z
            .string()
            .min(1, 'Meilisearch URL is required')
            .describe('Meilisearch instance URL (e.g., http://localhost:7700)'),
        MEILISEARCH_ADMIN_KEY: z
            .string()
            .min(1, 'Meilisearch admin key is required')
            .describe('Meilisearch master/admin key for backend operations'),
        MEILISEARCH_INDEX_NAME: z
            .string()
            .default('listings')
            .describe('Name of the Meilisearch index for listings'),
        SEARCH_INDEX_WORKER_CONCURRENCY: z.coerce
            .number()
            .default(5)
            .describe('Number of concurrent indexing jobs'),
        SEARCH_INDEX_RATE_LIMIT: z.coerce
            .number()
            .default(100)
            .describe('Max indexing operations per minute'),
        SEARCH_CACHE_TTL_AUTOCOMPLETE: z.coerce
            .number()
            .default(5)
            .describe('Autocomplete cache TTL in seconds'),
        SEARCH_CACHE_TTL_SEARCH: z.coerce
            .number()
            .default(30)
            .describe('Search results cache TTL in seconds'),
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
    if (parsed.data.REDIS_URL.includes('6385')) {
        console.warn(
            '[env] Warning: REDIS_URL should point to internal Redis docker at port 6379 in production.'
        );
        throw new Error('Invalid REDIS_URL for production environment.');
    }
} else if (parsed.data.NODE_ENV === 'development') {
    console.log(
        'Running in development mode. Ensure development environment variables are set correctly.'
    );

    if (parsed.data.REDIS_URL.includes('6379')) {
        console.warn(
            '[env] Warning: REDIS_URL should point to internal Redis docker at port 6385 in developments.'
        );
        throw new Error('Invalid REDIS_URL for development environment.');
    }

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

// Test service connections on startup
await testServices({
    mongoUrl: config.MONGO_URL,
    redisUrl: config.REDIS_URL,
});

export { config };
