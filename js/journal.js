"use strict";

const journalRegions=new Intl.DisplayNames(["sk"],{type:"region",fallback:"none"});
const journalDate=new Intl.DateTimeFormat("sk-SK",{year:"numeric",month:"long",day:"numeric",timeZone:"Europe/Bratislava"});
const journalPreferred=["RYR","WZZ","TVS","PGT","SXS","MSC","MNE","AXE","AUA","DLH","LOT","KLM","UAE","QTR","THY","EZY","CFG","SWR"];
const journalAssets={
  world:{path:"lib/journal-world.json",data:null,pending:null,error:false},
  brands:{path:"lib/journal-brands.json",data:null,pending:null,error:false}
};
let journalMode="ct",journalMap="world",journalFilter="mine",journalOpener=null,waveJournalDiscoveries=[];
// Denník 2027: pas so 4 rekordmi, filtre a prúd stretnutí zoskupený do spotterských výprav

function journalCountry(code){return /^[A-Z]{2}$/.test(code)?(journalRegions.of(code)||""):""}
function journalFlag(code){return String.fromCodePoint(...[...code].map(char=>127397+char.charCodeAt(0)))}
function journalBrandName(code,entry){return AIRLINES[code]||entry?.name||code}
const journalByName=(a,b)=>a.name.localeCompare(b.name,"sk");
function journalEntries(mode){
  const albums=collectionAlbums(),passport=mode==="ct";
  const ledger=passport?albums.destinations:albums.airlines;
  const entries=new Map();
  for(const [key,value] of Object.entries(ledger)){
    const code=passport?key:airlineBrand(key);
    const name=passport?journalCountry(code):journalBrandName(code,value);
    if(!name||(!passport&&(!/^[A-Z]{3}$/.test(code)||NON_AIRLINE_CODES.has(code)))||["XX","ZZ","EU","UN"].includes(code))continue;
    const old=entries.get(code),data=typeof value==="object"&&value?value:{};
    const first=!old||((data.t||0)>0&&(!old.t||data.t<old.t))?data:old;
    entries.set(code,{...first,code,name,fresh:!!(old?.fresh||data.fresh)});
  }
  // Staršie albumy mali iba zaškrtnutie. Ak je pôvodný let ešte v histórii,
  // zobraz jeho dátum a trasu bez toho, aby sme historický objav znova animovali.
  const legacy=new Set([...entries.values()].filter(entry=>!entry.t).map(entry=>entry.code));
  if(legacy.size){
    for(const item of Object.values(COL.cx||{})){
      const code=passport?String(item.dc||"").toUpperCase():airlineBrand(item.al);
      if(!legacy.has(code)||!item.t)continue;
      const entry=entries.get(code);
      if(!entry.t||item.t<entry.t)Object.assign(entry,{t:item.t,call:item.call,dest:item.dest,ap:item.ap});
    }
  }
  return [...entries.values()].sort((a,b)=>(b.t||0)-(a.t||0)||journalByName(a,b));
}

function journalLoad(key){
  const asset=journalAssets[key];
  if(asset.data||asset.pending||asset.error)return;
  asset.pending=fetch(asset.path+journalAssetVersion)
    .then(response=>{if(!response.ok)throw Error(response.status);return response.json()})
    .then(data=>{asset.data=data})
    .catch(()=>{asset.error=true})
    .finally(()=>{asset.pending=null;if(key==="world"&&$("passSheet").open)renderPassSheet();if(key==="brands"&&S.view==="col")renderAirlineAlbum()});
}
const journalAssetVersion=new URL(document.currentScript.src).search;

function journalPassport(entries){
  const data=journalAssets.world.data;
  const zoomed=journalMap==="europe";
  const viewBox=zoomed?"452 12 160 112":"-10 -10 1020 460";
  const unlocked=new Map(entries.map(entry=>[entry.code,entry]));
  const map=data?Object.entries(data.regions).map(([code,[shape,x,y]])=>{
    const entry=unlocked.get(code);
    if(!entry)return shape?`<path d="${shape}"/>`:"";
    return `<g class="journalLand${entry.fresh?" fresh":""}" data-journal-entry="${code}">
      ${shape?`<path d="${shape}"/>`:""}
      <circle class="journalPoint" cx="${x}" cy="${y}" r="${zoomed?1.25:3.2}"/>
      ${entry.fresh?`<circle class="journalPulse" cx="${x}" cy="${y}" r="${zoomed?5:15}"/>`:""}
    </g>`;
  }).join(""):"";
  const retry=journalAssets.world.error?'<button type="button" class="ghost" data-journal-retry="world">Načítať mapu znova</button>':"";
  const stamp=entry=>`<li><button type="button" class="journalStamp${entry.fresh?" fresh":""}" data-journal-entry="${entry.code}">
    <span class="journalFlag" aria-hidden="true">${journalFlag(entry.code)}</span><span><b>${esc(entry.name)}</b>${entry.dest?`<small>${esc(entry.dest)}</small>`:""}</span><span class="journalArrow" aria-hidden="true">›</span>
    </button></li>`;
  return `<section class="journalMapCard" aria-label="Mapa leteckého pasu">
    <div class="journalMapHead"><div><strong>${entries.length}</strong> ${pl(entries.length,"krajina","krajiny","krajín")}</div>
    <div class="journalToggle" role="group" aria-label="Výrez mapy">
      <button type="button" data-journal-map="world" aria-pressed="${!zoomed}">Svet</button>
      <button type="button" data-journal-map="europe" aria-pressed="${zoomed}">Európa</button>
    </div></div>
    <div class="journalMapStage">${data?`<svg viewBox="${viewBox}" aria-hidden="true" focusable="false">
      ${data.base?`<path d="${data.base}"/>`:""}${map}</svg>`:
      `<div class="journalMapLoading">${retry||"Načítavam mapu…"}</div>`}</div>
    <p class="journalMapLegend"><span></span> Odhalené krajiny</p>
  </section>
  ${entries.length?`<section class="journalStampList" aria-label="Pečiatky">
    <h2>Pečiatky</h2><ul>${entries.slice(0,3).map(stamp).join("")}</ul>
    ${entries.length>3?`<details class="journalFold" data-journal-stamps><summary>Všetky pečiatky (${entries.length})</summary><ul>${entries.slice(3).map(stamp).join("")}</ul></details>`:""}
  </section>`:`<p class="journalEmpty">Prvú pečiatku získaš za cieľovú krajinu letu, ktorému zamávaš.</p>`}`;
}

