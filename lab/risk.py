"""Aggregate-only review. Never pass a directory object to the model."""
import json
import subprocess
import rag

CHECKS = (
    ("Contas desabilitadas com vínculos", "Prioridade alta",
     "Confirme o vínculo com RH e o responsável pelo grupo antes de solicitar a revisão das permissões."),
    ("Contas com estado desconhecido", "Qualidade dos dados",
     "Valide a visibilidade do campo de habilitação antes de classificar a conta."),
    ("Vínculos ignorados na leitura", "Cobertura parcial",
     "Confirme a cobertura da coleta e repita a leitura antes de comparar alterações."),
    ("Entradas em grupos", "Validar concessões",
     "Confira a aprovação de cada nova associação e a compatibilidade com a função."),
    ("Saídas de grupos", "Validar remoções",
     "Compare as remoções observadas com os pedidos de revogação e movimentações."),
    ("Contas habilitadas sem grupo direto", "Informativo",
     "Confirme se o perfil exige um grupo. A ausência de vínculo direto não implica ausência de acesso."),
)

def indicators(snapshot):
    linked={u for u,_ in snapshot["pairs"]}
    users=snapshot["users"]
    return [
        sum(u["enabled"] is False and u["id"] in linked for u in users),
        sum(u["enabled"] is None for u in users),
        snapshot["skipped"],
        len(snapshot["added"]) if snapshot["comparable"] else None,
        len(snapshot["removed"]) if snapshot["comparable"] else None,
        sum(u["enabled"] is True and u["id"] not in linked for u in users),
    ]

def checks(counts):
    return [dict(label=label,level=level,action=action,count=n)
            for n,(label,level,action) in zip(counts,CHECKS)]

def suggest(counts):
    # Only populated indicators can be selected; urgent flags take precedence.
    eligible=[i for i,n in enumerate(counts) if n]
    if not eligible:
        return dict(choice=None,mode="empty")
    allowed=[0] if 0 in eligible else eligible
    options=[f"{i}: {CHECKS[i][0]} ({counts[i]}). {CHECKS[i][2]}" for i in allowed]
    prompt=("<|im_start|>system\nVocê auxilia revisores de IAM. Escolha um único indicador para investigar. "
            "Priorize falhas de cobertura antes de itens informativos. Responda apenas com o número da opção "
            "ou X se não puder recomendar.<|im_end|>\n<|im_start|>user\n"+
            "\n".join(options)+"<|im_end|>\n<|im_start|>assistant\n")
    grammar='root ::= ['+''.join(map(str,allowed))+'X]'
    args=[str(rag.EXE),'-m',str(rag.MODEL),'-ngl','99','-c','2048','-n','4',
          '--no-conversation','--no-display-prompt','--no-warmup','--simple-io',
          '--grammar',grammar,'--temp','0','-p',prompt]
    result=subprocess.run(args,capture_output=True,timeout=65,check=True)
    answer=result.stdout.decode().split('[end of text]')[0].strip()
    if answer not in {str(i) for i in allowed}:
        return dict(choice=None,mode="abstain")
    return dict(choice=int(answer),mode="qwen")
