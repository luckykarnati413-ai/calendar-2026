"""Run with python lifeos.py. No personal data is served or stored here."""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from feeds import briefing

files={'index.html':'text/html','life.js':'text/javascript','life.css':'text/css','sw.js':'text/javascript',
       'holidays.json':'application/json','manifest.json':'application/manifest+json','icons/icon-192.png':'image/png','icons/icon-512.png':'image/png'}
class Handler(BaseHTTPRequestHandler):
    def log_message(self,*args): pass
    def do_GET(self):
        if self.headers.get('Host') not in ('localhost:8080','127.0.0.1:8080'): return self.send_error(403)
        path=self.path.split('?')[0][1:] or 'index.html'
        if path=='briefing' and self.headers.get('X-LifeOS')=='briefing':
            data=briefing()
            mime='application/json'
        elif path in files:
            data=(Path(__file__).parent/path).read_bytes()
            mime=files[path]
        else: return self.send_error(404)
        self.send_response(200)
        self.send_header('Content-Type',mime)
        self.send_header('Content-Length',str(len(data)))
        self.send_header('Cache-Control','no-store')
        self.send_header('Referrer-Policy','no-referrer')
        self.send_header('Content-Security-Policy',"default-src 'self'; connect-src 'self' https://identitytoolkit.googleapis.com https://firestore.googleapis.com https://securetoken.googleapis.com; style-src 'self' 'unsafe-inline'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'")
        self.end_headers()
        self.wfile.write(data)
if __name__=='__main__':
    ThreadingHTTPServer(('127.0.0.1',8080),Handler).serve_forever()
