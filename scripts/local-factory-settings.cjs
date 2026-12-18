const { randomBytes } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
function createSettings() {
  const secret = () => randomBytes(32).toString('hex');
  return {
    BRIDGE_WEBHOOK_SECRET: secret(), BRIDGE_OPERATIONS_KEY: secret(),
    FLOWGUARD_JWT_SECRET: secret(), OEE_SIGNING_KEY: secret(),
    FLOW_DB_PASSWORD: secret(), OEE_DB_PASSWORD: secret(), BRIDGE_DB_PASSWORD: secret(),
    OEE_EMAIL: 'operador@factory.local', OEE_PASSWORD: secret()
  };
}
function ensureSettings(root = path.resolve(__dirname, '..', '.local-factory')) {
  fs.mkdirSync(root, { recursive: true, mode: 0o700 });
  const file = path.join(root, 'stack.env');
  if (!fs.existsSync(file)) {
    const values = createSettings();
    fs.writeFileSync(file, Object.entries(values).map(([k,v]) => k + '=' + v).join('\n') + '\n', { flag: 'wx', mode: 0o600 });
  }
  const values = require('node:util').parseEnv(fs.readFileSync(file, 'utf8'));
  if (!values.OEE_EMAIL || !values.OEE_PASSWORD || !values.BRIDGE_WEBHOOK_SECRET) throw new Error('Configuração local incompleta: ' + file);
  const access = path.join(root, 'Acessos-Locais.txt');
  fs.writeFileSync(access, 'PORTAL LOCAL DE DESENVOLVIMENTO\nEmail: ' + values.OEE_EMAIL + '\nPalavra-passe: ' + values.OEE_PASSWORD + '\n', { mode: 0o600 });
  return { values, file, access };
}
module.exports = { createSettings, ensureSettings };
