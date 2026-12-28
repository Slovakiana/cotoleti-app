"use strict";
/* ============ UI základ ============ */
function setStatus(x,live){$("status").textContent=x;$("dot").className="dot"+(live?" live":"")}
function err(x){$("err").textContent=x||"";$("heroErr").textContent=x||""}
let toastT;
const TQ=[];let tBusy=false;
/* 👋 po mávnutí: všetky odmeny v JEDNOM oznámení (namiesto 4–5 toastov za sebou) */
let WB=null;
function clearWaveRewards(){
  const details=$("waveRewardDetails");details.hidden=true;details.open=false;$("waveRewardList").replaceChildren();
}
function renderWaveRewards(items){
  clearWaveRewards();
  const unique=[...new Map(items.filter(x=>x[0]).map(x=>[x[0],x])).values()];
  if(!unique.length)return;
  $("waveRewardSummary").textContent="Odmeny a pokrok ("+unique.length+")";
  for(const [title,description] of unique){
    const li=document.createElement("li");li.textContent=[title,description].filter(Boolean).join(" · ");$("waveRewardList").append(li);
  }
  $("waveRewardDetails").hidden=false;
}
// Odhalenia patria k zbierke, takže zdieľajú jej profil, zámok a zálohu.
const revealSeenInPage=new Set(), revealObtainedInPage=new Set(), revealSeenTelemetry=new Map();
const revealKinds=new Set(["first","shiny","edition","form"]);
let revealRetryTimer=null;
function revealRetryWrite(delay=750){
  if(revealRetryTimer!==null||document.hidden||!storageCurrent())return;
  revealRetryTimer=setTimeout(()=>{
    revealRetryTimer=null;
    if(document.hidden||!storageCurrent()||!LSP.has("ctl_col"))return;
    withCollectionStorage(lsFlush).then(ok=>{if(!ok)revealRetryWrite(Math.min(delay*2,30000))})
      .catch(()=>revealRetryWrite(Math.min(delay*2,30000)));
  },delay);
}

const revealPredicate=(id,r)=>typeof r?.type==="string"&&/^[A-Z0-9]{2,12}$/.test(r.type)&&
  revealKinds.has(r.kind)&&Number.isFinite(r.at)&&r.at>0&&id===revealKey(r.kind,r.type,r.detail);
function revealKey(kind,type,detail=""){return kind==="edition"?kind+":"+detail:kind+":"+type+(detail?":"+detail:"")}
function revealRegister(kind,type,detail="",at=Date.now(),form="",premium=false){
  const entry={kind,type,detail,at,form,premium},id=revealKey(kind,type,detail);
  if(!storageCurrent()||!COL.types[type]?.n||!revealPredicate(id,entry))return "";
  if((kind==="edition"&&(!/^[a-z0-9]{1,40}$/.test(detail)||!COL.ed?.[detail]))||
     (kind==="form"&&(!hasCardForm(COL.types[type],detail))))return "";
  if(!collectionObject(COL.pendingReveals))COL.pendingReveals={};
  if(!Object.hasOwn(COL.pendingReveals,id)){
    COL.pendingReveals[id]=entry;
    LS.set("ctl_col",COL);revealRetryWrite();
  }
  return !COL.pendingReveals[id]?.seen&&!revealSeenInPage.has(id)?id:"";
}
function revealPending(){
  return Object.entries(COL.pendingReveals||{}).filter(([id,r])=>revealPredicate(id,r)&&!r.seen&&!revealSeenInPage.has(id)&&
    COL.types[r.type]?.n&&(r.kind!=="edition"||Object.hasOwn(COL.ed||{},r.detail))&&
    (r.kind!=="form"||hasCardForm(COL.types[r.type],r.detail))).sort((a,b)=>b[1].at-a[1].at);
}
function revealsCommitted(merged){
  // Hook až po úspešnom zápise. Staré obnovené odmeny znovu nemeriame.
  for(const [id,r] of Object.entries(merged.pendingReveals||{})){
    if(!revealPredicate(id,r))continue;
    if(revealObtainedInPage.delete(id)&&typeof collectorUseObtained==="function")collectorUseObtained(r.at);
    if(r.seen&&revealSeenTelemetry.has(id)){
      const at=revealSeenTelemetry.get(id);revealSeenTelemetry.delete(id);
      if(typeof collectorUseRevealed==="function")collectorUseRevealed(at);
    }
  }
}
function revealMounted(id,entry,source){
  if(!storageCurrent()||S.view!==source||document.hidden||COL.pendingReveals?.[id]?.seen||revealSeenInPage.has(id))return;
  revealSeenInPage.add(id);
  COL.pendingReveals[id]={...entry,seen:Date.now()};
  if(entry.kind!=="first"||entry.premium)revealSeenTelemetry.set(id,entry.at);
  LS.set("ctl_col",COL);revealRetryWrite();
  renderPendingReveals();
}
// Až po prvom skutočne viditeľnom obrázku; skrytá záložka ani rub kartičky nestačí.
function watchRevealFront(node,active,after){
  if(!after||!node)return;
  let observer;
  const stop=()=>{observer?.disconnect();document.removeEventListener("visibilitychange",paint)};
  function paint(){
    if(!node.isConnected||!active()||!storageCurrent()){stop();return}
    if(document.hidden)return;
    const r=node.getBoundingClientRect();
    if(r.width&&r.height&&r.bottom>0&&r.top<innerHeight&&r.right>0&&r.left<innerWidth&&
       getComputedStyle(node).visibility!=="hidden"){
      stop();after();
    }
  }
  if(typeof IntersectionObserver==="function"){observer=new IntersectionObserver(entries=>{
    if(entries.some(entry=>entry.isIntersecting)||!active()||!node.isConnected)requestAnimationFrame(paint);
  });observer.observe(node)}
  document.addEventListener("visibilitychange",paint);
  requestAnimationFrame(()=>requestAnimationFrame(paint));
  // Discard detached attempts even in browsers that do not report the final intersection.
  setTimeout(stop,60000);
}
function revealOpen(id,button,automatic=false,event){
  const entry=COL.pendingReveals?.[id],source=S.view;
  if(!storageCurrent()||!revealPredicate(id,entry)||entry.seen||revealSeenInPage.has(id)||!COL.types[entry.type]?.n||
     !["now","col"].includes(source)||document.hidden||activeOverlay()||document.querySelector("dialog[open]")||
     (automatic&&(entry.kind!=="first"||source!=="now")))return false;
  const measured=source==="now"&&entry.kind!=="first"&&button&&typeof hangarUseClicked==="function"&&hangarUseClicked(button,"premiumReveal",event);
  const mounted=()=>revealMounted(id,entry,source);
  if(entry.kind==="edition"){openEdition(entry.detail,!!measured,mounted);return true}
  const title=entry.kind==="first"?"Nová kartička":entry.kind==="shiny"?"Lesklá kartička":"Nová forma";
  openCard(entry.type,title,entry.kind==="form"?entry.detail:entry.form,()=>{
    if(S.view!==source)return;
    const fallback=source==="col"?($("hangarSpotlight")?.querySelector("button")||$("hangarMe")):automatic?$("cardM").returnFocus:$("waveFeedbackToggle");
    if(button?.isConnected&&!button.hidden)button.focus({preventScroll:true});
    else if(fallback?.getClientRects().length)fallback.focus({preventScroll:true});
    else if(source==="now")$("radarListBtn")?.focus({preventScroll:true});
  },measured?"premiumReveal":"",entry.kind,mounted);
  if(automatic)$("cardM").returnFocus=$("b-wave").hidden?$("radarListBtn"):$("b-wave");
  return true;
}
function renderPendingReveals(){
  const entries=revealPending();
  for(const [id,limit] of [["waveReveals",2],["hangarReveals",3]]){
    const root=$(id);
    if(!root)continue;
    const signature=JSON.stringify(entries.map(([key,r])=>[key,r.at]));
    if(root.revealSignature===signature)continue;
    root.revealSignature=signature;
    root.replaceChildren();
    root.hidden=!entries.length;
    if(!entries.length)continue;
    const heading=document.createElement("h2");heading.textContent="Čaká na odhalenie";root.append(heading);
    const add=([key,r],i)=>{const b=document.createElement("button");b.type="button";b.className="btn sec collectorRevealAction";
      if(i===0&&id==="waveReveals")b.id="waveJewel";
      b.dataset.kind=r.kind;
      if(r.kind!=="first")b.dataset.hangarUse="hangar_reveal_offer";
      const title=r.kind==="shiny"?"lesklú kartičku":r.kind==="edition"?"novú edíciu":r.kind==="form"?"novú formu":"novú kartičku";
      const label=r.kind==="edition"?COL.ed?.[r.detail]?.n:catGuess(r.type).name;
      b.textContent=["Odhaliť "+title,label].filter(Boolean).join(" · ")+" ›";
      b.addEventListener("click",event=>revealOpen(key,b,false,event));return b};
    for(const [i,row] of entries.slice(0,limit).entries())root.append(add(row,i));
    if(entries.length>limit){const more=document.createElement("details"), summary=document.createElement("summary");
      summary.textContent="Ďalšie kartičky ("+(entries.length-limit)+")";more.append(summary);
      for(const row of entries.slice(limit))more.append(add(row,-1));root.append(more);}
    if(typeof hangarUseObserve==="function")hangarUseObserve(root);
  }
  if(renderPendingReveals.had&&!entries.length&&typeof tomorrowShow==="function")setTimeout(tomorrowShow,800);
  renderPendingReveals.had=entries.length>0;
}
function offerWaveJewel(batch,type){
  const pendingKind=batch.jewel;
  if(pendingKind==="shiny"){
    const id=revealRegister("shiny",type,"",Number(COL.types[type]?.shiny)||Date.now(),batch.form);
    if(id)revealObtainedInPage.add(id);
  }
  if(batch.editionId){
    const id=revealRegister("edition",type,batch.editionId,Number(COL.ed?.[batch.editionId]?.t)||Date.now());
    if(id)revealObtainedInPage.add(id);
  }
}
HOOKS.view.push(renderPendingReveals);
document.addEventListener("DOMContentLoaded",renderPendingReveals,{once:true});
document.addEventListener("visibilitychange",()=>{if(!document.hidden){renderPendingReveals();revealRetryWrite()}});
addEventListener("storage",e=>{if(e.key==="ctl_col")queueMicrotask(renderPendingReveals)});
function waveBatchStart(hex){WB={hex,items:[],caught:null,low:null};clearWaveRewards()}
function waveBatchEnd(){
  const batch=WB;WB=null;
  if(!batch)return;
  if(typeof lvlWatch==="function")lvlWatch(batch);
  renderWaveRewards(batch.items);
  if(typeof goalGain==="function")queueMicrotask(()=>goalGain(batch));
  journalWaveReward(batch.albums);
  journalWaveLink(batch.logKey);
  const caught=batch.caught;
  const special=batch.special;
  const type=caught?.type||batch.type;
  let first="";
  if(caught?.newType&&type!=="?"){
    const shiny=batch.jewel==="shiny";
    first=revealRegister("first",type,"",shiny?Number(COL.types[type]?.shiny)||Date.now():Date.now(),batch.form,shiny);
    if(first&&shiny)revealObtainedInPage.add(first);
  }
  if(type){
    // Pri novom lesklom type je lesk už na prednej strane tej istej karty.
    offerWaveJewel({...batch,jewel:first&&batch.jewel==="shiny"?"":batch.jewel},type);
    if(!first&&!batch.jewel&&batch.form&&batch.formHunt){
      const id=revealRegister("form",type,batch.form,Date.now());
      if(id)revealObtainedInPage.add(id);
    }
  }
  renderPendingReveals();
  if(caught&&caught.type!=="?"){
    const title=caught.newType?"Nová kartička: "+caught.name:special||cardCatchProgress(caught.type,COL.types[caught.type]);
    const set=caught.newType?cardSetResult(caught.type):"";
    const status=[caught.newType?special:"",batch.result,set].filter(Boolean).join(" · ");
    showWaveCard(caught.type,title,false,status,batch.form,batch.notice,first);
  }else if(special&&batch.type){
    showWaveCard(batch.type,special,false,batch.result,batch.form,batch.notice);
  }else{
    showFirstWaveResult(batch.result==="Čaká na overenie"?batch.result:(caught?.type==="?"||missingTypeCatch(batch.hex))?UNKNOWN_TYPE_WAVE:batch.result||(batch.low!=null?"Dnes zamávané. Do zbierky až po stretnutí vyššie nad obzorom.":"Dnes zamávané."),batch.notice||batch.low!=null?"notice":"done");
  }
}
function showWaveCard(type,title,reveal,status="",form,notice=false,pendingId=""){
  const button=$("waveResultCard");
  showFirstWaveResult([title,status].filter(Boolean).join(" · "),notice?"notice":"done");
  button.hidden=false;
  button.textContent=reveal?"Odhaliť kartičku":"Pozrieť kartičku";
  const open=(automatic=false)=>{
    if(activeOverlay()||document.querySelector("dialog[open]"))return;
    if(automatic&&(S.view!=="now"||document.hidden||!reveal))return;
    openCard(type,reveal?title:undefined,form,()=>{
      reveal=false;button.textContent="Pozrieť kartičku";
      if(S.view!=="now")return;
      const wave=$("b-wave"),toggle=$("waveFeedbackToggle");
      const target=automatic?(!wave.hidden&&!wave.disabled?wave:$("radarListBtn")):button;
      const focus=target&&!target.hidden&&target.getClientRects().length?target:toggle;
      focus.focus({preventScroll:true});
    });
    if(automatic){const wave=$("b-wave");$("cardM").returnFocus=wave.hidden?$("radarListBtn"):wave}
  };
  button.onclick=()=>{if(!pendingId||!revealOpen(pendingId,button))open()};
  // Neskoré odmeny sa nikdy nepokúsia o automatické okno.
  if(pendingId)revealOpen(pendingId,button,true);
}
function toast(a,b,col){
  if(WB){WB.items.push([a,b,col]);return}
  if(TQ.some(q=>q[0]===a)||(tBusy&&$("toastT").textContent===a))return; // bez duplicít
  // viac odznakov naraz = jedno oznámenie
  if(/^🏅/.test(a)){const q=TQ.find(x=>/^🏅/.test(x[0]));if(q){const n=(q.n||1)+1;q.n=n;q[0]=`🏅 ${n} ${n<5?"nové odznaky":"nových odznakov"}`;q[1]="Pozri si ich v Hangári";return}}
  TQ.push([a,b,col]);if(TQ.length>4)TQ.splice(1,TQ.length-4);if(!tBusy)toastNext();
}
// ťuk na oznámenie ho hneď zavrie, aby neprekrývalo obsah
$("toast").addEventListener("click",()=>{if(!$("toast").classList.contains("on"))return;clearTimeout(toastT);$("toast").classList.remove("on");setTimeout(toastNext,300)});
function toastNext(){
  if((activeOverlay()||document.querySelector("dialog[open]"))&&TQ.length&&!/^(📬|🔁|Kód|Bez)/.test(TQ[0][0])){tBusy=true;setTimeout(toastNext,900);return}
  let q=TQ.shift();if(!q){tBusy=false;return}tBusy=true;
  // DEV-02: keď sa nahromadia 3+ oznámenia, zlúčia sa do jedného (nič sa nestratí v rade)
  if(TQ.length>=2){const rest=TQ.splice(0,TQ.length).map(x=>x[0]);q=[q[0],[q[1],...rest].filter(Boolean).join(" · "),q[2]];q.long=1}
  $("toastT").textContent=q[0];$("toastS").textContent=q[1]||"";$("toast").style.borderColor=q[2]||"";$("toast").classList.add("on");
  clearTimeout(toastT);toastT=setTimeout(()=>{$("toast").classList.remove("on");setTimeout(toastNext,450)},q.long?5200:TQ.length?2400:3200);
}
const RM=()=>matchMedia("(prefers-reduced-motion: reduce)").matches;
function confetti(n){if(document.hidden||RM()||(S.view!=="now"&&!$("cardM")?.classList.contains("on")))return;// Overhaul 2027: konfety len tam, kde radosť vznikla
if(WB){if(WB.confetti)return;WB.confetti=true}n=Math.min(n,70);const cols=["#6dffc7","#4fc3ff","#ff4fd8","#ffcf4f","#fff"];for(let i=0;i<n;i++){const e=document.createElement("i");e.className="cf";e.style.left=Math.random()*96+"%";e.style.background=cols[i%cols.length];e.style.setProperty("--dx",(Math.random()*160-80)+"px");e.style.animationDelay=Math.random()*.4+"s";e.style.borderRadius=Math.random()<.5?"50%":"2px";$("fx").appendChild(e);setTimeout(()=>e.remove(),2200)}}
let actx;
function ping(r){if(document.hidden||!LS.get("ctl_sfx",true))return;if(WB){if(WB.ping)return;WB.ping=true}try{actx=actx||new (window.AudioContext||window.webkitAudioContext)();const notes=r==="l"?[523,659,784,1047]:r==="r"?[523,784,1047]:[784,1047];notes.forEach((f,i)=>{const o=actx.createOscillator(),g=actx.createGain();o.type="triangle";o.frequency.value=f;g.gain.setValueAtTime(.0001,actx.currentTime+i*.09);g.gain.exponentialRampToValueAtTime(.15,actx.currentTime+i*.09+.02);g.gain.exponentialRampToValueAtTime(.0001,actx.currentTime+i*.09+.25);o.connect(g).connect(actx.destination);o.start(actx.currentTime+i*.09);o.stop(actx.currentTime+i*.09+.3)})}catch(e){}}
/* zvuk na iPhone: hrať ako médium (aj pri tichom režime) a odomknúť v rámci ťuknutia */
let SILENT=null;
function silentWav(){const sr=8000,n=sr/2,b=new ArrayBuffer(44+n),v=new DataView(b),w=(o,t)=>{for(let i=0;i<t.length;i++)v.setUint8(o+i,t.charCodeAt(i))};
  w(0,"RIFF");v.setUint32(4,36+n,true);w(8,"WAVE");w(12,"fmt ");v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,sr,true);v.setUint32(28,sr,true);v.setUint16(32,1,true);v.setUint16(34,8,true);w(36,"data");v.setUint32(40,n,true);for(let i=0;i<n;i++)v.setUint8(44+i,128);
  return URL.createObjectURL(new Blob([b],{type:"audio/wav"}))}
function unlockAudio(ctx){
  try{if(navigator.audioSession)navigator.audioSession.type="playback"}catch(e){}
  try{if(!SILENT){SILENT=new Audio(silentWav());SILENT.loop=true;SILENT.setAttribute("playsinline","")}SILENT.play().catch(()=>{})}catch(e){}
  try{if(ctx&&ctx.state!=="running")ctx.resume()}catch(e){}
}
function releaseAudio(){try{SILENT&&SILENT.pause()}catch(e){}}
const haptic=p=>{try{if(S.vib===false)return;if(navigator.userActivation&&!navigator.userActivation.hasBeenActive)return;if(navigator.vibrate)navigator.vibrate(p)}catch(e){}};
function applyTexts(){$("logo").textContent=t("title");$("lookupBadge").textContent=t("look");document.title=t("title")+" ✈️"}

/* ============ koľko ľudí sedí v lietadle ============ */
const SEATS={A318:110,A319:144,A320:180,A20N:186,A321:220,A21N:230,BCS1:115,BCS3:145,B733:140,B734:160,B737:149,B738:189,B739:200,B37M:172,B38M:189,B39M:200,B3XM:220,
  A306:260,A310:220,A332:270,A333:300,A338:250,A339:290,A343:280,A346:320,A359:320,A35K:360,A388:510,B742:400,B744:410,B748:400,B752:200,B753:240,B762:220,B763:260,B764:290,
  B772:320,B77W:380,B77L:300,B778:380,B779:420,B788:250,B789:290,B78X:330,E170:76,E75L:80,E190:100,E195:120,E290:104,E295:132,AT72:70,AT75:70,AT76:72,AT43:48,DH8D:78,
  CRJ2:50,CRJ7:70,CRJ9:90,CRJX:100,SU95:98,MD11:290};
function pax(a){
  if(a.ground)return 0;
  if(/DHL|UPS|FedEx|Cargo|Kalitta|Atlas|ASL|Cargolux/.test(airlineOf(a)))return 2;
  if(/^(CLX|GEC|BOX|ABW|ICV|CKS|FDX|UPS|DHK|BCS|GTI|SQC|CAO|CKK|MPH|TAY|SWN|NPT|QAC|AZG|CMB|RCH|EXS|LGL|AHK|DHX|BDA|SRR|TPA)/.test((a.call||"").toUpperCase())||/F$/.test(a.type||""))return 2;
  if(a.mil)return 6;
  if(isHeli(a))return 3;
  if(a.cat==="A1")return 2;if(a.cat==="A2")return 5;
  if(/^(GLF|GA[5-8]C|GL|CL|FA|F9|C25|C56|C68|C700|PC12|PC24|LJ|E55|H25)/.test(a.type||""))return 6;
  const s=SEATS[a.type];if(s)return Math.round(s*.85);
  if(a.cat==="A3"||a.cat==="A4"||a.cat==="A5"||airlineOf(a))return 150;
  return 4;
}
const CITY_SK={"London":"Londýn","Vienna":"Viedeň","Wien":"Viedeň","Paris":"Paríž","Rome":"Rím","Roma":"Rím","Prague":"Praha","Praha":"Praha","Munich":"Mníchov","München":"Mníchov","Frankfurt am Main":"Frankfurt","Frankfurt":"Frankfurt","Warsaw":"Varšava","Budapest":"Budapešť","Athens":"Atény","Milan":"Miláno","Venice":"Benátky","Brussels":"Brusel","Copenhagen":"Kodaň","Kyiv":"Kyjev","Bucharest":"Bukurešť","Belgrade":"Belehrad","Zurich":"Zürich","Zürich":"Zürich","Geneva":"Ženeva","Lisbon":"Lisabon","Naples":"Neapol","Cologne":"Kolín","Nuremberg":"Norimberg","Dubai":"Dubaj","Cairo":"Káhira","Thessaloniki":"Solún","Krakow":"Krakov","Kraków":"Krakov","Kosice":"Košice","Košice":"Košice","Zilina":"Žilina","Stockholm":"Štokholm","Beijing":"Peking","Tokyo":"Tokio","Seoul":"Soul","Singapore":"Singapur","Moscow":"Moskva","Tel Aviv-Yafo":"Tel Aviv","Tel Aviv":"Tel Aviv","Hamburg":"Hamburg","Berlin":"Berlín","Amsterdam":"Amsterdam","Madrid":"Madrid","Barcelona":"Barcelona","Istanbul":"Istanbul","Antalya":"Antalya","Hurghada":"Hurghada","Larnaca":"Larnaka","Heraklion":"Heraklion","Split":"Split","Dubrovnik":"Dubrovník","Zagreb":"Záhreb","Ljubljana":"Ľubľana","Sofia":"Sofia","Dublin":"Dublin","Oslo":"Oslo","Helsinki":"Helsinki","Riga":"Riga","Vilnius":"Vilnius","Tallinn":"Tallinn","Doha":"Dauha","Abu Dhabi":"Abú Zabí","New York":"New York","Bangkok":"Bangkok","Malaga":"Málaga","Palma":"Mallorca","Palma De Mallorca":"Mallorca","Tenerife":"Tenerife","Bratislava":"Bratislava","Poprad":"Poprad","Lyon":"Lyon","Nice":"Nice","Marseille":"Marseille","Manchester":"Manchester","Edinburgh":"Edinburgh","Bologna":"Bologna","Catania":"Catania","Bari":"Bari","Porto":"Porto","Gdansk":"Gdansk","Katowice":"Katovice","Wroclaw":"Vroclav","Eindhoven":"Eindhoven","Charleroi":"Charleroi","Dusseldorf":"Düsseldorf","Düsseldorf":"Düsseldorf","Stuttgart":"Stuttgart","Salzburg":"Salzburg","Innsbruck":"Innsbruck","Graz":"Graz","Linz":"Linz"};
const citySk=n=>n?(CITY_SK[n]||n):"";
// trasa z adsbdb podľa volacieho znaku býva zastaraná – ak lietadlo ďaleko od cieľa letí opačným smerom, radšej ju neukáž
const routeOf=a=>{if(a.priv)return null;const m=S.meta.get(a.hex),r=m&&m.route;if(!(r&&r.origin&&r.destination))return null;const d=r.destination;
  if(a.trk!=null&&a.lat!=null&&d.latitude!=null&&d.longitude!=null){const x=distBear(a.lat,a.lon,+d.latitude,+d.longitude);if(x.d>150e3&&Math.abs(((a.trk-x.b)%360+540)%360-180)>100)return null}
  // v170: let s medzipristátím (SIA26 Singapur → Frankfurt → New York): databáza pozná len ďalší úsek.
  // Ak lietadlo ďaleko od „odletu“ letí práve k nemu, je to jeho cieľ a pôvod nepoznáme.
  const o=r.origin;
  if(a.trk!=null&&a.lat!=null&&o.latitude!=null&&o.longitude!=null){const y=distBear(a.lat,a.lon,+o.latitude,+o.longitude);
    if(y.d>150e3&&Math.abs(((a.trk-y.b)%360+540)%360-180)<60)return {...r,destination:o,origin:{iata_code:"?",icao_code:"",name:"predošlé letisko",municipality:"",country_iso_name:""},leg:1}}
  if(!routeFit(a.lat,a.lon,o,d))return null;
  return r};

/* ============ farba oblohy podľa slnka ============ */
function skyGrad(sa){
  const st=sa>10?["#2c7be5","#79bdfc"]:sa>0?["#3767c9","#f0a46c"]:sa>-6?["#1b2b72","#f2786a"]:sa>-12?["#0c1640","#47306e"]:["#05070f","#0f1838"];
  return `linear-gradient(180deg,${st[0]} 0%,${st[1]} 42%,#05070f 78%)`;
}
let lastSkyKey="";
function paintSky(){
  const sa=typeof SPACE!=="undefined"&&S.pos?SPACE.sunAlt():-20;
  const key=sa>10?"d":sa>0?"g":sa>-6?"s":sa>-12?"t":"n";
  if(key!==lastSkyKey){lastSkyKey=key;document.body.dataset.sky=key;$("bg").style.setProperty("--skyGrad",skyGrad(sa));document.querySelector('meta[name=theme-color]').content=key==="d"?"#2c7be5":key==="g"?"#3767c9":key==="s"?"#1b2b72":"#05070f"}
  return sa;
}

/* ============ živý radar oblohy (canvas) ============
   Stred = ty, okraj = obzor. Vzdialenosť od stredu = výška nad obzorom (kruhy 60°/30°/10°).
   Kruh = orientačných 10°. + = dá sa zamávať, ✓ = dnes zamávané. Farba = vzácnosť, ✦ = nový typ.
   Statická vrstva (kotúč, kruhy, svetové strany) sa kreslí len pri zmene veľkosti / dňa-noci / kompasu. */
const SKY={cv:null,c:null,d:1,W:0,H:0,cx:0,cy:0,R:0,pts:[],raf:0,
  bg:null,bgKey:"",sw:null,sm:new Map(),vis:true,last:0,saT:0,fx:null,cost:4,mq:null,tapped:!!LS.get("ctl_radarTap",0)};
