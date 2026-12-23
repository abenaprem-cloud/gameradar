const $=q=>document.querySelector(q), all=q=>[...document.querySelectorAll(q)], el=id=>$('#'+id)
const fmt=n=>n==null?'—':n.toLocaleString('de-DE'), date=t=>t?new Date(t*1000).toLocaleString('de-DE',{dateStyle:'short',timeStyle:'short'}):'—'
const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const pct=n=>n==null?'<span class="muted">—</span>':'<span class="'+(n<0?'down':n>0?'up':'')+'">'+(n>0?'+':'')+fmt(n)+' %</span>'
const paths={
 ban:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M6 6l12 12',
 x:'M6 6l12 12M18 6 6 18',
 grid:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
 star:'m12 2 3 6.6 7 1-5.1 5 .9 7-5.8-3.3-5.8 3.3.9-7-5.1-5 7-1z',
 lock:'M5 10h14v11H5z M8 10V7a4 4 0 0 1 8 0v3 M12 14v3',
 bell:'M5 10a7 7 0 0 1 14 0c0 6 2 6 2 8H3c0-2 2-2 2-8M10 21h4',
 radar:'M21 10a9.3 9.3 0 1 1-7-7 M16 12a4 4 0 1 1-4-4 M12 12 21 3',
 trend:'M2 18 9 11l4 4 9-10m-7 0h7v7',
 spark:'m10 3 2.4 6.6L19 12l-6.6 2.4L10 21l-2.4-6.6L1 12l6.6-2.4z M19 2v6 M16 5h6',
 clock:'M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 1 1 19 0M12 6v6l4 2',
 bolt:'M14 2 3 14h8l-1 8 11-13h-8z',
 users:'M3 20v-1a6 5 0 0 1 12 0v1M12.5 7.5a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0M16 4a3.5 3.5 0 0 1 0 7m1 3q5 1 5 6',
 fire:'M12 2c1 6-5 7-3 12-2-1-3-3-3-4C-2 25 25 27 19 10l-2 3q0-7-5-11Z',
 layers:'M2 7 12 2l10 5-10 5z M2 12l10 5 10-5M2 17l10 5 10-5',
 box:'M3 7l9-5 9 5v10l-9 5-9-5z M3 7l9 5 9-5 M12 12v10 M7.5 4.5l9 5',
 island:'M2 19q2-3 5 0t5 0 5 0 5 0 M3 15l6-9 4 6 3-4 5 7M17 3h.1',
 tune:'M3 6h4m4 0h10M3 12h10m4 0h4M3 18h6m4 0h8M7 4h4v4H7zM13 10h4v4h-4zM9 16h4v4H9z',
 info:'M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 1 1 19 0 M12 11v6 M12 7v.3',
 refresh:'M20 5v6h-6 M4 19v-6h6 M20 11a8 8 0 0 0-15-3 M4 13a8 8 0 0 0 15 3',
 plus:'M12 4v16 M4 12h16',signal:'M4 20v-3 M9 20v-8 M14 20V8 M19 20V4',
 search:'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0M16 16l5 5',
 filter:'M3 5h18l-7 8v6l-4 2v-8z',
 gem:'M2 9l5-6h10l5 6-10 12z M2 9h20M12 21 8 9l4-6 4 6z'
}
function icon(name){
 return '<svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><path d="'+paths[name]+'"/></svg>'
}
all('[data-icon]').forEach(x=>x.insertAdjacentHTML('afterbegin',icon(x.dataset.icon)))
const TRACK_MIN=3000
const tabs=['Ab 3.000 Spielern','Wachstum','Neu erstellt','New Releases','Frühstarter','Aufsteiger','Comebacks','50–1.000 Spieler','Explosionen','Neue Konkurrenz','Trends','Top 100','Top-Chancen','Frühwarnsystem']
function artwork(i){
 const art=Array.from({length:15},(_,j)=>{
  const t=j/14
  const rotate=[-31,22,-18,42][i]+t*[55,80,-54,28][i]
  const x=74+[-30,26,12,-14][i]*t,y=53+[-5,18,-20,12][i]*t
  return '<ellipse cx="'+x+'" cy="'+y+'" rx="'+(46-11*t)+'" ry="'+(12+18*t)+'" transform="rotate('+rotate+' '+x+' '+y+')" opacity="'+(.25+t*.68)+'"/>'
 }).join('')
 return '<svg class="art" viewBox="0 0 145 110" fill="none" stroke="currentColor" aria-hidden="true">'+art+'</svg>'
}
const coverMap=new Map()
let coverTimer
function paintCovers(){
 if(typeof window==='undefined')return
 const missing=[]
 all('[data-cover]').forEach(n=>{
   const k=n.dataset.cover,src=coverMap.get(k)
   if(src&&!n.querySelector('img')){
     const im=new Image()
     im.alt='';im.loading='lazy';im.referrerPolicy='no-referrer'
     im.onerror=()=>{im.remove();coverMap.set(k,null)}
     im.src=src;n.append(im)
   }else if(!coverMap.has(k))missing.push(k)
 })
 clearTimeout(coverTimer)
 if(!missing.length)return
 coverTimer=setTimeout(async()=>{
   const batch=[...new Set(missing)].slice(0,50)
   try{
    const r=await radarFetch('/covers?'+batch.join(','))
    if(!r.ok)return
    const map=await r.json()
    batch.forEach(k=>coverMap.set(k,map[k]||null))
    paintCovers()
   }catch{}
 },350)
}
function avatar(g){
 const letters=(g.name.replace(/\[.*?\]/gu,'').match(/[\p{L}\d]+/gu)||['GR']).slice(0,2).map(x=>Array.from(x)[0]).join('').toUpperCase()
 return '<span class="avatar" style="--h:'+((g.id*47)%360)+'" data-cover="'+g.id+'">'+esc(letters)+'</span>'
}
function spark(g,scope='s'){
 const pts=g.trend||[]
 if(pts.length<2)return '<span class="muted" title="Noch zu wenige Messwerte">—</span>'
 const v=pts.map(x=>x[1]),min=Math.min(...v),max=Math.max(...v),last=pts.at(-1)[0],span=last-pts[0][0]||1
 const x=t=>+(3+98*(t-pts[0][0])/span).toFixed(1),y=n=>min===max?16:+(29-25*(n-min)/(max-min)).toFixed(1)
 const hue=g.stale||v.at(-1)===v[0]?'#8991aa':v.at(-1)>v[0]?'#41dfaa':'#ff7186'
 const groups=[]
 pts.forEach(([t,n],i)=>{if(!i||t-pts[i-1][0]>2700)groups.push([]);groups.at(-1).push([x(t),y(n)])})
 const uid=scope+g.id
 return '<svg class="spark" viewBox="0 0 104 34" style="color:'+hue+'" aria-label="Spielerverlauf"><title>'+fmt(v[0])+' → '+fmt(v.at(-1))+' Spieler · '+date(pts[0][0])+' – '+date(last)+'</title><defs><linearGradient id="'+uid+'" x2="0" y2="1"><stop stop-color="currentColor" stop-opacity=".24"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></linearGradient></defs>'+groups.slice(1).map((a,i)=>'<path d="M'+groups[i].at(-1).join(',')+'L'+a[0].join(',')+'" fill="none" stroke="currentColor" stroke-width="1.2" stroke-dasharray="3 3" opacity=".6"/>').join('')+groups.map(a=>a.length===1?'<circle cx="'+a[0][0]+'" cy="'+a[0][1]+'" r="1.7" fill="currentColor"/>':'<path d="M'+a.join('L')+'V34H'+a[0][0]+'Z" fill="url(#'+uid+')"/><path d="M'+a.join('L')+'" stroke="currentColor" fill="none" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>').join('')+'<circle cx="101" cy="'+y(v.at(-1))+'" r="2.3" fill="currentColor"/></svg>'
}
function scoreBar(n){
 if(n==null)return '<span class="muted" title="Noch kein Vergleichswert">—</span>'
 const col=n>=70?'#49e3b2':n>=45?'#b4a1ff':'#949fba'
 return '<span class="meter" style="--c:'+col+'"><b>'+n+'</b><i><u style="width:'+n+'%"></u></i></span>'
}
function row(g){
 const showGain=ageTab(tab)||tab===8
 const extra=!showGain&&(g.burst||g.signal)?badge(g):''
 return '<tr data-id="'+g.id+'"><td><button title="Watchlist" aria-label="Watchlist umschalten" class="'+(g.watch?'gold':'')+'">'+icon('star')+'</button></td><td><div class="game">'+avatar(g)+'<div class="name"><b title="'+esc(g.name)+'">'+esc(g.name)+'</b><small>'+esc(g.genre)+(g.newFN?.length?' · Neue FN-Insel':'')+(g.stale?' · Veraltet '+date(g.seen):'')+'</small></div>'+extra+'</div></td><td class="players">'+fmt(g.players)+'</td><td>'+(showGain?badge(g):spark(g))+'</td><td>'+pct(g.h1)+'</td><td>'+pct(g.h6)+'</td><td>'+pct(g.h24)+'</td><td>'+(g.age==null?'—':g.age+' T')+'</td><td>'+fmt(g.hits)+'</td><td>'+scoreBar(g.score)+'</td></tr>'
}
el('sources').onclick=()=>{
 const panel=el('details');panel.hidden=!panel.hidden
 el('sources').setAttribute('aria-expanded',!panel.hidden)
}
if(typeof window!=='undefined'){
 window.addEventListener('keydown',e=>{
  if(e.key==='/'&&!el('modal').open&&!e.ctrlKey&&!e.metaKey&&!['INPUT','SELECT'].includes(e.target.tagName)){
   e.preventDefault();if(feedMode||visual&&tab===0&&!watch)el('globalFind').click();else el(tab===3?'releaseSearch':tab===10?'wordSearch':'query').focus()
  }
 })
}

