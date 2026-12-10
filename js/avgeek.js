/* ✈️ Redizajn 2027 · 2. iterácia pre AvGeekov.
   1 Režim údajov Spotter (čísla, ICAO, letecké jednotky) / Jednoduché (slová, metre) – deti majú Jednoduché
   2 Dátová lišta (volací znak · registrácia · ICAO typ · FL · kt · vzdialenosť), trasa BTS → STN ako nadpis, zdroj a čerstvosť dát
   3 Rozbor: Detail letu ako spodný panel s tromi polohami
   4 Radar: výber ◀ ▶, potiahnutie, šípky, oznámenie pre čítačku, stĺpce zoznamu (kreslenie v js/ui.js)
   5 Sky-Lock HUD: zdvihnutý mobil zameria lietadlo bez ťukania
   6 Svetlo: Daylight High-Contrast / Night Radar, haptické vzory HAPTIC, zvuky momentov
   Logika mávania a overovania sa nemení. */

/* ---------- 1 režim údajov a jednotky ---------- */
const AVG={lock:null,lockT:0,hud:false,announce:""};
/* ---------- herná slučka bez prezradenia (Overhaul 2027 · krok 1) ----------
   Kým hráč typ nemá v Hangári, Obloha ukazuje len rodinu lietadla; kým si netipol cieľ, trasa sa nikde neukáže.
   Nastavenie „Ukazovať typ a cieľ hneď“ (ctl_reveal) vypne obe tajomstvá aj hádanky. */
const revealAll=()=>!!LS.get("ctl_reveal",false);
function typeSecret(a){return !!a&&!a.santa&&!revealAll()&&!!a.type&&a.type!=="?"&&!(COL.types[a.type]&&COL.types[a.type].n)}
function typeShown(a,m){return typeSecret(a)?(FAM_SK[catGuess(a.type).fam]||"Neznáme lietadlo"):typeName(a,m)}
function typeCode(a){return typeSecret(a)?"?":(a&&a.type)||""}
function destSecret(a){return !!a&&!revealAll()&&!!S.guess&&typeof guessReady==="function"&&guessReady()&&typeof GUESSED!=="undefined"&&!GUESSED[a.hex]&&!!routeOf(a)}
// predvolene Jednoduché (bežný hráč); údaje pre spotterov sa zapínajú v nastaveniach
function dataSimple(){return (typeof KID==="function"&&KID())||LS.get("ctl_data","simple")!=="spotter"}
function unitsAv(){return LS.get("ctl_units",dataSimple()?"metric":"av")==="av"}
function avApply(){
  const simple=dataSimple();
  document.body.classList.toggle("dataSimple",simple);
  const t=$("t-data");if(t){t.classList.toggle("on",!simple);t.setAttribute("aria-checked",String(!simple))}
  const u=$("t-units");if(u){const av=unitsAv();u.classList.toggle("on",av);u.setAttribute("aria-checked",String(av))}
}
// text „kam pozrieť“: spotter = AZ/EL, jednoduché = slová
function lookText(a,el){
  if(dataSimple())return el>=75?"Priamo nad tebou":`Pozri na ${dirL(a.bear)} · ${elevWords(el)}`;
  return `AZ ${String(Math.round(((a.bear%360)+360)%360)).padStart(3,"0")}° · EL ${Math.round(el)}°`;
}
function lookSubText(a){
  if(dataSimple())return S.heading!=null?"Šípka ukazuje, kam sa otočiť":"Ťukni na kompas a šípka ťa navedie";
  return `Pozri na ${dirL(a.bear)}`+(S.heading!=null?" · šípka ukazuje smer":" · ťukni na kompas");
}
const fmtAlt=a=>a.alt==null?"":unitsAv()?(a.fl!=null?"FL"+String(a.fl).padStart(3,"0"):nf(a.alt/0.3048)+" ft"):(a.alt>=1000?nf(a.alt/1000,1)+" km":nf(a.alt)+" m");
const fmtSpd=a=>a.spd==null?"":unitsAv()?(a.kt!=null?a.kt:Math.round(a.spd/1.852))+" kt":nf(a.spd)+" km/h";
const fmtVs=a=>a.vr==null||Math.abs(a.vr)<300?"":unitsAv()?(a.vr>0?"↑ +":"↓ ")+nf(Math.abs(Math.round(a.vr/100)*100))+" ft/min":(a.vr>0?"↑ +":"↓ ")+nf(Math.abs(a.vr*0.00508),1)+" m/s";

