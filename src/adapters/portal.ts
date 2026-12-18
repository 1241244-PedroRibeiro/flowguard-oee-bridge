import { randomBytes } from 'node:crypto';
import { join } from 'node:path';
import express, { Request } from 'express';

export interface PortalMachine { code: string; name: string }
export interface PortalLine { id: string; name: string; lineCode?: string; operationalStatus?: string; activeSensorCount?: number; openWarningAlertCount?: number; openCriticalAlertCount?: number }
export interface PortalAlert { id: string; lineId: string; severity?: string; message?: string; triggeredAt?: string; status?: string }
export interface PortalSources {
  sensors?(line:string,selected?:string):Promise<{sensors:{id:string;isActive:boolean}[];selected?:string;readings:{unit:string;recordedAt:string;rawValue:number}[]}>;
  act?(id:string,action:string,email:string,password:string,note:string):Promise<number>;
  authenticate(email: string, password: string): Promise<string>;
  machines(token: string): Promise<PortalMachine[]>;
  shifts(token: string, code: string): Promise<unknown[]>;
  flowguard(): Promise<{ lines: PortalLine[]; alerts: PortalAlert[] }>;
}
export interface PortalEvent {
  id: string; alert: { lineId: string; alertId?: string; severity?: string; message?: string; triggeredAt?: string };
  status: string; correlation: { machineCode: string; shift?: unknown } | null; error?: string | null;
}
import {estimateLife, Profile} from '../domain/life';
interface PortalOptions {
  life?: Map<string,Profile>;
  origin: string; sources: PortalSources; mappings: ReadonlyMap<string, string>;
  demo?: boolean; local?: boolean;
  store: { list(limit: number, offset: number): Promise<PortalEvent[]> };
}

