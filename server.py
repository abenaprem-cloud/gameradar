from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
import webbrowser,sys
from radar import *

HOST='127.0.0.1:8765'
URL='http://'+HOST
metrics_lock=threading.Lock()
metrics_cache={}
def stats(code):
    with metrics_lock:
        stamp,entry=metrics_cache.get(code,(0,None))
        if now()<stamp: return entry
        try:
            entry=api.island_day(code)
            ttl=900
        except Exception as e:
            entry={'message':api.reason(e)}
            ttl=60
        if len(metrics_cache)>=512: metrics_cache.pop(next(iter(metrics_cache)))
        metrics_cache[code]=(now()+ttl,entry)
        return entry

icon_cache={}
icon_lock=threading.Lock()
def covers(keys):
    with icon_lock:
        t=now()
        missing=[x for x in keys if icon_cache.get(x,(0,None))[0]<=t]
        if missing:
            if len(icon_cache)>12000: icon_cache.clear()
            for x in missing: icon_cache[x]=(t+600,None)
            try:
                url='https://thumbnails.roblox.com/v1/games/icons?size=150x150&format=Png&isCircular=false&universeIds='+','.join(map(str,missing))
                for item in api.fetch(url).get('data',[]):
                    k=int(item['targetId'])
                    image=item.get('imageUrl') or ''
                    if k in missing and re.fullmatch(r'https://[a-zA-Z0-9.-]+\.rbxcdn\.com/[a-zA-Z0-9/_.,%?=&-]+',image):
                        icon_cache[k]=(t+21600,image)
            except Exception:
                pass
        return {k:icon_cache[k][1] for k in keys if k in icon_cache and icon_cache[k][1]}

def galleries(keys,count=10,defaults=False):
    """Fetch up to ten public Roblox thumbnails per universe, preserving returned order."""
    if not keys:return {}
    url='https://thumbnails.roblox.com/v1/games/multiget/thumbnails?countPerUniverse='+str(count)+'&defaults='+str(defaults).lower()+'&size=768x432&format=Png&isCircular=false&universeIds='+','.join(map(str,keys))
    result={}
    for item in api.fetch(url).get('data',[]):
        k=int(item.get('universeId',0))
        if k not in keys:continue
        urls=[]
        for thumb in item.get('thumbnails',[]):
            image=thumb.get('imageUrl') or ''
            if re.fullmatch(r'https://[a-zA-Z0-9.-]+\.rbxcdn\.com/[a-zA-Z0-9/_.,%?=&-]+',image) and image not in urls:
                urls.append(image)
        result[k]=urls
    return result

def game_videos(key):
    """Approved YouTube preview videos attached by the experience creator."""
    data=api.fetch('https://games.roblox.com/v2/games/'+str(int(key))+'/media?fetchAllExperienceRelatedMedia=true')
    if not isinstance(data.get('data'),list): raise ValueError('Keine Medienantwort')
    result=[]
    for item in data['data']:
        if item.get('approved') is not True:continue
        h=item.get('videoHash') or ''
        native=str(item.get('videoId') or '')
        if item.get('assetType')=='YouTubeVideo' and re.fullmatch(r'[A-Za-z0-9_-]{11}',h) and not any(x['id']==h for x in result):
            result.append(dict(id=h,kind='youtube',title=str(item.get('videoTitle') or 'Roblox-Trailer')[:300]))
        elif item.get('assetType')=='GamePreviewVideo' and re.fullmatch(r'[0-9]{1,20}',native) and not any(x['id']==native for x in result):
            result.append(dict(id=native,kind='roblox',title=str(item.get('videoTitle') or 'Roblox-Gameplay-Video')[:300]))
    return result

def default_previews(keys):
    try:return {k:urls[0] for k,urls in galleries(keys,1,True).items() if urls}
    except Exception:return {}

def previews(keys):return default_previews(keys)

