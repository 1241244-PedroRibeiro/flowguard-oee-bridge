import { PortalSources, PortalMachine, PortalLine, PortalAlert } from './portal';

export interface PortalConfig {
  origin: string; flowguardUrl?: string; flowguardEmail?: string; flowguardPassword?: string;
}

export function portalConfig(env: NodeJS.ProcessEnv = process.env): PortalConfig | undefined {
  if (!env.PORTAL_ORIGIN) return undefined;
  function origin(value: string) {
    const url = new URL(value);
    const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
    if (url.username || url.password || url.pathname !== '/' || url.search || url.hash ||
      (url.protocol !== 'https:' && !(env.NODE_ENV !== 'production' && local && url.protocol === 'http:'))) throw new Error('Invalid portal origin');
    return url.origin;
  }
  const result: PortalConfig = { origin: origin(env.PORTAL_ORIGIN) };
  if (env.FLOWGUARD_BASE_URL || env.FLOWGUARD_EMAIL || env.FLOWGUARD_PASSWORD) {
    if (!env.FLOWGUARD_BASE_URL || !env.FLOWGUARD_EMAIL || !env.FLOWGUARD_PASSWORD) throw new Error('Incomplete FlowGuard portal configuration');
    Object.assign(result, { flowguardUrl: origin(env.FLOWGUARD_BASE_URL), flowguardEmail: env.FLOWGUARD_EMAIL, flowguardPassword: env.FLOWGUARD_PASSWORD });
  }
  return result;
}

export class PortalHttpSources implements PortalSources {
  private flowToken?: string;
  private flowExpires = 0;
  private flowLogin?: Promise<string>;
  constructor(private readonly oee: string, private readonly config: PortalConfig, private readonly fetcher: typeof fetch = fetch) {}

  private async json(url: string, init: RequestInit = {}): Promise<any> {
    const response = await this.fetcher(url, { ...init, redirect: 'error', signal: AbortSignal.timeout(8000) });
    if (!response.ok) throw new Error('Upstream unavailable');
    return response.json();
  }
  private async login(base: string, email: string, password: string): Promise<string> {
    const body = await this.json(base + '/api/v1/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }) });
    if (typeof body.accessToken !== 'string' || !body.accessToken) throw new Error('Invalid login response');
    return body.accessToken;
  }
  authenticate(email: string, password: string) { return this.login(this.oee, email, password); }
  async machines(token: string): Promise<PortalMachine[]> {
    const rows = await this.json(this.oee + '/api/v1/machines', { headers: { Authorization: 'Bearer ' + token } });
    if (!Array.isArray(rows) || !rows.every(m => typeof m.code === 'string' && typeof m.name === 'string')) throw new Error('Invalid machines');
    return rows.map(m => ({ code: m.code, name: m.name }));
  }
  async shifts(token: string, code: string): Promise<unknown[]> {
    const now = Date.now();
    const query = new URLSearchParams({ from: new Date(now - 7 * 86400000).toISOString(), to: new Date(now + 86400000).toISOString() });
    const rows = await this.json(this.oee + '/api/v1/machines/' + encodeURIComponent(code) + '/shifts?' + query, { headers: { Authorization: 'Bearer ' + token } });
    if (!Array.isArray(rows)) throw new Error('Invalid shifts');
    return rows.map(s => ({ id: s.id, machineCode: s.machineCode, window: s.window, availability: s.availability, performance: s.performance, quality: s.quality, oee: s.oee }));
  }
  private async flowLoginToken(): Promise<string> {
    if (!this.config.flowguardUrl || !this.config.flowguardEmail || !this.config.flowguardPassword) throw new Error('FlowGuard not configured');
    if (this.flowToken && Date.now() < this.flowExpires) return this.flowToken;
    if (!this.flowLogin) this.flowLogin = this.login(this.config.flowguardUrl, this.config.flowguardEmail, this.config.flowguardPassword);
    try { this.flowToken = await this.flowLogin; this.flowExpires = Date.now() + 4 * 60000; return this.flowToken; }
    finally { this.flowLogin = undefined; }
  }
  async flowguard(): Promise<{ lines: PortalLine[]; alerts: PortalAlert[] }> {
    const token = await this.flowLoginToken();
    const base = this.config.flowguardUrl!;
    const headers = { Authorization: 'Bearer ' + token };
    try {
      const [lines, result] = await Promise.all([
        this.json(base + '/api/v1/conveyor-lines', { headers }),
        this.json(base + '/api/v1/anomaly-alerts?page=1&pageSize=100', { headers })
      ]);
      if (!Array.isArray(lines) || !Array.isArray(result.items)) throw new Error('Invalid FlowGuard response');
      return {
        lines: lines.filter(l => typeof l.id === 'string' && typeof l.name === 'string').map(l => ({ id: l.id, name: l.name, lineCode: l.lineCode, operationalStatus: l.operationalStatus, activeSensorCount: l.activeSensorCount, openWarningAlertCount: l.openWarningAlertCount, openCriticalAlertCount: l.openCriticalAlertCount })),
        alerts: result.items.filter((a: any) => typeof a.id === 'string' && typeof a.lineId === 'string').map((a: any) => ({ id: a.id, lineId: a.lineId, severity: a.severity, message: a.message, triggeredAt: a.triggeredAt, status: a.status }))
      };
    } catch (error) { this.flowToken = undefined; this.flowExpires = 0; throw error; }
  }
  async sensors(line: string, selected?: string) {
    const headers = { Authorization: 'Bearer ' + await this.flowLoginToken() };
    const base = this.config.flowguardUrl + '/api/v1/sensor-nodes';
    const rows = await this.json(base + '?lineId=' + encodeURIComponent(line), {headers});
    const sensors = rows.filter((s: any) => s.lineId.toLowerCase() === line && /^[a-f0-9-]{36}$/i.test(s.id));
    const sensor = selected ? sensors.find((s: any) => s.id === selected) : sensors[0];
    if (!sensor) return { sensors, readings: [] };
    const page = await this.json(base + '/' + sensor.id + '/telemetry-readings?page=1&pageSize=100', {headers});
    return { sensors, selected: sensor.id, readings: page.items.filter((r: any) => r.sensorId === sensor.id) };
  }

  async act(id: string, action: string, email: string, password: string, diagnosticNote: string) {
    if (!this.config.flowguardUrl || !/^[a-f0-9-]{36}$/i.test(id) ||
        email.trim().toLowerCase() === this.config.flowguardEmail?.trim().toLowerCase()) return 403;
    const token = await this.login(this.config.flowguardUrl, email, password);
    const response = await this.fetcher(this.config.flowguardUrl + '/api/v1/anomaly-alerts/' + id + '/' + action, {
      method:'POST', redirect:'error', signal:AbortSignal.timeout(8000),
      headers:{ Authorization:'Bearer ' + token, 'Content-Type':'application/json' },
      body:JSON.stringify(action === 'acknowledge' ? {diagnosticNote} : {})
    });
    return response.ok ? 204 : response.status;
  }
}
