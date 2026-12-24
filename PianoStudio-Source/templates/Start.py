"""Run with Python 3. Songs live in the current user's application data folder."""
import base64
import json
import os
from pathlib import Path
import secrets
import sqlite3
import sys
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

if sys.platform == 'darwin':
    root = Path.home() / 'Library' / 'Application Support'
elif os.name == 'nt':
    root = Path(os.getenv('LOCALAPPDATA') or Path.home() / 'AppData' / 'Local')
else:
    root = Path(os.getenv('XDG_DATA_HOME') or Path.home() / '.local' / 'share')
folder = root / 'Piano Studio'
database = folder / 'Songs.sqlite3'
address = '127.0.0.1:8128'
token = secrets.token_urlsafe(32)


class Player(BaseHTTPRequestHandler):
    def reply(self, body, mime='application/json'):
        self.send_response(200)
        self.send_header('Content-Type', mime)
        self.send_header('Content-Length', str(len(body)))
        self.send_header('Cache-Control', 'no-store')
        self.send_header('X-Frame-Options', 'DENY')
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if self.headers.get('Host') != address or self.path != '/':
            self.send_error(404)
            return
        data = Path(__file__).with_name('Piano Studio.html').read_bytes()
        self.reply(data.replace(b'<!--LOCAL_PLAYER-->', b'<meta name="piano-local" content="'+token.encode()+b'">', 1), 'text/html; charset=utf-8')

    def do_POST(self):
        if (self.path != '/library' or self.headers.get('Host') != address or
                self.headers.get('X-Piano-Local') != token or
                self.headers.get('Origin') != 'http://' + address):
            self.send_error(403)
            return
        try:
            length = int(self.headers['Content-Length'])
            if not 0 < length < 23000000:
                raise ValueError()
            req = json.loads(self.rfile.read(length))
            op = req['op']
            result = {}
            with sqlite3.connect(database, timeout=10) as db:
                if op == 'list':
                    result = [dict(id=i, name=n) for i,n in db.execute('SELECT id,name FROM songs ORDER BY rowid')]
                else:
                    key = req['id']
                    if not isinstance(key,str) or not 1 <= len(key) <= 100:
                        raise ValueError()
                    if op == 'read':
                        row = db.execute('SELECT data FROM songs WHERE id=?',(key,)).fetchone()
                        if not row:
                            raise ValueError()
                        self.reply(row[0], 'application/octet-stream')
                        return
                    if op == 'remove':
                        db.execute('DELETE FROM songs WHERE id=?',(key,))
                        db.execute('INSERT OR IGNORE INTO removed VALUES (?)',(key,))
                    elif op in ('add','migrate','rename'):
                        name = req['name']
                        if not isinstance(name,str) or not name.strip() or len(name)>1024:
                            raise ValueError()
                        if op == 'rename':
                            if not db.execute('UPDATE songs SET name=? WHERE id=?',(name,key)).rowcount:
                                raise ValueError()
                        else:
                            data = base64.b64decode(req['data'], validate=True)
                            if not 0 < len(data) <= 16000000:
                                raise ValueError()
                            if op == 'migrate':
                                db.execute('INSERT OR IGNORE INTO songs SELECT ?,?,? WHERE NOT EXISTS (SELECT 1 FROM removed WHERE id=?)',(key,name,data,key))
                            else:
                                db.execute('INSERT INTO songs VALUES (?,?,?)',(key,name,data))
                    else:
                        raise ValueError()
            self.reply(json.dumps(result).encode())
        except (ValueError, KeyError, TypeError, sqlite3.Error, OSError):
            self.send_error(400,'Library operation failed')


if __name__ == '__main__':
    folder.mkdir(mode=0o700,parents=True,exist_ok=True)
    with sqlite3.connect(database) as db:
        db.execute('CREATE TABLE IF NOT EXISTS songs(id TEXT PRIMARY KEY, name TEXT NOT NULL, data BLOB NOT NULL)')
        db.execute('CREATE TABLE IF NOT EXISTS removed(id TEXT PRIMARY KEY)')
    with ThreadingHTTPServer(('127.0.0.1',8128),Player) as server:
        url = 'http://' + address + '/'
        print('Piano Studio v34 is running at',url,flush=True)
        print('Saved songs are in',database,flush=True)
        print('Keep this window open. Press Ctrl+C to stop.',flush=True)
        webbrowser.open(url)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
