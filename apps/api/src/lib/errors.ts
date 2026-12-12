import type { ErrorCode } from '@omega/shared';
import type { Context, ErrorHandler, NotFoundHandler } from 'hono';
import type { ContentfulStatusCode } from 'hono/utils/http-status';
import { ZodError } from 'zod';

export type ApiErrorStatus = 400 | 401 | 404 | 409 | 410;

/** Throw this from routes/services for an expected failure; errorHandler turns it into JSON. */
export class ApiError extends Error {
  constructor(
    readonly status: ApiErrorStatus,
    readonly code: ErrorCode,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

/** The only error shape the API sends: `{ error: { code, message, details? } }`. */
function errorJson(
  c: Context,
  status: ContentfulStatusCode,
  code: ErrorCode,
  message: string,
  details?: unknown,
) {
  const error = details === undefined ? { code, message } : { code, message, details };
  return c.json({ error }, status);
}

export const errorHandler: ErrorHandler = (err, c) => {
  if (err instanceof ApiError) return errorJson(c, err.status, err.code, err.message, err.details);
  if (err instanceof ZodError) return errorJson(c, 400, 'VALIDATION', 'Invalid input', err.issues);
  // Unknown = bug or infrastructure (DB down). Log it here; never send stack or SQL to the client.
  console.error(`[api] ${c.req.method} ${c.req.path} failed`, err);
  return errorJson(c, 500, 'INTERNAL', 'Something went wrong. Please try again.');
};

export const notFoundHandler: NotFoundHandler = (c) =>
  errorJson(c, 404, 'NOT_FOUND', `Route ${c.req.method} ${c.req.path} not found`);
