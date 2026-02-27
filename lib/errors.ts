import { NextResponse } from 'next/server';
import { ZodError } from 'zod';
import { logger } from './logger';
import { ValidationError } from './schemas';

export class ApiError extends Error {
  constructor(
    public code: string,
    message: string,
    public statusCode: number = 400,
    public details?: unknown
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

/**
 * Handles Zod validation errors and converts them to API error format
 */
export function handleZodError(error: ZodError): ValidationError[] {
  return error.errors.map((err) => ({
    error_code: `VALIDATION_ERROR_${err.code.toUpperCase()}`,
    message: err.message,
    path: err.path.map(String),
  }));
}

/**
 * Creates an error response with consistent format
 */
export function errorResponse(
  error: Error | ApiError,
  statusCode?: number
): NextResponse {
  const code =
    error instanceof ApiError ? error.code : 'INTERNAL_SERVER_ERROR';
  const status =
    error instanceof ApiError ? error.statusCode : statusCode || 500;
  const message =
    error instanceof ApiError ? error.message : 'An unexpected error occurred';

  logger.error(
    {
      error: error.message,
      code,
      statusCode: status,
    },
    'API Error'
  );

  return NextResponse.json(
    {
      success: false,
      error: {
        code,
        message,
      },
    },
    { status }
  );
}

/**
 * Creates a bad request response with validation errors
 */
export function badRequestResponse(
  message: string,
  errors?: ValidationError[]
): NextResponse {
  return NextResponse.json(
    {
      success: false,
      error: {
        code: 'BAD_REQUEST',
        message,
        details: errors,
      },
    },
    { status: 400 }
  );
}

/**
 * Creates a server error response
 */
export function internalErrorResponse(
  message: string = 'Internal server error'
): NextResponse {
  return NextResponse.json(
    {
      success: false,
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message,
      },
    },
    { status: 500 }
  );
}