const defaults={low:10,high:5000,p15:15,n15:15,p60:25,n60:50,growth:15,minimum:100,days:30,earlyDays:30,risingDays:90,burstDays:100,double:100,jump:30}
let cfg={...defaults}
let feedMode=false,visual=true,featuredId=null,limit=150,data,watch=false,tab=0,key='score',dir=-1,timer,seq=0
const fields=['min','rate','floor','max','genre','query'], saved=JSON.parse(localStorage.filters||'{}')
fields.forEach(k=>el(k).value=saved[k]||'')
function toast(s){
 let t=el('toast');(el('modal').open?el('modal'):document.body).append(t)
 t.textContent=s;t.hidden=false;clearTimeout(timer);timer=setTimeout(()=>t.hidden=true,4500)
}
async function post(path,d={}){
 try{
 let r=await radarFetch('/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(d)}),v=await r.json()
 if(v.error)throw Error(v.error)
 await load();return true
 }catch(e){toast(e.message);return false}
}
async function load(){
 try{
 const previous=data?.exportedAt;let r=await radarFetch('/state');data=await r.json()
 cfg={...defaults,...data.rules}
 const a=data.rows.filter(g=>!g.stale&&g.players>=TRACK_MIN),count=f=>a.length?a.filter(f).length:null
 el('coverage').textContent=fmt(data.library)+' Spiele gespeichert · '+fmt(data.count)+' zuletzt gemessen · '+fmt(data.added)+' neu im letzten Lauf'+(data.discovery?' · Suche pausiert · '+data.discovery:'')
 if(data.majorPlanned!=null)el('coverage').textContent+=' · Haupt-Radar: '+fmt(data.majorMeasured)+' / '+fmt(data.majorPlanned)+' gemessen'+(data.majorError?' · '+data.majorError:'')
 el('coverage').textContent+=' · Stichwortsuche '+(data.searchDue>Date.now()/1000?'ab '+date(data.searchDue):'beim nächsten Lauf')
 el('coverage').textContent+=' · Rolimon’s '+date(data.rolTime)+' · '+fmt(data.extra)+' zusätzliche Titel '+(data.rolError||'')+' · RoTerminal '+date(data.rtTime)+' '+(data.rtError||'')
 el('fnTime').textContent='Fortnite · '+fmt(data.islands)+' Inseln · '+fmt(data.fnNew)+' neu in 24 h · zuletzt geprüft '+date(data.fnQuick||data.epic)+' · '+(data.fnFullPending?'Vollscan läuft ('+fmt(data.fnPages)+' Seiten)':data.fnFullVerified?'Vollscan abgeschlossen '+date(data.epic):'Vollscan noch nicht bestätigt')+(data.fnerror||data.fnQuickError?' · '+(data.fnerror||data.fnQuickError):'')
 el('directoryStats').textContent=fmt(data.directoryCount)+' IDs aus Verzeichnissen · '+fmt(data.indexOnly)+' ohne direkte Roblox-Messung · '+fmt(data.ownerCount)+' bearbeitete Profile und Gruppen '+(data.directoryError||'')
 const sources=Object.entries(data.trackers||{})
 el('trackerGrid').innerHTML=sources.map(([name,v])=>'<div><b>'+esc(name)+'</b><small>'+date(v.at)+' · '+(v.error?esc(v.error):fmt(v.count)+' IDs · '+fmt(v.added)+' zur Prüfung')+'</small></div>').join('')
 el('stars').textContent=data.rows.filter(g=>g.watch).length
 updateCountdown()
 const trendReady=a.some(g=>g.h1!=null)
 el('cards').innerHTML=[
 ['Im Radar',a.length,fmt(data.library)+' gemessen · '+fmt(data.indexOnly||0)+' im Index ohne Messung','radar','#a998ff',0],
 ['Starkes Wachstum',trendReady?count(g=>g.h1>=cfg.growth&&g.players>=cfg.minimum):null,'Ab +'+cfg.growth+' % in 1 h','trend','#42e5b3',1],
 ['Frühstarter',count(g=>ageGroup(g)===4),'Bis '+fmt(cfg.earlyDays)+' Tage alt','bolt','#69b5ff',4],
 ['Top-Chancen',a.some(g=>g.score!=null)?count(g=>g.score>=70):null,'Score ab 70','gem','#ffb76a',12]
 ].map(([label,n,sub,ico,c,idx],i)=>'<button data-metric="'+idx+'" style="--c:'+c+'">'+artwork(i)+'<span>'+icon(ico)+label+'</span><b>'+fmt(n)+'</b><small>'+sub+'</small></button>').join('')
 const tcounts=tabs.map((_,i)=>data.rows.filter(g=>inTab(g,i)).length)
 all('#tabs button').forEach(b=>{const i=+b.dataset.tab;if(![4,8,9].includes(i))return;let n=b.querySelector('small');if(!n){n=document.createElement('small');b.append(n)}n.textContent=i===10||i===11?"":fmt(tcounts[i])})
 const line=el('health')
 const paused=data.pause>Date.now()/1000
 const status=paused?'Roblox-Pause bis '+date(data.pause):data.planned?'Abfrage · '+fmt(data.progress)+' / '+fmt(data.planned)+' IDs':'Suche läuft …'
 line.textContent=(data.busy||paused?status:data.error||('Letzte Messung '+date(data.last)))+'   ·   '+(data.islands?fmt(data.islands)+' FN-Inseln':'Fortnite '+(data.fnerror||'ausstehend'))+(data.due&&!data.busy?'   ·   Nächster Abruf '+date(data.due):'')
 line.parentNode.classList.toggle('ok',!!a.length&&!data.error&&!data.fnerror)
 el('sync').disabled=false
 el('sources').classList.toggle('warn',!!(sources.some(([,v])=>v.error)||data.discovery||data.fnQuickError||data.fnerror||data.error))
 const genre=el('genre'),old=genre.value||saved.genre||''
 genre.innerHTML='<option value="">Alle</option>'+[...new Set(data.rows.map(g=>g.genre))].sort().map(x=>'<option>'+esc(x)+'</option>').join('')
 genre.value=old;render()
 if(previous&&previous!==data.exportedAt&&el('modal').open&&el('modal').classList.contains('game-detail')){
  const id=Number(el('modal').dataset.gameId),g=data.rows.find(x=>x.id===id),b=$('#ranges button.on')
  if(g){$('.history-number').textContent=fmt(g.players);$('.history-head small').textContent='Aktive Spieler · '+date(g.seen)}
  if(b)chart(id,b)
 }
 }catch(e){el('health').textContent='Cloud-Daten noch nicht verfügbar · bitte später erneut versuchen';el('health').parentNode.classList.remove('ok');if(!data){el('discovery').hidden=false;el('discovery').innerHTML='<div class="feature-empty"><h2>Daten werden geladen</h2><p>Die Verbindung zu GameRadar ist noch nicht verfügbar. Die Seite versucht es automatisch erneut.</p></div>'}console.error(e)}
}
function ageTab(i){return i>=4&&i<=6}
function ageGroup(g){
 if(!g.signal||g.stale||g.age==null||g.age<0)return null
 return g.age<=cfg.earlyDays?4:g.age<=cfg.risingDays?5:6
}
function inTab(g,i){
 if(ageTab(i))return ageGroup(g)===i
 switch(i){
 case 0:return g.players>=TRACK_MIN
 case 1:return !g.stale&&g.players>=TRACK_MIN&&g.h1>=cfg.growth&&g.players>=cfg.minimum
 case 2:return g.age!=null&&g.age<cfg.days
 case 3:return Date.now()/1000-g.first<86400
 case 7:return !g.stale&&g.players>=50&&g.players<=1000
 case 8:return g.players>=TRACK_MIN&&!!g.burst&&g.age!=null&&g.age<=cfg.burstDays
 case 9:return !!g.newFN?.length
 case 13:return !g.stale&&g.players<TRACK_MIN&&(!!g.signal||!!g.burst||g.h1>=cfg.growth&&g.players>=cfg.minimum)
 case 12:return !g.stale&&g.players>=TRACK_MIN&&g.score>=70
 default:return false
 }
}
function ageRange(i){
 return i===4?'0–'+fmt(cfg.earlyDays)+' Tage':i===5?fmt(cfg.earlyDays+1)+'–'+fmt(cfg.risingDays)+' Tage':'Über '+fmt(cfg.risingDays)+' Tage'
}
function render(){
 if(!data)return
 el('releases').hidden=feedMode||tab!==3
 const special=tab===10||tab===11
 renderDiscovery()
 el('regular').hidden=feedMode||special||tab===3||(visual&&tab===0&&!watch)
 $('main').classList.toggle('browse-mode',feedMode||visual&&tab===0&&!watch)
 $('main').classList.toggle('feed-mode',feedMode)
 el('feed').hidden=!feedMode
 updateDock()
 $('.heading h1').textContent=watch?'Watchlist':visual&&tab===0?'Entdecken':tabs[tab]
 el('special').hidden=feedMode||!special
 if(feedMode){renderFeed();paintCovers();return}
 if(tab===3){loadReleases();return}
 if(visual&&tab===0&&!watch){paintCovers();return}
 if(special){loadBoard();return}
 const f=Object.fromEntries(fields.map(k=>[k,el(k).value]))
 el('extend').hidden=!f.query.trim()
 el('extend').textContent='„'+f.query.trim()+'“ auf Roblox suchen ↗  ·  Enter'
 const checks=[['players','min',1],['h1','rate',1],['score','floor',1],['hits','max',-1]]
 el('filter').classList.toggle('on',fields.slice(0,5).some(k=>f[k]))
 let rows=data.rows.filter(g=>(!watch||g.watch)&&(watch&&tab===0||inTab(g,tab))&&
 (!f.genre||g.genre===f.genre)&&g.name.toLowerCase().includes(f.query.trim().toLowerCase())&&checks.every(([k,x,s])=>!f[x]||g[k]!=null&&s*g[k]>=s*Number(f[x])))
 rows.sort((a,b)=>a.stale-b.stale||(a[key]==null)-(b[key]==null)||dir*(key==='name'?a.name.localeCompare(b.name):(a[key]??0)-(b[key]??0))||b.players-a.players)
 all('th[data-k]').forEach(x=>{x.classList.toggle('active',x.dataset.k===key);x.textContent=x.textContent.replace(/[ ↓↑]+$/,'')+(x.dataset.k===key?(dir>0?' ↑':' ↓'):'')})
 const hint=el('tabhint')
 hint.textContent=({1:'Ab '+cfg.growth+' % in 1 h und 3.000 Spielern.',2:'Vor weniger als '+cfg.days+' Tagen auf Roblox erstellt.',8:'Bis '+cfg.burstDays+' Tage alt · Letzte 24 h · Mindestens +'+cfg.double+' % und +'+cfg.jump+' Spieler in ca. 15 oder 60 Min. Bei Start mit 0 zählt der absolute Zuwachs. Der aktuelle Stand kann abweichen.',9:'Ähnliche Fortnite-Titel, die GameRadar in den letzten 24 Stunden erstmals erfasst hat.'})[tab]||''
 if(ageTab(tab))hint.textContent=ageRange(tab)+' seit Erstellung auf Roblox. Start bei '+fmt(cfg.low)+'–'+fmt(cfg.high)+' Spielern. 15 Min. ab +'+cfg.p15+' % und +'+cfg.n15+' Spielern oder 1 h ab +'+cfg.p60+' % und +'+cfg.n60+' Spielern.'
 hint.hidden=!hint.textContent
 el('more').hidden=rows.length<=limit
 const growthCol=$('th[data-k="players"]')
 if(growthCol&&growthCol.nextElementSibling){
  const cell=growthCol.nextElementSibling
  cell.textContent=ageTab(tab)||tab===8?'Zuwachs':'Verlauf · 6 h'
  cell.onclick=ageTab(tab)||tab===8?()=>{key=ageTab(tab)?'gain':'jump';dir=-1;render()}:null
 }
 el('listTitle').textContent=(watch?'Watchlist · ':'')+tabs[tab]
 el('total').textContent=fmt(rows.length)
 $('#regular tbody').innerHTML=rows.slice(0,limit).map(row).join('')
 paintCovers()
 el('results').textContent=rows.length+' von '+data.rows.length+' Spielen'
 el('empty').hidden=!!rows.length
 if([4,5,6,8,9].includes(tab)&&!rows.length){
  el('empty').innerHTML='<h2>Keine passenden Treffer</h2><p>Die Auswahl berücksichtigt deine Filter und die verfügbaren Messungen.</p>'
  return
 }
 el('empty').innerHTML='<div class="radar"></div>'+(watch?'<h2>Keine passenden Favoriten</h2><p>Mit dem Stern speicherst du Spiele in deiner Watchlist.</p>':data.rows.length?'<h2>Keine Treffer</h2><p>Prüfe deine Filter und die benötigten Vergleichszeiträume.</p>':'<h2>'+(data.error?'Noch keine Messwerte':'Warte auf erste Messung')+'</h2><p>'+(data.error?'Der Roblox-Abruf ist fehlgeschlagen. GameRadar versucht es automatisch erneut.':'Hier erscheinen die ersten Spiele nach dem Roblox-Abruf.')+'<br>Wachstumsraten erscheinen nach 1, 6 und 24 Stunden.</p>')
}
function burstLabel(s){
 return fmt(s.base)+' → '+fmt(s.end)+' · '+(s.pct==null?'+'+fmt(s.gain)+' Spieler':'+'+fmt(s.pct)+' %')
}
function badge(g){
 if(g.burst&&!ageTab(tab))return '<span class="fire" title="'+date(g.burst.at)+' · '+fmt(g.burst.elapsed)+' Min.">'+burstLabel(g.burst)+'</span>'
 const s=g.signal
 return s?'<span class="pulse" title="'+fmt(s.base)+' → '+fmt(g.players)+' Spieler">+'+fmt(s.gain)+' · '+s.minutes+' min</span>':'—'
}
el('more').onclick=()=>{limit+=150;render()}
function save(){limit=150;fields.forEach(k=>saved[k]=el(k).value);localStorage.filters=JSON.stringify(saved);render()}
function selectTab(i,isWatch=false){
 feedMode=false; el('extraNav').hidden=true;el('menuToggle').setAttribute('aria-expanded','false')
 tab=i;watch=isWatch;limit=150;wordLimit=100;releaseOffset=0
 key=tab===8?'jump':ageTab(tab)?'gain':tab===1?'h1':'score';dir=-1
 updateDock()
 all('#tabs button').forEach(b=>{
  const active=+b.dataset.tab===i
  b.classList.toggle('on',active)
  b.setAttribute('aria-pressed',String(active))
 })
 render()
}
el('menuToggle').onclick=()=>{el('extraNav').hidden=!el('extraNav').hidden;el('menuToggle').setAttribute('aria-expanded',String(!el('extraNav').hidden))}
el('analysisOpen').onclick=el('analysisMenu').onclick=()=>{visual=false;selectTab(0)}
el('visualToggle').onclick=()=>{const jump=tab!==0||watch;visual=jump?true:!visual;localStorage.visualRadar=visual?'on':'off';selectTab(0)}
el('cards').onclick=e=>{
 const b=e.target.closest('[data-metric]')
 if(b){if(+b.dataset.metric===0)visual=false;selectTab(+b.dataset.metric)}
}
all('#tabs button').forEach(b=>b.onclick=()=>{if(+b.dataset.tab===0){visual=true;watch=false}selectTab(+b.dataset.tab,watch&&![3,10,11].includes(+b.dataset.tab))})
el('navHome').onclick=()=>{visual=true;selectTab(0);window.scrollTo(0,0)}
if(el('brandHome')){el('brandHome').onclick=()=>el('navHome').click();el('brandHome').onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();el('navHome').click()}}}
el('navWatch').onclick=()=>{selectTab(0,true);window.scrollTo(0,0)}
el('navFeed').onclick=()=>{feedMode=true;tab=0;watch=false;visual=true;el('extraNav').hidden=true;el('menuToggle').setAttribute('aria-expanded','false');render();window.scrollTo(0,0)}
all('th[data-k]').forEach(x=>x.onclick=()=>{dir=x.dataset.k===key?-dir:['name','age','hits'].includes(x.dataset.k)?1:-1;key=x.dataset.k;render()})
el('filters').oninput=el('query').oninput=save
el('filters').onsubmit=e=>e.preventDefault()
el('filters').onreset=()=>{el('query').value='';setTimeout(save)}
el('filter').onclick=()=>el('filters').hidden=!el('filters').hidden
el('sync').onclick=async()=>{if(window.GAMERADAR_CLOUD){await load();toast('Letzten veröffentlichten Stand geladen. Der Sammler läuft automatisch.');return}
 const waiting=data?.searchDue>Date.now()/1000
 if(await post('refresh'))toast(waiting?'Spielerzahlen werden aktualisiert · Stichwortsuche ab '+date(data.searchDue):'Abruf gestartet')
}
el('modal').onclose=()=>{seq++;searchSeq++}
el('close').onclick=()=>el('modal').close()
function modal(s){el('modal').classList.remove('game-detail','search-detail','excluded-detail');el('content').innerHTML=s;if(!el('modal').open)el('modal').showModal()}
el('add').onclick=()=>{
 modal('<h2>Spiel verfolgen</h2><p>Roblox-Spiel-URL oder Universe-ID eingeben. Das Spiel wird in deine Watchlist aufgenommen.</p><input id="url" placeholder="https://www.roblox.com/games/…"><button class="primary" id="go">Hinzufügen</button>')
 el('go').onclick=async()=>{if(await post('add',{value:el('url').value}))el('modal').close()}
}
el('settings').onclick=()=>{
 if(!data)return
 modal('<h2>Discord-Alarme</h2><p>'+(data.hook?'Webhook hinterlegt':'Kein Webhook hinterlegt')+' · '+esc(data.notify||'Noch kein Alarm')+'</p><label>Webhook-URL · lokal im Klartext gespeichert<input id="hook" type="password" autocomplete="off" placeholder="Leer lassen zum Beibehalten"></label><label>Opportunity Score ab<input id="limit" type="number" min="0" max="100" value="'+data.threshold+'"></label><label><input id="only" type="checkbox" '+(data.only?'checked':'')+'> Nur Watchlist</label><label>New Releases · Spielergrenze (0 = aus)<input type="number" min="0" max="100000000" id="releaseGoal" placeholder="z. B. 100" value="'+(data.releaseGoal||0)+'"></label><p>Einmal beim Überschreiten in den ersten 24 Stunden seit Fund. Die Watchlist-Auswahl gilt auch hier.</p><label><input id="remove" type="checkbox"> Webhook löschen</label><p>Maximal 8 Treffer je Abruf. Pro Spiel mindestens 6 Stunden Pause.</p><button class="primary" id="set">Speichern</button> <button id="test">Gespeicherten Webhook testen</button>')
 el('set').onclick=async()=>{if(await post('settings',{releaseGoal:el('releaseGoal').value||0,hook:el('hook').value,threshold:el('limit').value,only:el('only').checked,remove:el('remove').checked}))el('modal').close()}
 el('test').onclick=async()=>{if(await post('test'))toast('Test gesendet')}
}
el('info').onclick=()=>modal('<h2>Datenquellen & Score</h2><p>Roblox Explore, Suche und Games · letzte Messung '+date(data.last)+' · '+fmt(data.count)+' Spiele<br>'+esc(data.error||'')+'</p><p>Je Runde bis zu 5.000 Spiele, abhängig von Zeitbudget und API-Limits. Die Watchlist wird nur in diesem Browser gespeichert. Der Katalog behält auch ältere Messungen. Zuwachs zeigt die absolute Änderung für Frühstarter.</p><p>Epic Fortnite Data API · '+fmt(data.islands)+' öffentliche Inseln im lokalen Teilkatalog · Neue Inseln geprüft '+date(data.fnQuick)+' · Großer Abgleich '+date(data.epic)+'<br>'+esc(data.fnerror||'')+'</p><p>Der Vergleich sucht die bereinigten Titelbegriffe in gleicher Reihenfolge und filtert unpassende Kampf- und Trainingsmodi. Ähnliche Konzepte zählen separat und beeinflussen weder Score noch „Neue Konkurrenz“. Auch bei null Treffern kann es Konkurrenz geben.</p><p>Wachstum bringt bis zu 50 Punkte, Spielerzahl 20, Alter 15 und wenige Inseltreffer 15. Fehlende Komponenten geben keine Punkte. Vor der ersten Wachstumsrate bleibt der Score offen.</p><p>„Neu erstellt“ nutzt das Roblox-Erstellungsdatum. Die Veröffentlichung kann später erfolgt sein. „Neu entdeckt“ sortiert nach der ersten direkten Messung in GameRadar. Das genaue Veröffentlichungsdatum ist unbekannt.</p>')
$('#regular tbody').onclick=e=>{
 let tr=e.target.closest('tr');if(!tr)return
 let id=+tr.dataset.id,g=data.rows.find(x=>x.id===id)
 if(e.target.closest('button'))return post('watch',{id})
 showGame(g)
}
function showGame(g){
 const id=g.id
 modal('<div class="game focus">'+avatar(g)+'<div><small>'+esc(g.genre)+'</small><h2>'+esc(g.name)+'</h2></div></div><div id="gameMedia" class="game-detail-media" aria-live="polite"><p>Beschreibung und Medien werden geladen …</p></div>'+(g.signal?'<p class="pulse">'+(tabs[ageGroup(g)]||'Wachstum · Alter unbekannt')+' · '+fmt(g.signal.base)+' → '+fmt(g.players)+' Spieler · +'+fmt(g.signal.pct)+' % in ca. '+g.signal.minutes+' Min.</p>':'')+(g.burst?'<p class="fire">Explosion · '+burstLabel(g.burst)+' in '+fmt(g.burst.elapsed)+' Min. · '+date(g.burst.at)+'</p>':'')+'<section class="history-panel"><div class="history-head"><div><h3>Spielerverlauf</h3><div class="history-number">'+fmt(g.players)+'</div><small>Aktive Spieler · '+date(g.seen)+'</small></div><div id="ranges">'+[6,24,168,720].map(h=>'<button data-h="'+h+'">'+(h>24?h/24+' T':h+' h')+'</button>').join('')+'</div></div><div class="history-chart"><canvas aria-label="Interaktiver Spielerverlauf"></canvas><div id="chartEmpty" hidden></div></div><div class="history-foot"><span id="tip">Lade Messwerte …</span><span id="chartChange"></span></div></section><p>Erstellt '+date(g.created)+' · Entdeckt '+date(g.first)+'</p><h3>Fortnite · '+fmt(g.hits)+' Titeltreffer</h3>'+islands(g)+'<p><a target="_blank" rel="noreferrer" href="https://www.roblox.com/games/'+g.place+'">Auf Roblox öffnen ↗</a></p><button id="analysisCopy" data-copy-game="'+id+'">Analyse-Prompt kopieren</button> <button class="exclude-action" id="excludeDetail">'+icon('ban')+' Nicht relevant</button>')
 el('modal').dataset.gameId=id;el('modal').classList.add('game-detail');loadGameMedia(g,el('gameMedia'))
 el('analysisCopy').onclick=()=>copyBrief(g);el('excludeDetail').onclick=()=>excludeGame(g)
 paintCovers();loadIslands(g,el('islandList'))
 all('#ranges button').forEach(b=>b.onclick=()=>chart(id,b));el('ranges').children[1].click()
}
function validRobloxImage(value){return typeof value==='string'&&/^https:\/\/[a-zA-Z0-9.-]+\.rbxcdn\.com\/[a-zA-Z0-9/_.,%?=&-]+$/.test(value)}
function validVideo(v){return v&&typeof v.id==='string'&&(v.kind==='roblox'?/^\d{1,20}$/.test(v.id):/^[A-Za-z0-9_-]{11}$/.test(v.id))}
async function loadGameMedia(g,host){
 if(!host)return
 let m={}
 try{const r=await radarFetch('/media/'+g.id);if(r.ok)m=await r.json()}catch{}
 if(!host.isConnected||!el('modal').open)return
 let images=Array.isArray(m.images)?[...new Set(m.images.filter(validRobloxImage))]:[]
 const videos=Array.isArray(m.videos)?m.videos.filter(validVideo):[]
 if(!images.length){
  try{const r=await radarFetch('/previews?'+g.id);const v=await r.json();if(validRobloxImage(v[g.id]))images=[v[g.id]]}catch{}
 }
 if(!host.isConnected||!el('modal').open)return
 const slides=[...videos.map(v=>({...v,provider:v.kind||'youtube',kind:'video'})),...images.map((url,i)=>({kind:'image',url,title:'Thumbnail '+(i+1)}))]
 const text=m.description===null||m.description===undefined?'Beschreibung noch nicht erfasst.':m.description.trim()?m.description:'Der Entwickler hat keine Beschreibung hinterlegt.'
 const mediaNote=(!m.videosChecked?'Video noch nicht geprüft.':videos.length?videos.length+(videos.length===1?' offizielles Video':' offizielle Videos')+' gefunden.':'Kein freigegebenes Preview-Video gefunden.')+(!m.imagesChecked&&!images.length?' Bilder werden beim nächsten Scan geladen.':'')
 host.innerHTML=(slides.length?'<div class="detail-gallery"><div class="gallery-stage"></div><div class="gallery-controls"><button data-media-step="-1" aria-label="Vorheriges Medium">‹</button><span class="gallery-count"></span><button data-media-step="1" aria-label="Nächstes Medium">›</button></div><div class="gallery-strip" aria-label="Medien auswählen">'+slides.map((slide,i)=>'<button data-media-index="'+i+'" aria-pressed="false" aria-label="'+esc(slide.title)+'">'+(slide.kind==='image'?'<img loading="lazy" src="'+esc(slide.url)+'" alt="">':'<span class="video-thumb">▶ '+(slide.provider==='roblox'?'Roblox':'Trailer')+'</span>')+'</button>').join('')+'</div></div>':'<div class="media-empty">Keine Vorschau verfügbar.</div>')+(mediaNote?'<small class="media-note">'+esc(mediaNote)+'</small>':'')+'<section class="game-description"><h3>Beschreibung</h3><div>'+esc(text)+'</div></section>'
 if(!slides.length)return
 let selected=0
 function paint(){
  const slide=slides[selected],stage=host.querySelector('.gallery-stage')
  if(slide.kind==='image'){stage.innerHTML='<img src="'+esc(slide.url)+'" alt="'+esc(slide.title)+'" referrerpolicy="no-referrer">';stage.querySelector('img').onerror=()=>{stage.textContent='Dieses Bild ist momentan nicht verfügbar.'}}
  else if(slide.provider==='roblox')stage.innerHTML='<div class="preview-video native-preview">'+(images[0]?'<img src="'+esc(images[0])+'" alt="Video-Vorschau">':'')+'<div class="native-preview-inner"><span class="video-pill">Roblox Gameplay-Video</span><a class="native-play" target="_blank" rel="noopener noreferrer" href="https://www.roblox.com/games/'+Number(g.place)+'">▶ Auf Roblox ansehen ↗</a><small>Roblox stellt hier keinen verifizierten externen Videostream bereit.</small></div></div>'
  else stage.innerHTML='<div class="preview-video"><button data-play-video="'+slide.id+'"><span>▶</span> Trailer abspielen</button><a target="_blank" rel="noopener noreferrer" href="https://www.youtube.com/watch?v='+slide.id+'">Auf YouTube öffnen ↗</a></div>'
  host.querySelector('.gallery-count').textContent=(selected+1)+' / '+slides.length+' · '+slide.title
  host.querySelectorAll('[data-media-index]').forEach((b,i)=>b.setAttribute('aria-pressed',String(i===selected)))
  host.querySelector('[data-media-step="-1"]').disabled=selected===0;host.querySelector('[data-media-step="1"]').disabled=selected===slides.length-1
 }
 host.onclick=e=>{
  const b=e.target.closest('button');if(!b)return
  if(b.dataset.mediaIndex!==undefined){selected=Number(b.dataset.mediaIndex);paint()}
  else if(b.dataset.mediaStep){selected=Math.min(slides.length-1,Math.max(0,selected+Number(b.dataset.mediaStep)));paint()}
  else if(b.dataset.playVideo&&validVideo({id:b.dataset.playVideo})){
   const stage=host.querySelector('.gallery-stage')
   stage.innerHTML='<iframe title="Offizielles Spielvideo" src="https://www.youtube-nocookie.com/embed/'+b.dataset.playVideo+'?autoplay=1" allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe><a class="video-out" target="_blank" rel="noopener noreferrer" href="https://www.youtube.com/watch?v='+b.dataset.playVideo+'">YouTube ↗</a>'
  }
 }
 paint()
}
async function chart(id,b){
 const ticket=++seq,hours=Number(b.dataset.h),cv=$('.history-chart canvas'),empty=el('chartEmpty'),tip=el('tip'),change=el('chartChange')
 all('#ranges button').forEach(x=>{x.classList.toggle('on',x===b);x.setAttribute('aria-pressed',String(x===b))})
 if(!cv||!empty)return
 tip.textContent='Lade Messwerte …';change.textContent='';empty.hidden=true
 let pts
 try{pts=await (await radarFetch('/history/'+id+'/'+hours)).json()}
 catch{if(seq===ticket){empty.hidden=false;empty.textContent='Verlauf nicht erreichbar.';tip.textContent='Bitte später erneut versuchen.'}return}
 if(seq!==ticket||!cv.isConnected)return
 pts=Array.isArray(pts)?pts.filter(p=>Array.isArray(p)&&Number.isFinite(p[0])&&Number.isFinite(p[1])).sort((a,b)=>a[0]-b[0]):[]
 let current=pts.length-1
 const ctx=cv.getContext('2d')
 function size(){let w=Math.max(200,cv.clientWidth),h=cv.clientHeight||236,dpr=Math.min(window.devicePixelRatio||1,2.5);cv.width=Math.round(w*dpr);cv.height=Math.round(h*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);return {w,h}}
 if(!pts.length){size();empty.hidden=false;empty.textContent='Noch keine Messwerte in diesem Zeitraum';tip.textContent='Neue Daten werden automatisch ergänzt.';return}
 const vals=pts.map(p=>p[1]),min=Math.min(...vals),max=Math.max(...vals),pad=Math.max(1,(max-min)*.12,max*.015)
 const lo=Math.max(0,min-pad),hi=max+pad,first=pts[0][0],last=pts.at(-1)[0],span=Math.max(900,last-first),t0=last-span
 const diff=vals.at(-1)-vals[0];change.className=diff>0?'up':diff<0?'down':'muted';change.textContent=pts.length>1?(diff>0?'+':'')+fmt(diff)+' Spieler im Zeitraum':'1 Messpunkt'
 const time=t=>new Date(t*1000).toLocaleString('de-DE',span<12*3600?{hour:'2-digit',minute:'2-digit'}:span<48*3600?{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}:{day:'2-digit',month:'2-digit'})
 const hasGap=(a,b)=>b[0]-a[0]>(hours>168&&a[0]<last-7*86400?5400:2700)
 const gaps=pts.slice(1).filter((p,i)=>hasGap(pts[i],p)).length
 let dimensions
 function draw(i){
  if(seq!==ticket||!cv.isConnected)return
  const {w,h}=size(),left=12,right=w-58,top=18,bottom=h-30
  const x=t=>left+(right-left)*(t-t0)/span,y=n=>bottom-(bottom-top)*(n-lo)/(hi-lo)
  dimensions={x};ctx.clearRect(0,0,w,h);ctx.font='11px Inter, system-ui, sans-serif';ctx.textBaseline='middle'
  for(let j=0;j<=4;j++){const v=lo+(hi-lo)*j/4,Y=y(v);ctx.strokeStyle='#ffffff12';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(left,Y);ctx.lineTo(right,Y);ctx.stroke();ctx.fillStyle='#a1a1aa';ctx.textAlign='left';ctx.fillText(Math.round(v).toLocaleString('de-DE',{notation:v>=10000?'compact':'standard',maximumFractionDigits:1}),right+9,Y)}
  const groups=[]
  pts.forEach((v,j)=>{if(!j||hasGap(pts[j-1],v))groups.push([]);groups.at(-1).push(v)})
  ctx.strokeStyle='#a1a1aa88';ctx.lineWidth=1.6;ctx.setLineDash([5,6]);ctx.beginPath()
  pts.forEach((p,j)=>{if(j&&hasGap(pts[j-1],p)){const a=pts[j-1];ctx.moveTo(x(a[0]),y(a[1]));ctx.lineTo(x(p[0]),y(p[1]))}});ctx.stroke();ctx.setLineDash([])
  const grad=ctx.createLinearGradient(0,top,0,bottom);grad.addColorStop(0,'rgba(215,225,237,.18)');grad.addColorStop(1,'rgba(215,225,237,0)')
  for(const g of groups){const path=()=>{ctx.beginPath();g.forEach(([t,n],j)=>j?ctx.lineTo(x(t),y(n)):ctx.moveTo(x(t),y(n)))}
   if(g.length>1){path();ctx.lineTo(x(g.at(-1)[0]),bottom);ctx.lineTo(x(g[0][0]),bottom);ctx.closePath();ctx.fillStyle=grad;ctx.fill();path();ctx.strokeStyle='#ecedf1';ctx.lineWidth=2;ctx.lineJoin='round';ctx.lineCap='round';ctx.stroke()}
   else{ctx.fillStyle='#ecedf1';ctx.beginPath();ctx.arc(x(g[0][0]),y(g[0][1]),2.8,0,Math.PI*2);ctx.fill()}
  }
  ctx.fillStyle='#a1a1aa';for(let j=0;j<=4;j++){if(w<520&&j%2)continue;const t=t0+span*j/4;ctx.textAlign=j===0?'left':j===4?'right':'center';ctx.fillText(time(t),x(t),h-10)}
  const [t,n]=pts[i],X=x(t),Y=y(n);ctx.beginPath();ctx.setLineDash([3,5]);ctx.strokeStyle='#b8bbc57a';ctx.moveTo(X,top);ctx.lineTo(X,bottom);ctx.stroke();ctx.setLineDash([]);ctx.fillStyle='#f7f7f8';ctx.beginPath();ctx.arc(X,Y,4.5,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#151518';ctx.lineWidth=2;ctx.stroke()
  tip.textContent=date(t)+' · '+fmt(n)+' Spieler · '+pts.length+' Messpunkte'+(gaps?' · '+gaps+' Messlücken (gestrichelt)':'')
 }
 cv.onpointermove=e=>{if(!dimensions)return;const rect=cv.getBoundingClientRect();const X=e.clientX-rect.left;current=pts.reduce((a,p,i)=>Math.abs(dimensions.x(p[0])-X)<Math.abs(dimensions.x(pts[a][0])-X)?i:a,0);draw(current)}
 cv.onpointerleave=()=>{current=pts.length-1;draw(current)}
 draw(current)
}
let searchSeq=0
function searchRow(g){
 const indexed=g.place==null
 const action=indexed?'<button data-verify="'+g.id+'" title="Bei Roblox prüfen">Prüfen</button>':g.id?'<button data-star="'+g.id+'" class="'+(g.watch?'gold':'')+'" aria-label="Watchlist">'+(g.watch?'★':'☆')+'</button>':'<button data-verify="https://www.roblox.com/games/'+g.place+'">Prüfen</button>'
 const title=indexed?esc(g.name):'<a target="_blank" rel="noreferrer" href="https://www.roblox.com/games/'+g.place+'">'+esc(g.name)+' ↗</a>'
 const meta=indexed?'Suchindex · noch ohne Messung':(g.creator?'Von '+esc(g.creator)+' · ':'')+fmt(g.players)+' Spieler'+(g.visits==null?'':' · '+fmt(g.visits)+' Besuche')+' · '+date(g.seen)
 return '<div class="entry">'+action+'<div><b>'+title+'</b><br><small>'+meta+'</small></div>'+(g.id&&!indexed?'<button data-show="'+g.id+'">Details</button>':'')+'</div>'
}
async function excludeGame(g){
 if(!g||g.id==null)return
 if(await post('exclude',{id:g.id,place:g.place,name:g.name})){
  if(el('modal').open)el('modal').close()
  toast('„'+g.name+'“ ausgeblendet · Wiederherstellen im Menü')
 }
}
async function openExcluded(){
 const response=await radarFetch('/excluded');const games=await response.json()
 modal('<div class="search-heading"><h2>Ausgeblendete Spiele</h2><p>Diese Spiele sind in deinem Browser aus dem Radar, Feed und Suchen entfernt.</p></div><div class="excluded-list">'+(games.length?games.map(g=>'<div class="excluded-row"><div><b>'+esc(g.name)+'</b><small>Universe '+esc(g.id)+'</small></div><button data-restore="'+esc(g.id)+'">Wiederherstellen</button></div>').join(''):'<div class="search-empty">Noch keine ausgeschlossenen Spiele.</div>')+'</div>'+(games.length?'<button id="copyExclusions">Ausschlussliste kopieren</button><small class="excluded-hint">Für eine globale Sammler-Sperre kann die Liste in GitHub übernommen werden.</small>':''))
 el('modal').classList.add('excluded-detail')
 all('[data-restore]').forEach(b=>b.onclick=async()=>{if(await post('restore',{id:b.dataset.restore}))openExcluded()})
 if(el('copyExclusions'))el('copyExclusions').onclick=async()=>{try{await navigator.clipboard.writeText(JSON.stringify(games,null,2));toast('Ausschlussliste kopiert')}catch{toast('Zwischenablage nicht verfügbar')}}
}
if(el('excludedGames'))el('excludedGames').onclick=()=>openExcluded()
function openCloudSearch(initial=''){
 modal('<div class="search-heading"><h2>Roblox durchsuchen</h2><p>Finde Spiele im GameRadar-Katalog.</p></div><form id="cloudSearchForm" class="catalog-search"><span>'+icon('search')+'</span><input id="cloudQuery" type="search" autocomplete="off" placeholder="Spielname, Roblox-Link oder ID" aria-label="Spiele suchen"><button type="submit" class="primary">Suchen</button></form><div class="catalog-head"><span id="cloudStatus">Beliebte Spiele</span><button id="openHidden">'+icon('ban')+' Ausgeblendet</button></div><div id="catalogResults" class="catalog-results" aria-live="polite"></div>')
 el('modal').classList.add('search-detail')
 const input=el('cloudQuery'),list=el('catalogResults'),status=el('cloudStatus');input.value=initial
 let request=0,delay
 async function refresh(){
  const ticket=++request,q=input.value.trim();status.textContent=q?'Suche …':'Beliebte Spiele'
  try{
   const r=await radarFetch('/catalog?q='+encodeURIComponent(q));if(!r.ok)throw Error();const rows=await r.json();if(ticket!==request||!list.isConnected)return
   status.textContent=q?(rows.length>100?'100+':fmt(rows.length))+' Treffer':'Beliebte Spiele'
   list.innerHTML=rows.slice(0,100).map(g=>{
    const measured=g.id!=null&&g.seen!=null&&g.place!=null
    return '<div class="catalog-row">'+(g.id!=null?avatar(g):'<span class="avatar catalog-placeholder">'+icon('box')+'</span>')+'<div class="catalog-title"><b>'+esc(g.name)+'</b><small>'+esc(g.genre||'Roblox')+' · '+(g.seen?date(g.seen):'Noch nicht gemessen')+'</small></div><div class="catalog-player"><b>'+fmt(g.players)+'</b><small>Spieler</small></div><div class="catalog-actions">'+(measured?'<button data-show="'+g.id+'" title="Details öffnen">Details</button><button data-star="'+g.id+'" title="Watchlist" aria-label="Watchlist umschalten" class="'+(g.watch?'gold':'')+'">'+icon('star')+'</button><button data-exclude="'+g.id+'" title="Ausblenden" aria-label="Spiel ausblenden">'+icon('ban')+'</button>':g.place!=null?'<a href="https://www.roblox.com/games/'+Number(g.place)+'" target="_blank" rel="noopener noreferrer">Roblox ↗</a>':'<small>Suchindex</small>')+'</div></div>'
   }).join('')||'<div class="search-empty">'+icon('search')+'<b>Keine Treffer</b><span>Versuche einen anderen Namen oder eine ID.</span></div>'
   paintCovers()
   list.onclick=async e=>{const b=e.target.closest('button');if(!b)return;const id=b.dataset.star||b.dataset.show||b.dataset.exclude;const g=rows.find(x=>String(x.id)===id)
    if(b.dataset.exclude){if(g)await excludeGame(g);return}
    if(b.dataset.star){await post('watch',{id});if(list.isConnected)refresh();return}
    if(b.dataset.show){const r=await radarFetch('/game/'+id);if(r.ok&&list.isConnected)showGame(await r.json());else toast('Details nicht verfügbar.')}
   }
  }catch{if(ticket===request&&list.isConnected)list.innerHTML='<div class="search-empty">Katalog aktuell nicht verfügbar.</div>'}
 }
 el('cloudSearchForm').onsubmit=e=>{e.preventDefault();clearTimeout(delay);refresh()}
 input.oninput=()=>{clearTimeout(delay);request++;delay=setTimeout(refresh,170)}
 el('openHidden').onclick=()=>openExcluded();input.focus();refresh()
}
function openSearch(initial='',submit=false){
 if(window.GAMERADAR_CLOUD)return openCloudSearch(initial)
 modal('<h2>Roblox durchsuchen</h2><p>Spielname oder ID im veröffentlichten Katalog suchen.</p><form id="lookupForm"><input type="search" required maxlength="400" id="lookup" autocomplete="off" placeholder="Spiel oder @Benutzername"><button class="primary" id="lookupGo">Suchen</button></form><small>Der Katalog wird automatisch auf GitHub aktualisiert. ★ speichert einen Favoriten in diesem Browser.</small><p id="lookupStatus"></p><div id="remote"></div><button hidden id="lookupMore">Mehr Treffer laden</button><h3>Lokaler Katalog &amp; Suchindex</h3><div id="found"></div>')
 const input=el('lookup'),list=el('found'),online=el('remote'),msg=el('lookupStatus'),more=el('lookupMore'),go=el('lookupGo')
 let delay,localSeq=0,cursor='',session='',hits=[],localRows=[]
 input.value=initial
 const current=()=>input.isConnected&&el('modal').open
 function paint(){
  online.innerHTML=hits.map(searchRow).join('')
  const ids=new Set(hits.flatMap(g=>['u'+g.id,'p'+g.place]))
  const rows=localRows.filter(g=>!ids.has('u'+g.id)&&!ids.has('p'+g.place))
  list.innerHTML=(localRows.length>100?'<small>Bis zu 100 lokale Treffer</small>':'')+rows.slice(0,100).map(searchRow).join('')||(hits.length?'Keine weiteren lokalen Treffer.':'Keine passenden Katalogtreffer.')
 }
 async function local(){
  const req=++localSeq
  try{
   const q=input.value.trim().split('?')[0]
   const res=await radarFetch('/catalog?q='+encodeURIComponent(q))
   if(!res.ok)throw Error()
   const rows=await res.json()
   if(req!==localSeq||!current())return
   localRows=rows;paint()
  }catch{if(req===localSeq)list.textContent='Katalog derzeit nicht verfügbar'}
 }
 async function search(append=false,verify=''){
  const q=verify||input.value.trim()
  if(!q||go.disabled)return
  const req=++searchSeq
  if(!append){cursor='';session='';hits=[];paint()}
  go.disabled=true;more.hidden=true;msg.textContent='Katalog wird durchsucht …'
  try{
   const res=await radarFetch('/lookup',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({q,cursor:verify?'':cursor,session:verify?'':session})})
   const v=await res.json()
   if(req!==searchSeq||!current())return
   if(!res.ok)throw Error(v.error||'Suche fehlgeschlagen')
   if(!verify){cursor=v.cursor;session=v.session}
   hits=[...new Map([...hits,...v.rows].map(g=>[g.id,g])).values()]
   msg.textContent=(v.rows.length?fmt(hits.length)+' Treffer · '+fmt(v.added)+' neu gespeichert': 'Keine weiteren Katalogtreffer.')+(v.warning?' · '+v.warning:'')
   paint();local();load()
  }catch(e){if(req===searchSeq)msg.textContent=e.message}
  finally{if(req===searchSeq){go.disabled=false;more.hidden=!cursor}}
 }
 el('lookupForm').onsubmit=e=>{e.preventDefault();search()}
 more.onclick=()=>search(true)
 input.oninput=()=>{
  searchSeq++;localSeq++;go.disabled=false;hits=[];cursor='';session='';more.hidden=true
  msg.textContent='';online.innerHTML='';clearTimeout(delay);delay=setTimeout(local,180)
 }
 list.onclick=online.onclick=async e=>{
  const b=e.target.closest('button');if(!b)return
  if(b.dataset.verify)return search(true,b.dataset.verify)
  if(b.dataset.star){
   b.disabled=true
   if(await post('watch',{id:b.dataset.star})){
    for(const g of hits)if(g.id===+b.dataset.star)g.watch=!g.watch
    await local()
   }
   b.disabled=false
  }
  if(b.dataset.show){
   const id=+b.dataset.show
   try{
    const r=await radarFetch('/game/'+id)
    if(!r.ok)throw Error()
    const g=await r.json()
    if(current())showGame(g)
   }catch{msg.textContent='Details sind momentan nicht verfügbar.'}
  }
 }
 input.focus();local();if(submit)search()
}
el('catalog').onclick=el('globalFind').onclick=()=>openSearch()
el('extend').onclick=()=>openSearch(el('query').value.trim(),true)
el('query').onkeydown=e=>{if(e.key==='Enter'&&el('query').value.trim()){e.preventDefault();el('extend').click()}}

