const fs = require('node:fs');
const path = require('node:path');
const { parseEnv } = require('node:util');

function secureOrigin(value) {
  const url = new URL(value);
  if (url.protocol !== 'https:' || url.username || url.password || url.pathname !== '/' || url.search || url.hash || url.hostname.endsWith('.invalid')) throw new Error('Invalid HTTPS origin');
  return url.origin;
}

function verifySnapshot(event, shifts) {
  if (event?.status !== 'CORRELATED' || !event.correlation?.shift || !event.alert) return false;
  const { machineCode, shift } = event.correlation;
  const time = Date.parse(event.alert.triggeredAt);
  const matches = shifts.filter(s => s.machineCode === machineCode && Date.parse(s.window.start) <= time && time < Date.parse(s.window.end));
  return matches.length === 1 && matches[0].id === shift.id &&
    Date.parse(matches[0].window.start) === Date.parse(shift.window.start) &&
    Date.parse(matches[0].window.end) === Date.parse(shift.window.end) &&
    ['availability', 'performance', 'quality', 'oee'].every(k => matches[0][k] === shift[k]);
}

async function main() {
  const [company, bridge, id] = process.argv.slice(2);
  if (!/^empresa-0[1-5]$/.test(company ?? '') || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id ?? '')) {
    console.error('Uso: node scripts/verify-live.cjs empresa-01 https://bridge.dominio.tld UUID_DO_EVENTO');
    process.exitCode = 1; return;
  }
  let stage = 'configuração';
  try {
    const root = path.resolve(__dirname, '..', 'deployments', 'private', company);
    const env = parseEnv(fs.readFileSync(path.join(root, '.env.production'), 'utf8'));
    const mappings = JSON.parse(fs.readFileSync(path.join(root, 'mappings.json'), 'utf8'));
    const base = secureOrigin(bridge);
    const oee = secureOrigin(env.OEE_BASE_URL);
    if (!env.OPERATIONS_KEY || !env.OEE_EMAIL || !env.OEE_PASSWORD || env.OEE_PASSWORD.startsWith('replace-with-')) throw new Error();
    const request = async (url, headers) => {
      const response = await fetch(url, { headers, redirect: 'error', signal: AbortSignal.timeout(10000) });
      if (!response.ok) throw new Error();
      return response;
    };
    stage = 'HTTPS e prontidão do Bridge';
    await request(base + '/ready');
    console.log('HTTPS e /ready: OK');
    stage = 'consulta do evento';
    const event = await (await request(base + '/api/v1/events/' + id, { 'X-Operations-Key': env.OPERATIONS_KEY })).json();
    if (event.status !== 'CORRELATED' || !event.correlation?.shift) throw new Error();
    const line = Object.keys(mappings).find(k => k.toLowerCase() === event.alert?.lineId?.toLowerCase());
    if (!line || mappings[line] !== event.correlation.machineCode) throw new Error();
    stage = 'consulta autenticada ao OEE e comparação do turno';
    const { OeeHttpReader } = require('../dist/adapters/oee.js');
    const reader = new OeeHttpReader(oee, env.OEE_EMAIL, env.OEE_PASSWORD);
    const time = Date.parse(event.alert.triggeredAt);
    const range = 48 * 60 * 60 * 1000;
    const shifts = await reader.shifts(event.correlation.machineCode, new Date(time - range).toISOString(), new Date(time + range).toISOString());
    if (!verifySnapshot(event, shifts)) throw new Error();
    stage = 'métricas';
    await request(base + '/metrics', { 'X-Operations-Key': env.OPERATIONS_KEY });
    console.log('Evento CORRELATED, mapeamento, turno OEE e métricas: OK');
    console.log('Confirmar no outbox do FlowGuard o envio deste ID para comprovar a origem.');
  } catch {
    console.error('Falhou na etapa: ' + stage + '. Verificar configuração, certificados, acesso e estado do evento.');
    process.exitCode = 1;
  }
}

module.exports = { secureOrigin, verifySnapshot };
if (require.main === module) main();
