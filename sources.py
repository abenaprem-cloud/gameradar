import json, uuid, re, time, urllib.request as web
from urllib.parse import urlencode, urljoin, urlsplit
from urllib.error import HTTPError

def fetch(url, payload=None):
    req=web.Request(url, data=json.dumps(payload).encode() if payload else None,
                    headers={'User-Agent':'GameRadar/1.0 (private dashboard)','Accept':'application/json','Content-Type':'application/json'})
    with web.urlopen(req,timeout=12) as res:
        raw=res.read()
        return json.loads(raw) if raw else {}

def ids(obj):
    if isinstance(obj,dict):
        n=obj.get('universeId') or obj.get('universeID')
        if str(n).isdigit(): yield int(n)
        for x in obj.values(): yield from ids(x)
    elif isinstance(obj,list):
        for x in obj: yield from ids(x)

def discover():
    base='https://apis.roblox.com/explore-api/v1/'
    q={'sessionId':str(uuid.uuid4())}
    data=fetch(base+'get-sorts?'+urlencode(q))
    sorts=data.get('sorts',[]) if isinstance(data,dict) else data
    found=list(ids(data))
    for s in sorts:
        key=s.get('sortId')
        name=str(key)+' '+str(s.get('sortDisplayName'))
        if key and (re.search('trend|up.?and.?coming|emerging|breakout|rising|new|popular|playing now',name,re.I) or not found):
            try:
                content=fetch(base+'get-sort-content?'+urlencode(dict(q,sortId=key)))
                found=list(ids(content))+found
            except OSError: break
            time.sleep(.35)
    if not found: raise ValueError('Keine Universe-IDs')
    return list(dict.fromkeys(found))[:750]

def details(batch):
    return fetch('https://games.roblox.com/v1/games?universeIds='+','.join(map(str,batch)))['data']

def game_id(value):
    if re.fullmatch(r'[1-9]\d{0,16}',value): return int(value)
    m=re.match(r'https://(?:www\.)?roblox\.com/(?:[a-z-]+/)?games/(\d+)',value)
    if not m: raise ValueError()
    return int(fetch('https://apis.roblox.com/universes/v1/places/'+m[1]+'/universe')['universeId'])

EPIC='https://api.fortnite.com/ecosystem/v1/islands'
def catalog_page(url=None):
    """One official paginated island-list response. Never guess a missing next page."""
    url=url or EPIC+'?size=1000'
    if urlsplit(url)[:3]!=urlsplit(EPIC)[:3]:raise ValueError('Ungültiger Epic-Paginierungslink')
    d=fetch(url)
    if not isinstance(d,dict) or not isinstance(d.get('data'),list):raise ValueError('Ungültige Inselantwort')
    out={}
    for item in d['data']:
        code=item.get('code') or item.get('islandCode')
        name=item.get('title') or item.get('name')
        if name and re.fullmatch(r'\d{4}-\d{4}-\d{4}',str(code)):out[code]=name
    links=d.get('links')
    if not isinstance(links,dict) or 'next' not in links:raise ValueError('Epic-Paginierung fehlt')
    nxt=links['next']
    if isinstance(nxt,dict):nxt=nxt.get('href')
    if nxt:
        if nxt.startswith('islands?'):nxt='/ecosystem/v1/'+nxt
        nxt=urljoin(EPIC,nxt)
        if urlsplit(nxt)[:3]!=urlsplit(EPIC)[:3] or nxt==url:raise ValueError('Ungültiger Epic-Folgelink')
    return out,nxt or ''
def catalog(pages=50):
    url=EPIC+'?size=1000'
    result={}
    for page in range(pages):
        try: d=fetch(url)
        except OSError:
            if result: break
            raise
        if isinstance(d,list): d={'data':d}
        rows=d.get('data') or d.get('islands') or d.get('results') or []
        before=len(result)
        for item in rows:
            code=item.get('code') or item.get('islandCode')
            name=item.get('title') or item.get('name')
            if name and re.fullmatch(r'\d{4}-\d{4}-\d{4}',str(code)): result[code]=name
        if before==len(result) or page+1>=pages: break
        links=d.get('links') or d.get('pagination') or d.get('meta') or {}
        nxt=links.get('next') or d.get('next')
        if isinstance(nxt,dict): nxt=nxt.get('href') or nxt.get('cursor')
        if isinstance(nxt,str) and nxt.startswith('islands?'): nxt='/ecosystem/v1/'+nxt
        if isinstance(nxt,str) and nxt.startswith(('/', '?','https://')):
            url=urljoin(EPIC,nxt)
            if urlsplit(url)[:3]!=urlsplit(EPIC)[:3]: break
        elif nxt or links.get('nextCursor') or d.get('nextCursor'):
            url=EPIC+'?'+urlencode({'size':1000,'cursor':nxt or links.get('nextCursor') or d['nextCursor']})
        else: url=EPIC+'?'+urlencode({'size':len(rows),'page':page+1,'offset':(page+1)*len(rows)})
        time.sleep(.55)
    if not result: raise ValueError('Kein Katalog')
    return result