function journalLogo(code){
  return `<span class="journalMonogram" aria-hidden="true">${esc(code)}</span>`;
}
function journalAirlines(entries){
  const owned=new Map(entries.map(entry=>[entry.code,entry]));
  const all=new Set([...Object.keys(AIRLINES).filter(code=>!NON_AIRLINE_CODES.has(code)).map(airlineBrand),...owned.keys()]);
  const others=[...all].filter(code=>!owned.has(code)).map(code=>({code,name:journalBrandName(code)}));
  const order=code=>journalPreferred.includes(code)?journalPreferred.indexOf(code):journalPreferred.length;
  others.sort((a,b)=>order(a.code)-order(b.code)||journalByName(a,b));
  const empty=journalFilter==="mine"&&!entries.length;
  const cards=journalFilter==="all"?[...entries,...others]:empty?others.slice(0,2):entries;
  const tile=entry=>{
    const has=owned.has(entry.code);
    return `<li><button type="button" class="journalBrand${has?" owned":""}${entry.fresh?" fresh":""}" data-journal-entry="${entry.code}"${has?"":' aria-label="'+esc(entry.name)+', neulovená"'}><span class="journalBrandLogo">${journalLogo(entry.code)}</span>
      <span class="journalBrandCaption"><b>${esc(entry.name)}</b><small>${entry.fresh?"Nový objav":has?entry.code:"Neulovená"}</small></span></button></li>`;
  };
  const retry=journalAssets.brands.error?'<button type="button" class="ghost" data-journal-retry="brands">Načítať údaje aeroliniek znova</button>':"";
  return `<section class="journalAirlines" aria-label="Album aeroliniek">
    <div class="journalAirHead"><div><strong>${entries.length}</strong> ${pl(entries.length,"značka","značky","značiek")}</div>
    <div class="journalToggle" role="group" aria-label="Filter aeroliniek">
      <button type="button" data-journal-filter="mine" aria-pressed="${journalFilter==="mine"}">Moje</button>
      <button type="button" data-journal-filter="all" aria-pressed="${journalFilter==="all"}">Katalóg</button>
    </div></div>
    ${retry}${empty?'<p class="journalEmpty">Zamávaj letu rozpoznanej aerolinky a odomkneš jej kartičku.</p>':""}
    <ul class="journalBrandGrid">${cards.map(tile).join("")}</ul>
  </section>`;
}

const recentObservationTime=new Intl.DateTimeFormat("sk-SK",{
  timeZone:"Europe/Bratislava", day:"numeric", month:"numeric", hour:"2-digit", minute:"2-digit"
});
function renderRecentObservations(){
  const now=Date.now();
  const rows=LOG.filter(entry=>{
    const time=entry&&observationTime(entry);
    return Number.isFinite(time)&&time>0&&time<=now;
  })
    .slice(-3).reverse().map(entry=>{
      const item=document.createElement("li");
      const title=document.createElement("span");
      const time=document.createElement("time");
      const date=new Date(observationTime(entry));
      title.textContent=entry.ty?catGuess(entry.ty).name:"Neznámy typ lietadla";
      time.dateTime=date.toISOString();
      time.textContent=recentObservationTime.format(date);
      item.append(title,time);
      return item;
    });
  $("journalRecent").replaceChildren(...rows);
  $("journalRecentEmpty").hidden=!!rows.length;
}


