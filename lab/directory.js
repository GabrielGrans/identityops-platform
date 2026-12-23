(() => {
 const view=$('directory'),main=$('demo'),output=$('directoryOutput');
 let session='',snapshot=null,timer,version=0;
 const api=async(op,body={})=>{
  const res=await fetch('/directory/'+op,{method:'POST',headers:{'Content-Type':'application/json','X-Lab':'review','X-Session':session},body:JSON.stringify(body),signal:AbortSignal.timeout(145000)});
  if(!res.ok)throw Error(String(res.status));
  return res.json();
 };
 const status=msg=>{$('dirStatus').textContent=msg};
 let recommendation='';
 function overview(){
  const s=snapshot;
  const total=s.users.length+' contas · '+s.groups.length+' grupos de segurança · '+s.pairs.length+' vínculos diretos';
  const period='Coleta: '+new Date(s.at).toLocaleString('pt-BR');
  const comparison=s.comparable?'Comparação com '+new Date(s.previous).toLocaleString('pt-BR'):s.previous?'Comparação suspensa por cobertura incompleta.':'Primeira coleta. Atualize para comparar alterações.';
  return [period,total,comparison];
 }
 function resetPanel(){
  recommendation='';
  $('riskPanel').hidden=true;
  $('riskCards').replaceChildren();$('riskNote').textContent='';$('riskMeta').textContent='';
  $('riskAI').disabled=false;$('report').disabled=false;
 }
 function renderPanel(){
  resetPanel();
  if(!snapshot?.checks)return;
  $('riskPanel').hidden=false;
  $('riskMeta').textContent=overview().join(' · ');
  const queries=['Contas desabilitadas com vínculos','Estado desconhecido',null,'Entradas observadas','Saídas observadas','Habilitadas sem grupo'];
  snapshot.checks.forEach((item,i)=>{
   const card=document.createElement('div');
   const n=document.createElement('strong');n.textContent=item.count??'—';
   const label=document.createElement('div');label.textContent=item.label;
   card.append(n,label);
   if(item.count){
    n.style.color=i===0?'#ffac84':'#73d6ff';
    const desc=document.createElement('small');desc.textContent=item.action;card.append(desc);
    if(queries[i]){
     const link=document.createElement('button');link.type='button';link.textContent='Ver evidência ↓';
     link.onclick=()=>{$('lookup').value=queries[i];answer(queries[i]);output.scrollIntoView({block:'nearest'})};
     card.append(link);
    }
   }
   $('riskCards').append(card);
  });
  if(!snapshot.checks.some(c=>c.count)){
   $('riskAI').disabled=true;
   recommendation='Nenhum indicador disponível exige triagem neste recorte. O modelo não foi acionado.';
  }
  $('riskNote').textContent=recommendation||'O Qwen local recebe apenas indicadores agregados e opções de revisão. A decisão cabe ao analista.';
 }
 $('riskAI').onclick=async()=>{
  const s=snapshot,context=version;
  $('riskAI').disabled=true;$('refreshDir').disabled=true;$('report').disabled=true;
  $('riskNote').textContent='Consultando o modelo local…';
  try{
   const result=await api('risk',{at:s.at});
   if(context!==version||snapshot!==s)return;
   const item=s.checks[result.choice];
   recommendation=result.mode==='qwen'&&item?.count?
    'Qwen local · Sugestão para revisão: '+item.label+' ('+item.count+'). '+item.action:
    'Sem seleção validada pelo modelo. Avalie os indicadores manualmente.';
  }catch(e){
   if(context!==version)return;
   if(e.message==='403'){close();return}
   recommendation='Não foi possível consultar o modelo. Os indicadores continuam disponíveis para revisão manual.';
  }finally{
   if(context===version&&snapshot===s){
    $('riskNote').textContent=recommendation;
    $('riskAI').disabled=false;$('refreshDir').disabled=false;$('report').disabled=false;
   }
  }
 };
 $('report').onclick=()=>{
  if(!snapshot)return;
  const doc=document.implementation.createHTMLDocument('IdentityOps | Relatório de revisão');
  doc.documentElement.lang='pt-BR';
  const meta=doc.createElement('meta');meta.setAttribute('charset','utf-8');doc.head.prepend(meta);
  const css=doc.createElement('style');css.textContent='body{max-width:850px;margin:35px auto;padding:0 25px;color:#192e48;font:15px/1.5 Segoe UI,Arial}h1{font-size:26px}h2{color:#06588a;font-size:17px}h3{margin:0;font-size:15px}article{padding:10px 0;border-top:1px solid #cedaea;break-inside:avoid}p{margin:4px 0}aside{background:#eaf6fc;padding:12px;margin:16px 0}footer{margin-top:20px;color:#485a72}@media print{body{font-size:11pt;margin:0}}';doc.head.append(css);
  function add(tag,text,parent=doc.body){
   const el=doc.createElement(tag);el.textContent=text;parent.append(el);return el;
  }
  add('h2','IdentityOps   /   Microsoft Entra ID');
  add('h1','Relatório de revisão de acessos');
  overview().forEach(s=>add('p',s));
  add('aside',recommendation||'Modelo não consultado. Indicadores calculados por regras.');
  add('h2','Indicadores e próximos passos');
  for(const item of snapshot.checks){
   const block=add('article','');
   add('h3',item.label+' — '+(item.count??'Sem comparação'),block);
   if(item.count)add('p',item.level+' · '+item.action,block);
  }
  add('footer','Uso interno. Somente associações diretas visíveis de usuários em grupos de segurança. Os indicadores podem se sobrepor. Não comprovam acesso efetivo, desligamento ou incidente. A IA seleciona uma orientação predefinida entre as elegíveis. Nenhum acesso foi alterado.');
  const url=URL.createObjectURL(new Blob(['<!doctype html>',doc.documentElement.outerHTML],{type:'text/html;charset=utf-8'}));
  const a=document.createElement('a');a.href=url;a.download='IdentityOps-Revisao-'+snapshot.at.slice(0,19).replaceAll(':','-')+'Z.html';a.click();setTimeout(()=>URL.revokeObjectURL(url),5000);
 };

 function close(){
  resetPanel();
  if(session)api('lock').catch(()=>{});
  clearTimeout(timer);version++;session='';snapshot=null;
  output.replaceChildren();$('pin').value='';$('lookup').value='';
  $('results').hidden=true;$('unlock').hidden=false;$('unlock').inert=false;
  $('refreshDir').disabled=false;view.hidden=true;main.hidden=false;status('');
 }
 $('enterDir').hidden=!online;
 $('enterDir').onclick=()=>{main.hidden=true;view.hidden=false;$('pin').focus()};
 $('exitDir').onclick=close;
 window.addEventListener('pagehide',close);
 function row(title,detail,term){
  const block=document.createElement('div');block.className='note';
  const head=document.createElement('strong');head.textContent=title;
  const sub=document.createElement('p');sub.textContent=detail;
  block.append(head,sub);
  if(term){
   const b=document.createElement('button');b.textContent='Consultar vínculos';
   b.onclick=()=>{$('lookup').value=term;answer(term)};block.append(b);
  }
  output.append(block);
 }
 function answer(input){
  if(!snapshot)return;
  const q=normalizeText(input),{users,groups,pairs,added,removed,previous,comparable}=snapshot;
  output.replaceChildren();
  const user=u=>row(u.id,(u.enabled===null?'Estado desconhecido':u.enabled?'Conta habilitada':'Conta desabilitada')+' · Grupos de segurança diretos: '+(pairs.filter(([id])=>id===u.id).map(x=>x[1]).join(', ')||'nenhum observado'),u.id);
  const group=g=>row(g,'Membros diretos observados: '+(pairs.filter(x=>x[1]===g).map(x=>x[0]).join(', ')||'nenhum'),g);
  const id=users.find(u=>q.includes(normalizeText(u.id)));
  const gid=groups.find(g=>q.includes(normalizeText(g)));
  if(/revogue|conceda|exclua|remova|bloqueie|aprove/.test(q))return row('Somente leitura','Nenhuma alteração foi realizada.');
  if(id)return user(id);
  if(gid)return group(gid);
  if(/\b[ug] [a-f0-9]+\b/.test(q))return row('Código não encontrado','Use um código desta consulta.');
  if(q==='estado desconhecido'){
   const list=users.filter(u=>u.enabled===null);list.slice(0,50).forEach(user);
   if(!list.length)row('Estado desconhecido','Nenhuma conta encontrada.');return;
  }
  if(/entrada|saida|mud|alter|entrou|saiu|difer|adicion|remov/.test(q)){
   if(!previous)return row('Primeira coleta','Clique em Atualizar coleta para comparar duas leituras.');
   if(!comparable)return row('Comparação suspensa','Há vínculos incompletos em pelo menos uma coleta.');
   row('Mudanças observadas desde '+new Date(previous).toLocaleString('pt-BR'),added.length+' entradas e '+removed.length+' saídas de grupos. A comparação não identifica o autor nem a causa.');
   for(const [key,items] of [['Entrada',added],['Saída',removed]])if(!(q.includes('entrada')&&key==='Saída'||q.includes('saida')&&key==='Entrada'))for(const pair of items.slice(0,50))row(key,pair.join(' → '));
   return;
  }
  if(/resumo|quant|total/.test(q))return row('Resumo do diretório',users.length+' contas, '+groups.length+' grupos de segurança e '+pairs.length+' vínculos diretos observados.');
  if(/deslig/.test(q))return row('Sem dados de RH','Uma conta desabilitada não confirma um desligamento. Consulte as contas desabilitadas com vínculos.');
  if(/desabilit|inativ|bloquead|sem grupo|usuari|conta/.test(q)){
   let list=users;if(q.includes('habilitadas sem grupo'))list=list.filter(u=>u.enabled===true);
   if(/desabilit|inativ|bloquead/.test(q))list=list.filter(u=>u.enabled===false);
   if(/sem grupo/.test(q))list=list.filter(u=>!pairs.some(x=>x[0]===u.id));
   if(/com vinculo|com grupo/.test(q))list=list.filter(u=>pairs.some(x=>x[0]===u.id));
   row(list.length+' contas encontradas','Exibição limitada a 50 resultados. Apenas associações diretas visíveis.');
   list.slice(0,50).forEach(user);return;
  }
  if(/grupo|membro/.test(q)){row(groups.length+' grupos de segurança','Até 50 resultados.');groups.slice(0,50).forEach(group);return}
  row('Consulta não reconhecida','Tente “contas sem grupo”, “usuários desabilitados com vínculos” ou “o que mudou?”.');
 }
 async function refresh(){
  const current=version;
  $('riskAI').disabled=true;$('refreshDir').disabled=true;status('Consultando o Microsoft Graph…');
  try{
   const data=await api('refresh');
   if(current!==version)return;
   snapshot=data;renderPanel();
   status('Coleta de '+new Date(data.at).toLocaleString('pt-BR')+' · '+data.users.length+' contas · '+data.groups.length+' grupos · '+data.pairs.length+' vínculos · '+data.skipped+' ignorados');
   $('lookup').value='';answer(data.previous?'mudanças':'resumo');
  }catch(e){
   if(current!==version)return;
   if(e.message==='403'){close();return}
   resetPanel();snapshot=null;output.replaceChildren();status('Falha na leitura. Nenhum dado novo foi carregado. Tente novamente.');
  }finally{if(current===version)$('refreshDir').disabled=false}
 }
 $('unlock').onsubmit=async e=>{
  e.preventDefault();const current=version;
  $('unlock').inert=true;
  try{
   const data=await api('unlock',{code:$('pin').value});
   if(current!==version)return;
   session=data.token;timer=setTimeout(close,900000);
   $('unlock').hidden=true;$('results').hidden=false;await refresh();
  }catch{if(current===version)status('Código inválido ou iniciador antigo. Abra novamente o arquivo Abrir-IdentityOps.cmd. Após cinco tentativas, aguarde um minuto.')}
  finally{$('pin').value='';$('unlock').inert=false}
 };
 $('refreshDir').onclick=refresh;
 $('dirQuery').onsubmit=e=>{e.preventDefault();answer($('lookup').value)};
 $('dirTools').onclick=e=>{if(e.target.tagName==='BUTTON'){$('lookup').value=e.target.textContent;answer(e.target.textContent)}};
})();
