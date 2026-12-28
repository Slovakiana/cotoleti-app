/* 🎯 Redizajn 2027 · Fáza 2: „moment“ na obrazovke Lov.
   Obloha je vždy v jednom zo štyroch stavov a appka ukáže len to, čo sa v ňom dá urobiť:
   ticho (nič neletí – odpočet), blizi (lietadlo je, ale ešte nízko – Nájdi), nad (dá sa mávať – Mávni), ulovene (zamávané).
   Núdzový návrat na starý vzhľad: adresa #ui1 (späť #ui2). Logika mávania, overovania a zbierania sa tu nemení. */
const UI2=(()=>{
  try{
    if(location.hash==="#ui1")LS.set("ctl_ui1",1);
    if(location.hash==="#ui2")LS.set("ctl_ui1",0);
    return !LS.get("ctl_ui1",0);
  }catch(e){return true}
})();
const MOMENT_WAVE_EL=10,MOMENT_SOON_S=300;
// čistá funkcia – testovaná v tests/moment.test.mjs
function momentState(a,o={}){
  if(o.waved)return "ulovene";
  if(!a)return o.soon!=null&&o.soon<=MOMENT_SOON_S?"blizi":"ticho";
  if(!o.stale&&!o.manual&&!a.emg&&(typeof waveEl==="function"?waveEl(a):(a.el??-1)>=MOMENT_WAVE_EL))return "nad";
  return "blizi";
}
// stupne nad obzorom → slová, ktorým rozumie aj dieťa
function elevWords(el){
  el=Math.max(0,+el||0);
  return el>=75?"priamo nad hlavou":el>=50?"vysoko nad hlavou":el>=30?"do polovice oblohy":el>=15?"nízko na oblohe":"tesne nad obzorom";
}
function momentSoon(){
  if(!S.pos||!S.list||!S.list.length||typeof approach!=="function"||radarViewState(null).feed!=="live")return null;
  let best=null;
  for(const a of S.list){const p=approach(a);if(p&&p.t>0&&p.t<1200&&p.el!=null&&p.el>MOMENT_WAVE_EL&&(best==null||p.t<best))best=p.t}
  return best;
}
function momentApply(){
  if(!UI2)return;
  const wave=$("b-wave");
  const st=momentState(S.top||null,{waved:!!wave&&wave.classList.contains("waved"),stale:typeof skyStale==="function"&&skyStale(),manual:!!S.manual,soon:S.top?null:momentSoon()});
  if(document.body.dataset.moment!==st)document.body.dataset.moment=st;
}
if(UI2){
  document.body.classList.add("ui2");
  // reakcie: malé tlačidlo vedľa Mávni (podržanie Mávni funguje ďalej, toto je cesta pre klávesnicu a čítačku)
  const r=$("b-reactions");if(r){r.textContent="Reakcie";r.setAttribute("aria-label","Vybrať reakciu")}
  for(const k of ["live","heroStatic","caught"])if(HOOKS[k])HOOKS[k].push(()=>momentApply());
  setInterval(()=>{if(!document.hidden)momentApply()},5000);
  momentApply();
}

/* Redizajn 2027 · Fáza 3: najviac jedno oznámenie naraz.
   Kým sa jedno ukazuje a ďalšie už čaká, nové bežné oznámenia sa neukladajú do radu, ale do „Noviniek“ (🔔 v hlavičke).
   Chyby, výpadky a účet (kritické) idú vždy do radu. Súhrn po mávnutí (WB) funguje ako doteraz. */
const NEWS=[];
const toastCritical=(a,col)=>/^(⚠|❌|📵|🔒|🚫|📬|🔁|Kód|Bez |Chyba|Nepodarilo|Aktualiz|Offline|Účet)/.test(String(a||""))||/chyb|nepodar|offline|zlyhal/i.test(String(a||""))||col==="#ff4f6d"||col==="var(--red)";
function newsRender(){
  const n=NEWS.length,label=n+" "+(n===1?"novinka":n<5?"novinky":"noviniek");
  for(const id of ["newsChip","skyNewsBtn"]){
    const chip=$(id);if(!chip)continue;
    chip.hidden=!n;chip.textContent=id==="newsChip"?"🔔 "+n:"Novinky · "+n;
    chip.setAttribute("aria-label",label);
  }
}
function newsOpen(event){
  const m=$("newsM");if(!m)return;
  $("newsList").innerHTML=NEWS.slice().reverse().map(([a,b])=>`<li><b>${esc(a)}</b>${b?`<small>${esc(b)}</small>`:""}</li>`).join("")||'<li class="lookSub">Žiadne novinky</li>';
  m.returnFocus=event?.currentTarget||document.activeElement;m.classList.add("on");$("newsClose").focus();
  NEWS.length=0;newsRender();
}
if(UI2&&typeof toast==="function"){
  const show=toast;
  toast=function(a,b,col){
    if(typeof WB!=="undefined"&&WB)return show(a,b,col);
    const busy=typeof tBusy!=="undefined"&&tBusy,queued=typeof TQ!=="undefined"?TQ.length:0;
    if(!busy||!queued||toastCritical(a,col))return show(a,b,col);
    if(!NEWS.some(n=>n[0]===a)){NEWS.push([a,b||""]);if(NEWS.length>30)NEWS.shift();newsRender()}
  };
  const chip=$("newsChip");if(chip)chip.onclick=newsOpen;
  const close=$("newsClose");if(close)close.onclick=()=>closeModal($("newsM"));
}

/* Redizajn 2027 · Fáza 4: čitateľnosť vonku a spätná väzba bez čísel */
function sunApply(){
  const on=!!LS.get("ctl_sun",false);
  document.body.classList.toggle("sun",on);
  const t=$("t-sun");if(t){t.classList.toggle("on",on);t.setAttribute("aria-checked",String(on))}
}
if($("t-sun"))$("t-sun").onclick=()=>{LS.set("ctl_sun",!LS.get("ctl_sun",false));sunApply();haptic(10)};
sunApply();
// teplo–zima: podľa kompasu povie slovami, či sa hráč otáča správne
function warmWord(diff){return diff<15?"🔥 Pálí – teraz pozri hore":diff<45?"Teplo – ešte kúsok":diff<100?"Vlažno – otoč sa viac":"Zima – otoč sa dozadu"}
let momentPrev="";
function momentFeedback(){
  if(!UI2)return;
  const st=document.body.dataset.moment||"",a=S.top,wave=$("b-wave");
  // nabíjanie tlačidla: ako sa lietadlo dvíha k 10°, plní sa
  if(wave)wave.style.setProperty("--charge",(st==="nad"?100:a?Math.max(0,Math.min(100,(a.el??0)/MOMENT_WAVE_EL*100)):0).toFixed(0)+"%");
  // vstup do zóny mávania: jedno zachvenie + pulz radaru
  if(st==="nad"&&momentPrev&&momentPrev!=="nad"){
    haptic([30,40,30]);
    const stage=$("stage");if(stage&&!RM()){stage.classList.remove("zonePulse");void stage.offsetWidth;stage.classList.add("zonePulse")}
  }
  momentPrev=st;

}
// ⏳ lietadlo nízko nad obzorom: povedz to ešte pred mávnutím (do zbierky a Atlasu sa ráta od 10°, blízko od 5°)
function lowHintText(a,soon){
  if(!a||a.el==null||(typeof waveEl==="function"?waveEl(a):a.el>=MOMENT_WAVE_EL)||a.el<0||a.emg||a.santa)return "";
  const deg=(Math.floor(a.el*10)/10).toFixed(1).replace(".",",");
  const wait=soon&&soon.t>20&&soon.t<1200&&soon.el!=null&&soon.el>=MOMENT_WAVE_EL?" Vystúpi asi o "+Math.max(1,Math.round(soon.t/60))+" min.":"";
  return "⏳ Ešte nízko ("+deg+"°). Do zbierky a Atlasu sa ráta od "+MOMENT_WAVE_EL+"°, blízke lietadlo do 10 km od 5°."+wait;
}
function lowHintRender(){
  const el=$("lowHint");if(!el)return;
  const a=S.top,view=radarViewState(a);
  const txt=!a||view.feed!=="live"||S.manual||!$("firstWaveHint").hidden?"":lowHintText(a,typeof approach==="function"&&S.pos?approach(a):null);
  if(el.textContent!==txt)el.textContent=txt;el.hidden=!txt;
}
for(const k of ["live","heroStatic"])if(HOOKS[k])HOOKS[k].push(()=>lowHintRender());
if(UI2)for(const k of ["live","heroStatic"])if(HOOKS[k])HOOKS[k].push(()=>momentFeedback());
// Plávajúce „Mávni“: keď je skutočné tlačidlo pod okrajom obrazovky (napr. pri hádanke „Kam letí?“),
// ukáže sa nad spodnou lištou. Radar ani rozloženie stránky sa nemenia.
(()=>{
  const w=$("b-wave");if(!w)return;
  const f=document.createElement("button");
  f.id="waveFloat";f.type="button";f.className="btn pri waveFloat";f.hidden=true;f.setAttribute("aria-hidden","true");f.tabIndex=-1;
  f.innerHTML='<span aria-hidden="true">👋</span> Mávni';
  document.body.appendChild(f);
  let q=0;
  const sync=()=>{q=0;
    const r=w.getBoundingClientRect(),nav=document.querySelector("nav"),edge=nav?nav.getBoundingClientRect().top:innerHeight;
    const on=r.height>0&&r.top+r.height*.6>edge&&!w.disabled&&!w.hidden&&$("v-now").classList.contains("on");
    if(f.hidden===on)f.hidden=!on;
    document.body.classList.toggle("waveFloatOn",on); // text pod tlačidlom sa stlmí, aby sa neprekrývali
    // v235: plávajúce tlačidlo vyzerá rovnako ako skutočné (po mávnutí sivé „✓ Zamávané“)
    const done=w.classList.contains("waved"),lbl=($("waveLbl")||w).textContent.trim()||"👋 Mávni";
    f.classList.toggle("waved",done);
    // v244: po mávnutí tlačidlo v druhom riadku povie, čo pribudlo (riadok v karte je vtedy pod ním)
    const g=done&&typeof GOAL!=="undefined"&&GOAL.gain&&S.top&&S.top.hex===GOAL.gain.hex?GOAL.gain.parts.slice(0,2).join(" · "):"",sig=lbl+"|"+g;
    if(f.dataset.sig!==sig){f.dataset.sig=sig;f.textContent=lbl;if(g){const s=document.createElement("small");s.textContent=g;f.append(s)}}};
  f.sync=()=>later();
  const later=()=>{if(!q)q=requestAnimationFrame(sync)};
  addEventListener("scroll",later,{passive:true});addEventListener("resize",later);
  if(window.ResizeObserver)new ResizeObserver(later).observe(document.body);
  new MutationObserver(later).observe(w,{attributes:true,attributeFilter:["disabled","hidden","class"],childList:true,subtree:true,characterData:true});
  document.querySelectorAll("nav button").forEach(b=>b.addEventListener("click",()=>setTimeout(later,50)));
  f.onclick=()=>{w.click()};
})();

/* 🪟 Okno do neba: celá obrazovka len pre oblohu nad hráčom (tablet na stole, mobil na nabíjačke).
   Veľký nápis, kam letí lietadlo nad tebou, vlastný pokojný radar, zvonček pri lietadle v dosahu a obrazovka nezhasne.
   Nič nové neukladá na server, len nastavenie zvončeka v zariadení (ctl_swSnd). */