class Handler(BaseHTTPRequestHandler):
    def log_message(self,*a): pass
    def send(self,data,kind='application/json',status=200):
        if not isinstance(data,bytes): data=json.dumps(data).encode()
        self.send_response(status)
        self.send_header('Content-Type',kind+'; charset=utf-8')
        self.send_header('Cache-Control','no-store')
        self.send_header('Content-Length',str(len(data)))
        self.send_header('Content-Security-Policy',"default-src 'self'; img-src 'self' https://*.rbxcdn.com; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'")
        self.end_headers(); self.wfile.write(data)
    def do_GET(self):
        if self.headers.get('Host')!=HOST: return self.send_error(403)
        if self.path in ('/','/ui.js','/ui.css'):
            name,kind={'/':('index.html','text/html'),'/ui.js':('ui.js','text/javascript'),'/ui.css':('ui.css','text/css')}[self.path]
            return self.send((ROOT/name).read_bytes(),kind)
        with connect() as c:
            island=re.fullmatch(r'/island/(\d{4}-\d{4}-\d{4})',self.path)
            if island:
                if not c.execute('select 1 from islands where code=?',(island[1],)).fetchone():
                    return self.send_error(404)
                return self.send(stats(island[1]))
            if self.path.startswith('/covers?'):
                if not re.fullmatch(r'/covers\?\d{1,17}(,\d{1,17}){0,49}',self.path):return self.send_error(400)
                keys=list(map(int,self.path[8:].split(',')))
                allowed=[x[0] for x in c.execute('select id from games where id in ('+','.join('?'*len(keys))+')',keys)]
                return self.send(covers(allowed))
            if self.path.startswith('/previews?'):
                if not re.fullmatch(r'/previews\?\d{1,17}(,\d{1,17}){0,24}',self.path):return self.send_error(400)
                keys=list(map(int,self.path[10:].split(',')))
                allowed=[x[0] for x in c.execute('select id from games where id in ('+','.join('?'*len(keys))+')',keys)]
                return self.send(previews(allowed))
            if self.path.startswith('/releases?'):
                from urllib.parse import parse_qsl
                try: result=releases(c,now(),dict(parse_qsl(self.path.partition('?')[2])))
                except (ValueError,OverflowError): return self.send_error(400)
                return self.send(result)
            if self.path=='/top': return self.send(leaders(c,now()))
            if self.path=='/trends': return self.send(trend_data(c,now()))
            if self.path.startswith('/trend?'):
                from urllib.parse import parse_qs
                word=parse_qs(self.path.partition('?')[2]).get('word',[''])[0]
                if not word.isalpha() or len(word)>250: return self.send_error(400)
                return self.send(trend_data(c,now(),word))
            if self.path=='/arrivals':
                return self.send([dict(x) for x in c.execute('select a.code,i.title,a.at from arrivals a join islands i on a.code=i.code where a.at>? order by a.at desc,i.title',(now()-86400,))])
            if self.path.startswith('/catalog?'):
                from urllib.parse import parse_qs
                query=parse_qs(self.path.partition('?')[2]).get('q',[''])[0][:100]
                rows=c.execute('''select * from (
                    select id,name,players,seen,watch,place from games
                    union all select null,r.name,r.n,?,0,r.place from rol r
                    where not exists(select 1 from games where place=r.place)
                    union all select d.id,d.name,null,null,0,null from directory d where d.name<>'' and ?<>''
                    and not exists(select 1 from games where id=d.id))
                    where instr(lower(name),lower(?)) or cast(id as text)=? or cast(place as text)=?
                    order by lower(trim(name))=lower(?) desc,players desc,seen desc limit 101''',(get(c,'rolTime'),query,query,query,query,query))
                return self.send([dict(x) for x in rows])
            game=re.fullmatch(r'/game/([0-9]{1,16})',self.path)
            if game:
                item=game_view(c,int(game[1]),now())
                return self.send(item) if item else self.send_error(404)
            if self.path=='/state': return self.send(snapshot(c,now()))
            m=re.fullmatch(r'/history/(\d+)/(6|24|168|720)',self.path)
            if m: return self.send([tuple(r) for r in c.execute('select t,n from points where id=? and t>=? order by t',(int(m[1]),now()-int(m[2])*3600))])
        self.send_error(404)
    def do_POST(self):
        if self.headers.get('Host')!=HOST or self.headers.get('Origin')!=URL or self.headers.get('Content-Type')!='application/json': return self.send_error(403)
        try:
            length=int(self.headers['Content-Length'])
            if not 0<length<4096: raise ValueError()
            d=json.loads(self.rfile.read(length))
            with connect() as c:
                if self.path=='/lookup':
                    if get(c,'pause',0)>now(): return self.send({'error':'Roblox-Pause aktiv. Bitte später erneut versuchen.'},status=429)
                    return self.send(lookup(c,d))
                if self.path=='/watch':
                    c.execute('update games set watch=1-watch where id=?',(int(d['id']),))
                elif self.path=='/add':
                    key=api.game_id(d['value'].strip())
                    if not record(c,api.details([key])[0],now()): raise ValueError()
                    c.execute('update games set watch=1 where id=?',(key,))
                elif self.path=='/settings':
                    n=int(d['threshold'])
                    if not 0<=n<=100: raise ValueError()
                    goal=int(d.get('releaseGoal',0))
                    if not 0<=goal<=100000000: raise ValueError()
                    if d['remove']: goal=0
                    if goal!=get(c,'releaseGoal',0) or d['hook'].strip(): c.execute('delete from milestones')
                    put(c,'releaseGoal',goal)
                    put(c,'threshold',n); put(c,'only',int(bool(d['only'])))
                    hook=d['hook'].strip()
                    if d['remove'] or hook:
                        if not d['remove'] and not api.valid_hook(hook): raise ValueError()
                        put(c,'hook','' if d['remove'] else hook); put(c,'notify','')
                elif self.path=='/rules':
                    if lock.locked(): return self.send({'error':'Bitte nach dem aktuellen Lauf speichern.'},status=409)
                    save_rules(c,d)
                elif self.path=='/refresh':
                    if not lock.locked(): threading.Thread(target=cycle,args=(True,),daemon=True).start()
                elif self.path=='/test': api.discord(get(c,'hook',''),'GameRadar · Test erfolgreich')
                else: raise ValueError()
            self.send({'ok':True})
        except Exception as e: self.send({'error':'Eingabe oder Spiel-ID prüfen' if isinstance(e,(IndexError,ValueError)) else api.reason(e)},status=400)

if __name__=='__main__':
    init()
    try: server=ThreadingHTTPServer(('127.0.0.1',8765),Handler)
    except OSError:
        print('Port 8765 bereits belegt. Läuft GameRadar schon?')
        sys.exit(1)
    with connect() as c: seed_catalog(c)
    threading.Thread(target=directory_scheduler,daemon=True).start()
    threading.Thread(target=tracker_scheduler,daemon=True).start()
    threading.Thread(target=release_scheduler,daemon=True).start()
    threading.Thread(target=feed_scheduler,daemon=True).start()
    threading.Thread(target=fortnite_scheduler,daemon=True).start()
    threading.Thread(target=scheduler,daemon=True).start()
    print(URL,' · Fenster offen lassen · Strg+C zum Beenden',flush=True)
    if '--silent' not in sys.argv: webbrowser.open(URL)
    try: server.serve_forever()
    except KeyboardInterrupt: server.server_close()