def valid_hook(url):
    return re.fullmatch(r'https://discord\.com/api/(?:v\d+/)?webhooks/\d+/[\w.-]+',url,re.ASCII)

def discord(url,message):
    if not valid_hook(url): raise ValueError()
    fetch(url,{'content':message,'allowed_mentions':{'parse':[]}})

def reason(e):
    if isinstance(e,HTTPError): return 'HTTP '+str(e.code)
    if isinstance(e,OSError): return 'Netzwerk oder DNS nicht erreichbar'
    return 'Antwort nicht verwertbar ('+type(e).__name__+')'


def island_day(code):
    """Use one common UTC date across all four metrics."""
    from datetime import datetime, timezone
    if not re.fullmatch(r'\d{4}-\d{4}-\d{4}',code): raise ValueError()
    raw=fetch(EPIC+'/'+code+'/metrics')
    data=raw.get('data',raw)
    today=datetime.now(timezone.utc).date().isoformat()
    days={}
    for metric in ('peakCCU','uniquePlayers','favorites','averageMinutesPerPlayer'):
        values=data.get(metric) or []
        if isinstance(values,dict): values=values.get('values') or values.get('data') or values.get('intervals') or []
        for point in values:
            stamp=point.get('timestamp')
            value=point.get('value')
            if type(value) not in (int,float) or value<0 or not stamp: continue
            try:when=datetime.fromisoformat(stamp)
            except (TypeError,ValueError):continue
            if when.tzinfo: when=when.astimezone(timezone.utc)
            day=when.date().isoformat()
            if day<=today: days.setdefault(day,{})[metric]=round(value,1)
    if not days: return {'message':'Keine Tageswerte verfügbar'}
    day=max((d for d in days if d<today),default=today)
    result=days[day]
    users=result.pop('uniquePlayers',None)
    fav=result.pop('favorites',None)
    if users and fav is not None: result['favRate']=round(1000*fav/users,2)
    return dict(result,day=day,partial=day==today)

# Rotate through topics, including specific combinations for smaller niches.
TOPICS="""grow steal raise escape survive collect hatch merge evolve build train
catch defend climb dig fish mine farm craft trade cook sell feed race throw
pets garden tower defense horror tycoon simulator incremental rng idle clicker parkour
obby roleplay survival brainrot anime battlegrounds dungeon monsters animals island
factory restaurant school football volleyball soccer shop forest fruit fishing
dragons farming zombies cars space ocean magic mining pirates mystery cards
speed running jump hide seek night storm prison elevator base teamwork co-op
disaster puzzles city village camping train battles racing hospital supermarket
hotel cafe food delivery gym boxing football basketball drifting pizza business
troll guessing drawing painting fashion dress makeover bakery rescue multiplayer
ragdoll physics body upgrade evolution sandbox simulator rebirth slimes bosses
treasure loot hunting dinosaurs deep sea marble random traps flood waves
multiverse apocalypse fishing cats dogs birds bees ants bugs underwater
expedition blocks lucky survival quiz math rhythm dance music hero ninja war
snow winter holiday christmas snowball sledge sledding snowman ski
tornado tsunami lava water driving trucks plane flight airport taxi transport
bikes roads football trading auctions crafting orchard gardening plants flowers
seeds candy honey fruits playground themepark amusement zoo aquarium daycare
bridges doors endless rooms maze liminal backrooms creepy scary scary story
mansion hotel monsters aliens robots army kingdom castle medieval fantasy
roguelike strategy adventure rpg dungeon incremental mining digging sand gems
crystals magnet slime magnetic sword dodge ball pass paintball knockout
trampoline punch kick lifting strength muscles fighting magic powers collector""".split()
TERMS=list(dict.fromkeys(TOPICS + [a+' '+b for b in
 ('simulator','tycoon','obby','survival','rng','incremental','tower defense','clicker','adventure','evolution','collect','defense','race','battle','merge','idle','games','escape','factory','legend','training','online','quest','challenge','story','roleplay','battle arena','puzzle','hunt','quest','survive','world','parkour','pets','hero','battlegrounds','kingdom','boss','rpg','fun','fight','arena','run','club')
 for a in ('pet','anime','brainrot','monster','zombie','garden','fish','escape','magic','dragon','food','car','space','animal','fruit','horror','farm','mining','slime','robot','school','pirate','island','block','lucky','dinosaur','ninja','city','factory','idle')]))

