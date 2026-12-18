// Verify the actual signed outbox delivery and shift correlation locally.
const { setTimeout: delay } = require('node:timers/promises');
(async () => {
  for (let i = 0; i < 45; i++) {
    const response = await fetch('http://127.0.0.1:3060/api/v1/events?limit=100', {
      headers: { 'X-Operations-Key': process.env.OPERATIONS_KEY }, signal: AbortSignal.timeout(5000)
    });
    if (!response.ok) throw new Error('O Bridge devolveu HTTP ' + response.status);
    const events = await response.json();
    if (events.some(e => e.alert?.lineId === 'b2c3d4e5-f6a7-4b6c-9d0e-112233445566'
      && e.status === 'CORRELATED' && e.correlation?.machineCode === 'MAQ-01')) {
      console.log('Integração confirmada: alerta FlowGuard correlacionado com MAQ-01.');
      return;
    }
    await delay(2000);
  }
  throw new Error('Ainda não existe uma correlação local confirmada. Consulte os serviços Docker.');
})().catch(error => { console.error(error.message); process.exitCode = 1; });
