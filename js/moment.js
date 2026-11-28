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
  if(!o.stale&&!o.manual&&!a.emg&&(a.el??-1)>=MOMENT_WAVE_EL)return "nad";
  return "blizi";
}
// stupne nad obzorom → slová, ktorým rozumie aj dieťa
function elevWords(el){
  el=Math.max(0,+el||0);
  return el>=75?"priamo nad hlavou":el>=50?"vysoko nad hlavou":el>=30?"do polovice oblohy":el>=15?"nízko na oblohe":"tesne nad obzorom";
}
function momentSoon(){
  if(!S.pos||!S.list||!S.list.length||typeof approach!=="function")return null;
  let best=null;
  for(const a of S.list){const p=approach(a);if(p&&p.t>0&&p.t<1200&&p.el!=null&&p.el>MOMENT_WAVE_EL&&(best==null||p.t<best))best=p.t}
  return best;
}
function momentApply(){
  if(!UI2)return;
  const wave=$("b-wave");
  const st=momentState(S.top||null,{waved:!!wave&&wave.classList.contains("waved"),stale:typeof skyStale==="function"&&skyStale(),manual:!!S.manual,soon:S.top?null:momentSoon()});
  if(document.body.dataset.moment!==st)document.body.dataset.moment=st;
  // „Dnešný cieľ“: na Love najviac jedna veľká karta (advent má prednosť pred osobným lovom)
  const advent=$("adventCard"),hunt=$("huntHome");
  if(advent&&hunt)hunt.classList.toggle("ui2Off",!advent.hidden);
}
if(UI2){
  document.body.classList.add("ui2");
  const z=$("radarWaveZone");if(z)z.lastChild.textContent=" Zóna mávania";
  // reakcie: malé tlačidlo vedľa Mávni (podržanie Mávni funguje ďalej, toto je cesta pre klávesnicu a čítačku)
  const r=$("b-reactions");if(r){r.textContent="😊";r.setAttribute("aria-label","Vybrať reakciu")}
  for(const k of ["live","heroStatic","caught"])if(HOOKS[k])HOOKS[k].push(()=>momentApply());
  setInterval(()=>{if(!document.hidden)momentApply()},5000);
  momentApply();
}
