"""Local simulation only. No production identities or directory writes."""
import json
import os
import sqlite3
from contextlib import closing
from datetime import datetime, timezone
from pathlib import Path

import rag

DB = Path(os.getenv("IAM_LAB_DB") or rag.HERE.parent/".identityops-lab"/"reviews.sqlite3")
ACTIONS = ["Encaminhar para revisão", "Solicitar informações", "Recomendar revogação", "Recomendar recusa"]
IDS = [f"REQ-{104+i:04}" for i in range(len(rag.FACTS))]

class Conflict(Exception):
    pass

def validate(row):
    if not isinstance(row,dict) or row.get("id") not in IDS:
        raise ValueError
    index=IDS.index(row["id"])
    if row.get("action") not in ACTIONS and not (index==3 and row.get("action")=="Solicitar aprovação"):
        raise ValueError
    for key,minimum,maximum in (("request",1,420),("reason",5,240),("category",1,40)):
        value=row.get(key)
        if not isinstance(value,str) or not minimum<=len(value.strip())<=maximum:
            raise ValueError
    source,title,policy=rag.retrieve(rag.FACTS[index])
    return {**row, "source":source, "policyTitle":title, "policyText":policy,
            "facts":rag.FACTS[index],"time":datetime.now(timezone.utc).isoformat(),
            "reviewer":"Analista de demonstração", "mode":"local"}

def transact(op, body):
    DB.parent.mkdir(parents=True,exist_ok=True)
    with closing(sqlite3.connect(DB, timeout=4)) as db, db:
        db.execute("BEGIN IMMEDIATE")
        db.execute("CREATE TABLE IF NOT EXISTS rounds (id INTEGER PRIMARY KEY)")
        db.execute("CREATE TABLE IF NOT EXISTS reviews (cycle INTEGER, ticket TEXT, data TEXT, UNIQUE(cycle,ticket))")
        db.execute("INSERT OR IGNORE INTO rounds VALUES(1)")
        latest=db.execute("SELECT max(id) FROM rounds").fetchone()[0]
        cycle=body.get("cycle",latest)
        if type(cycle) is not int or not 1<=cycle<=latest:
            raise ValueError
        if op!="state" and cycle!=latest:
            raise Conflict
        if op=="save":
            row=validate(body.get("review"))
            row["cycle"]=cycle
            try:
                db.execute("INSERT INTO reviews VALUES(?,?,?)",(cycle,row["id"],json.dumps(row)))
            except sqlite3.IntegrityError as exc:
                raise Conflict from exc
        elif op=="new":
            count=db.execute("SELECT count(*) FROM reviews WHERE cycle=?",(cycle,)).fetchone()[0]
            if count!=body.get("count") or not count:
                raise Conflict
            latest=cycle=latest+1
            db.execute("INSERT INTO rounds VALUES(?)",(cycle,))
        records=db.execute("SELECT data FROM reviews WHERE cycle=? ORDER BY rowid",(cycle,))
        return {"cycle":cycle,"latest":latest,"reviews":[json.loads(r[0]) for r in records]}
