// Local, simulated preview only. Never connects to a factory or production database.
const express = require('express');
const { createPortalRouter } = require('../dist/adapters/portal.js');
const app = express();
const port = 3070;
const origin = `http://localhost:${port}`;
const lines = [
  { id: 'line-1', name: 'Prensa de injecção A1', operationalStatus: 'RUNNING', activeSensorCount: 6, openCriticalAlertCount: 0 },
  { id: 'line-2', name: 'Linha de montagem A2', operationalStatus: 'DEGRADED_WARNING', activeSensorCount: 4, openCriticalAlertCount: 0 },
  { id: 'line-3', name: 'Prensa B2', operationalStatus: 'FAULT_HALTED', activeSensorCount: 5, openCriticalAlertCount: 1 }
];
const machines = lines.map((l, i) => ({ code: ['MAQ-01','MAQ-02','PRESSA-B2'][i], name: l.name }));
const mappings = new Map(lines.map((l, i) => [l.id, machines[i].code]));
const now = Date.now();
const shifts = machines.map((m, i) => ({ id: 'shift-' + i, machineCode: m.code,
  window: { start: new Date(now - 3600000).toISOString(), end: new Date(now + 7 * 3600000).toISOString() },
  availability: [0.96,0.87,0.74][i], performance: [0.91,0.82,0.79][i], quality: [0.99,0.97,0.98][i],
  oee: [0.8649,0.6918,0.5729][i] }));
const alerts = [
  { id: 'alert-1', lineId: 'line-2', severity: 'WARNING', status: 'OPEN', message: 'Vibração acima do limiar de aviso', triggeredAt: new Date(now - 120000).toISOString() },
  { id: 'alert-2', lineId: 'line-3', severity: 'CRITICAL', status: 'OPEN', message: 'Temperatura acima do limiar crítico', triggeredAt: new Date(now - 60000).toISOString() }
];
const events = alerts.map(a => ({ id: a.id, alert: { ...a, alertId: a.id }, status: 'CORRELATED',
  correlation: { machineCode: mappings.get(a.lineId), shift: shifts[lines.findIndex(l => l.id === a.lineId)] } }));
const sources = {
  async sensors(line) {
    const id = 'sample-' + line;
    const readings = Array.from({length:36},(_,i)=>({sensorId:id,unit:'mm/s',recordedAt:new Date(Date.now()-(35-i)*60000).toISOString(),
      rawValue: +(2+i*(line==='line-3'?0.18:line==='line-2'?0.1:0.03)+Math.sin(i)*0.45).toFixed(2)}));
    readings.forEach((r,i)=>{
      const values=readings.slice(Math.max(0,i-4),i+1).map(v=>v.rawValue).sort((a,b)=>a-b);
      r.windowSampleCount=values.length;
      r.movingAverage=+(values.reduce((a,b)=>a+b)/values.length).toFixed(2);
      r.movingMedian=values[Math.floor(values.length/2)];
    });
    return {selected:id,sensors:[{id,serialNumber:'DEMO-VIB',sensorType:'MOTOR_VIBRATION',isActive:true,thresholdRule:{unit:'mm/s',warningLimit:4.5,criticalLimit:7.1}}],readings};
  },
  async authenticate(email, password) { if (email !== 'demo@local.test' || password !== 'DemoPortal-2026!') throw new Error('Invalid'); return 'demo'; },
  async machines() { return machines; }, async shifts(_token, code) { return shifts.filter(s => s.machineCode === code); },
  async flowguard() { return { lines, alerts }; }
};
app.get('/', (_req, res) => res.redirect('/portal/'));
app.use('/portal', createPortalRouter({ origin, sources, mappings, demo: true, life:new Map([['sample-line-3',{component:'Rolamento simulado',unit:'mm/s',limit:11,since:'2020-01-01T00:00:00Z',minHours:0.5,maxGapHours:0.05,horizonHours:0.5}]]), store: { async list() { return events; } } }));
module.exports = app;
if (require.main === module) {
  const server = app.listen(port, '127.0.0.1', () => {
    console.log(`Demonstração: ${origin}/portal/\nConta: demo@local.test | DemoPortal-2026!`);
    if (process.argv.includes('--open') && process.platform === 'win32') {
      const { execFile } = require('node:child_process');
      execFile('rundll32.exe', ['url.dll,FileProtocolHandler', origin + '/portal/'], error => {
        if (error) console.error('Abra manualmente: ' + origin + '/portal/');
      });
    }
  });
  server.on('error', error => {
    console.error('Não foi possível iniciar o portal: ' + error.message);
    if (error.code === 'EADDRINUSE') console.error('A porta 3070 está ocupada. Feche a instância anterior do portal e tente novamente.');
    process.exitCode = 1;
  });
}
