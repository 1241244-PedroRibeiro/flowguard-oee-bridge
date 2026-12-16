import { createHash } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { Pool } from 'pg';

export async function migrate(pool: Pool): Promise<void> {
  const dir = join(__dirname, '../../migrations');
  const files = (await readdir(dir)).filter(f => /^\d+.*\.sql$/.test(f)).sort();
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock(724063810)');
    await client.query('CREATE TABLE IF NOT EXISTS bridge_migrations (name text PRIMARY KEY, checksum text NOT NULL)');
    for (const file of files) {
      const sql = await readFile(join(dir, file), 'utf8');
      const checksum = createHash('sha256').update(sql).digest('hex');
      const existing = await client.query('SELECT checksum FROM bridge_migrations WHERE name = $1', [file]);
      if (existing.rows.length) {
        if (existing.rows[0].checksum !== checksum) throw new Error('Migration checksum mismatch: ' + file);
        continue;
      }
      await client.query(sql);
      await client.query('INSERT INTO bridge_migrations(name, checksum) VALUES ($1, $2)', [file, checksum]);
    }
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally { client.release(); }
}

if (require.main === module) {
  const url = process.env.DATABASE_URL;
  if (!url) { console.error('DATABASE_URL is required'); process.exitCode = 1; }
  else {
    const pool = new Pool({ connectionString: url, connectionTimeoutMillis: 5000 });
    migrate(pool).catch(() => { console.error('Migration failed'); process.exitCode = 1; }).finally(() => pool.end());
  }
}
