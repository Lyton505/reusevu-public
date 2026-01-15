import type { LoggerOptions } from 'pino';
import pino from 'pino';
import { config } from 'src/config/env';

const isProd = config.NODE_ENV === 'production';

const defaultLoggerOptions: LoggerOptions = {
    level: 'info',
};

export const loggerOptions: LoggerOptions = isProd
    ? { ...defaultLoggerOptions }
    : {
          ...defaultLoggerOptions,
          level: 'trace',
          transport: {
              target: 'pino-pretty',
              options: {
                  translateTime: 'SYS:HH:MM:ss',
                  colorize: true,
                  ignore: 'pid,hostname',
              },
          },
      };

export const logger = pino(loggerOptions);