let boardSeq=0,boardRows=[],wordLimit=100,boardTab=-1
function boardLink(g){
 const live=g.id&&data.rows.find(x=>x.id===g.id)
 return live?'<button class="linked" data-game="'+g.id+'">'+avatar(live)+esc(g.name)+'</button>':'<a target="_blank" rel="noreferrer" href="https://www.roblox.com/games/'+g.place+'">'+esc(g.name)+' ↗</a>'
}
function openBoardGame(e){
 const b=e.target.closest('[data-game]')
 if(!b)return
 const g=data.rows.find(x=>x.id===+b.dataset.game)
 if(g){showGame(g)}
}
async function loadBoard(){
 const id=++boardSeq,top=tab===11,mode=tab
 el('boardTitle').textContent=tabs[mode]
 el('wordSearch').hidden=el('sortTrend').hidden=el('nextWords').hidden=top
 if(boardTab!==mode){boardRows=[];el('board').innerHTML='';el('boardHint').textContent='Lade Daten …';boardTab=mode}
 try{
  const res=await radarFetch(top?'/top':'/trends')
  if(!res.ok)throw Error()
  const v=await res.json()
  if(id!==boardSeq||mode!==tab)return
  if(top){
   el('boardHint').textContent=v.source+' · Abruf '+date(v.stamp)+' · Nach gleichzeitigen Spielern · Soll-Takt 30 Min.'+(data.rolError?' · Rolimon’s '+data.rolError:'')
   el('board').innerHTML=v.rows.length?'<table><thead><tr><th>Platz</th><th>Spiel</th><th>Spieler</th><th>1 h*</th><th>24 h*</th></tr></thead><tbody>'+v.rows.map((g,i)=>{
    const x=data.rows.find(a=>a.id===g.id&&!a.stale)
    return '<tr><td><b class="position">'+(i+1)+'</b></td><td>'+boardLink(g)+'</td><td class="players">'+fmt(g.players)+'</td><td>'+pct(g.h1??x?.h1)+'</td><td>'+pct(g.h24??x?.h24)+'</td></tr>'
   }).join('')+'</tbody></table><p>* Wachstum aus Rolimon’s-Verläufen oder eigenen Roblox-Messungen. Der Messzeitpunkt kann leicht abweichen.</p>':'<p>Noch keine aktuellen Messungen.</p>'
   paintCovers()
  }else{
   boardRows=v
   el('boardHint').textContent='Spieler je Titelbegriff · letzte 45 Min. · Ab zwei Spielen im Katalog. Allgemeine Genres sind ausgeblendet. Klicke auf ein Wort, um die Spiele dahinter zu sehen.'
   drawWords()
  }
 }catch{if(id===boardSeq){boardRows=[];el('board').innerHTML='';el('boardHint').textContent='Abruf fehlgeschlagen · erneuter Versuch in 15 Sekunden'}}
}
function drawWords(){
 const key=el('sortTrend').value||'players',query=el('wordSearch').value.trim().toLowerCase()
 const items=boardRows.filter(v=>v.word.includes(query)&&(key!=='hot'||v.hot))
 const value=x=>key==='hot'?x.gain:key==='gain'&&!x.paired||key==='players'&&!x.live?-Infinity:x[key]??-Infinity
 items.sort((a,b)=>value(b)-value(a)||b.players-a.players||a.word.localeCompare(b.word))
 el('nextWords').hidden=items.length<=wordLimit
 const shown=items.slice(0,wordLimit)
 const max=Math.max(1,...shown.map(x=>x.players))
 const heading=key==='players'?'Spieler ↓':'Spieler'
 el('board').innerHTML=items.length?'<table><thead><tr><th>#</th><th>Trendwort</th><th>'+heading+'</th><th>Spiele · aktuell / gesamt</th><th>Δ Spieler · 1 h</th><th>1 h</th><th title="Anzahl der Spiele mit Vergleichsmessung">Verglichen</th></tr></thead><tbody>'+shown.map((x,i)=>
 '<tr data-word="'+esc(x.word)+'"><td><b class="position">'+(i+1)+'</b></td><td><b>'+esc(x.word)+'</b> '+(x.hot?'<span class="pulse">Im Aufwind</span>':'')+'<i class="wordLine" style="width:'+(100*x.players/max)+'%"></i></td><td class="players">'+fmt(x.live?x.players:null)+'</td><td>'+fmt(x.live)+' <span class="muted">/ '+fmt(x.count)+'</span></td><td>'+(x.paired?(x.gain>0?'+':'')+fmt(x.gain):'—')+'</td><td>'+pct(x.rate)+'</td><td>'+fmt(x.paired)+'</td></tr>').join('')+'</tbody></table><p>Die Balken zeigen die Spielerzahl. Der 1-h-Vergleich berücksichtigt nur Spiele mit beiden Messungen. Im Aufwind ab +10 % und +50 Spielern, wenn mindestens drei Spiele und mehr als die Hälfte der verglichenen Titel wachsen.</p>':'<p>Keine passenden Trendwörter. Für Wachstum sind Vergleichsmessungen nötig.</p>'
}
el('wordSearch').oninput=el('sortTrend').onchange=()=>{wordLimit=100;drawWords()}
el('nextWords').onclick=()=>{wordLimit+=100;drawWords()}
el('board').onclick=async e=>{
 const tr=e.target.closest('[data-word]')
 if(!tr)return openBoardGame(e)
 const word=tr.dataset.word
 const group=boardRows.find(x=>x.word===word)
 const share=group?.players?'<p>'+fmt(group.players)+' Spieler · '+fmt(Math.round(100*group.largest/group.players))+' % davon im größten Spiel</p>':''
 modal('<h2>'+esc(word.charAt(0).toUpperCase()+word.slice(1))+'</h2>'+share+'<div id="members">Lade Spiele …</div>')
 const list=el('members')
 try{
  const members=await (await radarFetch('/trend?word='+encodeURIComponent(word))).json()
  list.innerHTML=members.map(g=>'<div class="entry">'+boardLink(g)+'<div class="space"></div><small>'+fmt(g.players)+' Spieler</small></div>').join('')
  list.onclick=openBoardGame;paintCovers()
 }catch{list.textContent='Spiele konnten nicht geladen werden.'}
}

