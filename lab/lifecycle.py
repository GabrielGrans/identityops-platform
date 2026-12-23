"""Independent, fictional lifecycle simulations. No directory client."""
import json
import sqlite3
from contextlib import closing
from datetime import datetime, timezone
from uuid import uuid4

import agent_iam
import iga
import reviews


def plans():
    out = []
    for i, kind, label, origin, destination, before, after in [
        (3, 'Joiner', 'Admissão', 'Sem vínculo', 'Recepção', [], ['Agenda clínica']),
        (2, 'Mover', 'Mudança de área', 'Atendimento', 'Recepção',
         ['Portal interno', 'Relatórios'], ['Portal interno', 'Agenda clínica']),
        (1, 'Leaver', 'Desligamento', 'Recepção', 'Vínculo encerrado',
         ['Portal interno', 'Agenda clínica'], []),
    ]:
        ticket = agent_iam.CASES[i]
        route = agent_iam.plan(i)
        conflicts = [code for code, a, b in iga.MATRIX if a in after and b in after]
        out.append(dict(kind=kind, label=label, name=ticket['name'], ticket=ticket['id'],
                        origin=origin, destination=destination, before=before, after=after,
                        currentAccount='Inexistente' if kind=='Joiner' else 'Ativa',
                        targetAccount='Desabilitada' if kind=='Leaver' else 'Ativa',
                        grant=[p for p in after if p not in before],
                        remove=[p for p in before if p not in after],
                        keep=[p for p in before if p in after], conflicts=conflicts,
                        category=agent_iam.classify(ticket['text']), agent=route))
    return out


def run(op, body):
    reviews.DB.parent.mkdir(parents=True,exist_ok=True)
    with closing(sqlite3.connect(reviews.DB,timeout=4)) as db, db:
        db.execute('BEGIN IMMEDIATE')
        db.execute('CREATE TABLE IF NOT EXISTS lifecycle (id TEXT PRIMARY KEY, data TEXT NOT NULL)')
        now=datetime.now(timezone.utc).isoformat()
        if op=='start':
            plan=next((p for p in plans() if p['kind']==body.get('kind')),None)
            if not plan:
                raise ValueError
            item=dict(id=uuid4().hex,simulation=True,plan=plan,started=now,decision=None)
            db.execute('INSERT INTO lifecycle VALUES(?,?)',(item['id'],json.dumps(item)))
        elif op=='decide':
            key=iga.field(body,'id',32,32)
            row=db.execute('SELECT data FROM lifecycle WHERE id=?',(key,)).fetchone()
            if not row:
                raise ValueError
            item=json.loads(row[0])
            if item['decision']:
                raise reviews.Conflict
            choice=body.get('choice')
            plan=item['plan']
            if choice not in ('Aprovar','Recusar') or (choice=='Aprovar' and plan['conflicts']):
                raise ValueError
            approved=choice=='Aprovar'
            item['decision']=dict(choice=choice,reason=iga.field(body,'reason',5,300),
                role='Gestor simulado',time=now,access=plan['after' if approved else 'before'],
                account=plan['targetAccount' if approved else 'currentAccount'])
            db.execute('UPDATE lifecycle SET data=? WHERE id=?',(json.dumps(item),key))
        elif op!='state':
            raise ValueError
        return dict(history=[json.loads(row[0]) for row in db.execute(
            'SELECT data FROM lifecycle ORDER BY rowid DESC')],selected=None if op=='state' else item['id'])
