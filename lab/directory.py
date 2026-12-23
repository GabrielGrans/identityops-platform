"""Ephemeral, pseudonymized Entra snapshots for the interactive launcher only."""
import risk
import hashlib
import hmac
import json
import os
from pathlib import Path
import secrets
import subprocess
import sys
import threading
from datetime import datetime,timezone
from time import monotonic

HERE=Path(__file__).resolve().parent

def read_graph():
    project=Path.home()/"Documents/Projects/identityops-platform"
    default=project/".venv/Scripts/python.exe"
    python=os.getenv("IAM_ENTRA_PYTHON",str(default) if default.exists() else sys.executable)
    env=os.environ.copy()
    deps=HERE.parents[1]/'iam-engine/deps'
    if deps.is_dir():
        env['PYTHONPATH']=str(deps)
    out=subprocess.run([python,str(HERE/'graph_reader.py')],cwd=HERE.parent,env=env,
                       capture_output=True,timeout=135)
    result=json.loads(out.stdout)
    if out.returncode or "error" in result:
        raise RuntimeError(result.get("error","unavailable"))
    return result

class Directory:
    def __init__(self):
        self.code=f"{secrets.randbelow(100000000):08d}"
        self.lock=threading.Lock()
        self.attempts=[]
        self.key=secrets.token_bytes(32)
        self.last=None
        self.session=None
        self.expiry=0

    def alias(self,prefix,uid):
        return prefix+'-'+hmac.new(self.key,uid.encode(),hashlib.sha256).hexdigest()[:10].upper()

    def handle(self,path,body,token):
        with self.lock:
            now=monotonic()
            if path=='unlock':
                self.attempts=[t for t in self.attempts if now-t<60]
                if len(self.attempts)>=5:
                    raise PermissionError
                self.attempts.append(now)
                if not secrets.compare_digest(str(body.get('code','')).encode(),self.code.encode()):
                    raise PermissionError
                self.last=None
                self.session=secrets.token_urlsafe(32)
                self.expiry=now+900
                return dict(token=self.session)
            if not self.session or now>=self.expiry or not secrets.compare_digest(self.session.encode(),token.encode()):
                raise PermissionError
            if path=='lock':
                self.session=None
                self.last=None
                return {}
            if path=='risk':
                if not self.last or self.last['at']!=body.get('at'):
                    raise ValueError('stale')
                result=risk.suggest(self.last['counts'])
                if monotonic()>=self.expiry:
                    raise PermissionError
                return result
            if path!='refresh':
                raise ValueError('unknown')
            data=read_graph()
            if monotonic()>=self.expiry:
                raise PermissionError
            return self.snapshot(data)

    def snapshot(self,data):
        if self.last and self.last['tenant']!=data['tenant']:
            raise RuntimeError('tenant_changed')
        users={k:self.alias('U',k) for k in data['users']}
        groups={k:self.alias('G',k) for k in data['groups']}
        pairs={(users[u],groups[g]) for g,u in data['pairs']}
        stamp=datetime.now(timezone.utc).isoformat()
        previous=self.last
        comparable=bool(previous and not previous['skipped'] and not data['skipped'])
        result=dict(at=stamp,previous=previous['at'] if previous else None,
            users=[dict(id=alias,enabled=data['users'][key]) for key,alias in users.items()],
            groups=list(groups.values()),pairs=sorted(pairs),skipped=data['skipped'],comparable=comparable,
            added=sorted(pairs-previous['pairs']) if comparable else [],
            removed=sorted(previous['pairs']-pairs) if comparable else [])
        counts=risk.indicators(result)
        result['checks']=risk.checks(counts)
        self.last=dict(counts=counts,at=stamp,tenant=data['tenant'],pairs=pairs,skipped=data['skipped'])
        return result
