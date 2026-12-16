import { OeeReader, UpstreamError } from '../application/ports';
import { ShiftSnapshot, validShift } from '../domain/correlation';

export class OeeHttpReader implements OeeReader {
  private token?: string;
  private expiresAt = 0;
  private loginInFlight?: Promise<string>;
  constructor(private readonly baseUrl: string, private readonly email: string,
    private readonly password: string, private readonly fetcher: typeof fetch = fetch) {}

  private async request(url: string, init: RequestInit): Promise<Response> {
    try { return await this.fetcher(url, { ...init, redirect: 'error', signal: AbortSignal.timeout(8000) }); }
    catch { throw new UpstreamError('OEE network request failed', true); }
  }

  private check(response: Response): void {
    if (!response.ok) throw new UpstreamError('OEE HTTP ' + response.status, response.status === 429 || response.status >= 500);
  }

  private async login(): Promise<string> {
    if (this.token && Date.now() < this.expiresAt) return this.token;
    if (this.loginInFlight) return this.loginInFlight;
    this.loginInFlight = (async () => {
      const response = await this.request(this.baseUrl + '/api/v1/auth/login', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: this.email, password: this.password })
      });
      this.check(response);
      let body: { accessToken?: unknown; expiresIn?: unknown };
      try { body = await response.json() as typeof body; }
      catch (error) { throw new UpstreamError('Invalid OEE login response', !(error instanceof SyntaxError)); }
      if (!body || typeof body.accessToken !== 'string' || !body.accessToken ||
        typeof body.expiresIn !== 'number' || !Number.isFinite(body.expiresIn) || body.expiresIn <= 0)
        throw new UpstreamError('Invalid OEE login response', false);
      this.token = body.accessToken;
      this.expiresAt = Date.now() + Math.max(0, body.expiresIn - 30) * 1000;
      return this.token;
    })();
    try { return await this.loginInFlight; } finally { this.loginInFlight = undefined; }
  }

  async shifts(machineCode: string, from: string, to: string): Promise<ShiftSnapshot[]> {
    const query = new URLSearchParams({ from, to });
    const url = this.baseUrl + '/api/v1/machines/' + encodeURIComponent(machineCode) + '/shifts?' + query;
    let token = await this.login();
    let response = await this.request(url, { headers: { Authorization: 'Bearer ' + token } });
    if (response.status === 401) {
      if (this.token === token) { this.token = undefined; this.expiresAt = 0; }
      token = await this.login();
      response = await this.request(url, { headers: { Authorization: 'Bearer ' + token } });
    }
    this.check(response);
    let body: unknown;
    try { body = await response.json(); } catch (error) { throw new UpstreamError('Invalid OEE shifts response', !(error instanceof SyntaxError)); }
    if (!Array.isArray(body) || !body.every(validShift)) throw new UpstreamError('Invalid OEE shifts response', false);
    return body.map((s: ShiftSnapshot) => ({ id: s.id, machineCode: s.machineCode,
      window: { start: s.window.start, end: s.window.end }, availability: s.availability,
      performance: s.performance, quality: s.quality, oee: s.oee }));
  }
}