/* ---------- 2 dátová lišta, trasa, zdroj ---------- */
function regSeen(reg){reg=String(reg||"").toUpperCase();return COL.regs&&COL.regs[reg]?COL.regs[reg]:0}
function stripRender(a){
  const el=$("dataStrip");if(!el)return;
  if(!a||a.santa){el.hidden=true;return}
  const m=S.meta.get(a.hex)||{};
  const parts=[
    a.call&&!a.priv?["call",String(a.call).trim()]:null,
    a.reg&&!a.priv?["reg",a.reg]:null,
    a.type?["type",typeCode(a)]:null,
    fmtAlt(a)?["alt",fmtAlt(a)+(a.vr>300?" ↑":a.vr<-300?" ↓":"")]:null,
    fmtSpd(a)?["spd",fmtSpd(a)]:null,
    a.sq&&!a.priv&&/^7[567]00$/.test(a.sq)?["sq","SQ "+a.sq]:null
  ].filter(Boolean);
  const seen=a.reg&&!a.priv?regSeen(a.reg):0;
  el.innerHTML=parts.map(([k,v])=>`<span data-f="${k}">${esc(v)}</span>`).join("")+(seen?`<span data-f="seen" title="Toto lietadlo už poznáš">✓ ${new Date(seen).toLocaleDateString("sk-SK",{day:"numeric",month:"numeric",timeZone:"Europe/Bratislava"})}</span>`:"")+
    `<button type="button" class="stripMore" id="stripMore" aria-controls="more" aria-label="Rozbor letu">Rozbor ▴</button>`;
  el.hidden=dataSimple()||!parts.length;
  el.setAttribute("aria-label",parts.map(([,v])=>v).join(", "));
  $("stripMore").onclick=sheetOpen;
}
function headlineRender(a){
  if(a&&destSecret(a)){$("r-d").textContent="?";$("r-dn").textContent="";return}
  if(!a||dataSimple())return;
  const rt=routeOf(a),stale=skyStale()&&!a.santa;
  if(!rt||stale)return;
  const o=rt.origin.iata_code||rt.origin.icao_code,d=rt.destination.iata_code||rt.destination.icao_code;
  if(!o||!d)return;
  $("h-call").textContent=o+" → "+d;
  const m=S.meta.get(a.hex)||{},al=airlineOf(a)||(m.route&&m.route.airline&&m.route.airline.name)||"";
  $("h-type").textContent=[citySk(rt.destination.municipality||rt.destination.name),al,typeShown(a,m)].filter(Boolean).join(" · ");
}
// zdroj a čerstvosť polohy v popise radaru
function sourceRender(a){
  const el=$("dataSource");if(!el)return;
  if(!a||a.santa){el.hidden=true;return}
  const age=Math.max(0,Math.round(a.posAge!=null?a.posAge/1000:(a.seenPos||0)+(Date.now()-(S.rawT||Date.now()))/1000));
  const stale=skyStale(),guess=!stale&&age>30;
  // „Odhad polohy“: poloha je staršia ako 30 s a appka ju dopočítava – vidí to aj jednoduchý režim
  if(dataSimple()&&!guess){el.hidden=true;return}
  el.hidden=false;el.dataset.q=stale?"old":guess?"guess":age>15?"mid":"ok";
  el.textContent=(stale?"Stará poloha":guess?(dataSimple()?"Odhad":"Odhad polohy"):"ADS-B")+" · "+(age<60?age+" s":Math.round(age/60)+" min");
  el.title=guess?"Odhad polohy: posledná správa lietadla je staršia ako 30 s, appka dopočítava jeho pohyb":"";
}
for(const k of ["heroStatic","live"])if(HOOKS[k])HOOKS[k].push(a=>{const t=a||S.top;stripRender(t);sourceRender(t);if(k==="heroStatic")headlineRender(t)});
{
  const sub=$("h-type");
  if(sub&&!$("dataStrip")){const d=document.createElement("div");d.id="dataStrip";d.className="dataStrip";d.hidden=true;d.setAttribute("role","group");sub.after(d)}
  const cap=document.querySelector(".radarCaption");
  if(cap&&!$("dataSource")){const s=document.createElement("span");s.id="dataSource";s.className="dataSource";s.hidden=true;cap.insertBefore(s,cap.lastElementChild)}
}

