import { Hono } from 'hono';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { ApiError, errorHandler, notFoundHandler, parseInput } from '../src/lib/errors';

function appThatThrows(err: unknown) {
  const app = new Hono();
  app.get('/boom', () => {
    throw err;
  });
  app.onError(errorHandler);
  app.notFound(notFoundHandler);
  return app;
}

afterEach(() => vi.restoreAllMocks());

describe('errorHandler', () => {
  it('maps ApiError to its status and body', async () => {
    const res = await appThatThrows(
      new ApiError(409, 'SEATS_UNAVAILABLE', 'Seats taken', { seatIds: ['a'] }),
    ).request('/boom');
    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({
      error: { code: 'SEATS_UNAVAILABLE', message: 'Seats taken', details: { seatIds: ['a'] } },
    });
  });

  it('leaves details out when there are none', async () => {
    const res = await appThatThrows(new ApiError(404, 'NOT_FOUND', 'Nope')).request('/boom');
    expect(await res.json()).toEqual({ error: { code: 'NOT_FOUND', message: 'Nope' } });
  });

  it('maps a ZodError that skipped parseInput to 500, since it is a server bug', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const zodErr = z.object({ n: z.number() }).safeParse({ n: 'x' }).error;
    const res = await appThatThrows(zodErr).request('/boom');
    expect(res.status).toBe(500);
    expect(await res.json()).toMatchObject({ error: { code: 'INTERNAL' } });
    expect(log).toHaveBeenCalledWith(expect.any(String), zodErr);
  });

  it('maps unknown errors to 500 INTERNAL without leaking internals', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const secret = new Error('password authentication failed: SELECT * FROM bookings');
    const res = await appThatThrows(secret).request('/boom');
    expect(res.status).toBe(500);
    const text = await res.text();
    expect(JSON.parse(text)).toEqual({
      error: { code: 'INTERNAL', message: 'Something went wrong. Please try again.' },
    });
    expect(text).not.toMatch(/SELECT|password|stack|at /);
    expect(log).toHaveBeenCalledWith(expect.any(String), secret);
  });
});

describe('parseInput', () => {
  it('returns the parsed value when the input is valid', () => {
    expect(parseInput(z.number(), 3)).toBe(3);
  });

  it('throws ApiError 400 VALIDATION with the issues when the input is invalid', () => {
    let caught: unknown;
    try {
      parseInput(z.object({ n: z.number() }), { n: 'x' });
    } catch (err) {
      caught = err;
    }
    expect(caught).toBeInstanceOf(ApiError);
    const apiErr = caught as ApiError;
    expect(apiErr.status).toBe(400);
    expect(apiErr.code).toBe('VALIDATION');
    expect((apiErr.details as { path: unknown[] }[])[0]?.path).toEqual(['n']);
  });
});

describe('notFoundHandler', () => {
  it('returns 404 NOT_FOUND in the same shape', async () => {
    const res = await appThatThrows(null).request('/nope');
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({
      error: { code: 'NOT_FOUND', message: 'Route GET /nope not found' },
    });
  });
});