def search_page(term,session,token=''):
    q=urlencode(dict(searchQuery=term,sessionId=session,pageType='all',pageToken=token))
    obj=fetch('https://apis.roblox.com/search-api/omni-search?'+q)
    found=list(ids(obj))
    for group in obj.get('searchResults') or []:
        kind=str(group.get('contentGroupType','')).lower()
        for item in group.get('contents') or []:
            if not isinstance(item,dict): continue
            if kind in ('game','games','experience','experiences') or item.get('rootPlaceId'):
                key=item.get('universeId') or item.get('contentId') or item.get('id')
                if str(key).isdigit(): found.append(int(key))
    return list(dict.fromkeys(found)),obj.get('nextPageToken') or ''

def explore(cursor,known):
    fresh={}; warning=''; count=0; any_ids=False
    for _ in range(6):
        term=TERMS[(cursor+count)%len(TERMS)]
        session=str(uuid.uuid4()); token=''
        count+=1
        try:
            for page in range(3):
                out,token=search_page(term,session,token)
                any_ids=any_ids or bool(out)
                for key in out:
                    if key not in known and 0<key<2**53: fresh[key]=True
                time.sleep(.65)
                if not token or len(fresh)>=350: break
        except Exception as e:
            warning=reason(e)
            break
        if len(fresh)>=350: break
    if not any_ids and not warning: warning='Keine Spiel-IDs in Suchantworten'
    return list(fresh)[:350],(cursor+count)%len(TERMS),warning


def rolimons():
    data=fetch('https://api.rolimons.com/games/v1/gamelist')
    games=data['games']
    rows=[(int(k),v[0][:250],v[1]) for k,v in games.items()
          if k.isdecimal() and 0<int(k)<2**53 and isinstance(v,list) and len(v)>=2
          and isinstance(v[0],str) and v[0] and type(v[1])==int and 0<=v[1]<2**53]
    if not data.get('success') or len(rows)<100: raise ValueError()
    return rows

def roterminal():
    req=web.Request('https://roterminal.co/rising.md',headers={'User-Agent':'GameRadar/1.7 (private dashboard)','Accept':'text/markdown'})
    with web.urlopen(req,timeout=12) as res:
        text=res.read(1000000).decode('utf8')
    keys=dict.fromkeys(int(k) for k in re.findall(r'https://roterminal[.]co/g/([0-9]{1,16})[.]md',text) if 0<int(k)<2**53)
    if not keys: raise ValueError()
    return list(keys)[:150]


def new_titles():
    data=fetch('https://roterminal.co/api/v1/games/top?list=new&limit=25')
    return list(dict.fromkeys(x['id'] for x in data['data']['games']
                              if type(x.get('id'))==int and 0<x['id']<2**53))[:25]


# Public rankings supply candidate IDs only. Measurements always come from Roblox.
LISTS={
    'rblx maven · Releases':'https://rblxmaven.com/trends?sort=released',
    'Statroblox · Neueinsteiger':'https://statroblox.com/trending?kind=new_entry',
    'Roblox Tracker · Trending':'https://www.robloxtracker.net/rankings/trending',
    'RoPeaks':'https://ropeaks.com/',
    'Statroblox · Trends':'https://statroblox.com/trending',
    'Roblox Tracker · Hidden Gems':'https://www.robloxtracker.net/rankings/hidden-gems'
}

def list_ids(source,html):
    pattern=(r'href="https://www[.]robloxtracker[.]net/games/[^"/]+-([0-9]{1,16})"'
             if urlsplit(LISTS[source]).hostname=='www.robloxtracker.net'
             else r'href="/games/([0-9]{1,16})(?:/[^"]*)?"')
    found=dict.fromkeys(int(k) for k in re.findall(pattern,html) if 0<int(k)<2**53)
    if not found: raise ValueError('Keine Spiel-Links')
    return list(found)[:200]