const SKY_PLANE=typeof Path2D==="function"?new Path2D("M0-1C.09-1 .11-.86 .11-.7V-.26L.96 .2V.36L.11 .13 .08 .6 .36 .8V.93L0 .84-.36 .93V.8L-.08 .6-.11 .13-.96 .36V.2L-.11-.26V-.7C-.11-.86-.09-1 0-1Z"):null;
// v198: tvar ikonky podľa druhu lietadla (úzkotrupé, širokotrupé, štvormotorové, motory vzadu, vrtuľové, malé, stíhačka, vrtuľník)
const SKY_SHAPES=typeof Path2D==="function"?{
  wide:new Path2D("M0-1C.1-1 .13-.9 .13-.75V-.2L1 .3V.42L.13 .2V.62L.42 .82V.93L0 .86-.42 .93V.82L-.13 .62V.2L-1 .42V.3L-.13-.2V-.75C-.13-.9-.1-1 0-1ZM.38-.12H.51V.14H.38ZM-.51-.12H-.38V.14H-.51Z"),
  quad:new Path2D("M0-1C.1-1 .13-.9 .13-.75V-.2L1 .3V.42L.13 .2V.62L.42 .82V.93L0 .86-.42 .93V.82L-.13 .62V.2L-1 .42V.3L-.13-.2V-.75C-.13-.9-.1-1 0-1ZM.28-.18H.39V.06H.28ZM-.39-.18H-.28V.06H-.39ZM.58-.02H.69V.22H.58ZM-.69-.02H-.58V.22H-.69Z"),
  rear:new Path2D("M0-1C.09-1 .1-.88 .1-.72V-.1L.85 .3V.4L.1 .22V.75L.38 .9V.98L0 .92-.38 .98V.9L-.1 .75V.22L-.85 .4V.3L-.1-.1V-.72C-.1-.88-.09-1 0-1ZM.1 .4H.24V.68H.1ZM-.24 .4H-.1V.68H-.24Z"),
  prop:new Path2D("M0-.95C.08-.95 .1-.85 .1-.7V-.2H1V.02H.1V.72L.38 .8V.92H-.38V.8L-.1 .72V.02H-1V-.2H-.1V-.7C-.1-.85-.08-.95 0-.95ZM.32-.42H.45V-.12H.32ZM-.45-.42H-.32V-.12H-.45Z"),
  small:new Path2D("M0-.85C.07-.85 .09-.75 .09-.6V-.3H.95V-.1H.09V.7L.35 .78V.9H-.35V.78L-.09 .7V-.1H-.95V-.3H-.09V-.6C-.09-.75-.07-.85 0-.85Z"),
  delta:new Path2D("M0-1L.12-.55 .8 .7V.85L.12 .7 0 .95-.12 .7-.8 .85V.7L-.12-.55Z"),
  heli:new Path2D("M0-.65C.22-.65 .28-.45 .28-.2S.2 .25 0 .25-.28 .05-.28-.2-.22-.65 0-.65ZM-.04 .2H.04V.95H-.04ZM-.2 .88H.2V.96H-.2Z")
}:{};
const SHAPE_OF={twinW:"wide",tri:"wide",quad:"quad",beluga:"quad",rj:"rear",prop:"prop",prop4:"prop",mil:"quad",ga1:"prop",ga:"small",jetT:"small",fighter:"delta",delta:"delta",heli:"heli"};
function skyShapeKey(a){if(!a||a.santa)return "";if(a.cat==="A7")return "heli";const f=a.type&&typeof catGuess==="function"?catGuess(a.type,a).fam:"";return SHAPE_OF[f]||""}
function skySize(){const cv=$("sky");if(!cv)return;const d=Math.min(2,devicePixelRatio||1),r=cv.getBoundingClientRect();if(!r.width||!r.height)return;
  SKY.d=d;SKY.W=r.width;SKY.H=r.height;cv.width=Math.round(r.width*d);cv.height=Math.round(r.height*d);
  const header=document.querySelector(".stageTxt").getBoundingClientRect(),bottom=document.querySelector(".radarCaption").getBoundingClientRect();
  // kruh smie siahať až k riadku s nadpisom (ten je v rohoch) – radar je čo najväčší, aby sa dalo trafiť prstom
  const top=Math.min(header.top-r.top,header.bottom-r.top)+4,end=bottom.top-r.top-4;
  SKY.R=Math.max(32,Math.min((end-top)/2-14,SKY.W/2-24,230));
  SKY.cx=SKY.W/2;SKY.cy=(top+end)/2;
  // priestor pre lietadlá za obzorom: pod riadkom so štítkami a nad tlačidlami (nie cez hlavičku stránky)
  SKY.fy0=Math.max(0,header.bottom-r.top+4);SKY.fy1=Math.min(SKY.H,bottom.top-r.top-4);
  SKY.bgKey="";SKY.sw=null;SKY.paintedT=0;
  if(!SKY.mq&&window.matchMedia)SKY.mq=matchMedia("(prefers-reduced-motion: reduce)");
  if(!SKY.io&&"IntersectionObserver" in window){SKY.io=new IntersectionObserver(e=>{SKY.vis=e[e.length-1].isIntersecting});SKY.io.observe(cv)}}
// Pri prvom spustení z plochy iOS dopočíta výšku obrazovky, bezpečné okraje a písma až po štarte – bez udalosti „resize“.
// Preto radar sleduje svoje rozmery sám, inak ostane prázdny alebo roztiahnutý a popisy mimo.
function skyLayoutKey(){const cv=$("sky");if(!cv)return "";const r=cv.getBoundingClientRect(),h=document.querySelector(".stageTxt")?.getBoundingClientRect(),b=document.querySelector(".radarCaption")?.getBoundingClientRect();
  return [r.width,r.height,h?h.bottom-r.top:0,b?b.top-r.top:0,devicePixelRatio||1].map(n=>Math.round(n)).join(":")}
function skyRefit(){const key=skyLayoutKey();if(key&&key!==SKY.key){SKY.key=key;skySize()}}
function skyWatchLayout(){
  SKY.key=skyLayoutKey();
  if("ResizeObserver" in window){const ro=new ResizeObserver(()=>skyRefit());for(const el of [$("stage"),document.querySelector(".stageTxt"),document.querySelector(".radarCaption")])if(el)ro.observe(el)}
  window.visualViewport?.addEventListener("resize",skyRefit);
  addEventListener("orientationchange",()=>setTimeout(skyRefit,250));
  addEventListener("pageshow",skyRefit);
  document.addEventListener("visibilitychange",()=>{if(!document.hidden)setTimeout(skyRefit,60)});
  document.fonts?.ready?.then(skyRefit).catch(()=>{});
  for(const ms of [120,500,1200,2500])setTimeout(skyRefit,ms);
}
// radar má sever vždy hore; smer pohľadu ukazuje kužeľ (Overhaul 2027)
const skyRot=()=>0;
function skyProj(az,el){const r=(90-Math.max(-2,el))/90*SKY.R,an=rad(az+skyRot());return {x:SKY.cx+r*Math.sin(an),y:SKY.cy-r*Math.cos(an)}}
// bod v jednotkovom kotúči (bez otočenia) → obrazovka
function skyUV(u,v){const an=rad(skyRot()),s=Math.sin(an),c=Math.cos(an);return {x:SKY.cx+(u*c+v*s)*SKY.R,y:SKY.cy-(v*c-u*s)*SKY.R}}
function skyUnit(az,el){const r=(90-Math.max(-2,el))/90;return [r*Math.sin(rad(az)),r*Math.cos(rad(az))]}
// kde bude (sec>0) alebo bolo (sec<0) lietadlo – ten istý výpočet ako enrich()
function skyAt(a,sec){
  if(a.spd==null||a.trk==null||!S.pos)return null;
  const m=a.spd/3.6*sec,lat=a.lat+m*Math.cos(rad(a.trk))/111320,lon=a.lon+m*Math.sin(rad(a.trk))/(111320*Math.cos(rad(a.lat)));
  const alt=a.alt!=null?Math.max(0,a.alt+(a.vr||0)*FT/60*sec):null,{d,b}=distBear(S.pos.lat,S.pos.lon,lat,lon);
  return alt==null?null:{az:b,el:elev(d,alt,S.pos.alt)};
}
const skyDay=()=>{const k=document.body.dataset.sky;return k==="d"||k==="g"};
const skyRM=()=>!!(SKY.mq&&SKY.mq.matches)||(typeof RM==="function"&&RM());
// statická vrstva: kotúč, zóna mávania, kruhy, ryska, svetové strany (otáča sa s kompasom)
function skyBg(){
  const {W,H,d,cx,cy,R}=SKY,day=document.body.dataset.light==="day",key=[W,H,d,day].join("|");
  if(key===SKY.bgKey&&SKY.bg)return SKY.bg;SKY.bgKey=key;
  const cv=SKY.bg||document.createElement("canvas");cv.width=Math.round(W*d);cv.height=Math.round(H*d);
  const c=cv.getContext("2d");c.setTransform(d,0,0,d,0,0);c.clearRect(0,0,W,H);
  const r10=80/90*R,r45=45/90*R,lw=day?2:1.3;
  // vonkajšia žiara obzoru
  const halo=c.createRadialGradient(cx,cy,R*.9,cx,cy,R+22);halo.addColorStop(0,"rgba(109,255,199,0)");halo.addColorStop(.55,"rgba(109,255,199,.10)");halo.addColorStop(1,"rgba(109,255,199,0)");
  c.fillStyle=halo;c.beginPath();c.arc(cx,cy,R+22,0,7);c.fill();
  // kotúč: hĺbka oblohy (zenit svetlejší, obzor tmavší)
  c.save();c.shadowColor="rgba(0,0,0,.45)";c.shadowBlur=28;c.shadowOffsetY=10;
  const disk=c.createRadialGradient(cx,cy-R*.15,R*.05,cx,cy,R);
  if(day){disk.addColorStop(0,"#1d5a78");disk.addColorStop(.7,"#123f58");disk.addColorStop(1,"#0b2a3d")}
  else{disk.addColorStop(0,"#123b4a");disk.addColorStop(.65,"#0b2532");disk.addColorStop(1,"#06151f")}
  c.fillStyle=disk;c.beginPath();c.arc(cx,cy,R,0,7);c.fill();c.restore();
  // hviezdy (v noci) – vždy rovnaké, aby neblikali pri prekreslení
  if(!day){c.save();c.beginPath();c.arc(cx,cy,R,0,7);c.clip();let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
    for(let i=0;i<Math.round(R*.9);i++){const an=rnd()*7,rr=Math.sqrt(rnd())*R,x=cx+rr*Math.cos(an),y=cy+rr*Math.sin(an),br=rnd();
      c.fillStyle=`rgba(255,255,255,${(.12+.45*br*br).toFixed(2)})`;c.beginPath();c.arc(x,y,br>.93?1.3:.6,0,7);c.fill()}c.restore()}
  // mriežka smerov každých 30°
  c.save();c.strokeStyle="rgba(255,255,255,.06)";c.lineWidth=1;for(let az=0;az<360;az+=30){const an=rad(az);c.beginPath();c.moveTo(cx+r45*.15*Math.sin(an),cy-r45*.15*Math.cos(an));c.lineTo(cx+R*Math.sin(an),cy-R*Math.cos(an));c.stroke()}c.restore();
  // pásmo pod 10° (príliš nízko na mávanie) – tmavší prstenec
  c.save();c.beginPath();c.arc(cx,cy,R,0,7);c.arc(cx,cy,r10,0,7,true);c.fillStyle="rgba(0,0,0,.32)";c.fill();c.restore();
  // zóna mávania: jemne svietiaci zelený okraj
  const zone=c.createRadialGradient(cx,cy,r10*.75,cx,cy,r10);zone.addColorStop(0,"rgba(109,255,199,0)");zone.addColorStop(1,"rgba(109,255,199,.13)");
  c.fillStyle=zone;c.beginPath();c.arc(cx,cy,r10,0,7);c.fill();
  c.save();c.shadowColor="rgba(109,255,199,.8)";c.shadowBlur=8;c.strokeStyle="rgba(109,255,199,.9)";c.lineWidth=lw+.4;c.beginPath();c.arc(cx,cy,r10,0,7);c.stroke();c.restore();
  // 45° a 70°
  c.setLineDash([3,5]);c.strokeStyle="rgba(255,255,255,.26)";c.lineWidth=lw*.8;c.beginPath();c.arc(cx,cy,r45,0,7);c.stroke();
  c.strokeStyle="rgba(255,255,255,.14)";c.beginPath();c.arc(cx,cy,20/90*R,0,7);c.stroke();c.setLineDash([]);
  c.font="700 9px Inter, sans-serif";c.textAlign="left";c.textBaseline="middle";c.fillStyle="rgba(255,255,255,.38)";
  c.fillText("45°",cx+3,cy-r45-6);c.fillText("70°",cx+3,cy-20/90*R-6);c.fillStyle="rgba(109,255,199,.75)";c.fillText("10°",cx+4,cy-r10+8);
  // obzor
  c.strokeStyle=day?"rgba(255,255,255,.8)":"rgba(255,255,255,.45)";c.lineWidth=lw;c.beginPath();c.arc(cx,cy,R,0,7);c.stroke();
  // svetové strany mimo kruhu, vždy na rovnakom mieste
  c.textAlign="center";c.textBaseline="middle";c.font="800 11px Inter, sans-serif";
  [["S",0],["V",90],["J",180],["Z",270]].forEach(([n,az])=>{const an=rad(az),rr=R+9;c.fillStyle=n==="S"?"#ff8a9c":"rgba(255,255,255,.8)";c.fillText(n,cx+rr*Math.sin(an),cy-rr*Math.cos(an)+.5)});
  SKY.bg=cv;return cv;
}
// predkreslený lúč „sweepu“ (otáča sa len drawImage)
function skySweep(){
  if(SKY.sw)return SKY.sw;const {R,d}=SKY,cv=document.createElement("canvas"),n=Math.ceil(2*R*d)+2;cv.width=cv.height=n;
  const c=cv.getContext("2d");c.setTransform(d,0,0,d,0,0);const o=R+1/d;
  for(let i=0;i<24;i++){const a0=rad(-48+i*2)-Math.PI/2,a1=a0+rad(2.2);c.fillStyle=`rgba(109,255,199,${(.0035*i*i/24*1.6).toFixed(4)})`;
    c.beginPath();c.moveTo(o,o);c.arc(o,o,R,a0,a1);c.closePath();c.fill()}
  const lg=c.createLinearGradient(o,o,o,o-R);lg.addColorStop(0,"rgba(109,255,199,0)");lg.addColorStop(1,"rgba(109,255,199,.55)");
  c.strokeStyle=lg;c.lineWidth=1.2;c.beginPath();c.moveTo(o,o);c.lineTo(o,o-R);c.stroke();
  SKY.sw=cv;return cv;
}
// Keep labels inside the usable canvas, trying the opposite side and a free vertical slot.
function skyLabelPoint(x,y,w,h,used=[]){
  const clamp=(v,lo,hi)=>Math.max(lo,Math.min(v,Math.max(lo,hi)));
  const cap=SKY.fy1||SKY.H-18, top=SKY.fy0||14,right=x+6,left=x-w-6;
  const candidates=[right,left].map(v=>clamp(v,7,SKY.W-w-7));
  const ys=[y-7,y+9,y-22,y+24].map(v=>clamp(v,top+h/2,cap-h/2));
  for(const yy of ys)for(const xx of candidates){
    if(used.some(q=>xx<q.x+q.w+4&&xx+w+4>q.x&&Math.abs(q.y-yy)<(q.h+h)/2+4))continue;
    return {x:xx,y:yy,w,h};
  }
  return {x:candidates[0],y:ys[0],w,h};
}
function skyFrame(){
  SKY.raf=requestAnimationFrame(skyFrame);
  // Okno do neba prekrýva celú obrazovku: radar pod ním nekreslíme (plynulejšie okno, menej batérie)
  if(S.view!=="now"||document.hidden||!SKY.c||document.body.classList.contains("swOpen"))return;
  const tNow=performance.now();
  // poistka: raz za sekundu over rozmery (lacné), prázdny radar skúšaj častejšie
  if(tNow-(SKY.fitT||0)>(SKY.R?1000:250)){SKY.fitT=tNow;if(SKY.R)skyRefit();else skySize()}
  if(!SKY.vis||!SKY.R)return;
  const rm=skyRM();
  const stale=skyStale()||!navigator.onLine,live=!stale&&S.loaded&&!S.failN&&S.raw.length>0;
  const iv=rm||!live?250:SKY.cost>7?66:33;
  if(tNow-SKY.last<iv)return;
  const dt=Math.min(200,tNow-(SKY.last||tNow));SKY.last=tNow;
  const c=SKY.c,d=SKY.d,W=SKY.W,H=SKY.H,now=Date.now();
  if(tNow-SKY.saT>2000){SKY.saT=tNow;paintSky()}
  c.setTransform(d,0,0,d,0,0);c.clearRect(0,0,W,H);
  const {cx,cy,R}=SKY,r10=80/90*R;
  c.drawImage(skyBg(),0,0,W,H);
  if(live&&Math.abs(S.rawT-(SKY.rawT||0))>1000){SKY.rawT=S.rawT;SKY.sweepAt=tNow}
  const sweep=(tNow-(SKY.sweepAt??-10000))/1000;
  // lúč radaru: stále sa pomaly otáča (raz za 6 s), pri novej snímke zažiari
  const swA=rm?null:(tNow/6000%1)*2*Math.PI;SKY.swA=swA;
  if(swA!=null&&live){
    c.save();c.globalAlpha=sweep<1?.55+.4*(1-sweep):.45;c.translate(cx,cy);c.rotate(swA);
    c.drawImage(skySweep(),-R-1/d,-R-1/d,2*R+2/d,2*R+2/d);c.restore();
  }
  // kam sa pozeráš (len so zapnutým kompasom – mobil hore = smer pohľadu)
  if(S.heading!=null){const h=rad(S.heading)-Math.PI/2,gg=c.createRadialGradient(cx,cy,0,cx,cy,R);gg.addColorStop(0,"rgba(255,255,255,.30)");gg.addColorStop(1,"rgba(255,255,255,.06)");
    c.fillStyle=gg;c.beginPath();c.moveTo(cx,cy);c.arc(cx,cy,R,h-rad(30),h+rad(30));c.closePath();c.fill()}
  // satelity
  if(typeof SPACE!=="undefined"&&S.pos&&SPACE.sunAlt()<-6)SPACE.visibleNow().filter(s=>s.el>30).forEach(s=>{const p=skyProj(s.az,s.el),big=s.kind==="iss"||s.kind==="css";c.textAlign="center";c.textBaseline="middle";
    c.globalAlpha=s.sunlit||big?1:.5;c.fillStyle=big?"#ffcf4f":s.kind==="starlink"?"#c7a8ff":"#fff";c.font=(big?"14":"9")+"px sans-serif";c.fillText("★",p.x,p.y);
    if(big){c.font="700 10px Inter, sans-serif";c.textAlign="left";c.fillText(s.kind==="iss"?"ISS":"Tiangong",p.x+9,p.y)}c.globalAlpha=1});
  // ✈ za obzorom: lietadlá mimo okruhu radaru ako jemné siluety v priestore okolo kruhu (len na pohľad, nedá sa na ne ťuknúť)
  if(S.pos&&S.farRaw?.length&&!stale){
    const F=SKY.far||(SKY.far=new Map()),rotF=rad(skyRot()),k3=rm?1:1-Math.exp(-dt/600),radKm=(+($("radius")?.value)||25)*1.852;
    for(const a of S.farRaw){if(a.ground||a.lat==null)continue;
      const age=Math.max(0,(now-(a.positionAt||S.rawT))/1000);if(age>150)continue;
      const p=deadReckon(a,age),{d,b}=distBear(S.pos.lat,S.pos.lon,p.lat,p.lon),km=d/1000;
      const an=rad(b)+rotF,sx=Math.sin(an),sy=-Math.cos(an);
      const tx=sx>1e-3?(W-8-cx)/sx:sx<-1e-3?(8-cx)/sx:1e9,ty=sy>1e-3?((SKY.fy1??H)-8-cy)/sy:sy<-1e-3?((SKY.fy0??0)+8-cy)/sy:1e9,room=Math.min(tx,ty)-(R+16);
      // P3: keď okolo kruhu nie je miesto (mobil na výšku), silueta sa pritlačí k okraju namiesto vynechania
      const f=Math.max(0,Math.min(1,(km-radKm)/((S.farNm||RADAR_FAR_NM)*1.852-radKm))),rr=room<4?Math.max(R*.9,Math.min(tx,ty)-4):R+16+f*room,x=cx+sx*rr,y=cy+sy*rr;
      let s=F.get(a.hex);if(!s){s={x,y,al:0};F.set(a.hex,s)}else{s.x+=(x-s.x)*k3;s.y+=(y-s.y)*k3}
      s.al=Math.min(1,s.al+(rm?1:dt/900));s.seen=now;
      // blíži sa (letí smerom k tebe) = o niečo výraznejšie
      const toMe=Math.cos(rad(((b+180)-(p.trk??b))%360)),near=1-f;
      Object.assign(s,{type:a.type,km,toMe,spd:a.spd,radKm}); // pre vtipnú hlášku po ťuknutí
      c.globalAlpha=s.al*(.32+.28*near+(toMe>.6?.15:0));
      c.save();c.translate(s.x,s.y);c.rotate(rad(p.trk??0)+rotF);c.scale(8,8);c.fillStyle=RAR[rarity(a)].col;
      if(SKY_PLANE)c.fill(SKY_PLANE);c.restore();
      // jemná stopa smeru letu
      if(!rm){const tr=rad(p.trk??0)+rotF;c.strokeStyle=RAR[rarity(a)].col;c.lineWidth=1.2;c.globalAlpha*=.6;c.beginPath();c.moveTo(s.x,s.y);c.lineTo(s.x-Math.sin(tr)*18,s.y+Math.cos(tr)*18);c.stroke()}
    }
    c.globalAlpha=1;
    if(now-(SKY.farGc||0)>5000){SKY.farGc=now;for(const [h,s] of F)if(now-s.seen>5000)F.delete(h)}
  }
  // lietadlá
  const list=enrich(now).filter(a=>a.el!=null&&a.el>-2).slice(0,45),topHex=S.top&&S.top.hex,gold=typeof goldenHex==="function"?goldenHex():null,rot=rad(skyRot());
  const k=rm||stale?1:1-Math.exp(-dt/320),pts=[],today=dayKey();
  const liveWave=live&&!!S.pos&&!S.manual&&gpsFresh();
  for(const a of list){
    const [u,v]=skyUnit(a.bear,a.el);let s=SKY.sm.get(a.hex);
    if(!s||Math.hypot(u-s.u,v-s.v)>.18){s={u,v,al:s?s.al:0,pt:0,path:null};SKY.sm.set(a.hex,s)}
    else{s.u+=(u-s.u)*k;s.v+=(v-s.v)*k}
    s.seen=now;s.al=Math.min(a.fade??1,s.al+(rm?1:dt/400));
    // stopa (minulosť) a predpoveď letu – prepočet 2× za sekundu, uložené bez otočenia
    if(!stale&&now-s.pt>750){s.pt=now;const isT=a.hex===topHex,fw=isT?120:0,P=[],F=[];
      const trail=a.alt!=null&&a.alt>=7900;s.trail=trail; // výška v metroch: kondenzačné stopy vznikajú približne nad 7,9 km
      for(const t of isT?[-75,-50,-25]:trail?[-36,-24,-12]:[]){const q=skyAt(a,t);if(q&&q.el>-2)P.push(skyUnit(q.az,q.el))}
      for(let t=30;t<=fw;t+=30){const q=skyAt(a,t);if(!q||q.el<-1)break;F.push(skyUnit(q.az,q.el))}
      s.P=P;s.F=F;s.du=u;s.dv=v}
    const isTop=a.hex===topHex,isGold=a.hex===gold,low=!waveEl(a),r=rarity(a),col=isGold?"#ffcf4f":RAR[r].col;
    const isNew=!!(a.type&&!a.santa&&typeof COL!=="undefined"&&!(COL.types[a.type]&&COL.types[a.type].n));
    const waved=!!SOC.waved[today+a.hex],ready=liveWave&&!waved&&firstWaveEligible(a);
    // ✈ vstup do zóny mávania (nad 10°): farebná vlna od lietadla
    const p=skyUV(s.u,s.v);
    if(s.zone===false&&ready&&!rm)(SKY.rip||(SKY.rip=[])).push({hex:a.hex,t:tNow,col});
    s.zone=ready;
    pts.push({hex:a.hex,x:p.x,y:p.y,a,s,isTop,isGold,low,col,isNew,waved,ready,r});
  }
  // v198: lietadlá blízko seba sa jemne odsunú, aby sa ikonky neprekrývali (tenká čiara ukáže skutočnú polohu)
  for(const q of pts){q.ox=q.x;q.oy=q.y}
  for(let it=0;it<4;it++)for(let i=0;i<pts.length;i++)for(let j=i+1;j<pts.length;j++){
    const A=pts[i],B=pts[j];let dx=B.x-A.x,dy=B.y-A.y,d=Math.hypot(dx,dy);if(d>=24)continue;
    if(d<.01){dx=1;dy=0;d=1}const m=(24-d)/2;A.x-=dx/d*m;A.y-=dy/d*m;B.x+=dx/d*m;B.y+=dy/d*m}
  // kresli od najnižších po vybrané (vybrané navrchu)
  pts.sort((x,y)=>(x.isTop-y.isTop)||(x.a.el-y.a.el));
  for(const q of pts){const {a,s,isTop,low,col}=q,ou=s.u-s.du,ov=s.v-s.dv;c.globalAlpha=s.al*(low&&!isTop?.5:1);
    // kondenzačná stopa: biela, k chvostu hustnúca (len vysoko – tam, kde ich vidno aj na skutočnej oblohe)
    if(!stale&&s.P?.length&&!q.waved){const o=skyUV(s.P[0][0]+ou,s.P[0][1]+ov),g=c.createLinearGradient(o.x,o.y,q.x,q.y);
      const tc=isTop?"109,255,199":"255,255,255";g.addColorStop(0,`rgba(${tc},0)`);g.addColorStop(1,`rgba(${tc},${isTop?.6:s.trail?.42:.2})`);
      // v198: stopa sa k lietadlu rozširuje a od neho sa stráca
      const tp=[...s.P.map(w=>skyUV(w[0]+ou,w[1]+ov)),{x:q.x,y:q.y}],tn=tp.length-1,tw=isTop?3.2:s.trail?2.6:1.2;c.strokeStyle=g;c.lineCap="round";
      for(let i=0;i<tn;i++){c.lineWidth=tw*(.3+.7*(i+1)/tn);c.beginPath();c.moveTo(tp[i].x,tp[i].y);c.lineTo(tp[i+1].x,tp[i+1].y);c.stroke()}}
    // predpoveď: bodkovaná čiara s bodom za každú minútu
    if(!stale&&s.F?.length){c.setLineDash(isTop?[1,5]:[1,4]);c.lineCap="round";c.beginPath();c.moveTo(q.x,q.y);s.F.forEach(w=>{const pp=skyUV(w[0]+ou,w[1]+ov);c.lineTo(pp.x,pp.y)});
      c.strokeStyle=isTop?"rgba(255,255,255,.85)":"rgba(255,255,255,.4)";c.lineWidth=isTop?2.2:1.3;c.stroke();c.setLineDash([]);
      if(isTop){c.fillStyle="rgba(255,255,255,.9)";c.font="700 9px Inter, sans-serif";c.textAlign="left";c.textBaseline="middle";
        const labels=[];
        // v198: minúta letu = malý krúžok s číslom priamo na dráhe (o 1 a o 2 minúty)
        s.F.forEach((w,i)=>{if(!(i%2))return;const pp=skyUV(w[0]+ou,w[1]+ov),t=String((i+1)/2);
          c.fillStyle="rgba(5,8,15,.92)";c.strokeStyle="rgba(255,255,255,.9)";c.lineWidth=1.2;c.beginPath();c.arc(pp.x,pp.y,7,0,7);c.fill();c.stroke();
          c.fillStyle="#fff";c.textAlign="center";c.fillText(t,pp.x,pp.y+.5);labels.push({x:pp.x-7,y:pp.y,w:14})});
        // svetielko preletí po budúcej dráhe (raz za 2,4 s)
        if(!rm){const path=[{x:q.x,y:q.y},...s.F.map(w=>skyUV(w[0]+ou,w[1]+ov))],f=(tNow%2400)/2400*(path.length-1),j=Math.min(path.length-2,Math.floor(f)),u0=f-j;
          if(j>=0){const cx2=path[j].x+(path[j+1].x-path[j].x)*u0,cy2=path[j].y+(path[j+1].y-path[j].y)*u0,gl=c.createRadialGradient(cx2,cy2,0,cx2,cy2,7);
            gl.addColorStop(0,"rgba(109,255,199,.95)");gl.addColorStop(1,"rgba(109,255,199,0)");c.fillStyle=gl;c.beginPath();c.arc(cx2,cy2,7,0,7);c.fill()}}}}
    c.globalAlpha=1}
  // zlaté lietadlo, ping sweepu, halo vybraného
  for(const q of pts){const {x,y,a,s,isTop,isGold,low}=q;c.globalAlpha=s.al;
    if(isGold&&!stale){c.strokeStyle="#ffcf4f";c.lineWidth=2;c.beginPath();c.arc(x,y,isTop?20:13,0,7);c.stroke();
      // iskry okolo zlatého lietadla
      if(!rm){c.fillStyle="#fff3c4";for(let i=0;i<4;i++){const an=tNow/900+i*Math.PI/2,rr=(isTop?20:13)+3*Math.sin(tNow/300+i);c.beginPath();c.arc(x+rr*Math.cos(an),y+rr*Math.sin(an),1.6,0,7);c.fill()}}}
    // lúč práve prešiel cez lietadlo → krátky záblesk (ako odraz na skutočnom radare)
    if(SKY.swA!=null&&!stale&&!q.waved){let da=(SKY.swA-((Math.atan2(x-cx,cy-y)+2*Math.PI)%(2*Math.PI))+2*Math.PI)%(2*Math.PI);
      if(da<.9){const f=1-da/.9,gl=c.createRadialGradient(x,y,0,x,y,20);gl.addColorStop(0,`rgba(255,255,255,${(.35*f).toFixed(3)})`);gl.addColorStop(1,"rgba(255,255,255,0)");c.fillStyle=gl;c.beginPath();c.arc(x,y,20,0,7);c.fill()}}
    // vzácnosť je vidieť hneď: farebný kruh pod lietadlom (nezvyčajné a vyššie)
    if(!stale&&!q.waved&&RORD[q.r]>=1&&RORD[q.r]<3&&!isGold){c.globalAlpha=s.al*(low?.45:.8);c.strokeStyle=q.col;c.lineWidth=1.6;c.beginPath();c.arc(x,y,isTop?19:13,0,7);c.stroke();
      c.globalAlpha=s.al*.18;c.fillStyle=q.col;c.beginPath();c.arc(x,y,isTop?19:13,0,7);c.fill();c.globalAlpha=s.al}
    // epické a legendárne jemne pulzujú svojou farbou
    if(!stale&&!q.waved&&RORD[q.r]>=3){const pu=rm?.5:.5+.5*Math.sin(tNow/420+x),gl=c.createRadialGradient(x,y,2,x,y,18+4*pu);
      gl.addColorStop(0,q.col+"88");gl.addColorStop(1,q.col+"00");c.globalAlpha=s.al*(.45+.4*pu);c.fillStyle=gl;c.beginPath();c.arc(x,y,22,0,7);c.fill();c.globalAlpha=s.al}
    if(isTop){
      c.fillStyle="rgba(109,255,199,.16)";c.beginPath();c.arc(x,y,16,0,7);c.fill();c.strokeStyle="#6dffc7";c.lineWidth=2;c.beginPath();c.arc(x,y,16,0,7);c.stroke()}
    c.globalAlpha=1}
  // vlny pri vstupe do zóny mávania (1,2 s)
  if(SKY.rip?.length){SKY.rip=SKY.rip.filter(w=>tNow-w.t<1200);for(const w of SKY.rip){const q=pts.find(p=>p.hex===w.hex);if(!q)continue;const f=(tNow-w.t)/1200;
    c.globalAlpha=(1-f)*.9;c.strokeStyle=w.col;c.lineWidth=2.5*(1-f)+.5;c.beginPath();c.arc(q.x,q.y,8+34*f,0,7);c.stroke();c.globalAlpha=1}}
  // lietadlá: každé ako farebná silueta podľa vzácnosti na svojom mieste (aj nízko pri obzore, bez zlučovania do skupín)
  // nízko (pod 10°, ešte sa nedá mávnuť) = trochu priesvitné, už zamávané dnes = sivé a výrazne priesvitné
  const big=document.body.dataset.light==="day"?10:9;
  // veľkosť podľa skutočného rozpätia krídel (Cessna menšia, A380 väčšia)
  const span=a=>{if(skyShapeKey(a)==="heli")return 1;const k=typeof CAT!=="undefined"&&a.type&&CAT[a.type];return k&&k.span?Math.max(-2,Math.min(4,(k.span-34)/11)):0};
  for(const q of pts){if(Math.hypot(q.x-q.ox,q.y-q.oy)>3){c.globalAlpha=q.s.al*.6;c.strokeStyle="rgba(255,255,255,.55)";c.lineWidth=1;c.beginPath();c.moveTo(q.ox,q.oy);c.lineTo(q.x,q.y);c.stroke();c.fillStyle="rgba(255,255,255,.8)";c.beginPath();c.arc(q.ox,q.oy,1.8,0,7);c.fill();c.globalAlpha=1}}
  for(const q of pts){const {x,y,a,s,isTop,low,isNew,waved}=q,sz=(isTop?12:big)+span(a)*(isTop?.6:1),col=waved&&!isTop?"#8a94a8":q.col;
    c.globalAlpha=s.al*(isTop?1:stale?.5:waved?.32:low?.45:1);
    c.save();c.translate(x,y);c.rotate(rad(a.trk??0)+rot);c.scale(sz,sz);c.lineJoin="round";
    c.fillStyle=col;c.strokeStyle=isTop?"#fff":isNew&&!stale&&!waved?"#ffffff":"rgba(0,0,0,.7)";
    c.lineWidth=(isTop?1.6:isNew&&!stale&&!waved?2.2:1)/sz;
    const shk=skyShapeKey(a),shp=SKY_SHAPES[shk]||SKY_PLANE;
    if(shp){c.stroke(shp);c.fill(shp);
      if(shk==="heli"){c.save();c.translate(0,-.2);c.rotate(rm?.6:tNow/90);c.strokeStyle=col;c.globalAlpha*=.7;c.lineWidth=1.4/sz;c.beginPath();c.moveTo(-1.05,0);c.lineTo(1.05,0);c.moveTo(0,-1.05);c.lineTo(0,1.05);c.stroke();c.restore()}}
    else{c.beginPath();c.moveTo(0,-1);c.lineTo(.8,.85);c.lineTo(0,.4);c.lineTo(-.8,.85);c.closePath();c.fill();c.stroke()}
    c.restore();
    // symbol vzácnosti (◆ ▲ ⬟ ♛) a ✦ nový typ do zbierky
    if(!stale&&!waved){const sym=RORD[q.r]>=2?RAR[q.r].s:"";c.textAlign="center";c.textBaseline="middle";
      if(sym){const bx=x-sz*1.05,by=y-sz*1.05;c.globalAlpha=s.al*(low?.6:1);c.fillStyle="rgba(5,8,15,.8)";c.beginPath();c.arc(bx,by,6.5,0,7);c.fill();c.fillStyle=q.col;c.font="800 8px Inter, sans-serif";c.fillText(sym,bx,by+.5)}
      if(isNew&&!low){const bx=x+sz*1.05,by=y-sz*1.05,pu=rm?1:.75+.25*Math.sin(tNow/250+x);c.globalAlpha=s.al*(low?.6:1);c.fillStyle="#ffcf4f";c.shadowColor="#ffcf4f";c.shadowBlur=8*pu;c.font=`800 ${Math.round(9+3*pu)}px Inter, sans-serif`;c.fillText("✦",bx,by);c.shadowBlur=0}}
    if(!stale&&(waved||q.ready)){
      const bx=Math.max(8,Math.min(SKY.W-8,x+sz)),by=Math.max(8,Math.min(SKY.H-8,y+sz));
      c.globalAlpha=s.al;
      if(waved){c.fillStyle="#0a1823";c.strokeStyle="#fff";c.lineWidth=1;c.beginPath();c.arc(bx,by,6.5,0,7);c.fill();c.stroke();
        c.fillStyle="#fff";c.font="800 10px Inter, sans-serif";c.textAlign="center";c.textBaseline="middle";c.fillText("✓",bx,by+.5)}
      // A3: dá sa mávnuť = zelený krúžok so znakom + (rozlíšiteľný aj bez farieb)
      else{c.fillStyle="#6dffc7";c.strokeStyle="#0a1823";c.lineWidth=1.5;c.beginPath();c.arc(bx,by,6.5,0,7);c.fill();c.stroke();
        c.strokeStyle="#0a1823";c.lineWidth=2;c.lineCap="round";c.beginPath();c.moveTo(bx-3.2,by);c.lineTo(bx+3.2,by);c.moveTo(bx,by-3.2);c.lineTo(bx,by+3.2);c.stroke()}}
    c.globalAlpha=1}
  // legenda: čo zaujímavé je práve na oblohe (nové typy a vzácnosti)
  if(!stale&&pts.length){const cnt={};let nw=0;for(const q of pts){if(q.waved)continue;if(q.isNew)nw++;if(RORD[q.r]>=1)cnt[q.r]=(cnt[q.r]||0)+1}
    const items=[];if(nw)items.push(["✦ "+nw+" nov"+(nw===1?"ý":nw<5?"é":"ých"),"#ffcf4f"]);
    for(const k of ["l","e","r","u"])if(cnt[k])items.push([RAR[k].s+" "+cnt[k],RAR[k].col]);
    c.font="800 10px Inter, sans-serif";c.textAlign="left";c.textBaseline="middle";let lx=12;const ly=Math.max(14,cy-R-16);
    for(const [t,col] of items){const w=c.measureText(t).width+12;if(lx+w>cx-12)break;c.globalAlpha=.9;c.fillStyle="rgba(5,8,15,.72)";c.beginPath();c.roundRect?c.roundRect(lx,ly-9,w,18,9):c.rect(lx,ly-9,w,18);c.fill();
      c.strokeStyle=col;c.globalAlpha=.6;c.lineWidth=1;c.stroke();c.globalAlpha=1;c.fillStyle=col;c.fillText(t,lx+6,ly+.5);lx+=w+5}
    c.globalAlpha=1}
  // dátové bloky (režim Spotter): vybrané + najviac 2 vzácne/zlaté, s odkazovou čiarou ako na radare riadenia letovej prevádzky
  if(!(typeof dataSimple==="function"&&dataSimple())&&!stale){
    const blocks=pts.filter(q=>q.isTop&&!q.low);
    c.font="700 10px ui-monospace, SFMono-Regular, Menlo, monospace";c.textAlign="left";c.textBaseline="alphabetic";
    for(const q of blocks){const a=q.a;if(a.priv)continue;const tc=typeof typeCode==="function"?typeCode(a):a.type||"",l1=(a.call&&!a.priv?String(a.call).trim():tc)||"",l2=[flTxt(a.fl),tc].filter(Boolean).join(" ");
      if(!l1&&!l2)continue;const right=q.x<cx+R*.45,lx=q.x+(right?22:-22),ly=q.y-16,w=Math.max(c.measureText(l1).width,c.measureText(l2).width);
      c.globalAlpha=q.s.al;c.strokeStyle=q.isTop?"rgba(109,255,199,.8)":"rgba(255,255,255,.45)";c.lineWidth=1;c.beginPath();c.moveTo(q.x+(right?9:-9),q.y-7);c.lineTo(lx-(right?2:-2),ly+4);c.stroke();
      const tx=Math.max(7,Math.min(SKY.W-w-7,right?lx:lx-w));c.fillStyle="rgba(5,8,15,.72)";c.fillRect(tx-3,ly-10,w+6,26);
      c.fillStyle=q.isTop?"#6dffc7":"#e8eefc";c.fillText(l1,tx,ly);c.fillStyle="rgba(232,238,252,.8)";c.fillText(l2,tx,ly+12);c.globalAlpha=1}
  }
  // ťukanie: spätná väzba
  if(SKY.fx&&!rm){const f=(tNow-SKY.fx.t)/450;if(f>=1)SKY.fx=null;else{c.strokeStyle=`rgba(255,255,255,${(.8*(1-f)).toFixed(3)})`;c.lineWidth=2;c.beginPath();c.arc(SKY.fx.x,SKY.fx.y,10+26*f,0,7);c.stroke()}}
  // ty
  if(!rm){const f=(tNow%2400)/2400;c.strokeStyle=`rgba(255,255,255,${(.5*(1-f)).toFixed(3)})`;c.lineWidth=1.5;c.beginPath();c.arc(cx,cy,8+16*f,0,7);c.stroke()}
  c.fillStyle="#fff";c.beginPath();c.arc(cx,cy,4,0,7);c.fill();c.strokeStyle="rgba(255,255,255,.5)";c.lineWidth=1.5;c.beginPath();c.arc(cx,cy,8,0,7);c.stroke();
  // rozvinutý zhluk: lietadlá rozostúpené okolo miesta ťuku
  if(SKY.fan&&performance.now()-SKY.fan.t<4000){const f=SKY.fan;c.fillStyle="rgba(5,8,15,.7)";c.beginPath();c.arc(f.x,f.y,f.r+34,0,7);c.fill();
    c.font="700 10px ui-monospace, Menlo, monospace";c.textAlign="center";c.textBaseline="top";
    for(const it of f.items){c.strokeStyle="rgba(255,255,255,.35)";c.lineWidth=1;c.beginPath();c.moveTo(f.x,f.y);c.lineTo(it.x,it.y);c.stroke();
      const sel=it.hex===(S.top&&S.top.hex);c.fillStyle="rgba(5,8,15,.9)";c.beginPath();c.arc(it.x,it.y,15,0,7);c.fill();c.strokeStyle=sel?"#6dffc7":"rgba(255,255,255,.5)";c.lineWidth=sel?2:1;c.stroke();
      c.save();c.globalAlpha=it.waved?.4:1;c.translate(it.x,it.y);c.rotate(rad(it.trk??0)+rad(skyRot()));c.scale(10,10);c.fillStyle=it.waved?"#8a94a8":it.col||"#fff";c.strokeStyle="rgba(0,0,0,.7)";c.lineWidth=.1;
      if(SKY_PLANE){c.stroke(SKY_PLANE);c.fill(SKY_PLANE)}c.restore();
      c.fillStyle="#fff";c.font="800 12px Inter, sans-serif";c.textAlign="left";c.textBaseline="middle";
      const p=skyLabelPoint(it.x,it.y+25,c.measureText(it.label).width,12);c.fillText(it.label,p.x,p.y)}}
  else if(SKY.fan)SKY.fan=null;
  SKY.pts=pts.map(q=>({hex:q.hex,x:q.x,y:q.y,col:q.col,waved:q.waved,trk:q.a.trk}));
  if(SKY.paintedT!==S.rawT){SKY.paintedT=S.rawT;renderRadarHeader(S.top)}
  // upratanie vyhladených polôh (lietadlá, ktoré zmizli)
  if(now-(SKY.gc||0)>5000){SKY.gc=now;for(const [h,s] of SKY.sm)if(now-s.seen>5000)SKY.sm.delete(h)}
  SKY.cost=SKY.cost*.9+(performance.now()-tNow)*.1;
}
// výber jednou rukou: najbližšie lietadlo do 64 px (Voronoi – ťuk nikdy neskončí „nikde“), zhluk sa rozvinie, potiahnutím sa vyberá plynule
function skyHit(x,y,max=64){let best=null,bd=max;for(const p of SKY.pts){const dd=Math.hypot(p.x-x,p.y-y);if(dd<bd){bd=dd;best=p}}return best}
function skySelect(hex,silent){if(!hex||S.pick===hex&&silent)return;S.pick=hex;if(!SKY.tapped){SKY.tapped=true;LS.set("ctl_radarTap",1)}if(!silent)haptic(12);if(typeof SFX!=="undefined")SFX.play("tap");tick(false)}
function skyTap(ev){
  if(performance.now()-(SKY.dragT||0)<400)return;
  const r=$("sky").getBoundingClientRect(),x=ev.clientX-r.left,y=ev.clientY-r.top;
  const f=SKY.fan&&performance.now()-SKY.fan.t<4000?SKY.fan:null;
  if(f){const it=f.items.reduce((b,i)=>{const d=Math.hypot(i.x-x,i.y-y);return d<b.d?{i,d}:b},{i:null,d:40}).i;SKY.fan=null;if(it){SKY.fx={x:it.x,y:it.y,t:performance.now()};skySelect(it.hex);return}}
  // zhluk: viac lietadiel do 14 px od ťuku (ikonky sa prekrývajú) → rozvinúť do vejára
  const near=SKY.pts.filter(p=>Math.hypot(p.x-x,p.y-y)<14);
  if(near.length>1&&!f){const rr=60,n=near.length,base=Math.atan2(SKY.cy-y,SKY.cx-x);
    SKY.fan={x,y,r:rr,t:performance.now(),items:near.slice(0,8).map((p,i)=>{const an=base+(i-(Math.min(n,8)-1)/2)*(Math.PI/3.2);const a=S.list.find(q=>q.hex===p.hex);return {hex:p.hex,col:p.col,waved:p.waved,trk:p.trk,x:x+rr*Math.cos(an),y:y+rr*Math.sin(an),label:a&&!a.priv?String(a.call||"Lietadlo").trim():"Lietadlo"}})};
    haptic(8);return}
  // 🤫 ťuk na lietadlo za obzorom (mimo kruhu): vtipná hláška + prečo sa ešte nedá chytiť
  if(Math.hypot(x-SKY.cx,y-SKY.cy)>SKY.R+6&&SKY.far){let hit=null,bd=26;
    for(const s of SKY.far.values()){const dd=Math.hypot(s.x-x,s.y-y);if(dd<bd&&s.al>.3){bd=dd;hit=s}}
    if(hit){farTease(hit);SKY.fx={x:hit.x,y:hit.y,t:performance.now()};return}}
  const best=skyHit(x,y);
  if(best){SKY.fx={x:best.x,y:best.y,t:performance.now()};skySelect(best.hex)}
  else if(S.pick&&Math.hypot(x-SKY.cx,y-SKY.cy)<SKY.R){S.pick=null;haptic(6);tick(false)}
}

