"use strict";

const journalRegions=new Intl.DisplayNames(["sk"],{type:"region",fallback:"none"});
const journalDate=new Intl.DateTimeFormat("sk-SK",{year:"numeric",month:"long",day:"numeric",timeZone:"Europe/Bratislava"});
const journalPreferred=["RYR","WZZ","TVS","PGT","SXS","MSC","MNE","AXE","AUA","DLH","LOT","KLM","UAE","QTR","THY","EZY","CFG","SWR"];
const journalAssets={
  world:{path:"lib/journal-world.json",data:null,pending:null,error:false},
  brands:{path:"lib/journal-brands.json",data:null,pending:null,error:false}
};
let journalMode="ct",journalMap="world",journalFilter="mine",waveJournalDiscoveries=[];
const journalOpeners=new WeakMap();
let passportReturn=null;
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
    .then(data=>{if(!data||typeof data!=="object"||(key==="world"&&(!data.regions||typeof data.regions!=="object"||!Object.keys(data.regions).length)))throw Error("Neplatné údaje mapy");asset.data=data})
    .catch(()=>{asset.error=true;if(key==="world"&&($("passSheet").open||$("logTripSheet")?.open)&&typeof journalUseMapFailure==="function")journalUseMapFailure()})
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
  </section>`:`<p class="journalEmpty">Pečiatka označuje cieľovú krajinu letu, nie krajinu, ktorú si navštívil. Pribudne, keď zamávaš letu so známym cieľom.</p>`}`;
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
const logDefault=()=>({f:"all",town:"",form:"",al:"",hex:"",ty:"",q:""});
let logFilter=logDefault(),logFiltersOpen=false,logState=null,logResume=null;
const logUI=()=>({limit:6,months:new Set(),unfolded:new Map()});
let logPresentation=logUI(),logPriorFilter=null;
function logResetPresentation(){logPresentation=logUI();logResume=null;logPriorFilter=null}
function logVisualAnchor(){
  const edge=document.querySelector("nav").getBoundingClientRect().top;
  for(const row of $("logFeed").querySelectorAll("[data-log]")){
    const r=row.getBoundingClientRect();if(r.bottom>0&&r.top<edge)return {key:row.dataset.log,top:r.top};
  }
  return null;
}
function logRememberPosition(){
  if($("logSearch").value.trim()!==logFilter.q)logSearchApply();
  logResume={anchor:logVisualAnchor(),y:scrollY};
}
function logPlaceAnchor(anchor,y){
  const row=anchor&&$("logFeed").querySelector(`[data-log="${CSS.escape(anchor.key)}"]`);
  if(row)scrollTo(0,scrollY+row.getBoundingClientRect().top-anchor.top);
  else if(y!=null)scrollTo(0,y);
}
function logRestorePosition(){if(logResume)logPlaceAnchor(logResume.anchor,logResume.y)}
function logSemanticFocus(root,selector,previous){
  if(root.contains(document.activeElement)||!previous)return;
  const target=selector&&root.querySelector(selector);
  target?.focus({preventScroll:true});
}
const logSimple=()=>typeof dataSimple==="function"&&dataSimple();
const logKid=()=>typeof KID==="function"&&KID();
function logEntries(){return JournalModel.entries(COL.cx)}
function logIsNew(e){const v=COL.types[e.ty];return e.nth===1&&e.ty&&e.ty!=="?"&&!!v?.first&&Math.abs(v.first-e.t)<5000}
function logTrips(list){return JournalModel.groupTrips(list,LOG_GAP)}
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
  if(f.q&&!JournalModel.matchesSearch(f.q,[e.ty,e.ty&&catGuess(e.ty).name,e.dest,e.ap,e.oa,e.al,e.al&&journalBrandName(airlineBrand(e.al)),
    ...(!logKid()?[e.reg,e.call,e.town]:[])]))return false;
  return true;
}
const logTownXY=name=>JournalModel.townCoordinates(name,TOWNS);
const logKm=(a,b)=>JournalModel.distanceKm(a,b);
const logFar=e=>JournalModel.distanceToDestination(e,TOWNS);
function logAlt(e){
  if(e.alt==null)return "";
  return logSimple()||(typeof unitsAv==="function"&&!unitsAv())?(e.alt>=1000?nf(e.alt/1000,1)+" km":nf(e.alt)+" m"):flTxt(Math.max(0,Math.round(e.alt/0.3048/100)));
}
const logPips=r=>typeof rarityPips==="function"?rarityPips(r):"";
const logThumb=e=>typeof cardArtURL==="function"?cardArtURL(e.fm||"",catGuess(e.ty||"?").code,true):"";
/* ---------- pas so 4 rekordmi ---------- */
function logRecords(list){
  let far=null,hi=null,rare=null;
  for(const e of list){
    const km=logFar(e);if(km!=null&&(!far||km>far.km))far={e,km};
    if(e.alt!=null&&(!hi||e.alt>hi.e.alt))hi={e};
    const r=RORD[typeTier(e.ty)]??0;if(e.ty&&e.ty!=="?"&&(!rare||r>rare.r))rare={e,r};
  }
  return {far,hi,rare};
}
// pás Pasu nad zoznamom: krajiny a najďalší cieľ, ťuk otvorí Pas a objavy
function logPassStripRender(all){
  const b=$("logPassStrip");if(!b)return;
  const ct=all.length?journalEntries("ct").length:0,far=all.length?logRecords(all).far:null;
  const txt=ct||far?["🛂",ct?ct+" "+pl(ct,"krajina","krajiny","krajín"):"",far?"najďalej "+(far.e.dest||far.e.ap||"cieľ")+" · "+nf(far.km)+" km":""].filter(Boolean).join(" · ").replace("🛂 · ","🛂 "):"";
  b.hidden=!txt;if(txt&&b.dataset.t!==txt){b.dataset.t=txt;b.innerHTML=`<span>${esc(txt)}</span><span aria-hidden="true">›</span>`}
}
$("logPassStrip")&&($("logPassStrip").onclick=()=>$("logDiscover").click());
function logPassHTML(list){
  const simple=logSimple(),{far,hi,rare}=logRecords(list),ct=journalEntries("ct"),al=journalEntries("al");
  const towns=new Set(list.map(e=>e.town).filter(Boolean));
  const rec=(label,val,key,goal)=>`<div class="${val?"":"logGoal"}"><dt>${label}</dt><dd>${val?`<button type="button" data-rec="${esc(key)}">${val}</button>`:`<span>${goal}</span>`}</dd></div>`;
  const since=list.length?logShortF.format(list[0].t):"";
  const farV=far?(`<span>${esc(far.e.dest||far.e.ap||"Cieľ letu")} · asi ${nf(far.km)} km</span>`):"";
  const hiV=hi?(simple?esc(logAlt(hi.e)):`<span class="mono">${esc(logAlt(hi.e))} · ${esc(hi.e.ty||"")}</span>`):"";
  const rareV=rare?`${simple?esc(catGuess(rare.e.ty).name):`<span class="mono">${esc(rare.e.ty)}</span>`} ${logPips(typeTier(rare.e.ty))}`:"";
  const ctV=ct.length?`<span class="mono">${ct.length}</span> ${pl(ct.length,"krajina","krajiny","krajín")}`:"";
  return `<div class="bpBand"><span>PAS SPOTTERA${since?" · OD "+esc(since):""}</span></div>
    <dl class="logRecords">
      ${rec("Najvzdialenejší cieľ od miesta stretnutia",farV,"far:"+(far?.e.key||""),"Potrebuješ stretnutie so známym miestom a cieľom")}
      ${rec("Najvyššia výška letu",hiV,"hi:"+(hi?.e.key||""),"Zobrazí sa po zápise so známou výškou")}
      ${rec("Najvzácnejšie",rareV,"rare:"+(rare?.e.key||""),"Zobrazí sa po stretnutí so známym typom")}
      ${rec("Pečiatky",ctV,"ct","Pečiatka je krajina cieľa lietadla")}
    </dl>
    <p class="logRecordNote">Vzdialenosť je približná, od miesta stretnutia k cieľu. Nie je to dĺžka letu. Pečiatky označujú cieľové krajiny lietadiel, nie tvoje návštevy.</p>
    <div class="logPassRow">
      <button type="button" data-pass="al">Aerolinky <b class="mono">${al.length}</b></button>
      <button type="button" data-pass="town"${towns.size&&!logKid()?"":" disabled"}>Miesta <b class="mono">${logKid()?0:towns.size}</b></button>
    </div>`;
}

