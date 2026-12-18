const fs = require('node:fs');
const path = require('node:path');
const { randomBytes } = require('node:crypto');
const { parseEnv } = require('node:util');

const profiles = [
  { id: 'empresa-01', target: 'local', port: 3061 },
  { id: 'empresa-02', target: 'local', port: 3062 },
  { id: 'empresa-03', target: 'cloud', port: 3063 },
  { id: 'empresa-04', target: 'cloud', port: 3064 },
  { id: 'empresa-05', target: 'server', port: 3065 }
];

function renderProfile(profile) {
  const secret = () => randomBytes(32).toString('hex');
  const db = secret();
  return {
    env: [
      `POSTGRES_PASSWORD=${db}`,
      `DATABASE_URL=postgresql://bridge:${db}@postgres:5432/bridge`,
      `OEE_BASE_URL=https://oee-${profile.id}.example.invalid`,
      `OEE_EMAIL=bridge@${profile.id}.example.invalid`,
      'OEE_PASSWORD=replace-with-private-oee-password',
      `FLOWGUARD_WEBHOOK_SECRET=${secret()}`,
      `OPERATIONS_KEY=${secret()}`,
      `BRIDGE_HOST_PORT=${profile.port}`,
      `BRIDGE_MAPPINGS_FILE=./deployments/private/${profile.id}/mappings.json`,
      'PORTAL_ORIGIN=',
      'FLOWGUARD_BASE_URL=',
      'FLOWGUARD_EMAIL=',
      'FLOWGUARD_PASSWORD=', ''
    ].join('\n'),
    mappings: {}
  };
}

function validateProfile(text, mappings) {
  const env = parseEnv(text);
  const errors = [];
  const placeholder = value => !value || /replace-with-|\.invalid(?:$|[/:])/i.test(value);
  let origin;
  try { origin = new URL(env.OEE_BASE_URL); } catch { /* reported below */ }
  if (!origin || origin.protocol !== 'https:' || origin.username || origin.password || origin.pathname !== '/' || origin.search || origin.hash || placeholder(env.OEE_BASE_URL)) errors.push('OEE_BASE_URL');
  for (const key of ['OEE_EMAIL', 'OEE_PASSWORD']) if (placeholder(env[key])) errors.push(key);
  for (const key of ['POSTGRES_PASSWORD', 'FLOWGUARD_WEBHOOK_SECRET', 'OPERATIONS_KEY']) {
    if (placeholder(env[key]) || env[key].length < 32) errors.push(key);
  }
  if (new Set([env.POSTGRES_PASSWORD, env.FLOWGUARD_WEBHOOK_SECRET, env.OPERATIONS_KEY]).size !== 3) errors.push('secrets must differ');
  try {
    const db = new URL(env.DATABASE_URL);
    if (!['postgres:', 'postgresql:'].includes(db.protocol) || db.hostname !== 'postgres' || db.username !== 'bridge' || decodeURIComponent(db.password) !== env.POSTGRES_PASSWORD || db.pathname !== '/bridge') errors.push('DATABASE_URL');
  } catch { errors.push('DATABASE_URL'); }
  const port = Number(env.BRIDGE_HOST_PORT);
  if (!Number.isInteger(port) || port < 1 || port > 65535) errors.push('BRIDGE_HOST_PORT');
  if (!mappings || typeof mappings !== 'object' || Array.isArray(mappings) || !Object.keys(mappings).length) errors.push('mappings');
  else {
    const ids = new Set();
    for (const [id, code] of Object.entries(mappings)) {
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id) || ids.has(id.toLowerCase()) || typeof code !== 'string' || !/^[A-Z0-9-]{2,32}$/.test(code)) { errors.push('mappings'); break; }
      ids.add(id.toLowerCase());
    }
  }
  return errors;
}

function main() {
  const root = path.resolve(__dirname, '..', 'deployments', 'private');
  const check = process.argv.includes('--check');
  const used = new Map();
  if (!check) fs.mkdirSync(root, { recursive: true, mode: 0o700 });
  for (const profile of profiles) {
    const dir = path.join(root, profile.id);
    if (check) {
      try {
        const env = fs.readFileSync(path.join(dir, '.env.production'), 'utf8');
        const mappings = JSON.parse(fs.readFileSync(path.join(dir, 'mappings.json'), 'utf8'));
        const errors = validateProfile(env, mappings);
        const values = parseEnv(env);
        if (values.BRIDGE_MAPPINGS_FILE !== `./deployments/private/${profile.id}/mappings.json`) errors.push('BRIDGE_MAPPINGS_FILE');
        for (const key of ['POSTGRES_PASSWORD', 'FLOWGUARD_WEBHOOK_SECRET', 'OPERATIONS_KEY', 'BRIDGE_HOST_PORT']) {
          const value = values[key];
          if (!value) continue;
          const previous = used.get(value);
          if (previous && previous !== profile.id) errors.push(`${key} repetido em ${previous}`);
          else used.set(value, profile.id);
        }
        if (errors.length) { console.error(`${profile.id}: rever ${errors.join(', ')}`); process.exitCode = 1; }
        else console.log(`${profile.id}: configuração válida`);
      } catch { console.error(`${profile.id}: configuração ausente ou inválida`); process.exitCode = 1; }
      continue;
    }
    if (fs.existsSync(dir)) { console.log(`${profile.id}: existente, preservado`); continue; }
    fs.mkdirSync(dir, { mode: 0o700 });
    const rendered = renderProfile(profile);
    fs.writeFileSync(path.join(dir, '.env.production'), rendered.env, { flag: 'wx', mode: 0o600 });
    fs.writeFileSync(path.join(dir, 'mappings.json'), JSON.stringify(rendered.mappings, null, 2) + '\n', { flag: 'wx', mode: 0o600 });
    console.log(`${profile.id}: preparado (${profile.target})`);
  }
}

module.exports = { profiles, renderProfile, validateProfile };
if (require.main === module) main();
