import { config } from '../config/env.js';
import * as Sentry from '@sentry/node';
import { logger } from './logger.js';

if (config.NODE_ENV === 'development') {
    logger.info('Initializing Sentry in development mode');
} else if (config.NODE_ENV === 'production') {
    logger.info('Initializing Sentry in production mode');
    Sentry.init({
        dsn: config.SENTRY_DSN,
        // Setting this option to true will send default PII data to Sentry.
        // For example, automatic IP address collection on events
        sendDefaultPii: true,
    });

    Sentry.captureMessage('Sentry prod startup at ' + new Date().toISOString());
}
