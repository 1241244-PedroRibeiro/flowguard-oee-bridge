import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { Pool } from 'pg';
import { PgInboxStore } from '../../src/adapters/postgres';
import { migrate } from '../../src/adapters/migrate';

const url = process.env.BRIDGE_TEST_DATABASE_URL;
test('PostgreSQL deduplication, exclusive claims and stale lease protection', { skip: !url }, async () => {
  const schema = 'test_' + randomUUID().replace(/-/g, '');
  const admin = new Pool({ connectionString: url });
  const pool = new Pool({ connectionString: url, options: '-c search_path=' + schema });
  try {
    await admin.query('CREATE SCHEMA ' + schema);
    await migrate(pool);
    const store = new PgInboxStore(pool);
    const id = randomUUID();
    const alert = { alertId: randomUUID(), sensorId: randomUUID(), lineId: randomUUID(), readingId: randomUUID(),
      severity: 'WARNING' as const, message: 'Test', triggeredAt: '2026-12-16T10:00:00Z' };
    assert.equal(await store.accept(id, 'a'.repeat(64), alert), 'inserted');
    assert.equal(await store.accept(id, 'a'.repeat(64), alert), 'duplicate');
    assert.equal(await store.accept(id, 'b'.repeat(64), alert), 'conflict');
    assert.equal((await store.metrics()).counts.PENDING, 1);
    const claims = await Promise.all([store.claim(), store.claim()]);
    assert.equal(claims.filter(Boolean).length, 1);
    const first = claims.find(Boolean)!;
    assert.equal(await store.requeue(id), 'busy');
    await pool.query("UPDATE bridge_events SET lease_until = now() - interval '1 second' WHERE id = $1", [id]);
    const second = (await store.claim())!;
    assert.notEqual(first.token, second.token);
    assert.equal(await store.fail(id, first.token, 'BLOCKED', 'stale', 0), false);
    assert.equal(await store.fail(id, second.token, 'BLOCKED', 'manual review', 0), true);
    assert.equal((await store.get(id))?.status, 'BLOCKED');
    assert.equal(await store.requeue(id), 'queued');
    assert.equal((await store.get(id))?.attempts, 0);
  } finally {
    await pool.end();
    await admin.query('DROP SCHEMA IF EXISTS ' + schema + ' CASCADE');
    await admin.end();
  }
});
