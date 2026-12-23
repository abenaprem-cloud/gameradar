"""Collect public Roblox/Fortnite data once on a GitHub Actions runner, export static Pages files."""
import argparse, json, shutil, time
from concurrent.futures import ThreadPoolExecutor, as_completed
from collections import defaultdict
from pathlib import Path
import radar as r
import server

ROOT=Path(__file__).parent
OUT=ROOT/'public'

def dump(name, data):
    p=OUT/'data'/(name+'.json')
    p.parent.mkdir(parents=True,exist_ok=True)
    p.write_text(json.dumps(data,ensure_ascii=False,separators=(',',':'),allow_nan=False),encoding='utf-8')

SCAN_SECONDS=1800

def sample_major():
    """Always measure the important games before expensive catalogue discovery."""
    started=r.now();deadline=time.monotonic()+210;count=0;error=''
    with r.connect() as c:
        keys=[k for k,p in c.execute("""select id,place from games where players>=? or watch=1 or id in
            (select id from priority where until>?) or place in (select place from rol where n>=?)
            order by seen asc,players desc""",(r.TRACK_MIN,started,r.TRACK_MIN)) if not r.excluded(k,p)]
        total=len(keys)
        r.put(c,'majorPlanned',total)
        cfg=r.rules(c)
        for i in range(0,total,50):
            if time.monotonic()>deadline:
                error='Zeitbudget für Haupt-Radar erreicht';break
            if r.get(c,'pause',0)>r.now():
                error='Roblox-Abrufpause';break
            try:
                games=r.details_with_pause(c,keys[i:i+50],started);at=r.now()
                for g in games:
                    if r.record(c,g,at):
                        count+=1;r.update_signals(c,int(g['id']),at,g['playing'],cfg)
                c.commit()
            except Exception as exc:
                error=r.api.reason(exc);break
        if count:r.put(c,'last',r.now());r.put(c,'runstart',started)
        r.put(c,'majorMeasured',count);r.put(c,'majorError',error);r.put(c,'majorAt',r.now() if count else r.get(c,'majorAt',0))
        c.commit()
    print('Haupt-Radar:',count,'/',total,'gemessen',error,flush=True)
    return count,started

def update_fortnite():
    """Fresh first page plus bounded, resumable full-catalog traversal."""
    started=r.now()
    with r.connect() as c:
        r.put(c,'fnNext',started+SCAN_SECONDS);r.put(c,'fnBusy',1);c.commit()
        quick_ok=False
        try:
            first,nxt=r.api.catalog_page()
            if not first:raise ValueError('Leere Inselantwort')
            r.merge_islands(c,first,r.now(),True)
            quick_ok=True;c.commit()
            cursor=r.get(c,'fnCursor','')
            if not cursor and (not r.get(c,'fnFullVerified') or started-r.get(c,'epic',0)>=21600):
                cursor=nxt
                r.put(c,'fnPages',1);r.put(c,'fnCursor',cursor);c.commit()
                if not cursor:
                    r.put(c,'epic',r.now());r.put(c,'fnFullVerified',1)
            deadline=time.monotonic()+50
            for _ in range(12):
                if not cursor or time.monotonic()>deadline:break
                rows,next_cursor=r.api.catalog_page(cursor)
                if not rows and next_cursor:raise ValueError('Leere Epic-Seite mit Fortsetzung')
                r.merge_islands(c,rows,r.now(),True)
                r.put(c,'fnPages',r.get(c,'fnPages',1)+1)
                cursor=next_cursor
                r.put(c,'fnCursor',cursor);c.commit()
                if not cursor:
                    r.put(c,'epic',r.now());r.put(c,'fnFullVerified',1);r.put(c,'fnerror','');break
                time.sleep(.55)
            r.put(c,'fnCursor',cursor);r.put(c,'fnerror','')
        except Exception as exc:
            r.put(c,'fnerror',r.api.reason(exc))
            if not quick_ok:r.put(c,'fnQuickError',r.api.reason(exc))
            print('Fortnite-Katalog:',r.api.reason(exc),flush=True)
        finally:
            r.put(c,'fnBusy',0);c.commit()
        print('Fortnite:',c.execute('select count(*) from islands').fetchone()[0],'Inseln · Seiten',r.get(c,'fnPages',0),'· Vollscan offen:',bool(r.get(c,'fnCursor','')),flush=True)

