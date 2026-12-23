import json, math, sqlite3, re, threading, time, unicodedata
from datetime import datetime
from pathlib import Path
from collections import defaultdict
import sources as api

ROOT=Path(__file__).resolve().parent
# Optional repository-wide exclusion list. The browser's private list is separate.
def load_exclusions():
    file=ROOT/'excluded.json'
    if not file.exists():return set(),set()
    entries=json.loads(file.read_text())
    ids={int(e['id']) for e in entries if isinstance(e,dict) and str(e.get('id','')).isdigit()}
    places={int(e['place']) for e in entries if isinstance(e,dict) and str(e.get('place','')).isdigit()}
    return ids,places
EXCLUDED_IDS,EXCLUDED_PLACES=load_exclusions()
def excluded(key=None,place=None):
    return key in EXCLUDED_IDS or place in EXCLUDED_PLACES
DB=ROOT/'data'/'radar.sqlite'
now=lambda:int(time.time())
def connect():
    DB.parent.mkdir(exist_ok=True)
    c=sqlite3.connect(DB,timeout=20)
    c.row_factory=sqlite3.Row
    return c

def init():
    with connect() as c:
        c.executescript('''pragma journal_mode=WAL;
        create table if not exists games(id integer primary key,name,place,genre,created,first,seen,players,charted default 0,watch default 0,alert default 0);
        create table if not exists points(id integer,t integer,n integer,primary key(id,t)) without rowid;
        create table if not exists islands(code text primary key,title,seen);
        create index if not exists by_seen on games(seen);
        create table if not exists arrivals(code text primary key,at integer);
        create table if not exists bursts(id integer primary key,at integer,info text);
        create table if not exists priority(id integer primary key,until integer);
        create table if not exists rol(place integer primary key,name text,n integer);
        create table if not exists rol_history(place integer,t integer,n integer,primary key(place,t)) without rowid;
        create index if not exists rol_time on rol_history(t);
        create index if not exists by_place on games(place);
        create index if not exists by_first on games(first);
        create index if not exists by_created on games(created);
        create table if not exists candidates(id integer primary key,at integer);
        create table if not exists provenance(id integer primary key,source text);
        create table if not exists milestones(id integer primary key,at integer,n integer,sent integer default 0);
        create table if not exists creators(kind text,owner integer,due integer,cursor text,primary key(kind,owner));
        create index if not exists owner_due on creators(due);
        create table if not exists directory(id integer primary key,name text,source text,checked integer default 0);
        create index if not exists directory_checked on directory(checked);
        create table if not exists settings(k text primary key,v);
        create table if not exists island_metrics(code text primary key,checked integer not null,result text not null);
        create table if not exists game_description(id integer primary key,description text not null);
        create table if not exists game_media(id integer primary key,thumbs text not null default '[]',videos text not null default '[]',thumb_at integer not null default 0,video_at integer not null default 0);''')

def get(c,k,f=None):
    row=c.execute('select v from settings where k=?',(k,)).fetchone()
    return row[0] if row else f
def put(c,k,v):
    c.execute('replace into settings values(?,?)',(k,v))

def record(c,g,t):
    n=g.get('playing')
    if type(n)!=int or n<0: return 0
    try: created=int(datetime.fromisoformat(g['created']).timestamp())
    except (ValueError,TypeError,KeyError): created=None
    key=int(g['id'])
    if excluded(key,int(g['rootPlaceId'])):return 0
    creator=g.get('creator') or {}
    if creator.get('type') in ('User','Group') and type(creator.get('id'))==int:
        c.execute('insert or ignore into creators values(?,?,0,?)',(creator['type'],creator['id'],''))
    goal=get(c,'releaseGoal',0)
    if goal and n>=goal:
        prev=c.execute('select first,players,watch from games where id=?',(key,)).fetchone()
        if prev and t-86400<prev[0]<=t and prev[1]<goal and (prev[2] or not get(c,'only')):
            c.execute('insert or ignore into milestones(id,at,n) values(?,?,?)',(key,t,n))
    c.execute('''insert into games(id,name,place,genre,created,first,seen,players) values(?,?,?,?,?,?,?,?)
     on conflict(id) do update set name=excluded.name,place=excluded.place,genre=excluded.genre,
     created=coalesce(excluded.created,games.created),seen=excluded.seen,players=excluded.players''',
     (key,g['name'],int(g['rootPlaceId']),g.get('genre_l2') or g.get('genre_l1') or g.get('genre') or 'Sonstige',created,t,t,n))
    if isinstance(g.get('description'),str):
        c.execute('insert or replace into game_description values(?,?)',(key,g['description'][:8000]))
    c.execute('insert or replace into points values(?,?,?)',(key,t,n))
    return 1

STOP=set('the an and for of to in on by or vs new update upd game games roblox fortnite beta alpha free v2 official event season chapter your my'.split())
MODES=set('tycoon empire simulator sim'.split())
WEAK=MODES | set('build grow make create steal find escape survive tower defense battle fight obby map world legend super mega ultimate climb easy hard pro real online run clicker idle'.split())
COMBAT=set('pvp boxfight boxfights boxwars buildfight buildfights zonewars aim warmup practice edits edit ffa tdm deathmatch ranked freebuild piececontrol'.split())
ALIASES={'trains':'train','trainz':'train','railways':'railway','railroads':'railroad','tycoons':'tycoon','sim':'simulator','fights':'fight','eggs':'egg','pets':'pet','animals':'animal','brainrots':'brainrot','trees':'tree','gardens':'garden','cars':'car','legends':'legend'}
THEMES={'rail':'train','railway':'train','railroad':'train','airplane':'plane','aeroplane':'plane','automobile':'car'}

