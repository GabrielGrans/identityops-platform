"""Recertification simulator. All identities and grants are synthetic."""
import json
import sqlite3
from contextlib import closing
from datetime import datetime, timezone

import reviews
from safety import validate_text
from advisor import recommend

MATRIX = [
    ["SOD-01", "Criar pagamentos", "Aprovar pagamentos"],
    ["SOD-02", "Cadastrar fornecedor", "Autorizar repasse"],
]
# Snapshot for training, independent of the ServiceNow request queue.
GRANTS = [
    ("IG-01", "Nina Duarte", "Financeiro", "Aprovar pagamentos", ["Criar pagamentos"], True, 8),
    ("IG-02", "José Prado", "Recepção", "Consultar agenda", [], False, 12),
    ("IG-03", "Eva Melo", "Compras", "Autorizar repasse", ["Cadastrar fornecedor"], True, 17),
    ("IG-04", "Leo Rocha", "Controladoria", "Ler relatórios", [], True, 102),
    ("IG-05", "Iara Silva", "Recepção", "Consultar agenda", [], True, 2),
]

def scope():
    result = []
    for key, name, area, grant, other, active, days in GRANTS:
        conflicts = [code for code, a, b in MATRIX
                     if (a == grant and b in other) or (b == grant and a in other)]
        flags = list(conflicts)
        if not active:
            flags.append("Conta desabilitada")
        if days >= 90:
            flags.append("90 dias ou mais sem uso")
        risk = "Crítico" if not active else "Alto" if conflicts else "Moderado" if flags else "Baixo"
        result.append(dict(id=key, name=name, area=area, grant=grant, other=other, days=days,
                           advice=recommend(active, conflicts, days),
                           active=active, flags=flags, risk=risk, blocked=bool(conflicts or not active)))
    return sorted(result,key=lambda item:["Crítico","Alto","Moderado","Baixo"].index(item["risk"]))

def field(data, key, low, high):
    value = data.get(key)
    if not isinstance(value,str) or not low <= len(value.strip()) <= high:
        raise ValueError
    return validate_text(value.strip())

def run(op, body):
    reviews.DB.parent.mkdir(parents=True,exist_ok=True)
    with closing(sqlite3.connect(reviews.DB,timeout=4)) as db, db:
        db.execute("BEGIN IMMEDIATE")
        db.execute("CREATE TABLE IF NOT EXISTS iga_campaigns(id INTEGER PRIMARY KEY, name TEXT, started TEXT, scope TEXT, finished TEXT)")
        db.execute("CREATE TABLE IF NOT EXISTS iga_events(campaign INTEGER, item TEXT, stage TEXT, choice TEXT, reason TEXT, stamp TEXT, UNIQUE(campaign,item,stage))")
        now = datetime.now(timezone.utc).isoformat()
        cid = body.get('id')
        if op=='create':
            name=field(body,'name',3,70)
            payload=json.dumps(dict(users=scope(),matrix=MATRIX))
            cid=db.execute("INSERT INTO iga_campaigns(name,started,scope) VALUES(?,?,?)",(name,now,payload)).lastrowid
        if cid is None and op=='state':
            cid=db.execute('SELECT MAX(id) FROM iga_campaigns').fetchone()[0]
        if cid is None and op=='state':
            return dict(campaigns=[])
        if type(cid) is not int:
            raise ValueError
        record=db.execute("SELECT name,started,scope,finished FROM iga_campaigns WHERE id=?",(cid,)).fetchone()
        if not record:
            raise ValueError
        name,started,raw,finished=record
        snapshot=json.loads(raw)
        users={u['id']:u for u in snapshot['users']}
        def events():
            return [dict(item=i,stage=s,choice=c,reason=r,time=t) for i,s,c,r,t in db.execute(
                "SELECT item,stage,choice,reason,stamp FROM iga_events WHERE campaign=? ORDER BY rowid",(cid,))]
        entries=events()
        done={(e['item'],e['stage']) for e in entries}
        if op in ('analyst','manager','close'):
            if finished:
                raise reviews.Conflict
            if op=='close':
                if not all((key,'manager') in done for key in users):
                    raise reviews.Conflict
                finished=now
                db.execute("UPDATE iga_campaigns SET finished=? WHERE id=?",(now,cid))
            else:
                key=field(body,'item',1,20)
                reason=field(body,'reason',5,300)
                choice=field(body,'choice',1,20)
                if key not in users or choice not in ('Manter','Revogar'):
                    raise ValueError
                if (op=='manager' and (key,'analyst') not in done) or (key,op) in done:
                    raise reviews.Conflict
                if users[key]['blocked'] and choice=='Manter':
                    raise ValueError
                db.execute('INSERT INTO iga_events VALUES(?,?,?,?,?,?)',(cid,key,op,choice,reason,now))
                entries=events()
        elif op not in ('state','create'):
            raise ValueError
        listing=[dict(id=i,name=n,closed=bool(f)) for i,n,f in db.execute('SELECT id,name,finished FROM iga_campaigns ORDER BY id DESC')]
        return dict(id=cid,name=name,started=started,finished=finished,events=entries,campaigns=listing,
                    simulation=True,**snapshot)