function farTease(){
  haptic(8);if(typeof SFX!=="undefined")SFX.play("tap");
  toast("Toto lietadlo je ešte ďaleko","Zamávaš mu, keď priletí bližšie. Lietadlo so zeleným krúžkom a znakom + môžeš mávnuť hneď.");
}
// Jedna čítacia vrstva pre odznak radaru, tlačidlá, čítačku a meranie.
function radarViewState(a=S.top){
  const online=navigator.onLine,pos=!!S.pos,stale=skyStale(),city=!!S.manual,gps=pos&&!city&&gpsFresh();
  const whole=!!S.loaded&&S.rawT>0,active=!SOC.inflight,eligible=firstWaveEligible(a),special=!!a?.santa;
  const feed=!pos?(S.gpsErr?.code===1?"location-denied":"location"):!online?"offline":stale?"stale":S.failN?"error":whole?"live":"waiting";
  const canQueue=pos&&feed==="offline"&&!stale&&whole&&gps&&eligible;
  const liveOpportunity=feed==="live"&&gps&&S.list.some(firstWaveEligible);
  const allowWave=active&&(special&&!city||(feed==="live"&&gps&&!!a&&!a.emg)||canQueue);
  const mode=special?"special":!pos?"location":feed==="offline"?(canQueue?"offline-queue":"offline"):feed!=="live"?feed:
    city?"city":!gps?"gps":eligible?"ready":liveOpportunity?"alternate":a&&!a.emg&&a.el!=null&&a.el>=0?"low":"quiet";
  const category=mode==="location"?"location":mode==="gps"?"gps":mode==="city"?"city":feed==="stale"?"stale":
    feed!=="live"?"unavailable":liveOpportunity?"ready":"quiet";
  return {feed,mode,category,liveOpportunity,allowWave,canQueue};
}
function radarSnapshotAge(){
  if(!S.rawT)return "";
  const s=Math.max(0,Math.floor((Date.now()-S.rawT)/1000));
  return s<60?"pred "+s+" s":"pred "+Math.floor(s/60)+" min "+s%60+" s";
}
function radarA11y(a,view=radarViewState(a)){
  const notLive={offline:"Bez internetu",stale:"Posledné známe dáta, nie živá poloha",error:"Živé dáta nedostupné",waiting:"Načítavam lety",location:"Čaká na polohu","location-denied":"Poloha vypnutá"};
  if(view.feed!=="live")return "Radar oblohy: "+notLive[view.feed]+(view.canQueue?". Mávnutie sa môže uložiť na neskoršie overenie.":".");
  const mode=view.mode==="city"?"Režim mesta, na mávnutie potrebuješ GPS. ":view.mode==="gps"?"Čakám na presnú GPS pre mávnutie. ":"";
  const list=S.list.filter(item=>(item.el??-1)>0);
  const count=list.length,ready=view.liveOpportunity?list.filter(firstWaveEligible).length:0;
  if(!count)return "Radar oblohy: "+mode+"Teraz tu nevidno lietadlá nad obzorom.";
  const selected=a?radarFlightName(a):"";
  return "Radar oblohy: "+mode+count+" "+pl(count,"lietadlo","lietadlá","lietadiel")+" nad obzorom"+
    (ready?", v dosahu na mávnutie: "+ready:"")+(selected?". Vybrané: "+selected:"")+". Môžeš použiť zoznam lietadiel.";
}
function renderRadarHeader(a,view=radarViewState(a)){
  const labels={offline:"Bez internetu","location-denied":"Poloha vypnutá",location:"Čaká na polohu",stale:"Posledné známe dáta",error:"Živé dáta nedostupné",live:"Naživo",waiting:"Načítavam lety"};
  const badge=$("radarState"),label=labels[view.feed];
  if(badge.dataset.state!==view.feed)badge.dataset.state=view.feed;
  if(badge.textContent!==label)badge.textContent=label;
  const freshness=$("radarFreshness");
  if(freshness){
    const age=(view.feed==="stale"||view.feed==="offline")?radarSnapshotAge():"";
    if(freshness.textContent!==age)freshness.textContent=age;
    freshness.hidden=!age;
  }
  const cap=$("radarSelection"),name=a?(!a.priv&&a.call||radarFlightName(a)):"";
  const text=a?name+(view.feed==="live"&&SOC.waved[dayKey()+a.hex]?" · Zamávané":"")
    :view.feed==="live"?"Zatiaľ bez lietadiel":S.pos?"Stred ukazuje zvolené miesto":"Vyber miesto";
  if(cap.textContent!==text)cap.textContent=text;
  const ar=radarA11y(a,view);
  if($("sky").getAttribute("aria-label")!==ar)$("sky").setAttribute("aria-label",ar);
  const place=$("radarPlaceLabel");
  if(place){
    const n=S.pos&&typeof townOf==="function"?townOf(S.pos):"",txt=n||(S.pos&&!S.manual?"Tvoja poloha":"Miesto"),
      mode=$("radarPlaceMode"),state=S.pos?(S.manual?"Mesto":gpsFresh()?"GPS":"GPS sa zisťuje"):"",label="Zmeniť miesto: "+txt+(state?", "+state:"");
    if(place.textContent!==txt)place.textContent=txt;
    if(mode.textContent!==state)mode.textContent=state;
    mode.hidden=!state;
    if($("statusPill").getAttribute("aria-label")!==label)$("statusPill").setAttribute("aria-label",label);
  }
  if(view.feed!=="waiting"&&typeof radarUseView==="function")radarUseView(view.category,view.liveOpportunity);
}

/* ============ hlavná karta ============ */
let emptyRadarFeed="";
function radarFlightName(a,m=S.meta.get(a?.hex)){
  if(!a)return "";
  if(a.santa)return "Santa";
  const name=typeof typeShown==="function"?typeShown(a,m):typeName(a,m);
  return name&&name!==a.hex&&name!=="Neznámy typ"?name:"Typ zatiaľ nepoznáme";
}
function radarFlightSub(a,al){
  const k=!a.priv?String(a.call||"").trim():"";
  return [al,k&&(typeof dataSimple==="function"&&dataSimple()?"let "+k:k)].filter(Boolean).join(" · ");
}
function heroEmpty(){
  $("h-position-age").hidden=true;
  $("h-eta").classList.remove("on");
  for(const id of ["h-position-age","h-eta","spotLine","r-on","r-dn"])$(id).textContent="";
  for(const id of ["r-o","r-d","g-spd","g-trk","g-alt","g-dist"])$(id).textContent="—";
  $("g-spdC").textContent="rýchlosť";$("g-trkC").textContent="letí smerom";$("g-altC").textContent="výška";
  $("flightDetailStatus").hidden=false;
  $("flightDetailStatus").textContent="Podrobnosti letu sa zobrazia, keď bude na radare lietadlo.";
  $("b-map").disabled=true;
  $("b-share").disabled=true;$("b-share").hidden=true;
  $("b-reactions").disabled=true;
  $("waveLbl").textContent="👋 Mávni";$("b-wave").classList.remove("waved");
  $("guess").classList.remove("on");
  $("h-lbl").textContent=t("now");$("h-rar").style.display="none";
  const feed=radarViewState(null).feed;emptyRadarFeed=feed;
  const heroCopy={offline:["Bez internetu","Denník a Hangár môžeš stále otvoriť."],stale:["Posledné známe dáta","Radar neukazuje živú polohu."],error:["Radar nie je dostupný","Skúšame obnoviť údaje."],waiting:["Hľadám lietadlá","Načítavam čerstvú oblohu."],location:["Pozri hore","Vyber miesto pre živý radar."],"location-denied":["Poloha je vypnutá","Radar si môžeš pozrieť nad mestom."],live:["Obloha je pokojná","Teraz tu nevidno lietadlá nad obzorom."]};
  const copy=heroCopy[feed];$("h-call").textContent=copy[0];$("h-type").textContent=copy[1];
  if($("cardHint"))$("cardHint").textContent="";
  $("h-quip").textContent="";["h-st3","h-dir","h-eta"].forEach(id=>$(id).style.display="none");
  $("b-wave").disabled=true;$("b-wave").style.opacity=.5;
  // radar má pre všetkých rovnaký okruh 46 km; čo sa blíži, ukazujú siluety za obzorom okolo kruhu
  if(S.pos&&(S.raw.length||S.loaded)&&feed==="live"&&S.farRaw?.length){const eta=nextArrivalMin();$("h-quip").textContent="Lietadlá za obzorom vidíš okolo radaru"+(eta?". Ďalšie k tebe priletí asi o "+eta+" min.":" – počkaj, kým priletia.")}
  $("h-route").classList.remove("on");$("h-links").innerHTML="";$("hero").classList.remove("overhead","emerg");
}
function renderHeroStatic(a){
  if(!a){heroEmpty();HOOKS.heroStatic.forEach(f=>{try{f(null)}catch(e){softFail("hook",e)}});return}
  ["h-st3","h-dir"].forEach(id=>$(id).style.display="");$("b-wave").disabled=false;$("b-wave").style.opacity=1;
  const stale=radarViewState(a).feed!=="live"&&!a.santa,m=S.meta.get(a.hex)||{},r=rarity(a),rt=routeOf(a),al=airlineOf(a)||(m.route&&m.route.airline&&m.route.airline.name)||"";
  $("h-lbl").textContent=a.santa?"Sviatočný prelet":S.pick===a.hex?"Vybrané lietadlo":"Lietadlo na oblohe";
  $("h-rar").style.display=r==="c"&&!isMil(a)?"none":"";$("h-rar").textContent=(isMil(a)?"VOJENSKÉ · ":"")+RAR[r].n.toUpperCase();$("h-rar").style.color=RAR[r].col;
  $("h-call").textContent=radarFlightName(a,m);
  $("h-type").textContent=radarFlightSub(a,al);
  // núdzový kód: žiadna hra ani zdieľanie, neutrálny text
  const emg=!!a.emg,disabled=emg||stale||S.manual||!!SOC.inflight;$("b-wave").disabled=disabled;$("b-wave").style.opacity=disabled?.5:1;
  if(emg)setTimeout(()=>{if(S.top&&S.top.hex===a.hex)$("h-quip").textContent="Lietadlo hlási neobvyklý kód. Hra je pre tento let vypnutá."},0);
  $("spotLine").textContent=[a.priv?"":a.reg,flTxt(a.fl),a.kt!=null?a.kt+" kt":"",a.vr!=null?(a.vr>0?"+":"")+Math.round(a.vr)+" ft/min":"",a.sq&&!a.priv?"sq "+a.sq:""].filter(Boolean).join(" · ");
  if(rt&&!stale){$("r-o").textContent=rt.origin.iata_code||rt.origin.icao_code||"?";$("r-on").textContent=citySk(rt.origin.municipality||rt.origin.name);
    $("r-d").textContent=rt.destination.iata_code||rt.destination.icao_code||"?";$("r-dn").textContent=citySk(rt.destination.municipality||rt.destination.name);$("h-route").classList.add("on")}
  else $("h-route").classList.remove("on");
  $("h-quip").textContent="";
  $("hero").classList.toggle("emerg",a.sq==="7700");
  guessUI(a,rt);
  $("h-links").innerHTML=a.priv||a.emg?"":(a.call?`<a href="https://www.flightradar24.com/${encodeURIComponent(a.call)}" target="_blank" rel="noopener">Flightradar24 ↗</a>`:"")+
    (a.reg?`<a href="https://www.jetphotos.com/registration/${encodeURIComponent(a.reg)}" target="_blank" rel="noopener">Fotky ↗</a>`:"");
  HOOKS.heroStatic.forEach(f=>{try{f(a)}catch(e){console.error(e)}});
}
function renderHeroLive(a,view=radarViewState(a)){
  if(!a)return;
  const stale=view.feed!=="live"&&!a.santa;
  const disabled=!view.allowWave;
  const wave=$("b-wave");
  const shareButton=$("b-share"),shareable=!stale&&!a.emg&&!a.priv;
  shareButton.disabled=!shareable;shareButton.hidden=!shareable;
  $("b-map").disabled=false;
  $("b-reactions").disabled=disabled;
  if(disabled&&typeof setWavePicker==="function")setWavePicker(false);
  if(wave.disabled!==disabled)wave.disabled=disabled;
  wave.style.opacity=disabled?.5:1;
  const el=Math.max(0,a.el??0);
  $("hero").classList.toggle("overhead",el>=60);
  $("h-dir").hidden=stale||view.mode==="city"||view.mode==="gps"||a.emg;
  $("h-look").textContent=typeof lookText==="function"?lookText(a,el):el>=75?t("overhead"):`Pozri na ${dirL(a.bear)} · ${nf(el)}° hore`;
  const compass=$("compass"),compassLabel=S.heading!=null?"Kompas zapnutý":"Zapnúť kompas";
  if(compass.getAttribute("aria-label")!==compassLabel)compass.setAttribute("aria-label",compassLabel);
  $("h-lookSub").textContent=typeof lookSubText==="function"?lookSubText(a):S.heading!=null?"Šípka ukazuje, kam sa otočiť":"Ťukni na kompas a šípka ťa navedie";
  $("h-gauge").style.width=Math.min(100,el/90*100)+"%";
  $("arrow").style.transform=`rotate(${S.heading!=null?a.bear-S.heading:a.bear}deg)`;
  $("compN").style.display=S.heading!=null?"none":"";
  $("g-alt").textContent=a.alt!=null?(a.alt>=1000?nf(a.alt/1000,1)+" km":nf(a.alt)+" m"):"—";$("g-altC").textContent="výška letu";
  $("g-dist").textContent=Number.isFinite(a.dist)?nf(Math.hypot(a.dist,a.alt||0)/1000,1)+" km":"—";
  $("g-distC").textContent=view.mode==="city"?"približne od stredu mesta":"približne od teba vzduchom";
  $("g-spd").textContent=a.spd!=null?nf(a.spd)+" km/h":"—";$("g-spdC").textContent=spdCompare(a.spd);
  $("g-trk").textContent=a.trk!=null?dirS(a.trk)+" "+nf(a.trk)+"°":"—";
  $("g-trkC").textContent=a.vr>300?"letí smerom · stúpa ↗":a.vr<-300?"letí smerom · klesá ↘":"letí smerom";
  const notice=$("h-position-age"),eta=$("h-eta"),wasStale=!notice.hidden;
  notice.hidden=!stale;
  if(stale){
    const age=Math.max(0,Math.floor((Date.now()-(a.positionAt||S.rawT))/1000));
    notice.textContent="Posledná známa poloha · pred "+age+" s";
    $("flightDetailStatus").hidden=false;
    $("flightDetailStatus").textContent=notice.textContent;
    if(!wasStale){
      $("h-call").textContent=radarFlightName(a);
      $("h-route").classList.remove("on");
    }
    $("h-look").textContent="Posledný známy smer";
    $("h-lookSub").textContent=view.canQueue?"Mávnutie sa môže uložiť na neskoršie overenie.":"Na overenie treba živé údaje." ;
    eta.classList.remove("on");eta.style.display="none";
    return;
  }
  $("flightDetailStatus").hidden=true;
  const ap=approach(a);eta.style.display="";
  if(ap&&ap.t>3&&ap.t<900&&ap.el!=null&&ap.el>=20){const mm=Math.floor(ap.t/60),ss=Math.floor(ap.t%60);eta.innerHTML=`⏱ Odhad najbližšieho bodu o <b>${mm?mm+" min ":""}${ss} s</b> · ${typeof elevText==="function"?elevText(ap.el):nf(ap.el)+"° nad obzorom"}`;eta.classList.add("on")}
  else if(ap&&ap.t<=3&&ap.t>-60&&el>=40){eta.innerHTML="🎯 Práve je najbližšie k tebe!";eta.classList.add("on")}
  else eta.classList.remove("on");
}
function nearbyAircraft(list){
  return list.filter(a=>(a.el??-1)>0&&!(a.fade<1));
}
function radarPublicName(a){
  if(a.priv)return "Lietadlo";
  const call=String(a.call||"").trim(),name=radarFlightName(a);
  return (typeof dataSimple==="function"&&dataSimple()?[name,call]:[call,name]).filter(Boolean).join(" · ");
}
function nearbyStatus(a,canWave,today){
  return SOC.waved[today+a.hex]?1:(canWave&&firstWaveEligible(a))||a.santa?0:2;
}
function renderList(list){
  const root=$("list"),sheet=$("nearSheet"),visible=nearbyAircraft(list),today=dayKey(),view=radarViewState(null);
  const canWave=view.feed==="live"&&!S.manual&&gpsFresh();
  const byHex=new Map(visible.map(a=>[a.hex,a]));
  if(!sheet.open)return;
  if(!root.nearOrder){
    root.nearOrder=[[],[],[]];
    for(const a of visible)root.nearOrder[nearbyStatus(a,canWave,today)].push(a.hex);
    const chosen=visible.find(a=>a.hex===S.top?.hex);
    if(chosen){const group=root.nearOrder[nearbyStatus(chosen,canWave,today)],i=group.indexOf(chosen.hex);group.unshift(...group.splice(i,1))}
  }
  const groups=root.nearOrder,labels=["Dostupné pri otvorení","Zamávané pri otvorení","Ostatné pri otvorení"];
  const count=String(visible.length);
  if($("radarCnt").textContent!==count)$("radarCnt").textContent=count;
  if($("nearLiveCount").textContent!==count+" nad obzorom")$("nearLiveCount").textContent=count+" nad obzorom";
  if(!root.nearGroups){
    root.innerHTML=groups.map((g,i)=>g.length?`<section class="nearGroup" aria-labelledby="nearGroup${i}"><h3 id="nearGroup${i}">${labels[i]}</h3><div>${g.map(hex=>`<button type="button" class="row" data-hex="${esc(hex)}"></button>`).join("")}</div></section>`:"").join("")||
      '<p class="lookSub nearEmpty">Zatiaľ tu nie sú lietadlá nad obzorom. Zoznam sa obnovuje automaticky.</p>';
    root.nearGroups=[...root.querySelectorAll("button.row")];
    root.nearSeen=new Set(root.nearGroups.map(row=>row.dataset.hex));
  }
  for(const a of visible){
    if(root.nearSeen.has(a.hex))continue;
    root.nearSeen.add(a.hex);
    let additional=root.querySelector("#nearNewRows");
    if(!additional){
      root.querySelector(".nearEmpty")?.remove();
      root.insertAdjacentHTML("beforeend",'<section class="nearGroup" aria-labelledby="nearNewTitle"><h3 id="nearNewTitle">Pribudli</h3><div id="nearNewRows"></div></section>');
      additional=root.querySelector("#nearNewRows");
    }
    const row=document.createElement("button");row.type="button";row.className="row";row.dataset.hex=a.hex;
    additional.append(row);root.nearGroups.push(row);
  }

  for(const row of root.nearGroups){
    const a=byHex.get(row.dataset.hex);
    row.setAttribute("aria-disabled",a?"false":"true");
    row.setAttribute("aria-pressed",String(!!a&&a.hex===S.top?.hex));
    const status=a?nearbyStatus(a,canWave,today):2;
    const label=a?(status===0?"+ V dosahu na mávnutie":status===1?"✓ Dnes zamávané":view.feed!=="live"?"Neživé údaje":S.manual?"Režim mesta":!canWave?"Treba aktuálnu polohu":"Mimo dosahu"):"Už nie je nad obzorom";
    const name=a?radarPublicName(a):(row.nearName||"Lietadlo");
    row.nearName=name;
    const pos=a?dirL(a.bear)+", "+nf(a.el)+" stupňov nad obzorom":"";
    row.setAttribute("aria-label",[name,pos,label].filter(Boolean).join(", "));
    const details=a&&typeof dataSimple==="function"&&!dataSimple()&&!a.priv?[typeCode(a),fmtAlt(a)].filter(Boolean).join(" · "):"";
    const html=`<span class="nearName">${esc(name)}</span>${pos?`<span class="nearPosition">${esc(pos)}${details?" · "+esc(details):""}</span>`:""}<span class="nearStatus${status===1?" nearWaved":""}">${esc(label)}</span>`;
    if(row.nearHTML!==html){row.innerHTML=html;row.nearHTML=html}
  }
}
$("list").onclick=e=>{
  const r=e.target.closest("button.row[data-hex]"),sheet=$("nearSheet");
  if(!r||r.getAttribute("aria-disabled")==="true")return;
  S.pick=r.dataset.hex;haptic(10);tick(true);sheet.close();
  if($("stage").getBoundingClientRect().bottom<0)window.scrollTo({top:0,behavior:RM()?"instant":"smooth"});
};