/* ---------- dáta denníka ---------- */
const LOG_GAP=2*36e5,LOG_RECENT=30*864e5,LOG_BATCH=5;
const logDayF=new Intl.DateTimeFormat("sk-SK",{weekday:"short",day:"numeric",month:"numeric",timeZone:"Europe/Bratislava"});
const logClockF=new Intl.DateTimeFormat("sk-SK",{hour:"2-digit",minute:"2-digit",timeZone:"Europe/Bratislava"});
const logMonthF=new Intl.DateTimeFormat("sk-SK",{month:"long",year:"numeric",timeZone:"Europe/Bratislava"});
const logMonthKey=new Intl.DateTimeFormat("en-CA",{year:"numeric",month:"2-digit",timeZone:"Europe/Bratislava"});
const logShortF=new Intl.DateTimeFormat("sk-SK",{day:"numeric",month:"numeric",year:"numeric",timeZone:"Europe/Bratislava"});
let logFilter={f:"all",town:"",form:"",al:"",hex:"",ty:""},logState=null,logObserver=null;
const logSimple=()=>typeof dataSimple==="function"&&dataSimple();
const logKid=()=>typeof KID==="function"&&KID();
function logEntries(){
  const out=[];
  for(const [hex,c] of Object.entries(COL.cx||{})){
    if(!c||!(c.t>0))continue;
    const n=1+(Array.isArray(c.re)?c.re.length:0);
    out.push({...c,hex,key:hex+":0",n,nth:1});
    (c.re||[]).forEach((r,i)=>out.push({...c,fm:"",rx:"",alt:null,...r,hex,key:hex+":"+(i+1),n,nth:i+2}));
  }
  return out.sort((a,b)=>a.t-b.t);
}
function logIsNew(e){const v=COL.types[e.ty];return e.nth===1&&e.ty&&e.ty!=="?"&&!!v?.first&&Math.abs(v.first-e.t)<5000}
function logTrips(list){
  const trips=[];let cur=null;
  for(const e of list){
    if(!cur||e.t-cur.end>LOG_GAP||(e.town&&cur.town&&e.town!==cur.town)){cur={start:e.t,end:e.t,town:e.town||"",items:[]};trips.push(cur)}
    cur.items.push(e);cur.end=e.t;if(!cur.town&&e.town)cur.town=e.town;
  }
  for(const t of trips)t.items.reverse();
  return trips.reverse();
}
function logMatch(e){
  const f=logFilter;
  if(f.f==="rare"&&RORD[typeTier(e.ty)]<2)return false;
  if(f.f==="new"&&!logIsNew(e))return false;
  if(f.f==="re"&&e.n<2)return false;
  if(f.town&&(e.town||"")!==f.town)return false;
  if(f.form&&e.fm!==f.form)return false;
  if(f.al&&(!e.al||airlineBrand(e.al)!==f.al))return false;
  if(f.hex&&e.hex!==f.hex)return false;
  if(f.ty&&e.ty!==f.ty)return false;
  return true;
}
const logTownXY=name=>{const t=typeof TOWNS!=="undefined"&&TOWNS.find(x=>x[0]===name);return t?[t[1],t[2]]:[48.7,19.4]};
function logKm(a,b){const R=6371,r=Math.PI/180,dl=(b[0]-a[0])*r,dn=(b[1]-a[1])*r,h=Math.sin(dl/2)**2+Math.cos(a[0]*r)*Math.cos(b[0]*r)*Math.sin(dn/2)**2;return 2*R*Math.asin(Math.sqrt(h))}
function logFar(e){return e.dlat!=null&&e.dlon!=null?Math.round(logKm(logTownXY(e.town),[e.dlat,e.dlon])):0}
function logAlt(e){
  if(e.alt==null)return "";
  return logSimple()||(typeof unitsAv==="function"&&!unitsAv())?(e.alt>=1000?nf(e.alt/1000,1)+" km":nf(e.alt)+" m"):"FL"+String(Math.max(0,Math.round(e.alt/0.3048/100))).padStart(3,"0");
}
const logPips=r=>typeof rarityPips==="function"?rarityPips(r):"";
function logRoute(e){
  const al=e.al?journalBrandName(airlineBrand(e.al)):"";
  if(e.ap&&!logSimple())return (e.oa||"···")+" → "+e.ap;
  if(e.dest)return "→ "+e.dest;
  return al||(e.mil?"Vojenský let":e.ty&&e.ty!=="?"?catGuess(e.ty).name:"Neznámy let");
}
const logThumb=e=>typeof cardArtURL==="function"?cardArtURL(e.fm||"",catGuess(e.ty||"?").code,true):"";
/* ---------- pas so 4 rekordmi ---------- */
function logRecords(list){
  const firsts=list.filter(e=>e.nth===1);
  let far=null,hi=null,rare=null;
  for(const e of firsts){
    const km=logFar(e);if(km&&(!far||km>far.km))far={e,km};
    if(e.alt!=null&&(!hi||e.alt>hi.e.alt))hi={e};
    const r=RORD[typeTier(e.ty)]??0;if(e.ty&&e.ty!=="?"&&(!rare||r>rare.r))rare={e,r};
  }
  return {far,hi,rare};
}
function logPassHTML(list){
  const simple=logSimple(),{far,hi,rare}=logRecords(list),ct=journalEntries("ct"),al=journalEntries("al");
  const towns=new Set(list.map(e=>e.town).filter(Boolean)),freshCt=ct.filter(e=>e.fresh).length;
  const rec=(label,val,key,goal)=>`<div class="${val?"":"logGoal"}"><dt>${label}</dt><dd>${val?`<button type="button" data-rec="${esc(key)}">${val}</button>`:`<span>${goal}</span>`}</dd></div>`;
  const since=list.length?logShortF.format(list[0].t):"";
  const farV=far?(simple?"→ "+esc(far.e.dest||far.e.ap)+", "+nf(far.km)+" km":`<span class="mono">${esc((far.e.oa||"···")+"→"+(far.e.ap||"?"))} ${nf(far.km)} km</span>`):"";
  const hiV=hi?(simple?nf(hi.e.alt/1000,1)+" km nad tebou":`<span class="mono">${esc(logAlt(hi.e))} · ${esc(hi.e.ty||"")}</span>`):"";
  const rareV=rare?`${simple?esc(catGuess(rare.e.ty).name):`<span class="mono">${esc(rare.e.ty)}</span>`} ${logPips(typeTier(rare.e.ty))}`:"";
  const ctV=ct.length?`<span class="mono">${ct.length}</span> ${pl(ct.length,"krajina","krajiny","krajín")}`:"";
  return `<div class="bpBand"><span>PAS SPOTTERA${since?" · OD "+esc(since):""}</span></div>
    <dl class="logRecords">
      ${rec("Najvzdialenejší cieľ",farV,"far:"+(far?.e.key||""),"Let mimo Európy ťa sem zapíše")}
      ${rec("Najvyšší prelet",hiV,"hi:"+(hi?.e.key||""),"Nad Slovenskom bežne FL350–FL410")}
      ${rec("Najvzácnejšie",rareV,"rare:"+(rare?.e.key||""),"Prvá vzácna kartička ťa čaká")}
      ${rec("Pečiatky",ctV,"ct","Krajina cieľa = pečiatka v pase")}
    </dl>
    <div class="logPassRow">
      <button type="button" data-pass="ct">Krajiny <b class="mono">${ct.length}</b>${freshCt?' <i class="logNew">nové</i>':""}</button>
      <button type="button" data-pass="al">Aerolinky <b class="mono">${al.length}</b></button>
      <button type="button" data-pass="town"${towns.size?"":" disabled"}>Miesta <b class="mono">${towns.size}</b></button>
    </div>`;
}

/* ---------- prázdny stav ---------- */
function logEmptyHTML(){
  const a=S.top&&!S.top.santa&&waveEl(S.top)?S.top:null,rt=a&&typeof routeOf==="function"&&!(typeof destSecret==="function"&&destSecret(a))?routeOf(a):null;
  const soon=!a&&typeof soonPlane==="function"?soonPlane():null;
  const live=a?`Práve nad tebou letí <b>${esc((a.call&&!a.priv?String(a.call).trim():"")||catGuess(a.type||"?").name)}</b>${rt?" → "+esc(citySk(rt.destination.municipality||rt.destination.name)):""}. Zamávaj mu a bude to tvoj prvý záznam.`:
    soon?`O ${Math.max(1,Math.round(soon.p.t/60))} min sa nad teba dostane ${esc(catGuess(soon.a.type||"?").name)}. Priprav sa zamávať.`:
    "Keď bude lietadlo aspoň 10° nad obzorom (blízke do 10 km už od 5°), zamávaj mu. Každé stretnutie sa zapíše sem.";
  return `<section class="logEmpty" aria-label="Prvý záznam">
    <p class="logEmptyLive">${live}</p>
    <div class="logSample" aria-hidden="true"><span class="logSampleTag">Takto bude vyzerať tvoj záznam</span>
      <span class="logRow c"><span class="logThumb c"><img src="${esc(logThumb({ty:"B738"}))}" alt=""></span><span class="logMain"><b>BTS → STN</b><span>Ryanair · EI-DCL · FL110</span><span class="logTags"><i class="logTag new">Nový typ</i><i class="logTag">❄️ Mráz</i></span></span><span class="logSide"><span class="logTime mono">18:42</span><em class="mono">RYR4KX</em></span></span></div>
    <button type="button" class="btn pri logGo" data-log-go>Na oblohu</button>
  </section>`;
}

