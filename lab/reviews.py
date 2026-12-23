"""Local simulation only. No production identities or directory writes."""
import json
import os
import sqlite3
from contextlib import closing
from datetime import datetime, timezone
from pathlib import Path

import rag
import agent_iam
from safety import validate_text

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
        validate_text(value)
    source,title,policy=rag.retrieve(rag.FACTS[index])
    ticket=agent_iam.CASES[index]
    plan=agent_iam.plan(index)
    assistant=row.get("assistant")
    if assistant not in (rag.RISKS[index],rag.FALLBACK):
        assistant=None
    row={**ticket, "action":row["action"],"reason":row["reason"].strip(),
         "request":row["request"].strip(),"category":agent_iam.classify(row["request"]),
         "model":"NB-demo-1","assistant":assistant,"terms":list(dict.fromkeys(
             t for t in agent_iam.tokens(row["request"]) if t in agent_iam.VOCAB)),
         "policy":[plan["risk"],title,policy]}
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
        db.execute("CREATE TABLE IF NOT EXISTS routes (cycle INTEGER, ticket TEXT, data TEXT, UNIQUE(cycle,ticket))")
        latest=db.execute("SELECT max(id) FROM rounds").fetchone()[0]
        cycle=body.get("cycle",latest)
        if type(cycle) is not int or not 1<=cycle<=latest:
            raise ValueError
        if op!="state" and cycle!=latest:
            raise Conflict
        routes={k:json.loads(v) for k,v in db.execute("SELECT ticket,data FROM routes WHERE cycle=?",(cycle,))}
        if op=="route":
            route=agent_iam.run(body.get("ticket"),body.get("request"))
            key=route["id"]
            if db.execute("SELECT 1 FROM reviews WHERE cycle=? AND ticket=?",(cycle,key)).fetchone():
                raise Conflict
            if key in routes and routes[key]["request"]!=route["request"]:
                raise Conflict
            if key not in routes:
                routes[key]=route
                db.execute("INSERT INTO routes VALUES(?,?,?)",(cycle,key,json.dumps(route)))
        if op=="save":
            row=validate(body.get("review"))
            row["cycle"]=cycle
            row.pop("agent",None)
            if row["id"] in routes:
                route=routes[row["id"]]
                if route["request"]!=row["request"] or (route["manual"] and row["action"]=="Solicitar aprovação"):
                    raise Conflict
                row.update(agent=route,category=route["category"])
            try:
                db.execute("INSERT INTO reviews VALUES(?,?,?)",(cycle,row["id"],json.dumps(row)))
            except sqlite3.IntegrityError as exc:
                raise Conflict from exc
        elif op=="new":
            count=db.execute("SELECT count(*) FROM reviews WHERE cycle=?",(cycle,)).fetchone()[0]
            if count!=body.get("count") or not count:
                raise Conflict
            if len(routes)>db.execute("SELECT count(*) FROM reviews JOIN routes USING(cycle,ticket) WHERE cycle=?",(cycle,)).fetchone()[0]:
                raise Conflict
            routes={}
            latest=cycle=latest+1
            db.execute("INSERT INTO rounds VALUES(?)",(cycle,))
        records=db.execute("SELECT data FROM reviews WHERE cycle=? ORDER BY rowid",(cycle,))
        return {"routes":routes,"cycle":cycle,"latest":latest,"reviews":[json.loads(r[0]) for r in records]}