def tokens(name):
    name=unicodedata.normalize('NFKC',name).casefold()
    clean=re.sub(r'\[.*?\]',' ',name)
    if not re.search(r'\w',clean): clean=name
    raw=re.findall(r'[^\W_]{2,}',clean.replace("'","").replace("’",""))
    return tuple(ALIASES.get(w,w) for w in raw if w not in STOP)

def combat(parts):
    return any(w in COMBAT or re.fullmatch(r'\d+vs?\d+',w) for w in parts) or any(
        pair in {'build fight','box fight','zone wars','piece control','red blue','free all'}
        for pair in map(' '.join,zip(parts,parts[1:])))

def build_index(c,t):
    titles={}; ix=defaultdict(set); parsed={}
    for code,title in c.execute('select code,title from islands where seen>?',(t-7*86400,)):
        titles[code]=title
        parts=tokens(title)
        parsed[code]=(parts,combat(parts) or combat(tokens(title.replace('[',' ').replace(']',' '))))
        for w in parts: ix[THEMES.get(w,w)].add(code)
    return titles,ix,dict(c.execute("select code,at from arrivals where at>?",(t-86400,))),parsed

_cache={}
_cachelock=threading.Lock()
def index(c,t):
    stamp=get(c,'epic')
    if not stamp: return build_index(c,t)
    key=(DB,stamp,get(c,'fnQuick'),get(c,'fnRev'),t//900)
    with _cachelock:
        if key not in _cache:
            _cache.clear()
            _cache[key]=build_index(c,t)
        return _cache[key]

def compare(name,catalog,genre=''):
    titles,ix,arrivals,parsed=catalog
    q=tokens(name)
    if not titles or not q: return None,[],[],[]
    anchors={THEMES.get(w,w) for w in q if w not in WEAK and not w.isdigit()}
    specific=bool(anchors)
    if not anchors: anchors={THEMES.get(w,w) for w in q}
    candidates=min((ix.get(w,()) for w in anchors),key=len)
    fighting=combat(q) or any(w in genre.lower() for w in ('shooter','fighting','battleground'))
    builder=bool(MODES.intersection(q) or 'tycoon' in genre.lower() or 'simulat' in genre.lower())
    core=tuple(THEMES.get(w,w) for w in q if w not in MODES and w!='build')
    direct=[]; related=[]
    for code in candidates:
        parts,battle=parsed[code]
        if battle and not fighting: continue
        extra=len(parts)-len(q)
        exact=parts==q
        phrase=specific and 0<=extra<=3 and len(q)>1 and any(parts[i:i+len(q)]==q for i in range(extra+1))
        if exact or phrase:
            direct.append((not exact,extra,-arrivals.get(code,0),code))
        elif builder and core and specific:
            # Require the complete subject alongside a construction or management marker.
            topic=tuple(THEMES.get(w,w) for w in parts)
            if topic[:len(core)+1]==('build',)+core and 'build' in q and len(topic)<=len(core)+4:
                related.append((0,len(parts),code))
            elif (topic[-1] in MODES and topic[-1-len(core):-1]==core and
                  (len(topic)==len(core)+1 or (len(topic)==len(core)+2 and
                   (topic[0] in {'mega','super','ultimate','idle','mini','christmas'} or
                    re.search(r'[-:–—]',titles[code]))))):
                related.append((1,len(parts),code))
    ordered=[row[-1] for row in sorted(direct)]
    return (len(ordered),[(k,titles[k]) for k in ordered[:8]],
            [(k,titles[k]) for _,_,k in sorted(related)[:3]],
            [k for k in ordered if k in arrivals])

def match(name,catalog,genre=''):
    return compare(name,catalog,genre)[:2]

def growth(c,key,t,n,h):
    target=t-h*3600
    row=c.execute('select n from points where id=? and t between ? and ? order by abs(t-?) limit 1',
                  (key,target-480,target+480,target)).fetchone()
    return round(100*(n-row[0])/row[0],2) if row and row[0] else None

def score(n,rates,age,hits):
    # Missing inputs earn no points. No ranking without any measured growth.
    if all(x is None for x in rates): return None
    momentum=sum(w*min(1,max(0,(x or 0)/lim)) for x,w,lim in zip(rates,[25,15,10],[30,80,150]))
    return min(100,round(momentum+min(20,5*math.log10(max(n,1)))+
                         (15*max(0,1-age/60) if age!=None else 0)+
                         (15/(1+hits) if hits!=None else 0)))

DEFAULTS=dict(low=10,high=5000,p15=15,n15=15,p60=25,n60=50,growth=15,minimum=100,days=30,earlyDays=30,risingDays=90,burstDays=100,double=100,jump=30)
def rules(c):
    return DEFAULTS | json.loads(get(c,'rules','{}'))

def save_rules(c,values):
    if set(values)!=set(DEFAULTS): raise ValueError()
    clean={k:int(v) for k,v in values.items()}
    if not all(1<=n<=100000000 for n in clean.values()) or clean['low']>clean['high']: raise ValueError()
    if clean['earlyDays']>=clean['risingDays']: raise ValueError()
    put(c,'rules',json.dumps(clean))

def detect(c,key,t,n,conf):
    early=burst=None
    for minutes,margin in [(60,480),(15,240)]:
        target=t-minutes*60
        row=c.execute('select n,t from points where id=? and t between ? and ? order by abs(t-?) limit 1',
                      (key,target-margin,target+margin,target)).fetchone()
        if not row: continue
        base=row[0]; gain=n-base
        if gain<=0: continue
        event=dict(minutes=minutes,base=base,gain=gain,end=n,at=t,elapsed=round((t-row[1])/60,1),
                   pct=round(100*gain/base,1) if base else None)
        if not early and conf['low']<=base<=conf['high'] and gain>=conf['n'+str(minutes)] and 100*gain>=conf['p'+str(minutes)]*base:
            early=event
        if gain>=conf['jump'] and (not base or 100*gain>=conf['double']*base):
            if not burst or gain>=burst['gain']: burst=event
    return early,burst

def signal(c,key,t,n):
    return detect(c,key,t,n,rules(c))[0]

def young(created,t,cfg):
    return created is not None and 0<=t-created<=(cfg['burstDays']*86400)

def update_signals(c,key,t,n,conf):
    early,burst=detect(c,key,t,n,conf)
    if burst:
        created=c.execute('select created from games where id=?',(key,)).fetchone()
        if not created or not young(created[0],t,conf): burst=None
    if burst:
        c.execute('replace into bursts values(?,?,?)',(key,t,json.dumps(burst)))
    if early or burst:
        c.execute('replace into priority values(?,?)',(key,t+25*3600))

TRACK_MIN=3000

def major_candidates(c):
    # Rolimon's supplies place IDs; resolve missing 3k+ entries into Universe IDs
    # within a small budget, then verify their counts directly against Roblox.
    deadline=time.monotonic()+18
    found=[]
    for place, in c.execute("""select r.place from rol r
        where r.n>=? and not exists(select 1 from games g where g.place=r.place)
        order by r.n desc limit 25""",(TRACK_MIN,)):
        if time.monotonic()>deadline: break
        try:
            k=api.game_id('https://www.roblox.com/games/'+str(place))
            if k not in found: found.append(k)
        except api.HTTPError as error:
            if error.code==429:break
        except (OSError,ValueError,KeyError):pass
        time.sleep(.35)
    return found

def plan(c,start,charts,fresh):
    # Main cadence: all known 3k+ games first, then promising smaller games,
    # fresh discoveries and a slower catalogue rotation. Never delete records.
    watched=[x[0] for x in c.execute('select id from games where watch=1')]
    major=[x[0] for x in c.execute('select id from games where players>=? order by seen asc,players desc',(TRACK_MIN,))]
    fast=[x[0] for x in c.execute('select id from priority where until>? order by until desc',(start,))]
    cfg=rules(c)
    early=[x[0] for x in c.execute("""select id from games where players between 100 and ?
        and ((created>? and players>=100) or (first>? and players>=300))
        order by seen asc,players desc limit 250""",(TRACK_MIN-1,start-30*86400,start-86400))]
    # Charts can reveal previously unknown games; don't poll known small, flat titles every round.
    chart_ready=[]
    for key in charts:
        row=c.execute('select players,seen from games where id=?',(key,)).fetchone()
        if row is None or row['players']>=TRACK_MIN or row['seen']<start-7200:
            chart_ready.append(key)
    selected=dict.fromkeys(watched+major+fast+chart_ready+early)
    # The core is always first within the runner's API/time budget.
    selected=dict.fromkeys(list(selected)[:max(3800,len(watched)+len(major))])
    for key in fresh[:400]:
        if len(selected)>=5000:break
        selected[key]=True
    for key, in c.execute('select id from games where seen<? order by seen asc,id limit 100',(start-6*3600,)):
        if len(selected)>=5000:break
        selected[key]=True
    return [k for k in selected if not excluded(k)]


_matches={}
def cached_match(name,catalog,genre):
    with _cachelock:
        return match_locked(name,catalog,genre)

def match_locked(name,catalog,genre):
    if _matches.get('index') is not catalog:
        _matches.clear()
        _matches['index']=catalog
    key=(name,genre)
    if key not in _matches: _matches[key]=compare(name,catalog,genre)
    return _matches[key]

def snapshot(c,t):
    catalog=index(c,t)
    rows=[]
    cfg=rules(c)
    bursts={k:json.loads(v) for k,v in c.execute('select id,info from bursts where at>?',(t-86400,))}
    cutoff=min(t-1200,get(c,'runstart',t-86400))
    cutoff=max(cutoff,t-86400)
    for row in c.execute('select * from games where watch=1 or players>=3000 or seen>=? or id in (select id from bursts where at>?) order by seen desc',(cutoff,t-86400)):
        g=dict(row)
        if excluded(g['id'],g['place']):continue
        age=(t-g['created'])/86400 if g['created'] and t>=g['created'] else None
        g['age']=int(age) if age!=None else None
        g['stale']=t-g['seen']>(2700 if CLOUD_ROUND else 1200)
        g['trend']=[(at,n) for at,n in c.execute('select t,n from points where id=? and t>=? order by t',(g['id'],t-21600))]
        rates=[growth(c,g['id'],g['seen'],g['players'],h) for h in (1,6,24)]
        g.update(zip(('h1','h6','h24'),rates))
        early,burst=detect(c,g['id'],g['seen'],g['players'],cfg) if t-g['seen']<86400 else (None,None)
        g['signal']=None if g['stale'] else early
        g['burst']=(burst or bursts.get(g['id'])) if young(g['created'],t,cfg) else None
        g['jump']=g['burst']['gain'] if g['burst'] else None
        g['gain']=g['signal']['gain'] if g['signal'] else None
        g['hits'],g['matches'],g['related'],recent=cached_match(g['name'],catalog,g['genre'])
        g['newFN']=[code for code in recent if catalog[2][code]>t-86400]
        g['score']=score(g['players'],rates,age,g['hits']) if not g['stale'] else None
        rows.append(g)
    extra=c.execute('select count(*) from rol r where not exists(select 1 from games g where g.place=r.place)').fetchone()[0]
    return dict(rows=rows,indexOnly=c.execute('select count(*) from directory d where not exists(select 1 from games where id=d.id)').fetchone()[0],directoryCount=c.execute('select count(*) from directory').fetchone()[0],
                ownerCount=c.execute('select count(*) from creators where due>0').fetchone()[0],
                directoryError=get(c,'directoryError',''),trackers=json.loads(get(c,'trackers','{}')),releaseGoal=get(c,'releaseGoal',0),scanTime=get(c,'scanTime'),extra=extra,rolTime=get(c,'rolTime'),rolError=get(c,'rolError'),rtTime=get(c,'rtTime'),rtError=get(c,'rtError'),fnNew=c.execute('select count(*) from arrivals where at>?',(t-86400,)).fetchone()[0],rules=cfg,searchDue=get(c,'searchDue',0),pending=c.execute('select count(*) from candidates').fetchone()[0],library=c.execute('select count(*) from games').fetchone()[0],
        added=get(c,'added',0),discovery=get(c,'discovery',''),islands=len(catalog[0]),hook=bool(get(c,'hook')),busy=lock.locked(),
        threshold=get(c,'threshold',70),only=get(c,'only',0),
        **{k:get(c,k) for k in ('last','epic','error','fnerror','notify','due','count','progress','planned','pause','fnQuick','fnNext','fnQuickError','fnBusy')})

def alert(c,t):
    hook=get(c,'hook')
    if not hook: return
    candidates=[g for g in snapshot(c,t)['rows'] if g['score']!=None and g['score']>=get(c,'threshold',70)
       and (g['watch'] or not get(c,'only')) and t-g['alert']>=21600 and not g['stale']]
    if not candidates: return
    top=sorted(candidates,key=lambda g:-g['score'])[:8]
    msg='**GameRadar · Chancen**\n'+'\n'.join(f"{g['name'][:65]} · {g['score']}/100 · {g['players']} Spieler · <https://www.roblox.com/games/{g['place']}>" for g in top)
    try: api.discord(hook,msg)
    except Exception as e: put(c,'notify',api.reason(e)); return
    c.executemany('update games set alert=? where id=?',[(t,g['id']) for g in top])
    put(c,'notify','Gesendet am '+datetime.fromtimestamp(t).strftime('%d.%m. %H:%M'))

lock=threading.Lock()
detail_lock=threading.Lock()
next_call=0
def details_with_pause(c,batch,start):
    global next_call
    batch=[k for k in batch if not excluded(k)]
    if not batch:return []
    with detail_lock:
        if now()<get(c,'pause',0): raise OSError()
        delay=next_call-time.monotonic()
        if delay>0: time.sleep(delay)
        try: return retry_details(c,batch,start)
        finally: next_call=time.monotonic()+6.2

CLOUD_ROUND=False
def retry_details(c,batch,start):
    from email.utils import parsedate_to_datetime
    for attempt in range(3):
        try:
            return api.details(batch)
        except api.HTTPError as error:
            if error.code!=429: raise
            raw=(error.headers or {}).get('Retry-After','')
            try: delay=int(raw)
            except ValueError:
                try: delay=math.ceil(parsedate_to_datetime(raw).timestamp()-time.time())
                except (TypeError,ValueError,OverflowError): delay=0
            resume=now()+max(65*(2**attempt),delay)
            put(c,'pause',resume)
            put(c,'due',max(get(c,'due',0),resume))
            c.commit()
            if CLOUD_ROUND or attempt==2 or resume>start+840: raise
            time.sleep(max(0,resume-now()))
            put(c,'pause',0)
            c.commit()

def cycle(manual=False,skip_recent=0):
    if not lock.acquire(False): return
    try:
        start=now()
        with connect() as c:
            if start<get(c,'pause',0): return
            put(c,'progress',0); put(c,'planned',0)
            due=get(c,'due',0)
            if not manual or due<=start: due=start+900
            put(c,'due',due); c.commit()
            cfg=rules(c)
            errors=[]; total=0
            try: ids=api.discover()
            except Exception as e: errors.append('Charts · '+api.reason(e)); ids=[]
            # Extra chart sources only supply candidates. Roblox validates the counts.
            leaders=[x[0] for x in c.execute('select g.id from rol r join games g using(place) where r.n>=3000 order by r.n desc limit 2000')]
            ids=list(dict.fromkeys(leaders+major_candidates(c)+json.loads(get(c,'risingIDs','[]'))+ids))
            chart=set(ids)
            known={x[0] for x in c.execute('select id from games')}
            backlog=[k for k in json.loads(get(c,'pending','[]')) if k not in known and k not in chart]
            c.execute('delete from candidates where id in (select id from games)')
            fresh=[k for k, in c.execute('select id from candidates order by at,id limit 1100') if k not in chart]
            # Reserve at most 400 of the normal discovery slots for the wider index.
            room=min(400,max(0,1100-len(backlog)-len(fresh)))
            indexed=[(k,src) for k,src in c.execute('''select id,source from directory d where checked<?
                      and not exists(select 1 from games where id=d.id) order by checked,id desc limit ?''',(start-7*86400,room))]
            fresh.extend(k for k,_ in indexed)
            c.executemany('insert or ignore into provenance values(?,?)',indexed)
            c.execute('delete from bursts where at<=?',(start-86400,))
            c.execute('delete from priority where until<=?',(start,))
            c.commit()
            pending=list(dict.fromkeys(backlog+fresh))
            ids=plan(c,start,ids,pending)
            if skip_recent:
                recent_ids={k for k, in c.execute('select id from games where seen>=?',(start-skip_recent,))}
                ids=[k for k in ids if k not in recent_ids]
            put(c,'pending',json.dumps(pending))
            put(c,'planned',len(ids)); c.commit()
            added=0
            for i in range(0,len(ids),50):
                try:
                    batch=ids[i:i+50]
                    games=details_with_pause(c,batch,start)
                    t=now()
                    for g in games:
                        if not record(c,g,t): continue
                        total+=1
                        k=int(g['id'])
                        if k not in known: added+=1
                        update_signals(c,k,t,g['playing'],cfg)
                    c.executemany('update games set charted=? where id=?',[(start,x['id']) for x in games if x['id'] in chart])
                    c.executemany('update directory set checked=? where id=?',((t,k) for k in batch))
                    c.executemany('delete from candidates where id=?',((x,) for x in batch))
                    pending=[x for x in pending if x not in batch]
                    put(c,'pending',json.dumps(pending))
                    put(c,'progress',i+len(batch))
                    c.commit()
                except Exception as e:
                    errors.append('Spieler · '+api.reason(e)); break
            if total:
                put(c,'last',now())
                put(c,'runstart',start)
            put(c,'added',added)
            if not total and not errors and not skip_recent: errors.append('Keine Messwerte')
            put(c,'count',total); put(c,'error',' / '.join(errors)); c.commit()
            send_milestones(c,now())
            alert(c,now())
    except Exception as e:
        with connect() as c: put(c,'error',api.reason(e))
    finally: lock.release()

def scheduler():
    with connect() as c:
        if not get(c,'schedule13',0):
            if get(c,'searchDue',0)<=now() and now()>=get(c,'pause',0):
                put(c,'due',now())
            put(c,'schedule13',1)
    while True:
        with connect() as c: due=get(c,'due',0)
        if due<=now(): cycle()
        time.sleep(3)




def merge_islands(c,islands,t,quick):
    # The first full import establishes a baseline. No fabricated publication dates.
    baseline=bool(get(c,'epic') or get(c,'fnQuick'))
    if baseline:
        c.executemany("insert or ignore into arrivals select ?,? where not exists(select 1 from islands where code=?)",
                      ((k,t,k) for k in islands))
    c.executemany('replace into islands values(?,?,?)',((k,v,t) for k,v in islands.items()))
    put(c,'fnRev',get(c,'fnRev',0)+1)
    put(c,'fnQuick' if quick else 'epic',t)
    put(c,'fnQuickError' if quick else 'fnerror','')

def fortnite_cycle():
    start=now()
    with connect() as c:
        full=start-get(c,'epic',0)>=21600
        put(c,'fnNext',start+900);put(c,'fnBusy',1);c.commit()
        try:
            if not get(c,'epic'):
                merge_islands(c,api.catalog(),now(),False)
                put(c,'fnQuick',now());put(c,'fnQuickError','')
                return
            merge_islands(c,api.catalog(1),now(),True)
            c.commit()
            if full:
                try: merge_islands(c,api.catalog(),now(),False)
                except Exception as e: put(c,'fnerror',api.reason(e))
        except Exception as e: put(c,'fnQuickError',api.reason(e))
        finally: put(c,'fnBusy',0)

def fortnite_scheduler():
    while True:
        try:
            with connect() as c: due=get(c,'fnNext',0)
            if due<=now(): fortnite_cycle()
        except sqlite3.Error:
            time.sleep(20)
        time.sleep(3)


def feeds(c,t):
    if t>=get(c,'rolDue',0):
        put(c,'rolDue',t+900)
        c.commit()
        try:
            rows=api.rolimons()
            with c:
                c.execute('delete from rol')
                c.executemany('insert into rol values(?,?,?)',rows)
                c.executemany('insert or replace into rol_history values(?,?,?)',((k,t,n) for k,_,n in rows))
                c.execute('delete from rol_history where t<?',(t-26*3600,))
                put(c,'rolTime',t)
                put(c,'rolError','')
        except Exception as e:
            put(c,'rolError',api.reason(e))
            if isinstance(e,api.HTTPError) and e.code==429: put(c,'rolDue',t+3600)
            c.commit()
    if t>=get(c,'rtDue',0):
        put(c,'rtDue',t+1800)
        c.commit()
        try:
            put(c,'risingIDs',json.dumps(api.roterminal()))
            put(c,'rtTime',t)
            put(c,'rtError','')
        except Exception as e:
            put(c,'rtError',api.reason(e))
            put(c,'rtDue',t+3600)
        c.commit()

def feed_scheduler():
    while True:
        try:
            with connect() as c: feeds(c,now())
        except sqlite3.Error: pass
        time.sleep(20)

def leaders(c,t):
    stamp=get(c,'rolTime',0)
    if stamp and 0<=t-stamp<=(2700 if CLOUD_ROUND else 1200):
        rows=c.execute('select r.place,r.name,r.n players,g.id from rol r left join games g using(place) order by r.n desc,r.place limit 100')
        entries=[dict(x) for x in rows if not excluded(x['id'],x['place'])]
        for g in entries:
            for hours in [1,24]:
                target=stamp-hours*3600
                prev=c.execute('select n from rol_history where place=? and t between ? and ? order by abs(t-?) limit 1',
                               (g['place'],target-480,target+480,target)).fetchone()
                if prev and prev[0]: g['h'+str(hours)]=round((g['players']/prev[0]-1)*100,1)
        return dict(source='Rolimon’s',stamp=stamp,rows=entries)
    rows=c.execute('select place,name,players,id,seen from games where seen between ? and ? order by players desc,id limit 100',(t-(2700 if CLOUD_ROUND else 1200),t))
    return dict(source='Lokale Messungen · Teilkatalog',stamp=get(c,'last'),rows=[dict(x) for x in rows if not excluded(x['id'],x['place'])])

NOISE=set('you are all from this with into out per has have win get play can but one only every more day days part plus now real simulator2 xmas limited code codes christmas halloween winter release soon early access test testing beta version just dont your our and its will than like that them they their when what who how where not available big huge best next join first summer easter special server servers map maps multi private public'.split())
# Trend labels are separate from the Fortnite title-matching vocabulary.
GENERIC=set("""
about access action admin adventure adventures after against all also and anime arcade
are arena arenas battle battlefield battleground battlegrounds battler battlers battles before best beta
blox but can cant casual catalog challenge challenges chapter chapters classic click clicker
clickers closed code codes combat competitive console coops course courses creator defence defense
difficulty does donate dont duel duels each early easy edition empire empires endless
epic event events every experience experiences extreme ffa fight fighter fighters fighting fixed
for fps free friend friends from fun get gets got group hangout hard
has have her here his horror horrors how hyper idle incremental insane into
its joins just launch legacy legend legendary lets like likes limited look mega
minigame minigames mmorpg mobile mod modded more multiplayer music must mysteries mystery need
new not now obbies obby obbying obbyist obbys obi obstacle obstacles off official
online only open original other over parkour parkours part parts people place places
platformer player players popular puzzle puzzles pve pvp race races racing realistic reborn
release releases remake remastered revamp revamped reward rewards rework rng roblox role roleplay
roleplaying roleplays royale rpg rpgs sandbox scary season seasons secret server servers she
shooter shooters shooting simulador simuladores simulation simulations simulator simulators singleplayer social some soon
sports stage stages stories story strategy strongest studio studios super survival survivalist survivals
td test testing tests than that the their them there these things this
those through time tower towers tycon tycons tycoon tycoons tycoonz ultimate ultra under
until untitled update updated updates version vip voxel want what when where who
why will with without world worlds xbox you your
""".split())
TREND_FORMS={'ragdolls':'ragdoll','throwing':'throw','throws':'throw','thrown':'throw',
             'animal':'animals','brainrots':'brainrot','stealing':'steal','steals':'steal',
             'growing':'grow','building':'build','plants':'plant','zombies':'zombie',
             'monsters':'monster','planes':'plane','bikes':'bike','wings':'wing','nights':'night'}

def terms(name):
    for w in set(tokens(name))-NOISE-GENERIC:
        if len(w)>=3 and w.isalpha(): yield TREND_FORMS.get(w,w)

def trend_data(c,t,term=None,input_rows=None):
    # Compare identical places within the same feed. Never count a place twice.
    stamp=get(c,'rolTime',0)
    recent=0<=t-stamp<=(2700 if CLOUD_ROUND else 1200)
    base={}
    if recent:
        base=dict(c.execute('select place,n from rol_history where t between ? and ? order by abs(t-?) desc',(stamp-4080,stamp-3120,stamp-3600)))
    groups={}; members=[]
    query="""select g.id,g.place,coalesce(g.name,r.name),g.players,g.seen,r.n from games g left join rol r using(place)
        union all select null,r.place,r.name,null,null,r.n from rol r where not exists(select 1 from games g where g.place=r.place)"""
    for key,place,name,n,seen,rn in c.execute(query):
        if not name or not place or excluded(key,place): continue
        tags=set(terms(name))
        if term and term not in tags: continue
        before=None
        if recent and rn is not None:
            n,seen,before=rn,stamp,base.get(place)
        elif seen and 0<=t-seen<=(2700 if CLOUD_ROUND else 1200):
            row=c.execute('select n from points where id=? and t between ? and ? order by abs(t-?) limit 1',(key,seen-4080,seen-3120,seen-3600)).fetchone()
            if row: before=row[0]
        else: n=None
        if input_rows is not None:input_rows.append(dict(id=key,place=place,words=sorted(tags),players=n,before=before))
        if term:
            members.append(dict(id=key,place=place,name=name,players=n,seen=seen))
            continue
        for w in tags:
            item=groups.setdefault(w,dict(word=w,count=0,live=0,players=0,largest=0,paired=0,base=0,gain=0,up=0))
            item['count']+=1
            if n is None: continue
            item['live']+=1
            item['players']+=n
            item['largest']=max(item['largest'],n)
            if before is not None:
                item['paired']+=1
                item['base']+=before
                item['gain']+=n-before
                item['up']+=n>before
    if term: return sorted(members,key=lambda g:-(g['players'] if g['players'] is not None else -1))
    result=[]
    for item in groups.values():
        if item['count']<2: continue
        item['rate']=round(100*item['gain']/item['base'],1) if item['base'] else None
        item['hot']=item['up']>=3 and item['up']*2>item['paired'] and item['gain']>=50 and (item['rate'] or 0)>=10
        result.append(item)
    return sorted(result,key=lambda x:(not x["live"],-x["players"],x["word"]))


def releases(c,t,params):
    field='created' if params.get('by')=='created' else 'first'
    hours=max(1,min(24*36500,int(params.get('hours',24))))
    offset=max(0,int(params.get('offset',0)))
    low=max(0,int(params.get('min') or 0))
    high=max(0,int(params['max'] if params.get('max') not in (None,'') else 2147483647))
    genre=params.get('genre','')[:150]
    q=params.get('q','').strip()[:100]
    where=f""" from games where {field} between ? and ? and players between ? and ?
              and (?='' or genre=?) and instr(lower(name),lower(?))"""
    args=(t-hours*3600,t,low,high,genre,genre,q)
    total=c.execute('select count(*)'+where,args).fetchone()[0]
    genres=[g for g, in c.execute('select distinct genre from games order by genre') if g]
    catalog=index(c,t)
    rows=[]
    for row in c.execute('select id,name,genre,place,players,first,seen,created,watch'+where+
                         f' order by {field} desc, id desc limit 100 offset ?',(*args,offset)):
        g=dict(row)
        base=c.execute('select n from points where id=? and t=?',(g['id'],g['first'])).fetchone()
        src=c.execute('select source from provenance where id=?',(g['id'],)).fetchone()
        g['source']=src[0] if src else 'Roblox'
        g['delta']=g['players']-base[0] if base and g['seen']>g['first'] else None
        g['stale']=t-g['seen']>(2700 if CLOUD_ROUND else 1200)
        g['hits'],g['matches'],g['related'],recent=cached_match(g['name'],catalog,g['genre'])
        g['newFN']=[k for k in recent if catalog[2][k]>t-86400]
        rows.append(g)
    return dict(rows=rows,genres=genres,total=total,now=t,offset=offset,
                scan=get(c,'scanTime'),due=max(get(c,'searchDue',0),get(c,'pause',0)),warning=' · '.join(filter(None,[get(c,'discovery',''),get(c,'newError','')])))

def send_milestones(c,t):
    goal=get(c,'releaseGoal',0)
    hook=get(c,'hook')
    if not goal or not hook: return
    events=c.execute("""select g.id,g.name,g.place,m.n from milestones m join games g using(id)
        where sent=0 and m.at>? and (g.watch or ?=0) order by m.at limit 8""",(t-86400,get(c,'only',0))).fetchall()
    if not events: return
    msg=f'**New Releases · Schwelle {goal} Spieler erreicht**\n'+'\n'.join(
        f'{name[:65]} · {n} Spieler · <https://www.roblox.com/games/{place}>' for _,name,place,n in events)
    try: api.discord(hook,msg)
    except Exception as e: put(c,'notify',api.reason(e)); return
    c.executemany('update milestones set sent=1 where id=?',[(x[0],) for x in events])

def scan(c,t):
    if t<max(get(c,'searchDue',0),get(c,'pause',0)): return
    known={k for k, in c.execute('select id from games union select id from candidates')}
    known.update(json.loads(get(c,'pending','[]')))
    known.update(EXCLUDED_IDS)
    if len(known)>0 and c.execute('select count(*) from candidates').fetchone()[0]>=2100:
        put(c,'searchDue',t+300)
        put(c,'discovery','Warteschlange voll')
        c.commit()
        return
    put(c,'searchDue',t+300)
    c.commit()
    fresh,cursor,warning=api.explore(get(c,'cursor',0),known)
    fresh=[k for k in fresh if not excluded(k)]
    if t>=get(c,'newDue',0):
        try:
            new=[k for k in api.new_titles() if k not in known]
            c.executemany('insert or ignore into provenance values(?,?)',((k,'RoTerminal') for k in new))
            fresh=list(dict.fromkeys(new+fresh))
            put(c,'newError','')
            put(c,'newDue',t+1800)
        except Exception as exc:
            put(c,'newError','RoTerminal · '+api.reason(exc))
            put(c,'newDue',t+3600)
    put(c,'cursor',cursor)
    put(c,'scanTime',now())
    put(c,'discovery',warning)
    if warning: put(c,'searchDue',t+1800)
    c.executemany('insert or ignore into candidates values(?,?)',((k,t) for k in fresh))
    c.commit()
    # Fast first sample. The main rotation collects any remaining candidates.
    batch=fresh[:50]
    if batch:
        games=details_with_pause(c,batch,t)
        at=now()
        for g in games:
            if not c.execute('select 1 from games where id=?',(g['id'],)).fetchone():
                record(c,g,at)
        c.executemany('delete from candidates where id=?',((k,) for k in batch))
        c.commit()

def release_scheduler():
    with connect() as c:
        if not get(c,'scan18') and not get(c,'discovery'):
            put(c,'searchDue',0)
        put(c,'scan18',1)
    while True:
        try:
            with connect() as c: scan(c,now())
        except Exception as exc:
            try:
                with connect() as c: put(c,'discovery',api.reason(exc))
            except sqlite3.Error: pass
        time.sleep(5)


def collect_list(c,source,t):
    status=json.loads(get(c,'trackers','{}'))
    if status.get(source,{}).get('next',0)>t: return
    try:
        ids=api.tracker(source)
        known=set(json.loads(get(c,'pending','[]')))
        missing=[k for k in ids if k not in known and not c.execute(
            'select id from games where id=? union all select id from candidates where id=?',(k,k)).fetchone()]
        c.executemany('insert or ignore into candidates values(?,?)',((k,t) for k in missing))
        c.executemany('insert or ignore into provenance values(?,?)',((k,source) for k in missing))
        status[source]=dict(at=t,count=len(ids),added=len(missing),next=t+3600)
    except (OSError,ValueError,TypeError) as e:
        status[source]=dict(at=t,error=api.reason(e),next=t+7200)
    put(c,'trackers',json.dumps(status))
    c.commit()

def tracker_scheduler():
    while True:
        for source in api.LISTS:
            try:
                with connect() as c: collect_list(c,source,now())
            except sqlite3.Error: pass
            time.sleep(5)
        time.sleep(30)


def add_directory(c,entries,source):
    c.executemany("""insert into directory(id,name,source) values(?,?,?)
       on conflict(id) do update set name=excluded.name,source=excluded.source
       where directory.name='' or excluded.source='Roblox-Profil'""",((k,name,source) for k,name in entries.items()))

def expand_creators(c,t):
    if t<get(c,'ownerDue',0): return
    row=c.execute('select kind,owner,cursor from creators where due<=? order by due,owner desc limit 1',(t,)).fetchone()
    if not row: return
    kind,owner,cursor=row
    try:
        games,nxt=api.creator_page(kind,owner,cursor)
        add_directory(c,games,'Roblox-Profil')
        if nxt==cursor: nxt=''
        due=t+(120 if nxt else 7*86400)
        put(c,'ownerDue',t+60)
    except (OSError,ValueError,KeyError,TypeError) as exc:
        due=t+86400
        nxt=cursor
        put(c,'ownerDue',t+(1800 if getattr(exc,'code',0)==429 else 120))
    c.execute('update creators set due=?,cursor=? where kind=? and owner=?',(due,nxt,kind,owner))
    c.commit()

# The personal starting link is only a lookup instruction, never a player measurement.
START_LINKS=()
def seed_catalog(c):
    for link in START_LINKS:
        key=api.lookup_ids(link,'')[0][0]
        if c.execute('select 1 from games where id=?',(key,)).fetchone(): continue
        c.execute('insert or ignore into candidates values(?,?)',(key,0))
        c.execute("insert or ignore into provenance values(?,'Eigener Spiellink')",(key,))
    c.commit()

def directory_scheduler():
    while True:
        try:
            with connect() as c:
                t=now()
                for source in api.DIRECTORIES:
                    if get(c,'dir:'+source,0)>t: continue
                    try:
                        entries=api.directory(source)
                        add_directory(c,entries,source)
                        put(c,'dir:'+source,t+86400)
                        put(c,'err:'+source,'')
                    except Exception as exc:
                        put(c,'dir:'+source,t+7200)
                        put(c,'err:'+source,source+' · '+api.reason(exc))
                    put(c,'directoryError',' / '.join(filter(None,(get(c,'err:'+k) for k in api.DIRECTORIES))))
                    c.commit()
                    break
                expand_creators(c,now())
        except sqlite3.Error: pass
        time.sleep(15)


def title_key(text):
    return ''.join(re.findall(r'[^\W_]+',unicodedata.normalize('NFKC',re.sub(r'\[.*?\]',' ',text)).casefold()))

def one_edit(a,b):
    if len(a)>len(b): return one_edit(b,a)
    if len(b)-len(a)>1: return False
    for i,(x,y) in enumerate(zip(a,b)):
        if x!=y:
            if len(a)!=len(b): return a[i:]==b[i+1:]
            return a[i+1:]==b[i+1:] or (a[i:i+2]==b[i:i+2][::-1] and a[i+2:]==b[i+2:])
    return True

def title_hints(c,q):
    # Profile listings may use an older spelling than the localized game page.
    target=title_key(q)
    if not target: return []
    exact=[];similar=[]
    for key,name in c.execute("""select id,name from games where name is not null
                     union all select id,name from directory where name<>''"""):
        word=title_key(name)
        if word==target: exact.append(key)
        elif len(target)>=7 and len(similar)<10 and one_edit(target,word): similar.append(key)
    return list(dict.fromkeys(exact[:8]+similar[:2]+exact[8:]+similar[2:]))[:10]

def lookup(c,d):
    from uuid import UUID,uuid4
    q=d['q'].strip()
    session=str(UUID(d['session'])) if d.get('session') else str(uuid4())
    cursor=d.get('cursor','')
    hints=[]
    if q and not cursor and not q.startswith('@') and '://' not in q and not q.isdecimal():
        hints=title_hints(c,q)
    warning=''
    try: keys,nxt,source=api.lookup_ids(q,session,cursor)
    except OSError as e:
        if not hints: raise
        keys,nxt,source=[], '', 'Titel'
        warning=api.reason(e)
    if source=='Titel' and not cursor:
        try:
            extra=api.fetch('https://roterminal.co/api/v1/games/search?'+api.urlencode({'q':q}))['data']['games']
            hints.extend(x['id'] for x in extra if type(x.get('id'))==int and 0<x['id']<2**53)
        except (OSError,ValueError,TypeError,KeyError): pass
    keys=list(dict.fromkeys(hints[:10]+keys+hints[10:]))[:50]
    if not keys: return dict(rows=[],session=session,cursor=nxt,source=source,added=0,warning=warning)
    details=details_with_pause(c,keys,now())
    stamp=now()
    added=0
    rows=[]
    for g in details:
        k=g.get('id')
        if k not in keys or not g.get('rootPlaceId') or not g.get('name'): continue
        prev=c.execute('select watch from games where id=?',(k,)).fetchone()
        if not record(c,g,stamp): continue
        if not prev:
            added+=1
            c.execute("insert or ignore into provenance values(?,'Direktsuche')",(k,))
        rows.append(dict(id=k,name=g['name'],place=int(g['rootPlaceId']),seen=stamp,players=g['playing'],
                         creator=(g.get('creator') or {}).get('name',''),visits=g.get('visits'),watch=prev[0] if prev else 0))
    c.commit()
    rows.sort(key=lambda x:(x['name'].strip().casefold()!=q.casefold(),keys.index(x['id'])))
    return dict(rows=rows,session=session,cursor=nxt if nxt!=cursor else '',source=source,added=added,warning=warning)


def game_view(c,k,t):
    row=c.execute('select * from games where id=?',(k,)).fetchone()
    if not row: return None
    g=dict(row)
    catalog=index(c,t)
    g['hits'],g['matches'],g['related'],recent=cached_match(g['name'],catalog,g['genre'])
    g['newFN']=[code for code in recent if catalog[2][code]>t-86400]
    return g
