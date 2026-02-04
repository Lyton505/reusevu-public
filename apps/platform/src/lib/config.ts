import { z } from 'zod';
import type { PlatformAppConfig, FirebaseConfig } from '@reusevu/shared-types';

const firebaseConfigSchema = z.object({
    apiKey: z.string().min(1, 'Firebase API Key is required'),
    authDomain: z.string().min(1, 'Firebase Auth Domain is required'),
    projectId: z.string().min(1, 'Firebase Project ID is required'),
    storageBucket: z.string().min(1, 'Firebase Storage Bucket is required'),
    messagingSenderId: z
        .string()
        .min(1, 'Firebase Messaging Sender ID is required'),
    appId: z.string().min(1, 'Firebase App ID is required'),
});

const firebaseConfig = {
    apiKey: process.env.NEXT_PUBLIC_FIREBASE_APIKEY,
    authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTHDOMAIN,
    projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
    storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGEBUCKET,
    messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGINGSENDERID,
    appId: process.env.NEXT_PUBLIC_FIREBASE_APPID,
};

const appDefaults = z.object({
    backendBaseUrl: z.string().min(1, 'Backend Base URL is required'),
    discordInviteLink: z.string().min(1, 'Discord Invite Link is required'),
    amplitudeApiKey: z
        .string()
        .optional()
        .default('de31d7dcb50a7dd7603c49ed1c807375'),
    environment: z
        .enum(['development', 'production'])
        .optional()
        .default('development'),
    platformBaseUrl: z.string().min(1, 'Platform Base URL is required'),
    microsoftClientId: z.string().min(1, 'Microsoft Client ID is required'),
});

const parsedFirebaseConfig = firebaseConfigSchema.safeParse(firebaseConfig);

const parsedAppDefaults = appDefaults.safeParse({
    backendBaseUrl: process.env.NEXT_PUBLIC_BACKEND_BASE_URL,
    discordInviteLink: process.env.NEXT_PUBLIC_DISCORD_URL,
    amplitudeApiKey: process.env.NEXT_PUBLIC_AMPLITUDE_API_KEY,
    environment: process.env.NEXT_PUBLIC_ENVIRONMENT,
    platformBaseUrl: process.env.NEXT_PUBLIC_PLATFORM_BASE_URL,
    microsoftClientId: process.env.NEXT_PUBLIC_MICROSOFT_CLIENT_ID,
});

if (!parsedAppDefaults.success) {
    throw new Error('Invalid App configuration');
}

if (!parsedFirebaseConfig.success) {
    throw new Error('Invalid Firebase configuration');
}

export const appConfig: PlatformAppConfig = parsedAppDefaults.data;

export const firebaseConfigData: FirebaseConfig = parsedFirebaseConfig.data;