let releaseRows=[],releaseOffset=0,releaseMode='first',releaseSeq=0,releaseTimer
function duration(stamp,t){
 if(stamp==null||stamp>t)return '—'
 const m=Math.floor((t-stamp)/60)
 return m<1?'Jetzt':m<60?m+' Min.':m<1440?Math.floor(m/60)+' Std. '+m%60+' Min.':fmt(Math.floor(m/1440))+' T'
}
function releaseRow(g,t){
 const change=g.delta==null?'—':(g.delta>0?'+':'')+fmt(g.delta)
 return '<tr data-id="'+g.id+'"><td><button class="'+(g.watch?'gold':'')+'" aria-label="Watchlist umschalten">'+icon('star')+'</button></td><td><div class="game">'+avatar(g)+'<div class="name"><b>'+esc(g.name)+'</b><small>'+esc(g.genre)+' · '+esc(g.source||'Roblox')+'</small></div></div></td><td title="'+date(g.first)+'">'+duration(g.first,t)+'</td><td title="'+date(g.created)+'">'+duration(g.created,t)+'</td><td class="players">'+fmt(g.players)+'</td><td class="'+(g.delta>0?'up':g.delta<0?'down':'')+'">'+change+'</td><td>'+fmt(g.hits)+'</td><td title="'+date(g.seen)+'" class="'+(g.stale?'oldSample':'muted')+'">'+(g.stale?'Veraltet · ':'')+duration(g.seen,t)+'</td></tr>'
}
async function loadReleases(){
 const ticket=++releaseSeq,created=releaseMode==='created'
 const option=el('createdDays')
 option.value=String(cfg.days*24);option.textContent='Letzte '+cfg.days+' Tage'
 const params=new URLSearchParams({by:releaseMode,offset:releaseOffset,hours:el('releaseWindow').value||24,q:el('releaseSearch').value,genre:el('releaseGenre').value,min:el('releaseMin').value,max:el('releaseMax').value})
 el('foundHead').textContent=created?'Entdeckt':'Entdeckt ↓'
 el('createdHead').textContent=created?'Alter ↑':'Alter'
 el('releaseHint').textContent=(created?'Nach Roblox-Erstellung. Auch später veröffentlichte Projekte können älter sein.':'Nach erster Roblox-Messung in GameRadar. Auch ältere Spiele können neu auftauchen.')+' Kein bestätigtes Veröffentlichungsdatum. „Seit Fund“ zeigt die Änderung zur ersten Messung.'
 try{
  const res=await radarFetch('/releases?'+params)
  if(!res.ok)throw Error()
  const v=await res.json()
  if(ticket!==releaseSeq||tab!==3)return
  if(v.offset>=v.total&&v.offset>0){releaseOffset=0;return loadReleases()}
  const sel=el('releaseGenre'),prev=sel.value
  const options='<option value="">Alle Genres</option>'+v.genres.map(g=>'<option>'+esc(g)+'</option>').join('')
  if(sel.dataset.options!==options){sel.innerHTML=options;sel.dataset.options=options;sel.value=prev}
  releaseRows=v.rows
  el('releaseCount').textContent=fmt(v.total)
  el('scanStatus').textContent=(v.warning?'Suche · '+v.warning:'Letzte Suche '+date(v.scan))+' · '+(v.due>v.now?'Nächste ab '+date(v.due):'Suche fällig')
  el('releaseRows').innerHTML=v.rows.map(g=>releaseRow(g,v.now)).join('')
  el('releaseEmpty').hidden=!!v.total
  el('releaseEmpty').textContent='Keine Treffer ab gewählter Spielergrenze. Prüfe Zeitraum und Filter.'
  el('releasePage').textContent=v.total?fmt(v.offset+1)+'–'+fmt(v.offset+v.rows.length)+' von '+fmt(v.total):'0 Spiele'
  el('prevRelease').disabled=!v.offset
  el('nextRelease').disabled=v.offset+v.rows.length>=v.total
  paintCovers()
 }catch{
  if(ticket!==releaseSeq)return
  el('scanStatus').textContent='Abruf fehlgeschlagen · Filter prüfen'
  el('releaseRows').innerHTML='';el('releaseCount').textContent='—';el('releasePage').textContent=''
 }
}
function releaseFilter(){
 releaseOffset=0;releaseSeq++;clearTimeout(releaseTimer)
 releaseTimer=setTimeout(loadReleases,200)
}
for(const k of ['releaseGenre','releaseWindow','releaseSearch','releaseMin','releaseMax'])el(k).oninput=releaseFilter
function setReleaseMode(mode){
 releaseMode=mode
 for(const [id,active] of [['foundMode',mode==='first'],['createdMode',mode==='created']]){
  el(id).classList.toggle('on',active);el(id).setAttribute('aria-pressed',String(active))
 }
 releaseOffset=0;loadReleases()
}
el('foundMode').onclick=()=>setReleaseMode('first')
el('createdMode').onclick=()=>setReleaseMode('created')
el('clearRelease').onclick=()=>{
 for(const k of ['releaseGenre','releaseSearch','releaseMin','releaseMax'])el(k).value=''
 el('releaseMin').value=String(TRACK_MIN);el('releaseWindow').value='24';releaseFilter()
}
el('prevRelease').onclick=()=>{releaseOffset=Math.max(0,releaseOffset-100);loadReleases()}
el('nextRelease').onclick=()=>{releaseOffset+=100;loadReleases()}
el('releaseRows').onclick=e=>{
 const tr=e.target.closest('tr');if(!tr)return
 const g=releaseRows.find(x=>x.id===+tr.dataset.id)
 if(!g)return
 if(e.target.closest('button'))return post('watch',{id:g.id})
 showGame(g)
}
// The discovery view is an additional reading surface, not a catalog filter.
const previewCache=new Map();let previewInFlight=false,discoverySignature='',shelfFilter='all'
function orderGames(rows,key){return rows.slice().sort((a,b)=>(b[key]??-Infinity)-(a[key]??-Infinity)||b.players-a.players||a.id-b.id)}
function discoveryGroups(rows){
 const fresh=rows.filter(g=>!g.stale),major=fresh.filter(g=>g.players>=TRACK_MIN),known=rows.filter(g=>g.players>=TRACK_MIN),recent=Date.now()/1000-86400
 return [
  {name:'Neu entdeckt',desc:'Mindestens 3.000 Spieler · erste Messung im Radar',icon:'spark',tone:'hot',tab:3,kind:'new',rows:orderGames(known.filter(g=>g.first>=recent),'first')},
  {name:'Explosives Wachstum',desc:'Stärkste erkannte Spielersprünge',icon:'fire',tone:'hot',tab:8,kind:'growth',rows:orderGames(major.filter(g=>inTab(g,8)),'jump')},
  {name:'Im Aufwind',desc:'Über 3.000 Spieler und starkes Stundenwachstum',icon:'trend',tone:'mint',tab:1,kind:'growth',rows:orderGames(major.filter(g=>inTab(g,1)),'h1')},
  {name:'Frühwarnsystem',desc:'Unter 3.000 Spielern · bestätigte Wachstumssignale',icon:'bolt',tone:'violet',tab:13,kind:'early',rows:orderGames(fresh.filter(g=>g.players<TRACK_MIN&&(g.signal||g.burst||g.h1>=cfg.growth&&g.players>=cfg.minimum)),'gain')},
  {name:'Top-Chancen',desc:'Nach Opportunity Score',icon:'gem',tone:'cyan',tab:12,kind:'growth',rows:orderGames(major.filter(g=>inTab(g,12)),'score')},
  {name:'Beliebteste Spiele',desc:'Letzte gemessene Spielerzahl · ab 3.000',icon:'users',tone:'cyan',tab:11,kind:'popular',rows:orderGames(known,'players')}
 ]
}
function media(g){return '<div class="game-media" data-preview="'+g.id+'" style="--h:'+((g.id*47)%360)+'"><span class="media-fallback">'+avatar(g)+'</span></div>'}
function discoveryCard(g){
 return '<div class="discovery-card"><button class="card-open" data-discover-game="'+g.id+'" aria-label="Details zu '+esc(g.name)+'">'+media(g)+'<div class="card-body"><b>'+esc(g.name)+'</b><div class="card-stats"><span>'+icon('users')+' '+fmt(g.players)+'</span><span>'+pct(g.h1)+' <small>1 h</small></span></div></div></button><button class="card-watch '+(g.watch?'gold':'')+'" data-discover-watch="'+g.id+'" title="Watchlist umschalten" aria-label="Watchlist umschalten">'+icon('star')+'</button><button class="card-exclude" data-exclude-game="'+g.id+'" title="Spiel ausblenden" aria-label="Spiel ausblenden">'+icon('ban')+'</button></div>'
}
function renderDiscovery(){
 const node=el('discovery');const active=!feedMode&&visual&&tab===0&&!watch
 node.hidden=!active;el('visualToggle').setAttribute('aria-pressed',String(active));el('visualToggle').innerHTML=icon('grid')+(active?'Tabellenansicht':'Entdecken');
 if(!active)return
 const groups=discoveryGroups(data.rows),fresh=data.rows.filter(g=>!g.stale&&g.players>=TRACK_MIN),candidates=orderGames(fresh.filter(g=>g.score!=null&&g.h1>0),'score').slice(0,5)
 const backup=orderGames((fresh.length?fresh:data.rows).filter(g=>g.players>=TRACK_MIN),'players').slice(0,5),pick=candidates.length?candidates:backup
 let g=pick.find(x=>x.id===featuredId)||pick[0];featuredId=g?.id??null
 const signature=JSON.stringify([shelfFilter,featuredId,pick.map(x=>[x.id,x.name]),g,groups.map(x=>[x.name,x.rows.length,x.rows.slice(0,20)])]);if(signature===discoverySignature){paintPreviews();return}discoverySignature=signature
 const positions=Object.fromEntries(all('#discovery .game-grid').map(n=>[n.dataset.rail,n.scrollLeft]))
 const hero=g?'<div class="lead-grid"><div class="feature"><div class="feature-media">'+media(g)+'</div><div class="feature-content"><div class="feature-label">'+(candidates.length?'Trend im Fokus':g.stale?'Letzte bekannte Messung':'Im Fokus')+'</div><h2>'+esc(g.name)+'</h2><p>'+esc(g.genre||'Roblox')+' · '+(g.age==null?'Alter unbekannt':fmt(g.age)+' Tage alt')+'</p><div class="feature-stats"><div><b>'+fmt(g.players)+'</b><small>Spieler jetzt</small></div><div><b>'+pct(g.h1)+'</b><small>Wachstum 1 h</small></div><div><b>'+fmt(g.score)+'</b><small>Opportunity Score</small></div></div><div class="feature-actions"><button class="primary" data-discover-game="'+g.id+'">Spiel analysieren</button><button data-discover-watch="'+g.id+'" class="'+(g.watch?'gold':'')+'" aria-label="Watchlist umschalten">'+icon('star')+' '+(g.watch?'Gespeichert':'Merken')+'</button><a class="roblox-link" href="https://www.roblox.com/games/'+Number(g.place)+'" target="_blank" rel="noopener noreferrer">Roblox ↗</a></div></div></div><div class="lead-side"><div class="lead-title"><h3>Im Blick</h3><span>'+pick.length+' Spiele</span></div><div class="feature-choices" aria-label="Empfehlung wechseln">'+pick.map(x=>'<button data-feature="'+x.id+'" aria-pressed="'+(x.id===featuredId)+'">'+avatar(x)+'<span><b>'+esc(x.name)+'</b><small>'+fmt(x.players)+' Spieler</small></span></button>').join('')+'</div><div class="feature-graph"><small>Spielerverlauf · 6 h</small>'+spark(g,'feature')+'</div></div></div>':'<div class="feature-empty"><h2>Warte auf Spiele ab 3.000</h2><p>Empfehlungen erscheinen nach der nächsten Messung.</p></div>'
 const kinds=[['all','Alle'],['new','Neu entdeckt'],['growth','Wachstum'],['early','Frühwarnsystem'],['popular','Beliebt']]
 const filters='<div class="shelf-filters" aria-label="Spielkategorien">'+kinds.map(([key,label])=>'<button data-shelf="'+key+'" aria-pressed="'+(shelfFilter===key)+'">'+label+'</button>').join('')+'</div>'
 const visible=groups.filter(group=>(shelfFilter==='all'||group.kind===shelfFilter)&&group.rows.length)
 node.innerHTML=hero+filters+'<div class="discovery-groups">'+visible.map(group=>'<section class="discovery-group '+group.tone+'"><div class="group-head"><div><h3>'+icon(group.icon)+' '+group.name+' <span>'+fmt(group.rows.length)+'</span></h3><p>'+group.desc+'</p></div><div class="group-actions"><button data-group-tab="'+group.tab+'">Alle →</button><button class="rail-arrow" data-rail-dir="-1" aria-label="Zurück">‹</button><button class="rail-arrow" data-rail-dir="1" aria-label="Weiter">›</button></div></div><div class="game-grid" data-rail="'+group.tab+'" tabindex="0" aria-label="'+esc(group.name)+'">'+group.rows.slice(0,20).map(discoveryCard).join('')+'</div></section>').join('')+(!visible.length?'<div class="group-empty">Noch keine passenden Messungen. Wachstum benötigt mehrere Vergleichswerte.</div>':'')+'</div>'
 all('#discovery .game-grid').forEach(n=>{n.scrollLeft=positions[n.dataset.rail]||0})
 paintPreviews()
}
function scheduledAfter(stamp){
 const step=1800,offset=720
 return Math.floor((stamp-offset)/step)*step+offset+step
}
function updateCountdown(){
 const now=Date.now()/1000,stamp=data?.exportedAt||data?.last
 const target=scheduledAfter(now),left=Math.max(0,Math.ceil(target-now))
 const pending=stamp&&scheduledAfter(stamp)<=now
 el('countLabel').textContent=pending?'Nächster Versuch':'Nächster Scan'
 el('countTime').textContent=String(Math.floor(left/60)).padStart(2,'0')+':'+String(left%60).padStart(2,'0')
 el('countRing').style.setProperty('--progress',Math.max(0,Math.min(1,left/1800))*360+'deg')
 el('headerStats').title=(stamp?'Letzte Veröffentlichung: '+date(stamp)+' · ':'')+'Nächster geplanter Start: '+date(target)+(pending?' · Voriger Scan noch nicht veröffentlicht.':' · GitHub kann Läufe verzögern.')
}

