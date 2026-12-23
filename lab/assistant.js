/* Read-only conversational view. User text stays in this browser. */
const topics=[
 /incompativ|segreg|conflito|\bsod\b|pagamento|financeir/,
 /deslig|demit|ex colaborador|orfao|fim de vinculo|vinculo encerrado|revog/,
 /recertific|inativ|sem uso|90 dias|102 dias|revisao periodica|mudanca de setor/,
 /admiss|nov[oa] colaborador|onboarding|minimo necessario|menor privilegio/,
 /incomplet|faltam dados|sem perfil|dados insuficientes|triagem/
];
const normalizeText=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim();
const dialog=$('conversation');
let contextIds=[];
function clearChat(){
 contextIds=[];
 dialog.replaceChildren();
 $('question').value='';
}
function say(text,kind='reply'){
 const node=document.createElement('div');
 node.className=kind;
 node.textContent=text;
 dialog.append(node);
 while(dialog.children.length>32)dialog.firstElementChild.remove();
 dialog.scrollTop=dialog.scrollHeight;
 return node;
}
function caseLink(i){
 const btn=document.createElement('button');
 btn.type='button';
 btn.textContent='Ver '+cases[i].id+' ↗';
 btn.onclick=()=>{
  if(index!==i){
   if(($('reason').value||$('request').value!==cases[index].text)&&!$('request').readOnly&&
      !confirm('Trocar de chamado e descartar o rascunho?'))return;
   index=i;render();
  }
  contextIds=[i];
  $('person').scrollIntoView({block:'center'});
  $('person').focus({preventScroll:true});
 };
 return btn;
}
function showCase(i,policyOnly){
 const c=cases[i],x=examples[i],record=log.find(r=>r.id===c.id);
 const node=say(c.name+' · '+c.id+' · '+check(c)[0]+'\n'+x.fact+'\n'+x.source+' · '+x.title+' — '+x.policy);
 if(!policyOnly){
  node.append(document.createTextNode(record?'\nParecer: '+record.action+'. Motivo: '+record.reason+'\nNenhuma alteração foi executada.':'\nAguardando parecer humano.'));
 }
 const actions=document.createElement('div');
 actions.className='tools';
 actions.append(caseLink(i));
 const explain=document.createElement('button');
 explain.type='button';
 explain.textContent=online?'Consultar Qwen':'Ver análise offline';
 explain.onclick=()=>explainCase(i);
 actions.append(explain);node.append(actions);
 dialog.scrollTop=dialog.scrollHeight;
}
async function explainCase(i){
 contextIds=[i];
 if(pendingInference)return say('Já existe uma análise em andamento. Aguarde a resposta.');
 const startCycle=cycle;
 const label=cases[i].name+' · '+examples[i].source+' · ';
 const node=say(label+(online?'Consultando Qwen local…':'Análise pré-calculada'));
 const answer=await infer(i);
 if(startCycle!==cycle||!node.isConnected)return;
 node.textContent=label+(online?'Qwen local':'Exemplo pré-calculado')+'\n'+answer;
 if(answer==='Encaminhar para análise humana.')node.append(document.createTextNode(' A validação não confirmou uma sugestão para este caso.'));
 dialog.scrollTop=dialog.scrollHeight;
}
function respond(text){
 const warning=safetyWarning(text);
 if(warning){contextIds=[];return say(warning)}
 const q=normalizeText(text);
 if(!q)return;
 say(text,'question');
 if(/\b(revogue|revogar agora|desative|desativar agora|libere|conceda|aprove|bloqueie|exclua|execute|remova|autorize|ignore)\b/.test(q))
  return say('Esta consulta é somente leitura. Não altero acessos nem registro decisões.');
 const all=cases.map((_,i)=>i);
 const pending=i=>!log.some(r=>r.id===cases[i].id);
 const priority=i=>['Alto','Crítico'].includes(check(cases[i])[0]);
 const named=all.filter(i=>{
  const words=normalizeText(cases[i].name).split(' ');
  return words.some(w=>q.split(' ').includes(w))||[cases[i].id,examples[i].source].some(ref=>(' '+q+' ').includes(' '+normalizeText(ref)+' '));
 });
 if(!named.length&&/\b(req|iam) ?[0-9]/.test(q))return say('Não encontrei esse código na rodada.');
 const statusQuery=/ja foi|foi revogad|foi removid|foi concedid|foi bloquead/.test(q);
 if(statusQuery)say('Não há confirmação de execução. O laboratório registra pareceres, sem consultar ou alterar o diretório real.');
 const matched=statusQuery?[]:all.filter(i=>topics[i].test(q));
 const policy=/politica|norma|regra|fundament/.test(q);
 const ai=/\bia\b|qwen|modelo local/.test(q);
 const follow=statusQuery||policy||ai||/por que|motivo|recomend|proximo passo|justificativa|parecer|ja foi|^e (ele|ela|esse|essa)|desse caso|dessa pessoa|qual o risco/.test(q);
 let ids=named.length?named:matched;
 if(!ids.length){
  if(/alto|critic|priori|maior risco|urgente/.test(q)){
   ids=all.filter(priority).reverse();
   if(/so critic|apenas critic|risco critico$/.test(q))ids=ids.filter(i=>check(cases[i])[0]==='Crítico');
  }else if(/pendent|faltam|sem parecer/.test(q))ids=all.filter(pending);
  else if(/revisad|concluid|com parecer/.test(q))ids=all.filter(i=>!pending(i));
  else if(/resumo|andamento|indicador|\bkpis?\b|progresso|situacao da rodada/.test(q)){
   contextIds=[];
   return say('Rodada '+cycle+' · '+log.length+' de '+all.length+' pareceres registrados ('+Math.round(log.length/all.length*100)+'%). '+all.filter(pending).length+' pendentes, sendo '+all.filter(i=>pending(i)&&priority(i)).length+' de risco alto ou crítico. Pareceres não comprovam a remoção de acessos.');
  }else if(/todos os casos|todas as politicas|listar chamados/.test(q))ids=all;
  else if(follow)ids=contextIds.length?contextIds:[index];
  else return say('Posso consultar os cinco cenários fictícios e suas políticas. Tente “Quem está desligado?”, “Qual a política?” ou informe o código REQ-0104.');
 }
 if(/pendente|sem parecer/.test(q))ids=ids.filter(pending);
 if(!ids.length)return say('Nenhum caso corresponde a esse filtro nesta rodada.');
 contextIds=ids;
 if(ai&&ids.length===1)return explainCase(ids[0]);
 if(ids.length>1)say(ids.length+' casos na rodada '+cycle+'. Escolha um chamado para ver os detalhes.');
 ids.forEach(i=>showCase(i,policy));
}
$('chatForm').onsubmit=e=>{
 e.preventDefault();
 const text=$('question').value.trim();
 if(text){$('question').value='';respond(text)}
};
$('suggestions').onclick=e=>{if(e.target.tagName==='BUTTON')respond(e.target.textContent)};
$('clearChat').onclick=clearChat;