/* ---------- prázdny stav ---------- */
function logEmptyHTML(){
  return `<section class="logEmpty" aria-label="Prvé stretnutie">
    <h2>${$("journalRecent").childElementCount?"Ešte nemáš uložené stretnutie":"Tvoje prvé stretnutie je ešte pred tebou"}</h2>
    <p>Keď zamávaš lietadlu a hra uloží stretnutie, nájdeš tu jeho názov a čas.</p>
    <button type="button" class="btn pri logGo" data-log-go>Na oblohu</button>
    <div class="logSample"><span class="logSampleTag">Ukážka · nie je to tvoj zápis</span>
      <span class="logRow c"><span class="logThumb c"><img src="${esc(logThumb({ty:"A320"}))}" alt=""></span><span class="logMain"><b>Airbus A320 <em class="logNew">Nový typ</em></b><span>Ryanair → Londýn</span></span><span class="logSide"><span class="logTime mono">18:42</span></span></span></div>
  </section>`;
}

/* ---------- filtre ---------- */
function logFiltersHTML(list){
  const f=logFilter,chip=(k,l)=>`<button type="button" data-lf="${k}" aria-pressed="${k==="all"?!logFiltered():f.f===k}">${l}</button>`;
  const count=(key)=>{const m=new Map();for(const e of list){const v=key(e);if(v)m.set(v,(m.get(v)||0)+1)}return [...m.entries()].sort((a,b)=>b[1]-a[1])};
  const sel=(k,label,opts)=>opts.length?`<label class="logSel${f[k]?" on":""}"><span class="sr-only">${label}</span><select data-lsel="${k}"><option value="">${label} ▾</option>${opts.map(([v,n,t])=>`<option value="${esc(v)}"${f[k]===v?" selected":""}>${esc(t||v)} (${n})</option>`).join("")}</select></label>`:"";
  const towns=logKid()?[]:count(e=>e.town);
  const types=count(e=>e.ty&&e.ty!=="?"?e.ty:"").map(([v,n])=>[v,n,catGuess(v).name]);
  const forms=count(e=>e.fm).map(([v,n])=>{const x=FORMS.find(q=>q[0]===v);return [v,n,x?x[1]+" "+x[2]:v]});
  const als=count(e=>e.al?airlineBrand(e.al):"").map(([v,n])=>[v,n,journalBrandName(v)]);
  const temp=[f.hex&&!logKid()?`<button type="button" class="logTemp" data-lclear="hex">${esc(logHexLabel(f.hex))} ×</button>`:""].join("");
  return temp+chip("all","Všetko")+chip("rare","Vzácne")+chip("new","Nové typy")+chip("re","Stroje, ktoré sa vrátili")+sel("ty","Typ",types)+sel("town","Miesto",towns)+sel("form","Formy",forms)+sel("al","Aerolinka",als);
}
function logHexLabel(hex){const c=COL.cx?.[hex];return c?.reg||c?.call||hex.toUpperCase()}
const logFiltered=()=>logFilter.f!=="all"||logFilter.town||logFilter.form||logFilter.al||logFilter.hex||logFilter.ty||logFilter.q;
function logRenderActive(){
  const f=logFilter,root=$("logActive"),vals=[
    ["f",({rare:"Vzácne",new:"Nové typy",re:"Opakované stroje"})[f.f]],
    ["ty",f.ty&&"Typ: "+catGuess(f.ty).name],
    ["town",f.town&&!logKid()&&"Miesto: "+f.town],
    ["form",f.form&&"Forma: "+(FORMS.find(i=>i[0]===f.form)?.[2]||f.form)],
    ["al",f.al&&"Aerolinka: "+journalBrandName(f.al)],
    ["hex",f.hex&&"Stroj: "+(logKid()?catGuess(COL.cx?.[f.hex]?.ty||"?").name:logHexLabel(f.hex))]];
  const chips=vals.filter(([,v])=>v).map(([k,v])=>`<button type="button" class="logTool" data-active-clear="${k}" aria-label="Odstrániť filter: ${esc(v)}">${esc(v)} <span aria-hidden="true">×</span></button>`);
  root.hidden=!chips.length;
  const html=chips.join("");if(root.innerHTML!==html)root.innerHTML=html;
}

