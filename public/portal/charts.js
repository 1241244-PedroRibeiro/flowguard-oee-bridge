function plot(rows, series, unit, limits = []) {
  const box = el('figure', undefined, 'plot');
  const legend = el('figcaption', undefined, 'toolbar');
  const canvas = el('canvas');
  canvas.setAttribute('role','img');
  canvas.setAttribute('aria-label',series.map(s=>s[1]).join(', ')+' · '+unit);
  box.append(legend,canvas);
  const values = rows.flatMap(r=>series.map(([key])=>r[key])).filter(Number.isFinite);
  if (!values.length) return el('p','Sem medições disponíveis para este período.','empty');
  const lo = Math.min(0,...values,...limits.map(l=>l[0]));
  const hi = Math.max(unit==='%'?100:0,...values,...limits.map(l=>l[0])) || 1;
  const fmt = n=>n.toLocaleString('pt-PT',{maximumFractionDigits:3});
  const keys = [...series,...limits];
  keys.forEach(([,label],i)=>legend.append(el('span',label,'key key'+i)));
  const detail = el('p','Selecione um ponto para consultar os valores.','muted');
  box.append(detail);
  function draw(index) {
    const w=canvas.clientWidth,h=240;
    if(!w)return;
    canvas.width=w*2;canvas.height=h*2;
    const c=canvas.getContext('2d');c.scale(2,2);
    const x=i=>rows.length===1?w/2:58+(w-74)*i/(rows.length-1);
    const y=n=>204-180*(n-lo)/(hi-lo);
    c.font='12px Segoe UI';c.fillStyle='#455f70';
    for(let i=0;i<=4;i++){
      const n=lo+(hi-lo)*i/4;
      c.fillText(fmt(n),0,y(n)+4,52);c.fillStyle='#dbe6eb';c.fillRect(56,y(n),w-68,1);c.fillStyle='#455f70';
    }
    c.fillText(date(rows[0].time),0,232,w/2-4);
    if(rows.length>1){c.textAlign='right';c.fillText(date(rows.at(-1).time),w,232,w/2-4);}
    keys.forEach(([key],j)=>{
      c.strokeStyle=c.fillStyle=getComputedStyle(legend.children[j]).color;
      c.lineWidth=2.5;c.beginPath();c.setLineDash(j>=series.length?[6,5]:[]);
      if(j>=series.length){c.moveTo(56,y(key));c.lineTo(w-12,y(key));}
      else rows.forEach((r,i)=>{if(Number.isFinite(r[key]))c.lineTo(x(i),y(r[key]));});
      c.stroke();
      if(j<series.length && Number.isFinite(rows[index][key])){
        c.beginPath();c.arc(x(index),y(rows[index][key]),4,0,Math.PI*2);c.fill();
      }
    });
    detail.textContent=[date(rows[index].time),...series.map(([key,label])=>label+' '+(Number.isFinite(rows[index][key])?fmt(rows[index][key])+' '+unit:'—'))].join(' · ');
  }
  canvas.onpointermove=e=>draw(Math.max(0,Math.min(rows.length-1,Math.round((e.offsetX-58)/Math.max(1,canvas.clientWidth-74)*(rows.length-1)))));
  const observer=new ResizeObserver(()=>{if(canvas.isConnected)draw(rows.length-1);else observer.disconnect();});
  observer.observe(canvas);
  return box;
}
function choose(label, options, current, onChange){
  const field=el('label',label,'field'), select=el('select');
  for(const [id,title] of options)select.add(new Option(title,id,false,id===current));
  select.onchange=()=>onChange(select.value);field.append(select);return field;
}
function flowView(d,content){
  const p=panel('Condição dos equipamentos','Leituras recentes por ordem de recolha. O FlowGuard avalia a média móvel face aos limites configurados.');
  content.append(p);
  if(!d.lines.length){p.append(el('p',d.flowguardAvailable?'Sem linhas associadas às suas máquinas.':'FlowGuard indisponível.','notice'));return;}
  const line=d.lines.find(l=>l.id===state.line)||d.lines[0];
  state.line=line.id;
  const controls=el('div',undefined,'toolbar');
  controls.append(choose('Máquina e linha',d.lines.map(l=>[l.id,lineMachine(l.id)+' · '+l.name]),line.id,id=>{state.line=id;state.sensor='';render();}));
  p.append(controls,badge(line.operationalStatus));
  const body=el('div','A consultar sensores…','sensor-body');p.append(body);
  const history=panel('Histórico de anomalias','Alertas desta linha entre os 100 mais recentes.');
  history.append(alertTable(d.alerts.filter(a=>a.lineId===line.id)));content.append(history);
  api('lines/'+encodeURIComponent(line.id)+'/sensors?sensor='+encodeURIComponent(state.sensor||'')).then(data=>{
    if(!body.isConnected)return;
    body.replaceChildren();
    if(!data.sensors.length){body.textContent='Sem sensores disponíveis nesta linha.';return;}
    const types={MOTOR_VIBRATION:'Vibração do motor',BEARING_TEMPERATURE:'Temperatura do rolamento',BELT_VELOCITY:'Velocidade da correia',OPTICAL_COUNTER:'Contador ótico'};
    controls.append(choose('Sensor',data.sensors.map(s=>[s.id,(types[s.sensorType]||s.sensorType)+' · '+s.serialNumber]),data.selected,id=>{state.sensor=id;render();}));
    const sensor=data.sensors.find(s=>s.id===data.selected);
    if(!sensor){body.textContent='Volte a selecionar o sensor.';return;}
    const rows=data.readings.map(r=>({...r,time:r.recordedAt})).sort((a,b)=>Date.parse(a.time)-Date.parse(b.time));
    const rule=sensor.thresholdRule, last=rows.at(-1), unit=last?.unit||rule?.unit||'';
    const limits=rule && rule.unit===unit?[[rule.warningLimit,'Aviso ≥ '+rule.warningLimit+' '+unit],[rule.criticalLimit,'Crítico ≥ '+rule.criticalLimit+' '+unit]].filter(l=>Number.isFinite(l[0])):[];
    if(!sensor.isActive)body.append(el('p','Sensor inativo · histórico de leituras','notice'));
    body.append(lifeCard(data.remainingLife));
    if(!last){body.append(el('p','Ainda não existem leituras deste sensor.','empty'));return;}
    body.append(el('h3','Última leitura · '+last.rawValue+' '+unit),el('p',date(last.time)+' · Média móvel de '+last.windowSampleCount+' amostras','muted'));
    if(rows.length===1)body.append(el('p','Só existe uma leitura. São necessárias mais amostras para ver a evolução.','notice'));
    body.append(plot(rows,[['rawValue','Leitura'],['movingAverage','Média móvel']],unit,limits));
    const details=el('details');details.append(el('summary','Consultar leituras ('+rows.length+')'),table(['Hora','Leitura','Média','Mediana'],rows.reverse().map(r=>[date(r.time),r.rawValue+' '+r.unit,r.movingAverage,r.movingMedian])));body.append(details);
  }).catch(()=>{body.textContent='Não foi possível consultar os sensores. Tente atualizar.';});
}
function alertTable(alerts){
  return table(['Máquina','Gravidade','Estado','Hora','Descrição','Ação'],alerts.map(a=>[lineMachine(a.lineId),badge(a.severity),badge(a.status),date(a.triggeredAt),a.message,
    state.demo===false && ['OPEN','ACKNOWLEDGED'].includes(a.status)?button(a.status==='OPEN'?'Reconhecer':'Resolver',()=>alertDialog(a)):'—']));
}
function alertDialog(a){
  const ack=a.status==='OPEN', dialog=el('dialog'), form=el('form');
  form.append(el('h2',ack?'Reconhecer alerta':'Resolver alerta'),el('p',lineMachine(a.lineId)+' · '+a.message),el('p','Confirme com a sua conta pessoal FlowGuard. A resolução exige perfil de engenharia ou administração.','muted'));
  for(const [name,title,type] of [['email','Email FlowGuard','email'],['password','Palavra-passe','password'],...(ack?[['diagnosticNote','Nota de diagnóstico','text']]:[])]){
    const label=el('label',title,'field'),input=el('input');input.type=type;input.name=name;input.required=true;
    if(name==='diagnosticNote'){input.minLength=3;input.maxLength=500;}
    label.append(input);form.append(label);
  }
  const msg=el('p',undefined,'error');msg.hidden=true;
  const confirm=el('button',ack?'Confirmar reconhecimento':'Confirmar resolução','primary');
  form.append(msg,confirm,button('Cancelar',()=>dialog.close()));
  form.onsubmit=async e=>{
    e.preventDefault();confirm.disabled=true;
    const body=JSON.stringify({...Object.fromEntries(new FormData(form)),action:ack?'acknowledge':'resolve'});
    form.elements.password.value='';
    try{await api('alerts/'+encodeURIComponent(a.id),{method:'POST',headers:{'Content-Type':'application/json'},body});dialog.close();await refresh();}
    catch{msg.hidden=false;msg.textContent='Ação não confirmada. Verifique a conta, as permissões e o estado atual do alerta.';}
    finally{confirm.disabled=false;}
  };
  dialog.onclose=()=>dialog.remove();dialog.append(form);document.body.append(dialog);dialog.showModal();
}

