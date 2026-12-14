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
  w.classList.toggle("night",h>=22||h<6);
  const town=S.pos&&typeof townOf==="function"?townOf(S.pos):"";
  $("swPlace").textContent=town||(S.pos?(S.manual?"Zvolené miesto":"Tvoja poloha"):"Miesto nevybrané");
  const pair=pairInfo();
  $("swPlace").textContent=pair&&pair.nick?"Okno pre "+pair.nick+(town?" · "+town:""):$("swPlace").textContent;
  const view=radarViewState(null),live=view.feed==="live",gps=live&&(!!pair||!S.manual&&gpsFresh());
  const up=live?skyWinUp():[],focus=live?skyWinFocus(up):null;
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
  if($("swTitle").textContent!==title){$("swTitle").textContent=title;$("swTitle").classList.toggle("long",title.length>22)}
  $("swSub").textContent=sub;
  $("swFacts").innerHTML=facts;$("swFacts").hidden=!facts;
  $("swWave").hidden=!wave;
  const next=live?skyWinNext(focus):[];
  $("swNext").hidden=!next.length;
  $("swNextL").innerHTML=next.map(({a,t,el})=>{
    const n=skyWinName(a),type=skyWinType(a),when=t?"o "+Math.max(1,Math.round(t/60))+" min":"teraz";
    return '<li><b>'+esc(when)+'</b><span>'+esc(n.title)+(n.title!==type?' <i>· '+esc(type)+'</i>':"")+'</span></li>';
  }).join("");
  const mins=Math.floor((Date.now()-SWIN.t0)/60000),n=SWIN.seen.size,r=SWIN.ready.size;
  $("swPairBtn").textContent=pair?"Odpojiť od mobilu":"🔗 Prepojiť s mobilom";
  $("swFoot").textContent=(pair?"📺 Prepojené s mobilom"+(pair.nick?" ("+pair.nick+")":"")+" · "+pair.n+" "+pl(pair.n,"kartička","kartičky","kartičiek")+(n?" · ":""):"")+(n?"Od otvorenia okna"+(mins>=1?" ("+mins+" min)":"")+": "+n+" "+pl(n,"lietadlo","lietadlá","lietadiel")+(r?" · "+r+" v dosahu na mávnutie":""):pair?"":"Obrazovka nezhasne, kým je okno otvorené");
  skyWinDraw(up,focus,gps);
}
function skyWinDraw(up,focus,gps){
  const c=$("swCanvas");if(!c)return;
  const r=c.getBoundingClientRect(),dpr=Math.min(2,window.devicePixelRatio||1),W=Math.round(r.width*dpr);
  if(!W)return;
  if(c.width!==W){c.width=W;c.height=W}
  const x=c.getContext("2d"),cs=getComputedStyle(document.body),tok=k=>cs.getPropertyValue(k).trim()||"#fff";
  const act=tok("--c-action"),gold=tok("--c-gold"),txt=tok("--c-text"),line=tok("--c-radar-line");
  const cx=W/2,R=W/2-8*dpr;
  x.clearRect(0,0,W,W);
  x.lineWidth=1*dpr;
  for(const e of [0,30,60]){x.beginPath();x.arc(cx,cx,R*(90-e)/90,0,Math.PI*2);x.strokeStyle=line;x.globalAlpha=e?0.35:0.6;x.stroke()}
  x.globalAlpha=.18;x.beginPath();x.moveTo(cx-R,cx);x.lineTo(cx+R,cx);x.moveTo(cx,cx-R);x.lineTo(cx,cx+R);x.stroke();
  x.globalAlpha=.55;x.fillStyle=txt;x.font="600 "+Math.round(11*dpr)+"px Inter,system-ui,sans-serif";x.textAlign="center";x.textBaseline="middle";
  [["V",cx+R-10*dpr,cx],["J",cx,cx+R-10*dpr],["Z",cx-R+10*dpr,cx]].forEach(([t,a,b])=>x.fillText(t,a,b));
  x.globalAlpha=.4;x.font=Math.round(10*dpr)+"px Inter,system-ui,sans-serif";
  x.fillText("30°",cx+4*dpr,cx-R*60/90+9*dpr);x.fillText("60°",cx+4*dpr,cx-R*30/90+9*dpr);
  // stred = ty
  x.globalAlpha=1;x.fillStyle=act;x.beginPath();x.arc(cx,cx,3.5*dpr,0,Math.PI*2);x.fill();
  const order=up.slice().sort((a,b)=>(a===focus)-(b===focus));
  for(const a of order){
    const rr=R*(90-Math.min(90,a.el))/90,ang=(a.bear||0)*Math.PI/180,px=cx+rr*Math.sin(ang),py=cx-rr*Math.cos(ang);
    const isF=focus&&a.hex===focus.hex,ok=gps&&firstWaveEligible(a)&&!a.emg,s=(isF?11:7)*dpr;
    if(isF){
      const g=x.createRadialGradient(px,py,0,px,py,s*3.2);g.addColorStop(0,ok?act:gold);g.addColorStop(1,"transparent");
      x.globalAlpha=.35;x.fillStyle=g;x.beginPath();x.arc(px,py,s*3.2,0,Math.PI*2);x.fill();
      x.globalAlpha=.9;x.strokeStyle=ok?act:gold;x.lineWidth=1.5*dpr;x.beginPath();x.arc(px,py,s*1.9,0,Math.PI*2);x.stroke();
    }
    x.save();x.translate(px,py);x.rotate((a.trk||0)*Math.PI/180);
    x.globalAlpha=isF?1:ok?.95:.6;x.fillStyle=isF?(ok?act:gold):ok?act:txt;
    x.beginPath();x.moveTo(0,-s);x.lineTo(s*.72,s*.8);x.lineTo(0,s*.4);x.lineTo(-s*.72,s*.8);x.closePath();x.fill();
    x.restore();
  }
  x.globalAlpha=1;
}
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
  skyWinRender();
  clearInterval(SWIN.timer);SWIN.timer=setInterval(()=>{if(document.hidden)return;skyWinRender();if(Date.now()-SWIN.pairT>300e3)pairRefresh()},1000);
  $("swPair").hidden=true;clearInterval(PAIRQ.timer);PAIRQ.timer=0;pairRefresh();
}
function skyWinClose(){
  const w=$("skyWin");if(!w||w.hidden)return;
  w.hidden=true;document.body.classList.remove("swOpen");
  try{if(w.open)w.close()}catch(e){w.removeAttribute("open")}
  clearInterval(SWIN.timer);SWIN.timer=0;clearInterval(PAIRQ.timer);PAIRQ.timer=0;
  if(typeof wakeOff==="function")wakeOff();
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
// tablet: obnoviť zoznam kartičiek z mobilu
async function pairRefresh(){
  if(!pairInfo())return;SWIN.pairT=Date.now();
  try{
    const r=await apiPost("/api/pair/view",{}),d=await r.json();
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
    const r=await apiPost("/api/pair/req",{}),d=await r.json();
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
    const r=await apiPost("/api/pair/poll",{}),d=await r.json();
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
    try{await apiPost("/api/pair/off",{viewer:1})}catch(e){}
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
if(/[?&]okno\b/.test(location.search))setTimeout(skyWinOpen,600);
