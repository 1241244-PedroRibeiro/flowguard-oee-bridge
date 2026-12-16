import { randomUUID } from 'node:crypto';
import { Pool } from 'pg';
import { Acceptance, Claim, Correlation, EventView, InboxStore } from '../application/ports';
import { Alert } from '../domain/events';
import { MetricsSnapshot, Status, statuses } from '../domain/metrics';

function view(row: Record<string, any>): EventView {
  return { id: row.id, alert: row.alert, status: row.status, attempts: row.attempts,
    correlation: row.correlation, error: row.error, receivedAt: row.received_at.toISOString(), updatedAt: row.updated_at.toISOString() };
}

export class PgInboxStore implements InboxStore {
  constructor(private readonly pool: Pool) {}

  async healthy(): Promise<boolean> {
    try { await this.pool.query('SELECT 1 FROM bridge_migrations LIMIT 1'); return true; } catch { return false; }
  }

  async metrics(): Promise<MetricsSnapshot> {
    const result = await this.pool.query(`SELECT status, count(*) AS count,
      floor(extract(epoch FROM (now() - min(received_at)))) AS age
      FROM bridge_events GROUP BY status`);
    const counts = Object.fromEntries(statuses.map(status => [status, 0])) as Record<Status, number>;
    let oldestPendingSeconds = 0;
    for (const row of result.rows) {
      counts[row.status as Status] = Number(row.count);
      if (['PENDING', 'RETRY', 'PROCESSING'].includes(row.status)) oldestPendingSeconds = Math.max(oldestPendingSeconds, Number(row.age));
    }
    return { counts, oldestPendingSeconds };
  }
  async accept(id: string, hash: string, alert: Alert): Promise<Acceptance> {
    const inserted = await this.pool.query(
      'INSERT INTO bridge_events(id, payload_hash, alert) VALUES ($1, $2, $3::jsonb) ON CONFLICT DO NOTHING RETURNING id',
      [id, hash, JSON.stringify(alert)]);
    if (inserted.rowCount) return 'inserted';
    const result = await this.pool.query('SELECT payload_hash FROM bridge_events WHERE id = $1', [id]);
    return result.rows[0]?.payload_hash === hash ? 'duplicate' : 'conflict';
  }

  async get(id: string): Promise<EventView | null> {
    const result = await this.pool.query('SELECT * FROM bridge_events WHERE id = $1', [id]);
    return result.rows.length ? view(result.rows[0]) : null;
  }

  async list(limit: number, offset: number): Promise<EventView[]> {
    const result = await this.pool.query('SELECT * FROM bridge_events ORDER BY received_at DESC, id DESC LIMIT $1 OFFSET $2', [limit, offset]);
    return result.rows.map(view);
  }

  async requeue(id: string): Promise<'queued' | 'missing' | 'busy'> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const result = await client.query(
        'SELECT status, lease_until > now() AS leased FROM bridge_events WHERE id = $1 FOR UPDATE', [id]);
      if (!result.rows.length) { await client.query('COMMIT'); return 'missing'; }
      if (result.rows[0].status === 'PROCESSING' && result.rows[0].leased) { await client.query('COMMIT'); return 'busy'; }
      await client.query(`UPDATE bridge_events SET status = 'PENDING', attempts = 0, correlation = NULL, error = NULL,
        lease_token = NULL, lease_until = NULL, next_attempt_at = now(), updated_at = now() WHERE id = $1`, [id]);
      await client.query('COMMIT');
      return 'queued';
    } catch (error) { await client.query('ROLLBACK'); throw error; }
    finally { client.release(); }
  }

  async claim(): Promise<Claim | null> {
    const token = randomUUID();
    const result = await this.pool.query(`UPDATE bridge_events SET status = 'PROCESSING', attempts = attempts + 1,
      lease_token = $1, lease_until = now() + interval '60 seconds', updated_at = now()
      WHERE id = (SELECT id FROM bridge_events WHERE
        (status IN ('PENDING','RETRY') AND next_attempt_at <= now()) OR
        (status = 'PROCESSING' AND lease_until <= now())
        ORDER BY next_attempt_at, received_at FOR UPDATE SKIP LOCKED LIMIT 1)
      RETURNING id, alert, attempts`, [token]);
    return result.rows.length ? { ...result.rows[0], token } : null;
  }

  async complete(id: string, token: string, result: Correlation): Promise<boolean> {
    const update = await this.pool.query(`UPDATE bridge_events SET status = 'CORRELATED', correlation = $3::jsonb,
      error = NULL, lease_token = NULL, lease_until = NULL, updated_at = now()
      WHERE id = $1 AND lease_token = $2 AND lease_until > now() AND status = 'PROCESSING'`, [id, token, JSON.stringify(result)]);
    return !!update.rowCount;
  }

  async fail(id: string, token: string, status: 'RETRY' | 'BLOCKED', reason: string, delaySeconds: number): Promise<boolean> {
    const update = await this.pool.query(`UPDATE bridge_events SET status = $3, error = $4, correlation = NULL,
      next_attempt_at = now() + ($5 * interval '1 second'), lease_token = NULL, lease_until = NULL, updated_at = now()
      WHERE id = $1 AND lease_token = $2 AND lease_until > now() AND status = 'PROCESSING'`,
      [id, token, status, reason.slice(0, 512), delaySeconds]);
    return !!update.rowCount;
  }
}