const SWIN={pairT:0,timer:0,seen:new Set(),ready:new Set(),first:true,t0:0,last:""};
function skyWinName(a){
  if(!a)return {title:"",dest:"",al:""};
  const rt=!a.priv&&typeof routeOf==="function"?routeOf(a):null,d=rt&&rt.destination;
  const dest=d&&!(typeof destSecret==="function"&&destSecret(a))?citySk(d.municipality||d.name)||d.iata_code||"":"";
  const al=a.priv?"":airlineOf(a)||"";
  const title=al&&dest?al+" → "+dest:dest?"Smer "+dest:al||skyWinType(a);
  return {title,dest,al};
}
// 📺 prepojenie s mobilom: tablet pozná kartičky hlavného zariadenia (len na čítanie)
function pairInfo(){const v=LS.get("ctl_pairView",null);return v&&Array.isArray(v.types)?v:null}
function skyWinHas(a){const v=pairInfo();return v?v.types.includes(a.type):!!(COL.types[a.type]&&COL.types[a.type].n)}
function skyWinType(a){
  const v=pairInfo();if(!v||!a||a.santa||!a.type)return radarFlightName(a);
  if(skyWinHas(a))return typeName(a,S.meta.get(a.hex))||radarFlightName(a);
  return FAM_HERO[catGuess(a.type).fam]||"Neznáme lietadlo";
}
function skyWinUp(){return (S.list||[]).filter(a=>(a.el??-1)>0&&!(a.fade<1))}
function skyWinFocus(up){
  const ok=up.filter(a=>firstWaveEligible(a)&&!a.emg);
  const pool=ok.length?ok:up;
  return pool.slice().sort((x,y)=>(y.el||0)-(x.el||0))[0]||null;
}
function skyWinNext(focus){
  const out=[];
  for(const a of S.list||[]){
    if(focus&&a.hex===focus.hex||a.fade<1)continue;
    const p=typeof approach==="function"?approach(a):null;
    if(p&&p.t>20&&p.t<1800&&p.el!=null&&p.el>=8)out.push({a,t:p.t,el:p.el});
    else if((a.el??-1)>=5)out.push({a,t:0,el:a.el});
  }
  return out.sort((x,y)=>x.t-y.t||y.el-x.el).slice(0,3);
}
// nové lietadlo = typ poznáme a v zbierke (alebo v zbierke prepojeného mobilu) ešte nie je
function skyWinNew(a){return !!(a&&a.type&&a.type!=="?"&&!a.santa&&!skyWinHas(a))}
function skyWinTile(v,l){return '<div class="swFact"><b>'+esc(v)+'</b><small>'+esc(l)+'</small></div>'}
// v216: smer slovami („na juhozápade“, „z východu“), tajný typ, trasa s vlajkami, aerolínia, obrázok a zaujímavosť
const SW_LOC=["na severe","na severovýchode","na východe","na juhovýchode","na juhu","na juhozápade","na západe","na severozápade"];
const SW_FROM=["zo severu","zo severovýchodu","z východu","z juhovýchodu","z juhu","z juhozápadu","zo západu","zo severozápadu"];
const swDir=(arr,b)=>arr[Math.round(((b%360)+360)%360/45)%8];
function skyWinSecret(a){
  if(!a||!a.type||a.santa)return false;
  const v=pairInfo();return v?!v.types.includes(a.type):(typeof typeSecret==="function"&&typeSecret(a));
}
function swHour(){return +new Intl.DateTimeFormat("en-GB",{timeZone:"Europe/Bratislava",hour:"2-digit",hourCycle:"h23"}).format(new Date())}
// zvuky: vypnuté, „len cez deň“ (8–20) alebo zapnuté; v noci (22–6) je okno vždy ticho
function skySndOn(){
  const v=LS.get("ctl_swSnd",true);if(v===false)return false;
  const h=swHour();if(h>=22||h<6)return false;
  return !(v==="day"&&(h<8||h>=20));
}
function swPlace(x){
  if(!x)return "";
  const cc=String(x.country_iso_name||"").toUpperCase(),city=citySk(x.municipality||x.name)||x.iata_code||"";
  return ((/^[A-Z]{2}$/.test(cc)&&typeof flagOf==="function"?flagOf(cc)+" ":"")+city).trim();
}
function skyWinRoute(a){
  const rt=!a.priv&&typeof routeOf==="function"?routeOf(a):null;if(!rt)return "";
  const o=rt.origin,d=rt.destination,sec=typeof destSecret==="function"&&destSecret(a);
  const from=swPlace(o),to=sec?"❓ cieľ prezradí mávnutie":swPlace(d);
  if(!from&&!to)return "";
  let eta="";
  const dla=d&&Number(d.latitude),dlo=d&&Number(d.longitude);
  if(!sec&&Number.isFinite(dla)&&Number.isFinite(dlo)&&Number.isFinite(a.lat)&&(a.spd||0)>250&&typeof distBear==="function"){
    const km=distBear(a.lat,a.lon,dla,dlo).d/1000;
    if(km>40){const min=Math.round(km/(a.spd*.92)*60+12),h=Math.floor(min/60),m=min%60;eta=" · pristane asi o "+(h?h+" h "+(m?m+" min":""):m+" min").trim()}
  }
  return (from?from+" → ":"→ ")+(to||"?")+eta;
}
function skyWinArt(a){
  if(!a||!a.type||a.type==="?"||typeof cardArtURL!=="function"||typeof catGuess!=="function")return "";
  try{const code=catGuess(a.type,a).code||a.type;if(!(typeof CAT!=="undefined"&&CAT[code])&&!(typeof cardIllustration==="function"&&cardIllustration(code,"",false)))return "";return cardArtURL("",code,false,false)}catch(e){return ""}
}
// 💡 zaujímavosti: o type (lib/plane-facts.json), o skupine lietadiel, keď je typ ešte tajný, a živé čísla z letu
const SWF={d:null,busy:false};
function swFactsLoad(){if(SWF.d||SWF.busy)return;SWF.busy=true;fetch(typeof I18N!=="undefined"&&I18N.lang==="cs"?"lib/plane-facts.cs.json":"lib/plane-facts.json").then(r=>r.ok?r.json():null).then(d=>{SWF.d=d}).catch(()=>{}).finally(()=>{SWF.busy=false})}
function swLiveFacts(a,secret){
  const out=[],alt=a.alt||0,spd=a.spd||0;
  if(spd>150){
    out.push("Takou rýchlosťou ("+nf(spd)+" km/h) by z Bratislavy do Košíc doletelo za "+Math.max(1,Math.round(313/spd*60))+" minút.");
    const ms=spd/3.6,f=ms/105;out.push("Každú sekundu preletí asi "+nf(Math.round(ms/10)*10)+" m, to je "+(f>=1.5?nf(f,1)+" futbalového ihriska":"jedno futbalové ihrisko")+".");
    if(spd>=260)out.push("Letí asi "+Math.round(spd/130)+"× rýchlejšie ako auto na diaľnici.");
  }
  if(alt>3000){
    const km=alt/1000,T=km<=11?15-6.5*km:-56.5;
    out.push("Vonku pri lietadle je asi "+(T<0?"−"+Math.round(-T):Math.round(T))+" °C, v kabíne príjemných 22 °C.");
    out.push("Letí asi "+Math.max(2,Math.round(alt/2655))+"× vyššie, ako je Gerlachovský štít.");
    const r=alt<=11e3?Math.pow(1-2.25577e-5*alt,5.25588):.2234*Math.exp(-(alt-11e3)/6341.6);
    out.push("Vzduch je tam asi "+nf(1/r,1)+"× redší ako pri zemi, preto je kabína pod tlakom.");
    out.push("Piloti odtiaľ dovidia asi "+nf(Math.round(3.57*Math.sqrt(alt)/10)*10)+" km ďaleko.");
  }
  const seats=!secret&&a.type&&typeof catGuess==="function"?catGuess(a.type,a)?.seats:0;
  if(seats>=60)out.push("Odvezie až "+nf(seats)+" ľudí, to je ako "+Math.max(2,Math.round(seats/50))+" plných autobusov.");
  return out;
}
// trasa: celá dĺžka cesty, koľko ešte zostáva a kedy asi pristane (cieľ len keď nie je tajný)
function swRouteFacts(a){
  const rt=!a.priv&&typeof routeOf==="function"?routeOf(a):null;if(!rt||typeof distBear!=="function")return [];
  const o=rt.origin,d=rt.destination,sec=typeof destSecret==="function"&&destSecret(a),out=[];
  const ll=x=>x&&Number.isFinite(Number(x.latitude))&&Number.isFinite(Number(x.longitude))?[Number(x.latitude),Number(x.longitude)]:null;
  const from=o&&(citySk(o.municipality||o.name)||o.iata_code),to=d&&(citySk(d.municipality||d.name)||d.iata_code),po=ll(o),pd=ll(d);
  if(!sec&&po&&pd&&from&&to){const km=distBear(po[0],po[1],pd[0],pd[1]).d/1000;if(km>80)out.push("Celá cesta z mesta "+from+" do mesta "+to+" meria asi "+nf(Math.round(km/10)*10)+" km.")}
  if(!sec&&pd&&to&&Number.isFinite(a.lat)&&(a.spd||0)>250){
    const km=distBear(a.lat,a.lon,pd[0],pd[1]).d/1000;
    if(km>60){const t=new Date(Date.now()+(km/(a.spd*.92)*60+12)*60e3),hm=new Intl.DateTimeFormat("sk-SK",{timeZone:"Europe/Bratislava",hour:"2-digit",minute:"2-digit"}).format(t);
      out.push("Do cieľa ("+to+") mu zostáva asi "+nf(Math.round(km/10)*10)+" km, pristáť by malo okolo "+hm+".")}
  }
  if(sec&&from)out.push("Letí z mesta "+from+". Kam, to prezradí až mávnutie.");
  return out;
}
// aerolínia podľa volacieho znaku (hodí sa aj vtedy, keď typ ešte nesmieš poznať)
function swAirlineFacts(a){if(a.priv)return [];const d=SWF.d||{};return ((d.al||{})[String(a.call||"").slice(0,3).toUpperCase()]||[]).slice()}
// 📍 miesto pod lietadlom: hrad, priehrada, štít… (len v 3D detaile, keď je lietadlo do 7 km od miesta)
function swPlaceFact(a){
  const P=(SWF.d||{}).places;if(!P||!a||!S.pos)return null;const cp=SKYV.planes.get(a.hex);if(!cp)return null;
  const [lo,la]=skyLL(cp.x,cp.y);let best=null,bd=7;
  for(const q of P){const dk=Math.hypot((q[1]-la)*111.3,(q[2]-lo)*111.3*Math.cos(la*SKY_R));if(dk<bd){bd=dk;best=q}}
  return best?{k:best[0],t:"Práve letí nad miestom "+best[0]+". "+best[3]}:null;
}
// hádanka: otázka, odpoveď sa ukáže o 5 s (na tablete sa nič neťuká)
function swQuiz(a,secret){
  const q=[],seats=!secret&&a.type&&typeof catGuess==="function"?catGuess(a.type,a)?.seats:0;
  if(seats>=20)q.push({q:"Koľko cestujúcich sa zmestí do tohto lietadla?",a:"Až "+nf(seats)+"."});
  if((a.alt||0)>2000)q.push({q:"Ako vysoko letí? Tipni si v kilometroch.",a:nf(a.alt/1000,1)+" km nad morom."});
  if((a.spd||0)>250)q.push({q:"Ako rýchlo letí? Tipni si.",a:nf(a.spd)+" km/h."});
  return q;
}
function swFactsFor(a,secret){
  if(!a||a.santa)return [];
  const d=SWF.d||{},ty=[];
  if(a.type&&!secret){for(const f of (d.types||{})[a.type]||[])ty.push(f);const c=typeof CAT!=="undefined"&&CAT[a.type];if(c&&c.fact&&!ty.includes(c.fact))ty.push(c.fact)}
  if(!ty.length&&a.type&&typeof catGuess==="function"){const fam=catGuess(a.type,a).fam;for(const f of (d.fam||{})[fam]||[])ty.push(f)}
  // poradie: o lietadle, živé číslo, o aerolínii, trasa; občas hádanka
  const st=[...ty.map(t=>({t,s:1})),...swAirlineFacts(a).map(t=>({t,s:1}))],live=[...swRouteFacts(a),...swLiveFacts(a,secret)].map(t=>({t})),qz=swQuiz(a,secret);
  const mix=[];for(let i=0;i<Math.max(st.length,live.length);i++){if(st[i])mix.push(st[i]);if(live[i])mix.push(live[i]);if(i%3===2&&qz.length)mix.push(qz.shift())}
  return mix.concat(qz);
}
// pamäť ukázaných zaujímavostí v tomto zariadení (aby sa neopakovali), najviac 500
function swSeen(){if(!SWF.seen){const v=LS.get("ctl_swFactSeen",[]);SWF.seen=new Set(Array.isArray(v)?v:[])}return SWF.seen}
function swSeenKey(t){let h=0;for(let i=0;i<t.length;i++)h=(h*31+t.charCodeAt(i))|0;return (h>>>0).toString(36)}
function swSeenAdd(t){const S2=swSeen(),k=swSeenKey(t);if(S2.has(k))return;S2.add(k);const arr=[...S2].slice(-500);SWF.seen=new Set(arr);LS.set("ctl_swFactSeen",arr)}
function swFactNow(a,secret,close){
  const now=Date.now(),F=SWIN.fc||(SWIN.fc={hex:"",t:0,cur:null,used:new Set(),place:""});
  if(F.hex!==a.hex){F.hex=a.hex;F.t=0;F.cur=null;F.used=new Set();F.place=""}
  const pf=close?swPlaceFact(a):null;
  if(pf&&pf.k!==F.place){F.place=pf.k;F.cur={t:pf.t,pl:1};F.t=now}
  const dur=F.cur&&F.cur.q?14000:F.cur&&F.cur.pl?12000:9000;
  if(!F.cur||now-F.t>dur){
    const fl=swFactsFor(a,secret);if(!fl.length)return null;
    const key=it=>it.q||it.t,seen=swSeen();
    const pick=fl.find(it=>!F.used.has(key(it))&&!(it.s&&seen.has(swSeenKey(it.t))))||fl.find(it=>!F.used.has(key(it)))||(F.used.clear(),fl[0]);
    F.used.add(key(pick));if(pick.s)swSeenAdd(pick.t);F.cur=pick;F.t=now;
  }
  const c=F.cur;if(!c.q)return {txt:c.t,head:c.pl?"📍 Práve pod lietadlom":"💡 Vedel si?"};
  return now-F.t<5000?{txt:c.q+" Tipni si…",head:"❓ Hádanka",q:1}:{txt:c.q+" "+c.a,head:"❓ Hádanka",q:1};
}
// krátka menovka na oblohe: „Wizz · Londýn“
function skyWinShort(a){
  const al=a.priv?"":(airlineOf(a)||"").split(/\s+/)[0],rt=!a.priv&&typeof routeOf==="function"?routeOf(a):null,d=rt&&rt.destination;
  const dest=d&&!(typeof destSecret==="function"&&destSecret(a))?citySk(d.municipality||d.name)||d.iata_code||"":"";
  return [al,dest].filter(Boolean).join(" · ");
}
// 📅 dnešná obloha v tomto zariadení: koľko lietadiel preletelo, najvzácnejšie a najvyššie (nič sa neposiela na server)
function swDayLog(up){
  const d=dayKey();let L=SWIN.day;
  if(!L||L.d!==d){L=LS.get("ctl_swDay",null);if(!L||L.d!==d)L={d,h:[],best:null,hi:null}}
  const set=new Set(L.h);let ch=false;
  for(const a of up){
    if(!set.has(a.hex)&&set.size<1500){set.add(a.hex);ch=true}
    const ro=a.type?RORD[typeTier(a.type)]||0:-1;
    if(ro>=1&&(!L.best||ro>L.best.r)){L.best={r:ro,t:a.type,n:skyWinSecret(a)?(FAM_HERO[catGuess(a.type).fam]||"Vzácne lietadlo"):typeName(a,S.meta.get(a.hex))};ch=true}
    if(a.alt>0&&(!L.hi||a.alt>L.hi.alt+50)){L.hi={alt:Math.round(a.alt),n:skyWinName(a).title};ch=true}
  }
  L.h=[...set];SWIN.day=L;
  if(ch&&Date.now()-(SWIN.dayT||0)>15e3){SWIN.dayT=Date.now();LS.set("ctl_swDay",L)}
  return L;
}
// DOM sa mení len pri skutočnej zmene (každé prepísanie stojí prekreslenie rozmazanej karty nad mapou)
const SWDOM=new Map();
function swHTML(id,h){if(SWDOM.get(id)===h)return;SWDOM.set(id,h);$(id).innerHTML=h}
function swText(id,t){t=String(t);if(SWDOM.get(id)===t)return;SWDOM.set(id,t);$(id).textContent=t}
function skyWinRender(){
  const w=$("skyWin");if(!w||w.hidden)return;
  const now=new Date(),hm=new Intl.DateTimeFormat("sk-SK",{timeZone:"Europe/Bratislava",hour:"2-digit",minute:"2-digit"}).format(now);
  swText("swClock",hm);
  const h=+new Intl.DateTimeFormat("en-GB",{timeZone:"Europe/Bratislava",hour:"2-digit",hourCycle:"h23"}).format(now);
  const town=S.pos&&typeof townOf==="function"?townOf(S.pos):"";
  let place=town||(S.pos?(S.manual?"Zvolené miesto":"Tvoja poloha"):"Miesto nevybrané");
  const pair=pairInfo();
  if(pair&&pair.nick)place="Okno pre "+pair.nick+(town?" · "+town:"");swText("swPlace",place);
  const view=radarViewState(null),live=view.feed==="live",gps=live&&(!!pair||!S.manual&&gpsFresh());
  const up=live?skyWinUp():[];
  const picked=SKYV.pick&&Date.now()-SKYV.pickT<90e3?up.find(a=>a.hex===SKYV.pick):null;
  const focus=live?(picked||skyWinFocus(up)):null;
  // počítadlo a zvonček
  for(const a of up)SWIN.seen.add(a.hex);
  for(const a of up)if(gps&&firstWaveEligible(a)&&!a.emg&&!SWIN.ready.has(a.hex)){
    SWIN.ready.add(a.hex);
    // 🔔 zvoní len lietadlo, ktoré ešte nemáš v zbierke (známe, ktoré už máš, je ticho)
    const fresh=skyWinNew(a);
    if(fresh&&!SWIN.first&&skySndOn()&&!document.hidden&&typeof SFX!=="undefined"){try{
      // zvonček podľa vzácnosti: bežné kratšie, vzácnejšie dlhšie a slávnostnejšie
      const ro=a.type?RORD[typeTier(a.type)]||0:0;
      if(ro>=4)SFX.seq([74,79,83,86,91,95],.12,{k:"bell",v:.06});
      else if(ro>=2)SFX.seq([79,83,86,91],.13,{k:"bell",v:.055});
      else SFX.seq([78,81,86,90,93],.13,{k:"bell",v:.055});
    }catch(e){}}
    // 🗣️ hlasové ohlásenie (dá sa vypnúť), tiež len pri novom lietadle, najviac raz za 20 s
    if(fresh&&!SWIN.first&&LS.get("ctl_swVoice",false)&&skySndOn()&&!document.hidden&&typeof voiceSay==="function"&&Date.now()-(SWIN.voiceT||0)>20e3){
      SWIN.voiceT=Date.now();
      const al=a.priv?"":airlineOf(a),rt=!a.priv&&typeof routeOf==="function"?routeOf(a):null,d=rt&&rt.destination;
      const dest=d&&!(typeof destSecret==="function"&&destSecret(a))?citySk(d.municipality||d.name)||"":"";
      const who=al||(skyWinSecret(a)?"nové lietadlo":skyWinType(a));
      voiceSay("Nad nami letí "+who+(dest?", smer "+dest:"")+".");
    }
  }
  SWIN.first=false;
  const day=live?swDayLog(up):SWIN.day;
  let state="",title="",sub="",facts="",wave=false,mood="quiet",route="",alLine="",art="",secret=false,fun=null;
  if(!live){
    const T={location:["Bez polohy","Vyber miesto","Okno potrebuje vedieť, nad akým miestom sa má pozerať. Zavri ho a ťukni na miesto hore."],
      "location-denied":["Poloha vypnutá","Vyber mesto","Bez polohy sa dá okno pustiť pre vybrané mesto."],
      offline:["Bez internetu","Čakám na spojenie","Keď sa internet vráti, obloha sa sama obnoví."],
      stale:["Staršie dáta","Obnovujem oblohu","Ukážem lietadlá, hneď ako prídu čerstvé údaje."],
      error:["Výpadok dát","Obnovujem oblohu","Zdroj lietadiel teraz neodpovedá. Skúšam to znova."],
      waiting:["Načítavam","Pozerám sa na oblohu","Chvíľku…"]}[view.feed]||["","",""];
    [state,title,sub]=T;mood="wait";
  }else if(focus){
    const n=skyWinName(focus),type=skyWinType(focus),el=Math.round(Math.max(0,focus.el||0));
    secret=skyWinSecret(focus);route=skyWinRoute(focus);art=skyWinArt(focus);fun=swFactNow(focus,secret,!!(SKYM.ok&&SKYM.map&&SKYM.mode!=="over"&&SKYM.hex===focus.hex));
    if(n.al)alLine='<span class="swMono" aria-hidden="true">'+esc(String(focus.call||n.al).slice(0,3).toUpperCase())+'</span>'+esc(n.al)+(focus.call?" · let "+esc(focus.call):"");
    const can=firstWaveEligible(focus)&&!focus.emg,waved=!!SOC.waved[dayKey()+focus.hex],tier=typeTier(focus.type);
    state=can?"Práve nad vami":"Na oblohe";mood=can?"ready":"up";
    // nadpis = lietadlo; odkiaľ a kam a aerolínia majú vlastné riadky
    title=/nepoznáme/.test(type)&&n.al?n.al:type;
    sub=el>=75?"priamo nad hlavou":el+"° nad obzorom, "+swDir(SW_LOC,focus.bear);
    const seats=typeof catGuess==="function"&&focus.type&&(pair?skyWinHas(focus):!(typeof typeSecret==="function"&&typeSecret(focus)))?catGuess(focus.type,focus)?.seats:null;
    const mine=focus.type&&!focus.santa&&(pair||LS.get("ctl_onb",0))?skyWinHas(focus):null,own=!pair&&focus.type&&COL.types[focus.type]?COL.types[focus.type].n|0:0;
    facts=(focus.alt!=null?skyWinTile(focus.alt>=1000?nf(focus.alt/1000,1)+" km":nf(focus.alt)+" m","výška"):"")+
      (Number.isFinite(focus.dist)?skyWinTile(nf(Math.hypot(focus.dist,focus.alt||0)/1000,1)+" km","od teba"):"")+
      (focus.spd!=null?skyWinTile(nf(focus.spd)+" km/h","rýchlosť"):"")+
      (seats?skyWinTile("až "+nf(seats),"miest na palube"):"");
    const chips=(RORD[tier]>=2?'<span class="swChip" style="--rc:var(--rar-'+tier+')">★ '+esc(RAR[tier].n)+' kartička</span>':"")+
      (mine===false?'<span class="swChip new">✨ Túto kartičku ešte nemáš!</span>':mine?'<span class="swChip done">✓ '+(own?"Máš ju "+own+"×":"Máš v zbierke")+'</span>':"")+
      (waved&&!pair?'<span class="swChip done">✓ Dnes zamávané</span>':"");
    swHTML("swState",esc(state)+chips);state=null;
    wave=can&&gps&&(pair||!waved);
    swText("swWave",pair&&mine===false?"👋 Zamávaj mobilom, je to nový typ!":"👋 Teraz sa dá zamávať mobilom");
  }else{
    const soon=typeof momentSoon==="function"?momentSoon():null,arr=!soon&&typeof nextArrivalMin==="function"?nextArrivalMin():0;
    state="Ticho na oblohe";mood="quiet";
    title=soon?"Ďalšie lietadlo asi o "+Math.max(1,Math.round(soon/60))+" min":arr?"Ďalšie lietadlo asi o "+arr+" min":"Obloha si dáva pauzu";
    sub="Okno ostane otvorené. Keď sa objaví lietadlo, zazvoní zvonček.";
    // dnešná obloha: aby okno nebolo prázdne ani v tichu
    const n=day&&day.h?day.h.length:0;
    if(n){
      sub="Dnes tu preletelo "+n+" "+pl(n,"lietadlo","lietadlá","lietadiel")+". Okno ostane otvorené.";
      facts=skyWinTile(nf(n),"lietadiel dnes")+(day.best?skyWinTile(day.best.n,"najvzácnejšie"):"")+(day.hi?skyWinTile(nf(day.hi.alt/1000,1)+" km","najvyššie"):"");
    }
  }
  if(state!==null)swHTML("swState",esc(state));
  w.dataset.mood=mood;
  if($("swTitle").textContent!==title){$("swTitle").textContent=title;$("swTitle").classList.toggle("long",title.length>22||Math.max(...title.split(/\s+/).map(w=>w.length))>9)}
  swText("swSub",sub);
  swHTML("swFacts",facts);$("swFacts").hidden=!facts;
  swText("swRoute",route);$("swRoute").hidden=!route;
  if($("swAl").innerHTML!==alLine)$("swAl").innerHTML=alLine;$("swAl").hidden=!alLine;
  // počas 3D priblíženia je zaujímavosť v bubline pri lietadle, inak na karte
  const close3=!!(focus&&SKYM.ok&&SKYM.map&&SKYM.mode!=="over"&&SKYM.hex===focus.hex);
  // 📱 mobil na výšku s mapou: karta je pri každom novom lietadle zbalená na pruh (typ, výška, rýchlosť), ťuknutím sa rozbalí
  const phone=innerWidth<600&&innerHeight>innerWidth,mapOn=w.classList.contains("swMapOn");
  if(phone&&mapOn&&focus&&focus.hex!==SWIN.peekHex){SWIN.peekHex=focus.hex;if(Date.now()-(SWIN.peekUserT||0)>60e3)swPeek(true)}
  const bubble=close3||(phone&&mapOn&&w.classList.contains("swPeekOn"));
  swText("swFun",fun?(fun.q?"❓ ":fun.head[0]==="📍"?"📍 ":"💡 ")+fun.txt:"");$("swFun").hidden=!fun||bubble;
  {const b=$("swFact3");if(bubble&&fun){if(b.dataset.t!==fun.txt){b.dataset.t=fun.txt;b.classList.remove("on");void b.offsetWidth;$("swFact3T").textContent=fun.txt;$("swFact3H").textContent=fun.head;b.classList.add("on");
      // 🗣️ zaujímavosť nahlas (keď je zapnutý hlas), najviac raz za 12 s
      if(close3&&LS.get("ctl_swVoice",false)&&skySndOn()&&!document.hidden&&typeof voiceSay==="function"&&Date.now()-(SWIN.voiceT||0)>(fun.q?4e3:12e3)){SWIN.voiceT=Date.now();voiceSay(fun.txt.replace(/[^\p{L}\p{N}\s.,:;!?()°%–—-]/gu,""))}}
    b.hidden=false;
    const v=SKYV.view;if(v){b.style.bottom=Math.round(SKYV.H-v.fb+12)+"px";b.style.maxWidth=Math.round(Math.min(520,v.fr-32))+"px"}}else{b.hidden=true;b.dataset.t=""}}
  const ai=$("swArtImg");if(art&&ai.getAttribute("src")!==art){ai.src=art}
  $("swArt").hidden=!art;$("swArt").classList.toggle("secret",!!secret);
  // 👀 odpočet preletu nad hlavou (len na pozeranie)
  const zc=SWIN.zc,look=$("swLook");let lk="";
  if(live&&zc&&Date.now()-zc.t<4000){
    const rem=zc.tc-(Date.now()-zc.t)/1000,where=zc.em>=80?"priamo nad hlavou":swDir(SW_LOC,zc.b);
    if(rem<=60)lk=rem>1.5?"👀 Pozri hore o 0:"+String(Math.ceil(rem)).padStart(2,"0")+" · "+where:"👀 Teraz! Pozri hore · "+where;
  }
  swText("swLook",lk);look.hidden=!lk;w.classList.toggle("swLookOn",!!lk);
  // 🌦️ počasie v rohu
  const wx=typeof weatherHere==="function"?weatherHere():null,cur0=wx&&wx.current,cur=typeof skyrCur==="function"&&(cur0||SKYR.demo)?skyrCur(cur0):cur0;
  if(cur&&cur.temperature_2m!=null){
    const cov=cur.cloud_cover??null,vis=cur.visibility??null,ww=typeof skyrWxWord==="function"?skyrWxWord(cur0):"";
    const vt=ww||(cov!=null&&cov<=30&&(vis==null||vis>=10000)?"výborná viditeľnosť":cov!=null&&cov<=70?"dobrá viditeľnosť":cov!=null?"zamračené":"");
    swText("swWx",Math.round(cur.temperature_2m)+" °C"+(cov!=null?" · ☁️ "+Math.round(cov)+" %":"")+(vt?" · "+vt:""));$("swWx").hidden=false;
  }else $("swWx").hidden=true;
  // 🌙 noc 22–6: stlmený jas a ticho; 🔊 iPad: tlačidlo na zapnutie zvuku
  const hr=swHour();w.classList.toggle("swNight",hr>=22||hr<6);w.classList.toggle("swEve",hr>=20&&hr<22);
  // 🖼️ vitrína: tablet bez dotyku 1 min = len hodiny, mapa, lietadlá a zaujímavosti, väčšie písmo, žiadne tlačidlá
  const show=Math.min(innerWidth,innerHeight)>=600&&Date.now()-(SWIN.touchT||0)>60e3&&$("swPair").hidden;w.classList.toggle("swShow",show);SKYV.fs=show?1.3:1;
  $("swSndOn").hidden=!(skySndOn()&&!skyAudioOk());
  // 🖼️ obraz na stene: na tablete sa karta po 30 s sama schová a vráti sa pri novom lietadle alebo prelete
  const fh=focus?focus.hex:"";
  if(fh!==SWIN.fHex){SWIN.fHex=fh;SWIN.shownT=Date.now();if(SWIN.autoMin){SWIN.autoMin=false;skyWinMin(false)}}
  else if(lk&&SWIN.autoMin){SWIN.autoMin=false;skyWinMin(false);SWIN.shownT=Date.now()}
  else if(Math.min(innerWidth,innerHeight)>=600&&!w.classList.contains("swMin")&&$("swPair").hidden&&Date.now()-(SWIN.shownT||0)>30e3&&!lk){SWIN.autoMin=true;skyWinMin(true)}
  $("swWave").hidden=!wave;
  const wb=$("b-wave");$("swWave").disabled=!(wb&&!wb.hidden&&!wb.disabled);
  const next=live?skyWinNext(focus):[];
  $("swNext").hidden=!next.length;
  swHTML("swNextL",next.map(({a,t,el})=>{
    const n=skyWinName(a),type=skyWinType(a),when=t?"o "+Math.max(1,Math.round(t/60))+" min":"už hore";
    const where=a.bear!=null?(t?swDir(SW_FROM,a.bear):swDir(SW_LOC,a.bear)):"";
    return '<li><b>'+esc(when)+'</b><span>'+esc(n.title)+(n.title!==type?' <i>· '+esc(type)+'</i>':"")+(where?' <i>· '+esc(where)+'</i>':"")+'</span></li>';
  }).join(""));
  const mins=Math.floor((Date.now()-SWIN.t0)/60000),n=SWIN.seen.size,r=SWIN.ready.size;
  swText("swPairBtn",pair?"Odpojiť od mobilu":"🔗 Prepojiť s mobilom");
  swText("swFoot",(pair?"📺 Prepojené s mobilom"+(pair.nick?" ("+pair.nick+")":"")+" · "+pair.n+" "+pl(pair.n,"kartička","kartičky","kartičiek")+(n?" · ":""):"")+(n?"Od otvorenia okna"+(mins>=1?" ("+mins+" min)":"")+": "+n+" "+pl(n,"lietadlo","lietadlá","lietadiel")+(r?" · "+r+" v dosahu na mávnutie":""):pair?"":"Obrazovka nezhasne, kým je okno otvorené"));
  SWIN.focus=focus;SWIN.gps=gps;
}
/* 🌌 Obloha nad tebou: pohľad hore, stred = priamo nad hlavou, okraje = obzor (sever hore, východ vpravo ako na radare).
   Lietadlá sa hýbu plynule podľa rýchlosti a smeru, vo výške ťahajú kondenzačnú stopu, v noci svietia polohovými svetlami.
   Farba oblohy podľa výšky slnka (deň, súmrak, noc s hviezdami), mraky a slnko sú len kulisa. */
