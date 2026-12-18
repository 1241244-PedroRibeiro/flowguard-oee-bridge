// Runs inside the local Bridge container without authenticating on each probe.
const { setTimeout: delay } = require('node:timers/promises');
(async () => {
  for (let i = 0; i < 90; i++) {
    try {
      const results = await Promise.all([
        fetch('http://127.0.0.1:8080/api/v1/health', { signal: AbortSignal.timeout(3000) }),
        fetch('http://127.0.0.1:3050/api/v1/health', { signal: AbortSignal.timeout(3000) })
      ]);
      if (results.every(r => r.ok)) return;
    } catch { /* still starting */ }
    await delay(2000);
  }
  throw new Error('FlowGuard ou OEE-Sentinel não ficou disponível.');
})().catch(error => { console.error(error.message); process.exitCode = 1; });
