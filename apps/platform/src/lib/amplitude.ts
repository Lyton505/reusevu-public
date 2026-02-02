'use client';

import * as amplitude from '@amplitude/unified';
import { appConfig } from './config';

function initAmplitude() {
    if (appConfig.amplitudeApiKey === '') {
        console.warn(
            'Some services[A] are missing several configuration values'
        );
        return;
    }

    if (
        typeof window !== 'undefined' &&
        process.env.NEXT_PUBLIC_AMPLITUDE_API_KEY &&
        process.env.NODE_ENV === 'production'
    ) {
        amplitude.initAll(appConfig.amplitudeApiKey, {
            analytics: { autocapture: true },
            sessionReplay: { sampleRate: 1 },
        });
    } else {
        console.warn('Some services[A] not initialized');
    }
}

initAmplitude();

export const Amplitude = () => null;
export default amplitude;