function renderCol(){
  const l=lvlOf(COL.pts),a=lvlPts(l),b=lvlPts(l+1),E=COL.pts+(COL.lvlB|0);
  $("c-lvl").textContent="Level "+(l+1)+" · "+lvlName(l);$("c-pts").textContent=COL.pts+" "+(COL.pts===1?"bod":COL.pts>1&&COL.pts<5?"body":"bodov");
  $("c-bar").style.width=Math.max(0,Math.min(100,(E-a)/(b-a)*100))+"%";
  $("c-next").textContent="Ďalší level: "+lvlName(l+1)+" (ešte "+Math.max(1,b-E)+" b)";
  {const z=seasonUpd(),T=[100,300,600],next=T.find(x=>z.pts<x),prev=[0,...T].filter(x=>x<=z.pts).pop(),pct=next?Math.round((z.pts-prev)/(next-prev)*100):100;
    // sezóna ako jeden riadok (bez ďalšieho pruhu) – level má jediný pruh
    $("c-season").innerHTML=`<span class="seasonChip">${z.e} ${z.name} · ${z.pts} b${z.left<=7?` · <b>končí o ${z.left} ${pl(z.left,"deň","dni","dní")}</b>`:" · do "+z.end}</span>${next?` <small>ďalší stupeň sezóny pri ${next} b</small>`:" <small>🏆 všetky stupne hotové</small>"}`}
  {const sd=seenSum();$("c-seen").innerHTML=sd?sd:"";$("c-seen").hidden=!sd}
  const types=Object.entries(COL.types);
  const typesOwn=types.filter(([key,v])=>key!=="?"&&v.n);$("c-n").textContent=COL.n;$("c-t").textContent=typesOwn.length;const rr=types.filter(([k,v])=>v.n&&RORD[typeTier(k)]>=2).length;$("c-r").textContent=rr;
  {const sp=id=>$(id)&&$(id).nextElementSibling;if(sp("c-n"))sp("c-n").textContent=pl(COL.n,"stretnutie","stretnutia","stretnutí");if(sp("c-t"))sp("c-t").textContent=pl(typesOwn.length,"typ","typy","typov");if(sp("c-r"))sp("c-r").textContent=pl(rr,"vzácny","vzácne","vzácnych")}
  // odznaky: získané (najnovšie hore), potom zamknuté s návodom a pokrokom; v detskom režime bez sociálnych
  {const kid=typeof KID==="function"&&KID(),L=ACH.filter(x=>!(kid&&x.soc)),got=L.filter(x=>COL.ach[x.id]).sort((a,b)=>COL.ach[b.id]-COL.ach[a.id]),rest=L.filter(x=>!COL.ach[x.id]);
    const prog=x=>{try{const p=x.pr&&x.pr();return p?`<b class="achP">${Math.min(p[0],p[1])}/${p[1]}</b><span class="achBar" aria-hidden="true"><i style="width:${Math.round(Math.min(1,p[0]/p[1])*100)}%"></i></span>`:""}catch(e){return ""}};
    // najprv 3 najbližšie (podľa postupu), potom získané; ostatné zamknuté až na požiadanie
    const ratio=x=>{try{const p=x.pr&&x.pr();return p&&p[1]?Math.min(1,p[0]/p[1]):0}catch(e){return 0}};
    const near=rest.filter(x=>ratio(x)>0).sort((a,b)=>ratio(b)-ratio(a)).slice(0,3),locked=rest.filter(x=>!near.includes(x));
    const tile=x=>`<button type="button" class="${COL.ach[x.id]?"got":near.includes(x)?"near":""}" data-ach="${x.id}" aria-pressed="${S.achSelected===x.id}"><i>${x.i}</i>${esc(x.n)}${COL.ach[x.id]?"":(x.h?`<small>${esc(x.h)}</small>`:"")+prog(x)}</button>`;
    const head=t=>`<h3 class="achHead">${t}</h3>`;
    const achRoot=$("c-ach"),achFocus=achRoot.contains(document.activeElement)?document.activeElement.dataset.ach:null;
    achRoot.innerHTML=(near.length?head("Najbližšie k získaniu")+near.map(tile).join(""):"")+(got.length?head("Získané ("+got.length+")")+got.map(tile).join(""):"")
      +(locked.length?(S.achAll?head("Zamknuté ("+locked.length+")")+locked.map(tile).join(""):`<button type="button" class="btn sec achAll" data-ach-all="1">Zobraziť všetky zamknuté (${locked.length}) ›</button>`):"");
    $("c-achN").textContent=got.length+"/"+L.length;
    if(achFocus)achRoot.querySelector(`[data-ach="${CSS.escape(achFocus)}"]`)?.focus({preventScroll:true});
    renderAchDetail()}
  const order={l:0,r:1,u:2,c:3};
  if(typeof renderCards==="function"){renderCards();renderShow()}
  if(typeof renderSpotterIdentity==="function")renderSpotterIdentity();
  const pf=LS.get("ctl_profs",null);
  if(pf&&pf.n){const P=profState();const label=`👨‍👩‍👧 Hrá <b>${esc(P.n[P.cur])}</b> · `+["A","B","C"].filter(x=>x!==P.cur).map(x=>`<button class="ghost" data-prof="${x}">→ ${esc(P.n[x])}</button>`).join(" ");if($("meSub").innerHTML!==label)$("meSub").innerHTML=label}
  if(typeof spotterType==="function"){const st=spotterType();$("c-type").textContent="Tento týždeň: "+st.e+" "+st.n;$("c-type").hidden=/Začínajúci/.test(st.n)}
}

/* ============ hlavná slučka ============ */
function firstWaveComplete(){
  return !!COL.firstVerified||Object.values(COL.types).some(card=>card.ver);
}

function markFirstWaveVerified(){
  if(!COL.firstVerified){COL.firstVerified=1;LS.set("ctl_col",COL)}
}

function firstWaveEligible(a){return !!a&&!a.emg&&!a.santa&&!(a.fade<1)&&waveEl(a)}

function firstWaveTarget(list){
  // Ak je na výber, ponúkni najprv stroj, ktorému dnes hráč ešte nemával.
  const candidates=list.filter(firstWaveEligible);
  const day=dayKey();
  return candidates.find(a=>!SOC.waved[day+a.hex])||candidates[0]||null;
}
function selectFirstWaveTarget(){
  // Od prekreslenia sa obloha mohla zmeniť. Over aktuálny cieľ znova.
  if(!S.pos||S.manual||!S.loaded||S.failN||skyStale()||!navigator.onLine||SOC.inflight)return;
  const target=firstWaveTarget(S.list);
  if(!target){renderFirstWaveGuide(S.top);return}
  skySelect(target.hex,false);
  if(!$("b-wave").disabled)$("b-wave").focus({preventScroll:true});
}

let radarRetryWorking=false;
async function radarRetry(){
  if(radarRetryWorking||!S.pos||!navigator.onLine||S.nextTry>Date.now())return;
  radarRetryWorking=true;renderFirstWaveGuide(S.top);
  try{await fetchPlanes(true)}finally{radarRetryWorking=false;renderRadarHeader(S.top);renderFirstWaveGuide(S.top)}
}
function openRadarList(){const b=$("radarListBtn");if(b&&!b.hidden)b.click()}
function firstWaveNext(a,intro=!firstWaveComplete(),view=radarViewState(a),window=typeof soonPlane==="function"?soonPlane(view):null){
  if(window)return [skyWindowCopy(window),S.pick===window.a.hex?null:"Zobraziť lietadlo",()=>showShortSkyTarget(window.a.hex)];
  switch(view.mode){
    case "special":return []; // Sezónny variant má vlastný výsledok a pravidlá.
    case "location":return view.feed==="location-denied"?
      ["Aj bez povolenia polohy si môžeš pozrieť lety nad vybraným mestom.","Vybrať mesto",()=>$("statusPill").click()]:
      ["Použi svoju polohu alebo vyber mesto, aby sa zobrazil radar.","Vybrať miesto",()=>$("statusPill").click()];
    case "offline-queue":return ["Bez internetu. Mávnutie môžeš uložiť na neskoršie overenie."];
    case "offline":return ["Živý radar potrebuje internet. Uložené kartičky a stretnutia ostávajú.","Otvoriť Denník",()=>setView("journal")];
    case "stale":case "error":{
      const s=Math.max(0,Math.ceil(((S.nextTry||0)-Date.now())/1000));
      const msg=view.mode==="stale"?"Posledná známa obloha. Teraz sa nedá overiť mávnutie.":"Dáta o letoch sú dočasne nedostupné.";
      return radarRetryWorking||radarRequest?[msg+" Obnovujem radar…","Obnoviť radar",radarRetry,true]:
        s?[msg+" Ďalší pokus o "+s+" s.","Obnoviť radar",radarRetry,true]:[msg,"Obnoviť radar",radarRetry];
    }
    case "waiting":return ["Načítavam živú oblohu…"];
    case "city":return S.gpsErr?.code===1?["Pozeráš oblohu nad vybraným mestom. Na mávnutie treba povoliť polohu.","Ako zapnúť polohu?",gpsHelpShow]:["Pozeráš oblohu nad vybraným mestom. Na mávnutie treba GPS.","Použiť GPS",()=>$("placeGps").click()];
    case "gps":return S.gpsErr?.code===1?
      ["Poloha je vypnutá. Lety si môžeš pozrieť nad mestom, alebo polohu zapni podľa návodu.","Ako zapnúť polohu?",gpsHelpShow]:
      // prvých 20 s po otvorení je to bežné hľadanie polohy, nie chyba
      !S.gpsErr&&Date.now()-gpsAskedAt<20e3?["Zisťujem presnú polohu, o chvíľu môžeš mávať…"]:
      ["Poloha ešte nie je čerstvá. Pred mávnutím over GPS.","Overiť GPS",()=>$("placeGps").click()];
    case "alternate":return [a&&!a.emg&&a.el!=null&&a.el>=0?"Toto lietadlo je ešte nízko. Inému už môžeš zamávať.":"Na radare je vhodné lietadlo na mávnutie.","Vybrať vhodné lietadlo",selectFirstWaveTarget];
    case "low":return ["Toto lietadlo je ešte nízko. Na kartičku počkaj alebo vyber iný let."];
    case "quiet":{
      const eta=nextArrivalMin(),msg="Zatiaľ tu nie je lietadlo vhodné na mávnutie."+(eta?" Ďalšie k tebe priletí asi o "+eta+" min.":"");
      // v231: dlhšie čakanie → ponuka pripomienky (prázdna obloha nemusí znamenať zatvorenú appku navždy)
      if(intro&&typeof demoOffer==="function"&&demoOffer())return [msg,"Skúsiť nanečisto",demoOpen];
      if(eta>=3&&!S.manual&&!(typeof KID==="function"&&KID())&&Date.now()>quietArmed)return [msg,"Upozorni ma",()=>quietArm(eta)];
      return S.list.some(p=>(p.el??-1)>0)?[msg,"Lietadlá v okolí",openRadarList]:
        [S.farRaw?.length?msg+" Siluety okolo radaru ukazujú, čo sa blíži.":msg,"Otvoriť Denník",()=>setView("journal")];
    }
    case "ready":{
      // N2: po mávnutí jasne povedať, že sa podarilo, a ukázať, čo ďalej
      const day=dayKey();
      if(a&&SOC.waved[day+a.hex]){
        const other=S.list.find(p=>p.hex!==a.hex&&firstWaveEligible(p)&&!SOC.waved[day+p.hex]);
        return other?["✓ Hotovo, zamávané! Ďalšiemu lietadlu môžeš zamávať tiež.","Ďalšie lietadlo",()=>skySelect(other.hex,true)]:["✓ Hotovo, zamávané! Kartičku nájdeš v Hangári."];
      }
      return a&&a.el<10?["Nízko, ale blízko. Dá sa zamávať."]:intro?["Je v dosahu. Ťukni na „Mávni“."]:[];
    }
    default:return [];
  }
}
// v231: pripomienka pri prázdnej oblohe – v appke zazvoní, s upozorneniami príde aj do zamknutého mobilu
let quietArmed=0,quietTimer=null;
async function quietArm(eta){
  const at=Date.now()+Math.max(60e3,(eta-1)*60e3);quietArmed=at+60e3;
  clearTimeout(quietTimer);quietTimer=setTimeout(()=>{if(typeof SFX!=="undefined")SFX.play("soon");toast("✈️ Lietadlo sa blíži","Pozri na radar a priprav sa zamávať.","#6dffc7");haptic([200,100,200])},at-Date.now());
  let pushed=false;
  try{if((typeof PUSH!=="undefined"&&PUSH.on)||(typeof enablePush==="function"&&await enablePush(false))){const r=await apiPost("/api/remind",{at,kind:"soon",what:"Lietadlo"});pushed=!!(r&&r.ok)}}catch(e){}
  toast("🔔 Dám ti vedieť",pushed?"Upozornenie príde asi minútu pred preletom.":"Pred preletom zazvoním v appke – nechaj ju otvorenú.");
  haptic(12);renderFirstWaveGuide(S.top);
}
// P2: odhad, kedy sa niektoré lietadlo (aj spoza radaru) dostane do dosahu mávnutia
function nextArrivalMin(){
  if(!S.pos)return 0;let best=Infinity;const zone=25000,now=Date.now();
  for(const a of [...(S.list||[]),...(S.farRaw||[])]){
    if(a.priv||a.emg||a.ground||!Number.isFinite(a.spd)||!Number.isFinite(a.trk)||a.spd<150||!(a.alt>1500))continue;
    const db=distBear(S.pos.lat,S.pos.lon,a.lat,a.lon),v=a.spd/3.6,x=db.d*Math.sin(rad(db.b)),y=db.d*Math.cos(rad(db.b));
    const vx=v*Math.sin(rad(a.trk)),vy=v*Math.cos(rad(a.trk)),t=-(x*vx+y*vy)/(v*v),d=Math.hypot(x+vx*t,y+vy*t);
    if(t<=0||d>zone)continue;
    const enter=t-Math.sqrt(zone*zone-d*d)/v-(now-(a.positionAt||now))/1000;
    if(enter>30&&enter<best)best=enter;
  }
  return best<45*60?Math.max(1,Math.round(best/60)):0;
}
function renderFirstWaveGuide(a,view=radarViewState(a)){
  const hint=$("firstWaveHint"),button=$("firstWaveAction"),intro=!firstWaveComplete();
  const window=typeof soonPlane==="function"?soonPlane(view):null;
  const [msg,label,action,waiting]=firstWaveNext(a,intro,view,window);
  $("waveDock").classList.toggle("skyWindow",!!window);
  const wave=$("b-wave"),ar=$("b-ar"),reactions=$("b-reactions");
  const hasPrimary=!!label;
  const visibleWave=!window&&!!a&&(view.mode==="ready"||view.mode==="low"||view.mode==="offline-queue"||view.mode==="special");
  wave.hidden=!visibleWave;wave.disabled=!!window||!view.allowWave;
  if(typeof waveActionLabel==="function")waveActionLabel(a,view);
  if(view.mode!=="city"&&view.mode!=="gps"&&view.mode!=="location")$("radarGpsNotice").textContent="";
  ar.hidden=!!window||!a||a.emg||view.feed!=="live"||view.mode==="city"||view.mode==="gps";
  reactions.hidden=!visibleWave||view.mode==="offline-queue"||view.mode==="low";reactions.disabled=!view.allowWave;
  if(reactions.hidden||reactions.disabled)setWavePicker(false);
  if(hint.textContent!==(msg||""))hint.textContent=msg||"";
  hint.hidden=!msg;
  if(hint.dataset.intro!==String(intro))hint.dataset.intro=String(intro);
  if(button.textContent!==(label||""))button.textContent=label||"";
  button.onclick=action||null;
  button.setAttribute("aria-disabled",String(!!waiting));
  const existingLocationChoice=!S.pos&&($("heroCities")||$("posBtns").style.display==="flex");
  button.hidden=!label||!!existingLocationChoice;
  button.dataset.primary=String(hasPrimary);
  $("waveHint").hidden=!!msg;
}
function renderRadarAvailability(){
  const view=radarViewState(S.top);
  if(!S.top){if(emptyRadarFeed!==view.feed)heroEmpty()}else{emptyRadarFeed="";renderHeroLive(S.top,view)}
  renderRadarHeader(S.top,view);renderFirstWaveGuide(S.top,view);
}
for(const event of ["online","offline"])window.addEventListener(event,renderRadarAvailability);
HOOKS.view.push(v=>{if(v==="now")renderRadarAvailability()});


function showFirstWaveResult(text,state="done"){
  const result=$("firstWaveResult"),panel=$("waveFeedback"),notice=$("waveNotice");
  if(result.textContent!==text)result.textContent=text;
  if(state==="busy"){panel.open=false;panel.hidden=true}
  else panel.hidden=!text;
  // Výsledok je v tlačidle „Zamávané“. Len problém či čakanie ukáž aj ako krátky text.
  notice.classList.toggle("sr-only",state==="done");
  const message=state==="done"?"Výsledok mávnutia je v časti Posledné mávnutie.":text;
  if(notice.textContent!==message)notice.textContent=message;
}

function tick(fresh){
  const now=Date.now();
  if(S.rawT&&skyStale()){
    if(now-S.rawT>RADAR_PREVIEW_AGE){
      S.raw=[];S.rawT=0;S.lastKnown=false;S.failN=Math.max(1,S.failN||0);
      setStatus("Živé dáta nedostupné",false);
    }else{
      S.lastKnown=true;
      setStatus(staleSkyLabel(),false);
    }
  }
  S.list=enrich(now);
  let best=null;
  if(S.pick){best=S.list.find(a=>a.hex===S.pick)||null;if(!best)S.pick=null}
  if(!best){best=S.list.find(a=>a.el!=null&&!(a.fade<1))||S.list.find(a=>!(a.fade<1))||null;
    if(best&&S.top){const cur=S.list.find(a=>a.hex===S.top.hex);if(cur&&cur.el!=null&&best.el-cur.el<2)best=cur}}
  // Pri prvom mávnutí nenechaj hysteréziu držať nevyhovujúci hlavný let.
  // Ručný výber, špeciálne prelety a pravidlá samotného mávnutia nemeníme.
  if(!S.pick&&!best?.santa&&!firstWaveComplete()&&S.pos&&!S.manual&&S.loaded&&!S.failN&&!skyStale()&&navigator.onLine&&!SOC.inflight&&!firstWaveEligible(best)){
    best=firstWaveTarget(S.list)||best;
  }
  const changed=(best&&best.hex)!==(S.top&&S.top.hex);
  S.top=best;
  if(changed&&typeof setWavePicker==="function")setWavePicker(false);
  if(changed||fresh){renderHeroStatic(best);if(best&&!skyStale()){loadMeta(best);if(changed)announce(best,false)}}
  renderRadarAvailability();
  HOOKS.live.forEach(f=>{try{f(best,fresh)}catch(e){softFail("radar",e)}});
  if(HOOKS.list)HOOKS.list.forEach(f=>{try{f(S.list)}catch(e){softFail("radar",e)}});
  if(fresh||now%3000<1000)renderList(S.list);
  // lietadlá sa už nezbierajú samé – úlovok len zamávaním (hra je o pozeraní hore)
  if(fresh&&!skyStale())seenLog(S.list);
  if(best&&!skyStale()&&best.el>=60&&!S.buzzed.has(best.hex)){S.buzzed.add(best.hex);if(S.vib)haptic([120,60,120,60,240])}
  if(fresh){if(!skyStale())S.list.slice(0,8).forEach(a=>loadMeta(a));HOOKS.fresh.forEach(f=>{try{f()}catch(e){softFail("radar",e)}})}
}
/* ============ hlas ============ */
function voiceSay(txt){
  try{const u=new SpeechSynthesisUtterance(txt);const vs=speechSynthesis.getVoices();
    u.voice=vs.find(v=>/^sk/i.test(v.lang))||vs.find(v=>/^cs/i.test(v.lang))||null;u.lang=u.voice?u.voice.lang:"sk-SK";u.rate=1.02;
    speechSynthesis.cancel();speechSynthesis.speak(u)}catch(e){}
}
function announce(a,metaArrived){
  if(!S.voice||!a||skyStale())return;
  const m=S.meta.get(a.hex);
  if(m&&m.loading)return; // počkaj na trasu
  if(S.announced.has(a.hex))return;S.announced.add(a.hex);
  const d=(routeOf(a)||{}).destination,al=airlineOf(a);
  let s=(S.vych?"Nad tebu ľeci ":"Nad tebou letí ")+typeName(a,m).replace(/-/g," ");
  if(al)s+=", "+al;
  if(d)s+=", smer "+(d.municipality||d.name);
  if(a.alt!=null)s+=", vo výške "+Math.round(a.alt/100)*100+" metrov";
  voiceSay(s+".");
}


/* ============ kompas a orientácia ============ */
let oriBound=false,hasAbs=false;
function onOri(e){
  if(e.type==="deviceorientation"&&hasAbs&&e.webkitCompassHeading==null)return;
  let alpha=null;
  if(e.webkitCompassHeading!=null)alpha=360-e.webkitCompassHeading;
  else if(e.absolute||e.type==="deviceorientationabsolute")alpha=e.alpha;
  if(alpha==null||e.beta==null)return;
  if(e.type==="deviceorientationabsolute")hasAbs=true;
  const A=rad(alpha),B=rad(e.beta),G=rad(e.gamma||0);
  const cA=Math.cos(A),sA=Math.sin(A),cB=Math.cos(B),sB=Math.sin(B),cG=Math.cos(G),sG=Math.sin(G);
  // smer zadnej kamery
  const E=-(cA*sG+sA*sB*cG),N=-(sA*sG-cA*sB*cG),U=-cB*cG;
  const camH=(deg(Math.atan2(E,N))+360)%360,camP=deg(Math.asin(Math.max(-1,Math.min(1,U))));
  // smer hornej hrany mobilu (keď ho držíš naplocho)
  const topH=(deg(Math.atan2(-sA*cB,cA*cB))+360)%360;
  const h=Math.abs(cB)>.35?topH:camH;
  const lp=(o,n,k)=>o==null?n:(o+wrap180(n-o)*k+360)%360;
  S.heading=lp(S.heading,h,.25);
  S.camHead=lp(S.camHead,camH,.3);
  S.camPitch=S.camPitch==null?camP:S.camPitch+(camP-S.camPitch)*.3;
  S.compassOn=true;
}
function bindOri(){if(oriBound)return;oriBound=true;
  if("ondeviceorientationabsolute" in window)window.addEventListener("deviceorientationabsolute",onOri);
  window.addEventListener("deviceorientation",onOri);}
