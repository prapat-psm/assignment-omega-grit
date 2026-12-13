import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiClientError, clientApi, serverApi } from '@/lib/api';

const fetchMock = vi.fn<typeof fetch>();

function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock);
  vi.stubEnv('API_URL', 'http://api:4000/');
});

afterEach(() => {
  fetchMock.mockReset();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('serverApi', () => {
  it('calls API_URL directly and never caches', async () => {
    fetchMock.mockResolvedValue(json(200, [{ slug: 'a' }]));
    await expect(serverApi.get('/events')).resolves.toEqual([{ slug: 'a' }]);
    expect(fetchMock).toHaveBeenCalledWith('http://api:4000/events', { cache: 'no-store' });
  });
});

describe('clientApi', () => {
  it('get goes through the same-origin /api prefix', async () => {
    fetchMock.mockResolvedValue(json(200, { ok: true }));
    await clientApi.get('/health');
    expect(fetchMock).toHaveBeenCalledWith('/api/health', {});
  });

  it('post sends a JSON body', async () => {
    fetchMock.mockResolvedValue(json(201, { holdId: 'h1' }));
    await expect(clientApi.post('/holds', { seatIds: ['s1'] })).resolves.toEqual({ holdId: 'h1' });
    expect(fetchMock).toHaveBeenCalledWith('/api/holds', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{"seatIds":["s1"]}',
    });
  });

  it('del resolves to undefined on 204', async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }));
    await expect(clientApi.del('/holds/h1')).resolves.toBeUndefined();
    expect(fetchMock).toHaveBeenCalledWith('/api/holds/h1', { method: 'DELETE' });
  });
});

describe('ApiClientError', () => {
  it('carries status, code, message and details from the API error body', async () => {
    fetchMock.mockResolvedValue(
      json(409, {
        error: { code: 'SEATS_UNAVAILABLE', message: 'taken', details: { seatIds: ['s1'] } },
      }),
    );
    const err = await clientApi.post('/holds', {}).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ApiClientError);
    expect(err).toMatchObject({
      status: 409,
      code: 'SEATS_UNAVAILABLE',
      message: 'taken',
      details: { seatIds: ['s1'] },
    });
  });

  it('falls back to INTERNAL when the body is not an API error', async () => {
    fetchMock.mockResolvedValue(new Response('<html>Bad Gateway</html>', { status: 502 }));
    await expect(serverApi.get('/events')).rejects.toMatchObject({
      status: 502,
      code: 'INTERNAL',
      message: 'HTTP 502',
    });
  });

  it('uses status 0 when the request never reaches the API', async () => {
    fetchMock.mockRejectedValue(new TypeError('fetch failed'));
    await expect(clientApi.get('/events')).rejects.toMatchObject({ status: 0, code: 'INTERNAL' });
  });
});