/* ---------- filtre ---------- */
function logFiltersHTML(list,total){
  const f=logFilter,chip=(k,l)=>`<button type="button" data-lf="${k}" aria-pressed="${f.f===k}">${l}</button>`;
  const count=(key)=>{const m=new Map();for(const e of list){const v=key(e);if(v)m.set(v,(m.get(v)||0)+1)}return [...m.entries()].sort((a,b)=>b[1]-a[1])};
  const sel=(k,label,opts)=>opts.length?`<label class="logSel${f[k]?" on":""}"><span class="sr-only">${label}</span><select data-lsel="${k}"><option value="">${label} ▾</option>${opts.map(([v,n,t])=>`<option value="${esc(v)}"${f[k]===v?" selected":""}>${esc(t||v)} (${n})</option>`).join("")}</select></label>`:"";
  const towns=logKid()?[]:count(e=>e.town);
  const forms=count(e=>e.fm).map(([v,n])=>{const x=FORMS.find(q=>q[0]===v);return [v,n,x?x[1]+" "+x[2]:v]});
  const als=count(e=>e.al?airlineBrand(e.al):"").map(([v,n])=>[v,n,journalBrandName(v)]);
  const temp=[f.hex?`<button type="button" class="logTemp" data-lclear="hex">${esc(logHexLabel(f.hex))} ×</button>`:"",f.ty?`<button type="button" class="logTemp" data-lclear="ty">${esc(catGuess(f.ty).name)} ×</button>`:""].join("");
  return temp+chip("all","Všetko")+chip("rare","Vzácne")+chip("new","Nové typy")+chip("re","Opakované")+sel("town","Miesto",towns)+sel("form","Formy",forms)+sel("al","Aerolinka",als);
}
function logHexLabel(hex){const c=COL.cx?.[hex];return c?.reg||c?.call||hex.toUpperCase()}
const logFiltered=()=>logFilter.f!=="all"||logFilter.town||logFilter.form||logFilter.al||logFilter.hex||logFilter.ty;

/* ---------- záznam a výprava ---------- */
function logRowHTML(e){
  const simple=logSimple(),r=typeTier(e.ty),name=e.ty&&e.ty!=="?"?catGuess(e.ty).name:"Neznámy typ";
  const route=logRoute(e),call=!simple&&e.call?String(e.call).trim():"";
  const al=e.al?journalBrandName(airlineBrand(e.al)):"";
  // 2. riadok: človek číta názov lietadla, spotter k nemu dostane registráciu a výšku
  const first=route===name?(simple?"":e.ty||""):route===al?name:e.ap&&al?al:name;
  const sub=simple?[first,e.alt!=null?nf(e.alt/1000,1)+" km nad tebou":""]:[first,e.reg||"",logAlt(e)];
  const form=e.fm?FORMS.find(q=>q[0]===e.fm):null,post=(COL.posts||[]).some(p=>p.hex===e.hex&&p.seen);
  const pend=e.nth===1&&COL.types[e.ty]?.n&&!COL.types[e.ty].ver,isNew=logIsNew(e);
  const marks=[isNew?'<i class="logTag new">Nový typ</i>':"",e.n>1?`<i class="logTag again">🔁 ×${e.n}</i>`:"",form?`<i class="logTag" title="${esc(form[2])}">${form[1]} ${esc(form[2])}</i>`:"",post?'<i class="logTag">📮</i>':""].join("");
  const label=[logClockF.format(e.t),route.replace("→","do"),name,e.reg,isNew?"nový typ":"",e.n>1?e.nth+". stretnutie z "+e.n:"",form?form[2]:"",pend?"neoverené":""].filter(Boolean).join(", ");
  const rx=e.rx&&e.rx!=="👋"?esc(e.rx):"";
  return `<li><button type="button" class="logRow ${r}${pend?" pend":""}" data-log="${esc(e.key)}" aria-label="${esc(label)}">
    <span class="logThumb ${r}"><img src="${esc(logThumb(e))}" alt="" loading="lazy" decoding="async">${RORD[r]>=1?`<span class="logRar">${logPips(r)}</span>`:""}</span>
    <span class="logMain"><b>${esc(route)}</b><span>${esc(sub.filter(Boolean).join(" · "))}</span>${marks?`<span class="logTags">${marks}</span>`:""}</span>
    <span class="logSide"><span class="logTime mono">${logClockF.format(e.t)}</span>${call?`<em class="mono">${esc(call)}</em>`:""}${rx||pend?`<span aria-hidden="true">${rx}${pend?"⏳":""}</span>`:""}</span>
  </button></li>`;
}
// vejár ciest: z miesta, kde hráč stál, oblúky k cieľom letov (mapa journal-world.json, približná projekcia)
// pevnina = tvary všetkých krajín (base je len doplnok), spojené raz do jednej cesty
let logLand="";
function logLandPath(){const d=journalAssets.world.data;if(!d)return "";if(!logLand)logLand=(d.base||"")+Object.values(d.regions).map(r=>r[0]||"").join("");return logLand}
const logXY=(lat,lon)=>[500+2.4*lon,242-3.45*Math.max(-60,Math.min(75,lat))];
function logFanSVG(trip){
  const pts=trip.items.filter(e=>e.dlat!=null&&e.dlon!=null);if(!pts.length)return "";
  const base=logLandPath();if(!base){journalLoad("world");return ""}
  const o=logXY(...logTownXY(trip.town)),ds=pts.map(e=>logXY(e.dlat,e.dlon));
  const xs=[o[0],...ds.map(d=>d[0])],ys=[o[1],...ds.map(d=>d[1])];
  let x0=Math.min(...xs)-30,x1=Math.max(...xs)+30,y0=Math.min(...ys)-24,y1=Math.max(...ys)+24;
  const w=Math.max(160,x1-x0),h=Math.max(80,y1-y0,w*.42);const cx=(x0+x1)/2,cy=(y0+y1)/2;x0=cx-w/2;y0=cy-h/2;
  const arcs=ds.map(([x,y])=>{const mx=(o[0]+x)/2,my=(o[1]+y)/2-Math.hypot(x-o[0],y-o[1])*.22;return `<path class="logArc" d="M${o[0].toFixed(1)} ${o[1].toFixed(1)}Q${mx.toFixed(1)} ${my.toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)}"/><circle class="logDest" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(w/160).toFixed(2)}"/>`}).join("");
  return `<svg class="logFan" viewBox="${x0.toFixed(1)} ${y0.toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)}" role="img" aria-label="Vejár ciest: ${pts.length} ${pl(pts.length,"cieľ","ciele","cieľov")}"><path class="logBase" d="${base}"/>${arcs}<circle class="logHome" cx="${o[0].toFixed(1)}" cy="${o[1].toFixed(1)}" r="${(w/90).toFixed(2)}"/></svg>`;
}
function logTripHTML(trip,idx){
  const n=trip.items.length,newT=trip.items.filter(logIsNew).length,hi=trip.items.reduce((m,e)=>e.alt!=null&&(!m||e.alt>m.alt)?e:m,null);
  const rare=trip.items.reduce((m,e)=>(RORD[typeTier(e.ty)]??0)>(m?RORD[typeTier(m.ty)]??0:-1)?e:m,null);
  // prebiehať môže len najnovšia výprava
  const done=idx>0||Date.now()-trip.end>LOG_GAP,place=logKid()?"":trip.town;
  const day=logDayF.format(trip.start).replace(/^./,c=>c.toUpperCase());
  const time=logClockF.format(trip.start)+(trip.end-trip.start>60e3?"–"+logClockF.format(trip.end):"");
  const sum=[n+" "+pl(n,"stretnutie","stretnutia","stretnutí"),newT?newT+" "+pl(newT,"nový typ","nové typy","nových typov"):"",hi&&!logSimple()?"max "+logAlt(hi):""].filter(Boolean).join(" · ");
  const printed=LS.get("ctl_logPrinted",0),print=done&&idx===logState?.firstDone&&trip.end>printed&&!logFiltered();
  if(print)LS.set("ctl_logPrinted",trip.end);
  // lístok výpravy (vejár ciest, súhrn, zdieľanie) len pri poslednej skončenej výprave – staršie ostávajú stručné
  const ticket=done&&!logFiltered()&&idx===logState?.firstDone?`<div class="logTicket${print&&!RM()?" printing":""}">${logFanSVG(trip)}
      <dl class="logTicketGrid"><div><dt>Stretnutia</dt><dd class="mono">${n}</dd></div><div><dt>Nové typy</dt><dd class="mono">${newT}</dd></div>
      <div><dt>Najvzácnejšie</dt><dd>${rare&&rare.ty&&rare.ty!=="?"?`<span class="mono">${esc(rare.ty)}</span> ${logPips(typeTier(rare.ty))}`:"—"}</dd></div><div><dt>Najvyššie</dt><dd class="mono">${hi?esc(logAlt(hi)):"—"}</dd></div></dl>
      <button type="button" class="logShare" data-trip-share="${trip.start}">Zdieľať výpravu</button></div>`:"";
  return `<section class="logTrip${done?" done":""}" data-trip="${trip.start}" aria-label="${esc(day+(place?", "+place:""))}">
    <h2 class="logTripHead"><span>${esc(day)}${place?" · "+esc(place):""}${done?"":' <i class="logLive">práve prebieha</i>'}</span><span class="mono">${time}</span><small>${esc(sum)}</small></h2>
    ${ticket}${logRowsHTML(trip)}</section>`;
}