el('headerStats').onclick=()=>{if(!data)return;if(feedMode){feedMode=false;visual=true;selectTab(0)}const d=el('details');d.hidden=!d.hidden;el('sources').setAttribute('aria-expanded',String(!d.hidden))}
function updateDock(){
 const active=feedMode?'navFeed':watch?'navWatch':visual&&tab===0?'navHome':''
 for(const id of ['navHome','navFeed','navWatch']){const b=el(id);b.classList.toggle('on',id===active);b.setAttribute('aria-current',id===active?'page':'false')}
}
let feedSignature='',feedRows=[]
function feedGames(){
 const groups=discoveryGroups(data.rows),picked=new Map()
 for(const kind of ['growth','new','early','popular'])for(const group of groups.filter(g=>g.kind===kind))for(const g of group.rows.slice(0,14))if(!picked.has(g.id))picked.set(g.id,g)
 return [...picked.values()].slice(0,48)
}
function renderFeed(){
 const rail=el('feedRail'),items=feedGames(),signature=JSON.stringify(items.map(g=>[g.id,g.players,g.watch,g.h1,g.score,g.stale]))
 if(signature!==feedSignature||!rail.innerHTML){
  const pos=rail.scrollTop;feedSignature=signature;feedRows=items
  rail.innerHTML=items.map((g,i)=>'<div class="feed-slide" data-feed-id="'+g.id+'"><div class="feed-art">'+media(g)+'</div><div class="feed-info"><div class="feed-tag">'+(g.players<TRACK_MIN?'Frühwarnsystem':g.stale?'Letzte Messung':'Im Radar')+'</div><h2>'+esc(g.name)+'</h2><p>'+esc(g.genre||'Roblox')+' · '+(g.age==null?'Alter unbekannt':fmt(g.age)+' Tage alt')+'</p><div class="feed-metrics"><span><b>'+fmt(g.players)+'</b><small>Spieler</small></span><span><b>'+pct(g.h1)+'</b><small>1 h Wachstum</small></span><span><b>'+fmt(g.score)+'</b><small>Score</small></span></div><div class="feed-actions"><button class="primary" data-discover-game="'+g.id+'">Spiel analysieren</button><button class="feed-watch '+(g.watch?'gold':'')+'" data-discover-watch="'+g.id+'" aria-label="Watchlist umschalten">'+icon('star')+'</button><button class="feed-exclude" data-exclude-game="'+g.id+'" title="Spiel ausblenden" aria-label="Spiel ausblenden">'+icon('ban')+' <span>Nicht relevant</span></button><a href="https://www.roblox.com/games/'+Number(g.place)+'" target="_blank" rel="noopener noreferrer">Roblox ↗</a></div></div></div>').join('')||'<div class="feature-empty"><h2>Noch keine Spiele im Feed</h2><p>Beim nächsten Scan wird die Auswahl aktualisiert.</p></div>'
  rail.scrollTop=pos||0
 }
 feedPosition();paintPreviews()
}
function feedPosition(){
 const rail=el('feedRail'),n=feedRows.length,i=n?Math.min(n-1,Math.max(0,Math.round((rail.scrollTop||0)/Math.max(1,rail.clientHeight)))):0
 el('feedPosition').textContent=n?(i+1)+' / '+n:''
 el('feedPrev').disabled=i===0;el('feedNext').disabled=i>=n-1
}
function stepFeed(direction){const rail=el('feedRail');rail.scrollBy({top:direction*rail.clientHeight,behavior:'smooth'})}
el('feedPrev').onclick=()=>stepFeed(-1);el('feedNext').onclick=()=>stepFeed(1)
el('feedRail').onscroll=feedPosition
el('feedRail').onkeydown=e=>{if(['ArrowDown','ArrowUp','PageDown','PageUp'].includes(e.key)){e.preventDefault();stepFeed(['ArrowDown','PageDown'].includes(e.key)?1:-1)}}
el('feedRail').onclick=e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.excludeGame)return excludeGame(data.rows.find(x=>x.id===+b.dataset.excludeGame));if(b.dataset.discoverWatch)return post('watch',{id:+b.dataset.discoverWatch});if(b.dataset.discoverGame){const g=data.rows.find(x=>x.id===+b.dataset.discoverGame);if(g)showGame(g)}}