const SKYV={raf:0,last:0,planes:new Map(),W:0,H:0,dpr:1,hit:[],view:null,pick:"",pickT:0,stars:null,mw:null,clouds:null,sprites:null,alerted:new Set(),zen:new Map(),meteor:null,nextMeteor:0,snd:null};
const SKY_R=Math.PI/180;
// astronómia nízkej presnosti: stačí na to, aby slnko, mesiac a hviezdy boli tam, kde naozaj sú
function skyAstro(t=Date.now()){
  const d=t/864e5+2440587.5-2451545,lat=(S.pos?S.pos.lat:48.15)*SKY_R,lon=S.pos?S.pos.lon:17.1;
  return {d,lat,lst:((280.46061837+360.98564736629*d+lon)%360)*SKY_R,e:(23.439-36e-8*d)*SKY_R};
}
function skyAltAz(A,ra,dec){
  const H=A.lst-ra,sl=Math.sin(A.lat),cl=Math.cos(A.lat);
  const alt=Math.asin(sl*Math.sin(dec)+cl*Math.cos(dec)*Math.cos(H));
  const az=Math.atan2(-Math.sin(H)*Math.cos(dec),cl*Math.sin(dec)-sl*Math.cos(dec)*Math.cos(H));
  return {alt:alt/SKY_R,az:((az/SKY_R)+360)%360};
}
function skyEcl(A,lonE,latE=0){
  const e=A.e,ra=Math.atan2(Math.sin(lonE)*Math.cos(e)-Math.tan(latE)*Math.sin(e),Math.cos(lonE));
  return {ra,dec:Math.asin(Math.sin(latE)*Math.cos(e)+Math.cos(latE)*Math.sin(e)*Math.sin(lonE))};
}
function skySunLon(A){const g=(357.529+.98560028*A.d)*SKY_R,q=280.459+.98564736*A.d;return (q+1.915*Math.sin(g)+.02*Math.sin(2*g))*SKY_R}
function skyWinSun(t=Date.now()){
  if(!S.pos)return {alt:-20,az:180};
  const A=skyAstro(t),q=skyEcl(A,skySunLon(A));return skyAltAz(A,q.ra,q.dec);
}
function skyMoon(A){
  const L=(218.316+13.176396*A.d)*SKY_R,M=(134.963+13.064993*A.d)*SKY_R,F=(93.272+13.22935*A.d)*SKY_R;
  const lonM=L+6.289*SKY_R*Math.sin(M),latM=5.128*SKY_R*Math.sin(F),q=skyEcl(A,lonM,latM),pos=skyAltAz(A,q.ra,q.dec);
  const el=((lonM-skySunLon(A))%(2*Math.PI)+2*Math.PI)%(2*Math.PI);
  return {...pos,k:(1-Math.cos(el))/2,elong:el};
}
// skutočné jasné hviezdy: Veľký voz, Orión, Kasiopeja, Plejády a najjasnejšie hviezdy (RA°, Dec°, magnitúda, farba)
const SKY_STARS=[[37.95,89.26,2],[165.93,61.75,1.8],[165.46,56.38,2.4],[178.46,53.69,2.4],[183.86,57.03,3.3],[193.51,55.96,1.8],[200.98,54.93,2],[206.89,49.31,1.9],
  [88.79,7.41,.5,"o"],[78.63,-8.2,.1,"b"],[81.28,6.35,1.6],[86.94,-9.67,2.1],[85.19,-1.94,1.8],[84.05,-1.2,1.7],[83,-.3,2.2],
  [10.13,56.54,2.2,"o"],[2.29,59.15,2.3],[14.18,60.72,2.2],[21.45,60.24,2.7],[28.6,63.67,3.4],
  [101.29,-16.72,-1.4,"b"],[279.23,38.78,0,"b"],[79.17,46,.1,"y"],[213.92,19.18,0,"o"],[68.98,16.51,.9,"o"],[310.36,45.28,1.3],[297.7,8.87,.8],[114.83,5.22,.4],
  [116.33,28.03,1.1,"y"],[113.65,31.89,1.6],[201.3,-11.16,1,"b"],[152.09,11.97,1.4],[247.35,-26.43,1,"o"],[344.41,-29.62,1.2],
  [56.87,24.11,2.9,"b"],[56.22,24.11,3.7,"b"],[56.58,23.95,4.3,"b"],[57.29,24.05,3.6,"b"],[56.46,24.37,4.2,"b"],[56.3,24.47,3.9,"b"]];
const SKY_STARCOL={o:"255,196,150",b:"205,222,255",y:"255,238,200"};
function skySeed(s){return ()=>(s=(s*16807)%2147483647)/2147483647}
function skyBuildStars(){
  const rnd=skySeed(11),st=[];
  for(const [ra,dec,m,c] of SKY_STARS)st.push({ra:ra*SKY_R,dec:dec*SKY_R,m,c:SKY_STARCOL[c]||"255,255,255",p:rnd()*6.28,s:.8+rnd()*2});
  for(let i=0;i<520;i++){const ra=rnd()*6.283,dec=Math.asin(rnd()*2-1);st.push({ra,dec,m:3.2+rnd()*2.6,c:rnd()<.15?"255,226,200":rnd()<.2?"210,225,255":"255,255,255",p:rnd()*6.28,s:.6+rnd()*2.2})}
  // Mliečna cesta: oblak bodov pozdĺž roviny galaxie, hustejší k stredu galaxie
  const mw=[];
  for(let i=0;i<1400;i++){
    let l=(rnd()*2-1)*Math.PI;if(rnd()<.45)l*=.45;
    const b=(rnd()+rnd()+rnd()-1.5)*.16*(1.2-.5*Math.cos(l)),xg=Math.cos(b)*Math.cos(l),yg=Math.cos(b)*Math.sin(l),zg=Math.sin(b);
    const xe=-.0548755604*xg+.4941094279*yg-.867666149*zg,ye=-.8734370902*xg-.44482963*yg-.1980763734*zg,ze=-.4838350155*xg+.7469822445*yg+.4559837762*zg;
    mw.push({ra:Math.atan2(ye,xe),dec:Math.asin(ze),r:.6+rnd()*1.6,a:(.5+.5*Math.cos(l))*(.5+rnd()*.5)});
  }
  SKYV.stars=st;SKYV.mw=mw;
}
// mraky: pripravené obrázky (rýchle kreslenie), tri nálady svetla
function skyBuildClouds(){
  const rnd=skySeed(29),cols={day:[[255,255,255],[214,224,238]],dusk:[[255,206,180],[176,120,140]],night:[[84,94,124],[30,36,58]]},sp={};
  for(const k in cols){
    sp[k]=[];
    for(let s=0;s<5;s++){
      const c=document.createElement("canvas");c.width=420;c.height=220;const x=c.getContext("2d"),r2=skySeed(101+s);
      for(let i=0;i<34;i++){
        const px=60+r2()*300,py=70+r2()*80-Math.sin((px-60)/300*Math.PI)*30,rr=26+r2()*46*Math.sin((px-40)/340*Math.PI+.2);
        const g=x.createRadialGradient(px,py-rr*.25,0,px,py,rr);
        const [hi,lo]=cols[k];g.addColorStop(0,"rgba("+hi+",.55)");g.addColorStop(.55,"rgba("+lo+",.28)");g.addColorStop(1,"rgba("+lo+",0)");
        x.fillStyle=g;x.beginPath();x.arc(px,py,Math.max(8,rr),0,6.283);x.fill();
      }
      sp[k].push(c);
    }
  }
  SKYV.sprites=sp;
  SKYV.clouds=Array.from({length:14},(_,i)=>({u:rnd(),v:rnd(),s:.55+rnd()*.9,k:i%5,sp:.6+rnd()*.8,flip:rnd()<.5}));
}
function skyMix(a,b,t){return a.map((v,i)=>Math.round(v+(b[i]-v)*t))}
function skyRGB(c,al=1){return "rgba("+c[0]+","+c[1]+","+c[2]+","+al+")"}
// farby oblohy: [zenit, obzor] pre noc, súmrak a deň
const SKY_PAL={night:[[3,6,20],[18,30,64]],dusk:[[24,30,86],[240,140,96]],day:[[34,98,204],[170,214,250]]};
function skyPalette(sun){
  if(sun<=-12)return SKY_PAL.night;
  if(sun<-2){const t=(sun+12)/10;return [skyMix(SKY_PAL.night[0],SKY_PAL.dusk[0],t),skyMix(SKY_PAL.night[1],SKY_PAL.dusk[1],t)]}
  if(sun<8){const t=(sun+2)/10;return [skyMix(SKY_PAL.dusk[0],SKY_PAL.day[0],t),skyMix(SKY_PAL.dusk[1],SKY_PAL.day[1],t)]}
  return SKY_PAL.day;
}
function skyWinSize(){
  const c=$("swSky");if(!c)return false;
  const dpr=(SKYV.q||0)>=2?1:Math.min(2,window.devicePixelRatio||1),W=innerWidth,H=innerHeight;
  if(SKYV.W!==W||SKYV.H!==H||SKYV.dpr!==dpr){SKYV.W=W;SKYV.H=H;SKYV.dpr=dpr;c.width=Math.round(W*dpr);c.height=Math.round(H*dpr)}
  if(!SKYV.stars)skyBuildStars();
  if(!SKYV.sprites)skyBuildClouds();
  // stred oblohy: na šírku vľavo od karty, na výšku nad kartou
  const land=W>H&&W>=700,card=$("skyWin").classList.contains("swMin")?null:document.querySelector(".skyWin .swInfo")?.getBoundingClientRect();
  const fr=land&&card&&card.width?card.left-12:W,fb=!land&&card&&card.height?card.top-8:H-40;
  // celý obzor sa zmestí na obrazovku: aj nízke lietadlo, na ktoré sa dá mávnuť (od 5°), je vidno celé
  const cx=fr/2,cy=land?(H+40)/2:(fb+64)/2,R=Math.min(fr-24,(land?H-140:fb-64))*.5*.97;
  SKYV.view={cx,cy,R,land,fr,fb};
  return true;
}
function skyProject(el,bear){const v=SKYV.view,r=v.R*(90-Math.max(-45,Math.min(90,el)))/90,a=bear*SKY_R;return [v.cx+r*Math.sin(a),v.cy-r*Math.cos(a)]}
// plynulý pohyb: poloha v metroch od hráča, posun podľa rýchlosti a smeru
function skyTrack(now){
  const seen=new Set(),alt0=(S.pos&&S.pos.alt)||0;
  for(const a of S.list||[]){
    if(a.dist==null||a.bear==null||a.alt==null)continue;
    seen.add(a.hex);
    let p=SKYV.planes.get(a.hex);
    const x=a.dist*Math.sin(a.bear*SKY_R),y=a.dist*Math.cos(a.bear*SKY_R);
    if(!p){p={hex:a.hex,sx:null,sy:null,born:now,ox:0,oy:0};SKYV.planes.set(a.hex,p)}
    const v=(a.spd||0)/3.6,tr=(a.trk||0)*SKY_R;
    // nová poloha z radaru: rozdiel oproti tomu, čo práve vidno, sa rozplynie za ~2 s (lietadlo neposkočí)
    if(p.bx!==x||p.by!==y){const had=p.x!=null;const ox=had?p.x:x,oy=had?p.y:y;p.bx=x;p.by=y;p.t0=now;p.ox=ox-x;p.oy=oy-y;if(Math.hypot(p.ox,p.oy)>8000){p.ox=0;p.oy=0}}
    const dt=Math.min(90,(now-p.t0)/1000),k=Math.exp(-dt/0.8);
    p.x=p.bx+v*Math.sin(tr)*dt+p.ox*k;p.y=p.by+v*Math.cos(tr)*dt+p.oy*k;p.a=a;
    const g=Math.hypot(p.x,p.y);p.el=Math.atan2(a.alt-alt0,g)/SKY_R;p.bear=(Math.atan2(p.x,p.y)/SKY_R+360)%360;
    // smer sa otáča plynulo (zákruty)
    const t1=a.trk||0;if(p.trk==null){p.trk=t1;p.bank=0}else{let dd=((t1-p.trk+540)%360)-180;p.trk=(p.trk+dd*.08+360)%360;
      // náklon v zákrute (3D model): podľa toho, ako rýchlo sa mení smer
      p.bank+=(Math.max(-25,Math.min(25,dd*1.5))-p.bank)*.05}
  }
  for(const h of [...SKYV.planes.keys()])if(!seen.has(h))SKYV.planes.delete(h);
}
function skyKind(a){
  const t=a.type||"",f=typeof catGuess==="function"&&t?catGuess(t).fam:"";
  if(a.cat==="B2")return "balloon";
  if(a.cat==="B1"||a.cat==="B4"||f==="glider"||f==="motorGlider")return "glider";
  if(a.cat==="A7"||f==="heli")return "heli";
  if(f==="quad"||f==="beluga")return "quad";
  if(f==="twinW"||f==="tri")return "heavy";
  if(f==="prop"||f==="prop4"||f==="ga"||f==="ga1")return "prop";
  if(f==="rj")return "rj";
  return "jet";
}
const SKY_KIND={heavy:{span:1.05,sw:.42,fw:.13,eng:[.38],s:1.4},quad:{span:1.05,sw:.42,fw:.13,eng:[.3,.62],s:1.5},jet:{span:.9,sw:.4,fw:.1,eng:[.34],s:1},rj:{span:.82,sw:.34,fw:.09,eng:[],s:.85},prop:{span:1.1,sw:.08,fw:.09,eng:[.36],s:.72},heli:{s:.62},glider:{span:1.75,sw:.04,fw:.055,eng:[],s:.72},balloon:{span:.5,s:.85}};
// silueta lietadla zospodu (nos hore), jednotka = polovica dĺžky
function skyPlanePath(x,k){
  x.beginPath();
  if(k==="heli"){x.ellipse(0,0,.28,.55,0,0,Math.PI*2);x.moveTo(-.06,.4);x.rect(-.06,.4,.12,.6);return}
  if(k==="balloon"){x.arc(0,0,.6,0,Math.PI*2);return}
  // vetroň: štíhly trup, dlhé rovné krídla, chvost v tvare T
  if(k==="glider"){x.moveTo(0,-1);x.quadraticCurveTo(.07,-.92,.07,-.6);x.lineTo(.065,-.34);x.lineTo(1.75,-.27);x.lineTo(1.75,-.2);x.lineTo(.06,-.16);x.lineTo(.025,.8);x.lineTo(.3,.84);x.lineTo(.3,.93);x.lineTo(0,.92);
    x.lineTo(-.3,.93);x.lineTo(-.3,.84);x.lineTo(-.025,.8);x.lineTo(-.06,-.16);x.lineTo(-1.75,-.2);x.lineTo(-1.75,-.27);x.lineTo(-.065,-.34);x.lineTo(-.07,-.6);x.quadraticCurveTo(-.07,-.92,0,-1);x.closePath();return}
  const K=SKY_KIND[k],span=K.span,sw=K.sw,root=k==="prop"?-.08:-.12,fw=K.fw;
  x.moveTo(0,-1);x.quadraticCurveTo(fw,-.9,fw,-.6);
  x.lineTo(fw,root);x.lineTo(span,root+sw);x.lineTo(span,root+sw+.12);x.lineTo(fw,root+.34);
  x.lineTo(fw*.7,.72);x.lineTo(.36,.9);x.lineTo(.36,.98);x.lineTo(0,.94);
  x.lineTo(-.36,.98);x.lineTo(-.36,.9);x.lineTo(-fw*.7,.72);
  x.lineTo(-fw,root+.34);x.lineTo(-span,root+sw+.12);x.lineTo(-span,root+sw);x.lineTo(-fw,root);
  x.lineTo(-fw,-.6);x.quadraticCurveTo(-fw,-.9,0,-1);x.closePath();
}
// hukot motorov: tichý šum, silnie, keď je lietadlo vysoko nad hlavou (len keď je zapnutý zvonček)
function skySound(load){
  const on=skySndOn()&&!document.hidden&&!$("skyWin").hidden&&typeof SFX!=="undefined";
  let s=SKYV.snd;
  if(!s){
    if(!on||load<.02)return;
    const c=SFX.ac();if(!c||c.state!=="running")return;
    const len=c.sampleRate*3,b=c.createBuffer(1,len,c.sampleRate),d=b.getChannelData(0);let last=0;
    for(let i=0;i<len;i++){last=(last+.02*(Math.random()*2-1))/1.02;d[i]=last*3.2}
    const src=c.createBufferSource(),lp=c.createBiquadFilter(),g=c.createGain();
    src.buffer=b;src.loop=true;lp.type="lowpass";lp.frequency.value=300;g.gain.value=0;
    src.connect(lp).connect(g).connect(c.destination);src.start();
    s=SKYV.snd={c,src,lp,g};
  }
  const t=s.c.currentTime,target=on?Math.min(.09,load*.09):0;
  s.g.gain.setTargetAtTime(target,t,.8);s.lp.frequency.setTargetAtTime(220+600*Math.min(1,load),t,.8);
}
function skySoundStop(){skyEngineStop();const s=SKYV.snd;if(!s)return;try{s.g.gain.setTargetAtTime(0,s.c.currentTime,.2);setTimeout(()=>{try{s.src.stop()}catch(e){}},900)}catch(e){}SKYV.snd=null}
/* ✈️🔊 zvuk motorov počas 3D detailu: šum prúdu vzduchu + tón motora, pri priblížení silnie, pri odlete slabne a mierne klesne (ako keď lietadlo preletí).
   Prúdové hvízda, vrtuľové bzučí, vrtuľník klepe. Riadi ho to isté tlačidlo 🔔 a v noci je ticho. */
function skyEngine(kind,ph){
  const on=!!kind&&skySndOn()&&!document.hidden&&!$("skyWin").hidden&&typeof SFX!=="undefined";
  let s=SKYV.eng;
  if(!s){
    if(!on)return;
    const c=SFX.ac();if(!c||c.state!=="running")return;
    const len=c.sampleRate*2,b=c.createBuffer(1,len,c.sampleRate),d=b.getChannelData(0);let last=0;
    for(let i=0;i<len;i++){last=(last+.02*(Math.random()*2-1))/1.02;d[i]=last*3.2}
    const src=c.createBufferSource(),lp=c.createBiquadFilter(),g=c.createGain(),o=c.createOscillator(),bp=c.createBiquadFilter(),og=c.createGain(),lfo=c.createOscillator(),lg=c.createGain();
    src.buffer=b;src.loop=true;lp.type="lowpass";lp.frequency.value=500;g.gain.value=0;o.type="sawtooth";o.frequency.value=220;bp.type="bandpass";bp.frequency.value=1800;bp.Q.value=5;og.gain.value=0;lfo.frequency.value=6;lg.gain.value=0;
    src.connect(lp).connect(g).connect(c.destination);o.connect(bp).connect(og).connect(c.destination);lfo.connect(lg).connect(g.gain);
    src.start();o.start();lfo.start();s=SKYV.eng={c,src,lp,g,o,bp,og,lfo,lg,off:0};
  }
  const t=s.c.currentTime,p=Math.max(0,Math.min(1,ph||0)),env=on?Math.pow(Math.sin(Math.PI*p),.7):0,dop=1.05-.1*p;
  const K={jet:[.05,700,.012,230,1900,5,0],heavy:[.06,480,.01,170,1500,5,0],quad:[.06,450,.012,150,1300,5,0],rj:[.045,800,.014,260,2200,6,0],prop:[.035,420,.03,88,180,2,0],heli:[.04,380,.012,22,90,2,.035],glider:[.03,320,0,90,200,1,0],balloon:[.012,260,0,60,120,1,0]}[kind]||[.05,700,.012,230,1900,5,0];
  s.g.gain.setTargetAtTime(K[0]*env,t,.6);s.lp.frequency.setTargetAtTime(K[1]*(.8+.4*env),t,.6);s.og.gain.setTargetAtTime(K[2]*env,t,.6);
  s.o.frequency.setTargetAtTime(K[3]*dop,t,.6);s.bp.frequency.setTargetAtTime(K[4]*dop,t,.6);s.bp.Q.setTargetAtTime(K[5],t,.6);s.lg.gain.setTargetAtTime(K[6]*env,t,.3);
  if(!on){if(!s.off)s.off=Date.now();else if(Date.now()-s.off>4000)skyEngineStop()}else s.off=0;
}
function skyEngineStop(){const s=SKYV.eng;if(!s)return;SKYV.eng=null;try{const t=s.c.currentTime;s.g.gain.setTargetAtTime(0,t,.2);s.og.gain.setTargetAtTime(0,t,.2);s.lg.gain.setTargetAtTime(0,t,.1);setTimeout(()=>{try{s.src.stop();s.o.stop();s.lfo.stop()}catch(e){}},900)}catch(e){}}
const SKY_RAR={u:"94,224,138",r:"79,163,255",e:"181,107,255",l:"255,207,79"};
// oznámenie navrchu okna (vzácne lietadlo, prelet nad hlavou) so zvukom
function skyAlert(t,sub,col,lvl,snd=true){
  const el=$("swAlert");if(!el)return;
  if(!el.hidden&&(skyAlert.lvl||0)>lvl)return;skyAlert.lvl=lvl;
  $("swAlertT").textContent=t;$("swAlertS").textContent=sub||"";el.style.setProperty("--rc",col);
  el.hidden=false;el.classList.remove("on");void el.offsetWidth;el.classList.add("on");clearTimeout(skyAlert.t);skyAlert.t=setTimeout(()=>{el.hidden=true},6500);
  if(snd&&lvl>0&&skySndOn()&&typeof SFX!=="undefined"&&!document.hidden)try{SFX.seq(lvl>=5?[74,79,83,86,91]:lvl>=4?[79,83,86,91,95]:lvl>=3?[79,83,86,91]:[81,86,90],.1,{k:"bell",v:.05})}catch(e){}
}
function skyLamp(x,px,py,col,rad,al){if(al<=.01)return;const lg=x.createRadialGradient(px,py,0,px,py,rad);lg.addColorStop(0,"rgba("+col+","+al+")");lg.addColorStop(.35,"rgba("+col+","+al*.35+")");lg.addColorStop(1,"rgba("+col+",0)");x.fillStyle=lg;x.beginPath();x.arc(px,py,rad,0,6.283);x.fill()}
/* 🗺️ Okno do neba ako mapa zhora (v217): satelitný podklad, lietadlá s tieňom na zemi.
   Lietadlo vo fokuse: 30 s 3D priblíženie zboku, aby bolo vidno, nad čím letí. Potom späť na mapu a ďalšie lietadlo.
   Podklad: Esri World Imagery (bez registrácie), terén: Terrain Tiles (Mapzen, AWS Open Data). Keď mapa nejde, ostane pôvodná obloha. */