export function createPortalRouter(options: PortalOptions) {
  const router = express.Router();
  const origin = new URL(options.origin).origin;
  const secure = origin.startsWith('https:');
  const sessions = new Map<string, { token: string; expires: number }>();
  let loginWindow = Date.now(), loginCount = 0;
  const cookie = (req: Request) => /(?:^|;\s*)portal_session=([a-f0-9]{64})(?:;|$)/.exec(req.headers.cookie ?? '')?.[1];
  const session = (req: Request) => {
    const id = cookie(req); const value = id ? sessions.get(id) : undefined;
    if (!value || value.expires <= Date.now()) { if (id) sessions.delete(id); return undefined; }
    return value;
  };
  router.use((_req, res, next) => {
    res.set({ 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer',
      'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'" });
    next();
  });
  router.use('/api', (req, res, next) => {
    if (!['GET', 'HEAD'].includes(req.method) && req.get('Origin') !== origin) { res.sendStatus(403); return; }
    next();
  });
  router.get('/api/info', (_req, res) => { res.json({ demo: options.demo === true, local: options.local === true }); });
  router.post('/api/session', express.json({ limit: '4kb' }), async (req, res) => {
    const now = Date.now();
    if (now - loginWindow > 60000) { loginWindow = now; loginCount = 0; }
    if (++loginCount > 60) { res.sendStatus(429); return; }
    const { email, password } = req.body ?? {};
    if (typeof email !== 'string' || typeof password !== 'string' || email.length > 254 || password.length > 1024) { res.sendStatus(400); return; }
    try {
      const token = await options.sources.authenticate(email, password);
      await options.sources.machines(token); // OEE verifies the token and enforces machine scope.
      for (const [id, value] of sessions) if (value.expires <= now) sessions.delete(id);
      if (sessions.size >= 500) { res.sendStatus(503); return; }
      const previous = cookie(req); if (previous) sessions.delete(previous);
      const id = randomBytes(32).toString('hex');
      sessions.set(id, { token, expires: now + 15 * 60 * 1000 });
      res.cookie('portal_session', id, { httpOnly: true, secure, sameSite: 'strict', path: '/portal', maxAge: 15 * 60 * 1000 });
      res.sendStatus(204);
    } catch { res.status(401).json({ error: 'Credenciais inválidas ou OEE indisponível' }); }
  });
  router.delete('/api/session', (req, res) => {
    const id = cookie(req); if (id) sessions.delete(id);
    res.clearCookie('portal_session', { path: '/portal', secure, httpOnly: true, sameSite: 'strict' });
    res.sendStatus(204);
  });
  router.get('/api/overview', async (req, res) => {
    const current = session(req); if (!current) { res.sendStatus(401); return; }
    try {
      const machines = await options.sources.machines(current.token);
      const codes = new Set(machines.map(m => m.code.toUpperCase()));
      const linesAllowed = new Set([...options.mappings].filter(([, code]) => codes.has(code.toUpperCase())).map(([id]) => id.toLowerCase()));
      const events = (await options.store.list(100, 0)).filter(e => linesAllowed.has(e.alert.lineId.toLowerCase())
        && (!e.correlation || codes.has(e.correlation.machineCode.toUpperCase())));
      let flow: { lines: PortalLine[]; alerts: PortalAlert[] } | null = null;
      try { flow = await options.sources.flowguard(); } catch { /* show unavailable */ }
      res.json({ machines, events, flowguardAvailable: !!flow,
        lines: flow?.lines.filter(l => linesAllowed.has(l.id.toLowerCase())) ?? [],
        alerts: flow?.alerts.filter(a => linesAllowed.has(a.lineId.toLowerCase())) ?? [],
        mappings: Object.fromEntries([...options.mappings].filter(([id]) => linesAllowed.has(id.toLowerCase())).map(([id, code]) => [id.toLowerCase(), code])) });
    } catch { res.status(503).json({ error: 'OEE ou armazenamento indisponível' }); }
  });
  router.get('/api/machines/:code', async (req, res) => {
    const current = session(req); if (!current) { res.sendStatus(401); return; }
    try {
      const machines = await options.sources.machines(current.token);
      const machine = machines.find(m => m.code === req.params.code);
      if (!machine) { res.sendStatus(404); return; }
      res.json({ machine, shifts: await options.sources.shifts(current.token, machine.code) });
    } catch { res.status(503).json({ error: 'OEE indisponível' }); }
  });
  async function allowed(token: string, line: string) {
    const code = options.mappings.get(line.toLowerCase());
    return code && (await options.sources.machines(token)).some(m => m.code.toUpperCase() === code.toUpperCase());
  }
  router.get('/api/lines/:line/sensors', async (req,res) => {
    const current = session(req);
    if (!current) return void res.sendStatus(401);
    const line = req.params.line.toLowerCase();
    try {
      if (!await allowed(current.token,line)) return void res.sendStatus(404);
      if (!options.sources.sensors) return void res.sendStatus(503);
      const data=await options.sources.sensors(line,typeof req.query.sensor==='string'?req.query.sensor:undefined);
      const sensor=data.sensors.find(s=>s.id===data.selected);
      const remainingLife=sensor?.isActive ? estimateLife(data.readings,options.life?.get(sensor.id),Date.now()) : {status:'inactive'};
      res.json({...data,remainingLife});
    } catch { res.sendStatus(503); }
  });
  router.post('/api/alerts/:id', express.json({limit:'5kb'}), async (req,res) => {
    const current = session(req);
    if (!current) return void res.sendStatus(401);
    const {email,password,action,diagnosticNote = ''} = req.body ?? {};
    if (![email,password,diagnosticNote].every(x => typeof x === 'string') || !email || !password ||
      !['acknowledge','resolve'].includes(action) || (action === 'acknowledge' &&
      (diagnosticNote.trim().length < 3 || diagnosticNote.length > 500))) return void res.sendStatus(400);
    try {
      const alert = (await options.sources.flowguard()).alerts.find(a => a.id === req.params.id);
      if (!alert || !await allowed(current.token,alert.lineId)) return void res.sendStatus(404);
      if (!options.sources.act || options.demo) return void res.sendStatus(403);
      const status = await options.sources.act(alert.id,action,email,password,diagnosticNote.trim());
      res.sendStatus([204,403,409,422,429].includes(status) ? status : 503);
    } catch { res.sendStatus(503); }
  });
  router.use(express.static(join(__dirname, '../../public/portal'), { index: 'index.html', fallthrough: false }));
  return router;
}
