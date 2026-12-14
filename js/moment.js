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
  // „Dnešný cieľ“: na Oblohe najviac jedna veľká karta (advent má prednosť pred osobným cieľom)
  const advent=$("adventCard"),hunt=$("huntHome");
  if(advent&&hunt)hunt.classList.toggle("ui2Off",!advent.hidden&&!hunt.hasAttribute("data-form-hunt"));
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
    if(f.hidden===on)f.hidden=!on};
  const later=()=>{if(!q)q=requestAnimationFrame(sync)};
  addEventListener("scroll",later,{passive:true});addEventListener("resize",later);
  if(window.ResizeObserver)new ResizeObserver(later).observe(document.body);
  new MutationObserver(later).observe(w,{attributes:true,attributeFilter:["disabled","hidden"]});
  document.querySelectorAll("nav button").forEach(b=>b.addEventListener("click",()=>setTimeout(later,50)));
  f.onclick=()=>{f.hidden=true;w.click()};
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
  return FAM_SK[catGuess(a.type).fam]||"Neznáme lietadlo";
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
function skyWinTile(v,l){return '<div class="swFact"><b>'+esc(v)+'</b><small>'+esc(l)+'</small></div>'}
function skyWinRender(){
  const w=$("skyWin");if(!w||w.hidden)return;
  const now=new Date(),hm=new Intl.DateTimeFormat("sk-SK",{timeZone:"Europe/Bratislava",hour:"2-digit",minute:"2-digit"}).format(now);
  $("swClock").textContent=hm;
  const h=+new Intl.DateTimeFormat("en-GB",{timeZone:"Europe/Bratislava",hour:"2-digit",hourCycle:"h23"}).format(now);
  const town=S.pos&&typeof townOf==="function"?townOf(S.pos):"";
  $("swPlace").textContent=town||(S.pos?(S.manual?"Zvolené miesto":"Tvoja poloha"):"Miesto nevybrané");
  const pair=pairInfo();
  $("swPlace").textContent=pair&&pair.nick?"Okno pre "+pair.nick+(town?" · "+town:""):$("swPlace").textContent;
  const view=radarViewState(null),live=view.feed==="live",gps=live&&(!!pair||!S.manual&&gpsFresh());
  const up=live?skyWinUp():[];
  const picked=SKYV.pick&&Date.now()-SKYV.pickT<90e3?up.find(a=>a.hex===SKYV.pick):null;
  const focus=live?(picked||skyWinFocus(up)):null;
  // počítadlo a zvonček
  for(const a of up)SWIN.seen.add(a.hex);
  for(const a of up)if(gps&&firstWaveEligible(a)&&!a.emg&&!SWIN.ready.has(a.hex)){
    SWIN.ready.add(a.hex);
    if(!SWIN.first&&LS.get("ctl_swSnd",true)!==false&&!document.hidden&&typeof SFX!=="undefined"){try{
      if(pair&&a.type&&!skyWinHas(a))SFX.seq([78,81,86,90,93],.13,{k:"bell",v:.055});else SFX.seq([81,86,90],.16,{k:"bell",v:.05});
    }catch(e){}}
  }
  SWIN.first=false;
  let state="",title="",sub="",facts="",wave=false,mood="quiet";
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
    const can=firstWaveEligible(focus)&&!focus.emg,waved=!!SOC.waved[dayKey()+focus.hex],tier=typeTier(focus.type);
    state=can?"Práve nad vami":"Na oblohe";mood=can?"ready":"up";
    title=n.title;
    sub=[n.title!==type?type:"",el>=75?"priamo nad hlavou":el+"° nad obzorom, smer "+dirL(focus.bear)].filter(Boolean).join(" · ");
    const seats=typeof catGuess==="function"&&focus.type&&(pair?skyWinHas(focus):!(typeof typeSecret==="function"&&typeSecret(focus)))?catGuess(focus.type,focus)?.seats:null;
    const mine=pair&&focus.type&&!focus.santa?skyWinHas(focus):null;
    facts=(focus.alt!=null?skyWinTile(focus.alt>=1000?nf(focus.alt/1000,1)+" km":nf(focus.alt)+" m","výška"):"")+
      (Number.isFinite(focus.dist)?skyWinTile(nf(Math.hypot(focus.dist,focus.alt||0)/1000,1)+" km","od teba"):"")+
      (focus.spd!=null?skyWinTile(nf(focus.spd)+" km/h","rýchlosť"):"")+
      (seats?skyWinTile("až "+nf(seats),"miest na palube"):"");
    const chips=(RORD[tier]>=2?'<span class="swChip" style="--rc:var(--rar-'+tier+')">★ '+esc(RAR[tier].n)+' kartička</span>':"")+
      (mine===false?'<span class="swChip new">✨ Nová kartička pre teba</span>':mine?'<span class="swChip done">✓ Máš v zbierke</span>':"")+
      (waved&&!pair?'<span class="swChip done">✓ Dnes zamávané</span>':"");
    w.querySelector("#swState").innerHTML=esc(state)+chips;state=null;
    wave=can&&gps&&(pair||!waved);
    $("swWave").textContent=pair&&mine===false?"👋 Zamávaj mobilom, je to nový typ!":"👋 Teraz sa dá zamávať mobilom";
  }else{
    const soon=typeof momentSoon==="function"?momentSoon():null;
    state="Ticho na oblohe";mood="quiet";
    title=soon?"Ďalšie lietadlo asi o "+Math.max(1,Math.round(soon/60))+" min":"Obloha si dáva pauzu";
    sub="Okno ostane otvorené. Keď sa objaví lietadlo, zazvoní zvonček.";
  }
  if(state!==null)$("swState").textContent=state;
  w.dataset.mood=mood;
  if($("swTitle").textContent!==title){$("swTitle").textContent=title;$("swTitle").classList.toggle("long",title.length>22||Math.max(...title.split(/\s+/).map(w=>w.length))>9)}
  $("swSub").textContent=sub;
  $("swFacts").innerHTML=facts;$("swFacts").hidden=!facts;
  $("swWave").hidden=!wave;
  const wb=$("b-wave");$("swWave").disabled=!(wb&&!wb.hidden&&!wb.disabled);
  const next=live?skyWinNext(focus):[];
  $("swNext").hidden=!next.length;
  $("swNextL").innerHTML=next.map(({a,t,el})=>{
    const n=skyWinName(a),type=skyWinType(a),when=t?"o "+Math.max(1,Math.round(t/60))+" min":"teraz";
    return '<li><b>'+esc(when)+'</b><span>'+esc(n.title)+(n.title!==type?' <i>· '+esc(type)+'</i>':"")+'</span></li>';
  }).join("");
  const mins=Math.floor((Date.now()-SWIN.t0)/60000),n=SWIN.seen.size,r=SWIN.ready.size;
  $("swPairBtn").textContent=pair?"Odpojiť od mobilu":"🔗 Prepojiť s mobilom";
  $("swFoot").textContent=(pair?"📺 Prepojené s mobilom"+(pair.nick?" ("+pair.nick+")":"")+" · "+pair.n+" "+pl(pair.n,"kartička","kartičky","kartičiek")+(n?" · ":""):"")+(n?"Od otvorenia okna"+(mins>=1?" ("+mins+" min)":"")+": "+n+" "+pl(n,"lietadlo","lietadlá","lietadiel")+(r?" · "+r+" v dosahu na mávnutie":""):pair?"":"Obrazovka nezhasne, kým je okno otvorené");
  SWIN.focus=focus;SWIN.gps=gps;
}
/* 🌌 Obloha nad tebou: pohľad hore, stred = priamo nad hlavou, okraje = obzor (sever hore, východ vpravo ako na radare).
   Lietadlá sa hýbu plynule podľa rýchlosti a smeru, vo výške ťahajú kondenzačnú stopu, v noci svietia polohovými svetlami.
   Farba oblohy podľa výšky slnka (deň, súmrak, noc s hviezdami), mraky a slnko sú len kulisa. */
