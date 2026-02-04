/**
 * Shared configuration types for ReuseVU applications
 * Ensures consistent config structure across platform and landing apps
 */

/**
 * Platform app configuration type
 */
export interface PlatformAppConfig {
    backendBaseUrl: string;
    discordInviteLink: string;
    amplitudeApiKey: string;
    environment: 'development' | 'production';
    platformBaseUrl: string;
    microsoftClientId: string;
}

/**
 * Landing app configuration type
 */
export interface LandingAppConfig {
    backendBaseUrl: string;
    dockerBackendBaseUrl: string;
    NODE_ENV: 'development' | 'production' | 'test';
    discordInviteLink: string;
    platformBaseUrl: string;
}

/**
 * Firebase configuration type (used by platform app)
 */
export interface FirebaseConfig {
    apiKey: string;
    authDomain: string;
    projectId: string;
    storageBucket: string;
    messagingSenderId: string;
    appId: string;
}