const SKYM={map:null,loading:null,ok:false,fail:false,mode:"over",t:0,overT:0,hex:"",last:"",shown:new Map(),z:0,brg:0,pitch:0,paintT:0,terr:false,loadT:0,tiles:0};
const SKYM_SAT="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}";
const SKYM_LAB="https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}";
const SKYM_DEM="https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png";
const SKYM_CLOSE=30e3;
function skyMapLoad(){
  if(window.maplibregl)return Promise.resolve();
  if(SKYM.loading)return SKYM.loading;
  SKYM.loading=new Promise((resolve,reject)=>{
    if(!document.querySelector('link[href="lib/maplibre/maplibre-gl.css"]')){const l=document.createElement("link");l.rel="stylesheet";l.href="lib/maplibre/maplibre-gl.css";document.head.appendChild(l)}
    const sc=document.createElement("script");sc.src="lib/maplibre/maplibre-gl-csp.js";
    sc.onload=()=>window.maplibregl?resolve():reject(Error("mapa"));
    sc.onerror=()=>{sc.remove();SKYM.loading=null;reject(Error("mapa"))};
    document.head.appendChild(sc);
  });
  return SKYM.loading;
}
function skyMapGL(){try{const c=document.createElement("canvas");return !!(c.getContext("webgl2")||c.getContext("webgl"))}catch(e){return false}}
async function skyMapInit(){
  if(SKYM.map||SKYM.fail||!S.pos||!navigator.onLine)return;
  if(!skyMapGL()){SKYM.fail=true;return}
  try{await skyMapLoad()}catch(e){return}
  if(SKYM.map||$("skyWin").hidden)return;
  try{
    maplibregl.setWorkerUrl("lib/maplibre/maplibre-gl-csp-worker.js");
    const m=new maplibregl.Map({container:$("swMap"),interactive:false,attributionControl:false,fadeDuration:0,maxPitch:70,maxTileCacheSize:600,
      center:[S.pos.lon,S.pos.lat],zoom:9,pitch:0,bearing:0,renderWorldCopies:false,
      style:{version:8,
        // opar na obzore: vzdialená krajina sa stratí v modrom opare, nenačítané kúsky mapy nebudú vidieť
        sky:{"sky-color":"#3f74b8","horizon-color":"#cfdff0","fog-color":"#c4d6ea","sky-horizon-blend":.6,"horizon-fog-blend":.7,"fog-ground-blend":.25,"atmosphere-blend":0},
        sources:{
        sat:{type:"raster",tiles:[SKYM_SAT],tileSize:256,maxzoom:18},
        lab:{type:"raster",tiles:[SKYM_LAB],tileSize:256,maxzoom:15},
        dem:{type:"raster-dem",tiles:[SKYM_DEM],tileSize:256,maxzoom:12,encoding:"terrarium"}},
        layers:[{id:"bg",type:"background",paint:{"background-color":"#6f7a5c"}},{id:"sat",type:"raster",source:"sat",paint:{"raster-fade-duration":250,"raster-brightness-max":.82}},
          {id:"lab",type:"raster",source:"lab",paint:{"raster-opacity":.9,"raster-fade-duration":250}}]}});
    SKYM.map=m;SKYM.loadT=Date.now();SKYM.tiles=0;SKYM.mode="over";SKYM.overT=Date.now();SKYM.last="";SKYM.z=0;
    m.on("sourcedata",e=>{if(e.sourceId==="sat"&&e.tile)SKYM.tiles++});
    m.on("load",()=>{SKYM.ok=true;skyMapPaint(true)});
    m.on("error",()=>{});
  }catch(e){SKYM.fail=true;SKYM.map=null}
}
function skyMapOn(){
  const m=SKYM.map;if(!m||!SKYM.ok)return false;
  // podklad sa nenačítal (sieť, blokovaný server): po 15 s späť na oblohu
  if(!SKYM.tiles&&Date.now()-SKYM.loadT>15e3){skyMapDrop();return false}
  return true;
}
function skyMapDrop(){try{SKYM.map&&SKYM.map.remove()}catch(e){}SKYM.map=null;SKYM.ok=false;SKYM.fail=true;$("skyWin")?.classList.remove("swMapOn");$("swAttr").hidden=true}
// poloha v metroch od hráča → zemepisné súradnice
function skyLL(x,y){const la=S.pos.lat+y/111320,lo=S.pos.lon+x/(111320*Math.cos(S.pos.lat*SKY_R));return [lo,la]}
// bod na obrazovke: zem pod lietadlom, lietadlo nad ním podľa výšky (v 3D naozaj vyššie, zhora len malý posun nad tieňom)
function skyMapXY(x,y,alt){
  const m=SKYM.map,ll=skyLL(x,y),q=m.project(ll);
  const agl=Math.max(0,(alt||0)-((S.pos&&S.pos.alt)||0));
  if(!agl)return [q.x,q.y,0];
  let lift;
  if(SKYM.pitch>3){const b=(SKYM.brg+90)*SKY_R,q2=m.project(skyLL(x+300*Math.sin(b),y+300*Math.cos(b))),sc=Math.hypot(q2.x-q.x,q2.y-q.y)/300;lift=agl*sc*Math.sin(SKYM.pitch*SKY_R)}
  else lift=Math.min(16,agl/12000*14);
  return [q.x,q.y-lift,lift,q.x,q.y];
}
function skyMapLLXY(lat,lon){const q=SKYM.map.project([lon,lat]);return [q.x,q.y]}
function skyMapPaint(force){
  const m=SKYM.map;if(!m||!SKYM.ok)return;const now=Date.now();if(!force&&now-SKYM.paintT<4000)return;SKYM.paintT=now;
  const A=skyAstro(now),sq=skyEcl(A,skySunLon(A)),sun=skyAltAz(A,sq.ra,sq.dec),night=Math.max(0,Math.min(1,(-sun.alt-2)/8));
  const close=SKYM.mode!=="over";
  try{m.setPaintProperty("sat","raster-brightness-max",(close?1:.82)*(1-.7*night));m.setPaintProperty("sat","raster-saturation",-.45*night);m.setPaintProperty("lab","raster-opacity",close?0:.9*(1-.4*night));
    // v229: kým sa nenačíta satelitná snímka, je pod ňou farba krajiny (nie svetlá plocha s nápismi)
    m.setPaintProperty("bg","background-color",night>.5?"#0b1430":"#6f7a5c");
    if(m.setSky)m.setSky(night>.5?{"sky-color":"#050a1c","horizon-color":"#1b2a6b","fog-color":"#141d44","sky-horizon-blend":.6,"horizon-fog-blend":.7,"fog-ground-blend":.25,"atmosphere-blend":0}:{"sky-color":"#3f74b8","horizon-color":"#cfdff0","fog-color":"#c4d6ea","sky-horizon-blend":.6,"horizon-fog-blend":.7,"fog-ground-blend":.25,"atmosphere-blend":0})}catch(e){}
}
// mapa sa stiahne vopred: okolie lietadla a pás pred ním (aj hrubšie úrovne pre vzdialenú krajinu), kým tam kamera priletí
function skyMapPrefetch(ll,z,brg){
  if(!navigator.onLine)return;const P=SKYM.pre||(SKYM.pre=new Set());if(P.size>3000)P.clear();
  const fx=Math.sin(brg*SKY_R),fy=-Math.cos(brg*SKY_R);
  for(let dz=0;dz<3;dz++){
    const zz=Math.max(5,Math.min(15,Math.round(z)+1-dz)),n=2**zz,la=ll[1]*SKY_R;
    const tx=(ll[0]+180)/360*n,ty=(1-Math.log(Math.tan(la)+1/Math.cos(la))/Math.PI)/2*n;
    for(let d=-1;d<=5;d++)for(let s2=-2;s2<=2;s2++){
      const X=Math.floor(tx+fx*d-fy*s2),Y=Math.floor(ty+fy*d+fx*s2);if(X<0||Y<0||X>=n||Y>=n)continue;
      for(const u of [SKYM_SAT.replace("{z}",zz).replace("{y}",Y).replace("{x}",X),zz<=12?SKYM_DEM.replace("{z}",zz).replace("{x}",X).replace("{y}",Y):""]){
        if(!u||P.has(u))continue;P.add(u);const im=new Image();im.crossOrigin="anonymous";im.decoding="async";im.src=u}
    }
  }
}
// opar nad krajinou v 3D: hore obloha, nižšie jemný prechod do krajiny (zakryje aj nedočítané okraje mapy)
function skyMapHaze(x,W,H,night){
  const k=Math.max(0,Math.min(1,(SKYM.pitch-20)/35));if(k<.02)return;
  const top=night>.5?[5,10,28]:[63,116,184],mid=night>.5?[20,29,68]:[199,216,236];
  const g=x.createLinearGradient(0,0,0,H*.62);
  g.addColorStop(0,"rgba("+top+","+.9*k+")");g.addColorStop(.32,"rgba("+mid+","+.85*k+")");g.addColorStop(.62,"rgba("+mid+","+.35*k+")");g.addColorStop(1,"rgba("+mid+",0)");
  x.fillStyle=g;x.fillRect(0,0,W,H*.62);
}
function skyMapPad(){
  const v=SKYV.view,W=SKYV.W,H=SKYV.H;
  return {top:Math.round(Math.min(90,H*.12)),left:16,right:Math.max(16,Math.round(W-v.fr)),bottom:Math.max(40,Math.round(H-v.fb))};
}
function skyMapOver(){
  const pad=skyMapPad(),W=SKYV.W,H=SKYV.H,up=skyWinUp();
  let R=40e3;for(const a of up)if(a.dist!=null)R=Math.max(R,Math.min(90e3,a.dist*1.15));
  const avail=Math.max(160,Math.min(W-pad.left-pad.right,H-pad.top-pad.bottom)),mpp=2*R/avail;
  const z=Math.max(7,Math.min(12,Math.log2(78271.52*Math.cos(S.pos.lat*SKY_R)/mpp)));
  return {center:[S.pos.lon,S.pos.lat],zoom:z,bearing:0,pitch:0,padding:pad};
}
function skyMapChase(p,orb=0){
  const pad=skyMapPad(),H=SKYV.H,fb=SKYV.view.fb,agl=Math.max(300,(p.a.alt||0)-((S.pos&&S.pos.alt)||0)),pitch=58;
  // voľné miesto medzi nápisom „Práve letí nad…“ a kartou: zem pod lietadlom dole, lietadlo nad ňou v strede
  const top=Math.min(H*.2,110)+58,free=Math.max(160,fb-top),gy=top+.86*free,lift=.42*free;
  const z=Math.max(9.5,Math.min(15.5,Math.log2(lift*78271.52*Math.cos(S.pos.lat*SKY_R)/(agl*Math.sin(pitch*SKY_R)))));
  return {center:skyLL(p.x,p.y),zoom:z,bearing:(p.trk+orb+360)%360,pitch,padding:{top:Math.max(0,Math.round(2*gy-fb)),bottom:Math.round(H-fb),left:16,right:pad.right}};
}
function skyMapTerrain(on){const m=SKYM.map;if(on&&(SKYV.q||0)>=1)on=false;if(SKYM.terr===on)return;SKYM.terr=on;try{m.setTerrain(on?{source:"dem",exaggeration:1.4}:null)}catch(e){}}
// kamera: mapa zhora ↔ 30 s 3D priblíženie lietadla vo fokuse, potom ďalšie lietadlo
function skyMapCam(now){
  const m=SKYM.map,reduce=matchMedia("(prefers-reduced-motion: reduce)").matches,f=SWIN.focus,fp=f&&SKYV.planes.get(f.hex);
  const go=(cam,ms)=>{if(reduce||!ms)m.jumpTo(cam);else m.flyTo({...cam,duration:ms,essential:true})};
  {const c=m.getContainer();if(Math.abs(c.clientWidth-m.getCanvas().clientWidth)>2||Math.abs(c.clientHeight-m.getCanvas().clientHeight)>2)m.resize()}
  const cp=SKYM.hex&&SKYV.planes.get(SKYM.hex);
  if(SKYM.mode==="in"||SKYM.mode==="close"){
    // používateľ ťukol na iné lietadlo: rovno priblíž to
    if(fp&&fp.hex!==SKYM.hex&&SKYV.pick===fp.hex&&now-SKYV.pickT<1500){SKYM.mode="over";SKYM.overT=0}
    else if(!cp||now-SKYM.t>SKYM_CLOSE+3000){
      // ďalšie lietadlo je blízko: kamera k nemu preletí priamo nízko nad krajinou (najviac 2× za sebou, potom zase mapa zhora)
      const nx=cp&&(SKYM.direct||0)<2&&!(SKYV.pick&&SKYV.pick!==SKYM.hex&&now-SKYV.pickT<90e3)?skyWinUp().map(a=>SKYV.planes.get(a.hex)).filter(q=>q&&q.a&&q.hex!==SKYM.hex&&q.hex!==SKYM.last&&now-(SKYM.shown.get(q.hex)||0)>300e3&&Math.hypot(q.x-cp.x,q.y-cp.y)<70e3).sort((a,b)=>Math.hypot(a.x-cp.x,a.y-cp.y)-Math.hypot(b.x-cp.x,b.y-cp.y))[0]:null;
      if(nx){
        SKYM.direct=(SKYM.direct||0)+1;SKYM.last=SKYM.hex;SKYV.pick=nx.hex;SKYV.pickT=now;skyWinRender();
        SKYM.mode="in";SKYM.hex=nx.hex;SKYM.t=now;SKYM.inDur=reduce?0:4500;SKYM.shown.set(nx.hex,now);
        const c=skyMapChase(nx,0);SKYM.z=c.zoom;skyMapPrefetch(c.center,c.zoom,c.bearing);if(reduce)m.jumpTo(c);else m.easeTo({...c,duration:4500,essential:true});
      }else{SKYM.direct=0;SKYM.mode="out";SKYM.t=now;SKYM.last=SKYM.hex;go(skyMapOver(),reduce?0:3000);skyMapPaint(true)}
    }
    else if(SKYM.mode==="in"){if(now-SKYM.t>(SKYM.inDur??3200))SKYM.mode="close"}
    else{
      // pomalý oblet: zboku, zozadu, z druhej strany (bez pohybu pri „obmedziť pohyb“)
      const ot=(now-SKYM.t-(SKYM.inDur??3200))/1000,orb=reduce?0:95*Math.sin(Math.PI*2*ot/SKYM_CLOSE*1000)*Math.min(1,ot/3);
      const c=skyMapChase(cp,orb);SKYM.z=SKYM.z?SKYM.z+(c.zoom-SKYM.z)*.03:c.zoom;c.zoom=SKYM.z;m.jumpTo(c);
      if(now-(SKYM.preT||0)>5000){SKYM.preT=now;skyMapPrefetch(c.center,c.zoom,cp.trk)}
    }
  }
  if(SKYM.mode==="out"&&now-SKYM.t>3100){SKYM.mode="over";SKYM.overT=now;skyMapTerrain(false)}
  if(SKYM.mode==="over"){
    // ďalšie lietadlo na prehliadku: po 20 s na mape vyber lietadlo, ktoré sme 5 min neukázali
    if(now-SKYM.overT>20e3&&!(SKYV.pick&&now-SKYV.pickT<90e3)){
      const nx=skyWinUp().filter(a=>a.hex!==SKYM.last&&now-(SKYM.shown.get(a.hex)||0)>300e3&&SKYV.planes.has(a.hex)).sort((a,b)=>(b.el||0)-(a.el||0))[0];
      if(nx){SKYV.pick=nx.hex;SKYV.pickT=now;skyWinRender();const q=SKYV.planes.get(nx.hex);if(q){const c=skyMapChase(q,0);skyMapPrefetch(c.center,c.zoom,c.bearing)}}
    }
    const f2=SWIN.focus,fp2=f2&&SKYV.planes.get(f2.hex);
    const due=fp2&&fp2.a&&(fp2.hex!==SKYM.last?now-SKYM.overT>3000:now-SKYM.overT>45e3);
    if(due){
      SKYM.mode="in";SKYM.hex=fp2.hex;SKYM.t=now;SKYM.z=0;SKYM.inDur=reduce?0:3200;SKYM.shown.set(fp2.hex,now);skyMapTerrain((SKYV.q||0)<1);
      const c=skyMapChase(fp2,0);SKYM.z=c.zoom;skyMapPrefetch(c.center,c.zoom,c.bearing);go(c,reduce?0:3200);skyMapPaint(true);
    }else{
      const o=skyMapOver(),z=m.getZoom();
      if(!m.isMoving()&&(Math.abs(z-o.zoom)>.25||m.getPitch()>.5||Math.abs(m.getBearing())>.5))m.easeTo({...o,duration:reduce?0:1500});
    }
  }
  SKYM.brg=m.getBearing();SKYM.pitch=m.getPitch();
  skyMapPaint(false);
}
// mraky na mape: polopriehľadné a pomaly unášané vetrom (lietadlá sú nad nimi)
function skyMapClouds(x,v,cover,wind,dayL,reduce,tt){
  const nCl=Math.round(cover/100*9);if(!nCl||!SKYV.clouds)return;
  const span=Math.max(SKYV.W,SKYV.H)*1.4,drift=reduce?0:tt*(1.5+wind*.35);
  for(let i=0;i<nCl&&i<SKYV.clouds.length;i++){
    const cd=SKYV.clouds[i],cw=v.R*1.2*cd.s,ch=cw*.52;
    const px=-span*.2+((cd.u*span+drift*cd.sp)%span+span)%span-cw/2,py=cd.v*SKYV.H-ch/2;
    x.globalAlpha=(.18+.22*cover/100)*(.4+.6*dayL);x.drawImage(SKYV.sprites[dayL>.3?"day":"night"][cd.k],px,py,cw,ch);
  }
  x.globalAlpha=1;
}
// 🌃 noc: mestá svietia teplým svetlom (veľké mestá viac), lietadlá vidno hlavne podľa svetiel
function skyMapCity(x,night){
  if(night<.05||typeof TOWNS==="undefined")return;
  const zk=Math.pow(2,(SKYM.map.getZoom()-9)*.6),W=SKYV.W,H=SKYV.H;x.globalCompositeOperation="lighter";
  TOWNS.forEach((t,i)=>{const [px,py]=skyMapLLXY(t[1],t[2]);if(px<-80||py<-80||px>W+80||py>H+80)return;
    const k=t[4]??i,r=Math.min(180,(k<2?50:k<8?32:k<25?22:15)*zk),al=night*(k<8?.75:.6);
    skyLamp(x,px,py,"255,190,110",r,al);skyLamp(x,px,py,"255,236,190",r*.3,al*.9)});
  x.globalCompositeOperation="source-over";
}
// 3D detail: pod lietadlom ubiehajú kúsky oblakov, je cítiť rýchlosť
function skyMapWisps(x,W,H,cover,dayL,reduce,dt){
  const cp=SKYM.hex&&SKYV.planes.get(SKYM.hex);if(!cp||!cp.a||!SKYV.sprites||reduce)return;
  if(!SKYV.wisps){SKYV.wisps=[];for(let i=0;i<6;i++)SKYV.wisps.push({u:Math.random(),v:Math.random(),s:.6+Math.random()*.8,k:i%((SKYV.sprites.day||[]).length||1)})}
  const r=(cp.trk-SKYM.brg)*SKY_R,sp=110*Math.max(.4,(cp.a.spd||600)/800),vx=-Math.sin(r)*sp,vy=Math.cos(r)*sp,n=Math.round(2+Math.min(100,cover)/100*4);
  for(let i=0;i<n;i++){const w=SKYV.wisps[i],cw=Math.min(W,H)*.55*w.s,ch=cw*.5;
    w.u=((w.u+vx*dt/(W+cw))%1+1)%1;w.v=((w.v+vy*dt/(H+ch))%1+1)%1;
    const px=w.u*(W+cw)-cw,py=w.v*(H+ch)-ch;x.globalAlpha=(.16+.14*cover/100)*(.35+.65*dayL);x.drawImage(SKYV.sprites[dayL>.3?"day":"night"][w.k],px,py,cw,ch)}
  x.globalAlpha=1;
}
// hráč na mape, kompas, „Práve letí nad…“ v 3D
function skyMapMarks(x,now,reduce){
  const m=SKYM.map,v=SKYV.view,tt=now/1000;
  const [ux,uy]=skyMapLLXY(S.pos.lat,S.pos.lon);
  if(ux>-20&&ux<SKYV.W+20&&uy>-20&&uy<SKYV.H+20){
    const pu=reduce?0:(tt%2.4)/2.4;
    x.strokeStyle="rgba(109,255,199,"+(.7*(1-pu))+")";x.lineWidth=2;x.beginPath();x.arc(ux,uy,8+pu*26,0,6.283);x.stroke();
    x.fillStyle="#6dffc7";x.strokeStyle="#04140e";x.lineWidth=2.5;x.beginPath();x.arc(ux,uy,7,0,6.283);x.fill();x.stroke();
    if(SKYM.mode==="over"){x.font="800 12px Inter,system-ui,sans-serif";x.textAlign="center";x.textBaseline="middle";x.fillStyle="rgba(5,7,15,.6)";x.beginPath();x.roundRect(ux-14,uy+12,28,18,9);x.fill();x.fillStyle="#6dffc7";x.fillText("Ty",ux,uy+21.5)}
  }
  // kompas: šípka na sever
  // kompas: písmeno S (sever) je v kruhu na konci šípky, celý sa otáča spolu
  const cx=36,cy=Math.min(150,v.fb-36),r=(-SKYM.brg)*SKY_R;x.fillStyle="rgba(5,7,15,.6)";x.strokeStyle="rgba(255,255,255,.25)";x.lineWidth=1;x.beginPath();x.arc(cx,cy,23,0,6.283);x.fill();x.stroke();
  x.save();x.translate(cx,cy);x.rotate(r);x.fillStyle="#6dffc7";x.beginPath();x.moveTo(0,-7);x.lineTo(5,4);x.lineTo(-5,4);x.closePath();x.fill();
  x.fillStyle="rgba(255,255,255,.55)";x.beginPath();x.moveTo(0,15);x.lineTo(5,4);x.lineTo(-5,4);x.closePath();x.fill();x.restore();
  x.font="800 11px Inter,system-ui,sans-serif";x.fillStyle="#6dffc7";x.textAlign="center";x.textBaseline="middle";x.fillText("S",cx+Math.sin(r)*14,cy-Math.cos(r)*14+.5);
  // 3D: nad čím práve letí
  const cp=SKYM.mode!=="over"&&SKYM.hex&&SKYV.planes.get(SKYM.hex);
  if(cp&&cp.a){
    const [lo,la]=skyLL(cp.x,cp.y),town=typeof townOf==="function"?townOf({lat:la,lon:lo}):"",a=cp.a;
    const left=Math.max(0,Math.ceil((SKYM_CLOSE+3000-(now-SKYM.t))/1000));
    const t1=town?"Práve letí nad: "+town:"Pozri, nad čím práve letí",t2=skyWinName(a).title+(a.alt?" · "+nf(a.alt/1000,1)+" km":"");
    const fs=SKYV.fs||1,f1="800 "+Math.round(16*fs)+"px Inter,system-ui,sans-serif",f2="600 "+Math.round(12*fs)+"px Inter,system-ui,sans-serif";
    x.font=f1;const w1=x.measureText(t1).width;x.font=f2;const w2=x.measureText(t2).width;
    const bw=Math.max(w1,w2)+32,bh=48*fs,bx=Math.max(12,Math.min(v.fr-bw-12,v.fr/2-bw/2)),by=Math.min(SKYV.H*.2,110);
    x.fillStyle="rgba(5,7,15,.62)";x.beginPath();x.roundRect(bx,by,bw,bh,16);x.fill();
    // ubúdajúci pásik: koľko ešte zostáva priblíženie
    x.fillStyle="rgba(109,255,199,.85)";x.fillRect(bx+16,by+bh-5,(bw-32)*Math.min(1,left/((SKYM_CLOSE+3000)/1000)),2);
    x.textAlign="center";x.textBaseline="middle";x.font=f1;x.fillStyle="#fff";x.fillText(t1,bx+bw/2,by+17*fs);
    x.font=f2;x.fillStyle="#c3cfe6";x.fillText(t2,bx+bw/2,by+34*fs);
  }
}
/* ✈️ 3D model lietadla (v218): jednoduchý nízkopolygónový model kreslený na plátno, bez ďalšej knižnice.
   Os x = pravé krídlo, y = nos, z = hore; jednotka = polovica dĺžky lietadla. Smerovka má farbu aerolínie. */
