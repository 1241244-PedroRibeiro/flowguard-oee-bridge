import test from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createHmac } from 'node:crypto';
import { createApp } from '../../src/adapters/http';
import { IngestionService } from '../../src/application/ingestion';

const id = '11111111-1111-4111-8111-111111111111';
const alert = { alertId: id, sensorId: id, lineId: id, readingId: id, severity: 'WARNING', message: 'High vibration', triggeredAt: '2026-12-16T10:00:00Z' };
const secret = 'a'.repeat(32);
function setup() {
  let outcome: 'inserted' | 'duplicate' | 'conflict' = 'inserted';
  const store = {
    accept: async () => outcome, healthy: async () => true, list: async () => [], get: async () => null,
    metrics: async () => ({ counts: { PENDING: 0, PROCESSING: 0, RETRY: 0, CORRELATED: 0, BLOCKED: 0 }, oldestPendingSeconds: 0 }),
    requeue: async () => 'missing' as const
  };
  return { app: createApp({ ingestion: new IngestionService(store), store, webhookSecret: secret, operationsKey: 'b'.repeat(32) }),
    setOutcome: (value: typeof outcome) => { outcome = value; } };
}
function signed(app: ReturnType<typeof createApp>, body: string) {
  return request(app).post('/api/v1/events/flowguard').set('Content-Type', 'application/json')
    .set('X-FlowGuard-Event-Id', id).set('X-FlowGuard-Signature', 'sha256=' + createHmac('sha256', secret).update(body).digest('hex')).send(body);
}
test('accepts signed events and handles duplicate and conflict responses', async () => {
  const { app, setOutcome } = setup();
  const body = JSON.stringify(alert);
  await signed(app, body).expect(202);
  setOutcome('duplicate'); await signed(app, body).expect(200);
  setOutcome('conflict'); await signed(app, body).expect(409);
});
test('rejects invalid signatures and payloads', async () => {
  const { app } = setup();
  await request(app).post('/api/v1/events/flowguard').send(alert).expect(401);
  await signed(app, JSON.stringify({ ...alert, severity: 'INFO' })).expect(400);
  await signed(app, '{').expect(400);
});
test('protects operations and validates queries', async () => {
  const { app } = setup();
  await request(app).get('/health').expect(200);
  await request(app).get('/ready').expect(200);
  await request(app).get('/api/v1/events').expect(401);
  await request(app).get('/api/v1/events?limit=0').set('X-Operations-Key', 'b'.repeat(32)).expect(400);
  await request(app).get('/api/v1/events').set('X-Operations-Key', 'b'.repeat(32)).expect(200);
  await request(app).post('/api/v1/events/' + id + '/retry').set('X-Operations-Key', 'b'.repeat(32)).expect(404);
});
