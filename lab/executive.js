const detector=__DETECTOR__;
function executiveReport(){
 const waits=log.filter(r=>r.agent).map(r=>Date.parse(r.time)-Date.parse(r.agent.routedAt)).filter(v=>v>=0);
 const tickets=cases.map(c=>({id:c.id,name:c.name,...detector.results[c.id],policyRisk:check(c)[0],
  reviewed:log.some(r=>r.id===c.id),routed:!!routes[c.id]})).sort((a,b)=>b.score-a.score);
 const alerts=tickets.filter(t=>t.flagged);
 return {cycle,generatedAt:new Date().toISOString(),detector,tickets,metrics:{
  alerts:alerts.length,pendingAlerts:alerts.filter(t=>!t.reviewed).length,
  routed:Object.keys(routes).length,awaitingReview:routePending().length,
  reviewed:log.length,total:tickets.length,timed:waits.length,
  meanElapsedMs:waits.length?Math.round(waits.reduce((a,b)=>a+b,0)/waits.length):null}};
}
function renderExecutive(){
 const {tickets,metrics:m}=executiveReport();
 const el=(parent,tag,txt)=>{const node=document.createElement(tag);node.textContent=txt;parent.append(node);return node};
 $('signalCount').textContent=' · '+m.pendingAlerts+' de '+m.alerts+' alertas sem parecer';
 const stats=$('execStats');stats.replaceChildren();
 const ms=m.meanElapsedMs;
 const duration=ms===null?'—':ms<1000?'< 1 s':ms<60000?Math.floor(ms/1000)+' s':Math.floor(ms/60000)+' min '+Math.floor(ms%60000/1000)+' s';
 for(const [label,value] of [['Triados pelo agente',m.routed+' de '+m.total],['Na fila humana',m.awaitingReview],['Alertas com parecer',m.alerts-m.pendingAlerts+' de '+m.alerts],['Tempo médio',duration]])
  el(el(stats,'div',label),'strong',value);
 $('execTime').textContent='Tempo entre encaminhamento e parecer, incluindo espera. Amostra de '+m.timed+' chamado(s) nesta rodada. Pareceres sem encaminhamento ficam fora da média.';
 $('method').textContent='O modelo k-NN compara cada semana com '+detector.samples+' semanas fictícias. O índice é a distância média aos três exemplos mais próximos após ajuste de escala. O limite de '+detector.threshold.toFixed(2)+' é o percentil 95 da referência, excluindo cada exemplo da própria comparação. O índice não é uma probabilidade.';
 const list=$('signals');list.replaceChildren();
 for(const t of tickets.filter(x=>x.flagged)){
  const card=el(list,'article','');
  el(card,'strong',t.name+' · '+t.id);
  el(card,'p','Índice '+t.score.toFixed(2)+' · Limite '+detector.threshold.toFixed(2)+(t.reviewed?' · Com parecer':' · Sem parecer'));
  detector.features.forEach((label,i)=>{
   const row=el(card,'div','');row.className='signal';
   el(row,'small',label);el(row,'strong',t.observed[i]+' / '+detector.baseline[i].toLocaleString('pt-BR'));
   const bar=el(card,'progress','');bar.max=Math.max(1,...tickets.map(x=>x.observed[i]));bar.value=t.observed[i];
   bar.setAttribute('aria-label',label+' em relação ao maior valor da rodada');
  });
  const button=el(card,'button',t.reviewed?'Ver parecer':'Revisar chamado');
  button.onclick=()=>{
   const target=cases.findIndex(c=>c.id===t.id);
   if(index!==target)$('queue').children[target].click();
   $('person').focus();$('person').scrollIntoView({block:'start'});
  };
 }
 if(!list.children.length)el(list,'p','Nenhum índice acima do limite.');
}
$('execExport').onclick=()=>{
 const file=document.createElement('a');
 file.href=URL.createObjectURL(new Blob([JSON.stringify(executiveReport(),null,2)],{type:'application/json'}));
 file.download='IdentityOps-painel-'+cycle+'.json';file.click();setTimeout(()=>URL.revokeObjectURL(file.href),2000);
};
