import { config } from '../config/env.js';
import * as Sentry from '@sentry/node';
import { logger } from './logger.js';

if (config.NODE_ENV === 'development') {
    logger.info('Sentry not initialized; in development mode');
} else if (config.NODE_ENV === 'production') {
    logger.info('Initializing Sentry in production mode');

    // sentry should not use default dsn in production
    if (
        config.NODE_ENV === 'production' &&
        (!config.SENTRY_DSN || config.SENTRY_DSN === '123')
    ) {
        logger.error(
            'SENTRY_DSN is not set or is using the default value. Sentry will not be initialized.'
        );
        throw new Error('SENTRY_DSN is not configured properly');
    }

    Sentry.init({
        dsn: config.SENTRY_DSN,
        // Setting this option to true will send default PII data to Sentry.
        // For example, automatic IP address collection on events
        sendDefaultPii: false,
    });

    Sentry.captureMessage('Sentry prod startup at ' + new Date().toISOString());
}
