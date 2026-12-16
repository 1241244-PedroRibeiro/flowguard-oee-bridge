import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { randomUUID, createHmac } from 'node:crypto';
import { Pool } from 'pg';
import request from 'supertest';
import { migrate } from '../../src/adapters/migrate';
import { PgInboxStore } from '../../src/adapters/postgres';
import { OeeHttpReader } from '../../src/adapters/oee';
import { createApp } from '../../src/adapters/http';
import { IngestionService } from '../../src/application/ingestion';
import { CorrelationWorker } from '../../src/application/worker';

const url = process.env.BRIDGE_TEST_DATABASE_URL;
test('signed webhook to PostgreSQL to authenticated OEE correlation', { skip: !url }, async () => {
  const schema = 'test_' + randomUUID().replace(/-/g, '');
  const admin = new Pool({ connectionString: url });
  const pool = new Pool({ connectionString: url, options: '-c search_path=' + schema });
  const lineId = randomUUID();
  const id = randomUUID();
  const alert = { alertId: randomUUID(), sensorId: randomUUID(), lineId, readingId: randomUUID(),
    severity: 'CRITICAL' as const, message: 'Temperature threshold', triggeredAt: '2026-12-16T10:00:00Z' };
  const shift = { id: randomUUID(), machineCode: 'M-01', window: { start: '2026-12-16T08:00:00Z', end: '2026-12-16T16:00:00Z' },
    availability: 0.9, performance: 0.8, quality: 1, oee: 0.72 };
  const upstream = createServer((req, res) => {
    res.setHeader('Content-Type', 'application/json');
    if (req.url === '/api/v1/auth/login') { res.end(JSON.stringify({ accessToken: 'test-token', expiresIn: 1800 })); return; }
    if (req.url?.startsWith('/api/v1/machines/M-01/shifts?') && req.headers.authorization === 'Bearer test-token') {
      res.end(JSON.stringify([shift])); return;
    }
    res.statusCode = 401; res.end('{}');
  });
  await new Promise<void>(resolve => upstream.listen(0, '127.0.0.1', resolve));
  try {
    await admin.query('CREATE SCHEMA ' + schema);
    await migrate(pool);
    await migrate(pool);
    const store = new PgInboxStore(pool);
    const app = createApp({ ingestion: new IngestionService(store), store, webhookSecret: 'test-secret', operationsKey: 'ops' });
    const body = JSON.stringify(alert);
    const signature = 'sha256=' + createHmac('sha256', 'test-secret').update(body).digest('hex');
    await request(app).post('/api/v1/events/flowguard').set('Content-Type', 'application/json')
      .set('X-FlowGuard-Event-Id', id).set('X-FlowGuard-Signature', signature).send(body).expect(202);
    const address = upstream.address();
    assert.ok(address && typeof address !== 'string');
    const worker = new CorrelationWorker(store, new OeeHttpReader('http://127.0.0.1:' + address.port, 'user', 'password'),
      new Map([[lineId, 'M-01']]));
    const claim = await store.claim();
    assert.ok(claim);
    await worker.process(claim);
    const event = await request(app).get('/api/v1/events/' + id).set('X-Operations-Key', 'ops').expect(200);
    assert.equal(event.body.status, 'CORRELATED');
    assert.deepEqual(event.body.correlation, { machineCode: 'M-01', shift });
  } finally {
    await new Promise<void>((resolve, reject) => upstream.close(error => error ? reject(error) : resolve()));
    await pool.end();
    await admin.query('DROP SCHEMA IF EXISTS ' + schema + ' CASCADE');
    await admin.end();
  }
});
