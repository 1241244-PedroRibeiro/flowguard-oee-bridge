import test from 'node:test';
import assert from 'node:assert/strict';
import { OeeHttpReader } from '../../src/adapters/oee';
import { UpstreamError } from '../../src/application/ports';

test('OEE adapter authenticates and reads a machine window', async () => {
  const calls: string[] = [];
  const shift = { id: '11111111-1111-4111-8111-111111111111', machineCode: 'M-01',
    window: { start: '2026-12-16T08:00:00Z', end: '2026-12-16T16:00:00Z' },
    availability: 1, performance: 1, quality: 1, oee: 1 };
  const fetcher: typeof fetch = async (url, init) => {
    calls.push(String(url));
    if (String(url).endsWith('/auth/login')) return Response.json({ accessToken: 'token', expiresIn: 1800 });
    assert.equal((init?.headers as Record<string, string>).Authorization, 'Bearer token');
    return Response.json([shift]);
  };
  const reader = new OeeHttpReader('https://oee.example', 'user', 'password', fetcher);
  assert.deepEqual(await reader.shifts('M-01', '2026-12-16T00:00:00Z', '2026-12-17T00:00:00Z'), [shift]);
  assert.match(calls[1], /machines\/M-01\/shifts/);
});
test('OEE adapter classifies server errors as transient', async () => {
  const reader = new OeeHttpReader('https://oee.example', 'user', 'password', async () => new Response('', { status: 503 }));
  await assert.rejects(reader.shifts('M-01', 'a', 'b'), (error: unknown) => error instanceof UpstreamError && error.retryable);
});