function paintPreviews(){
 if(typeof window==='undefined')return
 const nodes=all('#discovery [data-preview], #feed [data-preview]'),missing=[]
 for(const n of nodes){const k=n.dataset.preview,cache=previewCache.get(k)
  if(cache&&cache.expires>Date.now()){if(cache.url&&!n.querySelector(':scope > img')){const im=new Image();im.alt='';im.loading='lazy';im.referrerPolicy='no-referrer';im.onerror=()=>{im.remove();previewCache.set(k,{url:null,expires:Date.now()+600000})};im.src=cache.url;n.append(im)}}else missing.push(k)
 }
 if(!missing.length||previewInFlight)return
 previewInFlight=true;const batch=[...new Set(missing)].slice(0,25)
 radarFetch('/previews?'+batch.join(',')).then(r=>{if(!r.ok)throw Error();return r.json()}).then(m=>{batch.forEach(k=>previewCache.set(k,{url:m[k]||null,expires:Date.now()+(m[k]?21600000:600000)}))}).catch(()=>{batch.forEach(k=>previewCache.set(k,{url:null,expires:Date.now()+60000}))}).finally(()=>{previewInFlight=false;paintPreviews()})
}
function analysisBrief(g){
 return 'Analysiere das allgemeine Spielprinzip dieses Roblox-Spiels als Inspiration für eine eigenständige UEFN-Insel: '+g.name+'\nRoblox: https://www.roblox.com/games/'+g.place+'\nGenre: '+(g.genre||'unbekannt')+'\nMessung '+date(g.seen)+': '+fmt(g.players)+' gleichzeitige Spieler; 1h-Wachstum '+(g.h1==null?'unbekannt':g.h1+'%')+'; Opportunity Score '+fmt(g.score)+'.\nErkläre die vermutete Core Loop, Progression, Multiplayer-, Economy- und Retention-Systeme. Kennzeichne nicht bestätigte Mechaniken. Schlage eine technisch machbare, visuell eigenständige Fortnite-Version mit eigenen Assets, Namen und Levels vor. Liste offene Gameplay-Fragen für eine Videoanalyse, Verse-/Device-Aufgaben, Testkriterien und mögliche Fortnite-Konkurrenz. Keine exakte Kopie des Originals.'
}
async function copyBrief(g){try{await navigator.clipboard.writeText(analysisBrief(g));toast('Analyse-Prompt kopiert')}catch{toast('Zwischenablage nicht verfügbar')}}
el('discovery').onclick=e=>{const b=e.target.closest('button');if(!b)return
 if(b.dataset.excludeGame)return excludeGame(data.rows.find(x=>x.id===+b.dataset.excludeGame))
 if(b.dataset.shelf){shelfFilter=b.dataset.shelf;renderDiscovery();paintCovers();return}
 if(b.dataset.railDir){const rail=b.closest('.discovery-group').querySelector('.game-grid');if(rail)rail.scrollBy({left:Number(b.dataset.railDir)*rail.clientWidth*.85,behavior:'smooth'});return}
 if(b.dataset.feature){featuredId=+b.dataset.feature;renderDiscovery();paintCovers();return}
 if(b.dataset.groupTab)return selectTab(+b.dataset.groupTab)
 if(b.dataset.discoverWatch)return post('watch',{id:+b.dataset.discoverWatch})
 if(b.dataset.discoverGame){const g=data.rows.find(x=>x.id===+b.dataset.discoverGame);if(g)showGame(g)}
}