async function enableCompass(){
  bindOri(); // poslucháče hneď – na Androide netreba povolenie
  try{
    if(typeof DeviceOrientationEvent!=="undefined"&&typeof DeviceOrientationEvent.requestPermission==="function"){
      const r=await DeviceOrientationEvent.requestPermission();if(r!=="granted")throw new Error("zamietnuté");
    }
    S.compassDenied=false;$("compStat").textContent="Zapnutý ✓ (ak šípka blúdi, pohni mobilom do osmičky)";$("b-comp").textContent="Zapnutý";
    return true;
  }catch(e){if(S.compassOn)return true;S.compassDenied=true;$("compStat").textContent="Kompas nie je povolený – povoľ pohyb a orientáciu v nastaveniach Safari.";return false}
}


/* ============ zdieľanie ============ */
async function share(p){
  const a=p&&p.hex?p:S.top,waved=!!(p&&p.hex);if(!a){toast("Nič na zdieľanie","Počkaj, kým niečo preletí");return}
  const m=S.meta.get(a.hex)||{},rt=routeOf(a),W=1080,H=1920,c=document.createElement("canvas");c.width=W;c.height=H;const x=c.getContext("2d");
  try{await document.fonts.ready}catch(e){}
  const g=x.createLinearGradient(0,0,W,H);g.addColorStop(0,"#0d1430");g.addColorStop(.55,"#1b2a6b");g.addColorStop(1,"#5a1f6b");x.fillStyle=g;x.fillRect(0,0,W,H);
  const rg=x.createRadialGradient(W*.8,H*.2,0,W*.8,H*.2,700);rg.addColorStop(0,"rgba(109,255,199,.35)");rg.addColorStop(1,"rgba(109,255,199,0)");x.fillStyle=rg;x.fillRect(0,0,W,H);
  for(let i=0;i<120;i++){x.fillStyle=`rgba(255,255,255,${Math.random()*.7})`;x.beginPath();x.arc(Math.random()*W,Math.random()*H*.6,Math.random()*2.2,0,7);x.fill()}
  x.textAlign="left";x.fillStyle="#97a3c7";x.font="600 38px Inter, sans-serif";x.fillText((S.vych?"TERAZ NAD MNU ĽECI":"PRÁVE NADO MNOU LETÍ"),90,300);
  x.fillStyle="#fff";let fs=150;const call=titleOf(a);x.font="900 "+fs+"px Unbounded, sans-serif";while(x.measureText(call).width>W-180&&fs>60){fs-=10;x.font="900 "+fs+"px Unbounded, sans-serif"}x.fillText(call,90,470);
  x.fillStyle="#dfe6ff";x.font="500 46px Inter, sans-serif";x.fillText(typeName(a,m),90,550);
  const al=airlineOf(a)||(rt&&rt.airline&&rt.airline.name)||"";if(al){x.fillStyle="#97a3c7";x.fillText(al,90,615)}
  let y=760;
  if(rt&&rt.origin&&rt.destination){
    x.fillStyle="rgba(0,0,0,.3)";rr(x,90,y-110,W-180,260,40);x.fill();
    x.fillStyle="#fff";x.font="800 110px Unbounded, sans-serif";x.fillText(rt.origin.iata_code||"?",140,y+30);x.textAlign="right";x.fillText(rt.destination.iata_code||"?",W-140,y+30);
    x.font="500 34px Inter, sans-serif";x.fillStyle="#97a3c7";x.fillText(clip(x,citySk(rt.destination.municipality||""),360),W-140,y+95);x.textAlign="left";x.fillText(clip(x,citySk(rt.origin.municipality||""),360),140,y+95);
    x.textAlign="center";x.font="70px sans-serif";x.fillText("✈️",W/2,y+20);x.textAlign="left";y+=230;
  }
  const stats=[[a.alt!=null?nf(a.alt)+" m":"—",altCompare(a.alt)],[a.spd!=null?nf(a.spd)+" km/h":"—",spdCompare(a.spd)],[nf(a.dist/1000,1)+" km","odo mňa"],[nf(Math.max(0,a.el))+"°","nad obzorom"]];
  stats.forEach((s,i)=>{const cx=90+(i%2)*((W-200)/2+20),cy=y+Math.floor(i/2)*195;x.fillStyle="rgba(255,255,255,.07)";rr(x,cx,cy,(W-200)/2,175,32);x.fill();
    x.fillStyle="#fff";x.font="800 56px Unbounded, sans-serif";x.fillText(s[0],cx+36,cy+82);x.fillStyle="#97a3c7";x.font="500 30px Inter, sans-serif";x.fillText(clip(x,s[1],(W-200)/2-60),cx+36,cy+134)});
  y=y+410;
  x.fillStyle="rgba(255,79,216,.2)";rr(x,90,y,W-180,170,36);x.fill();
  x.fillStyle="#fff";x.font="600 40px Inter, sans-serif";wrapText(x,quip(a,m),130,y+72,W-260,54,2);
  x.fillStyle="#6dffc7";x.font="900 56px Unbounded, sans-serif";x.textAlign="center";x.fillText(t("title"),W/2,H-300);
  x.fillStyle="#97a3c7";x.font="500 36px Inter, sans-serif";x.fillText(APP_HOST,W/2,H-250);x.font="500 24px Inter, sans-serif";x.fillStyle="rgba(151,163,199,.8)";x.fillText("Dáta: adsb.lol (ODbL 1.0) · nie sme spojení s aerolinkami",W/2,H-205);
  x.fillStyle="#fff";x.font="500 30px Inter, sans-serif";x.textAlign="right";x.fillStyle="#97a3c7";x.fillText(new Date().toLocaleString("sk-SK",{day:"numeric",month:"numeric",hour:"2-digit",minute:"2-digit"}),W-90,300);
  c.toBlob(async blob=>{
    const file=new File([blob],"co-to-leti.png",{type:"image/png"});
    const txt=(waved?"Práve som zamával(a) lietadlu ":"Práve nado mnou letí ")+titleOf(a)+" ✈️ A čo letí nad tebou? "+planeLink(a)+TAGS;ev("share");
    try{if(navigator.canShare&&navigator.canShare({files:[file]})){await navigator.share({files:[file],text:txt});return}}catch(e){if(e.name==="AbortError")return}
    shareBlob(blob,"co-to-leti.png",txt);
  },"image/png");
}
function rr(x,a,b,w,h,r){x.beginPath();x.moveTo(a+r,b);x.arcTo(a+w,b,a+w,b+h,r);x.arcTo(a+w,b+h,a,b+h,r);x.arcTo(a,b+h,a,b,r);x.arcTo(a,b,a+w,b,r);x.closePath()}
function clip(x,s,w){s=String(s);while(s.length>1&&x.measureText(s).width>w)s=s.slice(0,-2)+"…";return s}
function wrapText(x,s,a,b,w,lh,max){
  const lines=[];let line="";
  for(const wd of String(s).split(" ")){const tst=line?line+" "+wd:wd;if(x.measureText(tst).width>w&&line){lines.push(line);line=wd}else line=tst}
  if(line)lines.push(line);
  if(lines.length>max){lines.length=max;lines[max-1]+="…"}
  lines.forEach((l,i)=>x.fillText(clip(x,l,w),a,b+i*lh));
}


/* ============ poloha ============ */
let watchId=null,gpsGeneration=0,gpsSampleTime=0,gpsHiddenAt=0,gpsAskedAt=0;
function startGps(){
  const cityFallback=S.manual?S.pos:null;
  S.manual=false;S.gpsValid=false;
  if(!("geolocation" in navigator)){err("Prehliadač nepodporuje polohu. Zadaj ju ručne v Nastaveniach.");return}
  setStatus("Hľadám polohu…",false);gpsAskedAt=Date.now();
  const generation=++gpsGeneration;
  const accept=(position,first)=>{
    if(S.manual||generation!==gpsGeneration)return;
    const at=Number(position.timestamp)||Date.now();
    if(at<gpsSampleTime)return;
    gpsSampleTime=at;
    S.gpsValid=Date.now()-at<=120e3;
    gotPos(position,first);
  };
  const fail=error=>{if(generation!==gpsGeneration)return;
    if(cityFallback&&error.code===1&&S.pos===cityFallback){
      S.manual=true;S.pos=cityFallback;S.gpsErr={code:1,t:Date.now()};
      LS.set("ctl_manual",true);showFirstWaveResult("GPS je vypnuté. Naďalej pozeráš oblohu nad vybraným mestom.","notice");
      tick(true);return;
    }
    posErr(error);
  };
  if(watchId!=null){navigator.geolocation.clearWatch(watchId);watchId=null}
  // iPhone z plochy (iOS 26): dve súbežné žiadosti o polohu vedú k zamietnutiu – sledovanie spustíme až po prvej úspešnej polohe
  const watch=()=>{if(generation!==gpsGeneration||watchId!=null)return;watchId=navigator.geolocation.watchPosition(position=>accept(position,!S.pos||!S.raw.length),fail,
    {enableHighAccuracy:true,maximumAge:15000,timeout:30000})};
  navigator.geolocation.getCurrentPosition(position=>{accept(position,true);watch()},error=>{fail(error);if(error.code!==1)watch()},{enableHighAccuracy:false,maximumAge:S.pos?60000:600000,timeout:15000});
}
document.addEventListener("visibilitychange",()=>{
  if(document.hidden){gpsHiddenAt=Date.now();return}
  if(watchId!=null&&!S.manual&&gpsHiddenAt&&Date.now()-gpsHiddenAt>120e3)startGps();
});
// v173: pred mávnutím počkaj chvíľu na čerstvú GPS (iPhone po návrate z pozadia ju chvíľu nemá)
function gpsFresh(){return !S.manual&&!!S.gpsValid&&Date.now()-gpsSampleTime<=120e3}
async function gpsWaitFresh(ms){
  if(S.manual||gpsFresh())return gpsFresh();
  if(watchId==null)startGps();
  const end=Date.now()+ms;
  while(Date.now()<end&&!gpsFresh()&&!S.manual)await new Promise(r=>setTimeout(r,250));
  return gpsFresh();
}
function gotPos(p,first){
  S.gpsErr=null;LS.set("ctl_manual",false);
  ev("gps_ok");
  betaStep("gps");
  const before=S.pos&&radarPositionKey(S.pos);
  S.pos={lat:p.coords.latitude,lon:p.coords.longitude,alt:p.coords.altitude||0};LS.set("ctl_pos",S.pos);showPos();
  $("posBtns").style.display="none";err("");
  if(!S.raw.length){$("h-type").textContent="Poloha OK ✓ Hľadám lietadlá…";setStatus("Načítavam lietadlá…",false)}
  if(first||before!==radarPositionKey(S.pos))fetchPlanes();
}
function posErr(e){
  if(S.manual)return;
  if(e.code===1){S.gpsValid=false;ev("gps_deny")}
  S.gpsErr={code:e.code,t:Date.now()};
  if(S.raw.length&&e.code!==1)return;
  $("posBtns").style.display="flex";
  if(!S.raw.length)$("h-type").textContent="Vyber miesto pre živý radar";
  if(e.code===1&&!S.raw.length){heroCities();$("err").innerHTML=gpsHelpHTML();$("heroErr").insertAdjacentHTML("beforeend",gpsHelpHTML());setStatus("Chýba poloha",false);$("b-man").className="solid";$("b-pos").className="ghost";return}
  err(e.code===1?"Poloha je zablokovaná – návod je nižšie."
    :e.code===3?"Poloha sa ešte hľadá – si vnútri? Skúšam znova, alebo vyber mesto.":"Polohu sa nepodarilo zistiť. Skontroluj, či máš zapnutú polohu v mobile.");
  setStatus("Chýba poloha",false);
}
// návod na povolenie polohy podľa zariadenia + diagnostika (kamarát pošle screenshot)
function gpsHelpHTML(){
  const ios=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1);
  const home=matchMedia("(display-mode: standalone)").matches||navigator.standalone===true;
  const iosV=(navigator.userAgent.match(/OS (\d+)[_.](\d+)/)||[]).slice(1).join(".");
  const steps=ios?`<ol style="margin:6px 0 0;padding-left:20px">
    <li>Nastavenia → Súkromie a bezpečnosť → <b>Polohové služby</b> → zapnuté</li>
    <li>V tom istom zozname nájdi <b>Webové stránky Safari</b> (Safari Websites) → <b>Pri používaní</b> a zapni <b>Presnú polohu</b></li>
    <li>Nastavenia → Aplikácie → Safari → <b>Poloha</b> → „Opýtať sa“ alebo „Povoliť“</li>
    <li>Appku úplne zavri (potiahni ju hore z prepínača appiek) a otvor znova</li></ol>
    ${home?`<p style="margin:8px 0 0">Ak to z plochy stále nejde: niektoré verzie iOS majú chybu, kvôli ktorej appka pridaná na plochu nedostane polohu, hoci v Safari ide. Otvor appku <b>priamo v Safari</b> (rovnaká zbierka sa prenesie cez Ja → Prenos zbierky), alebo vyber mesto ručne nižšie.</p>`:""}`
    :`Android: ťukni na zámok vedľa adresy → Povolenia → Poloha → Povoliť. Potom stránku obnov.`;
  const app=inApp?`<p style="margin:0 0 8px">📱 Si v prehliadači inej aplikácie, poloha v ňom často nefunguje. Ťukni na <b>⋯</b> v rohu a vyber <b>Otvoriť v prehliadači</b>.</p>`:"";
  return `<details open><summary>Ako povoliť polohu?</summary>${app}${steps}<small style="display:block;opacity:.6;margin-top:6px">diagnostika: ${ios?"iOS "+esc(iosV):"iné"} · ${home?"z plochy":"prehliadač"} · kód ${S.gpsErr?S.gpsErr.code:"–"}</small></details>`}
function showPos(){if(S.pos){$("posTxt").textContent=(S.manual?"ručne · ":"GPS · ")+S.pos.lat.toFixed(3)+", "+S.pos.lon.toFixed(3);$("mlat").placeholder=S.pos.lat.toFixed(4);$("mlon").placeholder=S.pos.lon.toFixed(4)}}


/* ============ navigácia a ovládanie ============ */
function setView(v){
  if(v==="ar"){openAR();return}
  const prev=S.view;S.scroll=S.scroll||{};if(prev&&prev!==v)S.scroll[prev]=scrollY;
  if(prev==="journal"&&v!=="journal")logRememberPosition();
  S.view=v;
  document.querySelectorAll("nav button").forEach(b=>{b.classList.toggle("on",b.dataset.v===v);b.setAttribute("aria-current",b.dataset.v===v?"page":"false")});
  ["now","journal","col"].forEach(k=>$("v-"+k).classList.toggle("on",k===v));
  if(v==="col")renderCol();
  if(v==="journal")renderJournal({preserve:prev==="journal"});
  HOOKS.view.forEach(f=>{try{f(v)}catch(e){softFail("hook",e)}});
  // každá záložka si pamätá, kde si skončil; opakované ťuknutie = hore
  window.scrollTo({top:prev===v?0:(S.scroll[v]||0)});
  if(v==="journal"&&prev!==v)logRestorePosition();
  if(v==="now")requestAnimationFrame(skySize);
}
document.querySelectorAll("nav button").forEach(b=>b.onclick=()=>{haptic(8);if(document.startViewTransition&&S.view!==b.dataset.v&&!(typeof RM==="function"&&RM()))document.startViewTransition(()=>setView(b.dataset.v));else setView(b.dataset.v)});
$("b-ar").onclick=()=>{haptic(10);$("ar").returnFocus=$("b-ar");openAR()};$("arClose").onclick=()=>closeAR();
$("b-share").onclick=share;
$("shareClose").onclick=()=>{
  $("shareM").classList.remove("on");
  $("shareVid").pause();
  if(typeof releaseSharePreview==="function")releaseSharePreview();
};
function syncToggles(){$("t-voice").classList.toggle("on",S.voice);$("t-vib").classList.toggle("on",S.vib);$("t-vych").classList.toggle("on",S.vych);$("b-voice").textContent="Hlasové ohlásenia";$("b-voice").setAttribute("aria-pressed",String(S.voice))}
// prepínače hlásia stav čítačkám (VoiceOver)
new MutationObserver(ms=>ms.forEach(m=>{const t=m.target;if(t.classList&&t.classList.contains("tog"))t.setAttribute("aria-checked",String(t.classList.contains("on")))})).observe(document.body,{subtree:true,attributes:true,attributeFilter:["class"]});
document.querySelectorAll(".tog").forEach(t=>t.setAttribute("aria-checked",String(t.classList.contains("on"))));
function toggleVoice(){S.voice=!S.voice;LS.set("ctl_voice",S.voice);syncToggles();if(S.voice){S.announced.clear();voiceSay(S.vych?"Hlas zapnuti. Ňič ci ňeujďe.":"Hlas zapnutý. Nič ti neujde.");setTimeout(()=>S.voice&&!document.hidden&&S.top&&announce(S.top),2500)}else try{speechSynthesis.cancel()}catch(e){}}
$("b-voice").onclick=toggleVoice;$("t-voice").onclick=toggleVoice;
$("t-vib").onclick=()=>{S.vib=!S.vib;LS.set("ctl_vib",S.vib);syncToggles();if(S.vib)haptic(80)};
$("t-vych").onclick=()=>{S.vych=!S.vych;LS.set("ctl_vych",S.vych);syncToggles();applyTexts();renderHeroStatic(S.top);if(S.vych)toast("Východniarsky mód","Šicko po našemu 🥟")};
$("b-comp").onclick=enableCompass;
$("compass").onclick=()=>{if(S.heading==null)enableCompass()};
// rovnaký okruh radaru pre všetkých (46 km): mávať sa dá len tomu, čo je naozaj nad tebou
$("radius").value="25";LS.set("ctl_radius",25);$("radius").onchange=()=>{LS.set("ctl_radius",+$("radius").value);fetchPlanes(true)};
function setManual(la,lo,name){$("radarGpsNotice").textContent="";S.manual=true;S.gpsValid=false;gpsGeneration++;gpsSampleTime=0;ev("manual");if(watchId!=null){navigator.geolocation.clearWatch(watchId);watchId=null}S.pos={lat:la,lon:lo,alt:0};LS.set("ctl_pos",S.pos);LS.set("ctl_manual",true);err("");showPos();$("posBtns").style.display="none";fetchPlanes(true)}
$("mset").onclick=()=>{
  const la=parseFloat(($("mlat").value||"").replace(",",".")),lo=parseFloat(($("mlon").value||"").replace(",","."));
  if(isNaN(la)||isNaN(lo)||Math.abs(la)>90||Math.abs(lo)>180){err("Zadaj platné súradnice, napr. 48.1486 a 17.1077.");return}
  setManual(la,lo);
};
$("mgps").onclick=()=>{err("");$("placeGps").click()};
let resetArm=0;
$("b-reset").onclick=async()=>{if(Date.now()-resetArm<3000){if(!(await kidPinOk("vymazanie lokálnej zbierky")))return;withCollectionStorage(()=>{
  const empty={hex:{},types:{},pts:0,ach:{},n:0},raw=JSON.stringify(empty);
  const writes=[["ctl_col",raw],["ctl_season",null]];
  if(LS.get("ctl_account_rev",0))writes.push(["ctl_account_pause","true"]);
  storageBatch(writes);
  LSP.delete("ctl_col");COL=empty;collectionRaw=raw;collectionBase=empty;
  renderCol();$("b-reset").textContent="Vymazané";toast("Lokálna zbierka vymazaná","Overené kartičky sa pri najbližšej synchronizácii zobrazia znova");
}).catch(()=>toast("Zbierka sa nedala vymazať","Obnov stránku a skús znova."))}else{resetArm=Date.now();$("b-reset").textContent="Naozaj? Ťukni znova"}};
// N8: keď je poloha zamietnutá, prehliadač sa už nepýta – ukážeme rovno návod
function gpsHelpShow(){const box=$("heroErr");box.innerHTML=gpsHelpHTML();box.style.display="";box.scrollIntoView({block:"center",behavior:RM()?"auto":"smooth"});box.querySelector("summary")?.focus({preventScroll:true})}
$("b-pos").onclick=()=>{if(S.gpsErr?.code===1&&!S.gpsValid){gpsHelpShow();$("placeGps").click();return}err("");$("placeGps").click()};
$("b-man").onclick=()=>{showCities(true)};
$("sky").addEventListener("click",skyTap);
// potiahnutie prstom po radare vyberá najbližšie lietadlo pod prstom (vibrácia pri každej zmene)
{let down=null;const cv=$("sky");
  cv.addEventListener("pointerdown",e=>{down={x:e.clientX,y:e.clientY,moved:false}});
  cv.addEventListener("pointermove",e=>{if(!down)return;if(!down.moved&&Math.hypot(e.clientX-down.x,e.clientY-down.y)<10)return;down.moved=true;SKY.fan=null;
    const r=cv.getBoundingClientRect(),p=skyHit(e.clientX-r.left,e.clientY-r.top,80);if(p&&p.hex!==S.pick){SKY.fx={x:p.x,y:p.y,t:performance.now()};skySelect(p.hex,true);haptic(8)}});
  const up=()=>{if(down&&down.moved){SKY.dragT=performance.now();haptic(12)}down=null};
  cv.addEventListener("pointerup",up);cv.addEventListener("pointercancel",()=>{down=null})}

