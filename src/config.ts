import { readFile } from 'node:fs/promises';
import { isUuid } from './domain/events';

function required(name: string): string {
  const value = process.env[name];
  if (!value?.trim()) throw new Error(name + ' is required');
  if (process.env.NODE_ENV === 'production' && /^replace-with-/i.test(value)) throw new Error(name + ' must be configured');
  return value;
}
function secret(name: string): string {
  const value = required(name);
  if (value.length < 32) throw new Error(name + ' must contain at least 32 characters');
  return value;
}
export async function loadConfig() {
  const url = new URL(required('OEE_BASE_URL'));
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  if (url.username || url.password || url.search || url.hash || url.pathname !== '/' ||
    (url.protocol !== 'https:' && !(url.protocol === 'http:' && local && process.env.NODE_ENV !== 'production')))
    throw new Error('OEE_BASE_URL must be an HTTPS origin (HTTP loopback allowed outside production)');
  const port = Number(process.env.PORT ?? 3060);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid PORT');
  const raw: unknown = JSON.parse(await readFile(required('MAPPINGS_FILE'), 'utf8'));
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('Invalid mappings file');
  const mappings = new Map<string, string>();
  for (const [line, machine] of Object.entries(raw)) {
    if (!isUuid(line) || typeof machine !== 'string' || !/^[A-Z0-9-]{2,32}$/.test(machine)
      || mappings.has(line.toLowerCase())) throw new Error('Invalid line mapping');
    mappings.set(line.toLowerCase(), machine);
  }
  const databaseUrl = required('DATABASE_URL');
  const db = new URL(databaseUrl);
  if (!['postgres:', 'postgresql:'].includes(db.protocol) ||
    (process.env.NODE_ENV === 'production' && /^(replace-with-|local-password)/i.test(decodeURIComponent(db.password))))
    throw new Error('DATABASE_URL must be a PostgreSQL URL with private credentials');
  const webhookSecret = secret('FLOWGUARD_WEBHOOK_SECRET');
  const operationsKey = secret('OPERATIONS_KEY');
  if (webhookSecret === operationsKey) throw new Error('Webhook and operations secrets must differ');
  return { port, databaseUrl, oeeBaseUrl: url.origin,
    oeeEmail: required('OEE_EMAIL'), oeePassword: required('OEE_PASSWORD'), mappings,
    webhookSecret, operationsKey };
}
