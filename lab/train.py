"""Train a multinomial Naive Bayes classifier and embed token counts for offline use."""
import json
import re
import unicodedata
from collections import Counter
from pathlib import Path

SAMPLES = {
    "Concessão": [
        "conceder acesso inicial novo colaborador admissão",
        "liberar permissão para nova funcionária contratada",
        "incluir usuário no grupo de leitura",
        "criar conta e habilitar acesso para novo analista",
        "adicionar colaborador ao grupo liberar perfil",
        "solicito inclusão de nova usuária na equipe",
    ],
    "Revogação": [
        "revogar acesso após desligamento de colaborador",
        "remover permissões ao encerrar contrato",
        "desativar conta do funcionário desligado",
        "bloquear usuário demitido retirar acesso",
        "excluir usuário do grupo por desligamento",
        "retirar privilégios após saída da empresa",
    ],
    "Revisão": [
        "revisar permissões após mudança de setor",
        "recertificar acessos da equipe",
        "validar se ainda precisa do perfil",
        "verificar privilégios durante revisão trimestral",
        "reavaliar acesso antigo após transferência",
        "auditar grupos confirmar necessidade das permissões",
    ],
}

def tokens(text):
    normalized = unicodedata.normalize("NFD", text.lower())
    return re.findall("[a-z]{4,}", "".join(c for c in normalized if not unicodedata.combining(c)))

def build():
    model = {label: Counter(t for row in rows for t in tokens(row)) for label, rows in SAMPLES.items()}
    root = Path(__file__).resolve().parent
    page = (root / "lab.html").read_text(encoding="utf8")
    page = page.replace("__ASSISTANT__", (root/"assistant.js").read_text(encoding="utf-8-sig"))
    page = page.replace("__DIRECTORY__", (root/"directory.js").read_text(encoding="utf-8-sig"))
    for suffix in ('html','js'):
        page = page.replace('__IGA_'+suffix.upper()+'__', (root/('iga.'+suffix)).read_text(encoding='utf-8-sig'))
    import iga, policy, agent_iam, anomaly, lifecycle, safety
    page=page.replace('__SAFETY_RULES__',json.dumps(safety.RULES))
    for ext in ("html","js"):
        page=page.replace("__JML_"+ext.upper()+"__", (root/("jml."+ext)).read_text(encoding="utf-8-sig"))
    page=page.replace("__JML_PLANS__",json.dumps(lifecycle.plans()))
    for ext in ("html","js"):
        page=page.replace("__EXEC_"+ext.upper()+"__", (root/("executive."+ext)).read_text(encoding="utf-8-sig"))
    page=page.replace("__DETECTOR__",json.dumps(anomaly.report()))
    page=page.replace('__TICKETS__',json.dumps(agent_iam.CASES))
    page=page.replace('__PLANS__',json.dumps([agent_iam.plan(i) for i in range(len(agent_iam.CASES))]))
    page = page.replace("__POLICY_DOCS__", json.dumps(policy.DOCS))
    page = page.replace('__IGA_SCOPE__', json.dumps(dict(users=iga.scope(), matrix=iga.MATRIX)))
    examples = json.loads((root / "examples.json").read_text(encoding="utf8"))
    page = page.replace("__EXAMPLES__", json.dumps(examples, ensure_ascii=False))
    output = root.parent / "frontend/public/IdentityOps-Lab.html"
    output.write_bytes(page.replace("__MODEL__", json.dumps(model, ensure_ascii=False)).encode())

if __name__ == "__main__":
    build()