updateCountdown();load();setInterval(load,30000);setInterval(updateCountdown,1000)

function islands(g){
 if(g.hits===null)return 'Kein Vergleich verfügbar'
 const related=g.related||[]
 if(!g.matches.length&&!related.length)return 'Keine passenden Titel im lokalen Teilkatalog.'
 const cards=items=>items.map(([code,title])=>'<div class="island"><a target="_blank" rel="noopener noreferrer" href="https://fortnite.gg/island/'+code+'"><b>'+(g.newFN?.includes(code)?'NEU · ':'')+esc(title)+'</b><span>'+code+' ↗</span></a><div class="day">Warte auf Tageswerte …</div></div>').join('')
 return '<div id="islandList"><small>'+(g.hits?g.matches.length+' von '+g.hits+' · ':'')+'Tageswerte von Epic · Links öffnen Fortnite.gg</small>'+
 cards(g.matches)+(related.length?'<h3>Ähnliche Konzepte</h3><small>Nach Titel und Spielthema · ohne Einfluss auf den Score</small>'+cards(related):'')+'</div>'
}
function dayStats(d){
 if(!d.day)return esc(d.message||'Keine Tageswerte verfügbar')
 return '<div class="metrics">'+[['Peak CCU',d.peakCCU],['Ø Min./Spieler',d.averageMinutesPerPlayer],['Favoriten / 1.000 Spieler',d.favRate]].map(([k,v])=>'<div><small>'+k+'</small><b>'+fmt(v)+'</b></div>').join('')+'</div><small>'+esc(d.day.split('-').reverse().join('.'))+' UTC'+(d.partial?' · laufender Tag':'')+(d.checkedAt?' · geprüft '+date(d.checkedAt):'')+'</small>'
}
async function loadIslands(g,list){
 if(!list)return
 const cells=list.querySelectorAll('.day')
 for(const [i,[code]] of [...g.matches,...(g.related||[])].entries()){
  if(!list.isConnected||!el('modal').open)return
  try{
   const r=await radarFetch('/island/'+code)
   if(!r.ok)throw Error()
   const d=await r.json()
   cells[i].innerHTML=dayStats(d)
   if(d.message?.startsWith('HTTP 429')){
    for(let j=i+1;j<cells.length;j++)cells[j].textContent='Abruflimit erreicht · später erneut öffnen'
    return
   }
  }catch{cells[i].textContent='Tageswerte gerade nicht erreichbar'}
 }
}

