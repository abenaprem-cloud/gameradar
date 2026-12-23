/* Static adapter: Pages serves public data exports; personal watchlist stays in this browser. */
window.GAMERADAR_CLOUD=true;
const radarFetch=(()=>{
 const storeKey='gameradar-cloud-watch-v1';
 let saved=new Set(JSON.parse(localStorage.getItem(storeKey)||'[]').map(String));
 const excludeKey='gameradar-cloud-exclude-v1';
 let excluded=new Map();
 try{excluded=new Map(JSON.parse(localStorage.getItem(excludeKey)||'[]').map(g=>[String(g.id),g]));}catch{}
 const excludedPlaces=new Set([...excluded.values()].map(g=>String(g.place)).filter(x=>x!=='null'&&x!=='undefined'));
 const isExcluded=g=>!!g&&(g.id!=null&&excluded.has(String(g.id))||g.place!=null&&excludedPlaces.has(String(g.place)));
 const allowed=rows=>rows.filter(g=>!isExcluded(g));
 function saveExcluded(){localStorage.setItem(excludeKey,JSON.stringify([...excluded.values()]));excludedPlaces.clear();for(const g of excluded.values())if(g.place!=null)excludedPlaces.add(String(g.place));}
 let datasets=new Map(), stamp=null, currentState=null;
 const result=(v,ok=true)=>Promise.resolve({ok,json:async()=>v});
 async function file(name,refresh=false){
  if(refresh)datasets.delete(name);
  if(!datasets.has(name))datasets.set(name,fetch(new URL('data/'+name+'.json',document.baseURI),{cache:'no-cache'}).then(r=>{if(!r.ok)throw Error('Daten nicht verfügbar');return r.json()}).catch(e=>{datasets.delete(name);throw e}));
  return datasets.get(name);
 }
 function mark(g){return {...g,watch:g.id!=null&&saved.has(String(g.id))?1:0,stale:g.seen==null||Date.now()/1000-g.seen>2700};}
 const persist=()=>localStorage.setItem(storeKey,JSON.stringify([...saved]));
 const search=(rows,q)=>{q=String(q||'').trim().toLowerCase();let id=q.match(/(?:\/games\/|\/g\/)(\d+)/)?.[1]||q;return rows.filter(g=>String(g.id)===id||String(g.place)===id||g.name.toLowerCase().includes(q)).sort((a,b)=>(b.name.toLowerCase()===q)-(a.name.toLowerCase()===q)||(b.players??-1)-(a.players??-1));};
 async function catalog(){return allowed(await file('catalog'));}
 function detail(id,rows){const meta=rows.find(x=>String(x.id)===String(id)&&x.seen!=null),active=currentState?.rows.find(x=>String(x.id)===String(id));const g=active||meta?{...meta,...active}:null;return g?mark({...g,matches:g.matches||[],related:g.related||[],newFN:g.newFN||[],hits:g.hits??null}):null;}
 return async (path,options={})=>{
  const u=new URL(path,'https://local.invalid');const route=u.pathname,p=u.searchParams;
  if(options.method==='POST'){
   const d=JSON.parse(options.body||'{}');
   if(route==='/exclude'){const id=String(d.id);if(!/^\d+$/.test(id))return result({error:'Ungültige Spiel-ID'},false);excluded.set(id,{id,place:d.place??null,name:String(d.name||id)});saved.delete(id);persist();saveExcluded();return result({ok:true});}
   if(route==='/restore'){excluded.delete(String(d.id));saveExcluded();return result({ok:true});}
   if(route==='/watch'){const id=String(d.id);if(excluded.has(id))return result({error:'Spiel ist ausgeblendet.'},false);saved.has(id)?saved.delete(id):saved.add(id);persist();return result({ok:true});}
   if(route==='/add'||route==='/lookup'){
    const rows=await catalog(),found=search(rows,d.value||d.q);
    if(route==='/add'){const g=found.find(x=>x.id!=null&&x.seen!=null);if(!g)return result({error:'Spiel noch nicht im gemessenen Katalog.'},false);saved.add(String(g.id));persist();return result({ok:true});}
    return result({rows:found.filter(g=>g.seen!=null&&g.id!=null).slice(0,100).map(mark),added:0,cursor:'',warning:'Suche im veröffentlichten Katalog'});
   }
   return result({error:'Diese Einstellung benötigt einen eigenen Server.'},false);
  }
  if(route==='/excluded')return result([...excluded.values()]);
  if(route==='/state'){
   const data=await file('state',true);
   if(stamp!==data.exportedAt){datasets.clear();stamp=data.exportedAt;}
   currentState={...data,rows:allowed(data.rows).map(mark)};
   if(saved.size){const rows=await catalog();for(const id of saved){if(!currentState.rows.some(g=>String(g.id)===id)){const g=detail(id,rows);if(g)currentState.rows.push(g);}}}
   return result(currentState);
  }
  if(route==='/catalog')return result(search(await catalog(),p.get('q')).slice(0,101).map(mark));
  if(route==='/top'){const v=await file('top');return result({...v,rows:allowed(v.rows)});}
  if(route==='/trends'){
   if(!excluded.size)return result(await file('trends'));
   try{const groups=new Map();for(const g of allowed(await file('trend-input'))){for(const word of g.words){let a=groups.get(word);if(!a){a={word,count:0,live:0,players:0,largest:0,paired:0,base:0,gain:0,up:0};groups.set(word,a)}a.count++;if(g.players==null)continue;a.live++;a.players+=g.players;a.largest=Math.max(a.largest,g.players);if(g.before!=null){a.paired++;a.base+=g.before;a.gain+=g.players-g.before;a.up+=g.players>g.before?1:0}}}return result([...groups.values()].filter(g=>g.count>=2).map(g=>({...g,rate:g.base?Math.round(g.gain/g.base*1000)/10:null,hot:g.up>=3&&g.up*2>g.paired&&g.gain>=50&&g.base>0&&g.gain/g.base>=.1})).sort((a,b)=>Number(!a.live)-Number(!b.live)||b.players-a.players||a.word.localeCompare(b.word)))}catch{return result(await file('trends'))}
  }
  if(route==='/arrivals')return result(await file('arrivals'));
  if(route==='/covers'||route==='/previews'){const all=await file(route.slice(1));return result(Object.fromEntries(u.search.slice(1).split(',').filter(k=>all[k]).map(k=>[k,all[k]])));}
  if(route==='/trend'){
   const members=await file('members');return result(allowed(members[p.get('word')]||[]).map(mark));
  }
  if(route==='/releases'){
   const rows=(await catalog()).filter(g=>g.id!=null&&g.seen!=null), now=Math.floor(Date.now()/1000),field=p.get('by')==='created'?'created':'first',hours=Number(p.get('hours')||24),off=Number(p.get('offset')||0),lo=Number(p.get('min')||0),hi=p.get('max')==null||p.get('max')===''?Infinity:Number(p.get('max'));
   const filtered=search(rows,p.get('q')).filter(g=>g[field]>=now-hours*3600&&g[field]<=now&&g.players>=lo&&g.players<=hi&&(!p.get('genre')||g.genre===p.get('genre'))).sort((a,b)=>b[field]-a[field]||b.id-a.id);
   return result({rows:filtered.slice(off,off+100).map(g=>detail(g.id,rows)),genres:[...new Set(rows.map(g=>g.genre).filter(Boolean))].sort(),now,total:filtered.length,offset:off,scan:currentState?.scanTime,due:currentState?.due,warning:''});
  }
  const media=route.match(/^\/media\/(\d+)$/);if(media){if(excluded.has(media[1]))return result({},false);const shard=await file('media/'+(Number(media[1])%32));return result(shard[media[1]]||{description:null,images:[],videos:[]});}
  const match=route.match(/^\/game\/(\d+)$/);if(match){if(excluded.has(match[1]))return result(null,false);const g=detail(match[1],await catalog());return result(g,!!g);}
  const hist=route.match(/^\/history\/(\d+)\/(\d+)$/);if(hist){if(excluded.has(hist[1]))return result([],false);const shard=await file('history/'+(Number(hist[1])%64));return result((shard[hist[1]]||[]).filter(x=>x[0]>=Date.now()/1000-Number(hist[2])*3600));}
  if(route.startsWith('/island/')){const code=route.slice(8);const all=await file('island_metrics');return result(all[code]||{message:'Inselwerte werden schrittweise abgefragt.'});}
  return result({error:'Unbekannter Datenabruf'},false);
 };
})();