const SKY3={mesh:new Map()};
const SKY3_TAIL={RYR:[7,53,144],WZZ:[198,0,126],DLH:[10,29,61],AUA:[228,0,43],SWR:[226,0,26],THY:[200,16,46],TKJ:[227,10,23],PGT:[251,185,0],KLM:[0,161,222],AFR:[0,33,87],BAW:[7,90,170],EZY:[255,102,0],UAE:[215,25,33],QTR:[92,6,50],LOT:[12,45,130],TVS:[0,59,122],CSA:[0,66,122],ETD:[181,142,75],ELY:[0,51,160],FIN:[11,21,96],SAS:[0,15,79],IBE:[215,25,45],AEE:[0,51,102],CPA:[0,101,100],SIA:[249,159,28],FDX:[77,20,140],UPS:[53,28,21],DHK:[255,204,0],BCS:[255,204,0],EWG:[166,0,93],VLG:[255,204,0],ENT:[0,82,155],ROT:[0,45,114],TAP:[0,163,81],BEL:[0,38,84],ITY:[0,71,171],AZA:[0,71,171],ICE:[0,40,85],NOZ:[213,0,50],SXS:[255,204,0],CFG:[255,204,0],TOM:[0,163,224],JET:[0,0,0],KAL:[0,103,172],AIC:[227,24,55],CCA:[221,0,0],ANA:[19,68,155],JAL:[204,0,0],ETH:[0,128,0],RJA:[0,0,0],MSR:[0,46,109],SVA:[0,106,77],OMA:[166,126,58],KZR:[0,123,164]};
function sky3Mesh(kind){
  if(SKY3.mesh.has(kind))return SKY3.mesh.get(kind);
  const V=[],T=[],add=(x,y,z)=>(V.push(x,y,z),V.length/3-1);
  // T: [i,j,k, farba, uzavretý (dá sa skryť zadná strana), stredX,stredY,stredZ pre smer normály]
  const tri=(i,j,k,col,closed,c)=>T.push([i,j,k,col,closed,c]);
  const quad=(a,b,c,d,col,closed,ctr)=>{tri(a,b,c,col,closed,ctr);tri(a,c,d,col,closed,ctr)};
  const heli=kind==="heli",K=SKY_KIND[kind]||SKY_KIND.jet;
  const R=heli?.2:kind==="heavy"||kind==="quad"?.085:kind==="prop"?.075:kind==="glider"?.05:.072;
  // trup: prierezy od nosa po chvost (8 strán), chvost sa dvíha
  const prof=heli?[[1,0],[.9,.6],[.7,.95],[.3,1],[-.05,.9],[-.2,.45],[-.25,.3]]:[[1,0],[.95,.42],[.86,.75],[.7,.95],[.4,1],[-.35,1],[-.62,.9],[-.8,.62],[-.93,.34],[-1,.12]];
  const N=8,rings=[];
  for(const [y,f] of prof){const zc=heli?0:y<-.45?(-.45-y)*.12:0,r=R*f,ring=[];
    for(let k=0;k<N;k++){const an=k/N*Math.PI*2;ring.push(add(Math.sin(an)*r,y,zc+Math.cos(an)*r*(heli?1.05:1)))}rings.push({ring,y,zc})}
  for(let i=0;i<rings.length-1;i++){const A=rings[i],B=rings[i+1];
    for(let k=0;k<N;k++){const k2=(k+1)%N,top=k===0||k===N-1||k2===0;
      // farby trupu po pásoch: vrch, bok dole, brucho (podľa aerolínie), tmavé okná kokpitu vpredu
      const col=!heli&&i===1&&(k===0||k===N-1||k===1)?"win":(k===3||k===4)?"belly":(k===2||k===5)?"side":"body";
      quad(A.ring[k],B.ring[k],B.ring[k2],A.ring[k2],col,true,[0,(A.y+B.y)/2,(A.zc+B.zc)/2])}}
  {const L=rings[rings.length-1],c=add(0,L.y-.01,L.zc);for(let k=0;k<N;k++)tri(L.ring[k],L.ring[(k+1)%N],c,"body",false)}
  if(heli){
    // chvostový nosník a smerovka
    const b0=add(-.03,-.25,.05),b1=add(.03,-.25,.05),b2=add(.02,-1,.1),b3=add(-.02,-1,.1);quad(b0,b1,b2,b3,"body",false);
    const f0=add(0,-.85,.1),f1=add(0,-1,.1),f2=add(0,-1.02,.32),f3=add(0,-.92,.3);quad(f0,f1,f2,f3,"tail",false);
    const m0=add(0,0,.21),m1=add(0,0,.27);
    const out={V:new Float32Array(V),T,R,heli:true,lights:[[-.2,0,0],[.2,0,0]],rotor:m1,eng:[]};SKY3.mesh.set(kind,out);return out;
  }
  // krídla (mierne do V), pre vrtuľové vysoko na trupe a bez šípu
  const gl=kind==="glider",span=K.span,high=kind==="prop"||gl,wz=high?R*.85:-R*.35,sweep=gl?0:high?.02:kind==="rj"?.2:.26;
  const rootLE=gl?.36:high?.2:.18,rootTE=gl?.2:high?-.02:-.16,tipC=gl?.07:high?.14:.11;
  for(const sg of [-1,1]){
    const a=add(sg*R*.8,rootLE,wz),b=add(sg*span,rootLE-sweep,wz+(high?0:.07)),c=add(sg*span,rootLE-sweep-tipC,wz+(high?0:.07)),d=add(sg*R*.8,rootTE,wz);
    quad(a,b,c,d,"wing",false);
    // winglet
    if(!high&&kind!=="rj"){const e=add(sg*span,rootLE-sweep-tipC*.9,wz+.07),f=add(sg*span*1.01,rootLE-sweep-tipC*.9,wz+.15),g=add(sg*span*1.01,rootLE-sweep-tipC*.3,wz+.15);tri(b,e,f,"tail",false);tri(b,f,g,"tail",false)}
  }
  // motory: valce pod krídlom (alebo vzadu pri trupe)
  const eng=[];
  const engAt=(ex,ey,ez,er,el)=>{const M=6,r0=[],r1=[];for(let k=0;k<M;k++){const an=k/M*Math.PI*2;r0.push(add(ex+Math.sin(an)*er,ey+el/2,ez+Math.cos(an)*er));r1.push(add(ex+Math.sin(an)*er*.8,ey-el/2,ez+Math.cos(an)*er*.8))}
    for(let k=0;k<M;k++){const k2=(k+1)%M;quad(r0[k],r1[k],r1[k2],r0[k2],"eng",true,[ex,ey,ez])}
    const c=add(ex,ey+el/2+.001,ez);for(let k=0;k<M;k++)tri(r0[k],r0[(k+1)%M],c,"intake",false);eng.push([ex,ey+el/2+.02,ez,er])};
  if(kind==="rj")for(const sg of [-1,1])engAt(sg*(R+.06),-.55,R*.4,.045,.2);
  else for(const e of K.eng||[])for(const sg of [-1,1]){const ey=rootLE-sweep*(e/span)+.06;engAt(sg*e,ey,wz+(high?.04:-.07),high?.035:kind==="heavy"||kind==="quad"?.06:.052,high?.26:.24)}
  // chvost: smerovka (farba aerolínie) a výškovky (pri T-chvoste hore)
  const tTail=kind==="rj"||kind==="prop"||gl,zt=(-.45+1)*.12,finH=kind==="heavy"||kind==="quad"?.36:.3;
  {const a=add(0,-.62,R*.6),b=add(0,-.98,zt+R*.3),c=add(0,-1.04,zt+finH),d=add(0,-.88,zt+finH);quad(a,b,c,d,"tail",false)}
  const hz=tTail?zt+finH*.95:zt+R*.2,hy=tTail?-.9:-.82;
  for(const sg of [-1,1]){const a=add(sg*.02,hy,hz),b=add(sg*.34,hy-.12,hz+.03),c=add(sg*.34,hy-.2,hz+.03),d=add(sg*.02,hy-.17,hz);quad(a,b,c,d,"wing",false)}
  const out={V:new Float32Array(V),T,R,heli:false,lights:[[-span,rootLE-sweep-tipC*.5,wz+.07],[span,rootLE-sweep-tipC*.5,wz+.07]],eng,prop:kind==="prop"};
  SKY3.mesh.set(kind,out);return out;
}
const SKY3_COL={body:[244,246,250],side:[238,241,246],belly:[214,220,229],wing:[200,207,218],eng:[176,184,197],intake:[40,44,52],win:[30,38,58]};
// farby aerolínií: vrch trupu, bok dole, brucho, smerovka, motory (čo chýba, ostane biele a sivé)
const W_=[248,249,252];
const SKY3_LIV={
  WZZ:{tail:[198,0,126],eng:[198,0,126],belly:[226,228,236]},
  RYR:{side:[16,48,128],belly:[7,40,110],tail:[7,53,144],eng:[7,53,144]},
  DLH:{tail:[10,29,61],eng:[230,232,238],belly:[200,205,214]},
  AUA:{tail:[228,0,43],belly:[228,0,43],eng:[236,238,242]},
  SWR:{tail:[226,0,26],eng:[236,238,242]},
  EZY:{tail:[255,102,0],eng:[255,102,0],belly:[236,238,242]},
  KLM:{body:[0,161,222],side:[0,150,210],belly:[240,242,246],tail:[0,161,222],eng:[0,161,222]},
  BAW:{side:[200,205,214],belly:[22,40,90],tail:[7,90,170],eng:[22,40,90]},
  THY:{tail:[200,16,46],eng:[200,16,46],belly:[214,218,226]},
  UAE:{tail:[215,25,33],belly:[226,228,232],eng:[214,216,220]},
  QTR:{tail:[92,6,50],eng:[92,6,50],side:[226,226,230],belly:[200,200,206]},
  LOT:{tail:[12,45,130],eng:[12,45,130]},
  TVS:{tail:[0,59,122],eng:[0,59,122]},
  CSA:{tail:[0,66,122],eng:[236,238,242]},
  TOM:{tail:[0,163,224],eng:[0,163,224],belly:[208,226,240]},
  PGT:{tail:[251,185,0],eng:[251,185,0]},
  EWG:{tail:[166,0,93],eng:[166,0,93]},
  FDX:{body:[77,20,140],side:[240,242,246],belly:[220,222,230],tail:[77,20,140],eng:[236,238,242]},
  UPS:{body:[83,56,40],side:[83,56,40],belly:[70,46,32],tail:[83,56,40],eng:[83,56,40]},
  DHK:{body:[255,204,0],side:[255,204,0],belly:[214,6,22],tail:[255,204,0],eng:[255,204,0]},
  BCS:{body:[255,204,0],side:[255,204,0],belly:[214,6,22],tail:[255,204,0],eng:[255,204,0]},
  ETD:{tail:[181,142,75],belly:[214,206,190],eng:[214,206,190]},
  SAS:{tail:[0,15,79],eng:[0,15,79],belly:[214,218,226]},
  AFR:{tail:[0,33,87],eng:[236,238,242]},
  FIN:{tail:[11,21,96],eng:[236,238,242]},
  IBE:{tail:[215,25,45],eng:[255,190,0]},
  VLG:{tail:[255,204,0],eng:[90,92,96],belly:[210,212,216]},
  ROT:{tail:[0,45,114],eng:[0,45,114]},
  TAP:{tail:[0,163,81],eng:[218,0,40]},
  ITY:{tail:[0,71,171],eng:[0,71,171]},
  NOZ:{tail:[213,0,50],eng:[236,238,242]},
  ENT:{tail:[0,82,155],eng:[0,82,155]},
  AEE:{tail:[0,51,102],eng:[0,51,102]},
  ELY:{tail:[0,51,160],eng:[236,238,242]},
  SXS:{tail:[255,204,0],eng:[255,204,0]},
  CFG:{tail:[255,204,0],eng:[255,204,0]},
  MSR:{tail:[0,46,109],eng:[0,46,109]}
};
// vykreslenie: otočenie (náklon, smer), pohľad kamery podľa sklonu mapy, svetlo zhora od slnka, skrytie odvrátených stien
function sky3Draw(x,cx,cy,sz,yaw,pitch,roll,kind,liv,dim,al,tt,reduce){
  const M=sky3Mesh(kind),V=M.V,n=V.length/3,P=new Float32Array(n*3);
  const cy_=Math.cos(yaw),sy_=Math.sin(yaw),cr=Math.cos(roll),sr=Math.sin(roll),cp=Math.cos(pitch),sp=Math.sin(pitch);
  const tf=(X,Y,Z,o,i)=>{const x1=X*cr+Z*sr,z1=Z*cr-X*sr,wx=x1*cy_+Y*sy_,wy=-x1*sy_+Y*cy_;o[i]=cx+wx*sz;o[i+1]=cy-(wy*cp+z1*sp)*sz;o[i+2]=z1*cp-wy*sp};
  const W=new Float32Array(n*3);
  for(let i=0;i<n;i++){const X=V[i*3],Y=V[i*3+1],Z=V[i*3+2],x1=X*cr+Z*sr,z1=Z*cr-X*sr;W[i*3]=x1*cy_+Y*sy_;W[i*3+1]=-x1*sy_+Y*cy_;W[i*3+2]=z1;tf(X,Y,Z,P,i*3)}
  const L=[-.35,-.45,.82],vv=[0,-sp,cp],list=[];
  // lesk kovu od slnka (polovičný vektor medzi svetlom a pohľadom)
  let hx=L[0]+vv[0],hy=L[1]+vv[1],hz=L[2]+vv[2];{const hl=Math.hypot(hx,hy,hz)||1;hx/=hl;hy/=hl;hz/=hl}
  for(const t of M.T){
    const [i,j,k,col,closed,ctr]=t;
    const ax=W[j*3]-W[i*3],ay=W[j*3+1]-W[i*3+1],az=W[j*3+2]-W[i*3+2],bx=W[k*3]-W[i*3],by=W[k*3+1]-W[i*3+1],bz=W[k*3+2]-W[i*3+2];
    let nx=ay*bz-az*by,ny=az*bx-ax*bz,nz=ax*by-ay*bx;const ln=Math.hypot(nx,ny,nz)||1;nx/=ln;ny/=ln;nz/=ln;
    if(closed){
      // normála smerom von zo stredu časti
      const mx=(W[i*3]+W[j*3]+W[k*3])/3,my=(W[i*3+1]+W[j*3+1]+W[k*3+1])/3,mz=(W[i*3+2]+W[j*3+2]+W[k*3+2])/3;
      let qx=ctr[0],qy=ctr[1],qz=ctr[2];const x1=qx*cr+qz*sr,z1=qz*cr-qx*sr;qx=x1*cy_+qy*sy_;qy=-x1*sy_+ctr[1]*cy_;qz=z1;
      if(nx*(mx-qx)+ny*(my-qy)+nz*(mz-qz)<0){nx=-nx;ny=-ny;nz=-nz}
      if(nx*vv[0]+ny*vv[1]+nz*vv[2]<-.05)continue;
    }
    const d=(P[i*3+2]+P[j*3+2]+P[k*3+2])/3,sh=.5+.5*Math.abs(nx*L[0]+ny*L[1]+nz*L[2]);
    const c=liv[col]||(col==="side"&&liv.body)||SKY3_COL[col]||liv.tail,spec=col==="win"||col==="intake"?0:Math.pow(Math.max(0,nx*hx+ny*hy+nz*hz),18)*.45;list.push([d,i,j,k,c,sh,spec]);
  }
  list.sort((a,b)=>a[0]-b[0]);
  x.save();x.globalAlpha=al;x.lineJoin="round";x.lineWidth=.6;
  for(const [,i,j,k,c,sh,spec] of list){
    const f=sh*dim,g=255*spec*dim,st="rgb("+Math.min(255,c[0]*f+g|0)+","+Math.min(255,c[1]*f+g|0)+","+Math.min(255,c[2]*f+g|0)+")";
    x.fillStyle=st;x.strokeStyle=st;x.beginPath();x.moveTo(P[i*3],P[i*3+1]);x.lineTo(P[j*3],P[j*3+1]);x.lineTo(P[k*3],P[k*3+1]);x.closePath();x.fill();x.stroke();
  }
  const o=[0,0,0];
  // rad okien na boku, ktorý je otočený ku kamere (len keď je lietadlo dosť veľké)
  if(!M.heli&&sz>36){
    for(const sg of [-1,1]){
      const x1=sg*cr,z1=-sg*sr,ny=-x1*sy_,nz=z1;if(ny*vv[1]+nz*vv[2]<.08)continue;
      const r=Math.max(.7,sz*.007),wx=sg*M.R*.93,wz=M.R*.32;x.fillStyle="rgba(24,30,46,"+(.75*dim)+")";
      for(let k=0;k<16;k++){const yy=.6-k*.068;tf(wx,yy,wz,o,0);x.beginPath();x.arc(o[0],o[1],r,0,6.283);x.fill()}
      if(liv.stripe){x.strokeStyle="rgb("+liv.stripe+")";x.lineWidth=Math.max(1,sz*.01);x.beginPath();tf(wx,.75,M.R*.05,o,0);x.moveTo(o[0],o[1]);tf(wx,-.6,M.R*.05,o,0);x.lineTo(o[0],o[1]);x.stroke()}
    }
  }
  // vrtule a rotor: točiaci sa priesvitný kotúč
  if(M.prop)for(const e of M.eng){tf(e[0],e[1],e[2],o,0);x.fillStyle="rgba(40,46,60,.25)";x.beginPath();x.ellipse(o[0],o[1],e[3]*3.2*sz,e[3]*3.2*sz*Math.max(.25,Math.abs(Math.sin(pitch))),0,0,6.283);x.fill();
    if(!reduce){const an=tt*40;x.strokeStyle="rgba(30,34,44,.5)";x.lineWidth=Math.max(1,sz*.012);x.beginPath();x.moveTo(o[0]-Math.cos(an)*e[3]*3*sz,o[1]-Math.sin(an)*e[3]*3*sz*.6);x.lineTo(o[0]+Math.cos(an)*e[3]*3*sz,o[1]+Math.sin(an)*e[3]*3*sz*.6);x.stroke()}}
  if(M.heli){tf(0,0,.27,o,0);x.fillStyle="rgba(30,34,44,.18)";x.beginPath();x.ellipse(o[0],o[1],.95*sz,.95*sz*Math.max(.3,Math.cos(pitch)),0,0,6.283);x.fill();
    if(!reduce){x.strokeStyle="rgba(30,34,44,.55)";x.lineWidth=Math.max(1.2,sz*.025);for(let b=0;b<2;b++){const an=tt*16+b*Math.PI/2;x.beginPath();x.moveTo(o[0]-Math.cos(an)*.95*sz,o[1]-Math.sin(an)*.95*sz*Math.cos(pitch));x.lineTo(o[0]+Math.cos(an)*.95*sz,o[1]+Math.sin(an)*.95*sz*Math.cos(pitch));x.stroke()}}}
  x.restore();
  return (X,Y,Z)=>{tf(X,Y,Z,o,0);return [o[0],o[1]]};
}
function sky3Tail(a){const c=SKY3_TAIL[String(a.call||"").slice(0,3).toUpperCase()];return c||[150,160,176]}
// celé farby lietadla: aerolínia (ak ju poznáme), inak biele so smerovkou podľa volacieho znaku
function sky3Liv(a){
  if(a.priv)return {tail:[150,160,176]};
  const k=String(a.call||"").slice(0,3).toUpperCase(),L=SKY3_LIV[k];
  return L?{...L,tail:L.tail||sky3Tail(a)}:{tail:sky3Tail(a)};
}
function skyWinFrame(){
  SKYV.raf=0;
  const w=$("skyWin");if(!w||w.hidden)return;
  const now=Date.now(),reduce=matchMedia("(prefers-reduced-motion: reduce)").matches;
  if(!document.hidden&&skyWinSize()){
    const c=$("swSky"),x=c.getContext("2d"),{W,H,dpr}=SKYV,v=SKYV.view,tt=now/1000,raw=now-(SKYV.last||now),dt=Math.min(.2,raw/1000);SKYV.last=now;
    skyPerf(raw);
    x.setTransform(dpr,0,0,dpr,0,0);
    if(!SKYM.map&&!SKYM.fail&&!SKYM.loading)skyMapInit();
    const MAP=skyMapOn();w.classList.toggle("swMapOn",MAP);$("swAttr").hidden=!MAP;
    if(MAP){x.clearRect(0,0,W,H);skyMapCam(now)}
    const A=skyAstro(now),sq=skyEcl(A,skySunLon(A)),sun=skyAltAz(A,sq.ra,sq.dec);
    const night=Math.max(0,Math.min(1,(-sun.alt-2)/8)),dayL=Math.max(0,Math.min(1,(sun.alt+2)/10)),dusk=Math.max(0,1-Math.abs(sun.alt+2)/9);
    const [zen,hor]=skyPalette(sun.alt),wx=typeof weatherHere==="function"?weatherHere():null,SR=typeof skyrFrame==="function",cur=SR?skyrCur(wx&&wx.current):wx&&wx.current||{};
    const cover=cur.cloud_cover!=null?cur.cloud_cover:22,wind=cur.wind_speed_10m!=null?cur.wind_speed_10m:12,bloom=SR?(skyrFrame(cur,dt,wind),skyrBloom(night)):1;
    if(!MAP){
    // 1) obloha: zenit v strede, svetlejší opar pri obzore
    const gR=Math.max(v.R*1.02,Math.hypot(Math.max(v.cx,W-v.cx),Math.max(v.cy,H-v.cy))),gk=v.R/gR;
    const g=x.createRadialGradient(v.cx,v.cy,0,v.cx,v.cy,gR);
    g.addColorStop(0,skyRGB(zen));g.addColorStop(.6*gk,skyRGB(skyMix(zen,hor,.4)));g.addColorStop(.9*gk,skyRGB(skyMix(zen,hor,.8)));g.addColorStop(1,skyRGB(skyMix(zen,hor,.92)));
    x.fillStyle=g;x.fillRect(0,0,W,H);
    // svetlo od slnka pod obzorom (súmrak): teplejšia strana oblohy
    if(dusk>.05&&sun.alt<6){const [sx,sy]=skyProject(-4,sun.az),dg=x.createRadialGradient(sx,sy,0,sx,sy,v.R*1.3);dg.addColorStop(0,"rgba(255,150,90,"+(.45*dusk)+")");dg.addColorStop(1,"rgba(255,120,90,0)");x.fillStyle=dg;x.fillRect(0,0,W,H)}
    // 2) Mliečna cesta a hviezdy na skutočných miestach (pomaly sa otáčajú okolo Polárky)
    const starA=night*(1-Math.min(.85,cover/100*.9));
    if(starA>.02){
      x.globalCompositeOperation="lighter";
      for(const m of SKYV.mw){const q=skyAltAz(A,m.ra,m.dec);if(q.alt<-40)continue;const [px,py]=skyProject(q.alt,q.az);x.globalAlpha=starA*m.a*.05;x.fillStyle="#cfd8ff";x.beginPath();x.arc(px,py,m.r*v.R*.008,0,6.283);x.fill();x.globalAlpha=starA*m.a*.5;x.fillRect(px,py,.8,.8)}
      for(const st of SKYV.stars){
        const q=skyAltAz(A,st.ra,st.dec);if(q.alt<-40)continue;const [px,py]=skyProject(q.alt,q.az);
        const tw=reduce?1:.7+.3*Math.sin(tt*st.s+st.p)*(q.alt<25?1.6:1),r=Math.max(.35,1.9-st.m*.32)*(v.R/380+.5)*.8;
        x.globalAlpha=Math.min(1,starA*tw*Math.max(.18,1.15-st.m*.2)*(q.alt<8?Math.max(.45,.75+q.alt/32):1));x.fillStyle="rgb("+st.c+")";x.beginPath();x.arc(px,py,r,0,6.283);x.fill();
        if(st.m<1.2){const al=x.globalAlpha*.45;x.globalAlpha=1;skyLamp(x,px,py,st.c,r*5,al)}
      }
      x.globalAlpha=1;x.globalCompositeOperation="source-over";
      // padajúca hviezda raz za čas
      if(!reduce&&starA>.4){
        if(!SKYV.meteor&&now>SKYV.nextMeteor){if(SKYV.nextMeteor){const a0=Math.random()*6.283,rr=v.R*(.15+Math.random()*.55);SKYV.meteor={x:v.cx+rr*Math.cos(a0),y:v.cy+rr*Math.sin(a0),a:Math.random()*6.283,t0:now,len:v.R*(.25+Math.random()*.25)}}SKYV.nextMeteor=now+25e3+Math.random()*50e3}
        const mt=SKYV.meteor;if(mt){const k=(now-mt.t0)/900;if(k>1)SKYV.meteor=null;else{const hx=mt.x+Math.cos(mt.a)*mt.len*k,hy=mt.y+Math.sin(mt.a)*mt.len*k,tl=mt.len*.35,mg=x.createLinearGradient(hx,hy,hx-Math.cos(mt.a)*tl,hy-Math.sin(mt.a)*tl);
          mg.addColorStop(0,"rgba(255,255,255,"+(starA*(1-k))+")");mg.addColorStop(1,"rgba(255,255,255,0)");x.strokeStyle=mg;x.lineWidth=1.6;x.lineCap="round";x.beginPath();x.moveTo(hx,hy);x.lineTo(hx-Math.cos(mt.a)*tl,hy-Math.sin(mt.a)*tl);x.stroke()}}
      }
    }
    // 3) slnko a mesiac na skutočných miestach
    if(sun.alt>-1){
      // nízke slnko je väčšie a oranžovejšie
      const sc=SR?skyrSunCol(sun.alt):{c0:[255,252,235],c1:[255,236,190],s:1};
      const [sx,sy]=skyProject(sun.alt,sun.az),sr=v.R*.9*sc.s,k=Math.min(1,(sun.alt+1)/5)*(1-cover/160);
      const sg=x.createRadialGradient(sx,sy,0,sx,sy,sr);sg.addColorStop(0,skyRGB(sc.c0,.98*k));sg.addColorStop(.035*sc.s,skyRGB(sc.c0,.9*k));sg.addColorStop(.12,skyRGB(sc.c1,.35*k));sg.addColorStop(1,skyRGB(sc.c1,0));
      x.fillStyle=sg;x.beginPath();x.arc(sx,sy,sr,0,6.283);x.fill();
    }
    const mo=skyMoon(A);
    if(mo.alt>-1){
      const [mx,my]=skyProject(mo.alt,mo.az),mr=Math.max(9,v.R*.035),vis=Math.min(1,(mo.alt+1)/4)*(.35+.65*(1-dayL*.75))*(1-cover/180);
      const [sx,sy]=skyProject(Math.max(-60,sun.alt),sun.az),ang=Math.atan2(sy-my,sx-mx);
      if(dayL<.8)skyLamp(x,mx,my,"220,230,255",mr*(5+mo.k*6),.22*vis*mo.k*(1-dayL));
      x.save();x.translate(mx,my);x.rotate(ang);
      x.globalAlpha=vis*.18;x.fillStyle="#9aa6c8";x.beginPath();x.arc(0,0,mr,0,6.283);x.fill();
      x.globalAlpha=vis;x.fillStyle="#f4f1e6";x.beginPath();
      const rx=mr*Math.abs(1-2*mo.k);x.arc(0,0,mr,-Math.PI/2,Math.PI/2,false);x.ellipse(0,0,Math.max(.01,rx),mr,0,Math.PI/2,-Math.PI/2,mo.k<.5);x.fill();
      x.globalAlpha=vis*.1;x.fillStyle="#7d7f8c";for(const [ox,oy,orr] of [[.25,-.3,.22],[-.2,.15,.28],[.35,.35,.16]]){x.beginPath();x.arc(ox*mr,oy*mr,orr*mr,0,6.283);x.fill()}
      x.restore();x.globalAlpha=1;
    }
    // 3b) 🛰️ ISS, Tiangong a jasné satelity: svetielko s menovkou (v noci jasné, cez deň len slabá značka)
    if(typeof SPACE!=="undefined"&&S.pos){
      for(const st of SPACE.visibleNow().slice(0,12)){
        const big=st.kind==="iss"||st.kind==="css";if(!big&&!st.sunlit)continue;
        const [qx,qy]=skyProject(st.el,st.az),al=st.sunlit?1:.45;
        x.globalCompositeOperation="lighter";skyLamp(x,qx,qy,"235,245,255",big?16:7,.8*al);x.globalCompositeOperation="source-over";
        x.fillStyle="rgba(255,255,255,"+al+")";x.beginPath();x.arc(qx,qy,big?3.2:1.8,0,6.283);x.fill();
        if(big){x.font="700 12px Inter,system-ui,sans-serif";x.textAlign="left";x.textBaseline="middle";const lab=st.kind==="iss"?"ISS":"Tiangong";const tw=x.measureText(lab).width;
          x.fillStyle="rgba(5,7,15,.5)";x.beginPath();x.roundRect(qx+10,qy-10,tw+14,20,10);x.fill();x.fillStyle="#cfe3ff";x.fillText(lab,qx+17,qy+.5);
          if(st.el>10&&!SKYV.issAl){SKYV.issAl=true;skyAlert("🛰️ "+(st.kind==="iss"?"Vesmírna stanica ISS":"Stanica Tiangong")+" je nad obzorom",st.sunlit?"Hľadaj jasnú hviezdu, ktorá sa pohybuje "+swDir(SW_LOC,st.az):"Je svetlo, voľným okom ju teraz neuvidíš","var(--c-action)",2,false)}}
      }
    }
    if(SR)skyrSky(x,v,W,H,cover,night);
    }
    // 4) lietadlá: stopy, telo, svetlá (menovky až nad mrakmi)
    skyTrack(now);
    if(MAP){skyMapHaze(x,W,H,night);skyMapCity(x,night);if(SR)skyrMapGround(x,night,dayL,now,cover);skyMapClouds(x,v,cover,wind,dayL,reduce,tt);if(SKYM.mode!=="over"&&(SKYV.q||0)<2)skyMapWisps(x,W,H,cover,dayL,reduce,dt)}
    const base=Math.min(v.R*2,Math.max(W,H)*.7)*.032,focus=SWIN.focus,gps=SWIN.gps,alt0=(S.pos&&S.pos.alt)||0;SKYV.hit=[];
    const list=MAP?[...SKYV.planes.values()].sort((a,b)=>(a.a.alt||0)-(b.a.alt||0)):[...SKYV.planes.values()].filter(p=>p.el>-1).sort((a,b)=>a.el-b.el),windPx=MAP?0:v.R*.0009*(4+wind*.25);
    const mapBase=Math.max(18,Math.min(34,Math.min(W,H)*.03));
    if(MAP){
      // fokus navrchu; lietadlá blízko seba sa v prehľade zmenšia, aby nevzniklo klbko
      const fh=focus&&focus.hex,fi=list.findIndex(q=>q.hex===fh);if(fi>=0)list.push(list.splice(fi,1)[0]);
      for(const p of list){let nd=1e9;if(p.sx!=null)for(const q of list)if(q!==p&&q.sx!=null)nd=Math.min(nd,Math.hypot(q.sx-p.sx,q.sy-p.sy));
        const tg=p.hex===fh||SKYM.mode!=="over"?1:Math.max(.5,Math.min(1,nd/(mapBase*2.8)));p.dc=p.dc==null?tg:p.dc+(tg-p.dc)*.08}
    }
    if(SR)skyrPre(x,v,W,H,MAP,alt0,now,tt,night,reduce);
    let load=0;const zenC=[];
    for(const p of list){
      const a=p.a,mp=MAP?skyMapXY(p.x,p.y,a.alt):null,[px,py]=MAP?mp:skyProject(p.el,p.bear);
      p.sx=p.sx==null?px:p.sx+(px-p.sx)*.18;p.sy=p.sy==null?py:p.sy+(py-p.sy)*.18;
      const isF=focus&&a.hex===focus.hex,kind=skyKind(a),K=SKY_KIND[kind],fade=Math.min(1,(now-p.born)/1500)*(MAP?1:Math.min(1,(p.el+1)/3))*(SR?skyrVis(p):1),fadeL=Math.min(1,fade/Math.sqrt(SR?skyrVis(p):1));
      // ešte na slnku, hoci na zemi je už šero (zapadajúce slnko osvetľuje lietadlo zospodu)
      const glow=SR&&!MAP?skyrSunlit(a,sun.alt):0;
      const near3=MAP&&SKYM.mode!=="over"&&a.hex===SKYM.hex;
      p.sz=MAP?(near3?Math.min(W,H)*.13*Math.max(.8,K.s):mapBase*K.s*(isF?1.35:1)*(p.dc||1)):base*K.s*(.42+1.3*Math.pow(Math.max(0,p.el)/90,1.15))*(isF?1.2:1);const sz=p.sz;
      const rot=MAP?(p.trk-SKYM.brg)*SKY_R:p.trk*SKY_R;
      if(p.el>20)load+=Math.pow((p.el-20)/70,1.6)*(a.alt<3000?1.6:1);
      // kondenzačná stopa: podľa skutočnej vlhkosti a teploty vo výške letu (ak ju poznáme), rozširuje sa a vietor ju unáša
      const cn=typeof contrail==="function"?contrail(a.alt):null,cp=cn?cn.p:a.alt>8000?55:0,near3c=MAP&&SKYM.mode!=="over"&&a.hex===SKYM.hex;
      if(cp>=20&&(a.spd||0)>250){
        const vv=a.spd/3.6,tr0=p.trk*SKY_R,n=Math.round(8+cp*.22),pts=[];
        for(let k=n;k>=1;k--){const age=k*5,tx=p.x-vv*Math.sin(tr0)*age,ty=p.y-vv*Math.cos(tr0)*age,gg=Math.hypot(tx,ty);
          const q=MAP?skyMapXY(tx,ty,a.alt):skyProject(Math.atan2(a.alt-alt0,gg)/SKY_R,(Math.atan2(tx,ty)/SKY_R+360)%360);pts.push([q[0]+windPx*age,q[1]+windPx*age*.3,age])}
        pts.push([p.sx,p.sy,0]);
        const life=n*5,lum=glow>.2&&dayL<.5?"255,176,128":MAP||dayL>.3?"255,255,255":dusk>.3?"255,214,190":"170,182,210",baseA=Math.max(glow*.65*fade,(MAP?(near3c?.7:.55)*(.35+.65*Math.max(dayL,.3)):(.5*dayL+.35*dusk+.1*night))*fade);
        // súvislý pás, ktorý sa za lietadlom rozširuje a rozplýva (bez guličiek)
        const wb=MAP?Math.min(sz,mapBase*1.3)*(near3c?.55:1):sz,tail0=pts[0],head=pts[pts.length-1];
        for(const [wk,ak] of (SKYV.q||0)>=1?[[.8,.9]]:[[2.6,.32],[.8,.9]]){
          const L2=[],R2=[];
          for(let k=0;k<pts.length;k++){
            const a0=pts[Math.max(0,k-1)],a1=pts[Math.min(pts.length-1,k+1)];let dx=a1[0]-a0[0],dy=a1[1]-a0[1];const dl=Math.hypot(dx,dy)||1;dx/=dl;dy/=dl;
            const wd=Math.max(.8,wb*(.12+.88*pts[k][2]/life)*wk*.55);L2.push([pts[k][0]-dy*wd,pts[k][1]+dx*wd]);R2.push([pts[k][0]+dy*wd,pts[k][1]-dx*wd]);
          }
          const gr=x.createLinearGradient(head[0],head[1],tail0[0],tail0[1]);gr.addColorStop(0,"rgba("+lum+","+baseA*ak+")");gr.addColorStop(.12,"rgba("+lum+","+baseA*ak+")");gr.addColorStop(1,"rgba("+lum+",0)");
          x.fillStyle=gr;x.beginPath();x.moveTo(L2[0][0],L2[0][1]);for(let k=1;k<L2.length;k++)x.lineTo(L2[k][0],L2[k][1]);for(let k=R2.length-1;k>=0;k--)x.lineTo(R2[k][0],R2[k][1]);x.closePath();x.fill();
        }
      }
      // vzácnosť: farebná žiara (nezvyčajná zelená, vzácna modrá, epická fialová, legendárna zlatá s lúčmi)
      const tier=a.type&&typeof typeTier==="function"?typeTier(a.type):"c",ro=RORD[tier]||0;p.tier=tier;
      if(ro>=1){
        const col=SKY_RAR[tier],pulse=reduce?1:.75+.25*Math.sin(tt*3+p.sx*.01);
        if(ro>=4&&!reduce){x.save();x.translate(p.sx,p.sy);x.rotate(tt*.4);x.globalCompositeOperation="lighter";
          for(let k=0;k<10;k++){x.rotate(Math.PI/5);const rg=x.createLinearGradient(0,0,0,-sz*5);rg.addColorStop(0,"rgba("+col+","+.35*fade+")");rg.addColorStop(1,"rgba("+col+",0)");x.fillStyle=rg;x.beginPath();x.moveTo(-sz*.18,0);x.lineTo(0,-sz*5*(k%2?.7:1));x.lineTo(sz*.18,0);x.fill()}
          x.restore()}
        x.globalCompositeOperation="lighter";skyLamp(x,p.sx,p.sy,col,sz*(1.6+ro*.55),(.18+ro*.09)*pulse*fade);x.globalCompositeOperation="source-over";
        if(ro>=2&&!reduce){const nS=ro*2;for(let k=0;k<nS;k++){const an=tt*(.8+k*.07)+k*6.283/nS,rr=sz*(1.5+.35*Math.sin(tt*2+k)),sx3=p.sx+Math.cos(an)*rr,sy3=p.sy+Math.sin(an)*rr,ss=1.5+1.8*Math.max(0,Math.sin(tt*4+k*1.7));
          x.fillStyle="rgba("+col+","+.9*fade+")";x.beginPath();x.moveTo(sx3,sy3-ss*2);x.lineTo(sx3+ss*.5,sy3-ss*.5);x.lineTo(sx3+ss*2,sy3);x.lineTo(sx3+ss*.5,sy3+ss*.5);x.lineTo(sx3,sy3+ss*2);x.lineTo(sx3-ss*.5,sy3+ss*.5);x.lineTo(sx3-ss*2,sy3);x.lineTo(sx3-ss*.5,sy3-ss*.5);x.fill()}}
        if(ro>=2&&p.el>0&&!SKYV.alerted.has(a.hex)){SKYV.alerted.add(a.hex);skyAlert(RAR[tier].s+" "+({r:"Vzácne",e:"Epické",l:"Legendárne"}[tier]||RAR[tier].n)+" lietadlo na oblohe!",skyWinName(a).title,"var(--rar-"+tier+")",ro,skyWinNew(a))}
      }
      // prelet nad hlavou: kedy bude lietadlo najbližšie a ako vysoko
      if((a.spd||0)>60){
        const vv=a.spd/3.6,tr=p.trk*SKY_R,vx=vv*Math.sin(tr),vy=vv*Math.cos(tr),tc=-(p.x*vx+p.y*vy)/(vv*vv);
        if(tc>-3&&tc<120){const dx=p.x+vx*tc,dy=p.y+vy*tc,dm=Math.hypot(dx,dy),em=Math.atan2(a.alt-alt0,dm)/SKY_R;
          if(em>=55)zenC.push({p,tc,em,dx,dy,b:(Math.atan2(dx,dy)/SKY_R+360)%360})}
      }
      // mapa: tieň lietadla na zemi pod ním (čím vyššie, tým ďalej a slabší)
      if(MAP&&mp&&mp[2]>0){
        const pc=Math.cos(SKYM.pitch*SKY_R),sa=(sun.az-SKYM.brg)*SKY_R,so=sun.alt>3?sz*Math.min(1.4,.35/Math.tan(sun.alt*SKY_R)):0,ss=sz*(near3?.62:.9);
        x.save();x.globalAlpha=fade*(near3?.34:.4)*Math.max(.2,dayL);x.translate(mp[3]-Math.sin(sa)*so,mp[4]+Math.cos(sa)*so*pc);x.scale(1,pc);x.rotate(rot);x.scale(ss,ss);
        if(near3){x.shadowColor="rgba(0,0,0,.6)";x.shadowBlur=sz*.12}
        skyPlanePath(x,kind);x.fillStyle="rgba(0,0,0,.8)";x.fill();x.restore()}
      let at3=null;
      const fl=kind==="balloon"||kind==="glider";
      if(MAP&&kind==="balloon")skyrBalloonSide(x,p.sx,p.sy,sz,a,night,tt,fade,.55+.45*Math.max(dayL,.25));
      else if(MAP)at3=sky3Draw(x,p.sx,p.sy,sz,rot,SKYM.pitch*SKY_R,(p.bank||0)*SKY_R,kind,sky3Liv(a),.55+.45*Math.max(dayL,.25),fade,tt,reduce);
      else if(!(SR&&skyrPlaneUp(x,p,kind,sz,rot,dayL>.3,fade,night,tt))){
      if(glow>.05){x.globalCompositeOperation="lighter";skyLamp(x,p.sx,p.sy,"255,160,90",sz*2.2,.3*glow*fade);x.globalCompositeOperation="source-over"}
      x.save();x.globalAlpha=fade;x.translate(p.sx,p.sy);x.rotate(rot);x.scale(sz,sz);
      const lit=dayL>.3,warm=!lit&&glow>.15;
      // spodná strana trupu a krídel: svetlejší stred, tmavšie konce krídel (pri západe slnka oranžovo nasvietená)
      const bg=x.createLinearGradient(-1.1,0,1.1,0);
      if(lit){bg.addColorStop(0,"#c9d2e0");bg.addColorStop(.5,"#fbfcff");bg.addColorStop(1,"#c9d2e0")}else if(warm){bg.addColorStop(0,"#8a4a36");bg.addColorStop(.5,skyRGB(skyMix([60,58,80],[255,196,140],Math.min(1,glow*1.2))));bg.addColorStop(1,"#8a4a36")}else{bg.addColorStop(0,"#151b2e");bg.addColorStop(.5,"#2b3552");bg.addColorStop(1,"#151b2e")}
      x.shadowColor=lit?"rgba(10,30,70,.35)":warm?"rgba(255,150,80,.6)":"transparent";x.shadowBlur=lit?6:warm?8:0;
      skyPlanePath(x,kind);x.fillStyle=bg;x.fill();x.shadowBlur=0;
      x.lineWidth=1.1/sz;x.strokeStyle=lit?"rgba(40,70,120,.4)":"rgba(170,190,230,.3)";x.stroke();
      if(K.eng){x.fillStyle=lit?"rgba(70,84,110,.85)":"rgba(8,10,20,.9)";for(const e of K.eng)for(const sgn of [-1,1]){x.beginPath();x.ellipse(sgn*e,-.12+e*.32,.055,.13,0,0,6.283);x.fill()}}
      if(kind==="heli"&&!reduce){x.rotate(tt*18);x.strokeStyle=lit?"rgba(40,60,100,.35)":"rgba(200,210,240,.35)";x.lineWidth=.06;x.beginPath();x.moveTo(-.9,0);x.lineTo(.9,0);x.moveTo(0,-.9);x.lineTo(0,.9);x.stroke()}
      x.restore();
      }
      // svetlá: červené vľavo, zelené vpravo, biele záblesky, červený maják, pristávacie svetlá nízko (balón a vetroň ich nemajú); v hmle a daždi väčšia žiara
      if(!fl){
        const fade=fadeL;
        const r=rot,span=K.span||.5,wy=-.12+(K.sw||.2)+.06,k1=(1-dayL*.85)*fade;
        const at=at3?(ux,uy)=>at3(ux,-uy,.02):(ux,uy)=>[p.sx+(ux*Math.cos(r)-uy*Math.sin(r))*sz,p.sy+(ux*Math.sin(r)+uy*Math.cos(r))*sz];
        const nt=1-dayL,rN=(MAP?2+sz*(.02+.1*nt):4+sz*.3)*bloom,rS=(MAP?3+sz*(.05+.25*nt):8+sz*.55)*bloom,rB=(MAP?2+sz*(.02+.08*nt):4+sz*.25)*bloom,rL=(MAP?3+sz*(.04+.3*nt):10+sz*1.1)*bloom;
        const kN=MAP?fade*(.35+.65*nt):k1*(1-dayL*.6);
        let q=at(-span,wy);skyLamp(x,q[0],q[1],"255,60,60",rN,kN);q=at(span,wy);skyLamp(x,q[0],q[1],"60,255,120",rN,kN);
        const ph=(tt+(parseInt(a.hex,16)%97)/97)%1.3;
        if(!reduce&&(ph<.05||(ph>.15&&ph<.2))){for(const sx2 of [-span,span]){q=at(sx2,wy);skyLamp(x,q[0],q[1],"255,255,255",rS,fade*(dayL>.5?.75:1))}}
        q=at(0,.1);skyLamp(x,q[0],q[1],"255,70,50",rB,(MAP?kN:k1)*(reduce?.8:Math.max(0,Math.sin(tt*6.3))**4));
        if(a.alt<3000&&p.el>3){q=at(0,-.85);skyLamp(x,q[0],q[1],"255,250,235",rL,fade*(.9-dayL*.4));if(SR&&night>.3)skyrBeam(x,q[0],q[1],rot,sz,fade*night)}
      }
      SKYV.hit.push([p.sx,p.sy,Math.max(26,sz*1.6),a.hex]);
    }
    skySound(load);
    {const ce=MAP&&(SKYM.mode==="in"||SKYM.mode==="close")?SKYV.planes.get(SKYM.hex):null;skyEngine(ce&&ce.a?skyKind(ce.a):"",ce?(now-SKYM.t)/(SKYM_CLOSE+3000):0)}
    // 5) mraky pod lietadlami (sme pod nimi), skutočná oblačnosť a vietor
    const nCl=MAP?0:Math.round(1+cover/100*13),clA=Math.min(.95,.45+cover/100*.5);
    if(nCl>0){
      const span=v.R*2.6,drift=reduce?0:tt*(1.5+wind*.35);
      for(let i=0;i<nCl&&i<SKYV.clouds.length;i++){
        const cd=SKYV.clouds[i],cw=v.R*1.1*cd.s,ch=cw*.52;
        const px=v.cx-span/2+((cd.u*span+drift*cd.sp)%span+span)%span-cw/2,py=v.cy-span/2.4+cd.v*span/1.2-ch/2;
        for(const [k,al] of [["day",dayL*(1-dusk*.6)],["dusk",dusk],["night",night*(1-dusk*.6)*.55]]){
          if(al<.02)continue;x.globalAlpha=al*clA;x.save();if(cd.flip){x.translate(px+cw,py);x.scale(-1,1);x.drawImage(SKYV.sprites[k][cd.k],0,0,cw,ch)}else x.drawImage(SKYV.sprites[k][cd.k],px,py,cw,ch);x.restore();
        }
      }
      x.globalAlpha=1;
    }
    if(SR)skyrWeather(x,v,W,H,MAP,dt,tt,now,night,dayL,reduce);
    // svetové strany pri obzore (na mape kompas)
    if(MAP)skyMapMarks(x,now,reduce);
    x.font="700 12px Inter,system-ui,sans-serif";x.textAlign="center";x.textBaseline="middle";
    if(!MAP)for(const [t,b] of [["S",0],["V",90],["J",180],["Z",270]]){
      let [px,py]=skyProject(4,b);px=Math.max(22,Math.min(v.fr-22,px));py=Math.max(84,Math.min(v.fb-22,py));
      x.fillStyle="rgba(0,0,0,.22)";x.beginPath();x.arc(px,py,11,0,6.283);x.fill();
      x.fillStyle=t==="S"?"#6dffc7":"rgba(255,255,255,.8)";x.fillText(t,px,py+.5);
    }
    // 7a) 👀 Prelet nad hlavou: odpočet a miesto, kde bude lietadlo najvyššie; v tej chvíli „Pozri hore!“
    zenC.sort((a,b)=>a.tc-b.tc);
    const zc=zenC[0];SWIN.zc=zc?{tc:zc.tc,b:zc.b,em:zc.em,t:now,hex:zc.p.a.hex}:null;
    if(zc){
      const [zx,zy]=MAP?skyMapXY(zc.dx,zc.dy,0):skyProject(zc.em,zc.b),cnt=Math.max(0,Math.ceil(zc.tc)),p=zc.p,col=zc.tc<=10?"255,207,79":"255,255,255";
      x.setLineDash([3,7]);x.strokeStyle="rgba("+col+",.55)";x.lineWidth=1.6;x.beginPath();x.moveTo(p.sx,p.sy);x.lineTo(zx,zy);x.stroke();x.setLineDash([]);
      const zr=18+(reduce?0:3*Math.sin(tt*4));x.strokeStyle="rgba("+col+",.9)";x.lineWidth=2;x.beginPath();x.arc(zx,zy,zr,0,6.283);x.stroke();
      if(zc.tc>0){x.strokeStyle="rgba("+col+",.95)";x.lineWidth=3;x.beginPath();x.arc(zx,zy,zr+6,-Math.PI/2,-Math.PI/2+6.283*Math.min(1,zc.tc/120));x.stroke()}
      x.font="800 15px Inter,system-ui,sans-serif";x.textAlign="center";x.textBaseline="middle";
      const zt=zc.tc>1?"nad hlavou o "+cnt+" s":"TERAZ nad hlavou";const zw=x.measureText(zt).width;
      const zly=zy<p.sy?zy-zr-25:zy+zr+25;x.fillStyle="rgba(5,7,15,.6)";x.beginPath();x.roundRect(zx-zw/2-10,zly-13,zw+20,26,13);x.fill();x.fillStyle="rgb("+col+")";x.fillText(zt,zx,zly+.5);
      if(zc.tc<=1.5&&!SKYV.zen.has(p.a.hex)){SKYV.zen.set(p.a.hex,now);skyAlert("👀 Pozri hore, práve nad tebou!",skyWinName(p.a).title+" · "+Math.round(zc.em)+"° nad obzorom","var(--c-gold)",5,skyWinNew(p.a));SKYV.ripple={t0:now,x:zx,y:zy}}
    }
    if(SKYV.ripple){const k=(now-SKYV.ripple.t0)/2600;if(k>1||reduce)SKYV.ripple=null;else for(let i=0;i<3;i++){const kk=k-i*.15;if(kk<=0)continue;x.strokeStyle="rgba(255,207,79,"+(.7*(1-kk))+")";x.lineWidth=3*(1-kk)+1;x.beginPath();x.arc(SKYV.ripple.x,SKYV.ripple.y,kk*Math.max(W,H)*.6,0,6.283);x.stroke()}}
    const fp=focus&&SKYV.planes.get(focus.hex);
    // 7c) ✈️ kam letí: dráha na najbližšie 3 minúty a cieľ na obzore v skutočnom smere
    if(fp&&fp.a){
      const a=fp.a,rt=!a.priv&&typeof routeOf==="function"?routeOf(a):null,d=rt&&rt.destination;
      if((a.spd||0)>60){const vv=a.spd/3.6,tr=fp.trk*SKY_R;x.setLineDash([1,9]);x.lineCap="round";x.strokeStyle="rgba(255,255,255,.55)";x.lineWidth=2.4;x.beginPath();x.moveTo(fp.sx,fp.sy);
        for(let k=1;k<=18;k++){const tx=fp.x+vv*Math.sin(tr)*k*10,ty=fp.y+vv*Math.cos(tr)*k*10,e2=Math.atan2(a.alt-alt0,Math.hypot(tx,ty))/SKY_R;if(!MAP&&e2<0)break;const q=MAP?skyMapXY(tx,ty,a.alt):skyProject(e2,(Math.atan2(tx,ty)/SKY_R+360)%360);x.lineTo(q[0],q[1])}
        x.stroke();x.setLineDash([])}
      const dla=d&&Number(d.latitude),dlo=d&&Number(d.longitude);
      if(d&&Number.isFinite(dla)&&Number.isFinite(dlo)&&S.pos&&!(typeof destSecret==="function"&&destSecret(a))){
        const f1=S.pos.lat*SKY_R,f2=dla*SKY_R,dL=(dlo-S.pos.lon)*SKY_R;
        const brg=(Math.atan2(Math.sin(dL)*Math.cos(f2),Math.cos(f1)*Math.sin(f2)-Math.sin(f1)*Math.cos(f2)*Math.cos(dL))/SKY_R+360)%360;
        const km=6371*Math.acos(Math.min(1,Math.sin(f1)*Math.sin(f2)+Math.cos(f1)*Math.cos(f2)*Math.cos(dL)));
        let [hx,hy]=MAP?skyMapLLXY(dla,dlo):skyProject(3,brg);
        if(MAP&&(hx<0||hx>v.fr||hy<84||hy>v.fb)){const dx=hx-fp.sx,dy=hy-fp.sy,k=Math.min(Math.abs((dx>0?v.fr-60-fp.sx:60-fp.sx)/(dx||1e-6)),Math.abs((dy>0?v.fb-30-fp.sy:96-fp.sy)/(dy||1e-6)));hx=fp.sx+dx*k;hy=fp.sy+dy*k}
        const lab="→ "+citySk(d.municipality||d.name||d.iata_code||"")+" · "+nf(Math.round(km/10)*10)+" km";
        x.font="700 13px Inter,system-ui,sans-serif";const lw=x.measureText(lab).width+22;
        hx=Math.max(lw/2+8,Math.min(v.fr-lw/2-8,hx));hy=Math.max(96,Math.min(v.fb-22,hy));
        x.fillStyle="rgba(5,7,15,.55)";x.strokeStyle="rgba(255,255,255,.35)";x.lineWidth=1;x.beginPath();x.roundRect(hx-lw/2,hy-14,lw,28,14);x.fill();x.stroke();
        x.fillStyle="#fff";x.textAlign="center";x.textBaseline="middle";x.fillText(lab,hx,hy+.5);
      }
    }
    // 7) vybrané lietadlo a menovky navrch, aby boli čitateľné; na tablete má menovku každé lietadlo („Wizz · Londýn“)
    const wide=v.land||W>=600,boxes=[];
    for(const p of [...list].sort((a,b)=>(b.a.hex===(focus&&focus.hex))-(a.a.hex===(focus&&focus.hex))||b.el-a.el)){
      const a=p.a,isF=focus&&a.hex===focus.hex,ok=gps&&firstWaveEligible(a)&&!a.emg,sz=p.sz;
      // 3D priblíženie: lietadlo je veľké a menovku nahrádza nápis „Práve letí nad…“
      if(MAP&&SKYM.mode!=="over"&&a.hex===SKYM.hex)continue;
      if(isF){
        const pr=sz*2.1,pulse=reduce?0:(tt%2)/2;
        x.strokeStyle=ok?"rgba(109,255,199,.95)":"rgba(255,207,79,.95)";x.lineWidth=2;x.beginPath();x.arc(p.sx,p.sy,pr,0,6.283);x.stroke();
        if(ok){x.strokeStyle="rgba(109,255,199,"+(.6*(1-pulse))+")";x.beginPath();x.arc(p.sx,p.sy,pr*(1+pulse*1.3),0,6.283);x.stroke()}
      }
      const ro2=RORD[p.tier]||0;
      if(isF||ro2>=2||(SR&&p.el>1&&SKYR.ap.has(a.hex)&&p.sy>84&&p.sy<v.fb-20)||((MAP?(SKYM.mode==="over"||!wide?wide:true)&&p.sx>0&&p.sx<v.fr:p.el>(wide?6:25))&&p.sy>84&&p.sy<v.fb-20)){
        const n=skyWinName(a),short=skyWinShort(a),tg=SR?skyrTag(a):"",l0=(ro2>=2?RAR[p.tier].s+" "+RAR[p.tier].n+(isF||short?" · ":""):"")+(isF?n.title:(wide?short:(ro2>=2?"":(n.al||"")))),label=tg?(l0?l0+" · ":"")+tg:l0;
        if(label){
          x.font=(isF?"700 "+Math.round(15*(SKYV.fs||1)):"600 "+Math.round(12*(SKYV.fs||1)))+"px Inter,system-ui,sans-serif";x.textAlign="left";x.textBaseline="middle";
          const tw=x.measureText(label).width,off=sz*(isF?2.4:1.4);let lx=p.sx+off;const ly=p.sy-sz*(isF?2.4:1.2);
          if(lx+tw+12>v.fr)lx=p.sx-off-tw;
          const ph0=(isF?28:20)*(SKYV.fs||1),bx=[lx-8,ly-ph0/2,tw+16,ph0];
          if(!isF&&boxes.some(q=>bx[0]<q[0]+q[2]&&q[0]<bx[0]+bx[2]&&bx[1]<q[1]+q[3]&&q[1]<bx[1]+bx[3]))continue;
          boxes.push(bx);
          x.fillStyle="rgba(5,7,15,"+(isF?.62:.4)+")";const ph2=ph0;x.beginPath();x.roundRect(lx-8,ly-ph2/2,tw+16,ph2,ph2/2);x.fill();
          if(ro2>=2){x.strokeStyle="rgba("+SKY_RAR[p.tier]+",.9)";x.lineWidth=1.5;x.stroke()}
          x.fillStyle=ro2>=2&&!isF?"rgb("+SKY_RAR[p.tier]+")":isF?(ok?"#6dffc7":"#ffcf4f"):"rgba(255,255,255,.88)";x.fillText(label,lx,ly+.5);
        }
      }
    }
    // 8) okraj: jemná vineta, ako keď sa pozeráš hore a kraje zorného poľa sú tmavšie
    const vg=x.createRadialGradient(v.cx,v.cy,v.R*.55,v.cx,v.cy,Math.hypot(W,H)*.7);
    vg.addColorStop(0,"rgba(0,0,0,0)");vg.addColorStop(1,"rgba(0,0,0,"+(MAP?.28:.35+.2*night)+")");x.fillStyle=vg;x.fillRect(0,0,W,H);
    if(SR)skyrPost(x,v,W,H,A,sun,alt0,now,night,dayL,dt,reduce,MAP);
  }else{skySound(0);skyEngine("",0)}
  const fps=reduce?1:document.hidden?1:30;
  if(!reduce&&!document.hidden&&SKYM.ok&&SKYM.map){
    // 🔋 nič neletí a mapa stojí: prekresľuj len 4× za sekundu, po 2 min raz za sekundu; nové lietadlo vráti plnú rýchlosť
    const idle=!SKYV.planes.size&&SKYM.mode==="over"&&!SKYV.ripple&&!SKYM.map.isMoving();
    if(!idle){SKYV.idleT=0;SKYV.slow=false;SKYV.raf=requestAnimationFrame(skyWinFrame);return}
    if(!SKYV.idleT)SKYV.idleT=now;SKYV.slow=true;
    setTimeout(()=>{if(!SKYV.raf&&!$("skyWin").hidden)SKYV.raf=requestAnimationFrame(skyWinFrame)},now-SKYV.idleT>120e3?1000:250);return}
  setTimeout(()=>{if(!SKYV.raf&&!$("skyWin").hidden)SKYV.raf=requestAnimationFrame(skyWinFrame)},1000/fps);
}
// ⚙️ zariadenie nestíha (menej ako ~24 snímok za sekundu): vypni reliéf, potom zníž rozlíšenie; trvá do zatvorenia okna
function skyPerf(raw){
  if(SKYV.qLock||!SKYM.ok||!SKYM.map||Date.now()-SKYM.loadT<12e3||SKYV.slow||raw<=0||raw>500)return;
  const P=SKYV.pf||(SKYV.pf={s:0,n:0,t:Date.now()});P.s+=raw;P.n++;
  if(Date.now()-P.t<4000)return;
  const avg=P.s/Math.max(1,P.n);SKYV.pf=null;
  if(avg>42&&(SKYV.q||0)<2){SKYV.q=(SKYV.q||0)+1;
    if(SKYV.q>=1)skyMapTerrain(false);
    if(SKYV.q>=2){try{SKYM.map.setPixelRatio&&SKYM.map.setPixelRatio(1)}catch(e){}SKYV.W=0}}
}
function skyWinStart(){if(!SKYV.raf)SKYV.raf=requestAnimationFrame(skyWinFrame)}
$("swSky")?.addEventListener("click",e=>{
  let best=null,bd=1e9;
  for(const [hx,hy,hr,hex] of SKYV.hit){const d=Math.hypot(e.clientX-hx,e.clientY-hy);if(d<hr&&d<bd){bd=d;best=hex}}
  if(best){SKYV.pick=best;SKYV.pickT=Date.now();skyWinMin(false);skyWinRender();try{SFX.play("tap")}catch(err){}}
  else skyWinMin(!$("skyWin").classList.contains("swMin"));
});
// ťuknutie na prázdnu oblohu skryje kartu: na tablete potom ostane len obloha (ako živý obraz na stene)
// zvuk v okne: iPad a iPhone pustia zvuk až po ťuknutí, a v tichom režime len ako „prehrávanie“
function skyAudioUnlock(){
  if(LS.get("ctl_swSnd",true)===false||typeof SFX==="undefined")return;
  try{const c=SFX.ac();if(c&&typeof unlockAudio==="function")unlockAudio(c);SKYV.audioOk=!!c}catch(e){}
}
function skyAudioOk(){try{return !!(SFX.ctx&&SFX.ctx.state==="running")||!!(SND.ctx&&SND.on&&SND.ctx.state==="running")}catch(e){return false}}
$("skyWin")?.addEventListener("pointerdown",()=>{skyAudioUnlock();const was=$("skyWin").classList.contains("swShow");SWIN.touchT=Date.now();if(was){$("skyWin").classList.remove("swShow");SKYV.fs=1}});
function skyWinMin(on){
  const w=$("skyWin");if(!w)return;
  if(!on){SWIN.shownT=Date.now();SWIN.autoMin=false}
  w.classList.toggle("swMin",on);$("swMinHint").hidden=!on;
}
$("swMinHint")?.addEventListener("click",()=>skyWinMin(false));
// celá obrazovka (tablet v prehliadači): skryje lištu prehliadača
function skyWinFsEl(){return document.fullscreenElement||document.webkitFullscreenElement}
function skyWinFsSync(){const b=$("swFull");if(!b)return;const on=!!skyWinFsEl();b.setAttribute("aria-pressed",String(on));b.setAttribute("aria-label",on?"Zrušiť celú obrazovku":"Celá obrazovka")}
$("swFull")?.addEventListener("click",()=>{
  const d=document.documentElement;
  try{
    if(skyWinFsEl())(document.exitFullscreen||document.webkitExitFullscreen).call(document);
    else{const r=(d.requestFullscreen||d.webkitRequestFullscreen).call(d);if(r&&r.catch)r.catch(()=>{})}
  }catch(e){}
});
document.addEventListener("fullscreenchange",skyWinFsSync);document.addEventListener("webkitfullscreenchange",skyWinFsSync);
// mobil so zbierkou: tlačidlo na mávnutie zavrie okno a ukáže hlavné tlačidlo Zamávať
$("swWave")?.addEventListener("click",()=>{
  const b=$("b-wave");skyWinClose();
  if(b&&!b.hidden&&!b.disabled){b.scrollIntoView({block:"center",behavior:"smooth"});b.focus({preventScroll:true});b.classList.remove("swCall");void b.offsetWidth;b.classList.add("swCall");setTimeout(()=>b.classList.remove("swCall"),2400)}
});
function skyWinOpen(){
  const w=$("skyWin");if(!w||!w.hidden)return;
  SWIN.touchT=Date.now();SWIN.peekHex="";SWIN.fc=null;SWIN.seen=new Set();SKYV.alerted=new Set();SKYV.zen=new Map();SWIN.ready=new Set();SWIN.first=true;SWIN.t0=Date.now();SWIN.shownT=Date.now();SWIN.autoMin=false;SKYV.issAl=false;
  try{if(typeof SPACE!=="undefined")SPACE.init()}catch(e){}
  swFactsLoad();SWDOM.clear();
  try{SKYM.map&&SKYM.map.setPixelRatio&&SKYM.map.setPixelRatio(window.devicePixelRatio||1)}catch(e){}
  SKYM.mode="over";SKYM.overT=Date.now();SKYM.last="";SKYM.hex="";SKYM.direct=0;SKYM.shown=new Map();SKYV.q=0;SKYV.pf=null;SKYV.idleT=0;SKYV.slow=false;if(SKYM.fail&&navigator.onLine&&!SKYM.map&&skyMapGL())SKYM.fail=false;
  if(S.view!=="now")setView("now");
  w.hidden=false;document.body.classList.add("swOpen");
  // ako modálne okno v najvyššej vrstve: iné okienka appky ho nezakryjú a nezablokujú ťuknutia
  try{if(!w.open)w.showModal()}catch(e){w.setAttribute("open","")}
  swSndSync();swPeek(false);
  if(typeof wakeOn==="function")wakeOn();
  skyWinMin(false);skyAudioUnlock();
  const fs=$("swFull"),fsOk=Math.min(innerWidth,innerHeight)>=600&&!!(document.fullscreenEnabled||document.webkitFullscreenEnabled)&&!matchMedia("(display-mode: standalone)").matches;
  if(fs){fs.hidden=!fsOk;skyWinFsSync()}
  // tablet si pamätá otvorené okno: po zapnutí appky sa otvorí rovno obloha
  if(Math.min(innerWidth,innerHeight)>=600)LS.set("ctl_swAuto",true);
  skyWinRender();skyWinStart();
  clearInterval(SWIN.timer);SWIN.timer=setInterval(()=>{if(document.hidden)return;skyWinRender();if(Date.now()-SWIN.pairT>300e3)pairRefresh()},1000);
  $("swPair").hidden=true;clearInterval(PAIRQ.timer);PAIRQ.timer=0;pairRefresh();
}
function skyWinClose(){
  const w=$("skyWin");if(!w||w.hidden)return;
  w.hidden=true;document.body.classList.remove("swOpen");
  try{if(w.open)w.close()}catch(e){w.removeAttribute("open")}
  clearInterval(SWIN.timer);SWIN.timer=0;clearInterval(PAIRQ.timer);PAIRQ.timer=0;
  if(typeof wakeOff==="function")wakeOff();
  LS.set("ctl_swAuto",false);
  skySoundStop();
  try{if(!(typeof SND!=="undefined"&&SND.on)){if(typeof releaseAudio==="function")releaseAudio();if(navigator.audioSession)navigator.audioSession.type="ambient"}}catch(e){}
  try{if(skyWinFsEl())(document.exitFullscreen||document.webkitExitFullscreen).call(document)}catch(e){}
  $("b-skyWin")?.focus();
}
$("b-skyWin")?.addEventListener("click",skyWinOpen);
$("swClose")?.addEventListener("click",skyWinClose);
// 🔔 → 🌤️ (len 8–20) → 🔕; v noci 22–6 je okno vždy ticho
function swSndSync(){
  const v=LS.get("ctl_swSnd",true),b=$("swSnd");
  b.setAttribute("aria-pressed",String(v!==false));b.textContent=v===false?"🔕":v==="day"?"🌤️":"🔔";
  b.setAttribute("aria-label",v===false?"Zvuky vypnuté":v==="day"?"Zvuky len cez deň (8–20)":"Zvonček pri lietadle zapnutý");
  const vo=$("swVoice"),von=!!LS.get("ctl_swVoice",false);vo.setAttribute("aria-pressed",String(von));vo.classList.toggle("off",!von);
}
$("swSnd")?.addEventListener("click",()=>{
  const v=LS.get("ctl_swSnd",true),next=v===false?true:v==="day"?false:"day";LS.set("ctl_swSnd",next);swSndSync();
  skyAlert(next===false?"🔕 Zvuky vypnuté":next==="day"?"🌤️ Zvuky len cez deň":"🔔 Zvuky zapnuté",next===false?"Okno bude úplne ticho":next==="day"?"Od 8:00 do 20:00. V noci je okno vždy ticho.":"V noci od 22:00 do 6:00 je okno aj tak ticho","var(--c-action)",0);
  if(next!==false)skyAudioUnlock();
  if(next!==false&&skySndOn()&&typeof SFX!=="undefined")try{SFX.seq([81,86,90],.16,{k:"bell",v:.05})}catch(e){}
});
$("swVoice")?.addEventListener("click",()=>{
  const on=!LS.get("ctl_swVoice",false);LS.set("ctl_swVoice",on);swSndSync();
  skyAlert(on?"🗣️ Hlasové ohlásenie zapnuté":"🗣️ Hlasové ohlásenie vypnuté",on?"Okno povie, ktoré lietadlo je nad vami":"","var(--c-action)",0);
  if(on){skyAudioUnlock();if(typeof voiceSay==="function"&&skySndOn())voiceSay("Hlasové ohlásenie je zapnuté.")}
});
$("swSndOn")?.addEventListener("click",()=>{skyAudioUnlock();setTimeout(()=>{try{SFX.seq([81,86,90],.16,{k:"bell",v:.05})}catch(e){}skyWinRender()},150)});
// 📱 mobil na výšku: kartu sa dá stiahnuť na tenký pruh, aby nezakrývala oblohu
function swPeek(on){const w=$("skyWin");if(!w)return;w.classList.toggle("swPeekOn",on);const b=$("swPeek");b.setAttribute("aria-expanded",String(!on));b.setAttribute("aria-label",on?"Zväčšiť kartu":"Zmenšiť kartu");b.textContent=on?"▴":"▾"}
$("swPeek")?.addEventListener("click",e=>{e.stopPropagation();SWIN.peekUserT=Date.now();swPeek(!$("skyWin").classList.contains("swPeekOn"))});
{let y0=null;const info=document.querySelector(".skyWin .swInfo");
  info?.addEventListener("pointerdown",e=>{y0=e.clientY});
  info?.addEventListener("pointerup",e=>{if(y0==null)return;const dy=e.clientY-y0;y0=null;if(Math.abs(dy)>50)SWIN.peekUserT=Date.now();if(dy>50)swPeek(true);else if(dy<-50)swPeek(false)});
  info?.addEventListener("click",e=>{if($("skyWin").classList.contains("swPeekOn")&&!e.target.closest("button")){SWIN.peekUserT=Date.now();swPeek(false)}});}