function lifeCard(result){
  const card=el('section',undefined,'life-card');
  card.append(el('p','Manutenção · Vida útil restante','eyebrow'));
  const reasons={
    unconfigured:'Falta definir o critério de fim de vida deste sensor com a equipa de manutenção.',
    sparse:'Histórico insuficiente ou descontínuo. São necessárias pelo menos 20 leituras distintas e o período mínimo definido.',
    inactive:'Sensor inativo. Previsão suspensa.',
    invalid:'Verifique as unidades, os valores e as datas das leituras.',
    stale:'É necessária uma leitura atual para atualizar a previsão.',
    unstable:'A tendência não mostra degradação crescente consistente.',
    horizon:'A projeção ultrapassa o horizonte de previsão permitido.',
    reached:'A última leitura atingiu o limite definido. Acione o procedimento de manutenção da instalação.'
  };
  if(result?.component)card.append(el('h3',result.component+' · Limite de fim de vida '+result.limit+' '+result.unit));
  if(result?.status==='estimated'){
    const duration=h=>h<1?Math.max(1,Math.round(h*60))+' min':h.toLocaleString('pt-PT',{maximumFractionDigits:1})+' h';
    card.append(el('strong','≈ '+duration(result.hours)+' até ao limite','life-value'));
    const metrics=el('div',undefined,'kpi');
    for(const [name,value] of [['Amostras',result.count],['Histórico',duration(result.span)],['Tendência','+'+Number(result.rate.toPrecision(3))+' '+result.unit+'/h'],['Ajuste linear (R²)',result.r2.toFixed(2)]]){
      const item=el('div');item.append(el('span',name,'small'),el('strong',value));metrics.append(item);
    }
    card.append(metrics,el('p','Estimativa linear para este componente se a tendência se mantiver. O ajuste não indica a probabilidade de avaria. Confirme com a manutenção antes de decidir uma intervenção.','muted'));
  }else card.append(el('p',reasons[result?.status]||'Previsão indisponível.',result?.status==='reached'?'notice':'muted'));
  return card;
}
