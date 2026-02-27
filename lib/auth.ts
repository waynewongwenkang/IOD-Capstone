import { NextRequest, NextResponse } from 'next/server';
import { logger } from './logger';

const API_KEY_SECRET = process.env.API_KEY_SECRET || '';

/**
 * Middleware to validate API key from Authorization header
 * Expected format: "Bearer <api-key>" or "ApiKey <api-key>"
 *
 * @param request - Next.js request object
 * @returns { isValid: boolean, apiKey?: string, error?: string }
 */
export function validateApiKey(request: NextRequest): {
  isValid: boolean;
  apiKey?: string;
  error?: string;
} {
  const authHeader = request.headers.get('authorization');

  if (!authHeader) {
    logger.warn('Missing authorization header');
    return {
      isValid: false,
      error: 'Missing authorization header',
    };
  }

  // Support both "Bearer <key>" and "ApiKey <key>" formats
  const parts = authHeader.split(' ');
  if (parts.length !== 2) {
    logger.warn('Invalid authorization header format');
    return {
      isValid: false,
      error: 'Invalid authorization header format',
    };
  }

  const [scheme, credentials] = parts;
  if (!['Bearer', 'ApiKey'].includes(scheme)) {
    logger.warn(`Invalid authorization scheme: ${scheme}`);
    return {
      isValid: false,
      error: 'Invalid authorization scheme',
    };
  }

  if (!credentials) {
    logger.warn('Missing API key in authorization header');
    return {
      isValid: false,
      error: 'Missing API key',
    };
  }

  // Simple validation: check if the key matches the secret
  // In production, use proper key management (e.g., database lookup, key rotation)
  const isValid = credentials === API_KEY_SECRET;

  if (!isValid) {
    logger.warn('Invalid API key provided');
  }

  return {
    isValid,
    apiKey: credentials,
  };
}

/**
 * Creates an unauthorized response
 */
export function unauthorizedResponse(message: string = 'Unauthorized'): NextResponse {
  return NextResponse.json(
    {
      success: false,
      error: {
        code: 'UNAUTHORIZED',
        message,
      },
    },
    { status: 401 }
  );
}

/**
 * Creates a rate limited response
 */
export function rateLimitedResponse(retryAfter?: number): NextResponse {
  const response = NextResponse.json(
    {
      success: false,
      error: {
        code: 'RATE_LIMITED',
        message: 'Too many requests. Please try again later.',
      },
    },
    { status: 429 }
  );

  if (retryAfter) {
    response.headers.set('Retry-After', retryAfter.toString());
  }

  return response;
}