const LOG_FOLD=6;
function logRowsHTML(trip){
  const rows=trip.items.filter(logMatch),open=logFiltered()||rows.length<=LOG_FOLD+2;
  const shown=open?rows:rows.slice(0,LOG_FOLD),rest=rows.length-shown.length;
  return `<ol class="logRows">${shown.map(logRowHTML).join("")}</ol>${rest?`<button type="button" class="logUnfold" data-unfold="${trip.start}">Ukázať ďalších ${rest} ${pl(rest,"stretnutie","stretnutia","stretnutí")}</button>`:""}`;
}
/* ---------- vykreslenie ---------- */
function renderJournal(){
  renderRecentObservations();
  const all=logEntries(),list=all.filter(logMatch);
  $("logCount").textContent=all.length?(logFiltered()?list.length+" z "+all.length:all.length+" "+pl(all.length,"stretnutie","stretnutia","stretnutí")):"";
  $("logPass").innerHTML=logPassHTML(all);
  const fl=$("logFilters");fl.hidden=all.length<10&&!logFiltered();
  if(!fl.hidden)fl.innerHTML=logFiltersHTML(all,all.length);
  const feed=$("logFeed");
  if(logObserver){logObserver.disconnect();logObserver=null}
  if(!all.length){feed.innerHTML=logEmptyHTML();return}
  const trips=logTrips(list).filter(t=>t.items.some(logMatch)),now=Date.now();
  const recent=trips.filter(t=>now-t.end<LOG_RECENT),old=trips.filter(t=>now-t.end>=LOG_RECENT);
  const months=new Map();for(const t of old){const k=logMonthKey.format(t.start);if(!months.has(k))months.set(k,[]);months.get(k).push(t)}
  logState={recent,months,shown:0,firstDone:recent.findIndex((t,i)=>i>0||now-t.end>LOG_GAP)};
  feed.innerHTML=(trips.length?"":`<p class="journalEmpty">Tomuto filtru nezodpovedá žiadne stretnutie.</p>`)+
    `<div id="logRecent"></div><div id="logMore" class="logMore" aria-hidden="true"></div>`+
    [...months.entries()].map(([k,ts])=>{const n=ts.reduce((s,t)=>s+t.items.filter(logMatch).length,0);
      return `<details class="logMonth" data-month="${k}"><summary>${esc(logMonthF.format(ts[0].start).replace(/^./,c=>c.toUpperCase()))} <small>${ts.length} ${pl(ts.length,"výprava","výpravy","výprav")} · ${n} ${pl(n,"stretnutie","stretnutia","stretnutí")}</small></summary></details>`}).join("");
  logMoreRecent(3);
  if(logState.shown<recent.length&&"IntersectionObserver" in window){
    logObserver=new IntersectionObserver(es=>{if(es.some(x=>x.isIntersecting))logMoreRecent(LOG_BATCH)},{rootMargin:"600px"});
    logObserver.observe($("logMore"));
  }
}
function logMoreRecent(n){
  const st=logState;if(!st)return;
  const next=st.recent.slice(st.shown,st.shown+n);
  $("logRecent").insertAdjacentHTML("beforeend",next.map((t,i)=>logTripHTML(t,st.shown+i)).join(""));
  st.shown+=next.length;
  if(st.shown>=st.recent.length&&logObserver){logObserver.disconnect();logObserver=null}
}
function logOpenMonth(d){if(d.dataset.done)return;d.dataset.done="1";d.insertAdjacentHTML("beforeend",logState.months.get(d.dataset.month).map((t,i)=>logTripHTML(t,99+i)).join(""))}
// rekord → nájdi záznam (aj v ešte nevykreslenej výprave alebo zbalenom mesiaci) a krátko ho zvýrazni
function logReveal(key){
  const st=logState;if(!st)return;
  const q=()=>$("logFeed").querySelector(`[data-log="${CSS.escape(key)}"]`);
  let el=q();
  if(!el){const i=st.recent.findIndex(t=>t.items.some(e=>e.key===key));if(i>=0)logMoreRecent(i+1-st.shown);el=q()}
  if(!el){for(const d of $("logFeed").querySelectorAll(".logMonth")){if(logState.months.get(d.dataset.month).some(t=>t.items.some(e=>e.key===key))){d.open=true;logOpenMonth(d);break}}el=q()}
  if(!el)return;
  el.scrollIntoView({behavior:RM()?"auto":"smooth",block:"center"});
  el.classList.remove("flash");void el.offsetWidth;el.classList.add("flash");
  setTimeout(()=>el.focus({preventScroll:true}),RM()?0:400);
}
function journalShow(filter){
  logFilter={f:"all",town:"",form:"",al:"",hex:"",ty:"",...filter};
  S.scroll=S.scroll||{};S.scroll.journal=0;
  if(S.view==="journal")renderJournal();else setView("journal");
  scrollTo(0,0);
}

