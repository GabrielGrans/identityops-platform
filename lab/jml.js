(()=>{
 const plans=__JML_PLANS__, root=$('jml');
 let history=[],current=null,busy=false;
 function add(parent,tag,value){
  const el=document.createElement(tag);el.textContent=value;parent.append(el);return el;
 }
 function offline(op,p){
  const time=new Date().toISOString();
  if(op==='start'){
   const plan=plans.find(x=>x.kind===p.kind);
   history.unshift({id:crypto.randomUUID(),simulation:true,plan,started:time,decision:null});
  }
  if(op==='decide'){
   const plan=current.plan,ok=p.choice==='Aprovar';
   if(current.decision||!['Aprovar','Recusar'].includes(p.choice)||(ok&&plan.conflicts.length))throw Error();
   current.decision={role:'Gestor simulado',time,choice:p.choice,reason:p.reason,account:ok?plan.targetAccount:plan.currentAccount,access:ok?plan.after:plan.before};
  }
  return {history,selected:op==='decide'?p.id:history[0]?.id};
 }
 async function send(op,p={}){
  if(busy)return;
  busy=true;root.inert=true;
  try{
   let data;
   if(online){
    const res=await fetch('/jml/'+op,{method:'POST',headers:{'X-Lab':'review','Content-Type':'application/json'},body:JSON.stringify(p),signal:AbortSignal.timeout(9000)});
    if(!res.ok)throw Error(String(res.status));
    data=await res.json();
   }else data=offline(op,p);
   history=data.history;
   render(data.selected||history[0]?.id);
  }catch(e){
   $('jlStatus').textContent=e.message==='409'?'Esta decisão já foi registrada. Volte ao laboratório e reabra o ciclo de vida.':'Não foi possível confirmar a operação. Confira o histórico no iniciador atualizado.';
  }finally{busy=false;root.inert=false}
 }
 const fmt=t=>new Date(t).toLocaleString('pt-BR');
 function render(id){
  current=history.find(x=>x.id===id);
  $('jlStatus').textContent=online?'Histórico local em SQLite · Papéis simulados':'Histórico temporário · Exporte antes de sair da página';
  $('jlPanel').hidden=$('jlList').hidden=$('jlExport').hidden=!current;
  if(!current)return;
  $('jlList').replaceChildren(...history.map(item=>new Option(item.plan.name+' · '+fmt(item.started)+' · '+(item.decision?.choice||'Pendente'),item.id)));
  $('jlList').value=id;
  const {plan:p,decision:d}=current;
  $('jlPerson').textContent=p.name+' · '+p.label;
  $('jlState').textContent=d?(d.choice==='Aprovar'?'Aprovado na simulação':'Recusado'):'Aguardando gestor';
  $('jlTransition').textContent='Proposta: '+p.origin+' → '+p.destination+' · Conta: '+p.currentAccount+' → '+p.targetAccount;
  $('jlDelta').replaceChildren();
  for(const [title,list] of [['Conceder',p.grant],['Manter',p.keep],['Remover',p.remove]]){
   const cell=add($('jlDelta'),'div','');add(cell,'strong',title);add(cell,'span',list.join(', ')||'Nenhum');
  }
  $('jlAgent').replaceChildren();
  add($('jlAgent'),'strong','Agente IAM · '+p.category+' · '+p.agent.risk);
  add($('jlAgent'),'p',p.agent.evidence+' '+p.agent.proposal+' · '+p.agent.owner);
  add($('jlAgent'),'small',p.agent.source+' · '+p.agent.policy);
  add($('jlAgent'),'small',p.conflicts.length?'Conflito: '+p.conflicts.join(', '):'Sem conflito na matriz SoD simulada.');
  if(p.kind==='Mover')add($('jlAgent'),'small','A mudança de área motiva a troca de perfil. Inatividade isolada não remove permissões.');
  $('jlForm').hidden=!!d;$('jlForm').reset();$('jlChoice').options[1].disabled=!!p.conflicts.length;
  $('jlAudit').replaceChildren();$('jlResult').replaceChildren();
  add($('jlAudit'),'p',fmt(current.started)+' · '+p.ticket+' · Plano gerado pelo agente · '+p.agent.source);
  if(d){
   add($('jlResult'),'strong','Resultado simulado · Conta: '+d.account+' · Acessos: '+(d.access.join(', ')||'Nenhum'));
   if(p.kind==='Leaver'&&d.choice==='Recusar')add($('jlResult'),'p','Risco crítico pendente. Encaminhe a exceção para revisão urgente.');
   add($('jlAudit'),'p',fmt(d.time)+' · '+d.role+' · '+d.choice+' — '+d.reason);
  }
 }
 for(const plan of plans){
  const button=add($('jlPaths'),'button',plan.label);
  add(button,'small',plan.kind+' · '+plan.name);
  button.onclick=()=>send('start',{kind:plan.kind});
 }
 $('jlForm').onsubmit=e=>{
  e.preventDefault();
  const reason=$('jlReason').value.trim();
  const warning=safetyWarning(reason);
  if(warning){$('jlStatus').textContent=warning;return}
  if(reason.length<5){$('jlStatus').textContent='Justifique com pelo menos cinco caracteres.';return}
  send('decide',{id:current.id,choice:$('jlChoice').value,reason});
 };
 $('jlList').onchange=e=>render(e.target.value);
 $('jlExport').onclick=()=>{
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([JSON.stringify(current,null,2)],{type:'application/json'}));
  a.download='IdentityOps-JML-'+current.id+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500);
 };
 $('jlBack').onclick=()=>{root.hidden=true;$('demo').hidden=false};
 $('enterJML').onclick=()=>{$('demo').hidden=true;root.hidden=false;send('state')};
 if(location.hash==='#jml')$('enterJML').click();
})();