def collect():
    r.CLOUD_ROUND=True
    with r.connect() as c:r.feeds(c,r.now())
    main,started=sample_major()
    # Fortnite is independent of Roblox discovery delays and gets its own budget.
    update_fortnite()
    with r.connect() as c:
        for source in r.api.LISTS: r.collect_list(c,source,r.now())
        for source in r.api.DIRECTORIES:
            if r.get(c,'dir:'+source,0)>r.now(): continue
            try:
                entries=r.api.directory(source);r.add_directory(c,entries,source)
                r.put(c,'dir:'+source,r.now()+86400);r.put(c,'err:'+source,'')
            except Exception as e:
                r.put(c,'err:'+source,source+' · '+r.api.reason(e));r.put(c,'dir:'+source,r.now()+7200)
            r.put(c,'directoryError',' / '.join(filter(None,(r.get(c,'err:'+key) for key in r.api.DIRECTORIES))))
            c.commit();break
        r.expand_creators(c,r.now())
        try:r.scan(c,r.now())
        except Exception as e:r.put(c,'discovery',r.api.reason(e));c.commit()
        r.put(c,'count',0);c.commit()
    # Discovery only gets a short budget. Don't measure the major games twice.
    deadline=time.monotonic()+95
    original=r.details_with_pause
    def bounded(c,batch,start):
        if time.monotonic()>deadline:raise OSError('Zeitbudget für Hintergrundsuche erreicht')
        return original(c,batch,start)
    r.details_with_pause=bounded
    try:r.cycle(skip_recent=1200)
    finally:r.details_with_pause=original
    with r.connect() as c:
        r.put(c,'count',main+r.get(c,'count',0));r.put(c,'due',started+SCAN_SECONDS)
        if main:r.put(c,'runstart',started)
        c.commit()

def update_island_metrics(c,rows,t):
    # Prioritize the matches of actually tracked games; a daily metric needn't be fetched each scan.
    keys=list(dict.fromkeys(code for g in sorted(rows,key=lambda g:-(g.get('players') or 0)) if (g.get('players') or 0)>=r.TRACK_MIN for code,_ in (g.get('matches',[])+g.get('related',[]))))
    checked={code:at for code,at in c.execute('select code,checked from island_metrics')}
    queue=sorted((k for k in keys if checked.get(k,0)<t-21600),key=lambda k:checked.get(k,0))
    deadline=time.monotonic()+35;done=0
    with ThreadPoolExecutor(max_workers=3) as pool:
        for i in range(0,min(len(queue),36),3):
            if time.monotonic()>deadline:break
            futures={pool.submit(r.api.island_day,k):k for k in queue[i:i+3]}
            limited=False
            for future in as_completed(futures):
                code=futures[future]
                try:
                    v=future.result();v['checkedAt']=r.now()
                    c.execute('replace into island_metrics values(?,?,?)',(code,v['checkedAt'],json.dumps(v)))
                    done+=1
                except r.api.HTTPError as e:
                    limited=limited or e.code==429
                    if e.code==404:c.execute('replace into island_metrics values(?,?,?)',(code,t,json.dumps({'message':'Keine öffentlichen Inselwerte','checkedAt':t})))
                except Exception:pass
            c.commit()
            if limited:break
            time.sleep(.4)
    print('Fortnite-Metriken:',done,'Inseln geprüft',flush=True)


def update_media(c,keys,t):
    # Persistent metadata cache; respect throttling and avoid one request per thumbnail.
    for k in keys:
        c.execute('insert or ignore into game_media(id) values(?)',(k,))
    c.commit()
    cached={x['id']:x for x in c.execute('select * from game_media')}
    thumb_queue=[k for k in keys if cached[k]['thumb_at']<t-6*3600]
    thumb_deadline=time.monotonic()+35
    for i in range(0,min(len(thumb_queue),200),20):
        if time.monotonic()>thumb_deadline:break
        batch=thumb_queue[i:i+20]
        try:
            values=server.galleries(batch)
            for k,urls in values.items():
                c.execute('update game_media set thumbs=?,thumb_at=? where id=?',(json.dumps(urls),t,k))
            c.commit()
        except r.api.HTTPError as e:
            if e.code==429:break
        except Exception:pass
    # Refresh legacy results once, then rotate unchecked/old titles with bounded concurrency.
    if r.get(c,'mediaVersion',0)!=2:
        c.execute('update game_media set video_at=0')
        r.put(c,'mediaVersion',2);c.commit()
        cached={x['id']:x for x in c.execute('select * from game_media')}
    queue=sorted((k for k in keys if k>0 and cached[k]['video_at']<t-24*3600),key=lambda k:cached[k]['video_at'])
    deadline=time.monotonic()+65
    checked=found=0
    with ThreadPoolExecutor(max_workers=4) as pool:
        for i in range(0,min(len(queue),100),4):
            if time.monotonic()>deadline:break
            futures={pool.submit(server.game_videos,k):k for k in queue[i:i+4]}
            limited=False
            for fut in as_completed(futures):
                try:
                    videos=fut.result();k=futures[fut]
                    c.execute('update game_media set videos=?,video_at=? where id=?',(json.dumps(videos),t,k))
                    checked+=1;found+=bool(videos)
                except r.api.HTTPError as e:
                    limited=limited or e.code==429
                except Exception:pass
            c.commit()
            if limited:break
            time.sleep(.2)
    print('Video-Prüfung:',checked,'Spiele geprüft,',found,'mit offiziellen Videos')

