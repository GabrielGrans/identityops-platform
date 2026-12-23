"""Read just the attributes required for the local directory view."""
import json
import os
from pathlib import Path
import secrets
import sys

def collect():
    import httpx
    from dotenv import dotenv_values
    root=Path(__file__).resolve().parents[1]
    sys.path.insert(0,str(root))
    config=Path(os.environ.get("IAM_ENTRA_ENV",Path.home()/"Documents/Projects/identityops-platform/.env"))
    cfg=dotenv_values(config,interpolate=False)
    for k in ("ENTRA_ENABLED","AZURE_TENANT_ID","AZURE_CLIENT_ID","AZURE_CLIENT_SECRET"):
        os.environ[k]=cfg.get(k) or os.getenv(k,"")
    os.environ.update(ENTRA_WRITE_ENABLED="false",POSTGRES_PASSWORD=secrets.token_hex(),SECRET_KEY=secrets.token_hex())
    from backend.app.core.config import settings
    from backend.app.services.graph_client import GraphClient,GraphConfig,TokenCache,object_id,GraphError
    config=GraphConfig.from_settings(settings)
    def restrict(req):
        if req.method=="POST" and str(req.url)==f"https://login.microsoftonline.com/{config.tenant_id}/oauth2/v2.0/token":
            return
        if req.method!="GET" or not str(req.url).startswith("https://graph.microsoft.com/v1.0/"):
            raise ValueError
    with httpx.Client(follow_redirects=False,event_hooks={"request":[restrict]}) as http:
        client=GraphClient(config,http,TokenCache())
        users={}
        groups={}
        for item in client.pages("/users","id,accountEnabled"):
            users[object_id(item)]=item.get("accountEnabled")
            if len(users)>10000:
                raise GraphError("sync_limit")
        for item in client.pages("/groups","id,securityEnabled"):
            if item.get("securityEnabled") is True:
                groups[object_id(item)]=True
            if len(groups)>450:
                raise GraphError("sync_limit")
        pairs,skipped=client.direct_memberships(groups,users)
        return dict(tenant=config.tenant_id,users=users,groups=groups,pairs=sorted(pairs),skipped=skipped)

if __name__=="__main__":
    try:
        data=collect()
        if "--summary" in sys.argv:
            print({k:len(data[k]) for k in ("users","groups","pairs")})
        else:
            print(json.dumps(data))
    except Exception as error:
        print(json.dumps({"error":getattr(error,"code",None) or type(error).__name__}))
        sys.exit(1)