/* ---------- 3 rozbor letu ako spodný panel (tri polohy) ---------- */
const SHEET_STOPS=["peek","half","full"];
function sheetOpen(){
  const m=$("more");if(!m)return;
  m.open=true;m.classList.add("asSheet");m.dataset.stop="half";
  document.body.classList.add("sheetOn");
  sheetExtras();
  const s=m.querySelector("summary");if(s)s.focus({preventScroll:true});
}
function sheetClose(){const m=$("more");if(!m)return;m.classList.remove("asSheet");m.open=false;document.body.classList.remove("sheetOn");$("stripMore")?.focus({preventScroll:true})}
function sheetExtras(){
  const box=$("sheetExtra");const a=S.top;if(!box||!a)return;
  const c=a.type&&!typeSecret(a)&&CAT[a.type],rows=[];
  if(typeSecret(a))rows.push(["Typ",typeShown(a)+" · odhalí ho mávnutie"]);
  if(c){rows.push(["Typ",c.name+" ("+a.type+")"]);if(c.year)rows.push(["Vyrába sa od",String(c.year)]);rows.push(["Motory",engineText(c.fam)]);if(c.seats)rows.push(["Miest",String(c.seats)])}
  if(a.reg&&!a.priv){const s=regSeen(a.reg);rows.push(["Registrácia",a.reg+(s?" · stretli ste sa "+new Date(s).toLocaleDateString("sk-SK",{timeZone:"Europe/Bratislava"}):" · ešte ste sa nestretli")])}
  if(a.sq&&!a.priv)rows.push(["Squawk",a.sq]);
  rows.push(["Kurz",a.trk!=null?String(Math.round(a.trk)).padStart(3,"0")+"°":"—"],["Vertikálne",fmtVs(a)||"vodorovne"],["Zdroj",($("dataSource")&&$("dataSource").textContent)||"ADS-B"]);
  box.innerHTML=rows.map(([k,v])=>`<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("");
}
{
  const m=$("more");
  if(m&&!$("sheetExtra")){
    const dl=document.createElement("dl");dl.id="sheetExtra";dl.className="sheetExtra";m.querySelector(".moreIn")?.prepend(dl);
    const h=document.createElement("button");h.type="button";h.className="sheetGrip";h.id="sheetGrip";h.setAttribute("aria-label","Zmeniť veľkosť panelu");m.prepend(h);
    const x=document.createElement("button");x.type="button";x.className="sheetX";x.id="sheetX";x.setAttribute("aria-label","Zavrieť rozbor");x.textContent="✕";m.prepend(x);
    x.onclick=sheetClose;
    h.onclick=()=>{const i=SHEET_STOPS.indexOf(m.dataset.stop);m.dataset.stop=SHEET_STOPS[(i+1)%3]};
    let y0=null,st=null;
    h.addEventListener("pointerdown",e=>{y0=e.clientY;st=m.dataset.stop;h.setPointerCapture(e.pointerId)});
    h.addEventListener("pointerup",e=>{if(y0==null)return;const dy=e.clientY-y0;y0=null;if(Math.abs(dy)<24)return;const i=SHEET_STOPS.indexOf(st);if(dy<0)m.dataset.stop=SHEET_STOPS[Math.min(2,i+1)];else if(i===0)sheetClose();else m.dataset.stop=SHEET_STOPS[i-1]});
    m.addEventListener("toggle",()=>{if(!m.open&&m.classList.contains("asSheet"))sheetClose();if(m.open)sheetExtras()});
    document.addEventListener("keydown",e=>{if(e.key==="Escape"&&m.classList.contains("asSheet"))sheetClose()});
    const back=document.createElement("div");back.className="sheetBack";back.id="sheetBack";back.onclick=sheetClose;document.body.append(back);
  }
}

/* ---------- 4 výber lietadla bez ťukania do plátna ---------- */
function radarTargets(){return (S.list||[]).filter(a=>(a.el??-1)>0&&!(a.fade<1)).slice().sort((x,y)=>((x.bear%360)+360)%360-((y.bear%360)+360)%360)}
function radarStep(dir){
  const list=radarTargets();if(!list.length)return;
  const cur=S.top?list.findIndex(a=>a.hex===S.top.hex):-1;
  const next=list[(cur+dir+list.length)%list.length];
  S.pick=next.hex;tick(true);haptic(HAPTIC.tick);
  radarAnnounce(next);
}
function radarAnnounce(a){
  const live=$("radarLive");if(!live||!a)return;
  const view=radarViewState(a);
  const name=(a.call&&!a.priv?String(a.call).trim():"")||(a.type&&CAT[a.type]?CAT[a.type].name:"lietadlo");
  live.textContent=name+(view.feed!=="live"?", poloha nie je živá":", "+dirL(a.bear)+", "+Math.round(a.el||0)+" stupňov nad obzorom")+
    (view.mode==="ready"?", v dosahu na mávnutie":view.mode==="city"?", režim mesta":"");
}
{
  const stage=$("stage");
  if(stage&&!$("radarStep")){
    // jeden výberový pás pod radarom: ◀ vybrané lietadlo · zdroj ▶ a „7 ›“ otvorí zoznam (Overhaul 2027)
    const cap=document.querySelector(".radarCaption");
    const g=document.createElement("div");g.className="radarStep";g.id="radarStep";g.setAttribute("role","group");g.setAttribute("aria-label","Výber lietadla");
    g.innerHTML=`<button type="button" id="radarPrev" aria-label="Predchádzajúce lietadlo">◀</button><button type="button" id="radarNext" aria-label="Ďalšie lietadlo">▶</button><button type="button" id="radarListBtn" aria-haspopup="dialog" aria-controls="nearSheet"><span id="radarStepTxt"></span> ›</button><span class="sr-only" id="radarLive" aria-live="polite"></span>`;
    (cap||stage).append(g);
    if(cap){cap.prepend($("radarPrev"));$("dataSource")?.after($("radarNext"))}
    $("radarPrev").onclick=()=>radarStep(-1);$("radarNext").onclick=()=>radarStep(1);
    $("radarListBtn").onclick=e=>{
      const d=$("nearSheet");renderList(S.list||[]);
      if(!d.open){d.returnFocus=e.isTrusted?e.currentTarget:document.activeElement;d.showModal();const h=$("nearSheetTitle");h.tabIndex=-1;h.focus({preventScroll:true})}
    };
    // šípky na klávesnici, keď je fokus na radare
    stage.tabIndex=0;stage.setAttribute("aria-label","Radar oblohy – šípkami vyberieš lietadlo");
    stage.addEventListener("keydown",e=>{if(e.key==="ArrowRight"){radarStep(1);e.preventDefault()}else if(e.key==="ArrowLeft"){radarStep(-1);e.preventDefault()}});
  }
  const ns=$("nearSheet");
  if(ns){
    ns.addEventListener("close",()=>{const opener=ns.returnFocus;ns.returnFocus=null;if(opener?.isConnected&&!opener.hidden)opener.focus({preventScroll:true});else if(!$("radarListBtn").hidden)$("radarListBtn").focus({preventScroll:true});else $("stage").focus({preventScroll:true})});
    ns.addEventListener("click",e=>{if(e.target===ns||e.target.closest("[data-sheet-close]")||e.target.closest(".row[data-hex]"))ns.close()});
    ns.addEventListener("keydown",e=>{if((e.key==="Enter"||e.key===" ")&&e.target.closest(".row[data-hex]"))setTimeout(()=>ns.close(),0)})}
}
function radarStepTxt(){const t=$("radarStepTxt");if(!t)return;const n=radarTargets().length;const label="Lietadlá v okolí ("+n+")";if(t.textContent!==label)t.textContent=label;
  for(const id of ["radarPrev","radarNext"]){const b=$(id);if(b)b.disabled=n<2}$("radarListBtn").hidden=!n}
if(HOOKS.live)HOOKS.live.push(()=>radarStepTxt());

/* ---------- 6a haptické vzory a zvuky momentov ---------- */
const HAPTIC={tick:8,warm:12,lock:[20,40,20],wave:60,rare:[30,50,30,50,80],error:[80,60,80]};
// iPhone (Safari 18+): prehliadač nepodporuje vibrácie; neoficiálny trik – prepnutie systémového prepínača zavibruje
function iosTap(){
  if(!LS.get("ctl_iosHaptic",false))return;
  try{let l=$("iosHapticLbl");if(!l){l=document.createElement("label");l.id="iosHapticLbl";l.className="sr-only";l.innerHTML='<input type="checkbox" switch aria-hidden="true" tabindex="-1">';document.body.append(l)}l.click()}catch(e){}
}
function hapticP(p){if(S.vib===false||document.hidden)return;haptic(p);if(!navigator.vibrate)iosTap()}
let AVG_AC=null;
function blip(freq,dur=.08,type="sine",vol=.05){if(typeof SFX!=="undefined")SFX.play("tap")}
const FXS={lock:()=>SFX.play("lock"),wave:()=>SFX.play("done"),rare:tier=>SFX.play("reward",tier),approach:()=>SFX.play("near")};
// priblíženie: jeden jemný zvonček, keď sa lietadlo blíži k zóne (6°), a dva tóny, keď sa dá mávať (10°) – žiadne opakované pípanie
{let last={hex:"",st:0};setInterval(()=>{const a=S.top;if(!a||document.hidden||S.view!=="now"){last={hex:"",st:0};return}
  const el=a.el??0,st=el>=10?2:el>=6?1:0;
  if(a.hex===last.hex&&st>last.st){if(st===1){SFX.play("near");hapticP(HAPTIC.tick)}else{SFX.play("ready");hapticP(HAPTIC.warm)}}
  last={hex:a.hex,st}},1000)}
// mávnutie a odhalenie
if(typeof waveBatchEnd==="function"){
  const end=waveBatchEnd;
  waveBatchEnd=function(){const b=WB;const r=end.apply(this,arguments);try{if(b&&b.hex){hapticP(HAPTIC.wave);if(!b.caught)SFX.play(b.items&&b.items.length?"done":"soft");waveRipple()}}catch(e){}return r};
}
function waveRipple(){const s=$("stage");if(!s||RM())return;s.classList.remove("waveRipple");void s.offsetWidth;s.classList.add("waveRipple");setTimeout(()=>s.classList.remove("waveRipple"),900)}

/* ---------- 5 Sky-Lock HUD ---------- */
const LOCK_IN=6,LOCK_OUT=10,AIM_IN=15,LOCK_HOLD=400;
let skyPitch=null,skyOriOn=false;
function angDiff(a,b){return Math.abs(((a-b)%360+540)%360-180)}
// chyba zamerania medzi osou kamery (heading, pitch) a lietadlom (bear, el)
function aimError(a){
  if(S.heading==null||skyPitch==null||!a)return null;
  const dAz=angDiff(S.heading,a.bear)*Math.cos((Math.min(skyPitch,a.el||0))*Math.PI/180),dEl=(a.el||0)-skyPitch;
  return Math.hypot(dAz,dEl);
}
function skyLockState(err,prev,heldMs){
  if(err==null)return "off";
  if(prev==="lock"&&err<=LOCK_OUT)return "lock";
  if(err<LOCK_IN)return heldMs>=LOCK_HOLD?"lock":"aim";
  if(err<AIM_IN)return "aim";
  return "hud";
}
function hudRender(){
  const hud=$("skyHud");if(!hud)return;
  const on=AVG.hud&&S.view==="now"&&!!S.top;
  hud.hidden=!on;document.body.classList.toggle("hudOn",on);
  if(!on)return;
  const a=S.top,err=aimError(a),now=performance.now();
  if(err!=null&&err<LOCK_IN){if(!AVG.inT)AVG.inT=now}else AVG.inT=0;
  const st=skyLockState(err,AVG.lock,AVG.inT?now-AVG.inT:0);
  if(st==="lock"&&AVG.lock!=="lock"){hapticP(HAPTIC.lock);FXS.lock()}
  else if(st==="aim"&&now-AVG.lockT>Math.max(250,(err||15)*60)){AVG.lockT=now;hapticP(HAPTIC.warm)}
  AVG.lock=st;hud.dataset.state=st;
  const ring=$("hudRing");if(ring){const r=st==="lock"?22:Math.max(26,Math.min(120,(err??60)*4));ring.setAttribute("r",r)}
  // šípka k cieľu, keď je mimo záberu
  const arr=$("hudArrow"),lbl=$("hudArrowTxt");
  if(err!=null&&err>AIM_IN&&S.heading!=null&&skyPitch!=null){
    const dAz=((a.bear-S.heading)%360+540)%360-180,dEl=(a.el||0)-skyPitch,ang=Math.atan2(-dEl,dAz)*180/Math.PI;
    arr.style.display="";arr.style.transform=`rotate(${ang}deg)`;lbl.textContent=(Math.abs(dEl)>Math.abs(dAz)?(dEl>0?"↑ ":"↓ ")+Math.round(Math.abs(dEl)):(dAz>0?"→ ":"← ")+Math.round(Math.abs(dAz)))+"°";
  }else{arr.style.display="none";lbl.textContent=""}
  $("hudData").textContent=[(a.call&&!a.priv?String(a.call).trim():""),typeCode(a),fmtAlt(a),"EL "+Math.round(a.el||0)+"°"].filter(Boolean).join(" · ");
  $("hudState").textContent=st==="lock"?"ZAMERANÉ – zamávaj":st==="aim"?"Zameriavam…":S.heading==null?"Zapni kompas – ťukni na šípku":"Hľadaj lietadlo podľa šípky";
  $("hudCal").hidden=!(S.compassAcc!=null&&S.compassAcc>25);
}
function hudOri(e){
  if(e.beta==null)return;
  // mobil na výšku: beta 90° = os kamery vodorovne → elevácia osi ≈ beta − 90
  skyPitch=Math.max(-10,Math.min(90,e.beta-90));
  if(e.webkitCompassAccuracy!=null)S.compassAcc=e.webkitCompassAccuracy;
  if(!LS.get("ctl_skylock",true)||S.view!=="now"||!S.top)return;
  // zdvihnutý mobil (beta nad 60°) zapne HUD, sklopený (pod 35°) vráti radar; po ručnom zatvorení 20 s pokoj
  if(!AVG.hud&&e.beta>60&&Date.now()-(AVG.hudOffT||0)>20000)AVG.hud=true;
  else if(AVG.hud&&e.beta<35){AVG.hud=false;AVG.lock=null}
}
function skyLockEnable(){
  if(skyOriOn)return;
  const go=()=>{if(skyOriOn)return;skyOriOn=true;addEventListener("deviceorientation",hudOri);if(typeof bindOri==="function")bindOri()};
  try{if(typeof DeviceOrientationEvent!=="undefined"&&typeof DeviceOrientationEvent.requestPermission==="function"){DeviceOrientationEvent.requestPermission().then(p=>{if(p==="granted")go()}).catch(()=>{})}else go()}catch(e){}
}
{
  if(!$("skyHud")){
    const h=document.createElement("section");h.id="skyHud";h.className="skyHud";h.hidden=true;h.setAttribute("aria-label","Sky-Lock – zameranie lietadla");
    h.innerHTML=`<svg viewBox="-160 -160 320 320" aria-hidden="true"><circle r="150" class="hudGrid"/><path d="M-160 0H-40M40 0H160M0 -160V-40M0 40V160" class="hudGrid"/><circle id="hudRing" r="80" class="hudRing"/><path d="M0 -14L14 0L0 14L-14 0Z" class="hudLock"/></svg>
      <div class="hudArrow" id="hudArrow" aria-hidden="true">➤</div><b class="hudArrowTxt" id="hudArrowTxt" aria-hidden="true"></b>
      <p class="hudState" id="hudState" role="status"></p><p class="hudData" id="hudData"></p><p class="hudCal" id="hudCal" hidden>Kompas je nepresný – otoč mobil do osmičky</p>
      <button type="button" class="hudWave" id="hudWave">👋 Mávni</button><button type="button" class="hudClose" id="hudClose" aria-label="Zavrieť Sky-Lock">✕</button>`;
    document.body.append(h);
    $("hudWave").onclick=()=>{const w=$("b-wave");if(w&&!w.disabled)w.click()};
    $("hudClose").onclick=()=>{AVG.hud=false;AVG.hudOffT=Date.now();hudRender()};
  }
  setInterval(()=>{if(!document.hidden&&(AVG.hud||!$("skyHud").hidden))hudRender()},100);
  // Sky-Lock sa zapne pri prvom ťuknutí na kompas alebo cez tlačidlo v hrdinovi
  $("compass")?.addEventListener("click",skyLockEnable);
}

/* ---------- 6b svetlo: Daylight High-Contrast a Night Radar ---------- */
function lightMode(){
  const pref=LS.get("ctl_light","auto");
  if(pref!=="auto")return pref;
  if(LS.get("ctl_sun",false))return "day";
  if(typeof SPACE==="undefined"||!S.pos)return "";
  const s=SPACE.sunAlt();
  return s>10?"day":s<-8?"night":"";
}
function lightApply(force){
  // prechod nikdy počas zamerania alebo odhalenia kartičky
  if(!force&&(AVG.lock==="lock"||$("cardM")?.classList.contains("on")))return;
  const m=lightMode();
  if((document.body.dataset.light||"")!==m){if(m)document.body.dataset.light=m;else delete document.body.dataset.light}
}
setInterval(()=>lightApply(false),60000);

/* ---------- nastavenia ---------- */
{
  const anchor=$("t-sun")?.closest(".sr");
  if(anchor&&!$("t-data")){
    anchor.insertAdjacentHTML("beforebegin",`<div class="sr"><div>📊 Údaje pre spotterov<small>AZ/EL, ICAO kódy, volací znak a registrácia. Vypnuté = jednoduché slová.</small></div><button class="tog" id="t-data" role="switch" aria-label="Údaje pre spotterov"></button></div>
<div class="sr"><div>✈️ Letecké jednotky<small>FL, uzly a ft/min namiesto metrov a km/h</small></div><button class="tog" id="t-units" role="switch" aria-label="Letecké jednotky"></button></div>
<div class="sr"><div>👁️ Ukazovať typ a cieľ hneď<small>Vypne hádanie cieľa a typu. Inak ich odhalí až mávnutie.</small></div><button class="tog" id="t-reveal" role="switch" aria-label="Ukazovať typ a cieľ hneď"></button></div>
<div class="sr"><div>🔔 Zvuky appky<small>Jemné tóny pri mávnutí, kartičke a priblížení lietadla</small></div><button class="tog" id="t-sfx" role="switch" aria-label="Zvuky appky"></button></div>
<div class="sr"><div>📱 Mávanie mobilom<small>Tlačidlo, po ktorom zamávaš pohybom mobilu namiesto ťuknutia</small></div><button class="tog" id="t-gesture" role="switch" aria-label="Mávanie mobilom"></button></div>
<div class="sr"><div>🎯 Sky-Lock<small>Zdvihni mobil k oblohe a appka zameria lietadlo</small></div><button class="tog" id="t-skylock" role="switch" aria-label="Sky-Lock"></button></div>
<div class="sr"><div>📳 Haptika na iPhone (skúšobné)<small>Využíva systémový prepínač Safari 18+, nemusí fungovať všade</small></div><button class="tog" id="t-ioshap" role="switch" aria-label="Haptika na iPhone"></button></div>`);
    const tog=(id,key,def)=>{const b=$(id);const set=()=>{const on=!!LS.get(key,def);b.classList.toggle("on",on);b.setAttribute("aria-checked",String(on))};b.onclick=()=>{LS.set(key,!LS.get(key,def));set();haptic(10)};set()};
    $("t-data").onclick=()=>{LS.set("ctl_data",dataSimple()?"spotter":"simple");avApply();tick(true);haptic(10)};
    $("t-units").onclick=()=>{LS.set("ctl_units",unitsAv()?"metric":"av");avApply();tick(true);haptic(10)};
    tog("t-skylock","ctl_skylock",true);tog("t-ioshap","ctl_iosHaptic",false);tog("t-reveal","ctl_reveal",false);tog("t-gesture","ctl_gesture",false);tog("t-sfx","ctl_sfx",true);$("t-sfx").addEventListener("click",()=>{if(LS.get("ctl_sfx",true))SFX.play("done")});const gs=()=>document.body.classList.toggle("gestureAllowed",!!LS.get("ctl_gesture",false));gs();$("t-gesture").addEventListener("click",gs);$("t-reveal").addEventListener("click",()=>{if(S.top)renderHeroStatic(S.top);tick(true)});
  }
  const sun=$("t-sun");if(sun)sun.addEventListener("click",()=>setTimeout(()=>lightApply(true),0));
}
avApply();lightApply(true);

// elevácia v texte: spotter = stupne, jednoduché = slová
function elevText(el){return dataSimple()?elevWords(el):"EL "+Math.round(el)+"°"}

/* ---------- 7 Hangár: dlaždice, materiály vzácnosti, triedenie, palubný lístok ---------- */
const ENGINES={quad:4,prop4:4,tri:3,ga:1,ga1:1,jetT:1,fighter:1,delta:1};
function engineText(fam){return fam==="heli"?"vrtuľník":String(ENGINES[fam]||2)}
// vzácnosť ako 1–5 bodiek (bežná 1 … legendárna 5) a koruna pre legendy – čitateľné aj bez farby
function rarityPips(r){const n=(RORD[r]??0)+1;return `<i class="pips" aria-hidden="true">${"●".repeat(n)}${"○".repeat(5-n)}${r==="l"?"👑":""}</i>`}
function hangarTile(k,v){
  const c=CAT[k],r=typeTier(k),own=!!v?.n,known=own||!!v,f=own?cardCoverForm(v):"",fi=f?FORMS.find(x=>x[0]===f):null;
  const src=cardArtURL(f,catGuess(k).code,true);
  return `<span class="hTile ${r}${known?"":" miss"}${v?.shiny?" shiny":""}" data-card-form="${esc(f)}"><span class="hArt">${known?`<img src="${esc(src)}" alt="" loading="lazy" decoding="async">`:'<b class="hGhost" aria-hidden="true">✈</b>'}</span>`+
    `<span class="hMeta"><b class="mono">${esc(k)}</b>${rarityPips(r)}${fi?`<span class="hForm" aria-hidden="true">${fi[1]}</span>`:""}${own&&!v.ver?'<span class="hPend" aria-hidden="true">⏳</span>':""}</span></span>`+
    `<span class="hName">${known?esc(c?.name||catGuess(k).name):"Ešte chýba"}</span>`;
}
const HSORT=[["new","Nové"],["maker","Výrobca"],["rar","Vzácnosť"],["az","A–Z"]];
function hangarSortKey(){const v=LS.get("ctl_hSort","new");return HSORT.some(x=>x[0]===v)?v:"new"}
function hangarSortHTML(){const cur=hangarSortKey();return `<div class="hSort" role="group" aria-label="Zoradiť">${HSORT.map(([k,l])=>`<button type="button" data-hsort="${k}" aria-pressed="${cur===k}" class="${cur===k?"on":""}">${l}</button>`).join("")}</div>`}
const makerOf=k=>(CAT[k]&&CAT[k].maker)||catGuess(k).maker||"Iné";
function hangarSort(list,owned){
  const m=hangarSortKey(),L=[...list];
  if(m==="maker")L.sort((a,b)=>makerOf(a).localeCompare(makerOf(b),"sk")||(CAT[a]?.name||a).localeCompare(CAT[b]?.name||b,"sk"));
  else if(m==="rar")L.sort((a,b)=>(RORD[typeTier(b)]-RORD[typeTier(a)])||(CAT[a]?.name||a).localeCompare(CAT[b]?.name||b,"sk"));
  else if(m==="az")L.sort((a,b)=>(CAT[a]?.name||a).localeCompare(CAT[b]?.name||b,"sk"));
  hangarGroup.last=null;
  return L;
}
// skupina podľa výrobcu s postupom (napr. Airbus 5/23) – len pri triedení podľa výrobcu
function hangarGroup(k,owned){
  if(hangarSortKey()!=="maker")return "";
  const mk=makerOf(k);if(hangarGroup.last===mk)return "";hangarGroup.last=mk;
  const all=CATALOG.filter(c=>c[2]===mk&&!TROPHY.has(c[0])),have=all.filter(c=>owned[c[0]]?.n).length;
  return `<h3 class="hGroup"><span>${esc(mk)}</span><span class="mono">${have}/${all.length||"?"}</span><i style="--p:${all.length?Math.round(have/all.length*100):0}%"></i></h3>`;
}
// palubný lístok pod kartičkou: kupón s veľkým ICAO kódom, 4 polia a QR na odkaz kartičky
function boardingPass(k,v){
  const c=CAT[k],r=typeTier(k),freq=5-(RORD[r]??0);
  const first=v.first?new Date(v.first).toLocaleDateString("sk-SK",{day:"numeric",month:"numeric",year:"numeric",timeZone:"Europe/Bratislava"}):"—";
  const dots=`<span class="freq" aria-label="Frekvencia ${freq} z 5">${"●".repeat(freq)}${"○".repeat(5-freq)}</span>`;
  return `<section class="bpass ${r}" aria-label="Palubný lístok">
    <header class="bpBand"><span>ATLAS OBLOHY · PALUBNÝ LÍSTOK</span>${rarityPips(r)}</header>
    <div class="bpMain"><div class="bpCode mono">${esc(k)}</div><div class="bpName">${esc(c?.name||catGuess(k).name)}<small>${esc(RAR[r].n)}${v.shiny?" · ✨ lesklá":""}</small></div></div>
    <div class="bpPerf" aria-hidden="true"></div>
    <dl class="bpGrid"><div><dt>Prvé stretnutie</dt><dd class="mono">${esc(first)}</dd></div><div><dt>Vyrába sa od</dt><dd class="mono">${c?.year||"—"}</dd></div>
      <div><dt>Motory</dt><dd class="mono">${esc(engineText(c?.fam||catGuess(k).fam))}</dd></div><div><dt>Nad Slovenskom</dt><dd>${dots}</dd></div></dl>
    ${v.n?`<div class="bpQR" id="bpQR" aria-label="QR kód odkazu na kartičku"></div>`:""}
    ${v.n&&typeof journalShow==="function"?`<button type="button" class="bpLog" data-log-type="${esc(k)}">Všetky stretnutia s týmto typom ›</button>`:""}
  </section>`;
}
async function boardingQR(k){
  const box=$("bpQR");if(!box||typeof loadQR!=="function"||typeof shareUrl!=="function")return;
  try{await loadQR();const q=qrcode(0,"M");q.addData(shareUrl("c",k));q.make();box.innerHTML=q.createSvgTag({cellSize:3,margin:1,scalable:true,alt:"QR odkaz na kartičku"})}catch(e){box.remove()}
}
{
  const root=$("cardBig");
  if(root)new MutationObserver(()=>{
    const holo=root.querySelector(".holoWrap");if(!holo||root.querySelector(".bpass")||!cardK||!COL.types[cardK])return;
    const det=root.querySelector(".cardDetails");if(!det)return;
    det.insertAdjacentHTML("beforebegin",boardingPass(cardK,COL.types[cardK]));boardingQR(cardK);
  }).observe(root,{childList:true});
}

$("cardBig")?.addEventListener("click",e=>{const b=e.target.closest("[data-log-type]");if(!b)return;closeModal($("cardM"));journalShow({ty:b.dataset.logType})});

/* ---------- Overhaul 2027: jeden výsledkový panel po mávnutí ---------- */
{
  const fb=document.querySelector(".waveFeedback");
  if(fb){
    const x=document.createElement("button");x.type="button";x.className="fbClose";x.setAttribute("aria-label","Zavrieť výsledok");x.textContent="×";fb.prepend(x);
    let tm=0;
    const show=()=>{
      const has=!!$("firstWaveResult").textContent.trim()||[...fb.querySelectorAll(".firstWaveAction,#atlasWaveResult")].some(b=>!b.hidden);
      fb.classList.toggle("show",has);clearTimeout(tm);
      if(has)tm=setTimeout(()=>{if(!fb.contains(document.activeElement))fb.classList.remove("show")},9000);
    };
    new MutationObserver(show).observe(fb,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:["hidden"]});
    x.onclick=()=>{fb.classList.remove("show");clearTimeout(tm)};
  }
}

/* ---------- Overhaul 2027: Hangár = Profil · Zbierka (4 záložky) · Komunita ---------- */
let hangarTab="cards";
function hangarTabSet(t,focus){
  hangarTab=t;$("v-col").dataset.htab=t;LS.set("ctl_htab",t);
  document.querySelectorAll(".hangarTabs [data-htab]").forEach(b=>{const on=b.dataset.htab===t;b.setAttribute("aria-selected",String(on));b.tabIndex=on?0:-1});
  $("albumModeLabel").textContent=document.querySelector(`.hangarTabs [data-htab="${t}"]`).textContent;
  $("atlasSection").hidden=!(t==="cards"||t==="spec");$("airlineSection").hidden=t!=="al";$("achBox").hidden=t!=="ach";$("regSection").hidden=t!=="regs";
  if(t==="regs"&&typeof regRender==="function")regRender();
  if(t==="cards"&&!["mine","miss"].includes(atlasMode))atlasMode="mine";
  if(t==="spec"&&["mine","miss"].includes(atlasMode))atlasMode="sets";
  if(t==="cards"||t==="spec")renderCards();
  if(t==="al"&&typeof renderAirlineAlbum==="function")renderAirlineAlbum();
  if(focus)document.querySelector(`.hangarTabs [data-htab="${t}"]`)?.focus({preventScroll:true});
}
document.querySelector(".hangarTabs")?.addEventListener("click",e=>{const b=e.target.closest("[data-htab]");if(b){hangarTabSet(b.dataset.htab);const d=$("albumModes");d.open=false;d.querySelector("summary").focus({preventScroll:true});haptic(8)}});
document.querySelector(".hangarTabs")?.addEventListener("keydown",e=>{if(e.key!=="ArrowRight"&&e.key!=="ArrowLeft")return;const ts=["cards","spec","regs","ach","al"],i=ts.indexOf(hangarTab);hangarTabSet(ts[(i+(e.key==="ArrowRight"?1:ts.length-1))%ts.length],true);e.preventDefault()});
// keď niekto (kód alebo odkaz) prepne atlasMode, záložka Hangára ho nasleduje
HOOKS.view.push(v=>{if(v!=="col")return;const t=["mine","miss"].includes(atlasMode)?"cards":"spec";if((hangarTab==="cards"||hangarTab==="spec")&&hangarTab!==t)hangarTabSet(t)});
// Hangár si pamätá naposledy otvorenú záložku
{const t=LS.get("ctl_htab","cards");hangarTabSet(["spec","regs","ach","al"].includes(t)?t:"cards")}
{const orig=openCollectionSection;openCollectionSection=function(id){if(id==="dailyBox"){setView("now");const d=$("dailyBox");d.open=true;d.querySelector("summary")?.focus({preventScroll:true});d.scrollIntoView({behavior:RM()?"auto":"smooth",block:"start"});return}if(id==="achBox"){setView("col");hangarTabSet("ach");$("achBox").scrollIntoView({block:"start"});return}if(id==="airlineSection"){setView("col");hangarTabSet("al");return}return orig(id)}}

/* ---------- Overhaul 2027: spoločná hlavička (názov záložky vľavo, jeden stav vpravo) ---------- */
const VIEW_TITLE={now:"Obloha",journal:"Denník",col:"Hangár"};
function headerApply(v){
  v=v||S.view;document.body.dataset.view=v;
  const l=$("logo");if(l&&VIEW_TITLE[v])l.textContent=VIEW_TITLE[v];
}
HOOKS.view.push(headerApply);headerApply(S.view||"now");
{const orig=applyTexts;applyTexts=function(){orig();headerApply()}}