el('rules').onclick=()=>{
 const names={earlyDays:'Frühstarter bis Tag',risingDays:'Aufsteiger bis Tag',low:'Alle drei · Spieler vorher ab',high:'Spieler vorher bis',p15:'15 Min. · mindestens %',n15:'15 Min. · zusätzliche Spieler',p60:'1 h · mindestens %',n60:'1 h · zusätzliche Spieler',growth:'Wachstum · mindestens % in 1 h',minimum:'Wachstum · aktuelle Spieler ab',days:'Neu erstellt · Tage',burstDays:'Explosion · maximales Alter in Tagen',double:'Explosion · mindestens %',jump:'Explosion · zusätzliche Spieler'}
 modal('<h2>Schwellenwerte</h2><p>Das Alter zählt ab Erstellung auf Roblox. Die Wachstumsregeln gelten für alle drei Altersgruppen. Explosionen setzen ein bekanntes Alter bis zur gewählten Grenze voraus.</p><p id="agePreview" class="pulse"></p><form id="limits">'+Object.entries(names).map(([k,label])=>'<label>'+label+'<input required type="number" min="1" max="100000000" name="'+k+'" value="'+cfg[k]+'"></label>').join('')+'<button class="primary">Speichern</button><button type="button" id="defaultRules">Standardwerte</button></form>')
 const form=el('limits')
 function preview(){
  const a=Number(form.elements.earlyDays.value),b=Number(form.elements.risingDays.value)
  form.elements.risingDays.setCustomValidity(a>=b?'Die zweite Altersgrenze muss höher sein.':'')
  el('agePreview').textContent=a>=b?'Wähle die zweite Grenze höher als die erste.':'Frühstarter 0–'+a+' Tage · Aufsteiger '+(a+1)+'–'+b+' Tage · Comebacks ab Tag '+(b+1)
 }
 form.oninput=preview
 preview()
 el('defaultRules').onclick=()=>{Object.entries(defaults).forEach(([k,v])=>form.elements[k].value=v);preview()}
 form.onsubmit=async e=>{e.preventDefault();if(await post('rules',Object.fromEntries(new FormData(form))))el('modal').close()}
}
el('arrivals').onclick=async()=>{
 modal('<h2>Neue Fortnite-Inseln</h2><p>In den letzten 24 Stunden erstmals im Katalog entdeckt. Die Uhrzeit zeigt den Fund, die Veröffentlichung kann früher liegen.</p><input type="search" id="fnQuery" placeholder="Titel oder Inselcode"><div id="fnResults">Lade Inseln …</div>')
 const list=el('fnResults'),input=el('fnQuery')
 try{
  const items=await (await radarFetch('/arrivals')).json()
  input.oninput=()=>{
   const q=input.value.trim().toLowerCase()
   const found=items.filter(x=>(x.title+' '+x.code).toLowerCase().includes(q))
   list.innerHTML=found.length?'<p>'+fmt(found.length)+' Treffer</p>'+found.map(x=>'<div class="entry"><div><a target="_blank" rel="noopener noreferrer" href="https://fortnite.gg/island/'+x.code+'">'+esc(x.title)+' ↗</a><br><small>'+x.code+' · '+date(x.at)+'</small></div></div>').join(''):'Keine passenden neuen Inseln'
  }
  input.oninput()
 }catch{list.textContent='Abruf fehlgeschlagen'}
}