def export():
    if OUT.exists(): shutil.rmtree(OUT)
    OUT.mkdir()
    for name in ('index.html','ui.js','ui.css','cloud.js','favicon.svg'): shutil.copyfile(ROOT/name,OUT/name)
    (OUT/'.nojekyll').touch()
    t=r.now()
    with r.connect() as c:
        s=r.snapshot(c,t); s.update(exportedAt=t,hook=False,notify='',only=0,threshold=70,scanInterval=SCAN_SECONDS,majorMeasured=r.get(c,'majorMeasured',0),majorPlanned=r.get(c,'majorPlanned',0),majorError=r.get(c,'majorError',''),fnPages=r.get(c,'fnPages',0),fnFullPending=bool(r.get(c,'fnCursor','')),fnFullVerified=bool(r.get(c,'fnFullVerified',0)))
        for g in s['rows']: g['watch']=0;g.pop('alert',None)
        if not ARGS.export_only:update_island_metrics(c,s['rows'],t)
        dump('island_metrics',{code:json.loads(v) for code,v in c.execute('select code,result from island_metrics')})
        dump('state',s);dump('top',r.leaders(c,t));trend_inputs=[];dump('trends',r.trend_data(c,t,input_rows=trend_inputs));dump('trend-input',trend_inputs)
        dump('arrivals',[dict(x) for x in c.execute('select a.code,i.title,a.at from arrivals a join islands i on a.code=i.code where a.at>? order by a.at desc,i.title',(t-86400,))])
        observed=[dict(x) for x in c.execute('''select g.id,g.name,g.place,g.genre,g.players,g.seen,g.created,g.first, p.source,case when g.seen>g.first and pt.n is not null then g.players-pt.n end delta
            from games g left join provenance p on p.id=g.id left join points pt on pt.id=g.id and pt.t=g.first''')]
        for g in observed: g['source']=g['source'] or 'Roblox'
        rol=[dict(x) for x in c.execute('select null id,r.name,r.place,r.n players,? seen from rol r where not exists(select 1 from games where place=r.place)',(r.get(c,'rolTime'),))]
        directory=[dict(x) for x in c.execute("select id,case when name='' then 'Universe '||id else name end name,null place,null players,null seen from directory d where not exists(select 1 from games where id=d.id)")]
        observed=[g for g in observed if not r.excluded(g['id'],g['place'])]
        rol=[g for g in rol if not r.excluded(g['id'],g['place'])]
        directory=[g for g in directory if not r.excluded(g['id'],g['place'])]
        dump('catalog',observed+rol+directory)
        # Trend members use the same public titles, with freshness shown in the browser.
        members=defaultdict(list)
        for g in observed+rol:
            for tag in set(r.terms(g['name'])): members[tag].append({k:g.get(k) for k in ('id','place','name','players','seen')})
        for values in members.values(): values.sort(key=lambda g:-(g['players'] if g['players'] is not None else -1))
        dump('members',members)
        c.execute('''delete from points where t<? and id in (select g.id from games g where g.players<? and g.watch=0 and not exists(select 1 from priority p where p.id=g.id and p.until>?)) and not exists(select 1 from games g where g.id=points.id and g.first=points.t)''',(t-2*86400,r.TRACK_MIN,t))
        history=[defaultdict(list) for _ in range(64)]
        # Preserve sampling gaps and exact points for seven days, one recorded point/hour before that.
        last={}
        for key,at,n in c.execute('select id,t,n from points where t>=? order by id,t',(t-30*86400,)):
            if r.excluded(key):continue
            if at<t-7*86400:
                bucket=at//3600
                if last.get(key)==bucket: continue
                last[key]=bucket
            history[key%64][key].append([at,n])
        for i,bucket in enumerate(history): dump(f'history/{i}',bucket)
        # Keep a bounded picture lookup separate from the game catalog.
        # Prioritize the actual discovery shelves, so image choices match the dashboard.
        current=[g for g in s['rows'] if g.get('players') is not None]
        fresh=[g for g in current if not g.get('stale')]
        major=[g for g in fresh if g['players']>=r.TRACK_MIN]
        known=[g for g in current if g['players']>=r.TRACK_MIN]
        def ranked(rows,key):
            return sorted(rows,key=lambda g:(g.get(key) if g.get(key) is not None else -1,g.get('players') or 0),reverse=True)[:20]
        shelves=[
            ranked([g for g in major if (g.get('h1') or 0)>0],'score'),
            ranked([g for g in known if (g.get('first') or 0)>=t-86400],'first'),
            ranked([g for g in major if g.get('burst')],'jump'),
            ranked([g for g in major if (g.get('h1') or 0)>0],'h1'),
            ranked([g for g in fresh if g['players']<r.TRACK_MIN and (g.get('signal') or g.get('burst') or (g.get('h1') or 0)>=15)],'gain'),
            ranked(major,'score'),
            ranked(known,'players'),
        ]
        preview_keys=list(dict.fromkeys(g['id'] for shelf in shelves for g in shelf))[:140]
        keys=list(dict.fromkeys(preview_keys+[g['id'] for g in ranked(current,'score')]+[g['id'] for g in current]))[:250]
        # Covers, gallery and description are separate lazy-loaded JSON, not in every radar row.
        major_keys=[g['id'] for g in known]
        media_keys=list(dict.fromkeys(preview_keys+major_keys+keys))
        icons={}
        if not ARGS.export_only:
            for i in range(0,len(keys),50): icons.update(server.covers(keys[i:i+50]))
            update_media(c,media_keys,t)
        galleries={}
        for m in c.execute('select * from game_media'):
            if r.excluded(m['id']):continue
            galleries[m['id']]=dict(images=json.loads(m['thumbs']),videos=json.loads(m['videos']),imagesChecked=m['thumb_at'],videosChecked=m['video_at'])
        previews={k:m['images'][0] for k,m in galleries.items() if m['images']}
        # Prefer actual uploaded thumbnails; Roblox's default art is a fallback.
        if not ARGS.export_only:
            missing=[k for k in preview_keys if k not in previews][:50]
            for i in range(0,len(missing),25):previews.update(server.default_previews(missing[i:i+25]))
        dump('covers',icons);dump('previews',previews)
        descriptions={x[0]:x[1] for x in c.execute('select id,description from game_description')}
        # Shard by ID so opening a detail panel doesn't download every description.
        media=[{} for _ in range(32)]
        for k in set(descriptions)|set(galleries):
            if r.excluded(k):continue
            media[k%32][k]={**galleries.get(k,{}),'description':descriptions.get(k)}
        for i,bucket in enumerate(media):dump('media/'+str(i),bucket)
        print('Media:',len(descriptions),'descriptions,',sum(bool(m['images']) for m in galleries.values()),'galleries,',sum(bool(m['videos']) for m in galleries.values()),'games with videos')
        print('Export:',len(observed),'gemessen,',len(rol),'zusätzlich Rolimon’s,',len(directory),'Indexeinträge,',len(s['rows']),'Radar-Zeilen')
        # Game records are retained, but old points are pruned. Preserve first sample for new release growth.
        c.execute('delete from points where t<? and not exists(select 1 from games g where g.id=points.id and g.first=points.t)',(t-30*86400,))
        c.commit()
        c.execute('pragma wal_checkpoint(TRUNCATE)')
        s['exportedAt']=r.now();dump('state',s)
    total=sum(p.stat().st_size for p in OUT.rglob('*') if p.is_file())
    if total>900_000_000: raise RuntimeError('Static export exceeds safe Pages size; compact before deploying.')
    print(f'Pages export: {total/1e6:.2f} MB')

if __name__=='__main__':
    parser=argparse.ArgumentParser();parser.add_argument('--export-only',action='store_true');ARGS=parser.parse_args()
    r.init()
    if not ARGS.export_only: collect()
    export()
