import express, { ErrorRequestHandler } from 'express';
import { IngestionService } from '../application/ingestion';
import { InboxStore } from '../application/ports';
import { isUuid, parseAlert } from '../domain/events';
import { secureEqual, verifySignature } from '../domain/security';
import { formatMetrics } from '../domain/metrics';
import { Router } from 'express';

interface Dependencies {
  ingestion: IngestionService;
  store: Pick<InboxStore, 'healthy' | 'list' | 'get' | 'requeue' | 'metrics'>;
  webhookSecret: string;
  operationsKey: string;
  portal?: Router;
}

export function createApp(deps: Dependencies) {
  const app = express();
  app.disable('x-powered-by');
  if (deps.portal) {
    app.get('/', (_req, res) => { res.redirect('/portal/'); });
    app.use('/portal', deps.portal);
  }
  app.get('/health', (_req, res) => { res.json({ status: 'ok' }); });
  app.get('/ready', async (_req, res) => {
    const ready = await deps.store.healthy();
    res.status(ready ? 200 : 503).json({ status: ready ? 'ready' : 'unavailable' });
  });
  app.post('/api/v1/events/flowguard', express.raw({ type: 'application/json', limit: '32kb', inflate: false }), async (req, res) => {
    const raw: unknown = req.body;
    if (!Buffer.isBuffer(raw) || !verifySignature(raw, req.get('X-FlowGuard-Signature'), deps.webhookSecret)) {
      res.status(401).json({ error: 'Invalid signature' }); return;
    }
    const id = req.get('X-FlowGuard-Event-Id');
    if (!isUuid(id)) { res.status(400).json({ error: 'Invalid event ID' }); return; }
    let alert;
    try { alert = parseAlert(JSON.parse(raw.toString('utf8'))); }
    catch { res.status(400).json({ error: 'Invalid alert' }); return; }
    const result = await deps.ingestion.accept(id.toLowerCase(), raw, alert);
    if (result === 'conflict') { res.status(409).json({ error: 'Event ID conflict' }); return; }
    res.status(result === 'inserted' ? 202 : 200).json({ id: id.toLowerCase(), duplicate: result === 'duplicate' });
  });
  app.use(['/api/v1/events', '/metrics'], (req, res, next) => {
    const key = req.get('X-Operations-Key');
    if (!key || !secureEqual(key, deps.operationsKey)) { res.status(401).json({ error: 'Unauthorized' }); return; }
    next();
  });
  app.get('/metrics', async (_req, res) => {
    res.set('Content-Type', 'text/plain; version=0.0.4; charset=utf-8').send(formatMetrics(await deps.store.metrics()));
  });
  app.get('/api/v1/events', async (req, res) => {
    const limit = req.query.limit === undefined ? 50 : Number(req.query.limit);
    const offset = req.query.offset === undefined ? 0 : Number(req.query.offset);
    if (!Number.isInteger(limit) || limit < 1 || limit > 100 || !Number.isInteger(offset) || offset < 0 || offset > 1000000) {
      res.status(400).json({ error: 'Invalid pagination' }); return;
    }
    res.json(await deps.store.list(limit, offset));
  });
  app.get('/api/v1/events/:id', async (req, res) => {
    if (!isUuid(req.params.id)) { res.status(400).json({ error: 'Invalid event ID' }); return; }
    const event = await deps.store.get(req.params.id);
    if (!event) { res.status(404).json({ error: 'Event not found' }); return; }
    res.json(event);
  });
  app.post('/api/v1/events/:id/retry', async (req, res) => {
    if (!isUuid(req.params.id)) { res.status(400).json({ error: 'Invalid event ID' }); return; }
    const result = await deps.store.requeue(req.params.id);
    if (result === 'missing') { res.status(404).json({ error: 'Event not found' }); return; }
    if (result === 'busy') { res.status(409).json({ error: 'Event is leased' }); return; }
    res.status(202).json({ id: req.params.id, status: 'PENDING' });
  });
  app.use((_req, res) => { res.status(404).json({ error: 'Not found' }); });
  const errors: ErrorRequestHandler = (error, _req, res, _next) => {
    if (error?.type === 'encoding.unsupported') { res.status(415).json({ error: 'Unsupported encoding' }); return; }
    if (error?.type === 'entity.too.large') { res.status(413).json({ error: 'Payload too large' }); return; }
    console.error(JSON.stringify({ level: 'error', message: 'HTTP request failed' }));
    res.status(503).json({ error: 'Service unavailable' });
  };
  app.use(errors);
  return app;
}