/* ============ onboarding ============ */
const CITIES=[["Bratislava",48.1486,17.1077],["Košice",48.7164,21.2611],["Prešov",48.9984,21.2339],["Žilina",49.2231,18.7394],["Banská Bystrica",48.7363,19.1462],["Nitra",48.3061,18.0764],["Trnava",48.3774,17.5872],["Trenčín",48.8945,18.0444],["Poprad",49.0598,20.2976],["Martin",49.0636,18.9214],["Praha",50.0755,14.4378],["Viedeň",48.2082,16.3738]];
// N9: hľadanie medzi všetkými mestami a obcami, ktoré appka pozná
function cityFind(n){return CITIES.find(x=>x[0]===n)||(typeof TOWNS!=="undefined"?TOWNS.find(x=>x[0]===n):null)}
function cityNorm(v){return String(v||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim()}
function cityMatches(q){
  const n=cityNorm(q);if(!n)return CITIES;
  const all=[...CITIES,...(typeof TOWNS!=="undefined"?TOWNS:[]).filter(t=>!CITIES.some(c=>c[0]===t[0]))];
  return all.filter(c=>cityNorm(c[0]).includes(n)).sort((a,b)=>(cityNorm(b[0]).startsWith(n)?1:0)-(cityNorm(a[0]).startsWith(n)?1:0)).slice(0,12);
}
function citySearchHTML(id){return `<input class="cityQ" id="${id}" type="search" enterkeyhint="search" autocomplete="off" placeholder="🔍 Hľadať mesto alebo obec" aria-label="Hľadať mesto alebo obec">`}
function cityButtons(list,current){return list.length?list.map(c=>`<button type="button" data-c="${esc(c[0])}"${current!==undefined?` aria-pressed="${c[0]===current}"`:""}>${esc(c[0])}</button>`).join(""):'<p class="lookSub">Také mesto nepoznám. Skús väčšie mesto v okolí.</p>'}
function citySearchBind(input,box,current){if(!input)return;input.value="";input.oninput=()=>{box.innerHTML=cityButtons(cityMatches(input.value),current)}}
function showCities(onb){
  const box=onb&&$("onb").style.display!=="none"?$("cities"):null;
  if(!box){heroCities();return}
  box.innerHTML=cityButtons(CITIES);
  const q=$("citiesQ");q.hidden=false;citySearchBind(q,box);
  box.classList.add("on");$("noGps").setAttribute("aria-expanded","true");box.querySelector("button")?.focus({preventScroll:true});
}
$("cities").onclick=e=>{const b=e.target.closest("button");if(!b)return;const c=cityFind(b.dataset.c);if(!c)return;closeOnb();ev("onboard");setManual(c[1],c[2],c[0])};
$("noGps").onclick=()=>showCities(true);
// 🎁 uvítací darček pre toho, kto prišiel cez pozvánku kamaráta: bežná kartička 🤝 (celá bude jeho, keď jej typu zamává)
function welcomeGift(){if(!LS.get("ctl_ref","")||LS.get("ctl_welcome",0)||(typeof KID==="function"&&KID()))return;LS.set("ctl_welcome",1);
  const pool=["A320","B738","A21N","A319","B38M","E190"].filter(k=>!(COL.types[k]&&COL.types[k].n)),k=pool[Math.floor(Math.random()*pool.length)];if(!k)return;
  COL.types[k]=COL.types[k]||{n:0,r:typeTier(k),name:catGuess(k).name,first:Date.now()};COL.types[k].gift={from:"kamarát (uvítanie)",t:Date.now()};LS.set("ctl_col",COL);
  setTimeout(()=>toast("🎁 Uvítací darček od kamaráta","Kartička "+catGuess(k).name+" 🤝 – keď takému lietadlu zamávaš, bude celá tvoja"),5000)}
function closeOnb(){
  const onb=$("onb");
  LS.set("ctl_kid",$("onbKid").checked);LS.set("ctl_onb",1);
  // N1/K2: kto prešiel úvodom a neťukol „Mám účet“, je nový hráč – pri prvom mávnutí sa už nepýtame
  if(!$("accountOnboarding").hidden||$("onbKid").checked)LS.set("ctl_account_guest",true);
  onbStop();kidApply();onbDone();setTimeout(welcomeGift,1000);
  onb.classList.remove("active");onb.classList.add("hide");onb.inert=true;
  focusHome();
  setTimeout(()=>{onb.style.display="none";scheduleNicknamePrompt()},460);
  verifyPlayerOnResume();
  try{actx=actx||new (window.AudioContext||window.webkitAudioContext)()}catch(e){}
  bindOri();
}
// 📍 pred systémovou otázkou na polohu krátko vysvetliť, načo je (štatistiky: väčšina hráčov polohu odmietla)
async function gpsPermission(){try{if(navigator.permissions){const p=await Promise.race([navigator.permissions.query({name:"geolocation"}),new Promise(r=>setTimeout(()=>r(null),800))]);if(p&&p.state)return p.state}}catch(e){}return "unknown"}
async function locStart(){
  if(S.pos&&!S.manual){startGps();fetchPlanes(true);return}
  const st=await gpsPermission();
  if(st==="granted"){startGps();return}
  if(st==="denied"){posErr({code:1});return}
  $("locM").returnFocus=$("statusPill");$("locM").classList.add("on");
}
$("go").onclick=()=>{closeOnb();ev("onboard");LS.set("ctl_manual",false);locStart()};
$("locYes").onclick=()=>{$("locM").classList.remove("on");haptic(10);startGps()};
$("locCity").onclick=()=>{$("locM").classList.remove("on");$("statusPill").onclick();toast("📍 Vyber mesto","Kedykoľvek neskôr môžeš zapnúť polohu ťuknutím na pilulku hore")};
// kompas sa pýta až keď ho treba (ťuk na kompas / Nájdi) – nie dva systémové dialógy po sebe
/* 📍 zmena miesta jedným ťukom na pilulku hore */
$("statusPill").onclick=()=>{
  haptic(10);const current=S.manual&&S.pos?townOf(S.pos):"";
  $("placeCities").innerHTML=cityButtons(CITIES,current);citySearchBind($("placeQ"),$("placeCities"),current);
  $("placeM").returnFocus=$("statusPill");$("placeM").classList.add("on");
};
$("placeClose").onclick=()=>closeModal($("placeM"));
$("placeCities").onclick=e=>{const b=e.target.closest("button");if(!b)return;const c=cityFind(b.dataset.c);if(!c)return;closeModal($("placeM"));setManual(c[1],c[2],c[0])};
let placeGpsPending=false;
$("placeGps").onclick=async()=>{
  if(placeGpsPending)return;placeGpsPending=true;
  try{
    closeModal($("placeM"));
    if(await gpsPermission()==="denied"){
      S.gpsErr={code:1,t:Date.now()};
      $("radarGpsNotice").textContent=S.manual?"GPS je vypnuté. Zostávaš v režime mesta.":"GPS je vypnuté. Povoľ polohu v nastaveniach alebo vyber mesto.";
      renderRadarAvailability();return;
    }
    $("radarGpsNotice").textContent="";
    startGps();
  }finally{placeGpsPending=false}
};
function openCollectionSection(id){
  setView("col");
  const section=$(id);
  section.open=true;
  section.querySelector("summary")?.focus({preventScroll:true});
  section.scrollIntoView({behavior:RM()?"auto":"smooth",block:"start"});
}
$("streakChip").onclick=()=>openCollectionSection("dailyBox");
/* 🚚 sťahovanie appky na cotoleti.app (v167): stará adresa (GitHub Pages, workers.dev) ponúkne presun.
   Zbierka sa prenesie jednorazovým kódom na pozadí (hráč žiadny kód nevidí). Na iPhone najprv e-mailová záloha,
   lebo appka na ploche má vlastné úložisko – v nej sa hráč prihlási e-mailom. */
const MOVE_FROM=["slovakiana.github.io","cotoleti-app.radovan-kudela.workers.dev"],MOVE_TO="https://cotoleti.app/";
const moveIOS=()=>/iPhone|iPod|iPad/.test(UA)||isIPad;
const moveLinked=()=>!!LS.get("ctl_account_rev",0);
const moveEmail=()=>!LS.get("ctl_kid",false)&&typeof accountRollout!=="undefined"&&accountRollout==="public"&&typeof openAccountDialog==="function";
async function moveCheck(force){
  const moved=LS.get("ctl_moved",0);
  if(!MOVE_FROM.includes(location.hostname)||(!force&&!moved&&LS.get("ctl_moveLater",0)>Date.now()))return;
  const m=$("moveM");if(!m||m.classList.contains("on")||document.querySelector(".modal.on, dialog[open]"))return;
  const ok=await new Promise(res=>{const im=new Image();im.onload=()=>res(im.naturalWidth>0);im.onerror=()=>res(false);im.src=MOVE_TO+"icons/icon-192.png?m="+Date.now()});
  if(!ok)return;
  const ios=moveIOS(),needMail=ios&&COL.n&&moveEmail()&&!moveLinked();
  $("moveT").textContent=moved?"Táto ikona je stará":"Appka sa presťahovala";$("moveLater").hidden=!!moved;
  $("moveTxt").innerHTML=moved?"Tvoja zbierka už je na <b>cotoleti.app</b>.<br>1. Ťukni na tlačidlo nižšie"+(ios?" a adresu otvor v <b>Safari</b>":"")+".<br>2. Pridaj si appku na plochu.<br>3. Túto starú ikonu na ploche podrž a zmaž."+(ios?"<br>V novej appke sa prihlás: ⚙️ → Účet → Mám účet.":"")
    :!COL.n?"Otvor appku na novej adrese a pridaj si ju na plochu namiesto tejto."
    :needMail?`Najprv si zbierku (${nf(COL.n)} ${pl(COL.n,"stretnutie","stretnutia","stretnutí")}) zabezpeč e-mailom. Potom novú adresu otvor v Safari, pridaj na plochu a prihlás sa: ⚙️ → Účet → Mám účet.`
    :`Tvoju zbierku (${nf(COL.n)} ${pl(COL.n,"stretnutie","stretnutia","stretnutí")}) prenesieme jedným ťuknutím. Potom si novú adresu pridaj na plochu namiesto tejto.`+(ios&&moveLinked()?" V appke na ploche sa prihlás e-mailom: ⚙️ → Účet → Mám účet.":"");
  $("moveGo").textContent=moved||!COL.n?"🚚 Otvoriť cotoleti.app":needMail?"🔒 Zabezpečiť zbierku e-mailom":"🚚 Presťahovať sa aj so zbierkou";
  $("moveGo").disabled=false;
  m.classList.add("on");
}
async function moveNow(){
  const m=$("moveM");
  if(LS.get("ctl_moved",0)||!COL.n){location.href=MOVE_TO;return}
  if(moveIOS()&&moveEmail()&&!moveLinked()){m.classList.remove("on");openAccountDialog("link");
    const d=$("accountDialog");d&&d.addEventListener("close",()=>setTimeout(()=>moveCheck(true),600),{once:true});return}
  $("moveGo").disabled=true;
  try{
    if(!lsFlush())throw Error("storage");
    const data={};for(const key of Object.keys(XKEYS)){const v=localStorage.getItem(key);if(v!==null)data[key]=v}
    const r=await apiPost("/api/xfer",{data:JSON.stringify(data)}),j=await r.json();
    if(!r.ok||!j.code)throw Error("code");
    LS.set("ctl_moved",Date.now());lsFlush();
    location.href=MOVE_TO+"#presun="+j.code;
  }catch(e){$("moveGo").disabled=false;toast("Presun sa nepodaril","Skontroluj pripojenie a skús znova o chvíľu.")}
}
$("moveGo").onclick=moveNow;
$("moveLater").onclick=()=>{LS.set("ctl_moveLater",Date.now()+864e5);$("moveM").classList.remove("on")};
// nová adresa: prevezmi zbierku z odkazu #presun=KÓD
{const mv=/^#presun=([A-Z0-9]{8})$/.exec(location.hash);if(mv){history.replaceState(null,"",location.pathname);LS.set("ctl_onb",1);try{localStorage.setItem("ctl_moveIn","1")}catch(e){}setTimeout(()=>xferClaim(mv[1]),1200)}}
setTimeout(moveCheck,4000);

async function boot(){
  SKY.cv=$("sky");SKY.c=SKY.cv.getContext("2d");skySize();addEventListener("resize",()=>skySize());skyWatchLayout();skyFrame();
  paintSky();
  let state="prompt";
  // iOS (appka z plochy) vie dotaz na povolenie nechať visieť – bez limitu by sa úvod ani radar nikdy neukázali
  // úplne nový hráč na povolenie nečaká – uvítanie ho nepotrebuje
  try{if(LS.get("ctl_onb",0)&&navigator.permissions){const p=await Promise.race([navigator.permissions.query({name:"geolocation"}),new Promise(r=>setTimeout(()=>r(null),1200))]);if(p&&p.state)state=p.state}}catch(e){}
  const manual=LS.get("ctl_manual",false)&&S.pos;
  if(manual){S.manual=true;showPos();fetchPlanes(true);bindOri()}
  else if(LS.get("ctl_onb",0)&&state==="granted"){startGps();if(S.pos)fetchPlanes(true);bindOri()}
  else if(LS.get("ctl_onb",0)&&S.pos){startGps();fetchPlanes(true);bindOri()}
  // vracajúci sa hráč bez polohy: krátka voľba miesta namiesto celého úvodu
  else if(LS.get("ctl_onb",0)&&state==="prompt"){setTimeout(()=>{$("locM").classList.add("on")},400)}
  else if(LS.get("ctl_onb",0)){setTimeout(()=>{$("statusPill").onclick();toast("📍 Kde si?","Zapni GPS alebo vyber mesto")},400)}
  else{$("onb").style.display="flex";onbModal()}
}

/* ============ 🤔 Tipovačka „Kam letí?“ ============ */
const GPOOL=["Londýn","Paríž","Rím","Antalya","Istanbul","Dubaj","Barcelona","Madrid","Amsterdam","Frankfurt","Mníchov","Viedeň","Varšava","Atény","Miláno","Kodaň","Štokholm","Dublin","Lisabon","Tel Aviv","Káhira","Hurghada","Larnaka","Bukurešť","Sofia","Belehrad","Moskva","Kyjev","Doha","Málaga","Mallorca","Tenerife","Helsinki","Oslo","Zürich","Brusel","Praha","Budapešť","Krakov","Neapol","Benátky","Split","New York","Bangkok"];
S.guess=LS.get("ctl_guess",true);const guessReady=()=>COL.n>=3;let GUESSED=LS.get("ctl_guessed",{});
function guessUI(a,rt){
  const box=$("guess");
  if(!S.guess||!guessReady()||!rt||GUESSED[a.hex]||LS.get("ctl_reveal",false)){box.classList.remove("on");return}
  const right=citySk(rt.destination.municipality||rt.destination.name);if(!right){box.classList.remove("on");return}
  const h=hash(a.hex),pool=GPOOL.filter(c=>c!==right),opts=[right,pool[h%pool.length],pool[(h>>>7)%pool.length]===pool[h%pool.length]?pool[(h+3)%pool.length]:pool[(h>>>7)%pool.length]];
  const sh=opts.map((c,i)=>({c,k:hash(a.hex+c)})).sort((x,y)=>x.k-y.k).map(x=>x.c);
  $("h-call").textContent="Kam letí? 🤔";$("h-quip").textContent="";
  $("gOpts").innerHTML=sh.map(c=>`<button data-c="${esc(c)}">${esc(c)}</button>`).join("");
  box.classList.add("on");box.dataset.hex=a.hex;box.dataset.right=right;
}
function guessDone(hex){GUESSED[hex]=Date.now();const ks=Object.keys(GUESSED);if(ks.length>300)ks.slice(0,ks.length-300).forEach(k=>delete GUESSED[k]);LS.set("ctl_guessed",GUESSED);$("guess").classList.remove("on");if(S.top)renderHeroStatic(S.top)}
$("gOpts").onclick=e=>{
  const b=e.target.closest("button");if(!b)return;const box=$("guess"),hx=box.dataset.hex;
  // v235: jedna odpoveď na lietadlo – opakované ťuknutie už nepridá body ani sériu
  if(!hx||GUESSED[hx]||LS.get("ctl_guessed",{})[hx]||!box.classList.contains("on"))return;
  GUESSED[hx]=Date.now();$("gOpts").querySelectorAll("button").forEach(x=>x.disabled=true);
  const ok=b.dataset.c===box.dataset.right;
  if(ok){if(typeof SFX!=="undefined")SFX.play("right");const st=(LS.get("ctl_gstreak",0)|0)+1;LS.set("ctl_gstreak",st);const gd=LS.get("ctl_gday",{d:"",n:0});if(gd.d!==dayKey()){gd.d=dayKey();gd.n=0}const gp=gd.n<5?2+(st>=3?1:0):0;gd.n++;LS.set("ctl_gday",gd);COL.pts+=gp;LS.set("ctl_col",COL);toast(gp?"🎯 Trafené! +"+gp+" body":"🎯 Trafené!",st>1?"Séria "+st+" za sebou 🔥":"Cieľ: "+box.dataset.right,"#6dffc7");haptic([20,40,20]);confetti(st>=3?60:25);ping("u");if(st>=5)grantAch("oracle")}
  else{LS.set("ctl_gstreak",0);toast("😅 Vedľa!","Cieľ: "+box.dataset.right);haptic(60);if(typeof SFX!=="undefined")SFX.play("wrong")}
  guessDone(box.dataset.hex);
};
$("gSkip").onclick=()=>guessDone($("guess").dataset.hex);
ACH.push({id:"oracle",i:"🔮",n:"Jasnovidec (5×)",h:"5× za sebou správne uhádni, kam lietadlo letí",pr:()=>[LS.get("ctl_gstreak",0)|0,5],c:()=>false});
$("t-guess").classList.toggle("on",S.guess);
$("t-guess").onclick=()=>{S.guess=!S.guess;LS.set("ctl_guess",S.guess);$("t-guess").classList.toggle("on",S.guess);if(S.top)renderHeroStatic(S.top)};

/* ============ 🔒 súkromie a zmazanie údajov ============ */
const openPriv=e=>{
  if(e){e.preventDefault();$("privM").returnFocus=e.currentTarget}
  $("privM").classList.add("on");
};
$("b-privacy").onclick=openPriv;$("f-privacy").onclick=openPriv;$("onb-privacy").onclick=openPriv;$("privClose").onclick=()=>$("privM").classList.remove("on");
// 🧪 testovacia verzia: nenápadný štítok v hlavičke a odkaz v pätičke (v175); kontakt je v okne Súkromie
const openBeta=e=>{if(e){e.preventDefault();$("betaM").returnFocus=e.currentTarget}$("betaM").classList.add("on")};
$("betaTag").onclick=openBeta;$("f-beta").onclick=openBeta;$("betaClose").onclick=()=>$("betaM").classList.remove("on");
$("betaContact").onclick=()=>{$("betaM").classList.remove("on");openPriv()};
$("b-support-id").onclick=async()=>{
  const b=$("b-support-id"),input=$("supportId"),status=$("supportIdStatus");
  if(!input.hidden){input.hidden=true;input.value="";b.setAttribute("aria-expanded","false");b.textContent="Zobraziť ID";return}
  b.disabled=true;const id=SOC.cid,profile=profState().cur;status.textContent="Overujem účet…";
  try{
    await ensureTok();
    if(id!==SOC.cid||profile!==profState().cur||!storageCurrent()||!SOC.authVerified||!PID){status.textContent="ID sa nepodarilo overiť. Skús to po pripojení.";return}
    input.value=PID;input.hidden=false;b.setAttribute("aria-expanded","true");b.textContent="Skryť ID";
    status.textContent="ID môžeš označiť a skopírovať.";input.focus();input.select();
  }finally{b.disabled=false}
};
const FORGET_INTENTS="ctl_forget_intents";
let forgetBusy=false,forgetOwner=null;
function forgetJSON(value,fallback){try{return value==null?fallback:JSON.parse(value)}catch{return fallback}}
function forgetWrites(keys,read,id,profile,names){
  const writes=new Map(), slots=new Set();
  for(const slot of ["A","B","C"]){
    if(forgetJSON(read("ctl_p"+slot+":ctl_cid"),"")===id)slots.add(slot);
  }
  const guardian=new Set(["ctl_kid","ctl_kpin","ctl_needPin"]);
  const accountKeys=new Set([...PKEYS,"ctl_moveIn","ctl_moved","ctl_ref","ctl_backupNudge","ctl_backupT","ctl_edHint",
    "ctl_first","ctl_lastDay","ctl_visits","ctl_tomorrowSeen","ctl_inviteNudge","ctl_weekNudge",
    "ctl_pos","nm_pos","ctl_manual","ctl_lastSky","ctl_flights","ctl_skyLog","ctl_skylock","ctl_ev","ctl_use"]);
  for(const key of keys){
    if([STORAGE_JOURNAL,STORAGE_VERSION,FORGET_INTENTS,"ctl_profs","ctl_reset_epoch","ctl_cid","ctl_tok","ctl_tok0"].includes(key))continue;
    const slot=/^ctl_p([A-C]):(.+)$/.exec(key), field=slot?slot[2]:key;
    if(!guardian.has(field)&&(slot?slots.has(slot[1]):accountKeys.has(field)))writes.set(key,null);
  }
  const n={...names};
  for(const slot of slots)delete n[slot];
  const savedActive=forgetJSON(read("ctl_p"+profile+":ctl_cid"),"");
  if(!savedActive||savedActive===id)delete n[profile];
  writes.set("ctl_profs",JSON.stringify({cur:profile,n}));
  // A retry can still identify its source profile if a local write fails earlier.
  for(const key of ["ctl_tok","ctl_tok0","ctl_cid"])if(keys.includes(key))writes.set(key,null);
  return writes;
}
function forgetIntents(){
  const raw=forgetJSON(localStorage.getItem(FORGET_INTENTS),{});
  return raw&&typeof raw==="object"&&!Array.isArray(raw)?raw:{};
}
function writeForgetIntents(intents){
  if(Object.keys(intents).length)localStorage.setItem(FORGET_INTENTS,JSON.stringify(intents));
  else localStorage.removeItem(FORGET_INTENTS);
}
async function clearForgetPushIdentity(id){
  // The registration's push endpoint can also be used by a sibling profile.
  // Remove only this identity, not the shared browser subscription.
  if(typeof caches==="undefined"||!(await caches.has("ctl-id")))return;
  const cache=await caches.open("ctl-id"), value=await cache.match("/__id");
  if(value&&(await value.json()).cid===id&&!(await cache.delete("/__id")))throw Error("push_storage");
}
$("b-forget").onclick=()=>{
  const dialog=$("forgetDialog");if(dialog.open)return;
  const state=profState();
  forgetOwner={id:SOC.cid,profile:state.cur};
  $("forgetProfile").textContent=state.n[state.cur]||"Aktívny profil";
  $("forgetText").value="";$("forgetStatus").textContent="";
  try{if(forgetIntents()[forgetOwner.id])$("forgetStatus").textContent="Predošlý výmaz ešte nie je dokončený. Zopakuj potvrdenie v tomto profile."}catch{}
  $("forgetConfirm").disabled=true;dialog.showModal();
};
$("forgetText").oninput=()=>{$("forgetConfirm").disabled=forgetBusy||$("forgetText").value.trim().toLocaleUpperCase("sk")!=="ZMAZAŤ"};
$("forgetCancel").onclick=()=>{if(!forgetBusy)$("forgetDialog").close()};
$("forgetDialog").addEventListener("cancel",e=>{if(forgetBusy)e.preventDefault()});
$("forgetDialog").addEventListener("close",()=>{forgetOwner=null;$("forgetText").value=""});
$("forgetConfirm").onclick=async()=>{
  if(forgetBusy||$("forgetConfirm").disabled||!forgetOwner)return;
  if(!(await kidPinOk("zmazanie účtu")))return;
  const {id,profile}=forgetOwner,status=$("forgetStatus");
  const current=()=>storageCurrent()&&SOC.cid===id&&LS.get("ctl_cid","")===id&&profState().cur===profile;
  forgetBusy=true;$("forgetConfirm").disabled=true;$("forgetCancel").disabled=true;$("forgetText").disabled=true;
  status.textContent="Mažem účet. Nezatváraj appku…";
  let serverDone=false;
  try{
    if(!current()||!SOC.api)throw Error("profile");
    serverDone=forgetIntents()[id]==="server";
    const tok=serverDone?"":LS.get("ctl_tok0","")||LS.get("ctl_tok","")||await ensureTok();
    if(!serverDone){
      if(!tok||!current())throw Error("identity");
      await withCollectionStorage(()=>{
        if(!current())throw Error("profile_changed");
        const intents=forgetIntents();intents[id]="pending";writeForgetIntents(intents);
      });
      // Reuse the same credential, including after reload and normal login saying "moved".
      const r=await apiRequest(SOC.api+"/api/forget",{method:"POST",headers:{"Content-Type":"text/plain"},
        cache:"no-store",body:JSON.stringify({id,tok})},12000,true);
      if(!r.ok||!r.data?.ok)throw Error(r.status===401?"identity":"unconfirmed");
      serverDone=true;
    }
    await withCollectionStorage(async()=>{
      if(!current())throw Error("profile_changed");
      const intents=forgetIntents();intents[id]="server";writeForgetIntents(intents);
      await clearForgetPushIdentity(id);
      if(!current())throw Error("profile_changed");
      const writes=forgetWrites(Object.keys(localStorage),k=>localStorage.getItem(k),id,profile,profState().n);
      // Announce the change to other tabs, without duplicating a potentially full collection in a rollback record.
      storageBatch(new Map());LSP.clear();
      writeStorageEntries(writes);
      delete intents[id];writeForgetIntents(intents);LS.set=()=>{};SOC.moved=true;
    });
    status.textContent="Účet je odstránený z hry a údaje tohto profilu sú zmazané v tomto prehliadači.";
    setTimeout(()=>location.reload(),900);
  }catch(error){
    status.textContent=serverDone?"Účet je odstránený zo servera. Miestne údaje sa nepodarilo dočistiť. Skús znova v tom istom profile.":
      error.message==="identity"?"Neviem potvrdiť tento účet. Na zariadení, kde je účet aktuálne prihlásený, skús zmazanie znova.":
      "Výmaz sa nepodarilo potvrdiť. Skontroluj internet a skús znova v tom istom profile.";
    forgetBusy=false;$("forgetCancel").disabled=false;$("forgetText").disabled=false;$("forgetText").oninput();
  }
};

/* ============ 🌙 nočný režim ============ */
function nightApply(){
  const m=LS.get("ctl_night","auto"),dark=typeof SPACE!=="undefined"&&S.pos?SPACE.sunAlt()<-8:false;
  const mode=m==="auto"?(dark?"warm":"off"):m;
  document.body.classList.toggle("n-warm",mode==="warm");document.body.classList.toggle("n-red",mode==="red");
}
$("nightSel").value=LS.get("ctl_night","auto");
$("nightSel").onchange=()=>{LS.set("ctl_night",$("nightSel").value);nightApply();haptic(6)};
setInterval(()=>{if(!document.hidden)nightApply()},60000);setTimeout(nightApply,3000);
const openFriends=()=>{if(/tim=|vyzva=/.test(location.hash))$("friendsBox").open=true};
openFriends();addEventListener("hashchange",openFriends);

/* A/B meranie je vypnuté; povolené udalosti sa ukladajú ako denné súčty. */
// PM-02: anonymný lievik – každý krok raz za zariadenie, server ráta len súčty za deň (žiadne ID, žiadna poloha)
const EV_OK=new Set(["open","onboard","gps_ok","gps_deny","manual","wave1","catch1","catch5","day2","day7","install","push_ok","share","ref_join","verified","demo","tt_open","tt_wave","ttcz_open","ttcz_wave","z_open","z_wave"]);
function ev(step){
  try{if(ROBOT||!EV_OK.has(step))return;const done=LS.get("ctl_ev",{});if(done[step])return;done[step]=1;LS.set("ctl_ev",done);
    if(step==="wave1"&&LS.get("ctl_src",""))ev(LS.get("ctl_src","")+"_wave");
    fetch(DEFAULT_PROXY+"/api/ev",{method:"POST",headers:{"Content-Type":"text/plain"},body:JSON.stringify({step}),keepalive:true}).catch(()=>{})}catch(e){}
}
function betaStep(step){if(step==="verified")ev("verified")}
// Anonymné počítadlá používania: každá funkcia najviac raz za zariadenie a deň; server ukladá len denné súčty
// (bez ID hráča, IP adresy a polohy). Denný „active“ nesie aj typ zariadenia, spôsob spustenia a verziu appky.
const JOURNAL_USE_KEYS=["journal_first_empty","journal_first_filled","journal_history_seen","journal_list_entry","journal_pass_seen","journal_pass_open","journal_preview_ready","journal_map_failed"];
const RADAR_VIEW_CODES=["location","gps","city","ready","quiet","stale","unavailable"];
const RADAR_OUTCOME_CODES=["verified","pending","low","gps","stale","other"];
const RADAR_FIRST_KEYS=RADAR_VIEW_CODES.map(k=>"radar_first_"+k);
const RADAR_USE_KEYS=[...RADAR_FIRST_KEYS,"radar_opportunity","radar_attempt","radar_attempt_after_opportunity",...RADAR_OUTCOME_CODES.map(k=>"radar_result_"+k)];
const HANGAR_FIRST_KEYS=["hangar_first_empty","hangar_first_owned"];
const HANGAR_USE_KEYS=[...HANGAR_FIRST_KEYS,"hangar_album_seen","hangar_album_detail","hangar_feature_seen","hangar_feature_detail","hangar_vault_entry_seen","hangar_vault_open","hangar_vault_cards_seen","hangar_vault_detail","hangar_reveal_offer","hangar_reveal_art","hangar_pin_seen","hangar_pin_saved"];
const COLLECTOR_USE_KEYS=["collector_obtained","collector_revealed","collector_delayed_open","collector_hunt_seen","collector_hunt_chosen","collector_form_seen","collector_form_completed"];
const USE_OK=new Set(["active","v_now","v_journal","v_col","league","national_atlas","competition_seen","league_open","year_open","league_loaded","atlas_open","atlas_loaded","radar_ready","radar_eligible","ar","sound","record","wave","share","card","track","gift","wrapped","pass","recap_seen","recap_wave","recap_share","recap_off","recap_push","week_seen","rival_ok","rank_day","rank_types","rank_fame","entry","tripshare","ask_seen","ask_share",...JOURNAL_USE_KEYS,...RADAR_USE_KEYS,...HANGAR_USE_KEYS,...COLLECTOR_USE_KEYS]);
const usageDate=new Intl.DateTimeFormat("sv-SE",{timeZone:"Europe/Bratislava",year:"numeric",month:"2-digit",day:"2-digit"});
function useMark(k,after="",unless=[]){
  try{
    if(ROBOT||!USE_OK.has(k))return;
    const td=usageDate.format(new Date()),last=LS.get("ctl_use",null);
    const u=last?.d===td&&last.s&&typeof last.s==="object"&&!Array.isArray(last.s)?last:{d:td,s:{}};
    if(u.s[k]||(after&&!u.s[after])||unless.some(other=>u.s[other]))return;
    u.s[k]=1;
    LS.set("ctl_use",u);
    // Pri nedostupnom úložisku neposielame párované udalosti bez lokálneho odlíšenia.
    if(JOURNAL_USE_KEYS.includes(k)||RADAR_USE_KEYS.includes(k)||HANGAR_USE_KEYS.includes(k)||COLLECTOR_USE_KEYS.includes(k)){
      const saved=LS.get("ctl_use",null);
      if(saved?.d!==td||!saved.s?.[k])return;
    }
    const b={step:"u:"+k};
    if(k==="active"){
      const ua=navigator.userAgent||"";
      b.p=/iPhone|iPad|iPod/.test(ua)||(/Macintosh/.test(ua)&&navigator.maxTouchPoints>1)?"ios":/Android/.test(ua)?"android":"other";
      b.m=matchMedia("(display-mode: standalone)").matches||navigator.standalone?"pwa":"web";
      b.v=(document.querySelector('script[src*="core.js"]')?.getAttribute("src")||"").match(/v=(\d+)/)?.[1]||"";
      b.l=typeof I18N!=="undefined"&&I18N.lang==="cs"?"cs":"sk";
    }
    // v228: ako rýchlo sa appka spustila a ukázala radar (len pásmo sekúnd, anonymne)
    if(k==="radar_ready"){
      const bk=ms=>ms<1000?"1":ms<2000?"2":ms<4000?"4":ms<8000?"8":"9";
      if(typeof BOOT_MS==="number")b.b=bk(BOOT_MS);
      const now=typeof performance!=="undefined"?performance.now():1e9;if(now<60000)b.r=bk(now);
    }
    fetch(DEFAULT_PROXY+"/api/ev",{method:"POST",headers:{"Content-Type":"text/plain"},body:JSON.stringify(b),keepalive:true}).catch(()=>{});
  }catch(e){}
}
// Dvojice sa viažu iba miestne v rovnaký kalendárny deň; na server ide iba meno udalosti.
const journalUseVisible=()=>S.view==="journal"&&!document.hidden;
function journalUseView(hasHistory){
  if(!journalUseVisible()||typeof hasHistory!=="boolean")return;
  useMark(hasHistory?"journal_first_filled":"journal_first_empty","",["journal_first_empty","journal_first_filled"]);
  if(hasHistory)useMark("journal_history_seen");
}
function journalUseEntryFromList(){if(journalUseVisible())useMark("journal_list_entry","journal_history_seen")}
function journalUsePassSeen(){if(journalUseVisible())useMark("journal_pass_seen")}
function journalUsePassFromShortcut(){if(journalUseVisible())useMark("journal_pass_open","journal_pass_seen")}
function journalUsePreviewReady(){if(journalUseVisible())useMark("journal_preview_ready")}
function journalUseMapFailure(){if(journalUseVisible())useMark("journal_map_failed")}
// Jeden prvý stav, príležitosť a oddelené výsledky za bratislavský deň.
const radarUseVisible=()=>!ROBOT&&!document.hidden&&S.view==="now"&&!!LS.get("ctl_onb",0);
function radarUseView(code,hasOpportunity){
  if(!radarUseVisible()||!RADAR_VIEW_CODES.includes(code))return;
  // v225: GPS po otvorení appky chvíľu trvá – prvý stav „čaká na GPS“ rátame až po 8 s
  // v231: aj po návrate z pozadia (appka sa neotvára nanovo) – počíta sa od poslednej žiadosti o polohu
  if(code==="gps"&&((typeof performance!=="undefined"&&performance.now()<8000)||(typeof gpsAskedAt!=="undefined"&&Date.now()-gpsAskedAt<8000)))return;
  useMark("radar_first_"+code,"",RADAR_FIRST_KEYS);
  if(code==="ready"&&hasOpportunity===true)useMark("radar_opportunity");
}
function radarUseAttempt(){
  if(!radarUseVisible())return "";
  useMark("radar_attempt");
  useMark("radar_attempt_after_opportunity","radar_opportunity");
  return usageDate.format(new Date());
}
function radarUseOutcome(code,attemptDay){
  // Platí aj po prepnutí záložky počas požiadavky, ale nikdy nie na ďalší deň.
  if(!RADAR_OUTCOME_CODES.includes(code)||!attemptDay||attemptDay!==usageDate.format(new Date()))return;
  useMark("radar_result_"+code,"radar_attempt");
  if(code==="verified")useMark("recap_wave","recap_seen");
}
// Meno udalosti je jediné, čo odchádza. Viditeľnosť a nadväznosť ostávajú na zariadení.
const HANGAR_USE_EXPOSURES=new Set([...HANGAR_FIRST_KEYS,"hangar_album_seen","hangar_feature_seen","hangar_vault_entry_seen","hangar_vault_cards_seen","hangar_reveal_offer","hangar_pin_seen"]);
const HANGAR_USE_PAIRS=Object.freeze({
  album:["hangar_album_detail","hangar_album_seen"],
  feature:["hangar_feature_detail","hangar_feature_seen"],
  vault:["hangar_vault_detail","hangar_vault_cards_seen"],
  vaultShortcut:["hangar_vault_open","hangar_vault_entry_seen"],
  premiumReveal:["hangar_reveal_art","hangar_reveal_offer"],
  pin:["hangar_pin_saved","hangar_pin_seen"]
});
const hangarUseVisible=()=>S.view==="col"&&!document.hidden;
const hangarUseContext=k=>!document.hidden&&(k==="hangar_reveal_offer"?S.view==="now":k==="hangar_pin_seen"||S.view==="col");
function hangarUseExposure(k){
  if(HANGAR_USE_EXPOSURES.has(k)&&hangarUseContext(k))useMark(k,"",HANGAR_FIRST_KEYS.includes(k)?HANGAR_FIRST_KEYS:[]);
}
function hangarUseResult(kind){
  const pair=Object.hasOwn(HANGAR_USE_PAIRS,kind)&&HANGAR_USE_PAIRS[kind];
  if(pair&&(kind==="pin"||hangarUseContext(pair[1])))useMark(...pair);
}
const hangarUseObservers=new WeakMap();
function hangarUseObserve(root){
  if(!root||typeof IntersectionObserver!=="function")return;
  hangarUseObservers.get(root)?.disconnect();
  const targets=root.querySelectorAll("[data-hangar-use]");
  if(!targets.length)return;
  // Len skratky a prvá viditeľná kartička, nie každý záznam veľkého albumu.
  const observer=new IntersectionObserver(entries=>{
    for(const entry of entries){
      const target=entry.target;
      if(entry.isIntersecting&&entry.intersectionRatio>=.5&&root.contains(target))hangarUseExposure(target.dataset.hangarUse);
    }
  },{threshold:.5});
  hangarUseObservers.set(root,observer);
  for(const target of targets)observer.observe(target);
}
function hangarUseClicked(node,kind,event){
  if(!event?.isTrusted||!Object.hasOwn(HANGAR_USE_PAIRS,kind)||!hangarUseContext(HANGAR_USE_PAIRS[kind][1]))return false;
  const r=node.getBoundingClientRect();
  if(Math.min(innerWidth,r.right)<=Math.max(0,r.left)||Math.min(innerHeight,r.bottom)<=Math.max(0,r.top))return false;
  // K stlačeniu môže prísť pred callbackom pozorovateľa alebo na ďalšej karte v mriežke.
  hangarUseExposure(HANGAR_USE_PAIRS[kind][1]);
  return true;
}
// Získať a odhaliť sa páruje iba v rovnaký miestny deň; dátum a identita kartičky neodchádzajú.
function collectorUseAwardDay(earnedAt,now){
  return Number.isFinite(earnedAt)&&earnedAt>0&&earnedAt<=now?usageDate.format(new Date(earnedAt)):"";
}
function collectorUseObtained(earnedAt){
  const now=Date.now();
  if(collectorUseAwardDay(earnedAt,now)===usageDate.format(new Date(now)))useMark("collector_obtained");
}
function collectorUseRevealed(earnedAt){
  if(document.hidden)return;
  const now=Date.now(), earned=collectorUseAwardDay(earnedAt,now);
  if(!earned)return;
  if(earned===usageDate.format(new Date(now)))useMark("collector_revealed","collector_obtained");
  else useMark("collector_delayed_open");
}
function collectorUseHuntOpportunity(){if(!document.hidden)useMark("collector_hunt_seen")}
function collectorUseHuntChosen(){if(!document.hidden)useMark("collector_hunt_chosen","collector_hunt_seen")}
function collectorUseFormOpportunity(){if(!document.hidden)useMark("collector_form_seen")}
function collectorUseFormCompleted(){useMark("collector_form_completed","collector_form_seen")}
const collectorUseObservers=new WeakMap();
function collectorUseObserve(root){
  if(!root||typeof IntersectionObserver!=="function")return;
  collectorUseObservers.get(root)?.disconnect();
  const targets=root.querySelectorAll("[data-collector-use]");
  if(!targets.length)return;
  const observer=new IntersectionObserver(entries=>{
    for(const entry of entries){
      const target=entry.target;
      if(!entry.isIntersecting||entry.intersectionRatio<.5||!root.contains(target))continue;
      if(target.dataset.collectorUse==="hunt")collectorUseHuntOpportunity();
      if(target.dataset.collectorUse==="form")collectorUseFormOpportunity();
    }
  },{threshold:.5});
  collectorUseObservers.set(root,observer);
  for(const target of targets)observer.observe(target);
}
HOOKS.view.push(v=>useMark("v_"+v));
if(typeof IntersectionObserver==="function"){
  const shortcuts=$("compRow"), io=new IntersectionObserver(entries=>{
    if(S.view==="col"&&!document.hidden&&entries.some(e=>e.isIntersecting&&e.intersectionRatio>=0.5))useMark("competition_seen");
  },{threshold:0.5});
  io.observe(shortcuts);
}
// Raz za viditeľný radarový stav a deň; nepárujeme to s polohou, letom ani hráčom.
let radarUseDate="",radarUseReady=false,radarUseEligible=false;
HOOKS.live.push(()=>{
  if(ROBOT||document.hidden||S.view!=="now"||!LS.get("ctl_onb",0)||!navigator.onLine||!S.pos||!S.loaded||!S.rawT||S.failN||skyStale())return;
  const today=dayKey();
  if(today!==radarUseDate){radarUseDate=today;radarUseReady=radarUseEligible=false}
  if(!radarUseReady){radarUseReady=true;useMark("radar_ready")}
  if(!radarUseEligible&&gpsFresh()&&S.list.some(firstWaveEligible)){radarUseEligible=true;useMark("radar_eligible")}
});
// návrat na 2. a 7. deň od prvého otvorenia
{const f=LS.get("ctl_first",0)||Date.now();if(!LS.get("ctl_first",0))LS.set("ctl_first",f);const days=Math.floor((Date.now()-f)/86400e3);if(days>=1)setTimeout(()=>ev("day2"),3000);if(days>=6)setTimeout(()=>ev("day7"),3500)}
const betaFirstDay="";
// kto ma pozval (odkaz ?r=)
{const r=new URLSearchParams(location.search).get("r");
  if(r&&/^[A-Za-z0-9]{16}$/.test(r)&&!LS.get("ctl_ref","")&&!LS.get("ctl_onb",0)){LS.set("ctl_ref",r);ev("ref_join")}
  // v245: pozvánka s kľúčom ponúkne aj kamarátstvo (aj hráčovi, ktorý už appku má)
  const k=new URLSearchParams(location.search).get("k");
  if(r&&/^[A-Za-z0-9]{16}$/.test(r)&&/^[A-Za-z0-9]{10}$/.test(k||"")&&r!==LS.get("ctl_pid",""))LS.set("ctl_refk",{p:r,k,t:Date.now()});
  // v239: označený odkaz z TikToku (cotoleti.app/tt, /ttcz) – len pre nových, bez ID; „-x“ = už započítaný v prehliadači TikToku
  const src=/^(tt|ttcz|z)(-x)?$/.exec(new URLSearchParams(location.search).get("s")||"");
  if(src&&!LS.get("ctl_onb",0)&&!LS.get("ctl_src","")){LS.set("ctl_src",src[1]);if(!src[2])ev(src[1]+"_open")}
  if(r||src)try{history.replaceState(null,"",location.pathname+location.hash)}catch(e){}}
ev("open");useMark("active");
betaStep("open");
if(betaFirstDay&&new Date().toLocaleDateString("sv-SE",{timeZone:"Europe/Bratislava"})>betaFirstDay)betaStep("return");
// N10: po aspoň 3 dňoch pauzy krátke privítanie – rekord série, zmeškané okienka, čo nové
function welcomeBack(days){setTimeout(()=>welcomeBackShow(days),3500)}
function welcomeBackShow(days){
  if(!LS.get("ctl_onb",0)||!COL.n)return;
  const D=LS.get("ctl_daily",{})||{},best=Math.max(D.best|0,D.streak|0),bits=[];
  if(best>=2)bits.push("Tvoj rekord série je "+best+" "+pl(best,"deň","dni","dní")+". Začni novú ešte dnes.");
  else bits.push("Pozri hore, čo nad tebou letí.");
  if(typeof adventOn==="function"&&adventOn()){const A=LS.get("ctl_advent",{})||{},t=adventDay();let miss=0;for(let d=1;d<=t;d++)if(!A[d])miss++;
    if(miss>1)bits.push("Po dnešnom mávnutí môžeš otvoriť až "+miss+" adventných okienok.")}
  if(!$("newsChip")?.hidden)bits.push("Novinky nájdeš hore pri zvončeku.");
  toast("👋 Vitaj späť po "+days+" dňoch!",bits.join(" "));
}
{const last=LS.get("ctl_lastDay",""),td=new Date().toLocaleDateString("sv-SE");if(last&&last!==td){ev("day2");
  const gap=Math.round((new Date(td+"T12:00:00")-new Date(last+"T12:00:00"))/864e5);if(gap>=3)welcomeBack(gap);const gs=Object.values(COL.types).filter(v=>v.gift&&!v.n),g=gs.find(v=>!/uvítanie/.test(v.gift.from))||gs[0];if(g)setTimeout(()=>toast("🤝 Čaká na teba "+g.name,"Od: "+g.gift.from+" – zamávaj takému lietadlu a kartička bude celá tvoja"),7000)}LS.set("ctl_lastDay",td)}
if(matchMedia("(display-mode: standalone)").matches||navigator.standalone)ev("install");
HOOKS.caught.push(()=>{ev("catch1");if(COL.n>=5)ev("catch5")});
// pamätaj si údaje natrvalo (Safari inak po 7 dňoch nečinnosti maže)
try{navigator.storage&&navigator.storage.persist&&navigator.storage.persist()}catch(e){}

/* ============ 📱 iPhone a prehliadače v appkách ============ */
const UA=navigator.userAgent,isIPad=/Macintosh/.test(UA)&&navigator.maxTouchPoints>1;
// Niektoré iOS in-app prehliadače neuvádzajú názov hostiteľskej appky v User-Agent;
// ak ho nevieme spoľahlivo určiť, neoznačujeme Safari/Chrome omylom ako WhatsApp.
function embeddedBrowserName(ua,ref=""){
  ua=String(ua||"");
  if(/WhatsApp|WhatsApp\/|\bWAWebView\b/i.test(ua)||/^(https?:\/\/)?(l\.)?whatsapp\.com\//i.test(ref))return "WhatsApp";
  if(/FBAN|FBAV|Messenger|Instagram|musical_ly|Bytedance|TikTok|Snapchat|Line\//i.test(ua))return "aplikácia";
  return "";
}
const embeddedBrowser=embeddedBrowserName(UA,document.referrer);
const inApp=!!embeddedBrowser; // spätná kompatibilita pre inštaláciu na plochu a darčeky
function inAppBar(){
  if(typeof accountRollout!=="undefined"&&accountRollout!=="off")return;
  if(!LS.get("ctl_onb",0))return; // v239: v úvode je návod priamo na obrazovke (inAppGuide)
  if(!embeddedBrowser||LS.get("ctl_inappX",false)||document.querySelector(".inappBar"))return;
  const b=document.createElement("section");b.className="inappBar glass";b.setAttribute("role","region");
  b.setAttribute("aria-label","Otvoriť v bežnom prehliadači");
  b.innerHTML=`<b>🔐 Ochráň si zbierku</b><span>Odkaz si otvoril v ${embeddedBrowser==="WhatsApp"?"WhatsAppe":"inej aplikácii"}. V jej prehliadači môže vzniknúť iný hráčsky účet.</span><span><strong>Skopíruj odkaz, otvor Safari alebo Chrome a vlož ho do adresného riadka.</strong> Ďalej používaj stále ten istý prehliadač.</span><div class="inappActions"><button type="button" class="inappCopy">📋 Kopírovať odkaz</button><button type="button" class="inappClose" aria-label="Zavrieť upozornenie">✕</button></div>`;
  b.querySelector(".inappCopy").onclick=async()=>{
    const url=new URL(location.href);
    // Pozvánka je po načítaní uložená v tomto prehliadači. Pri prechode ju prenes v odkaze.
    const referral=LS.get("ctl_ref","");
    if(!LS.get("ctl_onb",0)&&/^[A-Za-z0-9]{16}$/.test(referral)){url.searchParams.set("r",referral);const f=LS.get("ctl_refk",null);if(f&&f.p===referral)url.searchParams.set("k",f.k)}
    try{await navigator.clipboard.writeText(url.href);b.querySelector(".inappCopy").textContent="✅ Skopírované – otvor Safari/Chrome"}
    catch(e){const c=b.querySelector(".inappCopy");c.textContent="Odkaz: "+url;c.style.overflowWrap="anywhere"}
  };
  b.querySelector(".inappClose").onclick=()=>{LS.set("ctl_inappX",true);b.remove()};
  document.body.appendChild(b);
}
// Upozorniť už pri prvom otvorení, nie až po prvom mávnutí a vytvorení zbierky.
setTimeout(inAppBar,350);

// obrazovka nezhasne počas AR a spoločného momentu
const WAKE={l:null,want:false,generation:0,pending:null};
async function wakeOn(){
  WAKE.want=true;
  const generation=WAKE.generation;
  if(!navigator.wakeLock||WAKE.l||WAKE.pending===generation||document.hidden)return;
  WAKE.pending=generation;
  try{
    const lock=await navigator.wakeLock.request("screen");
    if(!WAKE.want||document.hidden||generation!==WAKE.generation){await lock.release();return}
    WAKE.l=lock;
    lock.addEventListener("release",()=>{if(WAKE.l===lock)WAKE.l=null});
  }catch(e){}
  finally{if(WAKE.pending===generation)WAKE.pending=null}
}
function wakeOff(){
  WAKE.want=false;WAKE.generation++;
  const lock=WAKE.l;WAKE.l=null;
  if(lock)Promise.resolve(lock.release()).catch(()=>{});
}
document.addEventListener("visibilitychange",()=>{if(!document.hidden&&WAKE.want)wakeOn()});

/* ============ 🔁 prenos zbierky jednorazovým kódom (platí 10 min, starý mobil stratí prístup) ============ */
const XKEYS={ctl_col:"object",ctl_collectorHunt:"string",ctl_nick:"string",ctl_daily:"object",ctl_log:"object",
  ctl_waveN:"number",ctl_gstreak:"number",ctl_team:"object",ctl_track:"object",ctl_season:"object",
  ctl_streakp:"boolean",ctl_kid:"boolean",ctl_kpin:"string",ctl_adopt:"string",ctl_seen:"object",
  ctl_seenT:"object",ctl_watchT:"object",ctl_wrSeen:"string",ctl_waved:"object",
  ctl_account_rev:"number",ctl_account_guest:"boolean"};
const TRANSFER_STAGE="ctl_transfer_pending";
let transferBusy=false;
async function xferMake(){
  if(typeof apiPost!=="function")return;
  if(!lsFlush()){toast("Zbierka sa zatiaľ neuložila","Uvoľni miesto a vytvor kód znova.");return}
  const data={};
  for(const key of Object.keys(XKEYS)){
    const value=localStorage.getItem(key);
    if(value!==null)data[key]=value;
  }
  try{
    const r=await apiPost("/api/xfer",{data:JSON.stringify(data)}),j=await r.json();
    if(!r.ok||!j.code){
      toast("Kód sa nepodarilo vytvoriť",r.status===413?"Zbierka prekročila limit prenosu.":r.status===429?"Limit prenosov. Skús neskôr.":"Skús o chvíľu");return;
    }
    $("xCode").textContent=j.code.slice(0,4)+" "+j.code.slice(4);$("xM").classList.add("on");
  }catch(e){toast("Prenos potrebuje pripojenie","Skús vytvoriť kód znova.")}
}
function transferEntries(raw){
  const data=JSON.parse(raw||"{}");
  if(!data||typeof data!=="object"||Array.isArray(data))throw Error("transfer_data");
  const entries=new Map();
  for(const [key,type] of Object.entries(XKEYS)){
    if(typeof data[key]!=="string")continue;
    try{
      const value=JSON.parse(data[key]);
      if(typeof value===type&&value!==null)entries.set(key,data[key]);
    }catch(e){}
  }
  const col=JSON.parse(entries.get("ctl_col")||"null");
  // Starší prázdny profil nemusel mať uložený žiaden stav zbierky.
  if(entries.has("ctl_col")&&(!col?.types||Array.isArray(col.types)||!col.hex||!col.ach||!Number.isFinite(col.pts)))throw Error("transfer_data");
  return entries;
}
async function requestTransfer(path,body){
  const response=await apiRequest(DEFAULT_PROXY+path,{method:"POST",headers:{"Content-Type":"text/plain"},body:JSON.stringify(body)},30000);
  if(response.status===404)throw Error("transfer_code");
  if(response.status===409)throw Error("transfer_conflict");
  if(!response.ok)throw Error("transfer_net");
  return response.json();
}
function xferStatus(message=""){
  const pending=LS.get(TRANSFER_STAGE,null);
  $("b-claim").textContent=pending?"Dokončiť prenos":"Mám kód";
  $("xferStatus").textContent=message||(pending?"Prenos je rozpracovaný. Dá sa dokončiť aj po obnovení stránky.":"");
  $("xferStatus").hidden=!$("xferStatus").textContent;
  // kódy na prenos nahradil e-mail (v167); riadok sa ukáže deťom (nemajú e-mail) a pri rozpracovanom prenose
  $("xferRow").hidden=!pending&&!message&&!LS.get("ctl_kid",!LS.get("ctl_onb",0));
}
async function xferClaim(given){
  if(transferBusy||!storageCurrent())return;
  transferBusy=true;$("b-claim").disabled=true;
  let stage=LS.get(TRANSFER_STAGE,null);
  try{
    if(!stage){
      const code=(typeof given==="string"?given:prompt("Zadaj 8-miestny kód z druhého mobilu:")||"").toUpperCase().replace(/[^A-Z0-9]/g,"");
      if(code.length!==8)return;
      // pri sťahovaní na novú adresu sa netreba pýtať, ak je tu ešte prázdna zbierka
      if((typeof given!=="string"||COL.n>0)&&!confirm(typeof given==="string"?"Prenesiem sem tvoju zbierku zo starej adresy appky. Súčasná zbierka na tejto adrese sa nahradí. Pokračovať?":"Prenesiem sem zbierku z druhého mobilu. Súčasná zbierka v tomto profile sa nahradí. Pokračovať?"))return;
      const claim=crypto.randomUUID();
      const info=await requestTransfer("/api/xprepare",{code,claim});
      if(!info.id||!info.ticket||typeof info.data!=="string")throw Error("transfer_data");
      transferEntries(info.data);
      if(!storageCurrent()||!lsFlush())throw Error("storage_changed");
      stage={code,claim,ticket:info.ticket,id:info.id,data:info.data,owner:SOC.cid};
      // Až po tomto zápise môže server zneplatniť pôvodnú reláciu.
      localStorage.setItem(TRANSFER_STAGE,JSON.stringify(stage));
    }
    if(stage.owner!==SOC.cid)throw Error("storage_changed");
    xferStatus("Dokončujem prenos…");
    const result=await requestTransfer("/api/xfinish",{code:stage.code,claim:stage.claim,ticket:stage.ticket,id:stage.id});
    if(result.id!==stage.id||!result.tok||!result.pid||!storageCurrent())throw Error("transfer_data");
    await withCollectionStorage(()=>{
      if(!lsFlush())throw Error("storage_changed");
      const entries=transferEntries(stage.data);
      const replace=new Set([...PKEYS,...Object.keys(XKEYS)]);
      const values=new Map([...replace].map(key=>[key,entries.get(key)??null]));
      const identity={ctl_cid:result.id,ctl_tok:result.tok,ctl_tok0:result.tok,ctl_pid:result.pid,ctl_fk:result.fk||"",
        ctl_fkT:Date.now(),ctl_reset_epoch:result.epoch||0,ctl_onb:1,[TRANSFER_STAGE]:undefined};
      for(const [key,value] of Object.entries(identity))values.set(key,value===undefined?null:JSON.stringify(value));
      storageBatch(values);
      LSP.clear();LS.set=()=>{};
      location.reload();
    });
  }catch(e){
    if(e.message==="transfer_code"||e.message==="transfer_conflict"){
      if(storageCurrent()&&stage?.owner===SOC.cid)localStorage.removeItem(TRANSFER_STAGE);
      xferStatus("Kód sa nedá použiť. Skontroluj ho alebo vytvor nový na pôvodnom zariadení.");
    }else if(e.message==="transfer_net"||e.name==="AbortError"||e instanceof TypeError){
      xferStatus("Prenos sa zatiaľ nepodaril. Skús ho dokončiť po pripojení.");
    }else{
      xferStatus("Zbierka sa nedala uložiť. Uvoľni miesto a skús prenos znova.");
    }
  }finally{
    transferBusy=false;$("b-claim").disabled=false;
  }
}
$("b-transfer").onclick=async()=>{if(await kidPinOk("prenos zbierky"))xferMake()};
/* 💾 záloha zbierky do súboru (funguje aj bez servera) – rovnaké kľúče ako prenos medzi mobilmi */
function backupSave(){
  if(!lsFlush()){toast("Zbierka sa zatiaľ neuložila","Uvoľni miesto a skús znova.");return}
  const data={};for(const key of Object.keys(XKEYS)){const v=localStorage.getItem(key);if(v!==null)data[key]=v}
  const blob=new Blob([JSON.stringify({app:"cotoleti",v:1,t:Date.now(),data:JSON.stringify(data)})],{type:"application/json"});
  const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download="cotoleti-zbierka-"+dayKey()+".json";a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),5000);
  LS.set("ctl_backupT",Date.now());toast("💾 Záloha stiahnutá","Súbor si nechaj v mobile alebo pošli sebe na e-mail.");
}
async function backupLoad(file){
  if(!file||transferBusy||!storageCurrent())return;
  try{
    if(file.size>2e6)throw Error("big");
    const j=JSON.parse(await file.text());
    if(!j||j.app!=="cotoleti"||typeof j.data!=="string")throw Error("bad");
    const entries=transferEntries(j.data),col=JSON.parse(entries.get("ctl_col")||"null");
    const n=col?Object.values(col.types||{}).filter(v=>v&&v.n>0).length:0;
    if(!confirm("Obnovím zbierku zo zálohy ("+n+" "+pl(n,"kartička","kartičky","kartičiek")+"). Súčasná zbierka v tomto mobile sa nahradí. Pokračovať?"))return;
    transferBusy=true;
    await withCollectionStorage(()=>{
      if(!lsFlush())throw Error("storage_changed");
      storageBatch(new Map(Object.keys(XKEYS).map(key=>[key,entries.get(key)??null])));
      LSP.clear();LS.set=()=>{};location.reload();
    });
  }catch(e){transferBusy=false;toast("Zálohu sa nepodarilo obnoviť","Vyber súbor cotoleti-zbierka-….json zo zálohy.")}
}
$("b-backup").onclick=async()=>{if(await kidPinOk("zálohu zbierky"))backupSave()};
$("backupFile").onchange=async e=>{const f=e.target.files&&e.target.files[0];e.target.value="";if(f&&await kidPinOk("obnovu zbierky"))backupLoad(f)};
$("b-claim").onclick=async()=>{if(await kidPinOk("prenos zbierky"))xferClaim()};
$("xClose").onclick=()=>$("xM").classList.remove("on");
xferStatus();
/* návod na pridanie na plochu */
function installGuide(moved){
  const ios=/iPhone|iPod/.test(UA)||isIPad,crios=/CriOS/.test(UA);
  // v169: po presťahovaní pripomeň, že starú ikonu treba zmazať (web ju vymeniť nevie)
  $("instOld").hidden=!moved;
  $("instFine").hidden=!ios;$("instCopy").hidden=!ios; // vlastné úložisko appky na ploche má len iPhone
  $("instSteps").innerHTML=ios?`<li>Ťukni na <b>Zdieľať</b> ${crios?"(⬆️ hore vpravo)":"(⬆️ dole v strede, v novom iOS pod ⋯)"}</li><li>Posuň nižšie a vyber <b>Pridať na plochu</b></li><li>Ťukni <b>Pridať</b>. Potom otvor appku z plochy a prihlás sa: ⚙️ → <b>Účet</b> → <b>Mám účet</b>.</li>${crios?"<li>Ak ti chýba Pridať na plochu, otvor cotoleti.app v <b>Safari</b>.</li>":""}`
    :`<li>Ťukni na <b>⋮</b> vpravo hore</li><li>Vyber <b>Pridať na plochu</b> alebo <b>Inštalovať aplikáciu</b></li>`;
  $("instM").classList.add("on");
}
$("instClose").onclick=()=>$("instM").classList.remove("on");
// nová adresa po presťahovaní: hneď ponúkni ikonu na plochu
try{if(localStorage.getItem("ctl_moveIn")){localStorage.removeItem("ctl_moveIn");
  if(!(matchMedia("(display-mode: standalone)").matches||navigator.standalone))setTimeout(()=>installGuide(true),2500)}}catch(e){}
$("instCopy").onclick=()=>{$("instM").classList.remove("on");
  if(KID()||typeof openAccountDialog!=="function"||typeof accountRollout==="undefined"||accountRollout==="off")return xferMake();
  if(LS.get("ctl_account_rev",0))toast("🔒 Zbierka je už zabezpečená","V appke na ploche sa prihlás: ⚙️ → Účet → Mám účet.");else openAccountDialog("link")};
// modálne okná: zatvorenie klávesom Esc a návrat zamerania
const ACTIVE_OVERLAYS=".modal.on,[data-overlay].on,#onb.active";
const FOCUSABLE='button:not([disabled]),a[href],area[href],input:not([disabled]),select:not([disabled]),textarea:not([disabled]),video[controls],[tabindex]:not([tabindex="-1"])';
function activeOverlay(){
  let top=null,layer=-1;
  for(const panel of document.querySelectorAll(ACTIVE_OVERLAYS)){
    const z=Number(getComputedStyle(panel).zIndex)||0;
    if(z>=layer){top=panel;layer=z}
  }
  return top;
}
function closeModal(m){
  if(!m||m.id==="onb")return;
  if(m.id==="cardM"){closeCard();return}
  if(m.id==="ar"){closeAR();return}
  if(m.id==="skyHud"){skyLockClose();return}
  if(m.id==="shareM"){$("shareClose").click();return}
  if(m.id==="postM"){$("postClose").click();return}
  m.classList.remove("on");
  if(m.returnFocus?.isConnected&&m.returnFocus.getClientRects().length)m.returnFocus.focus({preventScroll:true});
  if(m.id==="cdM"&&typeof CD!=="undefined")CD=null;
}
addEventListener("keydown",e=>{
  if(e.defaultPrevented||document.querySelector("dialog[open]"))return;
  const top=activeOverlay();if(!top)return;
  if(e.key==="Escape"){e.preventDefault();closeModal(top);return}
  if(e.key!=="Tab")return;
  const f=[...top.querySelectorAll(FOCUSABLE)].filter(x=>x.offsetParent!==null&&!x.closest("[hidden],[inert]")&&getComputedStyle(x).visibility!=="hidden");
  if(!f.length)return;
  const i=f.indexOf(document.activeElement);
  if(e.shiftKey&&i<=0){e.preventDefault();f.at(-1).focus()}
  else if(!e.shiftKey&&(i===-1||i===f.length-1)){e.preventDefault();f[0].focus()}
});
{const ret=new Map();
  const mo=new MutationObserver(ms=>{
    for(const {target:el} of ms){
      const on=el.classList.contains("on");
      if(on&&!ret.has(el)){
        ret.set(el,el.returnFocus||document.activeElement);el.returnFocus=null;
        el.setAttribute("role",el.getAttribute("role")||"dialog");el.setAttribute("aria-modal","true");
        setTimeout(()=>{
          if(activeOverlay()!==el||el.contains(document.activeElement)||document.querySelector("dialog[open]"))return;
          const target=el.querySelector("[data-overlay-focus],h2,h3,.mcard")||el;
          if(!target.matches(FOCUSABLE))target.tabIndex=-1;
          target.focus({preventScroll:true});
        },60);
      }else if(!on&&ret.has(el)){
        const target=ret.get(el);ret.delete(el);
        const top=activeOverlay();
        if(target?.isConnected&&(!top||top.contains(target))&&!document.querySelector("dialog[open]"))target.focus({preventScroll:true});
      }
    }
  });
  document.querySelectorAll(".modal,[data-overlay]").forEach(el=>mo.observe(el,{attributes:true,attributeFilter:["class"]}));
}
// zatvorenie ťuknutím vedľa (na tmavé pozadie)
document.addEventListener("click",e=>{const m=e.target;if(m.classList&&m.classList.contains("modal")&&m.classList.contains("on"))closeModal(m)});
// zatvorenie potiahnutím okna nadol (za úchyt), keď je obsah na vrchu
{let y0=null,card=null,dy=0;
  document.addEventListener("touchstart",e=>{const c=e.target.closest(".modal.on .mcard");if(!c||c.scrollTop>0||e.target.closest("input,textarea,.cdPick,canvas,#mapBox,.leaflet-container")){y0=null;return}card=c;y0=e.touches[0].clientY;dy=0},{passive:true});
  document.addEventListener("touchmove",e=>{if(y0==null||!card)return;dy=e.touches[0].clientY-y0;if(dy>0&&card.scrollTop<=0){card.style.transform=`translateY(${dy*.6}px)`;card.style.transition="none"}},{passive:true});
  document.addEventListener("touchend",()=>{if(!card)return;const c=card;card=null;c.style.transition="transform .2s";if(dy>110){closeModal(c.closest(".modal"));setTimeout(()=>{c.style.transform="";c.style.transition=""},250)}else c.style.transform="";y0=null},{passive:true});}
// odznak na ikone zmizne, keď otvoríš appku
try{navigator.clearAppBadge&&navigator.clearAppBadge()}catch(e){}

/* ============ 🧒 režim pre deti do 16 rokov (bez prezývky, pošty, kamarátov a upozornení) ============ */
const KID=()=>LS.get("ctl_kid",!LS.get("ctl_onb",0));
function kidApply(){
  const k=KID();document.body.classList.toggle("kid",k);$("t-kid").classList.toggle("on",k);
  $("nickSettings").hidden=k;
  if(k&&LS.get("ctl_kid",false)===true){LS.set("ctl_nick","");$("nick").value="";$("nickDialog").close();LS.set("ctl_pushAsked",true)}
  if(typeof renderNicknameSettings==="function")renderNicknameSettings();
  if(typeof renderAccountSettings==="function")renderAccountSettings();
  if(typeof renderSpotterIdentity==="function")renderSpotterIdentity();
  // 🧒 v hlavičke vidno, ktoré dieťa práve hrá (rodinné profily)
  const pc=$("profChip");if(pc){const has=!!LS.get("ctl_profs",null)&&k;pc.hidden=!has;if(has){const P=profState();pc.textContent="🧒 "+P.n[P.cur];pc.title="Hrá "+P.n[P.cur]}}
}
let kidSyncRequest=null,kidSyncTimer,kidSyncFailures=0,kidMismatchShown=false;
function pendingKidSync(){
  const pending=LS.get("ctl_kid_pending",null);
  return typeof SOC!=="undefined"&&pending?.id===SOC.cid?pending:null;
}
function showKidSync(){
  const pending=pendingKidSync();
  const remote=typeof SOC==="undefined"?null:SOC.profileNickname;
  const mismatch=typeof remote?.kid==="boolean"&&remote.kid!==KID();
  if(mismatch&&!pending&&!kidMismatchShown&&LS.get("ctl_onb",0)){
    kidMismatchShown=true;
    toast("Detský režim potrebuje potvrdenie","Rozdiel môžeš opraviť v Nastaveniach.");
  }
  $("kidSyncNotice").hidden=!pending&&!mismatch;
  $("kidSyncRetry").disabled=!!kidSyncRequest;
  $("kidSyncStatus").textContent=pending?
    (kidSyncFailures?"Detský režim na tomto zariadení je uložený. Server ho zatiaľ nepotvrdil.":"Ukladám detský režim na server…"):
    (mismatch?"Detský režim na serveri sa líši od nastavenia v tomto zariadení.":"");
}
function syncKidMode(){
  const pending=pendingKidSync();
  if(!pending||kidSyncRequest||!LS.get("ctl_onb",0)||SOC.resetting||SOC.moved)return;
  clearTimeout(kidSyncTimer);
  kidSyncRequest=(async()=>{
    const response=await apiPost("/api/kid",{on:pending.on?1:0});
    const result=await response.json();
    if(!response.ok||result.ok!==true||Number(result.kid)!==Number(pending.on))throw Error("kid_sync");
    if(SOC.cid!==pending.id||SOC.resetting||SOC.moved)return;
    kidSyncFailures=0;
    const latest=pendingKidSync();
    if(latest?.on===pending.on){
      LS.set("ctl_kid_pending",null);
      if(SOC.profileNickname)syncNicknameProfile({...SOC.profileNickname,kid:pending.on,name:pending.on?"":SOC.profileNickname.name});
    }
  })().catch(()=>{
    if(SOC.cid!==pending.id||SOC.moved||SOC.resetting)return;
    if(++kidSyncFailures===1)toast("Detský režim čaká na synchronizáciu","Zopakovať ju môžeš v Nastaveniach.");
    kidSyncTimer=setTimeout(syncKidMode,Math.min(60000,15000*kidSyncFailures));
  }).finally(()=>{
    kidSyncRequest=null;
    showKidSync();
    const latest=pendingKidSync();
    if(latest&&latest.on!==pending.on)syncKidMode();
  });
  showKidSync();
}
function kidSet(on){
  LS.set("ctl_kid",on);
  LS.set("ctl_kid_pending",{id:SOC.cid,on});
  kidSyncFailures=0;
  kidApply();
  syncKidMode();
}
setTimeout(()=>{showKidSync();syncKidMode()},0);
addEventListener("online",syncKidMode);
document.addEventListener("visibilitychange",()=>{if(!document.hidden)syncKidMode()});
// 🔒 rodičovský PIN: chráni vypnutie detského režimu, prenos zbierky a mazanie
const pinH=p=>String(hash("cotoleti-pin:"+p));
/* 💬 vlastné okno namiesto prompt(): meno profilu a skrytý PIN (vráti text alebo null; s kid:1 vráti {v,kid}) */
function askBox(o){
  const d=$("askDialog");
  if(!d||typeof d.showModal!=="function"){const v=prompt(o.t+(o.h?"\n"+o.h:""),o.v||"");return Promise.resolve(v===null?null:o.kid?{v,kid:false}:v)}
  return new Promise(res=>{
    const inp=$("askIn"),st=$("askStatus");let done=false;
    $("askTitle").textContent=o.t;$("askHelp").textContent=o.h||"";$("askLbl").textContent=o.l||"";
    inp.value=o.v||"";inp.type=o.pin?"password":"text";inp.inputMode=o.num||o.pin?"numeric":"text";inp.maxLength=o.pin?4:o.max||20;
    inp.className=o.pin?"pin":"";inp.placeholder=o.ph||"";inp.autocomplete=o.pin?"one-time-code":"off";
    $("askKidRow").hidden=!o.kid;$("askKid").checked=false;st.textContent="";$("askOk").textContent=o.ok||"OK";
    const end=v=>{if(done)return;done=true;$("askForm").onsubmit=null;$("askNo").onclick=null;d.onclose=null;if(d.open)d.close();res(v)};
    $("askForm").onsubmit=e=>{e.preventDefault();const v=inp.value.trim(),bad=o.check?o.check(v):"";if(bad){st.textContent=bad;haptic([40,30,40]);inp.focus();return}
      end(o.kid?{v,kid:$("askKid").checked}:v)};
    $("askNo").onclick=()=>end(null);d.onclose=()=>end(null);
    d.showModal();setTimeout(()=>inp.focus(),60);
  });
}
async function kidPinSet(){if(LS.get("ctl_kpin",""))return;
  const p=await askBox({t:"🔒 Rodičovský PIN",h:"Nastav 4 číslice. Budú treba na vypnutie detského režimu, prenos a mazanie zbierky.",l:"PIN (4 číslice)",pin:1,ok:"Uložiť PIN",check:v=>/^\d{4}$/.test(v)?"":"PIN musí mať 4 číslice"});
  if(p&&/^\d{4}$/.test(p))LS.set("ctl_kpin",pinH(p));else toast("PIN nie je nastavený","Nastavíš ho pri ďalšom zapnutí detského režimu")}
async function kidPinOk(what,force=false){
  const h=LS.get("ctl_kpin","");
  if((!KID()&&!force)||!h)return true;
  const p=await askBox({t:"🔒 Len pre rodiča",h:"Na "+what+" zadaj rodičovský PIN.",l:"PIN",pin:1,ok:"Potvrdiť"});
  if(p===null)return false;
  if(pinH(String(p).trim())===h)return true;
  toast("🔒 Nesprávny PIN","Požiadaj rodiča");haptic([60,40,60]);return false;
}
async function authorizeKidDisable(){
  if(LS.get("ctl_kpin",""))return kidPinOk("vypnutie detského režimu",true);
  const a=6+Math.floor(Math.random()*7),b=13+Math.floor(Math.random()*7);
  const answer=await askBox({t:"🔒 Len pre rodiča",h:"Rodičovský PIN nie je nastavený. Koľko je "+a+" × "+b+"?",l:"Výsledok",num:1,max:4,ok:"Potvrdiť"});
  if(answer===null)return false;
  if(parseInt(answer,10)===a*b)return true;
  toast("🔒 Nesprávne","Detský režim ostáva zapnutý – požiadaj rodiča");
  return false;
}
$("t-kid").onclick=async()=>{
  if(KID()){
    if(!(await authorizeKidDisable()))return;
    kidSet(false);LS.set("ctl_kpin","");
  }else{
    kidSet(true);setTimeout(kidPinSet,300);
  }
  haptic(6);
};
$("kidSyncRetry").onclick=async()=>{
  if(pendingKidSync()){syncKidMode();return}
  if(!KID()&&!(await authorizeKidDisable()))return;
  kidSet(KID());
};
// Pred dokončením úvodu sú spoločenské funkcie skryté. Políčko vyjadruje iba uloženú voľbu.
$("onbKid").checked=LS.get("ctl_kid",false)===true;

kidApply();
$("b-mydata").onclick=async()=>{
  try{const r=await apiPost("/api/mydata",{});if(!r.ok)throw Error("export");const j=await r.json();
    const sum=`Export z tohto prehliadača môže obsahovať uloženú polohu. Uchovaj ho súkromne.\n\nNa serveri o tebe máme:\n• ${j.wavelog?j.wavelog.length:0} ${pl(j.wavelog?j.wavelog.length:0,"mávnutie","mávnutia","mávnutí")} (posledných 8 dní)\n• ${j.subs&&j.subs.length?"zapnuté upozornenia":"žiadne upozornenia"}\n• ${j.nicks&&j.nicks[0]?"prezývku „"+j.nicks[0].nick+"“":"žiadnu prezývku"}\n• ${j.kamarati||0} kamarátov\n\nStiahnuť všetko ako súbor?`;
    if(!confirm(sum))return;
    const blob=new Blob([JSON.stringify({zariadenie:Object.fromEntries(Object.keys(localStorage).filter(k=>k.startsWith("ctl_")&&!/^ctl_p[A-Z]:/.test(k)&&k!=="ctl_profs"&&!/tok|cid|fk|pin|wq|push|storage_|transfer_pending|kid_pending|forget_intents/i.test(k)).map(k=>[k,localStorage.getItem(k)])),server:j},null,1)],{type:"application/json"});
    const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download="moje-udaje-cotoleti.json";a.click();toast("📄 Údaje stiahnuté","Súbor moje-udaje-cotoleti.json");
  }catch(e){toast("Bez internetu","Skús to znova")}
};

/* onboarding: živé číslo ešte pred otázkou na polohu */
(async()=>{try{if(LS.get("ctl_onb",0))return;const r=await fetch(DEFAULT_PROXY+"/api/sky",{cache:"no-store"});const j=await r.json();
  const w=j.wavesToday||0,a=j.active||0;if(!w&&!a)return;
  $("onbLive").innerHTML=(w?`Dnes už ${zam(w)} <b>${nf(w)}</b> ${ludia(w)}`:"")+(w&&a?" · ":"")+(a?`práve sa pozerá <b>${nf(a)}</b>`:"");}catch(e){}})();
/* poloha nedostupná: hneď ponúknuť mestá (nie súradnice) */
function heroCities(){
  const box=$("heroErr");box.innerHTML=`<div style="margin:6px 0 8px">Nevadí! Vyber mesto a hneď uvidíš, čo nad ním letí 👇</div>${citySearchHTML("heroCitiesQ")}<div class="cities on" id="heroCities">${CITIES.map(c=>`<button data-c="${c[0]}">${c[0]}</button>`).join("")}</div>`;
  box.style.display="block";
  citySearchBind($("heroCitiesQ"),$("heroCities"));
  $("heroCities").onclick=e=>{const b=e.target.closest("button");if(!b)return;const c=cityFind(b.dataset.c);if(c){box.innerHTML="";setManual(c[1],c[2],c[0])}};
}

const onboardingBackground="main,nav,#top";
function onbModal(){
  $("onb").classList.add("active");
  document.querySelectorAll(onboardingBackground).forEach(el=>el.inert=true);
  if(!$("onb").contains(document.activeElement))$("onbTitle").focus();
  onbStart();onbEarly();
}
// ťuknutia a zaškrtnutia z času, keď sa appka ešte sťahovala
function onbEarly(){
  const early=window.__ctlEarly;window.__ctlEarly=null;
  document.documentElement.classList.remove("firstRun");
  if(!early)return;
  for(const [id,on] of Object.entries(early.checks)){const c=$(id);if(c&&c.checked!==on){c.checked=on;c.dispatchEvent(new Event("change",{bubbles:true}))}}
  const b=early.tap&&$(early.tap);if(b){b.removeAttribute("aria-busy");if(!b.hidden)b.click()}
}
function focusHome(){
  document.querySelectorAll(onboardingBackground).forEach(el=>el.inert=false);
  if(S.view==="now")$("statusPill").focus({preventScroll:true});
}

/* ============ ↓ potiahni nadol = nové lietadlá ============ */
{const ptr=$("ptr");let y0=null,dy=0,busyP=false;
  addEventListener("touchstart",e=>{if(S.view!=="now"||scrollY>0||activeOverlay()||document.querySelector("dialog[open]")||busyP)return;y0=e.touches[0].clientY;dy=0},{passive:true});
  addEventListener("touchmove",e=>{if(y0==null)return;dy=Math.max(0,e.touches[0].clientY-y0);ptr.style.transform=`translate(-50%,${Math.min(dy,90)-60}px)`;ptr.style.rotate=(dy*3)+"deg"},{passive:true});
  addEventListener("touchend",async()=>{if(y0==null)return;y0=null;
    if(dy>70){busyP=true;haptic(12);ptr.classList.add("spin");ptr.style.transform="translate(-50%,24px)";try{await fetchPlanes(true)}catch(e){}
      setTimeout(()=>{ptr.classList.remove("spin");ptr.style.transform="";ptr.style.rotate="";busyP=false},500)}
    else{ptr.style.transform="";ptr.style.rotate=""}},{passive:true});}

/* 👀 zazreté (bez bodov) – „Včera nad tebou“; získať sa dá len zamávaním */
function seenLog(list){
  const d=dayKey(),L=LS.get("ctl_seen",{});let ch=false;
  const t=L[d]||(L[d]={n:0,h:{},best:null,bestR:0});
  const RO={c:0,u:1,r:2,l:3};
  for(const a of list){if(!waveEl(a)||a.santa||t.h[a.hex])continue;
    if(t.n<400){t.h[a.hex]=COL.hex[a.hex]?2:1}t.n++;ch=true;
    const r=rarity(a);if(RO[r]>=t.bestR&&!a.priv){t.bestR=RO[r];t.best=titleOf(a)}}
  if(!ch)return;
  for(const k of Object.keys(L))if(k<dayAgo(3))delete L[k];
  LS.set("ctl_seen",L);
}
function seenSum(){
  const L=LS.get("ctl_seen",{}),y=L[dayAgo(1)],t=L[dayKey()];
  // ulovené dnes = aj tie, ktoré sme v zozname nezachytili (rovnaký prah 10° ako zbierka)
  const caught=(x,d)=>x?new Set([...Object.keys(x.h).filter(h=>COL.hex[h]),...Object.keys(COL.hex).filter(h=>COL.hex[h]&&SKD.format(new Date(COL.hex[h]))===d)]).size:0;
  const parts=[];
  if(t&&t.n)parts.push(`<b>Dnes nad tebou:</b> ${t.n} ✈️ · zamávané ${caught(t,dayKey())} 👋`);
  if(y&&y.n)parts.push(`<b>Včera:</b> ${y.n} ✈️ · zamávané ${caught(y,dayAgo(1))}${y.best?" · najvzácnejšie "+esc(y.best):""}`);
  return parts.length?parts.join("<br>")+'<br><small>Do zbierky pribudne každé lietadlo, ktorému zamávaš 👋</small>':"";
}

/* 🗓️ sezóny (každé 3 mesiace) – zbierka sa nikdy nemaže, len sa začína nové počítadlo */
const SEAS_REW=["+50 míľ a odznak","+120 míľ","+250 míľ a odznak"];
const SEAS=[["Zima","❄️"],["Jar","🌱"],["Leto","☀️"],["Jeseň","🍂"]];
function seasonNow(d=new Date()){
  const m=d.getMonth(),i=m===11||m<2?0:m<5?1:m<8?2:3,y=m===11?d.getFullYear()+1:d.getFullYear();
  const endM=[2,5,8,11][i],end=new Date(i===0?y:y,endM,0);
  return {k:y+"-"+i,name:SEAS[i][0]+(i===0?" "+(y-1)+"/"+String(y).slice(2):" "+y),e:SEAS[i][1],end:end.getDate()+". "+(end.getMonth()+1)+".",endY:i===0?y:y,endM};
}
function seasonUpd(){
  const n=seasonNow(),st=LS.get("ctl_season",null);
  let z=st;
  if(!z){z={k:n.k,base:COL.pts,best:0,hist:[]}}
  else if(z.k!==n.k){
    const got=COL.pts-z.base,old=z.k;
    z.hist=(z.hist||[]).concat([{k:old,p:got}]).slice(-8);z.best=Math.max(z.best||0,got);z.k=n.k;z.base=COL.pts;
    // súhrn uzavretej sezóny ako karta
    if(got>0)toast("🗓️ Sezóna skončila","Získal(a) si "+got+" b. Začína "+n.name+" – zbierka zostáva.");
    if(got>=100)setTimeout(()=>grantAch("season100"),0);
  }
  // 🏅 stupne sezóny 100/300/600 b: míle a odznaky (raz za sezónu)
  const pts=Math.max(0,COL.pts-z.base);z.tiers=z.tiers&&z.tierK===n.k?z.tiers:[];z.tierK=n.k;
  [100,300,600].forEach((t,i)=>{if(pts>=t&&!z.tiers.includes(t)){z.tiers.push(t);COL.mi=(COL.mi|0)+[50,120,250][i];LS.set("ctl_col",COL);LS.set("ctl_season",z);/* uložiť hneď – grantAch prekreslí Ja a znova zavolá seasonUpd */if(i===0)setTimeout(()=>grantAch("season100"),0);if(i===2)setTimeout(()=>grantAch("season600"),0);
    toast("🏅 Stupeň sezóny "+(i+1)+"/3",t+" bodov · odmena "+SEAS_REW[i])}});
  LS.set("ctl_season",z);
  const endD=new Date(n.endY,n.endM,0),left=Math.max(0,Math.ceil((endD.setHours(23,59,59)-Date.now())/864e5));
  return {...n,pts,best:z.best||0,left};
}
if(typeof ACH!=="undefined")ACH.push({id:"season100",i:"🗓️",n:"100 bodov za jednu sezónu",h:"Získaj 100 bodov v jednej sezóne",c:()=>false},{id:"season600",i:"🏅",n:"600 bodov za jednu sezónu",h:"Získaj 600 bodov v jednej sezóne",c:()=>false});

/* 🔠 veľkosť písma: systémová (Dynamic Type na iPhone) × vlastné „Väčšie písmo“ */
function fsApply(){
  let sys=1;
  try{const pr=document.createElement("div");pr.style.cssText="font:-apple-system-body;position:absolute;visibility:hidden";document.body.appendChild(pr);
    const px=parseFloat(getComputedStyle(pr).fontSize);pr.remove();if(px&&CSS.supports("font","-apple-system-body"))sys=px/17}catch(e){}
  // „Väčšie písmo“ = +30 %, spolu so systémovou veľkosťou najviac 1,5×
  const big=LS.get("ctl_big",false),f=Math.max(.9,Math.min(big?1.5:1.35,sys*(big?1.3:1)));
  document.documentElement.style.setProperty("--fs",f.toFixed(3));
  // úzke pruhy (návrat, tipy) rastú najviac o 15 %, aby nezakrývali radar
  document.documentElement.style.setProperty("--fsc",Math.min(f,1.15).toFixed(3));
  document.documentElement.classList.toggle("fsBig",big||f>=1.2);
  if($("t-big"))$("t-big").classList.toggle("on",big),$("t-big").setAttribute("aria-checked",big);
  if($("onbBig"))$("onbBig").checked=big;
}
if($("t-big"))$("t-big").onclick=()=>{LS.set("ctl_big",!LS.get("ctl_big",false));fsApply();haptic(10)};
if($("onbBig"))$("onbBig").onchange=()=>{LS.set("ctl_big",$("onbBig").checked);fsApply();haptic(10)};
fsApply();addEventListener("pageshow",fsApply);

/* ⚙️ nastavenia jedným ťukom z hlavičky Ja */
// ⚙️ Nastavenia sú vlastné okno, dostupné z každej záložky
function settingsOpen(){const m=$("settings");m.returnFocus=$("b-gear");m.classList.add("on");m.querySelector(".mcard").scrollTop=0;if(typeof srcRender==="function")srcRender();$("settingsClose").focus({preventScroll:true})}
$("b-gear").onclick=()=>{haptic(8);settingsOpen()};$("settingsClose").onclick=()=>closeModal($("settings"));
$("radarKeyBtn").onclick=()=>$("radarKey").showModal();$("radarKeyClose").onclick=()=>$("radarKey").close();

// prišiel si z odkazu od kamaráta? povedz to už na úvode
// pozvánka pred úvodom: meno pozývajúceho z odkazu (ak sa dá prečítať)
if(!LS.get("ctl_onb",0)&&/(vyzva|kd|tim|let|dar|p)=/.test(location.hash)){const d=document.createElement("div");d.className="onbInvite";
  const who=(()=>{const m=location.hash.match(/(?:vyzva|kd)=([\w-]+)/);if(!m)return "";try{const j=JSON.parse(decodeURIComponent(escape(atob(m[1].replace(/-/g,"+").replace(/_/g,"/")))));return String(j.n||"").replace(/[^\p{L}\p{N} ._-]/gu,"").slice(0,16)}catch(e){return ""}})()||"Kamarát";
  const h=location.hash;
  d.textContent=/kd=/.test(h)?"⚔️ "+who+" ťa vyzval(a) na súboj kartičiek – najprv zisti, čo letí nad tebou":/tim=/.test(h)?"👥 Dostal(a) si pozvánku do tímu – najprv zisti, čo letí nad tebou":/let=/.test(h)?"✈️ Kamarát ti posiela let – najprv povoľ polohu, nech vieš, kedy bude nad tebou":/dar=/.test(h)?"🎁 Máš darček – kartičku lietadla. Najprv zisti, čo letí nad tebou":/(^|#|&)p=/.test(h)?"✈️ Kamarát ti posiela lietadlo – povoľ polohu a uvidíš, či letí aj nad tebou":"⚔️ "+who+" ťa vyzýva – najprv zisti, čo letí nad tebou";
  const go=$("go");go&&go.parentNode.insertBefore(d,go)}
// ✈️ odkaz na konkrétne lietadlo (#p=hex): ukáž ho, ak je nad tebou, inak povedz, kde je
function planeFromHash(){const m=location.hash.match(/(?:^|[#&])p=([0-9a-f]{6})/);if(!m)return;
  if(!LS.get("ctl_onb",0)){afterOnb(planeFromHash);return}
  try{history.replaceState(null,"",location.pathname)}catch(e){}
  const hx=m[1],look=n=>{const a=S.list&&S.list.find(x=>x.hex===hx);if(a){S.pick=hx;try{tick(true)}catch(e){}window.scrollTo({top:0,behavior:"smooth"});toast("✈️ "+titleOf(a)+" je nad tebou!",Math.round(a.el)>0?Math.round(a.el)+"° nad obzorom – zamávaj 👋":"Je za obzorom, chvíľu počkaj");return}
    if(n>0)setTimeout(()=>look(n-1),3000);else toast("✈️ To lietadlo už nad tebou neletí","Pozri, čo letí práve teraz – zamávaj mu 👋")};look(5)}
planeFromHash();addEventListener("hashchange",planeFromHash);

/* 👨‍👩‍👧 rodinné profily na jednom mobile: každý má vlastnú zbierku, sériu aj identitu na serveri */
const PKEYS=["ctl_col","ctl_recap","ctl_lgMed","ctl_amp","ctl_ovp","ctl_starter","ctl_invOk","ctl_refThanks","ctl_refk","ctl_yearHi","ctl_monthSeen","ctl_huntSync","ctl_mentor","ctl_master","ctl_walk","ctl_lgRank","ctl_relaySeen","ctl_welcome","ctl_advent","ctl_adventWave","ctl_duoN","ctl_collectorHunt","ctl_account_rev","ctl_account_digest","ctl_account_guest","ctl_account_offer","ctl_account_pause","ctl_daily","ctl_season","ctl_waved","ctl_waveN","ctl_nick","ctl_nick_prompt","ctl_kid","ctl_kpin","ctl_cid","ctl_tok","ctl_tok0","ctl_pid","ctl_fk","ctl_fkT","ctl_seen","ctl_log","ctl_wq","ctl_famScore","ctl_kdDone","ctl_kdDay","ctl_gstreak","ctl_gday","ctl_streakp","ctl_team","ctl_track","ctl_goldAlert","ctl_adopt","ctl_momJoined","ctl_momPts","ctl_goldWon","ctl_mayor","ctl_wanted","ctl_wantedK","ctl_inv","ctl_invSeen","ctl_wpd","ctl_mpd","ctl_rival","ctl_hidSeen","ctl_guessed","ctl_teamInvite","ctl_push","ctl_pushT","ctl_pushAsked","ctl_moment","ctl_legp","ctl_seenT","ctl_watchT","ctl_wrSeen","ctl_kid_pending","ctl_needPin",TRANSFER_STAGE];
const PROF_IDS=["A","B","C"];
function profState(){const P=LS.get("ctl_profs",{cur:"A",n:{}});P.n=Object.assign({A:"Ja",B:"Dieťa",C:"Dieťa 2"},P.n);return P}
function profNext(P){return P.cur==="A"?"B":"A"}
function profRender(){const P=profState(),el=$("profTxt");if(!el)return;
  el.innerHTML=`Hrá: <b>${esc(P.n[P.cur])}</b><br>`+PROF_IDS.filter(x=>x!==P.cur).map(x=>`<button class="ghost" data-prof="${x}" style="margin:6px 6px 0 0">→ ${esc(P.n[x])}</button>`).join("");
  $("b-prof").textContent="Prepnúť na: "+P.n[profNext(P)]}
async function profSwitch(to){
  const P=profState(),next=PROF_IDS.includes(to)&&to!==P.cur?to:profNext(P);
  if(!(await kidPinOk("prepnutie profilu")))return;
  // nový profil: meno a „je to dieťa?“ v jednom okne appky (nie systémové okná)
  let ask=null;
  if(!PKEYS.some(key=>localStorage.getItem("ctl_p"+next+":"+key)!==null)){
    ask=await askBox({t:"👨‍👩‍👧 Nový profil",h:"Každý profil má vlastnú zbierku, sériu aj body.",l:"Meno profilu",v:P.n[next],ph:"napr. Miško",max:16,kid:1,ok:"Vytvoriť profil"});
    if(ask===null)return;
  }
  return withCollectionStorage(()=>{
    if(!storageCurrent()||!lsFlush())throw Error("storage_changed");
    const writes=new Map(),source=P.cur;
    const fresh=!PKEYS.some(key=>localStorage.getItem("ctl_p"+next+":"+key)!==null);
    for(const key of PKEYS){
      writes.set("ctl_p"+source+":"+key,localStorage.getItem(key));
      writes.set(key,localStorage.getItem("ctl_p"+next+":"+key));
    }
    if(fresh){
      const name=ask?ask.v:"";
      if(name.trim())P.n[next]=name.trim().slice(0,16);
      if(ask&&ask.kid){
        writes.set("ctl_kid","true");
        const pin=LS.get("ctl_kpin","")||PROF_IDS.map(id=>LS.get("ctl_p"+id+":ctl_kpin","")).find(Boolean);
        if(pin)writes.set("ctl_kpin",JSON.stringify(pin));
        else writes.set("ctl_needPin","1");
      }
    }
    P.cur=next;writes.set("ctl_profs",JSON.stringify(P));
    storageBatch(writes);
    LSP.clear();LS.set=()=>{};location.reload();
  }).catch(()=>{
    $("profStatus").hidden=false;
    $("profStatus").textContent="Profil sa nepodarilo prepnúť. Uvoľni miesto alebo obnov stránku a skús znova.";
  });
}
if($("b-prof")){$("b-prof").onclick=()=>profSwitch();profRender()}
document.addEventListener("click",e=>{const b=e.target.closest("[data-prof]");if(b){haptic(8);profSwitch(b.dataset.prof)}});
if(LS.get("ctl_needPin",0)&&KID()){LS.set("ctl_needPin",0);setTimeout(kidPinSet,1500)}

/* 📶 Stav radaru v nastaveniach */
function srcRender(){const el=$("srcStat");if(!el)return;
  el.textContent=S.lastKnown?staleSkyLabel():S.failN?"Živé dáta nedostupné":S.src||"Čaká na polohu";
}
if($("b-src"))$("b-src").onclick=()=>{haptic(8);fetchPlanes(true).then(srcRender)};
setInterval(()=>{if($("settings").classList.contains("on"))srcRender()},5000);

// ťuk na odznak: ako ho získať / kedy si ho získal
function renderAchDetail(){
  const el=$("achDetail"),x=ACH.find(q=>q.id===S.achSelected&&!(KID()&&q.soc));
  if(!x){el.hidden=true;el.textContent="";return}
  let progress="";try{const p=x.pr&&x.pr();if(p&&p[1]&&!COL.ach[x.id])progress=" · Pokrok "+Math.min(p[0],p[1])+"/"+p[1]}catch(e){}
  el.hidden=false;el.textContent=x.i+" "+x.n+" · "+(COL.ach[x.id]?"Získaný "+new Date(COL.ach[x.id]).toLocaleDateString("sk-SK",{timeZone:"Europe/Bratislava"}):x.h||"Zatiaľ zamknutý")+progress;
}
$("c-ach")&&$("c-ach").addEventListener("click",e=>{
  if(e.target.closest("[data-ach-all]")){S.achAll=true;haptic(6);renderCol();$("c-ach").querySelector("[data-ach]:not(.got)")?.focus({preventScroll:true});return}
  const d=e.target.closest("[data-ach]");if(!d)return;
  S.achSelected=S.achSelected===d.dataset.ach?null:d.dataset.ach;haptic(6);
  for(const b of $("c-ach").querySelectorAll("[data-ach]"))b.setAttribute("aria-pressed",String(b.dataset.ach===S.achSelected));
  renderAchDetail();
});