const SKYV={raf:0,last:0,planes:new Map(),stars:null,clouds:null,W:0,H:0,dpr:1,hit:[],view:null,pick:"",pickT:0};
function skyWinSun(t=Date.now()){
  if(!S.pos)return {alt:-20,az:180};
  const d=t/864e5+2440587.5-2451545,R=Math.PI/180;
  const g=(357.529+.98560028*d)*R,q=280.459+.98564736*d,L=(q+1.915*Math.sin(g)+.02*Math.sin(2*g))*R,e=(23.439-36e-8*d)*R;
  const ra=Math.atan2(Math.cos(e)*Math.sin(L),Math.cos(L)),dec=Math.asin(Math.sin(e)*Math.sin(L));
  const H=((280.46061837+360.98564736629*d)*R+S.pos.lon*R-ra),la=S.pos.lat*R;
  const alt=Math.asin(Math.sin(la)*Math.sin(dec)+Math.cos(la)*Math.cos(dec)*Math.cos(H));
  const az=Math.atan2(-Math.sin(H)*Math.cos(dec),Math.cos(la)*Math.sin(dec)-Math.sin(la)*Math.cos(dec)*Math.cos(H));
  return {alt:alt/R,az:((az/R)+360)%360};
}
function skyMix(a,b,t){return a.map((v,i)=>Math.round(v+(b[i]-v)*t))}
function skyRGB(c,al=1){return "rgba("+c[0]+","+c[1]+","+c[2]+","+al+")"}
// farby oblohy: [zenit, obzor] pre noc, súmrak a deň
const SKY_PAL={night:[[4,7,22],[16,28,66]],dusk:[[22,30,84],[236,132,92]],day:[[38,104,206],[160,210,250]]};
function skyPalette(sun){
  if(sun<=-12)return SKY_PAL.night;
  if(sun<-2){const t=(sun+12)/10;return [skyMix(SKY_PAL.night[0],SKY_PAL.dusk[0],t),skyMix(SKY_PAL.night[1],SKY_PAL.dusk[1],t)]}
  if(sun<8){const t=(sun+2)/10;return [skyMix(SKY_PAL.dusk[0],SKY_PAL.day[0],t),skyMix(SKY_PAL.dusk[1],SKY_PAL.day[1],t)]}
  return SKY_PAL.day;
}
function skyWinSize(){
  const c=$("swSky");if(!c)return false;
  const dpr=Math.min(2,window.devicePixelRatio||1),W=innerWidth,H=innerHeight;
  if(SKYV.W!==W||SKYV.H!==H||SKYV.dpr!==dpr){
    SKYV.W=W;SKYV.H=H;SKYV.dpr=dpr;c.width=Math.round(W*dpr);c.height=Math.round(H*dpr);
    let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
    SKYV.stars=Array.from({length:Math.round(W*H/5200)},()=>({x:rnd()*W,y:rnd()*H,r:rnd()<.08?1.6:rnd()*.9+.3,p:rnd()*6.28,s:.6+rnd()*1.6}));
    SKYV.clouds=Array.from({length:7},()=>({x:rnd()*W*1.4-W*.2,y:rnd()*H,w:(.22+rnd()*.3)*Math.max(W,H),h:0,v:4+rnd()*8,puffs:Array.from({length:6},()=>({dx:rnd()-.5,dy:(rnd()-.5)*.35,r:.25+rnd()*.3}))}));
  }
  // stred oblohy: na šírku vľavo od karty, na výšku nad kartou
  const land=W>H&&W>=700,card=$("skyWin").classList.contains("swMin")?null:document.querySelector(".skyWin .swInfo")?.getBoundingClientRect();
  const fr=land&&card&&card.width?card.left-12:W,fb=!land&&card&&card.height?card.top-8:H-40;
  // celý obzor sa zmestí na obrazovku: aj nízke lietadlo, na ktoré sa dá mávnuť (od 5°), je vidno celé
  const cx=fr/2,cy=land?(H+40)/2:(fb+64)/2,R=Math.min(fr-24,(land?H-140:fb-64))*.5*.94;
  SKYV.view={cx,cy,R,land,fr,fb};
  return true;
}
function skyProject(el,bear){const v=SKYV.view,r=v.R*(90-Math.max(-5,Math.min(90,el)))/90,a=bear*Math.PI/180;return [v.cx+r*Math.sin(a),v.cy-r*Math.cos(a)]}
// plynulý pohyb: poloha v metroch od hráča, posun podľa rýchlosti a smeru
function skyTrack(now){
  const seen=new Set(),alt0=(S.pos&&S.pos.alt)||0;
  for(const a of S.list||[]){
    if(a.dist==null||a.bear==null||a.alt==null)continue;
    seen.add(a.hex);
    let p=SKYV.planes.get(a.hex);
    const x=a.dist*Math.sin(a.bear*Math.PI/180),y=a.dist*Math.cos(a.bear*Math.PI/180);
    if(!p){p={hex:a.hex,sx:null,sy:null};SKYV.planes.set(a.hex,p)}
    if(p.bx!==x||p.by!==y){p.bx=x;p.by=y;p.t0=now}
    const v=(a.spd||0)/3.6,tr=(a.trk||0)*Math.PI/180,dt=Math.min(90,(now-p.t0)/1000);
    p.x=p.bx+v*Math.sin(tr)*dt;p.y=p.by+v*Math.cos(tr)*dt;p.a=a;
    const g=Math.hypot(p.x,p.y);p.el=Math.atan2(a.alt-alt0,g)*180/Math.PI;p.bear=(Math.atan2(p.x,p.y)*180/Math.PI+360)%360;p.trk=a.trk||0;
  }
  for(const h of [...SKYV.planes.keys()])if(!seen.has(h))SKYV.planes.delete(h);
}
function skyKind(a){
  const t=a.type||"",f=typeof catGuess==="function"&&t?catGuess(t).fam:"";
  if(a.cat==="A7"||f==="heli")return "heli";
  if(f==="twinW"||f==="quad"||f==="tri"||f==="beluga")return "heavy";
  if(f==="prop"||f==="prop4"||f==="ga"||f==="ga1")return "prop";
  if(f==="rj")return "rj";
  return "jet";
}
// silueta lietadla zospodu (nos hore), jednotka = polovica dĺžky
function skyPlanePath(x,k){
  x.beginPath();
  if(k==="heli"){x.ellipse(0,0,.28,.55,0,0,Math.PI*2);x.moveTo(-.06,.4);x.rect(-.06,.4,.12,.6);return}
  const span=k==="heavy"?1.05:k==="prop"?1.1:.9,sw=k==="prop"?.08:.42,root=k==="prop"?-.08:-.12,fw=k==="heavy"?.13:.1;
  x.moveTo(0,-1);x.quadraticCurveTo(fw,-.9,fw,-.6);
  x.lineTo(fw,root);x.lineTo(span,root+sw);x.lineTo(span,root+sw+.12);x.lineTo(fw,root+.34);
  x.lineTo(fw*.7,.72);x.lineTo(.36,.9);x.lineTo(.36,.98);x.lineTo(0,.94);
  x.lineTo(-.36,.98);x.lineTo(-.36,.9);x.lineTo(-fw*.7,.72);
  x.lineTo(-fw,root+.34);x.lineTo(-span,root+sw+.12);x.lineTo(-span,root+sw);x.lineTo(-fw,root);
  x.lineTo(-fw,-.6);x.quadraticCurveTo(-fw,-.9,0,-1);x.closePath();
}
function skyWinFrame(ts){
  SKYV.raf=0;
  const w=$("skyWin");if(!w||w.hidden)return;
  const now=Date.now(),reduce=matchMedia("(prefers-reduced-motion: reduce)").matches;
  if(!document.hidden&&skyWinSize()){
    const c=$("swSky"),x=c.getContext("2d"),{W,H,dpr}=SKYV,v=SKYV.view,tt=now/1000;
    x.setTransform(dpr,0,0,dpr,0,0);
    const sun=skyWinSun(now),night=Math.max(0,Math.min(1,(-sun.alt-2)/8)),dayL=Math.max(0,Math.min(1,(sun.alt+2)/10));
    const [zen,hor]=skyPalette(sun.alt);
    // 1) obloha: zenit v strede, obzor na okrajoch
    const g=x.createRadialGradient(v.cx,v.cy,0,v.cx,v.cy,v.R*1.05);
    g.addColorStop(0,skyRGB(zen));g.addColorStop(.62,skyRGB(skyMix(zen,hor,.45)));g.addColorStop(1,skyRGB(hor));
    x.fillStyle=g;x.fillRect(0,0,W,H);
    // 2) hviezdy (v noci a za súmraku)
    if(night>.02){
      for(const st of SKYV.stars){const tw=reduce?1:.55+.45*Math.sin(tt*st.s+st.p);x.globalAlpha=night*tw*(st.r>1.2?1:.8);x.fillStyle="#fff";x.beginPath();x.arc(st.x,st.y,st.r,0,6.283);x.fill()}
      x.globalAlpha=1;
    }
    // 3) slnko (cez deň) – žiara podľa skutočnej polohy
    if(sun.alt>-4){
      const [sx,sy]=skyProject(sun.alt,sun.az),sr=Math.max(W,H)*.22;
      const sg=x.createRadialGradient(sx,sy,0,sx,sy,sr);sg.addColorStop(0,"rgba(255,250,225,"+(.95*Math.min(1,(sun.alt+4)/6))+")");sg.addColorStop(.08,"rgba(255,236,180,.55)");sg.addColorStop(1,"rgba(255,220,160,0)");
      x.fillStyle=sg;x.beginPath();x.arc(sx,sy,sr,0,6.283);x.fill();
    }
    // 4) mraky pomaly plávajú
    const cl=.05+.13*dayL;
    for(const cd of SKYV.clouds){
      const cx0=((cd.x+(reduce?0:tt*cd.v))%(W*1.6))-W*.3;
      for(const pf of cd.puffs){
        const px=cx0+pf.dx*cd.w,py=cd.y+pf.dy*cd.w,rr=pf.r*cd.w*.5;
        const cg=x.createRadialGradient(px,py,0,px,py,rr);cg.addColorStop(0,"rgba(255,255,255,"+cl+")");cg.addColorStop(1,"rgba(255,255,255,0)");
        x.fillStyle=cg;x.beginPath();x.arc(px,py,rr,0,6.283);x.fill();
      }
    }
    // 5) obzor: jemný kruh a svetové strany
    x.strokeStyle="rgba(255,255,255,"+(.10+.08*night)+")";x.lineWidth=1;x.setLineDash([2,6]);
    for(const e of [30,60]){x.beginPath();x.arc(v.cx,v.cy,v.R*(90-e)/90,0,6.283);x.stroke()}
    x.setLineDash([]);
    x.font="700 13px Inter,system-ui,sans-serif";x.textAlign="center";x.textBaseline="middle";
    for(const [t,b] of [["S",0],["V",90],["J",180],["Z",270]]){
      let [px,py]=skyProject(2,b);const m=26;
      px=Math.max(m,Math.min(v.fr-m,px));py=Math.max(m+56,Math.min(v.fb-m,py));
      x.fillStyle="rgba(0,0,0,.18)";x.beginPath();x.arc(px,py,13,0,6.283);x.fill();
      x.fillStyle=t==="S"?"#6dffc7":"rgba(255,255,255,.85)";x.fillText(t,px,py+.5);
    }
    // tvoje miesto v strede
    x.strokeStyle="rgba(255,255,255,.35)";x.lineWidth=1;x.beginPath();x.moveTo(v.cx-9,v.cy);x.lineTo(v.cx+9,v.cy);x.moveTo(v.cx,v.cy-9);x.lineTo(v.cx,v.cy+9);x.stroke();
    // 6) lietadlá
    skyTrack(now);
    const base=Math.min(W,H)*.026,focus=SWIN.focus,gps=SWIN.gps;SKYV.hit=[];
    const list=[...SKYV.planes.values()].filter(p=>p.el>-1).sort((a,b)=>a.el-b.el);
    for(const p of list){
      const a=p.a,[px,py]=skyProject(p.el,p.bear);
      p.sx=p.sx==null?px:p.sx+(px-p.sx)*.18;p.sy=p.sy==null?py:p.sy+(py-p.sy)*.18;
      const isF=focus&&a.hex===focus.hex,kind=skyKind(a),ks={heavy:1.4,jet:1,rj:.85,prop:.72,heli:.62}[kind];
      const sz=base*ks*(.45+1.25*Math.pow(Math.max(0,p.el)/90,1.1))*(isF?1.25:1);
      // kondenzačná stopa vo výške nad 7,5 km
      if(a.alt>7500&&(a.spd||0)>200){
        const vv=(a.spd||0)/3.6,tr0=p.trk*Math.PI/180,alt0=(S.pos&&S.pos.alt)||0,pts=[];
        for(let k=16;k>=1;k--){const tx=p.x-vv*Math.sin(tr0)*k*5,ty=p.y-vv*Math.cos(tr0)*k*5,gg=Math.hypot(tx,ty);
          pts.push(skyProject(Math.atan2(a.alt-alt0,gg)*180/Math.PI,(Math.atan2(tx,ty)*180/Math.PI+360)%360))}
        pts.push([p.sx,p.sy]);
        for(let k=1;k<pts.length;k++){
          const f=k/pts.length;x.strokeStyle="rgba(255,255,255,"+(f*(.55*dayL+.12*(1-dayL)))+")";x.lineWidth=Math.max(1,sz*.16*(1.6-f));x.lineCap="round";
          x.beginPath();x.moveTo(pts[k-1][0],pts[k-1][1]);x.lineTo(pts[k][0],pts[k][1]);x.stroke();
        }
      }
      const ok=gps&&firstWaveEligible(a)&&!a.emg;
      // značka vybraného lietadla
      if(isF){
        const pr=sz*2.1,pulse=reduce?0:(tt%2)/2;
        x.strokeStyle=ok?"rgba(109,255,199,.95)":"rgba(255,207,79,.95)";x.lineWidth=2;x.beginPath();x.arc(p.sx,p.sy,pr,0,6.283);x.stroke();
        if(ok){x.strokeStyle="rgba(109,255,199,"+(.6*(1-pulse))+")";x.beginPath();x.arc(p.sx,p.sy,pr*(1+pulse*1.3),0,6.283);x.stroke()}
      }
      x.save();x.translate(p.sx,p.sy);x.rotate(p.trk*Math.PI/180);x.scale(sz,sz);
      skyPlanePath(x,kind);
      const lit=dayL>.35;
      x.shadowColor=lit?"rgba(10,30,70,.35)":"transparent";x.shadowBlur=lit?6/sz:0;
      x.fillStyle=lit?"rgba(246,249,255,.96)":"rgba(28,36,60,.95)";x.fill();
      x.shadowBlur=0;x.lineWidth=1.2/sz;x.strokeStyle=lit?"rgba(40,70,120,.45)":"rgba(170,190,230,.35)";x.stroke();
      if(kind==="heli"&&!reduce){x.rotate(tt*18);x.strokeStyle=lit?"rgba(40,60,100,.35)":"rgba(200,210,240,.35)";x.lineWidth=.06;x.beginPath();x.moveTo(-.9,0);x.lineTo(.9,0);x.moveTo(0,-.9);x.lineTo(0,.9);x.stroke()}
      x.restore();
      // polohové svetlá: červené vľavo, zelené vpravo, biely záblesk a červený maják
      if(dayL<.75){
        const r=p.trk*Math.PI/180,span=kind==="heavy"?1.05:kind==="prop"?1.1:.9,wy=-.12+.48;
        const at=(ux,uy)=>[p.sx+(ux*Math.cos(r)-uy*Math.sin(r))*sz,p.sy+(ux*Math.sin(r)+uy*Math.cos(r))*sz];
        const lamp=(pt,col,rad,al)=>{const lg=x.createRadialGradient(pt[0],pt[1],0,pt[0],pt[1],rad);lg.addColorStop(0,col.replace("A",al));lg.addColorStop(1,col.replace("A",0));x.fillStyle=lg;x.beginPath();x.arc(pt[0],pt[1],rad,0,6.283);x.fill()};
        const k1=1-dayL;
        lamp(at(-span,wy),"rgba(255,60,60,A)",5+sz*.25,k1);lamp(at(span,wy),"rgba(60,255,120,A)",5+sz*.25,k1);
        const ph=(tt+(parseInt(a.hex,16)%97)/97)%1.3;
        if(!reduce&&(ph<.06||(ph>.16&&ph<.22))){lamp(at(-span,wy),"rgba(255,255,255,A)",9+sz*.4,k1);lamp(at(span,wy),"rgba(255,255,255,A)",9+sz*.4,k1)}
        lamp(at(0,0),"rgba(255,70,50,A)",4+sz*.2,k1*(reduce?.8:.35+.65*Math.max(0,Math.sin(tt*6.3))));
      }
      // menovka: vybrané lietadlo väčšia, ostatné vysoko nad obzorom malá
      if(isF||(p.el>25&&p.sy>84&&p.sy<v.fb-20)){
        const n=skyWinName(a),label=isF?n.title:(n.al||"");
        if(label){
          x.font=(isF?"700 15px":"600 12px")+" Inter,system-ui,sans-serif";x.textAlign="left";x.textBaseline="middle";
          const tw=x.measureText(label).width,off=sz*(isF?2.4:1.4);let lx=p.sx+off;const ly=p.sy-sz*(isF?2.4:1.2);
          if(lx+tw+12>v.fr)lx=p.sx-off-tw;
          x.fillStyle="rgba(5,7,15,"+(isF?.62:.4)+")";const ph2=isF?28:20;x.beginPath();x.roundRect(lx-8,ly-ph2/2,tw+16,ph2,ph2/2);x.fill();
          x.fillStyle=isF?(ok?"#6dffc7":"#ffcf4f"):"rgba(255,255,255,.88)";x.fillText(label,lx,ly+.5);
        }
      }
      SKYV.hit.push([p.sx,p.sy,Math.max(26,sz*1.6),a.hex]);
    }
    // 7) okraj okna: jemná vineta, aby obloha pôsobila ako výhľad
    const vg=x.createRadialGradient(W/2,H/2,Math.min(W,H)*.35,W/2,H/2,Math.hypot(W,H)*.6);
    vg.addColorStop(0,"rgba(0,0,0,0)");vg.addColorStop(1,"rgba(0,0,0,"+(.28+.2*night)+")");x.fillStyle=vg;x.fillRect(0,0,W,H);
  }
  const fps=reduce?1:document.hidden?1:30;
  setTimeout(()=>{if(!SKYV.raf&&!$("skyWin").hidden)SKYV.raf=requestAnimationFrame(skyWinFrame)},1000/fps);
}
function skyWinStart(){if(!SKYV.raf)SKYV.raf=requestAnimationFrame(skyWinFrame)}
$("swSky")?.addEventListener("click",e=>{
  let best=null,bd=1e9;
  for(const [hx,hy,hr,hex] of SKYV.hit){const d=Math.hypot(e.clientX-hx,e.clientY-hy);if(d<hr&&d<bd){bd=d;best=hex}}
  if(best){SKYV.pick=best;SKYV.pickT=Date.now();skyWinMin(false);skyWinRender();try{SFX.play("tap")}catch(err){}}
  else skyWinMin(!$("skyWin").classList.contains("swMin"));
});
// ťuknutie na prázdnu oblohu skryje kartu: na tablete potom ostane len obloha (ako živý obraz na stene)
function skyWinMin(on){
  const w=$("skyWin");if(!w)return;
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
  SWIN.seen=new Set();SWIN.ready=new Set();SWIN.first=true;SWIN.t0=Date.now();
  if(S.view!=="now")setView("now");
  w.hidden=false;document.body.classList.add("swOpen");
  // ako modálne okno v najvyššej vrstve: iné okienka appky ho nezakryjú a nezablokujú ťuknutia
  try{if(!w.open)w.showModal()}catch(e){w.setAttribute("open","")}
  const snd=LS.get("ctl_swSnd",true)!==false;
  $("swSnd").setAttribute("aria-pressed",String(snd));$("swSnd").textContent=snd?"🔔":"🔕";
  if(typeof wakeOn==="function")wakeOn();
  skyWinMin(false);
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
  try{if(skyWinFsEl())(document.exitFullscreen||document.webkitExitFullscreen).call(document)}catch(e){}
  $("b-skyWin")?.focus();
}
$("b-skyWin")?.addEventListener("click",skyWinOpen);
$("swClose")?.addEventListener("click",skyWinClose);
$("swSnd")?.addEventListener("click",()=>{
  const on=LS.get("ctl_swSnd",true)===false;LS.set("ctl_swSnd",on);
  $("swSnd").setAttribute("aria-pressed",String(on));$("swSnd").textContent=on?"🔔":"🔕";
  if(on&&typeof SFX!=="undefined")try{SFX.seq([81,86,90],.16,{k:"bell",v:.05})}catch(e){}
});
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