/* ---------- detail stretnutia (spodný panel) ---------- */
function openLogEntry(key,trigger){
  const e=logEntries().find(x=>x.key===key);if(!e)return;
  const simple=logSimple(),r=typeTier(e.ty),name=e.ty&&e.ty!=="?"?catGuess(e.ty).name:"Neznámy typ",form=e.fm?FORMS.find(q=>q[0]===e.fm):null;
  const c=COL.cx[e.hex],meets=[{t:c.t,town:c.town},...(c.re||[])];
  const post=(COL.posts||[]).filter(p=>p.hex===e.hex&&p.seen).pop();
  const al=e.al?journalBrandName(airlineBrand(e.al)):"";
  const cells=[["Výška",logAlt(e)||"—"],["Elevácia",e.el!=null?Math.round(e.el)+"°":"—"],["Rýchlosť",e.spd!=null?(simple||(typeof unitsAv==="function"&&!unitsAv())?nf(e.spd)+" km/h":Math.round(e.spd/1.852)+" kt"):"—"],
    ["Registrácia",e.reg||"—"],["Aerolinka",al||"—"],["Forma",form?form[1]+" "+form[2]:"—"]];
  const owned=!!COL.types[e.ty]?.n;
  $("logSheetBody").innerHTML=`<section class="bpass ${r}">
    <header class="bpBand"><span>STRETNUTIE · ${esc(logShortF.format(e.t))} · ${esc(logClockF.format(e.t))}</span>${logPips(r)}</header>
    <div class="bpMain"><div class="bpCode mono">${esc(e.ap?(e.oa||"···")+"→"+e.ap:e.ty||"?")}</div><div class="bpName" id="logSheetTitle">${esc(name)}<small>${esc([e.dest?"do "+e.dest:"",logKid()?"":e.town].filter(Boolean).join(" · "))}${e.call?" · "+esc(String(e.call).trim()):""}</small></div></div>
    <div class="bpPerf" aria-hidden="true"></div>
    <dl class="bpGrid logGrid3">${cells.map(([k,v])=>`<div><dt>${k}</dt><dd class="mono">${esc(v)}</dd></div>`).join("")}</dl>
  </section>
  ${meets.length>1?`<h3 class="logH3">🔁 ${meets.length} stretnutia s ${esc(logHexLabel(e.hex))}</h3><ol class="logRe">${meets.map((m,i)=>`<li${i===e.nth-1?' aria-current="true"':""}><span class="mono">${esc(logShortF.format(m.t))}</span>${m.town&&!logKid()?" · "+esc(m.town):""}</li>`).join("")}</ol>`:""}
  ${post?`<p class="logPost">📮 Pohľadnica z mesta <b>${esc(post.dest)}</b> · ${esc(logShortF.format(post.at))}</p>`:""}
  <div class="logSheetActs">
    ${owned?`<button type="button" class="btn sec" data-log-card="${esc(e.ty)}">Kartička v Hangári</button>`:""}
    ${e.reg||e.n>1?`<button type="button" class="btn sec" data-log-hex="${esc(e.hex)}">Všetky stretnutia s ${esc(logHexLabel(e.hex))}</button>`:""}
    <button type="button" class="btn pri" data-sheet-close>Zavrieť</button>
  </div>`;
  journalOpener=trigger instanceof HTMLElement?trigger:null;
  $("logSheet").showModal();
}

/* ---------- letecký pas (krajiny) v paneli a aerolinky v Hangári ---------- */
function renderPassSheet(focus){
  const host=$("journalAlbum"),stampsOpen=host.querySelector("[data-journal-stamps]")?.open,entries=journalEntries("ct");
  journalLoad("world");
  host.innerHTML=journalPassport(entries);
  if(stampsOpen&&host.querySelector("[data-journal-stamps]"))host.querySelector("[data-journal-stamps]").open=true;
  if(focus)host.querySelector(focus)?.focus({preventScroll:true});
  if(typeof postcardJournal==="function")postcardJournal();
  if(journalAssets.world.data&&entries.some(e=>e.fresh)){for(const v of Object.values(COL.albums.destinations))if(v?.fresh)delete v.fresh;LS.set("ctl_col",COL)}
}
function openPassSheet(trigger){journalOpener=trigger instanceof HTMLElement?trigger:null;renderPassSheet();$("passSheet").showModal()}
function renderAirlineAlbum(focus){
  const host=$("airlineAlbum");if(!host)return;
  const entries=journalEntries("al");
  journalLoad("brands");
  host.innerHTML=journalAirlines(entries);
  $("airlineN").textContent=entries.length?String(entries.length):"";
  if(focus)host.querySelector(focus)?.focus({preventScroll:true});
  if(journalAssets.brands.data&&entries.some(e=>e.fresh)){for(const v of Object.values(COL.albums.airlines))if(v?.fresh)delete v.fresh;LS.set("ctl_col",COL)}
}
HOOKS.view.push(v=>{if(v==="col")renderAirlineAlbum()});