/* ---------- záznam a výprava ---------- */
function logRowHTML(e){
  const r=typeTier(e.ty),name=e.ty&&e.ty!=="?"?catGuess(e.ty).name:"Neznámy typ lietadla";
  const typeNew=logIsNew(e),reg=e.reg||"";
  // riadok rozpráva príbeh: aerolinka → cieľ; nový typ je štítok
  const brand=e.al?journalBrandName(e.al,e):"";
  const route=brand&&e.dest?brand+" → "+e.dest:e.dest?"Cieľ: "+e.dest:brand||(!logKid()&&e.town)||"";
  const context=e.nth>1?("Znova"+(reg?" "+reg:"")+" · "+e.nth+". stretnutie"):route;
  const label=[name,typeNew?"nový typ":"",logClockF.format(e.t),context].filter(Boolean).join(", ");
  return `<li><button type="button" class="logRow ${r}" data-log="${esc(e.key)}" aria-label="${esc(label)}">
    <span class="logThumb ${r}"><img src="${esc(logThumb(e))}" alt="" loading="lazy" decoding="async"></span>
    <span class="logMain"><b>${esc(name)}${typeNew&&e.nth<=1?` <em class="logNew">Nový typ</em>`:""}</b>${context?`<span>${esc(context)}</span>`:""}</span>
    <span class="logSide"><time class="logTime mono" datetime="${new Date(e.t).toISOString()}">${logClockF.format(e.t)}</time><span aria-hidden="true">›</span></span>
  </button></li>`;
}
// vejár ciest: z miesta, kde hráč stál, oblúky k cieľom letov (mapa journal-world.json, približná projekcia)
// pevnina = tvary všetkých krajín (base je len doplnok), spojené raz do jednej cesty
let logLand="";
function logLandPath(){const d=journalAssets.world.data;if(!d)return "";if(!logLand)logLand=(d.base||"")+Object.values(d.regions).map(r=>r[0]||"").join("");return logLand}
const logXY=(lat,lon)=>[500+2.4*lon,242-3.45*Math.max(-60,Math.min(75,lat))];
function logFanSVG(trip){
  const origin=logTownXY(trip.town),base=logLandPath();
  const pts=trip.items.filter(e=>e.town===trip.town&&logFar(e)!=null);
  if(!base||!pts.length||!origin)return "";
  const o=logXY(...origin),ds=pts.slice(0,30).map(e=>logXY(e.dlat,e.dlon)),xs=[o[0],...ds.map(d=>d[0])],ys=[o[1],...ds.map(d=>d[1])];
  const w=Math.max(100,Math.max(...xs)-Math.min(...xs)+50),h=Math.max(65,Math.max(...ys)-Math.min(...ys)+65);
  const x0=(Math.max(...xs)+Math.min(...xs)-w)/2,y0=(Math.max(...ys)+Math.min(...ys)-h)/2;
  const paths=ds.map(([x,y])=>`<path class="logArc" d="M${o[0]},${o[1]} Q${(o[0]+x)/2},${(o[1]+y)/2-Math.hypot(x-o[0],y-o[1])*.16} ${x},${y}"/><circle class="logDest" cx="${x}" cy="${y}" r="2"/>`).join("");
  return `<svg class="logFan" viewBox="${x0} ${y0} ${w} ${h}" aria-hidden="true" focusable="false"><path class="logBase" d="${base}"/>${paths}<circle class="logHome" cx="${o[0]}" cy="${o[1]}" r="3"/></svg>`;
}
// v244: výpravy toho istého dňa sú pod jedným nadpisom (prev = predošlá výprava v zozname)
function logTripHTML(trip,prev){
  const n=trip.total??trip.items.length,place=logKid()?"":trip.town;
  const twoDays=JournalModel.spansDays(trip.start,trip.end);
  const day=(twoDays?logShortF.format(trip.start)+" – "+logShortF.format(trip.end):logDayF.format(trip.start)).replace(/^./,c=>c.toUpperCase());
  const shown=trip.items.length,sameDay=!!prev&&!twoDays&&!JournalModel.spansDays(trip.end,prev.start);
  const range=logClockF.format(trip.start)+(twoDays||trip.end-trip.start>60e3?"–"+logClockF.format(trip.end):"");
  const sum=(shown!==n?shown+" z ":"")+n+" "+pl(n,"stretnutie","stretnutia","stretnutí");
  if(sameDay){
    const where=place&&place!==prev.town?place:"";
    return `<section class="logTrip same" data-trip="${esc(trip.id)}" aria-label="${esc(day+" "+range+(place?", "+place:""))}">
    ${n>1||where?`<div class="logTripHeadRow"><h3 class="logTripSub"><span class="mono">${range}</span>${where?" · "+esc(where):""}${n>1?" · "+esc(sum):""}</h3>${n>1?`<button type="button" class="logTripLink mini" data-open-trip="${esc(trip.id)}" aria-label="Detail výpravy">Výprava <span aria-hidden="true">›</span></button>`:""}</div>`:""}
    ${logRowsHTML(trip)}
  </section>`;
  }
  // výprava s jedným stretnutím: len deň a miesto, odkaz na výpravu v hlavičke (bez druhého času a „1 stretnutie“)
  if(n===1)return `<section class="logTrip one" data-trip="${esc(trip.id)}" aria-label="${esc(day+(place?", "+place:""))}">
    <div class="logTripHeadRow"><h2 class="logTripHead"><span>${esc(day)}${place?" · "+esc(place):""}</span></h2><button type="button" class="logTripLink mini" data-open-trip="${esc(trip.id)}" aria-label="Detail výpravy">Výprava <span aria-hidden="true">›</span></button></div>
    ${logRowsHTML(trip)}
  </section>`;
  return `<section class="logTrip" data-trip="${esc(trip.id)}" aria-label="${esc(day+(place?", "+place:""))}">
    <h2 class="logTripHead"><span>${esc(day)}${place?" · "+esc(place):""}</span><span class="mono">${range}</span><small>${esc(sum)}</small></h2>
    ${logRowsHTML(trip)}
    <button type="button" class="logTripLink" data-open-trip="${esc(trip.id)}">Detail výpravy <span aria-hidden="true">›</span></button>
  </section>`;
}
const LOG_FOLD=6;
function logRowsHTML(trip){
  const rows=trip.items,remembered=logPresentation.unfolded.get(trip.id);
  // A new oldest entry can change a trip ID. Reuse an expanded row as its anchor.
  const expanded=remembered||rows.some(e=>logPresentation.expandedKeys?.has(e.key));
  const shown=expanded?rows:rows.slice(0,LOG_FOLD),rest=rows.length-shown.length;
  return `<ol class="logRows">${shown.map(logRowHTML).join("")}</ol>${rest?`<button type="button" class="logUnfold" data-unfold="${esc(trip.id)}">Ďalšie stretnutia (${rest})</button>`:""}`;
}
function renderJournal({preserve=true}={}){
  const feed=$("logFeed"),focused=document.activeElement,inFeed=feed.contains(focused);
  const focusKey=inFeed&&(["log","openTrip","unfold"].map(k=>[k,focused.dataset[k]]).find(([,v])=>v));
  const monthKey=inFeed&&focused.closest("details.logMonth")?.dataset.month;
  const position=preserve&&S.view==="journal"?logVisualAnchor():null;
  renderRecentObservations();
  if(logKid()&&logFilter.town)logFilter.town="";
  const all=logEntries(),list=all.filter(logMatch),filtered=!!logFiltered();
  logPassStripRender(all);
  $("logSearchBar").hidden=!all.length;
  const input=$("logSearch");
  input.placeholder=logKid()?"Hľadať typ alebo cieľ":"Hľadať typ alebo let";
  if(document.activeElement!==input&&input.value!==logFilter.q)input.value=logFilter.q;
  logRenderActive();
  $("logCount").textContent=all.length?(filtered?list.length+" z "+all.length+" stretnutí":all.length+" "+pl(all.length,"stretnutie","stretnutia","stretnutí")):"";
  const fl=$("logFilters"),toggle=$("logFilterToggle");
  toggle.hidden=!all.length;toggle.setAttribute("aria-expanded",String(!!all.length&&logFiltersOpen));
  const countFilters=Object.entries(logFilter).filter(([k,v])=>k!=="q"&&v&&v!==logDefault()[k]).length;
  toggle.textContent=countFilters?"Filtre ("+countFilters+")":"Filtrovať";
  fl.hidden=!all.length||!logFiltersOpen;
  if(!fl.hidden){
    const html=logFiltersHTML(all);
    if(fl.dataset.markup!==html){fl.innerHTML=html;fl.dataset.markup=html}
  }
  const tools=toggle.parentElement;
  if(all.length){if(tools.nextElementSibling!==$("logSearchBar"))$("logSearchBar").before(tools)}
  else if(feed.nextElementSibling!==tools)feed.after(tools);
  if(S.view==="journal"&&typeof journalUseView==="function")journalUseView(all.length>0);
  if(!all.length){logState=null;feed.innerHTML=logEmptyHTML();logResetPresentation();return}
  const complete=logTrips(all),trips=JournalModel.filterTrips(complete,logMatch),now=Date.now();
  const recent=trips.filter(t=>now-t.end<LOG_RECENT),old=trips.filter(t=>now-t.end>=LOG_RECENT);
  const months=new Map();for(const t of old){const k=logMonthKey.format(t.start);if(!months.has(k))months.set(k,[]);months.get(k).push(t)}
  logState={all,complete,recent,months,shown:0};
  feed.innerHTML=(logPriorFilter?'<button type="button" class="logTool" data-restore-log>Vrátiť pôvodné filtre</button>':"")+(trips.length?"":`<div class="logNoMatches"><p>Tomuto filtru nezodpovedá žiadne stretnutie.</p><button class="logTool" type="button" data-reset-log>Vymazať filter</button></div>`)+
    (filtered&&trips.length&&countFilters?`<button class="logTool" type="button" data-reset-log>Vymazať filtre</button>`:"")+
    `<div id="logRecent"></div><button id="logMore" class="logUnfold" type="button" hidden>Ďalšie výpravy</button>`+
    [...months.entries()].map(([k,ts])=>{const n=ts.reduce((sum,t)=>sum+t.items.length,0);
      return `<details class="logMonth" data-month="${k}"><summary>${esc(logMonthF.format(ts[0].start).replace(/^./,c=>c.toUpperCase()))} <small>${ts.length} ${pl(ts.length,"výprava","výpravy","výprav")} · ${n} ${pl(n,"stretnutie","stretnutia","stretnutí")}</small></summary></details>`}).join("");
  let limit=logPresentation.limit;
  if(position){const i=recent.findIndex(t=>t.items.some(e=>e.key===position.key));limit=Math.max(limit,i+1)}
  logMoreRecent(limit,false);
  for(const d of feed.querySelectorAll("details.logMonth")){
    if(logPresentation.months.has(d.dataset.month)){d.open=true;logOpenMonth(d)}
  }
  if(position)logPlaceAnchor(position);
  if(inFeed&&preserve&&!document.querySelector("dialog[open]")){
    const attrs={log:"data-log",openTrip:"data-open-trip",unfold:"data-unfold"};
    const selector=focusKey?`[${attrs[focusKey[0]]}="${CSS.escape(focusKey[1])}"]`:
      monthKey?`[data-month="${CSS.escape(monthKey)}"] summary`:focused.id==="logMore"?"#logMore":null;
    const target=selector&&feed.querySelector(selector);
    if(target&&!target.hidden)target.focus({preventScroll:true});
    else if(!document.querySelector("dialog[open]"))(toggle.hidden?$("logDiscover"):toggle).focus({preventScroll:true});
  }
}
function logMoreRecent(n,remember=true){
  const st=logState;if(!st||n<=0)return;
  const next=st.recent.slice(st.shown,st.shown+n);
  $("logRecent").insertAdjacentHTML("beforeend",next.map((t,i)=>logTripHTML(t,st.recent[st.shown+i-1])).join(""));
  st.shown+=next.length;
  if(remember)logPresentation.limit=Math.max(logPresentation.limit,st.shown);
  $("logMore").hidden=st.shown>=st.recent.length;
  return next[0]?.id;
}
function logOpenMonth(d){
  if(d.dataset.done)return;
  d.dataset.done="1";d.insertAdjacentHTML("beforeend",(logState?.months.get(d.dataset.month)||[]).map((t,i,a)=>logTripHTML(t,a[i-1])).join(""));
}
function logVisibleTrip(id){
  return logState&&[...logState.recent,...[...logState.months.values()].flat()].find(t=>t.id===id);
}
function logUnfold(uf,focus=false){
  const trip=logVisibleTrip(uf.dataset.unfold);if(!trip)return;
  logPresentation.unfolded.set(trip.id,true);
  logPresentation.expandedKeys=logPresentation.expandedKeys||new Set();
  for(const row of trip.items.slice(0,6))logPresentation.expandedKeys.add(row.key);
  const ol=uf.previousElementSibling;
  ol.insertAdjacentHTML("beforeend",trip.items.slice(LOG_FOLD).map(logRowHTML).join(""));
  if(focus)ol.children[LOG_FOLD]?.querySelector("button")?.focus({preventScroll:true});
  uf.remove();
}
function logReveal(key){
  const entry=logEntries().find(e=>e.key===key);
  if(!entry)return null;
  if(!logMatch(entry)){
    const resume=logVisualAnchor(),y=scrollY,previous={...logFilter},presentation=logPresentation;
    logFilter=logDefault();logResetPresentation();logPriorFilter={previous,presentation,resume,y};
    renderJournal({preserve:false});
    $("logAnnouncement").textContent="Filter zrušený, aby sa zobrazilo stretnutie.";
  }
  const st=logState;if(!st)return null;
  const id=st.complete.find(t=>t.items.some(e=>e.key===key))?.id;
  if(id==null)return null;
  const recentIdx=st.recent.findIndex(t=>t.id===id);
  if(recentIdx>=st.shown)logMoreRecent(recentIdx+1-st.shown);
  if(recentIdx<0){
    for(const d of $("logFeed").querySelectorAll(".logMonth")){
      if(st.months.get(d.dataset.month)?.some(t=>t.id===id)){logPresentation.months.add(d.dataset.month);d.open=true;logOpenMonth(d);break}
    }
  }
  const trip=$("logFeed").querySelector(`[data-trip="${CSS.escape(id)}"]`);
  if(!trip)return null;
  const q=()=>trip.querySelector(`[data-log="${CSS.escape(key)}"]`);
  if(!q()){const more=trip.querySelector("[data-unfold]");if(more)logUnfold(more)}
  const el=q();
  if(el){el.scrollIntoView({behavior:RM()?"auto":"smooth",block:"center"});el.focus({preventScroll:true})}
  return el;
}
function journalShow(filter){
  logResetPresentation();
  logFilter={...logDefault(),...filter};
  logFiltersOpen=!!logFiltered();
  S.scroll=S.scroll||{};S.scroll.journal=0;
  if(S.view==="journal")renderJournal();else setView("journal");
  scrollTo(0,0);
}
function journalDialog(id,trigger,focus){
  const d=$(id);
  if(d.open)return false;
  journalOpeners.set(d,trigger instanceof HTMLElement?trigger:document.activeElement);
  d.showModal();if(focus)d.querySelector(focus)?.focus({preventScroll:true});
  return true;
}
function openLogEntry(key,trigger,fromList=false){
  const e=logState?.all?.find(x=>x.key===key)||logEntries().find(x=>x.key===key);
  if(!e)return false;
  const r=typeTier(e.ty),name=e.ty&&e.ty!=="?"?catGuess(e.ty).name:"Neznámy typ lietadla";
  const form=e.fm?FORMS.find(q=>q[0]===e.fm):null,c=COL.cx[e.hex],meets=JournalModel.entries({[e.hex]:c});
  const from=COL.cx?.[e.hex]?.oa===e.oa?COL.cx[e.hex].on||"":"",city=(n,c)=>n&&c?n+" ("+c+")":n||c;
  const route=e.oa&&(e.ap||e.dest)?city(e.on||from,e.oa)+" → "+city(e.dest,e.ap):e.dest||e.ap?"Cieľ: "+city(e.dest,e.ap):"Trasa nie je známa";
  const al=e.al?journalBrandName(airlineBrand(e.al)):"";
  const cells=[["Výška letu",logAlt(e)],["Uhol nad obzorom",e.el!=null?Math.round(e.el)+"°":""],["Rýchlosť",e.spd!=null?(logSimple()||(typeof unitsAv==="function"&&!unitsAv())?nf(e.spd)+" km/h":Math.round(e.spd/1.852)+" kt"):""],
    ["Registrácia",e.reg],["Aerolinka",al],["Forma",form?form[2]:""],["Označenie letu",e.call]].filter(([,v])=>v);
  const post=e.nth===1?(COL.posts||[]).filter(p=>p.hex===e.hex&&p.seen).pop():null;
  const owned=!!COL.types[e.ty]?.n;
  const days=Math.max(0,Math.round((e.t-(meets[0]?.t??e.t))/864e5));
  $("logSheetBody").innerHTML=`<section class="logDetailCard ${r}">
    <p class="logOverline">Stretnutie · ${esc(logShortF.format(e.t))} · ${esc(logClockF.format(e.t))}</p>
    <div class="logDialogHead"><h2 id="logSheetTitle" tabindex="-1">${esc(name)}</h2>
      <button type="button" class="logTool logTopClose" data-log-top-close aria-label="Zavrieť detail stretnutia">×</button></div>
    <p class="logDetailRoute">${esc(route)}</p>
    ${e.town&&!logKid()?`<p class="logPlaceNote">Miesto pozorovania: ${esc(e.town)}</p>`:""}
    ${e.nth>1?`<p class="logReturn">${e.nth}. stretnutie s týmto lietadlom${e.reg?" · "+esc(e.reg):""}${days?" · prvýkrát pred "+days+" "+pl(days,"dňom","dňami","dňami"):""}</p>`:""}
    ${cells.length?`<dl class="bpGrid logGrid3">${cells.map(([k,v])=>`<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>`:""}
  </section>
  ${meets.length>1?`<h3 class="logH3">História toho istého stroja</h3><ol class="logRe">${meets.map(m=>`<li${m.key===e.key?' aria-current="true"':""}><span>${esc(logShortF.format(m.t))}${m.town&&!logKid()?" · "+esc(m.town):""}</span></li>`).join("")}</ol>`:""}
  ${post?`<p class="logPost">Pohľadnica: <b>${esc(post.dest)}</b> · ${esc(logShortF.format(post.at))}</p>`:""}
  <div class="logSheetActs">
    ${owned?`<button type="button" class="btn pri" data-log-card="${esc(e.ty)}">Pozrieť kartičku</button>`:""}
    ${meets.length>1?`<button type="button" class="btn sec" data-log-hex="${esc(e.hex)}">Všetky stretnutia so strojom</button>`:""}
  </div>`;
  const opened=journalDialog("logSheet",trigger,"#logSheetTitle");
  if(opened&&fromList&&typeof journalUseEntryFromList==="function")journalUseEntryFromList();
  return opened;
}
function openLogTrip(id,trigger){
  const trip=logState?.complete.find(t=>t.id===id);
  if(!trip)return;
  const places=logKid()?"":trip.town,known=trip.items.filter(e=>e.town===trip.town&&logFar(e)!=null).length;
  const n=trip.items.length,newT=trip.items.filter(logIsNew).length;
  const visible=logVisibleTrip(id)?.items.length??n;
  const date=logShortF.format(trip.start)+(JournalModel.spansDays(trip.start,trip.end)?" – "+logShortF.format(trip.end):"");
  $("logTripSheetBody").innerHTML=`<div class="logDialogHead"><h2 id="logTripTitle" tabindex="-1">Detail výpravy</h2>
    <button type="button" class="logTool logTopClose" data-log-top-close aria-label="Zavrieť výpravu">×</button></div>
    <p>${esc(date)}${places?" · "+esc(places):""}</p>
    <p>${n} ${pl(n,"stretnutie","stretnutia","stretnutí")} · ${newT} ${pl(newT,"nový typ","nové typy","nových typov")}</p>
    ${visible!==n?`<p class="lookSub">Celá výprava: ${n} stretnutí. Filter zobrazuje ${visible} z ${n}.</p>`:""}
    <details class="journalFold" id="logTripMap"${known&&!logKid()?"":" hidden"}><summary>Približné smery k cieľom</summary><div id="logTripMapBody"></div></details>
    <div class="logSheetActs"><button class="btn sec" type="button" data-trip-share="${esc(trip.id)}">${visible===n?"Náhľad na zdieľanie":"Náhľad celej výpravy ("+n+")"}</button>
    ${visible!==n?`<button class="btn sec" type="button" data-trip-share="${esc(trip.id)}" data-trip-scope="filtered">Náhľad podľa filtra (${visible})</button>`:""}
    <button class="btn pri" type="button" data-sheet-close>Zavrieť</button></div>`;
  const d=$("logTripMap");
  if(!d.hidden)d.addEventListener("toggle",()=>{if(d.open)renderTripMap(trip)});
  journalDialog("logTripSheet",trigger,"#logTripTitle");
}
function renderTripMap(trip){
  const host=$("logTripMapBody");if(!host)return;
  journalLoad("world");
  const asset=journalAssets.world;
  const wasFocused=host.contains(document.activeElement);
  const svg=asset.data?logFanSVG(trip):"";
  const points=svg?trip.items.filter(e=>e.town===trip.town&&logFar(e)!=null):[];
  const ends=points.slice(0,30).map(e=>e.dest||e.ap||"Nepomenovaný cieľ");
  const mapCopy=ends.length?`<p class="lookSub" role="status">Orientačný smer od miesta stretnutia, nie skutočná trasa. ${points.length>30?"Mapa ukazuje prvých 30 cieľov.":""}</p>
    <p class="lookSub">Ciele na mape: ${[...new Set(ends)].map(esc).join(", ")}.</p>`:"";
  host.innerHTML=asset.data?(svg?svg+mapCopy:"<p>Pre túto výpravu nie sú známe polohy.</p>"):asset.error?
    '<button type="button" class="logTool" data-trip-retry>Načítať mapu znova</button>':'<p role="status">Načítavam mapu…</p>';
  if(wasFocused) (host.querySelector("[data-trip-retry]")||host.previousElementSibling)?.focus({preventScroll:true});
  if(asset.pending)asset.pending.then(()=>{if($("logTripMapBody")===host)renderTripMap(trip)});
  host.querySelector("[data-trip-retry]")?.addEventListener("click",()=>{asset.error=false;renderTripMap(trip)},{once:true});
}

/* ---------- letecký pas (krajiny) v paneli a aerolinky v Hangári ---------- */
function renderPassSheet(focus){
  const host=$("journalAlbum"),stampsOpen=host.querySelector("[data-journal-stamps]")?.open,entries=journalEntries("ct");
  const active=document.activeElement,wasInside=host.contains(active);
  const map=active?.dataset.journalMap,entry=active?.dataset.journalEntry;
  const desired=focus||(wasInside?(map?`[data-journal-map="${CSS.escape(map)}"]`:entry?`button[data-journal-entry="${CSS.escape(entry)}"]`:
    active.matches("summary")?"[data-journal-stamps] summary":`[data-journal-map="${journalMap}"]`):null);
  journalLoad("world");
  const next=journalPassport(entries);
  // The asynchronous map update replaces only the map stage; other controls keep their nodes/focus.
  if(host.querySelector(".journalMapStage")&&!focus){
    const draft=document.createElement("template");draft.innerHTML=next;
    const stage=host.querySelector(".journalMapStage"),fresh=draft.content.querySelector(".journalMapStage");
    if(stage.innerHTML!==fresh.innerHTML)stage.replaceChildren(...fresh.childNodes);
    logSemanticFocus(host,desired,wasInside);
  }else{
    host.innerHTML=next;
    if(stampsOpen&&host.querySelector("[data-journal-stamps]"))host.querySelector("[data-journal-stamps]").open=true;
    if(desired)host.querySelector(desired)?.focus({preventScroll:true});
  }
  if(journalAssets.world.data&&entries.some(e=>e.fresh)){for(const v of Object.values(COL.albums.destinations))if(v?.fresh)delete v.fresh;LS.set("ctl_col",COL)}
}
function openPassSheet(trigger){
  if($("passSheet").open)return false;
  $("logPass").innerHTML=logPassHTML(logEntries());
  $("journalAlbum").replaceChildren();
  renderPassSheet();
  return journalDialog("passSheet",trigger,"#passSheetTitle");
}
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
  // Detail krajiny nahrádza pas, namiesto druhého modálneho okna nad ním.
  const pass=$("passSheet"),detail=$("journalDetail");
  if(detail.open)return;
  passportReturn=null;
  if(isPassport&&pass.open){
    passportReturn={opener:journalOpeners.get(pass),code};
    journalOpeners.delete(pass);pass.close();
  }
  detail.querySelector(".journalClose").setAttribute("aria-label",passportReturn?"Späť do pasu":"Zavrieť");
  journalDialog("journalDetail",trigger,".journalClose");
}

/* ---------- opätovné stretnutie ---------- */
function journalRemeet(a,reaction){
  const c=COL.cx?.[a.hex];if(!c)return false;
  const last=Math.max(c.t,...(c.re||[]).map(r=>r.t));
  if(SKD.format(new Date(last))===SKD.format(new Date()))return false;
  const town=S.pos&&typeof townOf==="function"?townOf(S.pos):"";
  const at=Date.now(),rt=catchRoute(a);
  c.re=[...(c.re||[]),{t:at,town,el:Number.isFinite(a.el)?Math.round(a.el):null,alt:Number.isFinite(a.alt)?Math.round(a.alt):null,
    spd:Number.isFinite(a.spd)?Math.round(a.spd):null,call:a.priv?"":String(a.call||"").trim().slice(0,10),rx:reaction||"",
    ...journalRouteFields(rt),...catchAirline(a,rt)}].slice(-20);
  if(typeof WB!=="undefined"&&WB?.hex===a.hex)WB.logKey=a.hex+":r:"+at;
  LS.set("ctl_col",COL);
  const days=Math.max(1,Math.round((Date.now()-c.t)/864e5)),id=logHexLabel(a.hex);
  toast("🔁 Znova "+id,["prvýkrát "+logShortF.format(c.t),c.town&&!logKid()?c.town:"","pred "+days+" "+pl(days,"dňom","dňami","dňami")].filter(Boolean).join(" · "),"#6dffc7");
  if(typeof hapticP==="function"&&typeof HAPTIC!=="undefined")hapticP(HAPTIC.warm);
  if(typeof SFX!=="undefined")SFX.play("hello",a.hex);
  grantAch("oldFriend");
  if(c.re.length+1>=5)grantAch("loyalPlane");
  const ps=[c.town,...c.re.map(r=>r.town)].filter(Boolean).map(logTownXY).filter(Boolean);
  if(ps.some(p=>ps.some(q=>logKm(p,q)>=100)))grantAch("onTheRoad");
  return true;
}
ACH.push({id:"oldFriend",i:"🔁",n:"Starý známy",h:"Stretni ten istý stroj znova v iný deň",c:()=>false},
  {id:"loyalPlane",i:"💙",n:"Verný stroj",h:"Stretni ten istý stroj 5-krát",c:()=>false},
  {id:"onTheRoad",i:"🧭",n:"Na cestách",h:"Stretni ten istý stroj na dvoch miestach vzdialených aspoň 100 km",c:()=>false});

/* ---------- súkromný náhľad výpravy ---------- */
function logShareTrip(id,trigger){
  const trip=logState?.complete.find(t=>t.id===id);
  if(!trip)return;
  const scope=trigger.dataset.tripScope==="filtered";
  const items=scope?logVisibleTrip(id)?.items:trip.items;
  if(!items?.length)return;
  const start=scope?items.at(-1).t:trip.start,end=scope?items[0].t:trip.end;
  // Only the day(s) and count reach the drawing model; the visible scope is UI copy.
  journalSharePreview({start,end,items},trigger,scope?"Stretnutia podľa filtra":"Celá výprava");
}
function journalWaveLink(key){
  const b=$("waveOpenLog");
  b.hidden=!key;
  b.onclick=key?()=>{
    if(S.view!=="journal")setView("journal");
    const row=logReveal(key);
    if(row)openLogEntry(key,row);
  }:null;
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
    else{journalFilter="mine";setView("col");hangarTabSet("al");$("airlineSection")?.scrollIntoView({block:"start"})}
  };
}

/* ---------- udalosti ---------- */
function logAnnounce(){const label=$("logCount").textContent;$("logAnnouncement").textContent=label||"Žiadne záznamy";}
function logOpenFilters(move){
  logFiltersOpen=true;renderJournal();
  const q=move?$("logFilters").querySelector(`[data-lsel="${move}"]`):null;
  (q||$("logFilters").querySelector("button"))?.focus();
}
$("logFilterToggle").addEventListener("click",()=>{
  if(logFiltersOpen){logFiltersOpen=false;renderJournal();$("logFilterToggle").focus()}
  else logOpenFilters();
});
$("logDiscover").addEventListener("click",e=>{
  if(typeof journalUsePassSeen==="function"&&logVisibleShortcut())journalUsePassSeen();
  if(openPassSheet(e.currentTarget)&&typeof journalUsePassFromShortcut==="function")journalUsePassFromShortcut();
});
function logVisibleShortcut(){
  const r=$("logDiscover").getBoundingClientRect();
  return r.height>0&&Math.max(0,Math.min(innerHeight,r.bottom)-Math.max(0,r.top))>=r.height/2;
}
if("IntersectionObserver" in window){
  const seen=new IntersectionObserver(entries=>{
    if(S.view==="journal"&&!document.hidden&&entries.some(x=>x.isIntersecting&&x.intersectionRatio>=.5)&&typeof journalUsePassSeen==="function")journalUsePassSeen();
  },{threshold:.5});
  seen.observe($("logDiscover"));
}
document.addEventListener("visibilitychange",()=>{
  if(document.hidden||S.view!=="journal")return;
  if(typeof journalUseView==="function")journalUseView(logEntries().length>0);
  if(typeof journalUsePassSeen==="function"&&logVisibleShortcut())journalUsePassSeen();
});
$("b-wrapped-journal").addEventListener("click",()=>{
  const d=$("passSheet"),opener=journalOpeners.get(d);
  journalOpeners.delete(d);if(d.open)d.close();
  if(typeof openWrapped==="function"){openWrapped();$("wrap").returnFocus=opener||$("logDiscover")}
});
$("logPass").addEventListener("click",e=>{
  const rec=e.target.closest("[data-rec]"),pass=e.target.closest("[data-pass]");
  if(rec){
    const [k,key]=rec.dataset.rec.split(/:(.*)/);
    if(k==="ct"){$("journalAlbum").scrollIntoView({block:"start"});$("journalAlbum").querySelector("button")?.focus({preventScroll:true});return}
    if(key){journalOpeners.delete($("passSheet"));$("passSheet").close();logReveal(key)}
    return;
  }
  if(!pass)return;
  if(pass.dataset.pass==="al"){journalOpeners.delete($("passSheet"));$("passSheet").close();setView("col");hangarTabSet("al");$("airlineSection")?.scrollIntoView({block:"start"});$("airlineSection")?.querySelector("summary,button")?.focus({preventScroll:true})}
  else{journalOpeners.delete($("passSheet"));$("passSheet").close();logOpenFilters("town")}
});
let logSearchTimer;
function logSearchApply(){
  clearTimeout(logSearchTimer);
  const q=$("logSearch").value.trim();
  if(q===logFilter.q)return;
  logFilter.q=q;logResetPresentation();
  renderJournal({preserve:false});logAnnounce();
}
$("logSearch").addEventListener("input",e=>{
  clearTimeout(logSearchTimer);
  if(!e.isComposing)logSearchTimer=setTimeout(logSearchApply,150);
});
$("logSearch").addEventListener("compositionend",logSearchApply);
$("logSearchBar").addEventListener("submit",e=>{e.preventDefault();logSearchApply()});
$("logSearchClear").onclick=()=>{$("logSearch").value="";logSearchApply();$("logSearch").focus({preventScroll:true})};
$("logActive").addEventListener("click",e=>{
  const button=e.target.closest("[data-active-clear]");if(!button)return;
  const k=button.dataset.activeClear;
  logFilter[k]=logDefault()[k];logResetPresentation();renderJournal({preserve:false});logAnnounce();
  ($("logActive").querySelector("button")||$("logFilterToggle")).focus({preventScroll:true});
});
$("logFilters").addEventListener("click",e=>{
  const b=e.target.closest("[data-lf],[data-lclear]");if(!b)return;
  if(b.dataset.lf)logFilter=b.dataset.lf==="all"?logDefault():{...logFilter,f:logFilter.f===b.dataset.lf?"all":b.dataset.lf};
  else logFilter[b.dataset.lclear]="";
  logResetPresentation();renderJournal({preserve:false});logAnnounce();
  $("logFilters").querySelector(b.dataset.lf?`[data-lf="${b.dataset.lf}"]`:"[data-lf=all]")?.focus({preventScroll:true});
});
$("logFilters").addEventListener("change",e=>{const s=e.target.closest("[data-lsel]");if(!s)return;logFilter[s.dataset.lsel]=s.value;logResetPresentation();renderJournal({preserve:false});logAnnounce();$("logFilters").querySelector(`[data-lsel="${s.dataset.lsel}"]`)?.focus({preventScroll:true})});
$("logFeed").addEventListener("click",e=>{
  const row=e.target.closest("[data-log]");if(row){openLogEntry(row.dataset.log,row,true);return}
  if(e.target.closest("[data-log-go]")){setView("now");return}
  if(e.target.closest("[data-restore-log]")&&logPriorFilter){
    const {previous,presentation,resume,y}=logPriorFilter;logPriorFilter=null;logFilter=previous;logPresentation=presentation;
    renderJournal({preserve:false});logPlaceAnchor(resume,y);logAnnounce();$("logFilterToggle").focus({preventScroll:true});return;
  }
  if(e.target.closest("[data-reset-log]")){logFilter=logDefault();logResetPresentation();renderJournal({preserve:false});logAnnounce();$("logFilterToggle").focus();return}
  const tr=e.target.closest("[data-open-trip]");if(tr){openLogTrip(tr.dataset.openTrip,tr);return}
  if(e.target.closest("#logMore")){
    const id=logMoreRecent(LOG_BATCH);
    if(id!=null)$("logRecent").querySelector(`[data-trip="${CSS.escape(id)}"] button`)?.focus();
    return;
  }
  const uf=e.target.closest("[data-unfold]");if(uf)logUnfold(uf,true);
});
$("logFeed").addEventListener("toggle",e=>{
  const d=e.target;if(!d.isConnected||!d.classList?.contains("logMonth"))return;
  if(d.open){logPresentation.months.add(d.dataset.month);logOpenMonth(d)}
  else logPresentation.months.delete(d.dataset.month);
},true);
$("logSheet").addEventListener("click",e=>{
  const d=$("logSheet");
  if(e.target===d||e.target.closest("[data-sheet-close],[data-log-top-close]")){d.close();return}
  const card=e.target.closest("[data-log-card]");
  if(card){
    const type=card.dataset.logCard,opener=journalOpeners.get(d);
    if(!COL.types[type]?.n)return;
    const scroll=d.scrollTop;
    journalOpeners.delete(d);d.close();
    openCard(type,undefined,undefined,()=>{
      if(S.view!=="journal"||document.hidden||activeOverlay()||document.querySelector("dialog[open]"))return;
      journalDialog("logSheet",opener);
      d.scrollTop=scroll;
      if(card.isConnected)card.focus({preventScroll:true});
    });
    return;
  }
  const hx=e.target.closest("[data-log-hex]");if(hx){journalOpeners.delete(d);d.close();journalShow({hex:hx.dataset.logHex});$("logFilterToggle").focus({preventScroll:true})}
});
$("logTripSheet").addEventListener("click",e=>{
  const d=$("logTripSheet");
  if(e.target===d||e.target.closest("[data-sheet-close],[data-log-top-close]")){d.close();return}
  const share=e.target.closest("[data-trip-share]");if(share)logShareTrip(share.dataset.tripShare,share);
});

$("passSheet").addEventListener("click",e=>{
  const d=$("passSheet");
  if(e.target===d||e.target.closest("[data-sheet-close],[data-log-top-close]")){d.close();return}
  const selected=e.target.closest("[data-journal-entry],[data-journal-map],[data-journal-retry]");if(!selected)return;
  const {journalEntry,journalMap:map,journalRetry}=selected.dataset;
  if(journalEntry)openJournalEntry(journalEntry,selected,"ct");
  else if(map&&map!==journalMap){journalMap=map;renderPassSheet(`[data-journal-map="${map}"]`)}
  else if(journalRetry){journalAssets[journalRetry].error=false;renderPassSheet(`[data-journal-map="${journalMap}"]`)}
});
$("airlineAlbum")?.addEventListener("click",e=>{
  const selected=e.target.closest("[data-journal-entry],[data-journal-filter],[data-journal-retry]");if(!selected)return;
  const {journalEntry,journalFilter:filter,journalRetry}=selected.dataset;
  if(journalEntry)openJournalEntry(journalEntry,selected,"al");
  else if(filter&&filter!==journalFilter){journalFilter=filter;renderAirlineAlbum(`[data-journal-filter="${filter}"]`)}
  else if(journalRetry){journalAssets[journalRetry].error=false;renderAirlineAlbum()}
});
for(const id of ["logSheet","passSheet","logTripSheet","journalDetail"])$(id).addEventListener("close",e=>{
  const d=e.currentTarget;if(d.open||!journalOpeners.has(d))return;
  const opener=journalOpeners.get(d);journalOpeners.delete(d);
  if(d.id==="journalDetail"&&passportReturn){
    const back=passportReturn;passportReturn=null;
    if(S.view==="journal"&&!document.hidden&&!document.querySelector("dialog[open]")&&!activeOverlay()){
      // Existujúci obsah ostáva: mapa, priblíženie aj rozbalené pečiatky.
      journalDialog("passSheet",back.opener);
      const target=$("journalAlbum").querySelector('button[data-journal-entry="'+CSS.escape(back.code)+'"]');
      (target||$("passSheetTitle")).focus({preventScroll:true});
      return;
    }
  }
  if(opener?.isConnected)opener.focus({preventScroll:true});
  else if(S.view==="journal")($("logFilterToggle").hidden?$("logDiscover"):$("logFilterToggle")).focus({preventScroll:true});
});
$("journalDetail").querySelector(".journalClose").onclick=()=>$("journalDetail").close();
$("journalDetail").addEventListener("click",e=>{
  if(e.target===$("journalDetail")){$("journalDetail").close();return}
  const lg=e.target.closest("[data-journal-log]");if(lg){journalOpeners.delete($("journalDetail"));$("journalDetail").close();journalShow({al:lg.dataset.journalLog});$("logFilterToggle").focus({preventScroll:true})}
});
