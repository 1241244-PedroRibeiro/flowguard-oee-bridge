'use strict';
const $ = id => document.getElementById(id);
const titles = { flow:'FlowGuard · Sensores', overview: 'Visão geral', machines: 'Máquinas', alerts: 'Alertas', shifts: 'OEE e turnos', correlations: 'Correlações' };
const state = { view: 'overview', data: null, selected: '', shifts: null, filter: '', severity: 'ALL', busy: false };
const el = (tag, text, cls) => { const n = document.createElement(tag); if (text !== undefined) n.textContent = text; if (cls) n.className = cls; return n; };
const pct = n => typeof n === 'number' && Number.isFinite(n) ? (n * 100).toLocaleString('pt-PT', { maximumFractionDigits: 1 }) + '%' : '—';
const date = v => { const d = new Date(v); return v && !Number.isNaN(d.getTime()) ? d.toLocaleString('pt-PT', { timeZone: 'UTC', dateStyle: 'short', timeStyle: 'short' }) + ' UTC' : '—'; };
const names = { RUNNING: 'Em funcionamento', DEGRADED_WARNING: 'Aviso', FAULT_HALTED: 'Falha', WARNING: 'Aviso', CRITICAL: 'Crítico', OPEN: 'Aberto', ACKNOWLEDGED: 'Reconhecido', RESOLVED: 'Resolvido', CORRELATED: 'Correlacionado', PENDING: 'Pendente', PROCESSING: 'Em processamento', RETRY: 'A aguardar nova tentativa', BLOCKED: 'Bloqueado' };
function badge(value) { const cls = ['CRITICAL','FAULT_HALTED','BLOCKED'].includes(value) ? 'bad' : ['WARNING','DEGRADED_WARNING','RETRY','PENDING'].includes(value) ? 'warn' : ['RUNNING','CORRELATED','RESOLVED'].includes(value) ? 'good' : ''; return el('span', names[value] || value || 'Desconhecido', 'badge ' + cls); }
function button(text, fn) { const b = el('button', text, 'secondary'); b.type = 'button'; b.addEventListener('click', fn); return b; }
function notice(text) { $('notice').textContent = text; $('notice').hidden = !text; }
function loginScreen() { state.data = null; state.shifts = null; $('app').hidden = true; $('login-screen').hidden = false; }
async function api(url, options = {}) {
  const r = await fetch('/portal/api/' + url, { ...options, credentials: 'same-origin' });
  if (r.status === 401 && url !== 'session') { loginScreen(); throw new Error('Sessão terminada. Volta a entrar.'); }
  if (!r.ok) throw new Error(url === 'session' ? 'Não foi possível iniciar sessão. Verifica as credenciais e a ligação ao OEE.' : 'Serviço indisponível. Tenta novamente.');
  return r.status === 204 ? null : r.json();
}
function showApp() { $('login-screen').hidden = true; $('app').hidden = false; }
function metric(label, value, caption) { const n = el('div', undefined, 'metric'); n.append(el('span', label, 'label'), el('strong', String(value), 'value'), el('span', caption, 'small')); return n; }
function panel(title, subtitle) { const p = el('section', undefined, 'panel'); p.append(el('h2', title)); if (subtitle) p.append(el('p', subtitle, 'muted')); return p; }
function table(headers, rows) {
  if (!rows.length) return el('p', 'Sem registos disponíveis para esta consulta.', 'empty');
  const wrap = el('div', undefined, 'table-wrap'), t = el('table'), head = el('thead'), hr = el('tr');
  headers.forEach(h => hr.append(el('th', h))); head.append(hr); t.append(head);
  const body = el('tbody'); rows.forEach(row => { const tr = el('tr'); row.forEach(value => { const td = el('td'); td.append(value instanceof Node ? value : document.createTextNode(String(value ?? '—'))); tr.append(td); }); body.append(tr); });
  t.append(body); wrap.append(t); return wrap;
}
function lineMachine(id) { return state.data.mappings[id?.toLowerCase()] || 'Sem mapeamento'; }
function machineLine(code) { return state.data.lines.find(l => lineMachine(l.id) === code); }
function go(view, code) { state.view = view; if (code) { state.selected = code; state.shifts = null; } state.filter = ''; state.severity = 'ALL'; render(); if (view === 'shifts') loadShifts(); }
function machineCards(machines) {
  const cards = el('div', undefined, 'cards');
  machines.forEach(m => { const line = machineLine(m.code), c = el('article', undefined, 'card');
    c.append(el('p', m.code, 'eyebrow'), el('h3', m.name), badge(line?.operationalStatus));
    c.append(el('p', line ? `${line.activeSensorCount ?? '—'} sensores ativos · ${line.openCriticalAlertCount ?? 0} alertas críticos` : 'Sem estado FlowGuard disponível', 'muted'));
    if(line)c.append(button('Ver sensores',()=>{state.line=line.id;state.sensor='';go('flow');}));
    c.append(button('Ver turnos e OEE', () => go('shifts', m.code))); cards.append(c);
  });
  return machines.length ? cards : el('p', 'Não existem máquinas disponíveis para esta conta.', 'empty');
}
function render() {
  if (!state.data) return;
  const d = state.data, content = $('content'); content.replaceChildren();
  $('page-title').textContent = titles[state.view];
  document.querySelectorAll('[data-view]').forEach(b => { b.classList.toggle('active', b.dataset.view === state.view); if (b.dataset.view === state.view) b.setAttribute('aria-current','page'); else b.removeAttribute('aria-current'); });
  if(state.view==='flow') return flowView(d,content);
  if (state.view === 'overview') {
    const metrics = el('div', undefined, 'metrics');
    metrics.append(metric('Máquinas acessíveis', d.machines.length, 'Âmbito da tua conta'),
      metric('Alertas críticos', d.flowguardAvailable ? d.alerts.filter(a => a.severity === 'CRITICAL' && a.status !== 'RESOLVED').length : '—', 'Nos alertas recentes'),
      metric('Correlacionados', d.events.filter(e => e.status === 'CORRELATED').length, 'Nos eventos recentes'),
      metric('Bloqueados', d.events.filter(e => e.status === 'BLOCKED').length, 'Nos eventos recentes'));
    const p = panel('Estado das máquinas', 'Estado de linha comunicado pelo FlowGuard. Selecciona uma máquina para consultar o OEE.');
    p.append(machineCards(d.machines));
    const a = panel('Alertas recentes', 'Últimos alertas disponíveis no FlowGuard para as máquinas mapeadas.');
    a.append(table(['Máquina', 'Gravidade', 'Hora', 'Descrição'], d.alerts.slice(0, 6).map(x => [lineMachine(x.lineId), badge(x.severity), date(x.triggeredAt), x.message])));
    const distribution=panel('Estado das linhas','Linhas FlowGuard associadas às máquinas acessíveis');
    if(d.lines.length)for(const status of new Set(d.lines.map(l=>l.operationalStatus))){
      const n=d.lines.filter(l=>l.operationalStatus===status).length;
      const row=el('div',undefined,'distribution'),bar=el('progress');bar.max=d.lines.length;bar.value=n;bar.setAttribute('aria-label',names[status]||'Estado');
      row.append(badge(status),bar,el('strong',n+' / '+d.lines.length));distribution.append(row);
    }else distribution.append(el('p','Sem dados de linhas disponíveis.'));
    distribution.append(button('Abrir FlowGuard',()=>go('flow')));
    content.append(metrics,distribution,p,a);
  } else if (state.view === 'machines') {
    const p = panel('Máquinas da fábrica', 'Máquinas autorizadas para a tua conta.');
    const input = el('input'); input.type = 'search'; input.placeholder = 'Pesquisar por código ou nome'; input.setAttribute('aria-label', 'Pesquisar máquinas'); input.value = state.filter;
    const list = el('div'); const update = () => { const q = state.filter.toLowerCase(); list.replaceChildren(machineCards(d.machines.filter(m => (m.code + ' ' + m.name).toLowerCase().includes(q)))); };
    input.addEventListener('input', () => { state.filter = input.value; update(); }); p.append(input, list); update(); content.append(p);
  } else if (state.view === 'alerts') {
    const p = panel('Alertas de anomalia', 'Até 100 alertas recentes do FlowGuard. As horas são apresentadas em UTC.');
    const select = el('select'); select.setAttribute('aria-label','Filtrar gravidade');
    [['ALL','Todas as gravidades'],['CRITICAL','Críticos'],['WARNING','Avisos']].forEach(([v, label]) => { const o = el('option',label); o.value = v; select.append(o); }); select.value = state.severity;
    const list = el('div'); const update = () => list.replaceChildren(alertTable(d.alerts.filter(a=>state.severity==='ALL'||a.severity===state.severity)));
    select.addEventListener('change', () => { state.severity = select.value; update(); }); p.append(select, list); update(); content.append(p);
  } else if (state.view === 'shifts') {
    const p = panel('Eficiência por máquina', 'Turnos devolvidos pelo OEE-Sentinel nos últimos sete dias e no próximo dia.');
    const select = el('select'); select.setAttribute('aria-label','Seleccionar máquina');
    d.machines.forEach(m => { const o = el('option', m.code + ' · ' + m.name); o.value = m.code; select.append(o); });
    if (!d.machines.some(m => m.code === state.selected)) state.selected = d.machines[0]?.code || '';
    select.value = state.selected; select.addEventListener('change', () => { state.selected = select.value; state.shifts = null; loadShifts(); });
    p.append(select); const detail = el('div');
    if (state.shifts?.code === state.selected) {
      const shifts = state.shifts.rows.slice().sort((a,b) => new Date(b.window?.start) - new Date(a.window?.start));
      const latest = shifts[0];
      if (latest) { const k = el('div', undefined, 'kpi'); [['OEE',latest.oee],['Disponibilidade',latest.availability],['Desempenho',latest.performance],['Qualidade',latest.quality]].forEach(([label,v]) => { const item = el('div'); const bar=el('progress');bar.max=1;bar.value=v;bar.setAttribute('aria-label',label);item.append(el('span',label,'small'),el('strong',pct(v)),bar); k.append(item); }); detail.append(el('h3','Turno mais recente'), k); }
      if(shifts.length)detail.append(plot(shifts.slice().reverse().map(s=>({time:s.window.start,oee:s.oee*100})),[['oee','OEE por turno']],'%'));
      detail.append(table(['Início','Fim','OEE','Disponibilidade','Desempenho','Qualidade'], shifts.map(s => [date(s.window?.start),date(s.window?.end),pct(s.oee),pct(s.availability),pct(s.performance),pct(s.quality)])));
    } else detail.append(el('p', d.machines.length ? 'A carregar turnos…' : 'Sem máquinas autorizadas.', 'empty'));
    p.append(detail); content.append(p);
  } else {
    const p = panel('Alertas associados aos turnos', 'Últimos 100 eventos recebidos. A associação é temporal e não demonstra causalidade.');
    p.append(table(['Máquina','Alerta','Hora','Estado','Turno','OEE'], d.events.map(e => [e.correlation?.machineCode || lineMachine(e.alert.lineId), badge(e.alert.severity), date(e.alert.triggeredAt), badge(e.status), e.correlation?.shift ? date(e.correlation.shift.window?.start) : '—', pct(e.correlation?.shift?.oee)])));
    content.append(p);
  }
}
async function loadShifts() {
  if (!state.selected) state.selected = state.data?.machines[0]?.code || '';
  const code = state.selected; if (!code) return;
  try { const result = await api('machines/' + encodeURIComponent(code)); if (state.selected !== code) return;
    state.shifts = { code, rows: result.shifts }; if (state.view === 'shifts') render();
  } catch (e) { notice(e.message); if (state.view === 'shifts') { state.shifts = { code, rows: [] }; render(); } }
}
async function refresh() {
  if (state.busy) return; state.busy = true; $('refresh').disabled = true;
  try {
    state.data = await api('overview'); showApp();
    notice(state.data.flowguardAvailable ? '' : 'FlowGuard indisponível ou por configurar. Os dados OEE e as correlações continuam disponíveis.');
    $('updated').textContent = 'Atualizado às ' + new Date().toLocaleTimeString('pt-PT');
    render(); if (state.view === 'shifts') await loadShifts();
  } catch (e) { notice(e.message); if (!state.data) loginScreen(); }
  finally { state.busy = false; $('refresh').disabled = false; }
}
$('login-form').addEventListener('submit', async e => {
  e.preventDefault(); const submit = e.currentTarget.querySelector('button'); submit.disabled = true; $('login-error').hidden = true;
  try { await api('session', { method:'POST', headers:{ 'Content-Type':'application/json' }, body:JSON.stringify({ email:$('email').value, password:$('password').value }) }); $('password').value = ''; await refresh(); }
  catch (err) { $('login-error').textContent = err.message; $('login-error').hidden = false; }
  finally { submit.disabled = false; }
});
$('logout').addEventListener('click', async () => { try { await api('session', { method:'DELETE' }); loginScreen(); } catch (e) { notice(e.message); } });
document.querySelectorAll('[data-view]').forEach(b => b.addEventListener('click', () => go(b.dataset.view)));
$('refresh').addEventListener('click', refresh);
setInterval(() => { if (state.data && !document.querySelector('dialog') && !document.hidden && !['INPUT','SELECT','TEXTAREA'].includes(document.activeElement?.tagName)) refresh(); }, 30000);
fetch('/portal/api/info').then(r => r.json()).then(info => { state.demo=info.demo; if(info.demo || info.local){const label=$('demo-label');label.hidden=false;label.textContent=info.demo?'Demonstração · dados simulados':'Instalação local · dados de exemplo';$('content').before(Object.assign(label.cloneNode(true),{id:"environment-label"}));if(state.data)render();} }).catch(() => {});
refresh();
