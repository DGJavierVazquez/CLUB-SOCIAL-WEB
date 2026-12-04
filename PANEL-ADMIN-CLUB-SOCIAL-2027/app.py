import json, os, sqlite3, secrets, hashlib, mimetypes, urllib.parse, urllib.request, shutil
from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler
from datetime import datetime
from pathlib import Path

ROOT=Path(__file__).resolve().parent
DB=ROOT/'social_2027.db'; STATIC=ROOT/'static'; UPLOADS=ROOT/'uploads'; BACKUPS=ROOT/'backups'; PUBLISH_CONFIG=ROOT/'publish_config.json'; WEB_CONFIG=ROOT/'web_config.json'
PUBLISH_URL='https://club-social-rugby-api-2027.dg-javier-vazquez.workers.dev/api/content'
PORT=8766
ADMIN_USER=os.environ.get('SOCIAL_ADMIN_USER','admin')
ADMIN_PASSWORD=os.environ.get('SOCIAL_ADMIN_PASSWORD','Social2027!')
SESSIONS=set()

def db():
    c=sqlite3.connect(DB); c.row_factory=sqlite3.Row; c.execute('PRAGMA foreign_keys=ON'); return c

def init_db():
    c=db(); c.executescript('''
    CREATE TABLE IF NOT EXISTS categories(id INTEGER PRIMARY KEY, name TEXT UNIQUE NOT NULL, description TEXT DEFAULT '', divisions TEXT DEFAULT '', training_days TEXT DEFAULT '', training_hours TEXT DEFAULT '', venue TEXT DEFAULT '', contact_name TEXT DEFAULT '', contact_role TEXT DEFAULT 'Referente', contact_phone TEXT DEFAULT '', info TEXT DEFAULT '', photo TEXT DEFAULT '', updated_at TEXT DEFAULT CURRENT_TIMESTAMP);
    CREATE TABLE IF NOT EXISTS clubs(id INTEGER PRIMARY KEY, name TEXT UNIQUE NOT NULL, short_name TEXT DEFAULT '', shield TEXT DEFAULT '', venue TEXT DEFAULT '', address TEXT DEFAULT '', maps_url TEXT DEFAULT '', notes TEXT DEFAULT '');
    CREATE TABLE IF NOT EXISTS jornadas(id INTEGER PRIMARY KEY, name TEXT NOT NULL, tournament TEXT DEFAULT '', date TEXT NOT NULL, notes TEXT DEFAULT '', status TEXT DEFAULT 'Programada');
    CREATE TABLE IF NOT EXISTS matches(id INTEGER PRIMARY KEY, jornada_id INTEGER NOT NULL REFERENCES jornadas(id) ON DELETE CASCADE, category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL, division TEXT DEFAULT '', rival_id INTEGER REFERENCES clubs(id) ON DELETE SET NULL, condition TEXT DEFAULT 'Local', date TEXT DEFAULT '', time TEXT DEFAULT '', venue TEXT DEFAULT '', address TEXT DEFAULT '', maps_url TEXT DEFAULT '', status TEXT DEFAULT 'Programado', social_score INTEGER, rival_score INTEGER, notes TEXT DEFAULT '', featured_photo TEXT DEFAULT '', gallery_url TEXT DEFAULT '');
    ''')
    # Migraciones compatibles con bases creadas en versiones anteriores.
    match_cols={r['name'] for r in c.execute('PRAGMA table_info(matches)')}
    for col in ['featured_photo','gallery_url','competition','group_name']:
        if col not in match_cols: c.execute(f"ALTER TABLE matches ADD COLUMN {col} TEXT DEFAULT ''")
    club_cols={r['name'] for r in c.execute('PRAGMA table_info(clubs)')}
    for col in ['venue','address','maps_url']:
        if col not in club_cols: c.execute(f"ALTER TABLE clubs ADD COLUMN {col} TEXT DEFAULT ''")
    for n in ['Infantiles','Juveniles','Femenino','Plantel Superior','Rugby Inclusivo']:
        c.execute('INSERT OR IGNORE INTO categories(name) VALUES(?)',(n,))
    c.commit(); c.close()

def rowdict(r): return dict(r) if r else None

