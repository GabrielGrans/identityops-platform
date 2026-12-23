"""Human review routing for the five fictional ITSM tickets."""
import json
import math
from collections import Counter
from datetime import datetime, timezone
import rag
from safety import validate_text
from train import SAMPLES, tokens

CASES = json.loads((rag.HERE / 'tickets.json').read_text(encoding='utf8'))
MODEL = {k: Counter(w for s in rows for w in tokens(s)) for k, rows in SAMPLES.items()}
VOCAB = set().union(*MODEL.values())


def classify(text):
    words = [w for w in tokens(text) if w in VOCAB]
    scores = {}
    for label, counts in MODEL.items():
        total = sum(counts.values()) + len(VOCAB)
        scores[label] = sum(math.log((counts[w]+1)/total) for w in words)
    first, second, *_ = sorted(scores, key=scores.get, reverse=True)
    return first if len(set(words))>=2 and scores[first]-scores[second]>=.7 else "Triagem manual"


def plan(i):
    c = CASES[i]
    if c.get('inactive') and c['current'] != 'Nenhum':
        route = ('Crítico','Equipe IAM · Urgente','Recomendar revogação','Revogação')
    elif {c['current'], c['target']} == {'Criar pagamentos','Aprovar pagamentos'}:
        route = ('Alto','Responsável financeiro','Recomendar recusa','Concessão')
    elif c.get('days',0)>=90:
        route = ('Revisar','Gestor da área','Encaminhar para revisão','Revisão')
    elif c['target']=='Não informado':
        route = ('Pendente','Atendimento · Complementação','Solicitar informações',None)
    else:
        route = ('Rotina','Gestor da área','Solicitar aprovação','Concessão')
    source, title, body = rag.retrieve(rag.FACTS[i])
    return dict(zip(('risk','owner','proposal','expected'),route),source=source,
                evidence=rag.FACTS[i],policy=body,version='IAM-agent-1',simulation=True)


def run(ticket, text):
    if not isinstance(text,str) or not 1<=len(text.strip())<=420:
        raise ValueError
    i=next((i for i,c in enumerate(CASES) if c['id']==ticket),None)
    if i is None:
        raise ValueError
    text=validate_text(text.strip())
    result=plan(i)
    category=classify(text)
    manual=bool(result['expected'] and (text!=CASES[i]['text'] or category!=result['expected']))
    if manual and result['risk'] not in ('Crítico','Alto'):
        result.update(owner='Analista IAM',proposal='Encaminhar para revisão')
    return dict(result,id=ticket,request=text,category=category,manual=manual,
                routedAt=datetime.now(timezone.utc).isoformat())
