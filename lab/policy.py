"""Synthetic policy library. No raw question, identity or directory data enters the LLM."""
import json
import subprocess
import rag

EXTRA = [
 ("IAM-06","Fornecedores","Cadastrar fornecedor e autorizar repasse são funções incompatíveis. Separe as atribuições e peça validação à área de compras."),
 ("IAM-07","Conta desabilitada","Uma conta desabilitada não pode manter o acesso nesta campanha. Confirme o motivo da suspensão antes de encaminhar a remoção."),
 ("IAM-08","Menor privilégio","Uso recente não comprova necessidade de acesso. Confirme a função atual e registre a justificativa do gestor antes de manter o perfil.")
]
TERMS = [
 "pagamento pagamentos financeiro sod01",
 "desligamento desligado desligada demissao demitido offboarding desvinculado",
 "inativo inativa inatividade ocioso ociosidade recertificacao revisao sem_uso",
 "admissao onboarding contratado contratacao ingresso",
 "incompleto incompleta faltam pendente",
 "fornecedor fornecedores repasse repasses compras sod02",
 "desabilitada desabilitado suspensa suspenso suspensao bloqueada",
 "privilegio privilegios minimo recente recentes necessidade"
]
STEPS = [
 "Registre as duas permissões conflitantes no parecer.",
 "Vincule a evidência de remoção ao chamado de desligamento.",
 "Peça ao gestor que informe se a atividade é sazonal.",
 "Documente a aprovação antes do provisionamento.",
 "Devolva a solicitação à origem para complementação.",
 "Documente quem cadastra e quem autoriza o pagamento.",
 "Verifique se há desligamento confirmado ou suspensão temporária.",
 "Registre a relação entre a função e o perfil solicitado."
]
DOCS = [dict(code=c,title=t,body=b,terms=k,step=s) for (c,t,b),k,s in zip(rag.POLICIES+EXTRA,TERMS,STEPS,strict=True)]


def generate(code):
    doc = next((d for d in DOCS if d['code']==code), None)
    if not doc:
        raise ValueError
    # Constrain the generated briefing to approved fragments from the retrieved record.
    a,b=doc['body'].split('. ',1)
    evidence=[a+'.',b,doc['step']]
    choices=[f"{a}. {b}", f"{a}. {doc['step']}"]
    grammar='root ::= '+ ' | '.join(json.dumps(c,ensure_ascii=False) for c in choices)
    prompt=("<|im_start|>system\nResuma a política de IAM em duas frases fiéis à fonte. "
            "Priorize a regra e a próxima ação.<|im_end|>\n<|im_start|>user\n"+
            doc['title']+'\n'+' '.join(evidence)+"<|im_end|>\n<|im_start|>assistant\n")
    result=subprocess.run([str(rag.EXE),'-m',str(rag.MODEL),'-ngl','99','-c','2048','-n','150',
        '--no-conversation','--no-display-prompt','--no-warmup','--simple-io','--grammar',grammar,
        '--temp','0','-p',prompt],capture_output=True,timeout=65,check=True)
    answer=result.stdout.decode().split('<|im_end|>')[0].split('[end of text]')[0].strip()
    if answer not in choices:
        raise ValueError('Unverified text')
    return dict(code=code,answer=answer)
