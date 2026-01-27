import { z } from 'zod';

const appDefaults = z.object({
    backendBaseUrl: z.string().min(1, 'Backend Base URL is required'),
    dockerBackendBaseUrl: z.string().min(1, 'Backend Base URL is required'),
});

const parsedAppDefaults = appDefaults.safeParse({
    backendBaseUrl: process.env.NEXT_PUBLIC_BACKEND_BASE_URL || '',
    dockerBackendBaseUrl: process.env.DOCKER_BACKEND_BASE_URL || '',
});

if (!parsedAppDefaults.success) {
    throw new Error('Invalid App configuration');
}

export const appConfig = parsedAppDefaults.data;
