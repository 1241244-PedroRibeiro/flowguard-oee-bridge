import test from 'node:test';
import request from 'supertest';
import { createApp } from '../../src/adapters/http';
import { IngestionService } from '../../src/application/ingestion';

test('metrics require the operations key', async () => {
  const store = {
    accept: async () => 'inserted' as const, healthy: async () => true, list: async () => [], get: async () => null,
    requeue: async () => 'missing' as const,
    metrics: async () => ({ counts: { PENDING: 1, PROCESSING: 0, RETRY: 0, CORRELATED: 0, BLOCKED: 0 }, oldestPendingSeconds: 5 })
  };
  const app = createApp({ ingestion: new IngestionService(store), store, webhookSecret: 'secret', operationsKey: 'key' });
  await request(app).get('/metrics').expect(401);
  await request(app).get('/metrics').set('X-Operations-Key', 'key').expect('Content-Type', /text\/plain/).expect(200)
    .expect(/bridge_events/);
});
