import { setTimeout as sleep } from 'node:timers/promises';
import { Pool } from 'pg';
import { loadConfig } from './config';
import { PgInboxStore } from './adapters/postgres';
import { OeeHttpReader } from './adapters/oee';
import { createApp } from './adapters/http';
import { IngestionService } from './application/ingestion';
import { CorrelationWorker } from './application/worker';
import { createPortalRouter } from './adapters/portal';
import { portalConfig, PortalHttpSources } from './adapters/portal-sources';

import { profiles } from './domain/life';
async function main() {
  const config = await loadConfig();
  const pool = new Pool({ connectionString: config.databaseUrl, max: 10,
    connectionTimeoutMillis: 5000, query_timeout: 10000 });
  pool.on('error', () => console.error(JSON.stringify({ level: 'error', message: 'Idle database connection failed' })));
  const store = new PgInboxStore(pool);
  if (!await store.healthy()) { await pool.end(); throw new Error('Database migrations are required'); }
  const worker = new CorrelationWorker(store,
    new OeeHttpReader(config.oeeBaseUrl, config.oeeEmail, config.oeePassword), config.mappings);
  const portal = portalConfig();
  const app = createApp({ ingestion: new IngestionService(store), store,
    webhookSecret: config.webhookSecret, operationsKey: config.operationsKey,
    portal: portal ? createPortalRouter({ origin: portal.origin, life: profiles(process.env.RUL_PROFILES_JSON), local: process.env.FACTORY_LOCAL === 'true',
      sources: new PortalHttpSources(config.oeeBaseUrl, portal), store, mappings: config.mappings }) : undefined });
  const server = app.listen(config.port, () => console.log(JSON.stringify({ level: 'info', message: 'Bridge listening', port: config.port })));
  server.requestTimeout = 15000;
  server.headersTimeout = 10000;
  let stopping = false;
  const loop = (async () => {
    while (!stopping) {
      try {
        const claim = await store.claim();
        if (claim) { await worker.process(claim); continue; }
      } catch {
        console.error(JSON.stringify({ level: 'error', message: 'Worker iteration failed; lease will expire' }));
      }
      await sleep(1000);
    }
  })();
  const stop = async () => {
    if (stopping) return;
    stopping = true;
    const closed = new Promise<void>(resolve => server.close(() => resolve()));
    await Promise.all([closed, loop]);
    await pool.end();
  };
  process.once('SIGTERM', () => { void stop().catch(() => { process.exitCode = 1; }); });
  process.once('SIGINT', () => { void stop().catch(() => { process.exitCode = 1; }); });
}
main().catch(error => {
  console.error(JSON.stringify({ level: 'error', message: error instanceof Error ? error.message : 'Startup failed' }));
  process.exitCode = 1;
});
