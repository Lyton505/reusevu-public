'use client';

import * as amplitude from '@amplitude/unified';
import { appConfig } from './config';

let isInitialized = false;

/**
 * Lazy initialize Amplitude to avoid blocking page load
 * This is called when actually needed rather than on module import
 */
function initAmplitude() {
    if (isInitialized) return;

    if (appConfig.amplitudeApiKey === '') {
        // console.warn(
        //     'Some services[A] are missing several configuration values'
        // );
        return;
    }

    if (
        typeof window !== 'undefined' &&
        process.env.NEXT_PUBLIC_AMPLITUDE_API_KEY &&
        process.env.NODE_ENV === 'production'
    ) {
        // Use lower sample rate for session replay to improve performance
        amplitude.initAll(appConfig.amplitudeApiKey, {
            analytics: { autocapture: true },
            sessionReplay: { sampleRate: 0.1 }, // 10% sample rate instead of 100%
        });
        isInitialized = true;
    } else {
        // console.warn('Some services[A] not initialized');
    }
}

// Lazy initialize on first interaction rather than immediately
if (typeof window !== 'undefined') {
    // Initialize after page is interactive
    if (document.readyState === 'complete') {
        setTimeout(initAmplitude, 1000);
    } else {
        window.addEventListener('load', () => setTimeout(initAmplitude, 1000));
    }
}

export const Amplitude = () => null;
export default amplitude;