def tracker(source):
    req=web.Request(LISTS[source],headers={'User-Agent':'GameRadar/1.8 (private dashboard)','Accept':'text/html'})
    with web.urlopen(req,timeout=10) as result:
        if urlsplit(result.url).hostname!=urlsplit(req.full_url).hostname: raise ValueError()
        return list_ids(source,result.read(2000000).decode('utf8','replace'))


DIRECTORIES={
 'RoTerminal':('https://roterminal.co/sitemaps/games.xml',r'https://roterminal\.co/g/(\d+)(?:-([^/]*))?'),
 'RoPeaks':('https://ropeaks.com/sitemap.xml',r'https://ropeaks\.com/games/(\d+)/([^/]*)'),
 'Roblox Tracker':('https://www.robloxtracker.net/sitemap-games.xml',r'https://www\.robloxtracker\.net/games/([^/]+)-(\d+)'),
 'rblx maven':('https://rblxmaven.com/sitemap.xml',r'https://rblxmaven\.com/games/(\d+)'),
 'Statroblox':('https://statroblox.com/sitemaps/games.xml',r'https://statroblox\.com/games/(\d+)/([^/]*)')
}

def directory_entries(source,raw):
    from xml.etree import ElementTree as ET
    from urllib.parse import unquote
    if b'<!DOCTYPE' in raw.upper(): raise ValueError()
    found={}
    for entry in ET.fromstring(raw).findall('{*}url'):
        m=re.fullmatch(DIRECTORIES[source][1],entry.findtext('{*}loc',''))
        if not m: continue
        parts=m.groups()
        if source=='Roblox Tracker': parts=parts[::-1]
        k=int(parts[0])
        if not 0<k<2**53: continue
        title=entry.findtext('{*}image/{*}title') or (unquote(parts[1] or '').replace('-',' ') if len(parts)>1 else '')
        found[k]=title[:220]
    if not found: raise ValueError()
    return found

def directory(source):
    req=web.Request(DIRECTORIES[source][0],headers={'User-Agent':'GameRadar/1.9 (private dashboard)'})
    with web.urlopen(req,timeout=25) as res:
        return directory_entries(source,res.read(16000000))

def creator_page(kind,key,cursor=''):
    if kind not in ('User','Group') or not 0<int(key)<2**53: raise ValueError()
    query=dict(accessFilter='Public',limit=50,sortOrder='Desc')
    if cursor: query['cursor']=cursor
    obj=fetch('https://games.roblox.com/v2/'+kind.lower()+'s/'+str(int(key))+'/games?'+urlencode(query))
    return {x['id']:str(x.get('name') or '')[:220] for x in obj['data']
            if type(x.get('id'))==int and 0<x['id']<2**53},obj.get('nextPageCursor') or ''

def lookup_ids(query,session,cursor=''):
    q=query.strip()
    if not q or len(q)>400 or len(cursor)>1800: raise ValueError()
    rt=re.fullmatch(r'https://(?:www\.)?roterminal\.co/g/([1-9]\d{0,15})(?:[-./?#].*)?',q,re.I)
    if rt: return [int(rt[1])],'','RoTerminal'
    if re.fullmatch(r'[1-9]\d{0,15}',q):
        keys=[int(q)]
        try: keys.append(game_id('https://www.roblox.com/games/'+q))
        except (OSError,ValueError,TypeError,KeyError): pass
        return list(dict.fromkeys(keys)),'','ID'
    owner=re.fullmatch(r'https://(?:www\.)?roblox\.com/(?:[a-z-]+/)?(users|groups|communities)/([1-9]\d{0,15})(?:[/?#].*)?',q,re.I)
    if q.startswith('@') or owner:
        if owner:
            key=int(owner[2])
            kind='User' if owner[1].lower()=='users' else 'Group'
        else:
            if not re.fullmatch(r'@[a-zA-Z0-9_]{1,20}',q): raise ValueError()
            rows=fetch('https://users.roblox.com/v1/usernames/users',dict(usernames=[q[1:]],excludeBannedUsers=True))['data']
            if not rows: return [],'','Profil'
            kind,key='User',rows[0]['id']
        games,nxt=creator_page(kind,key,cursor)
        return list(games),nxt,'Profil' if kind=='User' else 'Gruppe'
    if '://' in q: return [game_id(q)],'','Roblox-Link'
    if len(q)>100: raise ValueError()
    keys,nxt=search_page(q,session,cursor)
    return keys[:50],nxt,'Titel'