function openJournalEntry(code,trigger,mode=journalMode){
  const isPassport=mode==="ct",entry=journalEntries(mode).find(e=>e.code===code);
  if(isPassport&&!entry)return;
  if(!isPassport&&!entry&&(!Object.hasOwn(AIRLINES,code)||NON_AIRLINE_CODES.has(code)))return;
  const name=isPassport?entry.name:journalBrandName(code,entry);
  const brand=isPassport?null:journalAssets.brands.data?.[code];
  const date=entry?.t?journalDate.format(entry.t):"";
  const flight=entry?.call||"";
  const destination=entry?.dest||entry?.ap||"";
  const first=[date&&["Dátum",date],flight&&["Let",flight],destination&&["Cieľ letu",destination]].filter(Boolean);
  const facts=brand?[brand.country&&["Krajina",journalCountry(brand.country)],brand.hubs?.length&&["Hlavné letiská",brand.hubs.join(" · ")],brand.founded&&["Vznik",brand.founded]].filter(Boolean):[];
  const dataRows=rows=>`<dl class="journalFacts">${rows.map(([label,value])=>`<div><dt>${label}</dt><dd>${esc(value)}</dd></div>`).join("")}</dl>`;
  const label=entry?(isPassport?"Pečiatka v pase":"V zbierke"):"Neulovená aerolinka";
  const count=entry?logEntries().filter(e=>isPassport?String(e.dc||"").toUpperCase()===code:e.al&&airlineBrand(e.al)===code).length:0;
  $("journalDetailBody").innerHTML=`<div class="journalDetailMark${isPassport?" passport":""}">
    ${isPassport?`<span aria-hidden="true">${journalFlag(code)}</span>`:journalLogo(code)}</div>
    <p class="journalDetailStatus">${label}</p><h2 id="journalDetailTitle">${esc(name)}</h2>
    ${brand?.fact?`<p class="journalFact">${esc(brand.fact)}</p>
      ${/^https:\/\//.test(brand.source||"")?`<a class="journalSource" href="${esc(brand.source)}" target="_blank" rel="noopener">Zdroj zaujímavosti</a>`:""}`:""}
    ${facts.length?dataRows(facts):""}
    ${entry?(first.length?`<h3>Prvé stretnutie</h3>${dataRows(first)}`:""):
      "<p>Kartičku získaš, keď zamávaš letu tejto aerolinky.</p>"}
    ${count&&!isPassport?`<button type="button" class="btn sec" data-journal-log="${esc(code)}" style="width:100%;margin-top:12px">V Denníku: ${count} ${pl(count,"stretnutie","stretnutia","stretnutí")} ›</button>`:""}`;
  journalOpener=trigger instanceof HTMLElement?trigger:null;
  $("journalDetail").showModal();
}

/* ---------- opätovné stretnutie ---------- */
function journalRemeet(a){
  const c=COL.cx?.[a.hex];if(!c)return false;
  const last=Math.max(c.t,...(c.re||[]).map(r=>r.t));
  if(SKD.format(new Date(last))===SKD.format(new Date()))return false;
  const town=S.pos&&typeof townOf==="function"?townOf(S.pos):"";
  c.re=[...(c.re||[]),{t:Date.now(),town,el:Math.round(a.el??0),alt:a.alt!=null?Math.round(a.alt):null}].slice(-20);
  LS.set("ctl_col",COL);
  const days=Math.max(1,Math.round((Date.now()-c.t)/864e5)),id=logHexLabel(a.hex);
  toast("🔁 Znova "+id,["prvýkrát "+logShortF.format(c.t),c.town&&!logKid()?c.town:"","pred "+days+" "+pl(days,"dňom","dňami","dňami")].filter(Boolean).join(" · "),"#6dffc7");
  if(typeof hapticP==="function"&&typeof HAPTIC!=="undefined")hapticP(HAPTIC.warm);
  if(typeof SFX!=="undefined")SFX.play("hello",a.hex);
  grantAch("oldFriend");
  if(c.re.length+1>=5)grantAch("loyalPlane");
  const ps=[c.town,...c.re.map(r=>r.town)].filter(Boolean).map(logTownXY);
  if(ps.some(p=>ps.some(q=>logKm(p,q)>=100)))grantAch("onTheRoad");
  return true;
}
ACH.push({id:"oldFriend",i:"🔁",n:"Starý známy",h:"Stretni ten istý stroj znova v iný deň",c:()=>false},
  {id:"loyalPlane",i:"💙",n:"Verný stroj",h:"Stretni ten istý stroj 5-krát",c:()=>false},
  {id:"onTheRoad",i:"🧭",n:"Na cestách",h:"Stretni ten istý stroj na dvoch miestach vzdialených aspoň 100 km",c:()=>false});

/* ---------- zdieľanie výpravy (1080 × 1920) ---------- */
async function logShareTrip(start){
  const trip=logState&&[...logState.recent,...[...logState.months.values()].flat()].find(t=>t.start===start);if(!trip)return;
  const W=1080,H=1920,cv=document.createElement("canvas");cv.width=W;cv.height=H;const g=cv.getContext("2d");
  g.fillStyle="#05070f";g.fillRect(0,0,W,H);
  g.fillStyle="#6dffc7";g.font="800 34px ui-monospace, Menlo, monospace";g.fillText("ČO TO LETÍ? · VÝPRAVA",80,140);
  g.fillStyle="#fff";g.font="900 84px Inter, sans-serif";g.fillText(logDayF.format(trip.start),80,250);
  g.font="700 46px Inter, sans-serif";g.fillStyle="rgba(235,240,255,.8)";
  g.fillText([logKid()?"":trip.town,logClockF.format(trip.start)+"–"+logClockF.format(trip.end)].filter(Boolean).join(" · "),80,320);
  const base=logLandPath(),pts=trip.items.filter(e=>e.dlat!=null);
  if(base&&pts.length){
    const o=logXY(...logTownXY(trip.town)),ds=pts.map(e=>logXY(e.dlat,e.dlon)),xs=[o[0],...ds.map(d=>d[0])],ys=[o[1],...ds.map(d=>d[1])];
    let x0=Math.min(...xs)-30,x1=Math.max(...xs)+30,y0=Math.min(...ys)-24,y1=Math.max(...ys)+24,w=Math.max(160,x1-x0),h=Math.max(w*.6,y1-y0);
    const cx=(x0+x1)/2,cy=(y0+y1)/2,sc=920/w;
    g.save();g.translate(80,380);g.beginPath();g.rect(0,0,920,h*sc);g.clip();g.scale(sc,sc);g.translate(-(cx-w/2),-(cy-h/2));
    g.fillStyle="#1b2440";g.fill(new Path2D(base));g.strokeStyle="#6dffc7";g.lineWidth=2.2/sc*1.6;
    for(const [x,y] of ds){g.beginPath();g.moveTo(o[0],o[1]);g.quadraticCurveTo((o[0]+x)/2,(o[1]+y)/2-Math.hypot(x-o[0],y-o[1])*.22,x,y);g.stroke();g.fillStyle="#6dffc7";g.beginPath();g.arc(x,y,5/sc,0,7);g.fill()}
    g.fillStyle="#fff";g.beginPath();g.arc(o[0],o[1],8/sc,0,7);g.fill();g.restore();
  }
  let y=1060;g.font="700 44px ui-monospace, Menlo, monospace";
  for(const e of trip.items.slice(0,10)){g.fillStyle="#6dffc7";g.fillText(logClockF.format(e.t),80,y);g.fillStyle="#fff";g.fillText((logSimple()?catGuess(e.ty||"?").name:logRoute(e)+"  "+(e.ty||"")).slice(0,30),260,y);y+=76}
  g.fillStyle="rgba(235,240,255,.7)";g.font="700 40px Inter, sans-serif";g.fillText(trip.items.length+" "+pl(trip.items.length,"stretnutie","stretnutia","stretnutí")+" · cotoleti",80,H-110);
  const blob=await new Promise(r=>cv.toBlob(r,"image/png"));
  if(blob&&typeof shareBlob==="function")shareBlob(blob,"vyprava.png","Moja spotterská výprava · Čo to letí?");
}

/* ---------- odmena po mávnutí ---------- */
function journalWaveReward(added,append=false){
  const pending=[...(append?waveJournalDiscoveries:[]),...(added||[])];
  waveJournalDiscoveries=pending.filter((entry,index)=>pending.findIndex(item=>item.which===entry.which&&item.code===entry.code)===index);
  const discoveries=waveJournalDiscoveries;
  const button=$("waveJournalResult");
  button.hidden=!discoveries?.length;
  if(!discoveries?.length)return;
  button.textContent=discoveries.length>1?"2 nové objavy v pase":
    discoveries[0].which==="ct"?"Nová pečiatka v pase":"Nová aerolinka v Hangári";
  button.onclick=()=>{
    button.hidden=true;
    waveJournalDiscoveries=[];
    if(discoveries.find(item=>item.which==="ct")){journalMap="world";setView("journal");openPassSheet()}
    else{journalFilter="mine";setView("col");$("airlineSection")?.scrollIntoView({block:"start"})}
  };
}

/* ---------- udalosti ---------- */
$("logPass").addEventListener("click",e=>{
  const rec=e.target.closest("[data-rec]"),pass=e.target.closest("[data-pass]");
  if(rec){const [k,key]=rec.dataset.rec.split(/:(.*)/);if(k==="ct")openPassSheet(rec);else if(key)logReveal(key);return}
  if(!pass)return;
  if(pass.dataset.pass==="ct")openPassSheet(pass);
  else if(pass.dataset.pass==="al"){setView("col");$("airlineSection")?.scrollIntoView({block:"start"})}
  else{const s=$("logFilters").querySelector('[data-lsel="town"]');if(s){s.focus();s.showPicker?.()}}
});
$("logFilters").addEventListener("click",e=>{
  const b=e.target.closest("[data-lf],[data-lclear]");if(!b)return;
  if(b.dataset.lf)logFilter={...logFilter,f:b.dataset.lf==="all"?"all":logFilter.f===b.dataset.lf?"all":b.dataset.lf,...(b.dataset.lf==="all"?{town:"",form:"",al:"",hex:"",ty:""}:{})};
  else logFilter[b.dataset.lclear]="";
  if(typeof haptic==="function")haptic(8);
  renderJournal();$("logFilters").querySelector(b.dataset.lf?`[data-lf="${b.dataset.lf}"]`:"[data-lf=all]")?.focus({preventScroll:true});
});
$("logFilters").addEventListener("change",e=>{const s=e.target.closest("[data-lsel]");if(!s)return;logFilter[s.dataset.lsel]=s.value;renderJournal();$("logFilters").querySelector(`[data-lsel="${s.dataset.lsel}"]`)?.focus({preventScroll:true})});
$("logFeed").addEventListener("click",e=>{
  const row=e.target.closest("[data-log]");if(row){openLogEntry(row.dataset.log,row);return}
  if(e.target.closest("[data-log-go]")){setView("now");return}
  const sh=e.target.closest("[data-trip-share]");if(sh){logShareTrip(+sh.dataset.tripShare);return}
  const uf=e.target.closest("[data-unfold]");if(uf){
    const trip=[...logState.recent,...[...logState.months.values()].flat()].find(t=>t.start===+uf.dataset.unfold);if(!trip)return;
    const ol=uf.previousElementSibling,rows=trip.items.filter(logMatch);
    ol.insertAdjacentHTML("beforeend",rows.slice(LOG_FOLD).map(logRowHTML).join(""));ol.children[LOG_FOLD]?.querySelector("button")?.focus({preventScroll:true});uf.remove()}
});
$("logFeed").addEventListener("toggle",e=>{const d=e.target;if(d.classList?.contains("logMonth")&&d.open)logOpenMonth(d)},true);
$("logSheet").addEventListener("click",e=>{
  const d=$("logSheet");
  if(e.target===d||e.target.closest("[data-sheet-close]")){d.close();return}
  const card=e.target.closest("[data-log-card]");if(card){d.close();openCard(card.dataset.logCard);return}
  const hx=e.target.closest("[data-log-hex]");if(hx){d.close();journalShow({hex:hx.dataset.logHex})}
});
$("passSheet").addEventListener("click",e=>{
  const d=$("passSheet");
  if(e.target===d||e.target.closest("[data-sheet-close]")){d.close();return}
  const selected=e.target.closest("[data-journal-entry],[data-journal-map],[data-journal-retry]");if(!selected)return;
  const {journalEntry,journalMap:map,journalRetry}=selected.dataset;
  if(journalEntry)openJournalEntry(journalEntry,selected,"ct");
  else if(map&&map!==journalMap){journalMap=map;renderPassSheet(`[data-journal-map="${map}"]`)}
  else if(journalRetry){journalAssets[journalRetry].error=false;renderPassSheet()}
});
$("airlineAlbum")?.addEventListener("click",e=>{
  const selected=e.target.closest("[data-journal-entry],[data-journal-filter],[data-journal-retry]");if(!selected)return;
  const {journalEntry,journalFilter:filter,journalRetry}=selected.dataset;
  if(journalEntry)openJournalEntry(journalEntry,selected,"al");
  else if(filter&&filter!==journalFilter){journalFilter=filter;renderAirlineAlbum(`[data-journal-filter="${filter}"]`)}
  else if(journalRetry){journalAssets[journalRetry].error=false;renderAirlineAlbum()}
});
for(const id of ["logSheet","passSheet"])$(id).addEventListener("close",()=>{journalOpener?.focus({preventScroll:true});journalOpener=null});
$("journalDetail").querySelector(".journalClose").onclick=()=>$("journalDetail").close();
$("journalDetail").addEventListener("click",e=>{
  if(e.target===$("journalDetail")){$("journalDetail").close();return}
  const lg=e.target.closest("[data-journal-log]");if(lg){$("journalDetail").close();journalShow({al:lg.dataset.journalLog})}
});
$("journalDetail").addEventListener("close",()=>{if($("journalDetail").open)return;journalOpener?.focus({preventScroll:true});journalOpener=null});