$("skyWin")?.addEventListener("cancel",e=>{e.preventDefault();skyWinClose()});
$("skyWin")?.addEventListener("close",()=>skyWinClose());
HOOKS.live.push(()=>skyWinRender());
// tablet: vlastný náhodný kľúč, nepotrebuje herný účet (funguje aj na zariadení po prenose zbierky)
function pairKey(){
  let k=LS.get("ctl_pairKey","");
  if(!/^[A-Za-z0-9_-]{32,64}$/.test(k)){
    const b=crypto.getRandomValues(new Uint8Array(24));k=btoa(String.fromCharCode(...b)).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
    LS.set("ctl_pairKey",k);
  }
  return k;
}
async function pairCall(path,body={}){
  const r=await apiRequest(SOC.api+path,{method:"POST",headers:{"Content-Type":"text/plain"},cache:"no-store",body:JSON.stringify({...body,key:pairKey()})},11000);
  let d={};try{d=await r.json()}catch(e){}
  return {r,d};
}
// tablet: obnoviť zoznam kartičiek z mobilu
async function pairRefresh(){
  if(!pairInfo())return;SWIN.pairT=Date.now();
  try{
    const {r,d}=await pairCall("/api/pair/view");
    if(r.status===404){LS.set("ctl_pairView",null);toast("Prepojenie s mobilom je zrušené","Okno ukazuje opäť kartičky z tohto zariadenia.");skyWinRender();return}
    if(r.ok&&Array.isArray(d.types)){LS.set("ctl_pairView",{nick:d.nick||"",types:d.types,n:d.n|0,t:d.t});skyWinRender()}
  }catch(e){}
}
// tablet: QR kód → mobil potvrdí → tablet sa sám prepojí
const PAIRQ={code:"",timer:0,busy:false};
function pairPanel(open){
  $("swPair").hidden=!open;clearInterval(PAIRQ.timer);PAIRQ.timer=0;
  if(open){pairAsk();PAIRQ.timer=setInterval(pairPoll,2500)}
}
async function pairAsk(){
  $("swPairH").textContent="Naskenuj mobilom";document.querySelector(".swPairAlt").hidden=false;$("swPairMsg").textContent="Pripravujem kód…";$("swQR").innerHTML="";$("swPairNum").textContent="… …";
  try{
    const {r,d}=await pairCall("/api/pair/req");
    if(!r.ok||!d.code)throw Error(d.error);
    PAIRQ.code=d.code;$("swPairNum").textContent=d.code.slice(0,3)+" "+d.code.slice(3);
    await loadQR();const q=qrcode(0,"M");q.addData(location.origin+location.pathname.replace(/[^/]*$/,"")+"?prepoj="+d.code);q.make();
    $("swQR").innerHTML=q.createSvgTag({cellSize:6,margin:2,scalable:true,alt:"QR kód na prepojenie"});
    $("swPairMsg").textContent="Čakám na mobil…";
  }catch(e){PAIRQ.code="";$("swPairMsg").textContent=e.message==="rate"?"Priveľa pokusov, skús o chvíľu.":"Kód sa nepodarilo pripraviť. Skontroluj internet."}
}
async function pairPoll(){
  if(!PAIRQ.code||PAIRQ.busy||document.hidden)return;PAIRQ.busy=true;
  try{
    const {d}=await pairCall("/api/pair/poll");
    if(d.state==="ok"){
      clearInterval(PAIRQ.timer);PAIRQ.timer=0;PAIRQ.code="";
      LS.set("ctl_pairView",{nick:d.nick||"",types:d.types||[],n:d.n|0,t:d.t});SWIN.pairT=Date.now();
      $("swQR").innerHTML='<span class="swQROk">✓</span>';$("swPairH").textContent="Prepojené";
      $("swPairTxt").textContent=(d.nick?d.nick+": ":"")+(d.n|0)+" "+pl(d.n|0,"kartička","kartičky","kartičiek")+" v zbierke. Mávaj mobilom ako doteraz.";$("swPairMsg").textContent="";
      document.querySelector(".swPairAlt").hidden=true;
      try{SFX.seq([78,81,86,90],.1,{k:"bell",v:.05})}catch(e){}
      skyWinRender();setTimeout(()=>{if(!PAIRQ.timer)$("swPair").hidden=true},3500);
    }else if(d.state==="expired")pairAsk();
  }catch(e){}finally{PAIRQ.busy=false}
}
$("swPairBtn")?.addEventListener("click",async()=>{
  if(pairInfo()){
    LS.set("ctl_pairView",null);skyWinRender();
    try{await pairCall("/api/pair/leave")}catch(e){}
    return;
  }
  $("swPairTxt").textContent="Namier fotoaparát mobilu na kód. Otvorí sa Čo to letí? a opýta sa, či chceš tablet prepojiť.";
  pairPanel($("swPair").hidden);
});
$("swPairX")?.addEventListener("click",()=>pairPanel(false));
// mobil (hlavné zariadenie): kód na prepojenie a priebežné posielanie zoznamu kartičiek
function pairPayload(){
  const types=Object.keys(COL.types||{}).filter(k=>COL.types[k]&&COL.types[k].n>0);
  return {types,n:types.length,nick:LS.get("ctl_nick","")};
}
let pairSyncBusy=false,pairSyncLast="";
async function pairSync(force){
  if(!LS.get("ctl_pairOn",false)||pairSyncBusy||!navigator.onLine)return;
  const b=pairPayload(),sig=b.types.join(",")+"|"+b.nick;
  if(!force&&sig===pairSyncLast)return;
  pairSyncBusy=true;
  try{
    const r=await apiPost("/api/pair/sync",b),d=await r.json();
    if(r.ok){pairSyncLast=sig;if(!d.viewers)LS.set("ctl_pairOn",false);pairRowRender()}
  }catch(e){}finally{pairSyncBusy=false}
}
function pairRowRender(){const off=$("b-pairOff");if(off)off.hidden=!LS.get("ctl_pairOn",false)}
async function pairApprove(code){
  let last;
  for(let i=0;i<4;i++){
    try{const r=await apiPost("/api/pair/approve",{code,...pairPayload()}),d=await r.json();if(!r.ok)throw Error(d.error);LS.set("ctl_pairOn",true);pairSyncLast="";pairRowRender();return d}
    catch(e){last=e;if(e.message!=="auth_pending")break;await new Promise(r=>setTimeout(r,1500))}
  }
  throw last;
}
const PAIR_ERR={code:"Kód nesedí alebo vypršal. Na tablete ťukni znova na Prepojiť s mobilom.",self:"Toto je ten istý prehliadač ako tablet. Kód naskenuj mobilom.",rate:"Priveľa pokusov. Skús o chvíľu."};
$("pairForm")?.addEventListener("submit",async e=>{
  e.preventDefault();
  const out=$("pairCode"),code=$("pairIn").value.replace(/\D/g,"");out.hidden=false;
  if(code.length!==6){out.textContent="Kód z tabletu má 6 číslic.";return}
  out.textContent="Prepájam…";
  try{await pairApprove(code);$("pairIn").value="";out.textContent="✓ Hotovo. Tablet sa o pár sekúnd prepojí sám."}
  catch(err){out.textContent=PAIR_ERR[err.message]||"Teraz to nevyšlo. Skontroluj internet a skús znova."}
});
// mobil: naskenovaný QR kód z tabletu (?prepoj=123456)
(()=>{
  const m=/[?&]prepoj=(\d{6})/.exec(location.search);if(!m)return;
  const code=m[1];
  try{history.replaceState(null,"",location.pathname+location.search.replace(/[?&]prepoj=\d{6}/,"").replace(/^&/,"?")+location.hash)}catch(e){}
  setTimeout(()=>{
    const dlg=$("pairAsk");if(!dlg||dlg.open)return;
    const has=Object.values(COL.types||{}).some(v=>v&&v.n>0);
    $("pairAskOk").hidden=!has;$("pairAskOk").disabled=false;$("pairAskNo").textContent=has?"Zrušiť":"Rozumiem";
    $("pairAskH").textContent=has?"Prepojiť tablet?":"Tu nemáš zbierku";
    $("pairAskP").textContent=has?"Okno do neba na tablete bude vedieť, ktoré kartičky máš. Zbierka a účet ostanú v tomto mobile."
      :"Fotoaparát otvoril prehliadač, ale tvoja zbierka je asi v appke Čo to letí? na ploche. Otvor appku z plochy → ⚙️ Nastavenia → 📺 Prepojiť tablet a zadaj kód "+code.slice(0,3)+" "+code.slice(3)+".";
    $("pairAskOk").onclick=async()=>{
      $("pairAskOk").disabled=true;$("pairAskP").textContent="Prepájam…";
      try{await pairApprove(code);$("pairAskH").textContent="✓ Prepojené";$("pairAskP").textContent="Pozri na tablet, o pár sekúnd ukáže tvoje kartičky. Mávaj týmto mobilom ako doteraz.";$("pairAskOk").hidden=true;$("pairAskNo").textContent="Hotovo"}
      catch(err){$("pairAskOk").disabled=false;$("pairAskP").textContent=PAIR_ERR[err.message]||"Teraz to nevyšlo. Skontroluj internet a skús znova."}
    };
    $("pairAskNo").onclick=()=>dlg.close();
    try{dlg.showModal()}catch(e){dlg.setAttribute("open","")}
  },1200);
})();
$("b-pairOff")?.addEventListener("click",async()=>{
  try{const r=await apiPost("/api/pair/off",{});if(!r.ok)throw Error()}catch(e){toast("Nepodarilo sa odpojiť","Skús znova, keď budeš online.");return}
  LS.set("ctl_pairOn",false);pairRowRender();$("pairCode").hidden=true;toast("📺 Tablety odpojené","Okno na tablete už tvoje kartičky neuvidí.");
});
pairRowRender();
HOOKS.caught.push(()=>setTimeout(()=>pairSync(),3000));
setInterval(()=>{if(!document.hidden)pairSync()},120e3);
window.addEventListener("resize",()=>skyWinRender());
if(/[?&]okno\b/.test(location.search)||(LS.get("ctl_swAuto",false)===true&&Math.min(innerWidth,innerHeight)>=600&&!/[?&]prepoj=/.test(location.search)))setTimeout(skyWinOpen,600);
