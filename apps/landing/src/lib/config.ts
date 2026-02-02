import { z } from 'zod';
import type { LandingAppConfig } from '@reusevu/shared-types';

const appDefaults = z.object({
    backendBaseUrl: z.string().min(1, 'Backend Base URL is required'),
    dockerBackendBaseUrl: z.string().min(1, 'Backend Base URL is required'),
    NODE_ENV: z
        .enum(['development', 'production', 'test'])
        .default('development'),
    discordInviteLink: z.string().min(1, 'Discord Invite Link is required'),
    platformBaseUrl: z.string().min(1, 'Platform Base URL is required'),
});

const parsedAppDefaults = appDefaults.safeParse({
    backendBaseUrl: process.env.NEXT_PUBLIC_BACKEND_BASE_URL,
    dockerBackendBaseUrl: process.env.DOCKER_BACKEND_BASE_URL,
    NODE_ENV: process.env.NODE_ENV,
    discordInviteLink: process.env.NEXT_PUBLIC_DISCORD_URL,
    platformBaseUrl: process.env.NEXT_PUBLIC_PLATFORM_BASE_URL,
});

if (!parsedAppDefaults.success) {
    throw new Error('Invalid App configuration');
}

export const appConfig: LandingAppConfig = parsedAppDefaults.data;
