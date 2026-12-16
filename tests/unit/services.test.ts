import test from 'node:test';
import assert from 'node:assert/strict';
import { IngestionService } from '../../src/application/ingestion';
import { CorrelationWorker } from '../../src/application/worker';
import { UpstreamError } from '../../src/application/ports';

const id = '11111111-1111-4111-8111-111111111111';
const alert = { alertId: id, sensorId: id, lineId: id, readingId: id, severity: 'WARNING' as const, message: 'High vibration', triggeredAt: '2026-12-16T10:00:00Z' };
const claim = { id, token: id, alert, attempts: 1 };
test('ingestion hashes bytes and delegates durable deduplication', async () => {
  let digest = '';
  const service = new IngestionService({ accept: async (_id, hash) => { digest = hash; return 'duplicate'; } });
  assert.equal(await service.accept(id, Buffer.from(JSON.stringify(alert)), alert), 'duplicate');
  assert.match(digest, /^[a-f0-9]{64}$/);
});
test('worker blocks unknown mappings and retries absent shifts', async () => {
  const failures: string[] = [];
  const store = { fail: async (_id: string, _token: string, status: string) => { failures.push(status); return true; }, complete: async () => true };
  const oee = { shifts: async () => [] };
  await new CorrelationWorker(store, oee, new Map()).process(claim);
  await new CorrelationWorker(store, oee, new Map([[id, 'M-01']])).process(claim);
  assert.deepEqual(failures, ['BLOCKED', 'RETRY']);
});
test('worker retries transient upstream failures and blocks permanent ones', async () => {
  const failures: string[] = [];
  const store = { fail: async (_id: string, _token: string, status: string) => { failures.push(status); return true; }, complete: async () => true };
  for (const retryable of [true, false]) {
    const oee = { shifts: async () => { throw new UpstreamError('upstream unavailable', retryable); } };
    await new CorrelationWorker(store, oee, new Map([[id, 'M-01']])).process(claim);
  }
  assert.deepEqual(failures, ['RETRY', 'BLOCKED']);
});
test('worker stores the matching shift with the lease token', async () => {
  const shift = { id, machineCode: 'M-01', window: { start: '2026-12-16T08:00:00Z', end: '2026-12-16T16:00:00Z' }, availability: 1, performance: 1, quality: 1, oee: 1 };
  let saved: unknown;
  const store = { fail: async () => false, complete: async (eventId: string, token: string, result: unknown) => { saved = { eventId, token, result }; return true; } };
  await new CorrelationWorker(store, { shifts: async () => [shift] }, new Map([[id, 'M-01']])).process(claim);
  assert.deepEqual(saved, { eventId: id, token: id, result: { machineCode: 'M-01', shift } });
});
