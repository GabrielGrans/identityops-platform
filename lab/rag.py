"""Local-only retrieval and generation on fixed synthetic IAM scenarios."""
import hashlib
import json
import math
import os
import subprocess
from pathlib import Path
from train import tokens

HERE = Path(__file__).resolve().parent
ENGINE = Path(os.environ.get("IDENTITYOPS_ENGINE", HERE.parents[1] / "iam-engine"))
MODEL = ENGINE / "model.gguf"
EXE = ENGINE / "runtime/llama-completion.exe"
POLICIES = [
    ("IAM-01", "Segregação de funções", "É proibido acumular as funções de criar pagamentos e aprovar pagamentos. Encaminhe o conflito ao responsável financeiro antes de qualquer alteração."),
    ("IAM-02", "Fim de vínculo", "Em caso de desligamento com acesso ativo, encaminhe a revogação imediata à equipe de IAM e solicite evidência da remoção."),
    ("IAM-03", "Recertificação", "Após 90 dias sem uso, solicite ao gestor a revisão da necessidade do acesso. Inatividade isolada não autoriza revogação automática."),
    ("IAM-04", "Admissão", "Na admissão, confirme a função, a necessidade do perfil e a aprovação formal do gestor. Conceda apenas o mínimo necessário após validação."),
    ("IAM-05", "Triagem", "Para solicitação incompleta, peça sistema, perfil e justificativa. Mantenha o chamado pendente até receber os dados necessários."),
]
FACTS = [
    "Usuária já pode criar pagamentos e solicita permissão para aprovar pagamentos.",
    "Desligamento confirmado. Acesso à agenda clínica ainda ativo.",
    "Perfil de relatórios há 102 dias sem uso após troca de setor. Revisão pendente.",
    "Admissão na recepção. Novo colaborador solicita perfil de agenda clínica sem aprovação formal registrada.",
    "Solicitação incompleta. Faltam sistema, perfil e justificativa.",
]

def retrieve(text):
    docs = [set(tokens(title+' '+body)) for _,title,body in POLICIES]
    terms = set(tokens(text))
    weights = {t: math.log((len(docs)+1)/(1+sum(t in d for d in docs)))+1 for t in terms}
    scores = [sum(weights[t] for t in terms & d) / math.sqrt(len(d)) for d in docs]
    if not max(scores):
        raise ValueError("Sem política correspondente")
    return POLICIES[scores.index(max(scores))]

def verify():
    with MODEL.open('rb') as handle:
        if hashlib.file_digest(handle,'sha256').hexdigest() != '6a1a2eb6d15622bf3c96857206351ba97e1af16c30d7a74ee38970e434e9407e':
            raise ValueError('Modelo diferente do esperado')

RISKS = [
    "O mesmo usuário poderia criar e aprovar pagamentos, sem revisão independente.",
    "Uma pessoa desligada ainda pode consultar a agenda clínica.",
    "O perfil sem uso pode manter permissões desnecessárias após a mudança de setor.",
    "Conceder o perfil sem validação pode dar ao novo colaborador mais acesso do que sua função exige.",
    "Sem identificar o sistema e o perfil, a equipe pode conceder uma permissão incorreta.",
]
FALLBACK = "Encaminhar para análise humana."
def generate(index):
    fact=FACTS[index]
    code,title,policy=retrieve(fact)
    options = [*RISKS, FALLBACK]
    import random
    random.Random(index+11).shuffle(options)
    grammar = 'root ::= [ABCDEF]'
    choices = '\n'.join(f"{key}: {value}" for key,value in zip("ABCDEF", options))
    prompt = f"""<|im_start|>system
Você responde a uma questão de múltipla escolha. Selecione a letra da opção que descreve o risco do caso abaixo.
<|im_end|>
<|im_start|>user
Fatos: {fact}
Norma: {policy}
Qual é o risco?
{choices}
Responda com uma letra.<|im_end|>
<|im_start|>assistant
Resposta: """
    run=subprocess.run([str(EXE),'-m',str(MODEL),'-ngl','99','-c','2048','-n','120','--no-conversation','--no-display-prompt','--no-warmup','--simple-io','--grammar',grammar,'--temp','0','-p',prompt],capture_output=True,timeout=65,check=True)
    output=run.stdout.decode('utf8').strip().split('<|im_end|>')[0].strip()
    output = output.split('[end of text]')[0].strip()
    if not output or len(output)>850:
        raise ValueError('Resposta inválida')
    output = dict(zip("ABCDEF", options)).get(output,FALLBACK)
    if output != RISKS[index]:
        output = FALLBACK
    return dict(source=code,title=title,policy=policy,fact=fact,answer=output)

if __name__=='__main__':
    verify()
    entries=[]
    for i in range(len(FACTS)):
        entries.append(generate(i))
        print(entries[-1]['source'],ascii(entries[-1]['answer']),flush=True)
    (HERE/'examples.json').write_bytes(json.dumps(entries,ensure_ascii=False,indent=2).encode())
