// Executed inside the local Bridge container. Never run against production.
const oee = 'http://127.0.0.1:8080';
const flow = 'http://127.0.0.1:3050';
async function json(url, options = {}) {
  const response = await fetch(url, { ...options, signal: AbortSignal.timeout(10000) });
  if (!response.ok) throw new Error(new URL(url).pathname + ' HTTP ' + response.status);
  return response.json();
}
async function login(base, email, password) {
  const result = await json(base + '/api/v1/auth/login', { method: 'POST',
    headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }) });
  return { Authorization: 'Bearer ' + result.accessToken };
}
async function main() {
  if (process.env.NODE_ENV !== 'development' || process.env.PORTAL_ORIGIN !== 'http://localhost:3060')
    throw new Error('A preparação só é permitida na instalação local.');
  const oh = await login(oee, process.env.OEE_EMAIL, process.env.OEE_PASSWORD);
  const fh = await login(flow, 'admin@flowguard.industrial', 'FlowGuard#2026!');
  const now = Date.now(), period = 8 * 3600000;
  const start = new Date(Math.floor(now / period) * period).toISOString();
  const end = new Date(Math.floor(now / period) * period + period).toISOString();
  const query = new URLSearchParams({ from: start, to: end });
  const shifts = await json(oee + '/api/v1/machines/MAQ-01/shifts?' + query, { headers: oh });
  if (!shifts.some(s => s.window?.start === start || Date.parse(s.window?.start) === Date.parse(start))) {
    const form = new FormData();
    const stamp = new Date(Math.max(Date.parse(start), now - 1000)).toISOString();
    const csv = 'timestamp,machine_code,quantity,error_code\n' + stamp + ',MAQ-01,800,ERR_OK\n';
    form.set('file', new Blob([csv], { type: 'text/csv' }), 'factory-local.csv');
    form.set('machineCode', 'MAQ-01'); form.set('windowStart', start); form.set('windowEnd', end);
    await json(oee + '/api/v1/logs', { method: 'POST', headers: oh, body: form });
  }
  const alerts = await json(flow + '/api/v1/anomaly-alerts?lineId=b2c3d4e5-f6a7-4b6c-9d0e-112233445566&page=1&pageSize=1', { headers: fh });
  if (!alerts.items?.length) {
    await json(flow + '/api/v1/sensor-nodes/c3d4e5f6-a7b8-4c7d-8e1f-223344556677/telemetry-readings', {
      method: 'POST', headers: { ...fh, 'Content-Type': 'application/json' },
      body: JSON.stringify({ rawValue: 8, unit: 'mm/s', recordedAt: new Date().toISOString() })
    });
  }
  console.log('Dados locais de exemplo preparados.');
}
main().catch(error => { console.error('Preparação local falhou: ' + error.message); process.exitCode = 1; });