class Handler(BaseHTTPRequestHandler):
    def log_message(self,*a): pass
    def send(self,code,obj,ctype='application/json; charset=utf-8'):
        b=obj if isinstance(obj,bytes) else (json.dumps(obj,ensure_ascii=False).encode() if ctype.startswith('application/json') else str(obj).encode())
        self.send_response(code); self.send_header('Content-Type',ctype); self.send_header('Content-Length',str(len(b))); self.send_header('Cache-Control','no-store'); self.end_headers(); self.wfile.write(b)
    def body(self):
        n=int(self.headers.get('Content-Length','0')); return self.rfile.read(n) if n else b''
    def data(self): return json.loads(self.body() or b'{}')
    def authed(self):
        token=self.headers.get('Cookie','').split('social_session=',1)[-1].split(';')[0] if 'social_session=' in self.headers.get('Cookie','') else ''
        return token in SESSIONS
    def do_GET(self):
        p=urllib.parse.urlparse(self.path).path
        if p=='/': return self.serve(STATIC/'index.html')
        if p.startswith('/static/'): return self.serve(ROOT/p.lstrip('/'))
        if p.startswith('/uploads/'): return self.serve(ROOT/p.lstrip('/'))
        if p=='/api/session': return self.send(200,{'authenticated':self.authed(),'season':2027})
        if not self.authed(): return self.send(401,{'error':'Acceso no autorizado'})
        if p=='/api/publish-settings': return self.send(200,{'configured':PUBLISH_CONFIG.exists(),'endpoint':PUBLISH_URL})
        if p=='/api/web-assets-settings':
            cfg=json.loads(WEB_CONFIG.read_text(encoding='utf-8')) if WEB_CONFIG.exists() else {}
            return self.send(200,{'web_root':cfg.get('web_root','')})
        c=db()
        tables={'categories':'categories','clubs':'clubs','jornadas':'jornadas','matches':'matches'}
        if p=='/api/dashboard':
            out={t:c.execute(f'SELECT COUNT(*) n FROM {t}').fetchone()['n'] for t in tables}; out['season']=2027
            out['upcoming']= [dict(r) for r in c.execute("SELECT m.*,j.name jornada,ca.name category,cl.name rival FROM matches m LEFT JOIN jornadas j ON j.id=m.jornada_id LEFT JOIN categories ca ON ca.id=m.category_id LEFT JOIN clubs cl ON cl.id=m.rival_id WHERE m.date >= date('now','localtime') ORDER BY m.date,m.time LIMIT 8")]
            c.close(); return self.send(200,out)
        if p.startswith('/api/'): 
            key=p.split('/')[-1]
            if key not in tables: c.close(); return self.send(404,{'error':'Recurso inexistente'})
            sql={'categories':'SELECT * FROM categories ORDER BY id','clubs':'SELECT * FROM clubs ORDER BY name','jornadas':'SELECT * FROM jornadas ORDER BY date DESC,id DESC','matches':'''SELECT m.*,j.name jornada,j.date date,ca.name category,cl.name rival,cl.shield rival_shield FROM matches m LEFT JOIN jornadas j ON j.id=m.jornada_id LEFT JOIN categories ca ON ca.id=m.category_id LEFT JOIN clubs cl ON cl.id=m.rival_id ORDER BY j.date DESC,m.time'''}[key]
            rows=[dict(r) for r in c.execute(sql)]; c.close(); return self.send(200,rows)
        return self.send(404,{'error':'No encontrado'})
    def serve(self,path):
        if not path.exists() or not path.is_file(): return self.send(404,b'Not found','text/plain')
        typ=mimetypes.guess_type(str(path))[0] or 'application/octet-stream'; self.send(200,path.read_bytes(),typ)
    def do_POST(self):
        p=urllib.parse.urlparse(self.path).path
        if p=='/api/login':
            d=self.data()
            if d.get('user')==ADMIN_USER and hashlib.sha256(str(d.get('password','')).encode()).digest()==hashlib.sha256(ADMIN_PASSWORD.encode()).digest():
                token=secrets.token_urlsafe(32); SESSIONS.add(token); self.send_response(200); self.send_header('Set-Cookie',f'social_session={token}; HttpOnly; SameSite=Strict; Path=/'); self.send_header('Content-Type','application/json'); self.end_headers(); self.wfile.write(b'{"ok":true}'); return
            return self.send(401,{'error':'Usuario o contraseña incorrectos'})
        if p=='/api/logout':
            token=self.headers.get('Cookie','').split('social_session=',1)[-1].split(';')[0]; SESSIONS.discard(token); self.send_response(200); self.send_header('Set-Cookie','social_session=; Max-Age=0; Path=/'); self.end_headers(); return
        if not self.authed(): return self.send(401,{'error':'Acceso no autorizado'})
        if p=='/api/upload':
            d=self.data(); import base64
            raw=base64.b64decode(d.get('data','')); name=Path(d.get('name','archivo')).name; ext=Path(name).suffix.lower()
            if ext not in ['.png','.jpg','.jpeg','.webp']: return self.send(400,{'error':'Formato permitido: PNG, JPG o WEBP'})
            safe=secrets.token_hex(8)+ext; (UPLOADS/safe).write_bytes(raw); return self.send(200,{'path':'/uploads/'+safe})
        if p=='/api/backup':
            dest=BACKUPS/f"social_2027_{datetime.now():%Y%m%d_%H%M%S}.db"; shutil.copy2(DB,dest); return self.send(200,{'file':dest.name})
        if p=='/api/web-assets-settings':
            d=self.data(); web_root=str(d.get('web_root','')).strip().strip('\"')
            if web_root and not Path(web_root).expanduser().exists(): return self.send(400,{'error':'La carpeta indicada no existe en esta computadora'})
            if web_root and not (Path(web_root)/'index.html').is_file(): return self.send(400,{'error':'La carpeta debe contener el archivo index.html de la web'})
            WEB_CONFIG.write_text(json.dumps({'web_root':web_root},ensure_ascii=False),encoding='utf-8')
            return self.send(200,{'ok':True,'web_root':web_root})
        if p=='/api/publish-settings':
            if self.command == 'GET':
                return self.send(200,{'configured':PUBLISH_CONFIG.exists(),'endpoint':PUBLISH_URL})
            d=self.data(); token=str(d.get('token','')).strip()
            if len(token)<24: return self.send(400,{'error':'El token debe tener al menos 24 caracteres'})
            PUBLISH_CONFIG.write_text(json.dumps({'token':token}),encoding='utf-8')
            return self.send(200,{'ok':True,'configured':True})
        if p=='/api/publish':
            if not PUBLISH_CONFIG.exists():
                return self.send(400,{'error':'Primero configurá el token de publicación'})
            try:
                cfg=json.loads(PUBLISH_CONFIG.read_text(encoding='utf-8'))
                c=db()
                categories=[dict(r) for r in c.execute("SELECT * FROM categories ORDER BY id")]
                clubs=[dict(r) for r in c.execute("SELECT * FROM clubs ORDER BY name")]
                jornadas=[dict(r) for r in c.execute("SELECT * FROM jornadas ORDER BY date,id")]
                matches=[dict(r) for r in c.execute("SELECT m.*,j.name AS jornada,j.date AS date,ca.name AS category,cl.name AS rival,cl.short_name AS rival_short_name,cl.shield AS rival_shield FROM matches m LEFT JOIN jornadas j ON j.id=m.jornada_id LEFT JOIN categories ca ON ca.id=m.category_id LEFT JOIN clubs cl ON cl.id=m.rival_id ORDER BY j.date,m.time")]
                c.close()
                web_cfg=json.loads(WEB_CONFIG.read_text(encoding='utf-8')) if WEB_CONFIG.exists() else {}
                web_root=Path(web_cfg.get('web_root','')).expanduser() if web_cfg.get('web_root') else None
                if not web_root or not (web_root/'index.html').is_file():
                    return self.send(400,{'error':'Configurá primero la carpeta de la web (debe contener index.html) en Publicar en la web.'})
                def publish_image(value, folder):
                    if not value: return ''
                    raw=str(value).replace('\\','/')
                    if raw.startswith('http://') or raw.startswith('https://'): return raw
                    filename=Path(raw).name
                    source=UPLOADS/filename
                    if not source.is_file():
                        # Si ya está en la carpeta pública, conservar la ruta relativa.
                        if raw.startswith('assets/'): return raw
                        return ''
                    target_dir=web_root/'assets'/'img'/folder
                    target_dir.mkdir(parents=True,exist_ok=True)
                    shutil.copy2(source,target_dir/filename)
                    return f'assets/img/{folder}/{filename}'
                for club in clubs:
                    club['shield']=publish_image(club.get('shield'),'clubes')
                for category in categories:
                    category['photo']=publish_image(category.get('photo'),'categorias')
                for match in matches:
                    match['rival_shield']=next((cl.get('shield','') for cl in clubs if str(cl.get('id'))==str(match.get('rival_id'))),'')
                    match['featured_photo']=publish_image(match.get('featured_photo'),'partidos')
                payload={'season':2027,'published_at':datetime.utcnow().isoformat()+'Z','categories':categories,'clubs':clubs,'jornadas':jornadas,'matches':matches}
                req=urllib.request.Request(PUBLISH_URL,data=json.dumps({'content':payload},ensure_ascii=False).encode('utf-8'),headers={'Content-Type':'application/json','Accept':'application/json','Authorization':'Bearer '+cfg['token'],'User-Agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'},method='POST')
                with urllib.request.urlopen(req,timeout=25) as response:
                    result=json.loads(response.read().decode('utf-8'))
                return self.send(200,{'ok':True,'message':'Información publicada correctamente','result':result,'counts':{'categories':len(categories),'clubs':len(clubs),'jornadas':len(jornadas),'matches':len(matches)}})
            except urllib.error.HTTPError as e:
                try:
                    remote_body=e.read().decode('utf-8','replace')[:700]
                except Exception:
                    remote_body='(sin cuerpo de respuesta)'
                return self.send(502,{'error':f'Cloudflare respondió HTTP {e.code}. Respuesta: {remote_body}'})
            except Exception as e:
                return self.send(502,{'error':'Error de conexión/publicación: '+str(e)[:300]})

        if p=='/api/matches/result':
            d=self.data()
            if not d.get('id'): return self.send(400,{'error':'Falta identificar el partido'})
            c=db(); c.execute('UPDATE matches SET social_score=?, rival_score=?, status=? WHERE id=?',(d.get('social_score'),d.get('rival_score'),d.get('status','Disputado'),d['id'])); c.commit(); c.close(); return self.send(200,{'ok':True})
        if p.startswith('/api/'):
            key=p.split('/')[-1]; d=self.data(); specs={
              'categories':(['name','description','divisions','training_days','training_hours','venue','contact_name','contact_role','contact_phone','info','photo'],['name']),
              'clubs':(['name','short_name','shield','venue','address','maps_url','notes'],['name']),
              'jornadas':(['name','tournament','date','notes','status'],['name','date']),
              'matches':(['jornada_id','category_id','division','rival_id','condition','time','venue','address','maps_url','status','notes','featured_photo','gallery_url','competition','group_name'],['jornada_id'])}
            if key not in specs: return self.send(404,{'error':'Recurso inexistente'})
            cols,required=specs[key]
            if key=='matches':
                c0=db(); jr=c0.execute('SELECT date FROM jornadas WHERE id=?',(d.get('jornada_id'),)).fetchone(); c0.close()
                if not jr: return self.send(400,{'error':'Seleccioná una jornada válida'})
                d['date']=jr['date']
            if any(d.get(k) in (None,'') for k in required): return self.send(400,{'error':'Completá los campos obligatorios'})
            vals=[d.get(k) for k in cols]; c=db()
            try:
                if d.get('id'):
                    sets=','.join(k+'=?' for k in cols); c.execute(f"UPDATE {key} SET {sets} WHERE id=?",vals+[d['id']]); rid=d['id']
                else:
                    marks=','.join('?' for _ in cols); c.execute(f"INSERT INTO {key} ({','.join(cols)}) VALUES ({marks})",vals); rid=c.execute('SELECT last_insert_rowid()').fetchone()[0]
                if key=='matches': c.execute('UPDATE matches SET date=? WHERE id=?',(d['date'],rid))
                c.commit(); c.close(); return self.send(200,{'ok':True,'id':rid})
            except sqlite3.IntegrityError as e: c.close(); return self.send(400,{'error':'No se pudo guardar: '+str(e)})
        return self.send(404,{'error':'No encontrado'})
    def do_DELETE(self):
        if not self.authed(): return self.send(401,{'error':'Acceso no autorizado'})
        p=urllib.parse.urlparse(self.path); parts=p.path.strip('/').split('/')
        if len(parts)!=3 or parts[0]!='api': return self.send(404,{'error':'No encontrado'})
        table=parts[1]; rid=parts[2]
        if table not in ['categories','clubs','jornadas','matches']: return self.send(404,{'error':'Recurso inexistente'})
        c=db(); c.execute(f'DELETE FROM {table} WHERE id=?',(rid,)); c.commit(); c.close(); return self.send(200,{'ok':True})

if __name__=='__main__':
    init_db(); print('Panel Social 2027 disponible en http://127.0.0.1:8766'); print('Usuario: admin | Clave inicial: Social2027!'); ThreadingHTTPServer(('127.0.0.1',PORT),Handler).serve_forever()
