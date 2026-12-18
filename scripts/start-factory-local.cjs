const { spawn, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const { setTimeout: delay } = require('node:timers/promises');
const { ensureSettings } = require('./local-factory-settings.cjs');
const root = path.resolve(__dirname, '..');
const base = 'http://localhost:3060';
function run(args, options = {}) {
  const result = spawnSync('docker', args, { cwd: root, encoding: 'utf8', windowsHide: true, ...options });
  if (result.error) throw new Error('Docker indisponível. Instale o Docker Desktop e tente novamente.');
  return result;
}
async function main() {
  for (const sibling of ['../flow-guard-engine/backend/Dockerfile', '../oee-sentinel/Dockerfile'])
    if (!fs.existsSync(path.resolve(root, sibling))) throw new Error('Projeto em falta: ' + sibling);
  const settings = ensureSettings();
  const compose = ['compose', '--env-file', settings.file, '-p', 'flowguard-factory-local', '-f', 'compose.factory-local.yml'];
  const env = { ...process.env, ...settings.values };
  if (process.argv.includes('--stop')) {
    const result = run([...compose, 'down'], { env, stdio: 'inherit' });
    process.exitCode = result.status ?? 1; return;
  }
  if (run(['info'], { timeout: 10000 }).status !== 0) {
    const desktop = path.join(process.env.ProgramFiles || 'C:\\Program Files', 'Docker', 'Docker', 'Docker Desktop.exe');
    if (process.platform !== 'win32' || !fs.existsSync(desktop))
      throw new Error('Inicie o Docker Desktop e tente novamente.');
    console.log('A iniciar o Docker Desktop...');
    const child = spawn(desktop, [], { detached: true, windowsHide: true, stdio: 'ignore' });
    child.on('error', () => {}); child.unref();
    let ready = false;
    for (let i = 0; i < 60; i++) {
      await delay(3000);
      if (run(['info'], { timeout: 10000 }).status === 0) { ready = true; break; }
    }
    if (!ready) throw new Error('Docker Desktop não ficou disponível. Verifique a janela do Docker.');
  }
  console.log('A construir e iniciar FlowGuard, OEE-Sentinel e Bridge...');
  const up = run([...compose, 'up', '-d', '--build'], { env, stdio: 'inherit' });
  if (up.status !== 0) throw new Error('O arranque Docker falhou. Consulte a mensagem acima.');
  const inside = script => run([...compose, 'exec', '-T', 'bridge', 'node', '-'], {
    env, input: fs.readFileSync(path.join(__dirname, script), 'utf8'), timeout: 240000
  });
  const waiting = inside('wait-factory-local.cjs');
  if (waiting.status !== 0) throw new Error(waiting.stderr || 'As APIs não ficaram disponíveis.');
  const seed = inside('seed-factory-local.cjs');
  if (seed.status !== 0) throw new Error(seed.stderr || 'Falhou a preparação dos dados locais.');
  console.log(seed.stdout.trim());
  const verified = inside('verify-factory-local.cjs');
  if (verified.status !== 0) throw new Error(verified.stderr || 'A correlação local ainda não foi confirmada.');
  console.log(verified.stdout.trim());
  const login = await fetch(base + '/portal/api/session', { method: 'POST',
    headers: { Origin: base, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: settings.values.OEE_EMAIL, password: settings.values.OEE_PASSWORD }),
    signal: AbortSignal.timeout(10000) });
  if (login.status !== 204) throw new Error('O início de sessão do portal falhou.');
  const cookie = login.headers.get('set-cookie').split(';')[0];
  const overview = await fetch(base + '/portal/api/overview', { headers: { Cookie: cookie }, signal: AbortSignal.timeout(12000) });
  if (!overview.ok || !(await overview.json()).flowguardAvailable) throw new Error('A ligação do portal às fontes falhou.');
  console.log('Portal: ' + base + '/portal/\nEmail: ' + settings.values.OEE_EMAIL + '\nPalavra-passe: ' + settings.values.OEE_PASSWORD);
  if (process.platform === 'win32') {
    const browser = spawnSync('rundll32.exe', ['url.dll,FileProtocolHandler', base + '/portal/'], { windowsHide: true });
    if (browser.error || browser.status !== 0) console.log('Abra o endereço indicado acima.');
  }
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
