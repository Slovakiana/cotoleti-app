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
