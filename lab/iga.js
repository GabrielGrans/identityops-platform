(() => {
 const campaigns=[];
 if(!online){
  const tip=document.createElement('p');
  tip.textContent='Sessão temporária. Exporte as evidências antes de sair desta página. Para salvar campanhas, use Iniciar-IdentityOps.cmd.';
  $('igNew').before(tip);
 }
 function simulate(op,p){
  const now=new Date().toISOString();
  if(op==='create'){
   const name=p.name.trim();
   if(name.length<3||name.length>70)throw Error('Informe um nome de 3 a 70 caracteres.');
   campaigns.unshift({id:campaigns.length+1,name,started:now,finished:null,events:[],simulation:true,...__IGA_SCOPE__});
  }
  const c=p.id?campaigns.find(x=>x.id===p.id):campaigns[0];
  if(!c)return {campaigns:[]};
  if(op==='close'){
   if(c.users.some(u=>stage(u)!=='done'))throw Error('Conclua todas as revisões.');
   c.finished=now;
  }else if(op==='analyst'||op==='manager'){
   const u=c.users.find(x=>x.id===p.item);
   if(c.finished||!u||stage(u)!==op||!['Revogar','Manter'].includes(p.choice)||(u.blocked&&p.choice==='Manter'))throw Error('Decisão incompatível com a política.');
   const reason=p.reason.trim();
   if(reason.length<5||reason.length>300)throw Error('Justifique com 5 a 300 caracteres.');
   c.events.push({item:p.item,stage:op,choice:p.choice,reason,time:now});
  }
  return {...c,campaigns:campaigns.map(({id,name,finished})=>({id,name,closed:!!finished}))};
 }
 let pending='';
 function ask(message){
  if(online)return confirm(message);
  if(pending===message){pending='';return true}
  pending=message;
  notice.textContent=message+' Repita a ação para confirmar.';
  notice.scrollIntoView({block:'nearest'});
  return false;
 }
 let data=null,selected=null,busy=false;
 const ui=$('iga'),notice=$('igNotice');
 const format=t=>new Date(t).toLocaleString('pt-BR');
 const add=(parent,tag,text)=>{
  const el=document.createElement(tag);el.textContent=text;parent.append(el);return el;
 };
 const event=(key,stage)=>data.events.find(e=>e.item===key&&e.stage===stage);
 const stage=u=>event(u.id,'manager')?'done':event(u.id,'analyst')?'manager':'analyst';
 const labels={analyst:'Analista',manager:'Gestor',done:'Decidido'};
 const leave=()=>!$('igReason').value.trim()||ask('Descartar justificativa não registrada?');
 async function send(op,payload={}){
  if(busy)return;
  const warning=safetyWarning(payload.name||'',payload.reason||'');
  if(warning){notice.textContent=warning;notice.scrollIntoView({block:'nearest'});return}
  busy=true;ui.inert=true;notice.textContent='Salvando ou consultando a campanha…';
  try{
   let next;
   if(!online)next=simulate(op,payload);
   else{
   const res=await fetch('/iga/'+op,{method:'POST',headers:{'Content-Type':'application/json','X-Lab':'review'},body:JSON.stringify(payload),signal:AbortSignal.timeout(12000)});
   if(!res.ok)throw Error(res.status===409?'A etapa mudou. Clique em Atualizar para rever as decisões.':res.status===400?'Confira os campos e as restrições da política.':'Reabra o iniciador atualizado e tente de novo.');
   next=await res.json();
   }
   pending="";
   if(next.id!==data?.id)selected=null;
   data=next;
   if(op==='create')$('igName').value='';
   if(op==='manager')selected=data.users.find(u=>stage(u)!=='done')?.id||selected;
   notice.textContent=data.id?'':'Crie uma campanha para revisar cinco perfis fictícios.';
   render();
  }catch(e){
   notice.textContent=e.name==='Error'?e.message:'Falha na conexão. Confira o histórico antes de repetir.';
   if(data?.id)$('igSelect').value=data.id;
   notice.scrollIntoView({block:'nearest'});
  }finally{busy=false;ui.inert=false}
 }
 function metrics(){
  const final=data.events.filter(e=>e.stage==='manager');
  const waits=final.map(e=>Date.parse(e.time)-Date.parse(event(e.item,'analyst').time)).filter(n=>n>=0);
  const eligible=data.users.filter(u=>!u.blocked&&['Manter','Revogar'].includes(u.advice?.action)&&event(u.id,'manager'));
  const aligned=eligible.filter(u=>event(u.id,'manager').choice===u.advice.action).length;
  return {
   reviewed:data.events.filter(e=>e.stage==='analyst').length,
   pending:data.users.length-final.length,
   meanWaitSeconds:waits.length?Math.round(waits.reduce((a,b)=>a+b,0)/waits.length):null,
   aligned,comparable:eligible.length
  };
 }
 const docs=__POLICY_DOCS__;
 let currentDoc,caseDoc,revision=0;
 function casePolicy(u){
  const code=!u.active?'07':u.flags.includes('SOD-01')?'01':u.flags.includes('SOD-02')?'06':u.days>=90?'03':'08';
  return docs.find(d=>d.code==='IAM-'+code);
 }
 function lookup(q){
  const clean=q.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
    .replace(/sem (?:uso|utilizacao|acesso)|nao (?:usa|utiliza)/g,'sem_uso').replace(/sod[- ]?0/g,'sod0');
  const id=clean.match(/\biam[- ]?0[1-8]\b/g);
  if(id)return id.length===1?docs.find(d=>d.code.endsWith(id[0].slice(-2))):null;
  const terms=new Set(clean.split(/[^a-z0-9_]+/));
  const ranked=docs.map(doc=>({doc,score:doc.terms.split(' ').filter(t=>terms.has(t)).length}))
    .sort((a,b)=>b.score-a.score);
  return ranked[0].score>ranked[1].score?ranked[0].doc:null;
 }
 function displayDoc(doc){
  revision++;currentDoc=doc;
  $('policyTitle').textContent=doc?doc.code+' · '+doc.title:'Consulta sem fonte única';
  $('policyBody').textContent=doc?doc.body:'Especifique um tema, como pagamentos, desligamento ou inatividade.';
  $('policyStatus').textContent=doc?doc===caseDoc?'Fonte do caso selecionado':'Consulta independente · A recomendação do caso permanece igual.':'';
  $('policyGenerate').hidden=!online||!doc;
  $('policyGenerate').disabled=false;
  $('policyMode').textContent=online?'Busca local por termos. O modelo recebe apenas trechos da política selecionada.':'Consulta por termos, sem geração. Para usar o modelo local, abra o laboratório pelo iniciador Python.';
 }
 $('policyForm').onsubmit=e=>{e.preventDefault();const q=$('policyQuery').value,warning=safetyWarning(q);displayDoc(warning?null:lookup(q));if(warning)$('policyStatus').textContent=warning};
 $('policyReset').onclick=()=>{$('policyQuery').value='';displayDoc(caseDoc)};
 $('policyGenerate').onclick=async()=>{
  const doc=currentDoc,seq=revision;
  $('policyGenerate').disabled=true;
  $('policyStatus').textContent='Gerando orientação com o modelo local…';
  try{
   const res=await fetch('/policy/'+doc.code,{method:'POST',headers:{'X-Lab':'review'},signal:AbortSignal.timeout(70000)});
   if(!res.ok)throw Error();
   const result=await res.json();
   if(result.code!==doc.code)throw Error();
   if(seq===revision)$('policyStatus').textContent='Modelo local · '+doc.code+' — '+result.answer;
  }catch{
   if(seq===revision)$('policyStatus').textContent='Geração indisponível. Consulte o texto da política acima.';
  }finally{if(seq===revision)$('policyGenerate').disabled=false}
 };
 function showAdvice(u){
  caseDoc=casePolicy(u);$('policyQuery').value='';displayDoc(caseDoc);
  const panel=$('igAdvice'),a=u.advice;
  panel.replaceChildren();
  if(!a){panel.textContent='Campanha anterior à assistência por IA. Crie uma nova campanha para testar.';return}
  add(panel,'span','IA local · Apoio à decisão').className='tag';
  add(panel,'h3',a.action==='Revisar'?'Solicitar confirmação do gestor':a.action+' acesso');
  add(panel,'p',a.reason);
  const detail=add(panel,'details','');
  add(detail,'summary','Como a sugestão foi calculada');
  add(detail,'p','O modelo k-NN compara o estado da conta, conflitos de funções e dias sem uso com exemplos fictícios. Votos dos três mais próximos: '+Object.entries(a.votes).map(([k,v])=>k+' ('+v+')').join(', ')+'.');
  add(detail,'small','Previsão: '+a.prediction+'. A política prevalece sobre o modelo. A decisão e a justificativa são humanas.');
 }
 function render(){
  $('igBody').hidden=$('igSelect').hidden=!data.id;
  if(!data.id)return;
  const users=data.users;
  selected=selected||users.find(u=>stage(u)!=='done')?.id||users[0].id;
  $('igSelect').replaceChildren(...data.campaigns.map(c=>new Option('#'+c.id+' · '+c.name+(c.closed?' · Encerrada':''),c.id)));
  $('igSelect').value=data.id;
  const done=users.filter(u=>stage(u)==='done').length;
  const stats=$('igStats');stats.replaceChildren();
  for(const [label,value] of [['Acessos',users.length],['Conflitos SoD',users.filter(u=>u.flags.some(f=>f.startsWith('SOD-'))).length],['Aguardando gestor',users.filter(u=>stage(u)==='manager').length],['Decisões finais',done+'/'+users.length]]){
   add(add(stats,'div',label),'strong',value);
  }
  $('igStage').textContent=data.finished?'Campanha encerrada':done===users.length?'Pronta para encerramento':'Em andamento';
  $('igDate').textContent='Início '+format(data.started)+(data.finished?' · Fim '+format(data.finished):'');
  $('igProgress').max=users.length;$('igProgress').value=done;
  $('igClose').disabled=!!data.finished||done!==users.length;
  $('igMatrix').replaceChildren();
  for(const pair of data.matrix)add($('igMatrix'),'div',pair[0]+' · '+pair[1]+' × '+pair[2]);
  $('igList').replaceChildren();
  for(const u of users){
   const btn=add($('igList'),'button',u.name+' · '+u.area);
   btn.setAttribute('aria-pressed',String(selected===u.id));
   add(btn,'small',u.risk+' · '+(stage(u)==='done'?'✓ '+event(u.id,'manager').choice:'Pendente · '+labels[stage(u)]));
   btn.onclick=()=>{if(selected!==u.id&&leave()){selected=u.id;render()}};
  }
  const u=users.find(item=>item.id===selected),role=stage(u);
  $('igRole').textContent=labels[role];$('igPerson').textContent=u.name+' · '+u.id;
  const ev=$('igEvidence');ev.replaceChildren();
  add(ev,'strong','Acesso em revisão: '+u.grant);
  add(ev,'p',(u.active?'Conta habilitada':'Conta desabilitada')+' · Último uso há '+u.days+' dias');
  if(u.other.length)add(ev,'p','Outro acesso ativo: '+u.other.join(', '));
  const box=add(ev,'div',u.risk+' · '+(u.flags.join(' · ')||'Sem alerta nas regras avaliadas'));
  box.className='note'+(u.blocked?' warn':'');
  add(box,'p',u.blocked?'Manutenção bloqueada pela política da campanha.':u.days>=90?'Confirme com o gestor se o acesso ainda é necessário.':'Verifique a necessidade do perfil para a função.');
  showAdvice(u);
  const m=metrics(),container=$('igMetrics');
  container.replaceChildren();
  const seconds=m.meanWaitSeconds;
  const elapsed=seconds===null?'—':seconds<60?seconds+' s':Math.floor(seconds/60)+' min '+seconds%60+' s';
  for(const [name,value] of [['Pareceres registrados',m.reviewed],['Sem decisão final',m.pending],['Espera média',elapsed],['Concordância com IA',m.comparable?m.aligned+' de '+m.comparable:'—']])
   add(add(container,'div',name),'strong',value);
  $('igPrior').replaceChildren();
  for(const step of ['analyst','manager']){
   const e=event(u.id,step);
   if(e)add($('igPrior'),'p',labels[step]+' · '+e.choice+' — '+e.reason);
  }
  $('igForm').hidden=role==='done'||!!data.finished;
  $('igChoice').replaceChildren(new Option('Selecione…',''),new Option('Revogar','Revogar'));
  if(!u.blocked)$('igChoice').add(new Option('Manter','Manter'));
  $('igReason').value='';
  $('igSubmit').textContent=role==='analyst'?'Registrar parecer':'Confirmar decisão do gestor';
  $('igInfo').textContent=role==='done'?'Decisão registrada para simulação. Nenhuma ação executada.':role==='manager'?'O gestor pode confirmar ou alterar a proposta dentro da política.':'O parecer seguirá para revisão do gestor.';
  $('igEvents').replaceChildren();
  for(const e of [...data.events].reverse()){
   const item=add($('igEvents'),'article','');
   add(item,'strong',e.item+' · '+labels[e.stage]+' · '+e.choice);
   add(item,'small',' · '+format(e.time));add(item,'p',e.reason);
  }
 }
 $('enterIGA').hidden=false;
 if(location.hash==='#iga')send('state').then(()=>{$('demo').hidden=true;ui.hidden=false});
 $('enterIGA').onclick=()=>{$('demo').hidden=true;ui.hidden=false;send('state')};
 $('igBack').onclick=()=>{if(leave()){$('igReason').value='';ui.hidden=true;$('demo').hidden=false}};
 $('igNew').onsubmit=e=>{e.preventDefault();if(leave())send('create',{name:$('igName').value})};
 $('igSelect').onchange=e=>{if(leave())send('state',{id:Number(e.target.value)});else e.target.value=data.id};
 $('igUpdate').onclick=()=>{if(leave())send('state',data?.id?{id:data.id}:{})};
 $('igForm').onsubmit=e=>{
  e.preventDefault();
  const role=stage(data.users.find(u=>u.id===selected));
  if(role==='done')return;
  send(role,{id:data.id,item:selected,reason:$('igReason').value,choice:$('igChoice').value});
 };
 $('igClose').onclick=()=>{if(ask('Encerrar a campanha e manter o histórico em modo de leitura?'))send('close',{id:data.id})};
 $('igExport').onclick=()=>{
  const {campaigns,...report}=data;
  report.metrics=metrics();
  report.referencePolicies=report.users.map(u=>({item:u.id,referenceAtExport:casePolicy(u).code}));
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:'application/json'}));
  a.download='IdentityOps-IGA-'+data.id+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
 };
})();
