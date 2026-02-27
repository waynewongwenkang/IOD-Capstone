import pino from 'pino';

const logLevel = process.env.LOG_LEVEL || 'info';

/**
 * Logger instance using pino
 * Provides structured logging for observability
 */
export const logger = pino({
  level: logLevel,
  transport:
    process.env.NODE_ENV === 'development'
      ? {
          target: 'pino-pretty',
          options: {
            colorize: true,
            singleLine: false,
            translateTime: 'SYS:standard',
          },
        }
      : undefined,
  timestamp: pino.stdTimeFunctions.isoTime,
  base: {
    service: 'patent-ingestion',
    environment: process.env.NODE_ENV || 'development',
  },
});

/**
 * Creates a child logger with additional context
 * @param context - Context object to attach to logs
 */
export function createContextLogger(
  context: Record<string, string | number>
) {
  return logger.child(context);
}

/**
 * Logs ingest request metrics
 */
export function logIngestMetrics(
  requestId: string,
  source: string,
  totalRecords: number,
  successCount: number,
  failureCount: number,
  latencyMs: number
) {
  logger.info(
    {
      requestId,
      source,
      totalRecords,
      successCount,
      failureCount,
      latencyMs,
    },
    'Ingest metrics'
  );
}

/**
 * Logs validation error
 */
export function logValidationError(
  requestId: string,
  patentId: string | undefined,
  errorCode: string,
  errorMessage: string
) {
  logger.warn(
    {
      requestId,
      patentId,
      errorCode,
    },
    errorMessage
  );
}
