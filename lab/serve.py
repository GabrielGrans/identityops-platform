"""Serve the self-contained lab and a loopback-only inference endpoint."""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import threading
import webbrowser
import rag
import reviews
import iga
import lifecycle
import policy
import directory

busy=threading.Lock()
page=rag.HERE.parent/'frontend/public/IdentityOps-Lab.html'

class Lab(BaseHTTPRequestHandler):
    def reply(self,data,mime):
        self.send_response(200)
        self.send_header("Content-Type",mime)
        self.send_header("Content-Length",str(len(data)))
        self.send_header("Cache-Control","no-store")
        self.send_header("X-Frame-Options","DENY")
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        if self.path!="/" or self.headers.get('Host')!=self.server.authority:
            return self.send_error(404)
        content=page.read_bytes().replace(b'const online=false;',b'const online=true;')
        if not self.server.directory:
            content=content.replace(b"$('enterDir').hidden=!online;",b"$('enterDir').hidden=true;")
        self.reply(content,"text/html; charset=utf-8")

    def do_POST(self):
        if (self.headers.get('Host')!=self.server.authority or
            self.headers.get('Origin')!='http://'+self.server.authority or
            self.headers.get('X-Lab')!='review'):
            return self.send_error(403)
        if self.path in ('/directory/unlock','/directory/refresh','/directory/lock','/directory/risk'):
            if self.server.directory is None:
                return self.send_error(403)
            try:
                self.connection.settimeout(5)
                length=int(self.headers.get('Content-Length','0'))
                if not 0<length<200:
                    raise ValueError
                body=json.loads(self.rfile.read(length))
                if not isinstance(body,dict):
                    raise ValueError
                op=self.path.split('/')[-1]
                if op=='risk' and not busy.acquire(False):
                    return self.send_error(409)
                try:
                    data=self.server.directory.handle(op,body,self.headers.get('X-Session',''))
                finally:
                    if op=='risk':
                        busy.release()
                return self.reply(json.dumps(data).encode(),'application/json')
            except PermissionError:
                return self.send_error(403)
            except (ValueError,OSError,RuntimeError,directory.subprocess.SubprocessError):
                return self.send_error(503)
        if (rag.os.environ.get('LAB_NO_OPEN')=='1' and rag.os.environ.get('LAB_NO_MODEL')=='1'
                and self.path.startswith(('/policy/','/explain/'))):
            return self.send_error(503)
        if self.path.startswith('/policy/'):
            code=self.path.split('/')[-1]
            if self.path!='/policy/'+code or not any(d['code']==code for d in policy.DOCS):
                return self.send_error(404)
            if not busy.acquire(False):
                return self.send_error(409)
            try:
                return self.reply(json.dumps(policy.generate(code)).encode(),'application/json')
            except (ValueError, OSError, rag.subprocess.SubprocessError):
                return self.send_error(503)
            finally:
                busy.release()
        governance = self.path in ('/iga/state','/iga/create','/iga/analyst','/iga/manager','/iga/close')
        jml = self.path in ('/jml/state','/jml/start','/jml/decide')
        if jml or governance or self.path in ('/state','/save','/new','/route'):
            try:
                self.connection.settimeout(5)
                length=int(self.headers.get('Content-Length','0'))
                if not 0<length<=16000:
                    raise ValueError
                body=json.loads(self.rfile.read(length))
                if not isinstance(body,dict) or (not jml and not governance and self.path!='/state' and 'cycle' not in body):
                    raise ValueError
                if jml:
                    data=lifecycle.run(self.path[5:],body)
                elif governance:
                    data=iga.run(self.path[5:],body)
                else:
                    data=reviews.transact(self.path[1:],body)
                return self.reply(json.dumps(data).encode(),'application/json')
            except reviews.Conflict:
                return self.send_error(409)
            except (ValueError,RecursionError):
                return self.send_error(400)
            except (OSError,reviews.sqlite3.Error):
                return self.send_error(503)
        if self.path not in ['/explain/'+str(i) for i in range(len(rag.FACTS))]:
            return self.send_error(404)
        if not busy.acquire(False):
            return self.send_error(409)
        try:
            result=rag.generate(int(self.path.rsplit('/',1)[1]))
            self.reply(json.dumps(result).encode(),'application/json')
        except (OSError,ValueError,rag.subprocess.SubprocessError):
            self.send_error(503)
        finally:
            busy.release()

if __name__=='__main__':
    if not (rag.os.environ.get("LAB_NO_OPEN")=="1" and rag.os.environ.get("LAB_NO_MODEL")=="1"):
        rag.verify()
    with ThreadingHTTPServer(('127.0.0.1',0),Lab) as server:
        server.authority='127.0.0.1:'+str(server.server_port)
        server.directory=directory.Directory() if not rag.os.environ.get("LAB_NO_OPEN") else None
        if server.directory:
            print("Codigo local do Entra ID (nao compartilhe):",server.directory.code,flush=True)
        url='http://'+server.authority+'/'
        print(url,flush=True)
        if not rag.os.environ.get('LAB_NO_OPEN'):
            webbrowser.open(url)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
