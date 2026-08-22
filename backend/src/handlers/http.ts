import { APIGatewayProxyResult } from 'aws-lambda';
import {
  ApplicationError,
  ValidationError,
} from '../domain/errors/application-error';

const headers = {
  'content-type': 'application/json; charset=utf-8',
  'access-control-allow-origin':
    process.env.FRONTEND_ORIGIN ?? 'http://localhost:3000',
  'access-control-allow-headers': 'content-type',
  'access-control-allow-methods': 'GET,POST,OPTIONS',
};

export function json(
  statusCode: number,
  body: unknown,
): APIGatewayProxyResult {
  return {
    statusCode,
    headers,
    body: JSON.stringify(body),
  };
}

export function parseBody<T>(body: string | null | undefined): T {
  if (!body) {
    throw new ValidationError(
      'A JSON request body is required.',
    );
  }

  try {
    return JSON.parse(body) as T;
  } catch {
    throw new ValidationError(
      'Request body must be valid JSON.',
    );
  }
}

export function errorResponse(
  error: unknown,
): APIGatewayProxyResult {
  if (error instanceof ApplicationError) {
    return json(error.statusCode, {
      error: {
        code: error.code,
        message: error.message,
      },
    });
  }

  console.error(
    'Unhandled request error',
    error instanceof Error
      ? {
          name: error.name,
          message: error.message,
          stack: error.stack,
        }
      : error,
  );

  return json(500, {
    error: {
      code: 'INTERNAL_ERROR',
      message: 'An unexpected error occurred.',
    },
  });
}