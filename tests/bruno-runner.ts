import { randomUUID } from 'node:crypto';
import { spawn } from 'node:child_process';
import { join } from 'node:path';
import { Pool } from 'pg';
import { migrate } from '../src/adapters/migrate';
import { PgInboxStore } from '../src/adapters/postgres';
import { createApp } from '../src/adapters/http';
import { IngestionService } from '../src/application/ingestion';

async function main() {
  const url = process.env.BRIDGE_TEST_DATABASE_URL;
  if (!url) throw new Error('BRIDGE_TEST_DATABASE_URL must point to a disposable PostgreSQL server');
  const schema = 'test_' + randomUUID().replace(/-/g, '');
  const admin = new Pool({ connectionString: url });
  const pool = new Pool({ connectionString: url, options: '-c search_path=' + schema });
  let server: ReturnType<ReturnType<typeof createApp>['listen']> | undefined;
  try {
    await admin.query('CREATE SCHEMA ' + schema);
    await migrate(pool);
    const store = new PgInboxStore(pool);
    const app = createApp({ ingestion: new IngestionService(store), store,
      webhookSecret: 'local-test-webhook-secret-32-characters', operationsKey: 'local-test-operations-key-32-characters' });
    server = app.listen(0, '127.0.0.1');
    await new Promise<void>((resolve, reject) => { server!.once('listening', resolve); server!.once('error', reject); });
    const address = server.address();
    if (!address || typeof address === 'string') throw new Error('No listening port');
    const args = ['dlx', '@usebruno/cli@4.4.0', 'run', '--env', 'Local', '--env-var', 'baseUrl=http://127.0.0.1:' + address.port];
    const windows = process.platform === 'win32';
    const child = spawn(windows ? (process.env.ComSpec ?? 'cmd.exe') : 'pnpm',
      windows ? ['/d', '/c', 'pnpm', ...args] : args,
      { cwd: join(process.cwd(), 'bruno/Bridge'), stdio: 'inherit' });
    const code = await new Promise<number | null>((resolve, reject) => { child.once('error', reject); child.once('exit', resolve); });
    if (code !== 0) throw new Error('Bruno exited with code ' + code);
  } finally {
    if (server) await new Promise<void>(resolve => server!.close(() => resolve()));
    await pool.end();
    try { await admin.query('DROP SCHEMA IF EXISTS ' + schema + ' CASCADE'); } finally { await admin.end(); }
  }
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
