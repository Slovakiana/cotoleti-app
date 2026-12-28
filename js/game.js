/* 🎮 Herný audit 2027 – hra po stretnutí nekončí.
   1 korisť pri každom mávnutí (nové lietadlo podľa registrácie, osobné rekordy)
   2 Album tvojho neba (typy, ktoré naozaj lietajú nad hráčom)
   3 Zamávaj mobilom (gesto) a Hádaj typ pred odhalením kartičky
   4 Pohľadnica z cieľa (keď zamávané lietadlo pristane)
   5 Prechádzková výprava (3 úlohy na 25 minút, séria po týždňoch)
   + rituály: zlatá hodinka, pravidelné lety nad hráčom.
   Logika mávania, overovania na serveri a bodovania sa tu nemení. */
const GAME={loot:[],lootHex:null,motion:null};
const gameDay=()=>dayKey();
// pondelok týždňa (Bratislava) – kľúč pre týždennú sériu výprav
function gameWeek(){const d=new Date(gameDay()+"T12:00:00Z"),wd=(d.getUTCDay()+6)%7;d.setUTCDate(d.getUTCDate()-wd);return d.toISOString().slice(0,10)}
const gameEsc=s=>esc(s);

/* ---------- 1 korisť ---------- */
function gameRecordLoot(a){
  const out=[];
  COL.rec=COL.rec||{};
  const R=COL.rec,first=R.alt==null&&R.spd==null;
  const alt=a.alt!=null?Math.round(a.alt):null,spd=a.spd!=null?Math.round(a.spd):null;
  if(alt!=null&&alt>(R.alt||0)){if(!first&&R.alt)out.push(["🏔️","Osobný rekord výšky: "+nf(alt)+" m"]);R.alt=alt}
  if(spd!=null&&spd>(R.spd||0)){if(!first&&R.spd)out.push(["⚡","Osobný rekord rýchlosti: "+nf(spd)+" km/h"]);R.spd=spd}
  return out;
}
function gameNoteCatch(a,r,o={}){
  if(!a||a.santa||o.upgrading)return;
  const loot=[];
  const reg=!a.priv?String(a.reg||"").trim().toUpperCase():"";
  if(/^[A-Z0-9-]{3,10}$/.test(reg)){
    COL.regs=COL.regs||{};
    if(!COL.regs[reg]){
      COL.regs[reg]=Date.now();
      const n=Object.keys(COL.regs).length;
      loot.push(["🔖","Nové lietadlo "+reg+" · "+n+". v tvojom zozname"]);
      if(n>3000)Object.keys(COL.regs).sort((x,y)=>COL.regs[x]-COL.regs[y]).slice(0,n-3000).forEach(k=>delete COL.regs[k]);
    }else {
      // v245: 🤝 starý známy – koľkýkrát a pred koľkými dňami prvýkrát
      const met=COL.cx&&COL.cx[a.hex],n=met?JournalModel.entries({[a.hex]:met}).length:0,days=Math.round((Date.parse(dayKey())-Date.parse(weekDayKey(COL.regs[reg])))/864e5);
      loot.push(["🤝","Starý známy "+reg+(n>1?" · "+n+". stretnutie":"")+(days>0?" · prvýkrát pred "+days+" "+pl(days,"dňom","dňami","dňami"):"")]);
    }
  }
  loot.push(...gameRecordLoot(a));
  GAME.loot=loot;GAME.lootHex=a.hex;
  LS.set("ctl_col",COL);
}
HOOKS.caught.push(gameNoteCatch);
function gameLootShow(hex){
  const box=$("waveLoot");if(!box)return;
  const items=GAME.lootHex===hex?GAME.loot:[];
  GAME.loot=[];GAME.lootHex=null;
  box.innerHTML=items.map(([i,t],n)=>`<li style="--d:${n*120}ms"><span aria-hidden="true">${i}</span> ${gameEsc(t)}</li>`).join("");
  box.hidden=!items.length;
}
if(typeof waveBatchEnd==="function"){
  const end=waveBatchEnd;
  waveBatchEnd=function(){const hex=WB&&WB.hex;const r=end.apply(this,arguments);if(hex)gameLootShow(hex);return r};
}
{const res=$("firstWaveResult");if(res&&!$("waveLoot")){const ul=document.createElement("ul");ul.id="waveLoot";ul.className="waveLoot";ul.hidden=true;ul.setAttribute("aria-label","Odmeny z mávnutia");res.after(ul)}}

/* ---------- 2 Album tvojho neba ---------- */
const SKY_ALBUM_MAX=20,SKY_ALBUM_MIN=8;
// koľko rôznych dní hráč videl daný typ na svojej oblohe (posledných 45 dní)
HOOKS.live.push(()=>{
  if(!S.list||!S.loaded||S.failN||S.manual||(typeof skyStale==="function"&&skyStale()))return;
  const d=gameDay(),L=LS.get("ctl_skyLog",{});let ch=false;
  for(const a of S.list){
    const k=a.type;if(!k||!CAT[k]||(a.el??-1)<5)continue;
    const e=L[k]||[ "",0 ];if(e[0]!==d){L[k]=[d,(e[1]|0)+1];ch=true}
  }
  if(ch){
    const old=new Date(Date.now()-45*864e5).toISOString().slice(0,10);
    for(const k of Object.keys(L))if(L[k][0]<old)delete L[k];
    LS.set("ctl_skyLog",L);
  }
});
function skyAlbumTypes(){
  const L=LS.get("ctl_skyLog",{});
  return Object.entries(L).filter(([k,e])=>CAT[k]&&e[1]>=2).sort((x,y)=>y[1][1]-x[1][1]||x[0].localeCompare(y[0])).slice(0,SKY_ALBUM_MAX).map(([k])=>k);
}
function skyAlbumRender(){
  const el=$("skyAlbum");if(!el)return;
  const list=skyAlbumTypes();
  if(list.length<SKY_ALBUM_MIN){
    el.innerHTML=`<h2 class="skyAlbumTitle">🗺️ Album tvojho neba</h2><p class="lookSub">Album sa skladá z lietadiel, ktoré naozaj lietajú nad tebou. Pozri sa na radar ešte pár dní a vznikne tvoj vlastný album (zatiaľ ${list.length} z ${SKY_ALBUM_MIN} typov).</p>`;
    return;
  }
  const have=list.filter(k=>COL.types[k]&&COL.types[k].n).length,done=have===list.length;
  const open=el.querySelector(".skyComplete")?.open;
  const focus=el.contains(document.activeElement)?document.activeElement:null;
  const focusKey=focus?.dataset.skyK;
  const grid=`<div class="skyAlbumGrid">${list.map(k=>{const own=!!(COL.types[k]&&COL.types[k].n);return `<button type="button" class="skySlot ${own?"own":""}" data-sky-k="${gameEsc(k)}" aria-label="${gameEsc(catGuess(k).name+(own?" · máš":" · chýba"))}"><span aria-hidden="true">${own?"✓":"?"}</span>${gameEsc(catGuess(k).name)}</button>`}).join("")}</div>`;
  el.innerHTML=done?`<details class="skyComplete"${open?" open":""}>
    <summary class="skyAlbumTitle"><span>🗺️ Album tvojho neba</span><small>Hotovo ${have}/${list.length}</small></summary>${grid}</details>`:
    `<h2 class="skyAlbumTitle"><span>🗺️ Album tvojho neba</span><small>${have}/${list.length}</small></h2>
    <p class="lookSub">Lietadlá, ktoré naozaj lietajú nad tebou. Doplň ich všetky.</p>
    <div class="skyAlbumBar" role="progressbar" aria-valuemin="0" aria-valuemax="${list.length}" aria-valuenow="${have}" aria-label="Album tvojho neba"><i style="width:${Math.round(have/list.length*100)}%"></i></div>${grid}`;
  if(focus){
    const target=focusKey&&(!done||open)?Array.from(el.querySelectorAll("[data-sky-k]")).find(b=>b.dataset.skyK===focusKey):null;
    (target||el.querySelector("summary"))?.focus({preventScroll:true});
  }
  if(done&&!COL.skyDone){COL.skyDone=Date.now();LS.set("ctl_col",COL);grantAch("skymaster");confetti(80)}
}
ACH.push({id:"skymaster",i:"🗺️",n:"Majster svojho neba",h:"Doplň celý Album tvojho neba",c:()=>false});
// vnútri karty Atlasu, aby sa nezmenila mriežka Zbierky (na iPade sú Atlas a pokrok vedľa seba)
{const shelf=$("showcase");if(shelf&&!$("skyAlbum")){const s=document.createElement("div");s.id="skyAlbum";s.className="skyAlbum";s.setAttribute("role","region");s.setAttribute("aria-label","Album tvojho neba");shelf.before(s)}}
$("skyAlbum")?.addEventListener("click",e=>{
  const b=e.target.closest("[data-sky-k]");if(!b)return;const k=b.dataset.skyK;
  if(COL.types[k]&&COL.types[k].n){openCard(k);return}
  const seen=typeof lastSeenType==="function"?lastSeenType(k):"";
  toast("🔎 "+catGuess(k).name,seen?"Naposledy nad tebou: "+seen:"Lieta nad tvojím okolím – sleduj radar");
});
HOOKS.view.push(v=>{if(v==="col")skyAlbumRender()});
HOOKS.caught.push(()=>{if(S.view==="col")skyAlbumRender();else setTimeout(skyAlbumRender,500)});

/* ---------- 3a Zamávaj mobilom ---------- */
function gestureArm(){
  const go=()=>{
    if(GAME.motion)return;
    const peaks=[];let last=0;
    const on=e=>{
      const acc=e.acceleration&&e.acceleration.x!=null?e.acceleration:e.accelerationIncludingGravity;if(!acc)return;
      const x=acc.x||0,now=performance.now();
      if(Math.abs(x)<9)return;
      const s=Math.sign(x);
      if(peaks.length&&peaks[peaks.length-1].s===s)return;
      peaks.push({s,t:now});while(peaks.length&&now-peaks[0].t>1600)peaks.shift();
      if(peaks.length>=3&&now-last>2500){
        last=now;peaks.length=0;
        const w=$("b-wave");
        if(w&&!w.disabled&&S.view==="now"&&!document.hidden){haptic([20,30,20]);gestureStop();w.click()}
      }
    };
    addEventListener("devicemotion",on);
    GAME.motion={on,timer:setTimeout(gestureStop,30000)};
    document.body.classList.add("gestureOn");
    const b=$("b-gesture");if(b)b.textContent="👋 Mávaj mobilom k lietadlu!";
  };
  try{
    if(typeof DeviceMotionEvent!=="undefined"&&typeof DeviceMotionEvent.requestPermission==="function"){
      DeviceMotionEvent.requestPermission().then(p=>{if(p==="granted")go();else toast("📱 Pohyb mobilu nie je povolený","Zamávaj tlačidlom Mávni")}).catch(()=>toast("📱 Pohyb mobilu nie je povolený","Zamávaj tlačidlom Mávni"));
    }else if("DeviceMotionEvent" in window)go();
    else toast("📱 Tento mobil nehlási pohyb","Zamávaj tlačidlom Mávni");
  }catch(e){}
}
function gestureStop(){
  if(!GAME.motion)return;
  removeEventListener("devicemotion",GAME.motion.on);clearTimeout(GAME.motion.timer);GAME.motion=null;
  document.body.classList.remove("gestureOn");
  const b=$("b-gesture");if(b)b.textContent="📱 Zamávaj mobilom";
}
{const tools=document.querySelector("#skyTools .moreIn");if(tools&&!$("b-gesture")){const b=document.createElement("button");b.type="button";b.id="b-gesture";b.className="btn wideB";b.textContent="📱 Zamávaj mobilom";b.onclick=()=>{gestureArm();$("hero").scrollIntoView({behavior:RM()?"auto":"smooth",block:"end"})};tools.append(b)}}

/* ---------- 3b Hádaj typ pred odhalením ---------- */
function cardGuessOptions(k){
  const c=CAT[k];if(!c)return null;
  // iná rodina tvaru (dvojmotorové, štvormotorové, vrtuľník…), aby sa siluety dali rozlíšiť
  const pool=CATALOG.map(x=>x[0]).filter(x=>x!==k&&CAT[x]&&CAT[x].fam!==c.fam);
  if(pool.length<2)return null;
  const h=hash(k+gameDay());
  const a=pool[h%pool.length];const rest=pool.filter(x=>CAT[x].fam!==CAT[a].fam);const b=rest.length?rest[(h>>>5)%rest.length]:pool[(h+7)%pool.length];
  if(b===a)return null;
  return [k,a,b].sort((x,y)=>hash(x+gameDay())-hash(y+gameDay()));
}
function cardGuessScene(root,k,r,done){
  if(typeof UI2==="undefined"||!UI2||LS.get("ctl_reveal",false))return false;
  // v245: prvé tri kartičky sa odhalia hneď, hádanka príde od štvrtej
  if(Object.entries(COL.types).filter(([t,v])=>t!=="?"&&v.n).length<4)return false;
  const opts=cardGuessOptions(k);if(!opts)return false;
  root.innerHTML=`<div class="revealScene guessScene ${r}"><p class="guessQ" id="guessQ">Ktorá silueta je ${gameEsc(CAT[k].name)}?</p>
    <div class="guessOpts" role="group" aria-labelledby="guessQ">${opts.map((x,i)=>`<button type="button" data-guess="${gameEsc(x)}" aria-label="Silueta ${i+1}"><svg viewBox="0 0 96 96" aria-hidden="true"><defs>${svgDefs("gs"+i,"#f2f6ff","#8ea2c6","#9fd7ff")}</defs><g transform="translate(48 48) scale(1.18) rotate(-30) translate(-48 -48)">${planeSVG(CAT[x],{box:96,id:"gs"+i,acc:"#9fd7ff",body:"#f2f6ff",shade:"#8ea2c6"})}</g></svg></button>`).join("")}</div>
    <button type="button" class="btn sec guessSkip" data-guess-skip>Preskočiť a odhaliť ›</button></div>`;
  let over=false;
  const finish=()=>{if(over)return;over=true;clearTimeout(timer);done()};
  const timer=setTimeout(finish,15000);
  root.querySelector(".guessScene").addEventListener("click",e=>{
    if(over)return;
    if(e.target.closest("[data-guess-skip]")){finish();return}
    const b=e.target.closest("[data-guess]");if(!b)return;
    const ok=b.dataset.guess===k;
    for(const x of root.querySelectorAll("[data-guess]")){x.disabled=true;if(x.dataset.guess===k)x.classList.add("right");else if(x===b)x.classList.add("wrong")}
    if(ok){COL.mi=(COL.mi|0)+5;COL.guessOk=(COL.guessOk|0)+1;LS.set("ctl_col",COL);haptic(20);if(COL.guessOk>=10)grantAch("eagle")}
    root.querySelector(".guessQ").textContent=ok?"Správne! +5 míľ ✈":"Tentoraz nie – je to "+CAT[k].name;
    setTimeout(finish,ok?900:1400);
  });
  root.querySelector("[data-guess]")?.focus({preventScroll:true});
  return true;
}
ACH.push({id:"eagle",i:"🦅",n:"Orlie oko",h:"Uhádni typ lietadla pred odhalením 10-krát",c:()=>false});

/* ---------- 4 Pohľadnica z cieľa ---------- */
function postcardPlan(a){
  if(!a||a.santa||a.priv||!a.call||a.spd==null||a.spd<200)return;
  const rt=typeof catchRoute==="function"?catchRoute(a):null,d=rt&&rt.destination;
  if(!d||d.latitude==null||d.longitude==null)return;
  const km=distBear(a.lat,a.lon,d.latitude,d.longitude).d/1000;
  if(km<30||km>16000)return;
  const at=Date.now()+Math.round(km/(a.spd*.9)*3600e3)+12*60e3;
  if(at-Date.now()>20*3600e3)return;
  const dest=citySk(d.municipality||d.name)||d.iata_code||"cieli";
  COL.posts=(COL.posts||[]).filter(p=>p.hex!==a.hex||p.at<Date.now()-864e5);
  COL.posts.push({hex:a.hex,call:String(a.call).slice(0,10),ty:a.type||"",dest:String(dest).slice(0,40),dc:String(d.iso_country||d.country_iso_name||"").slice(0,2),t:Date.now(),at,seen:0});
  if(COL.posts.length>60)COL.posts=COL.posts.slice(-60);
  LS.set("ctl_col",COL);
  // Pohľadnice čakajú v Denníku, nezakladajú upozornenie pri každom mávnutí.
}
HOOKS.caught.push((a,r,o={})=>{if(!o.upgrading)setTimeout(()=>{try{postcardPlan(a)}catch(e){}},2500)});
function postcardDue(){return (COL.posts||[]).filter(p=>!p.seen&&p.at<=Date.now())}
function flagOf(cc){return /^[A-Z]{2}$/.test(cc||"")?String.fromCodePoint(...[...cc].map(c=>127397+c.charCodeAt(0))):"📮"}
function postcardReceive(){
  const due=postcardDue();
  if(!due.length)return;
  const now=Date.now();for(const p of due)p.seen=now;
  COL.postN=(COL.postN|0)+due.length;LS.set("ctl_col",COL);
  if(COL.postN>=10&&!COL.ach.postman){
    // Odznak ostane v Hangári; oneskorená pohľadnica nemá prerušiť pozorovanie.
    grantAch("postman",{quiet:true});
  }
}
function postcardShow(p,trigger){
  if(!p?.seen||activeOverlay()||document.querySelector("dialog[open]"))return;
  const m=$("postcardM");
  const time=new Date(p.t).toLocaleTimeString("sk-SK",{hour:"2-digit",minute:"2-digit",timeZone:"Europe/Bratislava"});
  $("postcardBody").innerHTML=`<div class="postcardFace"><div class="postcardStamp" aria-hidden="true">${flagOf(p.dc)}</div>
    <p class="postcardTo">Pozdrav z mesta</p><h2 class="postcardCity">${gameEsc(p.dest)}</h2>
    <p>Lietadlo <b>${gameEsc(p.call)}</b>${p.ty&&CAT[p.ty]?" ("+gameEsc(CAT[p.ty].name)+")":""}, ktorému si zamával(a) o ${time}, už zrejme pristálo.</p></div>`;
  m.returnFocus=trigger;m.classList.add("on");$("postcardClose").focus();
}
ACH.push({id:"postman",i:"📮",n:"Zberateľ pohľadníc",h:"Dostaň 10 pohľadníc z cieľov lietadiel",c:()=>false});
function postcardJournal(){
  const box=$("journalPostcards");if(!box)return;
  postcardReceive();
  const list=(COL.posts||[]).filter(p=>p.seen).slice(-30).reverse();
  box.hidden=!list.length;
  box.innerHTML=list.length?`<h2>📮 Pohľadnice</h2><ul>${list.map((p,i)=>`<li><button type="button" class="linkBtn" data-postcard="${i}"><span aria-hidden="true">${flagOf(p.dc)}</span> <b>${gameEsc(p.dest)}</b><small>${gameEsc(p.call)} · ${new Date(p.at).toLocaleDateString("sk-SK")}</small></button></li>`).join("")}</ul>`:"";
  for(const button of box.querySelectorAll("[data-postcard]"))button.onclick=()=>postcardShow(list[Number(button.dataset.postcard)],button);
}
$("postcardClose")&&($("postcardClose").onclick=()=>closeModal($("postcardM")));
HOOKS.view.push(v=>{if(v==="journal")postcardJournal()});
document.addEventListener("visibilitychange",()=>{if(!document.hidden&&S.view==="journal"&&postcardDue().length&&!activeOverlay()&&!document.querySelector("dialog[open]"))postcardJournal()});

/* ---------- 5 Prechádzková výprava ---------- */
const WALK_MIN=25;
const WALK_GENERIC=[
  {id:"w2",i:"🖐️",n:"Zamávaj 2 rôznym lietadlám",need:2,t:()=>true},
  {id:"hi50",i:"🎯",n:"Nájdi lietadlo vysoko nad hlavou",t:a=>(a.el??0)>=50},
  // gameNoteCatch beží skôr a nové lietadlo práve zapísal → „nové“ = zapísané pred chvíľou
  {id:"newreg",i:"🔖",n:"Stretni lietadlo, ktoré ešte nepoznáš",t:a=>{const r=String(a.reg||"").toUpperCase();return !!(r&&COL.regs&&COL.regs[r]>Date.now()-15e3)}},
  {id:"heli",i:"🚁",n:"Nájdi vrtuľník",t:a=>typeof isHeli==="function"&&isHeli(a)}
];
function walkFeasible(task){if(!S.list||!task.t)return false;try{return S.list.some(a=>(a.el??-1)>5&&task.t(a))}catch(e){return false}}
function walkPick(){
  const pool=(typeof DAILY_POOL!=="undefined"?DAILY_POOL:[]).filter(x=>x.t&&!x.need&&!x.ev&&!x.sp&&!x.key&&walkFeasible(x)).slice(0,6);
  const seed=hash(gameDay()+(Date.now()/36e5|0));
  const pick=pool.sort((x,y)=>hash(x.id+seed)-hash(y.id+seed)).slice(0,2).map(x=>({id:x.id,i:x.i,n:x.n}));
  const gen=WALK_GENERIC.filter(x=>x.id!=="heli"||walkFeasible(x));
  for(const g of gen){if(pick.length>=3)break;if(g.id==="hi50"&&pick.some(p=>p.id==="zen"))continue;if(!pick.some(p=>p.id===g.id))pick.push({id:g.id,i:g.i,n:g.n,need:g.need||1})}
  return pick.map(p=>({...p,need:p.need||1,c:0}));
}
function walkTaskTest(id){return (typeof DAILY_POOL!=="undefined"&&DAILY_POOL.find(x=>x.id===id))||WALK_GENERIC.find(x=>x.id===id)}
function walkState(){const w=LS.get("ctl_walk",null);return w&&w.end>Date.now()-6*3600e3?w:null}
function walkStart(){
  if(!S.pos){toast("📍 Najprv poloha","Výprava potrebuje vedieť, kde si");return}
  const w={start:Date.now(),end:Date.now()+WALK_MIN*60e3,tasks:walkPick(),done:0};
  LS.set("ctl_walk",w);haptic(12);walkRender();
  toast("🚶 Výprava sa začala","Máte "+WALK_MIN+" minút na 3 úlohy. Pozerajte hore!");
}
function walkFinish(w,complete){
  if(w.done)return;w.done=Date.now();LS.set("ctl_walk",w);
  const ok=w.tasks.filter(t=>t.c>=t.need).length;
  if(ok>=2){
    const wk=gameWeek();COL.walks=COL.walks||{};COL.walks[wk]=(COL.walks[wk]|0)+1;COL.walkN=(COL.walkN|0)+1;
    const keys=Object.keys(COL.walks).sort();if(keys.length>20)keys.slice(0,keys.length-20).forEach(k=>delete COL.walks[k]);
    LS.set("ctl_col",COL);
    grantAch("walk1");
    if(COL.walks[wk]===3){grantAch("walkweek");toast("🏅 Týždeň výprav splnený!","3 výpravy za týždeň – výborne","#ffcf4f")}
    toast(complete?"🎉 Výprava splnená!":"🚶 Výprava skončila","Splnené úlohy: "+ok+" z "+w.tasks.length+" · tento týždeň "+COL.walks[wk]+"/3","#6dffc7");
    confetti(complete?70:30);
  }else toast("🚶 Výprava skončila","Splnené úlohy: "+ok+" z "+w.tasks.length+". Skúste to znova inokedy!");
  walkRender();
}
ACH.push({id:"walk1",i:"🚶",n:"Prvá výprava",h:"Splň aspoň 2 úlohy prechádzkovej výpravy",c:()=>false},{id:"walkweek",i:"🥾",n:"Týždeň výprav",h:"3 výpravy za jeden týždeň",c:()=>false});
function walkWeekN(){return (COL.walks&&COL.walks[gameWeek()])|0}
function walkRender(){
  const chip=$("walkChip"),card=$("walkCard");
  const w=walkState(),active=w&&!w.done&&w.end>Date.now();
  if(chip){chip.textContent=active?"🚶 Výprava beží":"🚶 Ideme von · "+walkWeekN()+"/3 tento týždeň";chip.setAttribute("aria-pressed",String(!!active))}
  if(!card)return;
  card.hidden=!active;
  if(!active)return;
  const left=Math.max(0,Math.ceil((w.end-Date.now())/60e3));
  card.innerHTML=`<div class="walkHead"><h2>🚶 Prechádzková výprava</h2><span>${left} min</span></div>
    <ul>${w.tasks.map(t=>`<li class="${t.c>=t.need?"ok":""}"><span aria-hidden="true">${t.c>=t.need?"✅":t.i}</span>${gameEsc(t.n)}${t.need>1?` <small>${Math.min(t.c,t.need)}/${t.need}</small>`:""}</li>`).join("")}</ul>
    <button type="button" class="linkBtn" id="walkEnd">Ukončiť výpravu</button>`;
  $("walkEnd").onclick=()=>walkFinish(w,false);
}
HOOKS.caught.push((a,r,o={})=>{
  if(o.upgrading)return;
  const w=walkState();if(!w||w.done||w.end<Date.now())return;
  for(const t of w.tasks){if(t.c>=t.need)continue;const def=walkTaskTest(t.id);let ok=false;try{ok=def&&def.t?!!def.t(a):true}catch(e){}if(ok)t.c++}
  LS.set("ctl_walk",w);
  if(w.tasks.every(t=>t.c>=t.need))walkFinish(w,true);else walkRender();
});
setInterval(()=>{const w=walkState();if(w&&!w.done&&w.end<=Date.now())walkFinish(w,false);else if(w&&!w.done&&S.view==="now")walkRender()},30000);
{
  const chips=document.querySelector("#v-now .chips");
  if(chips&&!$("walkChip")){const b=document.createElement("button");b.className="chip glass walkChip";b.id="walkChip";b.type="button";b.onclick=()=>{const w=walkState();if(w&&!w.done&&w.end>Date.now()){$("walkCard")?.scrollIntoView({behavior:RM()?"auto":"smooth",block:"center"});return}walkStart()};chips.prepend(b)}
  const near=$("nearCard");if(near&&!$("walkCard")){const s=document.createElement("section");s.id="walkCard";s.className="card glass walkCard";s.hidden=true;s.setAttribute("aria-live","polite");near.before(s)}
}
walkRender();

/* ---------- rituály: zlatá hodinka a pravidelné lety ---------- */
function goldenWindow(now=Date.now()){
  if(typeof SPACE==="undefined"||!S.pos)return null;
  const inG=t=>{const s=SPACE.sunAlt(t);return s>-4&&s<6};
  let t=now,start=null;
  for(let i=0;i<18*30;i++,t+=120e3){const g=inG(t);if(g&&start==null)start=t;if(!g&&start!=null)return {start,end:t};}
  return null;
}
const hhmm=t=>new Date(t).toLocaleTimeString("sk-SK",{hour:"2-digit",minute:"2-digit",timeZone:"Europe/Bratislava"});
function ritualRender(){
  const el=$("ritualLine");if(!el)return;
  const parts=[];
  const g=goldenWindow();
  if(g&&g.start-Date.now()<6*3600e3)parts.push(g.start<=Date.now()?`🌅 Zlatá hodinka práve teraz (do ${hhmm(g.end)}) – kartičky dostanú formu Zlatá hodinka`:`🌅 Zlatá hodinka dnes ${hhmm(g.start)}–${hhmm(g.end)}`);
  const r=regularNext();if(r)parts.push(`🕒 Pravidelný let ${r.call}${r.ty&&CAT[r.ty]?" ("+CAT[r.ty].name+")":""} tu býva okolo ${r.at}`);
  el.innerHTML=parts.map(p=>`<span>${gameEsc(p)}</span>`).join("");el.hidden=!parts.length;
}
// pravidelné lety: ten istý volací znak nad hráčom v rôzne dni približne v rovnakom čase
HOOKS.live.push(()=>{
  if(!S.list||!S.loaded||S.manual||(typeof skyStale==="function"&&skyStale()))return;
  const d=gameDay(),L=LS.get("ctl_flights",{});let ch=false;
  const mins=(()=>{const p=new Intl.DateTimeFormat("en-GB",{hour:"2-digit",minute:"2-digit",hour12:false,timeZone:"Europe/Bratislava"}).format(new Date()).split(":");return +p[0]*60+ +p[1]})();
  for(const a of S.list){
    const c=String(a.call||"").trim();if(!/^[A-Z]{3}[0-9][A-Z0-9]{0,4}$/.test(c)||(a.el??-1)<10||a.priv)continue;
    const e=L[c]||{d:[],m:mins,ty:a.type||""};
    if(!e.d.includes(d)){e.d=[...e.d,d].slice(-6);e.m=Math.round((e.m*(e.d.length-1)+mins)/e.d.length);e.ty=a.type||e.ty;L[c]=e;ch=true}
  }
  if(ch){const ks=Object.keys(L);if(ks.length>300)ks.sort((x,y)=>(L[x].d.at(-1)||"").localeCompare(L[y].d.at(-1)||"")).slice(0,ks.length-300).forEach(k=>delete L[k]);LS.set("ctl_flights",L)}
});
function regularNext(){
  const L=LS.get("ctl_flights",{}),d=gameDay();
  const now=(()=>{const p=new Intl.DateTimeFormat("en-GB",{hour:"2-digit",minute:"2-digit",hour12:false,timeZone:"Europe/Bratislava"}).format(new Date()).split(":");return +p[0]*60+ +p[1]})();
  let best=null;
  for(const [call,e] of Object.entries(L)){
    if(e.d.length<2||e.d.includes(d))continue;
    const dm=e.m-now;if(dm<5||dm>180)continue;
    const missing=e.ty&&!(COL.types[e.ty]&&COL.types[e.ty].n);
    const score=dm-(missing?60:0);
    if(!best||score<best.score)best={call,ty:e.ty,score,at:String(Math.floor(e.m/60)).padStart(2,"0")+":"+String(e.m%60).padStart(2,"0")};
  }
  return best;
}
{const sub=document.querySelector("#hero .sub");if(sub&&!$("ritualLine")){const p=document.createElement("p");p.id="ritualLine";p.className="ritualLine";p.hidden=true;sub.after(p)}}
ritualRender();setInterval(()=>{if(!document.hidden&&S.view==="now")ritualRender()},120000);
HOOKS.view.push(v=>{if(v==="now")ritualRender()});

/* ---------- komunita a deti ---------- */
// pri malej komunite súťaže (liga, kraje, poradie Atlasu na Oblohe) mätú – „1. miesto“ z piatich nie je výhra
const COMMUNITY_MIN=20;
if(HOOKS.social)HOOKS.social.push(data=>{const n=data&&data.players7;document.body.classList.toggle("fewPlayers",typeof n==="number"&&n<COMMUNITY_MIN)});
// deti: namiesto dennej série (trestá dážď a chorobu) týždenná séria výprav 3× za týždeň
function kidWeekApply(){document.body.classList.toggle("kidWeek",typeof KID==="function"&&!!KID())}
kidWeekApply();setInterval(kidWeekApply,60000);

/* ---------- Krátke okno pre civilný prelet ---------- */
function shortSkyWindow(list,project,selected=null){
  let best=null;
  for(const a of list){
    // Pri ručnom výbere nevnucuj iný cieľ. Neprojektuj citlivé alebo nestabilné lety.
    if((selected&&a.hex!==selected)||a.priv||isMil(a)||a.emg||a.santa||a.fade!==1||
       !/^[a-z]{3}[0-9][a-z0-9]{0,4}$/i.test(a.call||"")||
       ![a.posAge,a.spd,a.trk,a.bear,a.dist,a.alt].every(Number.isFinite)||
       a.posAge<0||a.posAge>25000||a.spd<100||a.dist<=0||Math.abs(a.tr||0)>.5||Math.abs(a.vr||0)>700)continue;
    const p=project(a);
    if(!p||![p.t,p.d,p.el].every(Number.isFinite)||p.t<40||p.t>240||p.d>27000||p.el<18)continue;
    // Smer pred najbližším bodom, nie za ním (pri lete cez zenit sa otočí o 180°).
    const v=a.spd/3.6,t=Math.max(0,p.t-45);
    const x=a.dist*Math.sin(rad(a.bear))+v*t*Math.sin(rad(a.trk));
    const y=a.dist*Math.cos(rad(a.bear))+v*t*Math.cos(rad(a.trk));
    if(!best||p.t<best.p.t||(p.t===best.p.t&&p.el>best.p.el))
      best={a,p,bearing:Math.hypot(x,y)>500?(Math.atan2(x,y)*180/Math.PI+360)%360:a.bear};
  }
  return best;
}
function soonPlane(view=radarViewState(S.top)){
  if(view.feed!=="live"||(view.mode!=="low"&&view.mode!=="quiet")||view.liveOpportunity||
     !S.pos||S.manual||!gpsFresh()||SOC.inflight)return null;
  return shortSkyWindow(S.list||[],approach,S.pick);
}
function skyWindowCopy(s){
  const n=Math.floor(s.p.t/60),time=n<1?"približne do 2 min":"asi o "+n+" až "+(n+1)+" min";
  const name=CAT[s.a.type]?.name||TYPES[s.a.type]||"Lietadlo";
  return "O chvíľu nad tebou: "+name+" "+time+". Pri prelete pozri na "+dirL(s.bearing)+". Čas je orientačný.";
}
function showShortSkyTarget(hex){
  const s=soonPlane();
  if(!s||s.a.hex!==hex){renderFirstWaveGuide(S.top);return}
  skySelect(hex,false);
  const look=$("h-look");
  look.tabIndex=-1;
  look.focus({preventScroll:true});
  look.scrollIntoView({block:"nearest"});
}
// Pôvodná dobrovoľná pripomienka zostáva v Nástrojoch, nežiada povolenie pri výbere smeru.
function soonRender(){
  const b=$("b-soon"),s=soonPlane();
  b.hidden=!s||s.p.t<=90;
  b.dataset.hex=s?.a.hex||"";
}
async function soonArm(){
  const s=soonPlane();if(!s||s.p.t<=90||s.a.hex!==$("b-soon").dataset.hex)return;
  const at=Date.now()+Math.max(30e3,s.p.t*1000-60e3),what=(CAT[s.a.type]?.name||TYPES[s.a.type]||"Lietadlo").slice(0,40),dir=dirS(s.bearing);
  clearTimeout(GAME.soonT);GAME.soonT=setTimeout(()=>{if(typeof SFX!=="undefined")SFX.play("soon");toast("✈️ Prelet sa môže blížiť",what+(dir?" · "+dir:"")+". Pozri na radar.","#6dffc7");haptic([200,100,200])},at-Date.now());
  let pushed=false;
  try{if(!(typeof KID==="function"&&KID())&&(PUSH.on||await enablePush(false))){const r=await apiPost("/api/remind",{at,kind:"soon",what,dir});pushed=!!(r&&r.ok)}}catch(e){}
  toast("🔔 Dám ti vedieť",pushed?"Upozornenie príde pred odhadovaným preletom.":"Pred odhadovaným preletom zazvoním v appke – nechaj ju otvorenú.");
  haptic(12);
}
$("b-soon").onclick=soonArm;
HOOKS.live.push(()=>soonRender());
HOOKS.view.push(v=>{if(v==="now")soonRender()});
for(const event of ["online","offline"])window.addEventListener(event,soonRender.bind(null));

// Jeden existujúci panel: prvý deň vysvetlí dôvod vrátiť sa, druhý deň vedie k radaru.
function returnCardDay(day,caught){
  return day===1&&caught?1:day===2?2:0;
}
function returnToRadar(){
  // Nežiada polohu ani nespúšťa mávnutie: len privedie hráča k existujúcemu ovládaniu.
  const wave=$("b-wave"),stage=$("stage"),ready=wave&&!wave.disabled&&!wave.hidden;
  const target=ready?wave:stage;
  if(!target)return;
  if(target===stage)stage.tabIndex=-1;
  target.scrollIntoView({block:"center",behavior:RM()?"auto":"smooth"});
  target.focus({preventScroll:true});
}
function tomorrowShow(){
  const today=dayKey(),day=returnCardDay(playDay(),COL.n);
  // N5: kým čaká kartička na odhalenie, pod lietadlom neukazujeme ďalší panel
  const waiting=typeof revealPending==="function"&&revealPending().length>0;
  if(!day||waiting||!LS.get("ctl_onb",0)||!LS.get("ctl_first",0)||LS.get("ctl_tomorrowSeen","")===today||S.view!=="now"){$("tomorrowCard")?.remove();return}
  let c=$("tomorrowCard");
  if(!c){
    const dock=$("waveDock");if(!dock)return;
    c=document.createElement("section");c.id="tomorrowCard";c.className="tomorrowCard";c.setAttribute("aria-labelledby","tomorrowT");dock.append(c);
  }
  // osobný dôvod na zajtra: typ, ktorý bol dnes nad hráčom a kartičku nemá (lietadlá často lietajú v rovnaký čas)
  const pick=day===1?tomorrowPick():tomorrowPickToday(),rem=LS.get("ctl_tomorrowPick",null),reminded=!!(pick&&rem?.on&&rem.k===pick.k);
  const sig=day+"|"+(pick?pick.k+pick.hm+reminded:"");
  if(c.dataset.day===sig)return;
  c.dataset.day=sig;c.classList.toggle("pick",!!pick);
  const remindBtn=pick&&day===1&&pushSupported()&&!KID()?(reminded?'<small class="tomorrowOk">✓ Pripomeniem ti zajtra o '+esc(pick.remHm)+'</small>':'<button type="button" class="btn sec tomorrowRemind" data-tomorrow-remind>🔔 Pripomeň mi zajtra o '+esc(pick.remHm)+'</button>'):"";
  c.innerHTML=(pick?(day===1?
    '<h2 id="tomorrowT">Zajtra okolo '+esc(pick.hm)+' môže letieť '+esc(pick.name)+'</h2>':
    '<h2 id="tomorrowT">Dnes okolo '+esc(pick.hm)+' môže letieť '+esc(pick.name)+'</h2>')+
    '<button type="button" class="linkBtn" data-tomorrow-x aria-label="Zavrieť tip na návrat">×</button>'+
    '<p class="tomorrowWhy">'+(day===1?'Dnes o '+esc(pick.hm)+' bol nad tebou a jeho kartičku ešte nemáš. Lietadlá často lietajú v rovnaký čas. Zajtra navyše 2× míle.':'Jeho kartičku ešte nemáš. Dnes máš 2× míle za body.')+'</p>'+
    remindBtn+(day===2?'<button type="button" class="linkBtn" data-tomorrow-radar>Späť na radar</button>':""):
    (day===1?
    '<h2 id="tomorrowT">Zajtra: 2× míle za získané body</h2>':
    '<h2 id="tomorrowT">Dnes: 2× míle za získané body</h2><button type="button" class="linkBtn" data-tomorrow-radar>Späť na radar</button>')+
    '<button type="button" class="linkBtn" data-tomorrow-x aria-label="Zavrieť tip na návrat">×</button>');
  const remind=c.querySelector("[data-tomorrow-remind]");if(remind)remind.onclick=()=>tomorrowRemind(pick,remind);
  c.querySelector("[data-tomorrow-x]").onclick=()=>{
    LS.set("ctl_tomorrowSeen",dayKey());c.remove();
    const wave=$("b-wave");(wave&&!wave.disabled&&wave.getClientRects().length?wave:$("statusPill"))?.focus({preventScroll:true});
  };
  const radar=c.querySelector("[data-tomorrow-radar]");if(radar)radar.onclick=returnToRadar;
}
// typ videný dnes nad hráčom bez kartičky (najvzácnejší prvý) + čas, kedy letel
function tomorrowPick(){
  const L=LS.get("ctl_seenT",{}),today=dayKey();
  const k=typeof seenMissing==="function"?seenMissing().find(k=>L[k]&&SKD.format(new Date(L[k]))===today):null;
  if(!k)return null;
  const at=Math.floor((L[k]+864e5-10*60e3)/3e5)*3e5,pick={k,name:catGuess(k).name,hm:tomorrowHm(L[k]),remHm:tomorrowHm(at),at};
  const prev=LS.get("ctl_tomorrowPick",null);
  if(prev?.d!==today||prev.k!==k)LS.set("ctl_tomorrowPick",{d:today,k,hm:pick.hm,on:prev?.d===today&&prev.k===k&&prev.on});
  return pick;
}
const tomorrowHm=t=>new Date(t).toLocaleTimeString("sk-SK",{hour:"numeric",minute:"2-digit",timeZone:"Europe/Bratislava"});
// druhý deň: včerajší tip, ak kartičku stále nemá a čas ešte neprešiel (hodinu po ňom tip zmizne)
function tomorrowPickToday(){
  const p=LS.get("ctl_tomorrowPick",null);
  if(!p?.k||p.d===dayKey()||COL.types[p.k]?.n)return null;
  const [h,m]=String(p.hm||"").split(":").map(Number),now=new Date(),local=new Date(now.toLocaleString("en-US",{timeZone:"Europe/Bratislava"}));
  if(!(h>=0)||local.getHours()*60+local.getMinutes()>h*60+m+60)return null;
  return {k:p.k,name:catGuess(p.k).name,hm:p.hm,remHm:p.hm};
}
async function tomorrowRemind(pick,btn){
  btn.disabled=true;let ok=false;
  try{if(PUSH.on||await enablePush(false)){const r=await apiPost("/api/remind",{at:pick.at,kind:"tomorrow",what:pick.name,hm:pick.hm});ok=!!(r&&r.ok)}}catch(e){}
  btn.disabled=false;
  if(!ok){if(PUSH.on)toast("Pripomienku sa nepodarilo nastaviť","Skús to znova o chvíľu.");return}
  LS.set("ctl_tomorrowPick",{d:dayKey(),k:pick.k,hm:pick.hm,on:true});
  toast("🔔 Pripomeniem ti","Zajtra o "+pick.remHm+": "+pick.name+".");haptic(12);
  const c=$("tomorrowCard");if(c)c.dataset.day="";tomorrowShow();
}
HOOKS.caught.push(()=>setTimeout(tomorrowShow,2500));
HOOKS.view.push(tomorrowShow);
document.addEventListener("visibilitychange",()=>{if(!document.hidden)tomorrowShow()});
setTimeout(tomorrowShow,1000);

/* ---------- 9 Moje lietadlá (v162): zbierka konkrétnych lietadiel – každé má vlastnú registráciu ---------- */
// zdroj: stretnutia COL.cx (jedno na lietadlo podľa transpondéra) – typ, aerolinka, registrácia, čas
// krajina registrácie podľa predpony (OM- Slovensko, 9H- Malta, …); bez registrácie = „bez znakov“
const REG_PREFIX=[["OM","SK","Slovensko"],["OK","CZ","Česko"],["HA","HU","Maďarsko"],["OE","AT","Rakúsko"],["SP","PL","Poľsko"],["D","DE","Nemecko"],["G","GB","Spojené kráľovstvo"],["EI","IE","Írsko"],["9H","MT","Malta"],["F","FR","Francúzsko"],["I","IT","Taliansko"],["EC","ES","Španielsko"],["PH","NL","Holandsko"],["OO","BE","Belgicko"],["LX","LU","Luxembursko"],["HB","CH","Švajčiarsko"],["YR","RO","Rumunsko"],["LZ","BG","Bulharsko"],["SX","GR","Grécko"],["CS","PT","Portugalsko"],["TC","TR","Turecko"],["4X","IL","Izrael"],["A6","AE","Spojené arabské emiráty"],["A7","QA","Katar"],["A9C","BH","Bahrajn"],["HZ","SA","Saudská Arábia"],["SU","EG","Egypt"],["OH","FI","Fínsko"],["SE","SE","Švédsko"],["LN","NO","Nórsko"],["OY","DK","Dánsko"],["TF","IS","Island"],["ES","EE","Estónsko"],["YL","LV","Lotyšsko"],["LY","LT","Litva"],["UR","UA","Ukrajina"],["ER","MD","Moldavsko"],["9A","HR","Chorvátsko"],["S5","SI","Slovinsko"],["YU","RS","Srbsko"],["E7","BA","Bosna a Hercegovina"],["Z3","MK","Severné Macedónsko"],["ZA","AL","Albánsko"],["4O","ME","Čierna Hora"],["4L","GE","Gruzínsko"],["EK","AM","Arménsko"],["4K","AZ","Azerbajdžan"],["UP","KZ","Kazachstan"],["T7","SM","San Maríno"],["2","GG","Guernsey"],["M","IM","Ostrov Man"],["VP","BM","Bermudy"],["VQ","BM","Bermudy"],["N","US","USA"],["C","CA","Kanada"],["B","CN","Čína"],["JA","JP","Japonsko"],["HL","KR","Južná Kórea"],["VT","IN","India"],["9V","SG","Singapur"],["VH","AU","Austrália"],["ZS","ZA","Južná Afrika"],["5Y","KE","Keňa"],["ET","ET","Etiópia"],["CN","MA","Maroko"],["TS","TN","Tunisko"],["7T","DZ","Alžírsko"],["AP","PK","Pakistan"],["EP","IR","Irán"],["JY","JO","Jordánsko"],["OD","LB","Libanon"],["9K","KW","Kuvajt"],["A4O","OM","Omán"],["PR","BR","Brazília"],["PP","BR","Brazília"],["PT","BR","Brazília"],["XA","MX","Mexiko"],["CC","CL","Čile"],["LV","AR","Argentína"],["RA","RU","Rusko"],["EW","BY","Bielorusko"]];
const REG_STEPS=[10,25,50,100,250,500,1000,2000,4000];
function regCountry(reg){
  const r=String(reg||"").toUpperCase();if(!r)return null;
  // dlhšia predpona má prednosť (A9C pred A9, 9H pred 9…); N a B bez pomlčky (N123AB, B-1234)
  let best=null;for(const p of REG_PREFIX){const pre=p[0];if((r.startsWith(pre+"-")||(pre.length<=2&&/^(N|JA|HL)$/.test(pre)&&r.startsWith(pre)&&/\d/.test(r[pre.length]||"")))&&(!best||pre.length>best[0].length))best=p}
  return best;
}
function regEntries(){
  const out=[];
  for(const [hex,c] of Object.entries(COL.cx||{})){if(!c||!c.t)continue;
    const reg=String(c.reg||"").toUpperCase().trim();out.push({hex,reg,ty:c.ty||"",al:c.al||"",t:c.t,cc:regCountry(reg)})}
  return out.sort((a,b)=>b.t-a.t);
}
function regStep(n){const next=REG_STEPS.find(x=>x>n);const prev=[0,...REG_STEPS].filter(x=>x<=n).pop();return {next,prev}}
function regRender(){
  const box=$("regAlbum");if(!box)return;
  const all=regEntries(),n=all.length,{next,prev}=regStep(n);
  $("regN").textContent=nf(n);
  if(!n){box.innerHTML=`<p class="lookSub">Každé lietadlo má vlastnú registráciu (napríklad OM-LEX alebo HA-LZB). Keď zamávaš, pribudne sem – aj keď kartičku typu už máš.</p>`;return}
  const pct=next?Math.round((n-prev)/(next-prev)*100):100;
  // krajiny registrácie
  const byC=new Map();for(const e of all){const k=e.cc?e.cc[1]+"|"+e.cc[2]:"?|Bez znakov";byC.set(k,(byC.get(k)||0)+1)}
  const countries=[...byC.entries()].filter(([k])=>!k.startsWith("?")).sort((a,b)=>b[1]-a[1]);
  // flotily podľa aerolinky
  const byA=new Map();for(const e of all){if(!e.al)continue;const a=byA.get(e.al)||{n:0,types:new Map(),regs:[]};a.n++;a.types.set(e.ty,(a.types.get(e.ty)||0)+1);if(e.reg)a.regs.push(e.reg);byA.set(e.al,a)}
  const fleets=[...byA.entries()].sort((a,b)=>b[1].n-a[1].n).slice(0,40);
  const om=all.filter(e=>e.cc&&e.cc[0]==="OM");
  const alName=c=>typeof airlineBrand==="function"&&AIRLINES[c]?AIRLINES[c]:c;
  const tyName=k=>k&&k!=="?"?catGuess(k).name:"neznámy typ";
  box.innerHTML=`${crownsHTML()}<div class="regHero"><b>${nf(n)}</b><span>${pl(n,"lietadlo","lietadlá","lietadiel")}, ktorým si zamával(a)</span>
    <div class="xp"><i style="width:${pct}%"></i></div><small>${next?`Ďalší míľnik: ${nf(next)} lietadiel (ešte ${nf(next-n)})`:"Všetky míľniky splnené 🏆"}</small></div>
    <h3 class="regHead">🌍 Krajiny registrácie · ${countries.length}</h3>
    <div class="regChips">${countries.map(([k,c])=>{const [cc,name]=k.split("|");return `<span class="regChip"><span aria-hidden="true">${flagOf(cc)}</span> ${gameEsc(name)} <b>${c}</b></span>`}).join("")}</div>
    <h3 class="regHead">🛫 Letky aeroliniek</h3><p class="lookSub">Zamávaj rôznym lietadlám jednej aerolinky: 10 bronz, 25 striebro, 50 zlato, 100 platina.</p>
    <ul class="regFleets">${fleets.map(([c,a])=>{const f=fleetBadge(a.n);return `<li><details><summary><b>${f.icon} ${gameEsc(alName(c))}</b><span>${a.n} ${pl(a.n,"lietadlo","lietadlá","lietadiel")}</span></summary>${f.bar}<p class="lookSub">${f.txt}</p>
      <p class="lookSub">${[...a.types.entries()].sort((x,y)=>y[1]-x[1]).map(([t,k])=>gameEsc(tyName(t))+" ×"+k).join(" · ")}</p>
      ${a.regs.length?`<p class="regList">${a.regs.slice(0,60).map(gameEsc).join(" · ")}${a.regs.length>60?" …":""}</p>`:""}</details></li>`}).join("")}</ul>
    ${om.length?`<h3 class="regHead">🇸🇰 Slovenské lietadlá OM- · ${om.length}</h3><p class="regList">${om.map(e=>`<b>${gameEsc(e.reg)}</b> ${gameEsc(tyName(e.ty))}`).join(" · ")}</p>`:""}
    <h3 class="regHead">🕐 Naposledy nové</h3>
    <ul class="regRecent">${all.slice(0,8).map(e=>`<li><span aria-hidden="true">${e.cc?flagOf(e.cc[1]):"✈️"}</span><b>${gameEsc(e.reg||"bez znakov")}</b><small>${gameEsc(tyName(e.ty))}${e.al?" · "+gameEsc(alName(e.al)):""}</small></li>`).join("")}</ul>`;
}
// míľnik zbierky lietadiel: oznámenie a +míle (raz za míľnik)
function regMilestone(){try{
  const n=Object.keys(COL.cx||{}).length,hit=REG_STEPS.filter(x=>x<=n).pop();
  if(hit&&(COL.regStep|0)<hit){const first=COL.regStep==null;COL.regStep=hit;
    if(!first){COL.mi=(COL.mi|0)+Math.min(200,hit);toast("🔖 "+nf(hit)+" rôznych lietadiel!","Míľnik zbierky Moje lietadlá · +"+Math.min(200,hit)+" míľ")}
    LS.set("ctl_col",COL)}
  if(hangarTab==="regs"&&S.view==="col")regRender()}catch(e){}}
HOOKS.caught.push(()=>{if(WB)regMilestone();else setTimeout(regMilestone,1200)});

/* ---------- v225 Prvý deň a návrat ---------- */
// Štartovacia trojka (prvý deň) → zajtrajšie prekvapenie (zamknutá kartička) · upozornenia a zdieľanie po mávnutí · odmena za pozvanie
const STARTER_GIFTS=["B77W","A359","B789","B744","A388","B748","A333","B763","A339","B77L"];
// polovičná kartička ako uvítací darček: celá bude hráčova, keď takému lietadlu zamává
function halfCardGift(pool,from){
  const free=pool.filter(k=>!(COL.types[k]&&(COL.types[k].n||COL.types[k].gift)));
  const k=free[Math.floor(Math.random()*free.length)];if(!k)return null;
  COL.types[k]=COL.types[k]||{n:0,r:typeTier(k),name:catGuess(k).name,first:Date.now()};
  COL.types[k].gift={from,t:Date.now()};LS.set("ctl_col",COL);return k;
}
function starterState(){return LS.get("ctl_starter",null)||{}}
function starterSteps(){
  const st=starterState(),n=COL.n|0;
  return [[n>=1,"Zamávaj prvému lietadlu"],[n>=3,"Zamávaj 3 rôznym lietadlám"],[!!st.col,"Pozri si svoje kartičky v Hangári"]];
}
function dockCard(id){
  let c=$(id);if(c)return c;
  const dock=$("waveDock");if(!dock)return null;
  c=document.createElement("section");c.id=id;c.className="tomorrowCard pick";c.setAttribute("aria-labelledby",id+"T");dock.append(c);return c;
}
function starterShow(){
  const st=starterState(),day=typeof playDay==="function"?playDay():1,today=dayKey();
  const waiting=typeof revealPending==="function"&&revealPending().length>0;
  const show=!KID()&&LS.get("ctl_onb",0)&&S.view==="now"&&!waiting&&(day===1&&!st.done||st.done===today&&!st.seen);
  if(!show){$("starterCard")?.remove();return}
  const steps=starterSteps(),ok=steps.filter(s=>s[0]).length;
  if(ok===3&&!st.done){st.done=today;LS.set("ctl_starter",st);confetti(60);haptic(20);
    if(PUSH.on&&typeof apiPost==="function"){const at=new Date();at.setDate(at.getDate()+1);at.setHours(17,0,0,0);apiPost("/api/remind",{at:at.getTime(),kind:"gift"}).catch(()=>{})}}
  const c=dockCard("starterCard");if(!c)return;
  const sig=ok+"|"+(st.done||"");if(c.dataset.sig===sig)return;c.dataset.sig=sig;
  c.innerHTML=st.done?
    '<h2 id="starterCardT">🎁 Prvý deň zvládnutý!</h2><button type="button" class="linkBtn" data-starter-x aria-label="Zavrieť">×</button>'+
    '<p class="tomorrowWhy">Zajtra sa ti otvorí zamknutá kartička vzácneho lietadla. Príď sa pozrieť.</p>':
    '<h2 id="starterCardT">🎯 Prvý deň: '+ok+'/3</h2>'+
    '<ul class="tomorrowWhy dockSteps">'+steps.map(s=>'<li>'+(s[0]?"✅ ":"⬜ ")+esc(s[1])+'</li>').join("")+'</ul>'+
    '<p class="tomorrowWhy">Za splnenie ťa zajtra čaká zamknutá kartička 🎁</p>';
  const x=c.querySelector("[data-starter-x]");if(x)x.onclick=()=>{const s=starterState();s.seen=1;LS.set("ctl_starter",s);c.remove()};
}
// druhý deň: otvor zamknutú kartičku (polovičnú – celá bude hráčova po mávnutí takému lietadlu)
function starterOpen(){
  const st=starterState();if(!st.done||st.opened||st.done===dayKey()||KID())return;
  const k=halfCardGift(STARTER_GIFTS,"zajtrajšie prekvapenie");st.opened=k||"-";LS.set("ctl_starter",st);
  if(k)setTimeout(()=>{toast("🎁 Zamknutá kartička sa otvorila!",catGuess(k).name+" · keď takému lietadlu zamávaš, bude celá tvoja","#ffcf4f");confetti(80)},2500);
}
HOOKS.view.push(v=>{if(v==="col"&&!starterState().col&&playDay()===1){const s=starterState();s.col=1;LS.set("ctl_starter",s)}});
HOOKS.view.push(()=>setTimeout(starterShow,50));
HOOKS.caught.push(()=>setTimeout(starterShow,2600));
document.addEventListener("visibilitychange",()=>{if(!document.hidden){starterOpen();starterShow()}});
setTimeout(()=>{starterOpen();starterShow()},1200);

// Po overenom mávnutí: pochváľ sa obrázkom + (raz) ponuka upozornení priamo pri akcii, nie schovaná v paneli
function pushCardOk(){
  return !!SOC.api&&!KID()&&!PUSH.on&&!LS.get("ctl_pushAsked",false)&&pushSupported()&&(LS.get("ctl_pushCard",0)|0)<2;
}
function afterWaveShow(a){
  if(!a||KID()||S.view!=="now")return;
  const c=dockCard("afterWave");if(!c)return;
  const canShare=!a.priv&&!a.emg,push=pushCardOk(),v=COL.types[a.type];
  // v245: pozvánka hneď po novej vzácnej kartičke (najviac raz za 7 dní)
  const invite=!!v&&v.n===1&&["r","e","l"].includes(typeTier(a.type))&&Date.now()-LS.get("ctl_inviteNudge",0)>7*864e5;
  if(!canShare&&!push&&!invite){c.remove();return}
  c.dataset.hex=a.hex;
  c.innerHTML='<h2 id="afterWaveT">👋 Zamávané! Čo ďalej?</h2><button type="button" class="linkBtn" data-aw-x aria-label="Zavrieť">×</button>'+
    (push?'<p class="tomorrowWhy">Chceš vedieť, keď nad tebou poletí lietadlo, ktoré ešte nemáš?</p>':"")+
    '<div class="dockActs">'+(push?'<button type="button" class="btn sec" data-aw-push>🔔 Áno, upozorni ma</button>':"")+
    (canShare?'<button type="button" class="btn sec" data-aw-share>📸 Pochváľ sa obrázkom</button>':"")+(invite?'<button type="button" class="btn sec" data-aw-invite>🎁 Pozvať kamaráta</button>':"")+'</div>';
  c.querySelector("[data-aw-x]").onclick=()=>{if(push)LS.set("ctl_pushCard",(LS.get("ctl_pushCard",0)|0)+1);c.remove()};
  const inv=c.querySelector("[data-aw-invite]");if(inv){LS.set("ctl_inviteNudge",Date.now());inv.onclick=inviteShare}
  const sh=c.querySelector("[data-aw-share]");if(sh)sh.onclick=()=>share(a);
  const pu=c.querySelector("[data-aw-push]");if(pu)pu.onclick=()=>{LS.set("ctl_pushCard",9);c.remove();if(isIOS()&&!isStandalone())openPushOffer();else pushAccept()};
  clearTimeout(afterWaveShow.t);afterWaveShow.t=setTimeout(()=>{if($("afterWave")?.dataset.hex===a.hex)$("afterWave").remove()},180e3);
}
HOOKS.caught.push((a,r,o)=>{if(o&&o.upgrading)return;setTimeout(()=>afterWaveShow(a),3200)});
HOOKS.view.push(v=>{if(v!=="now")$("afterWave")?.remove()});

// 🤝 Odmena za pozvanie pre oboch: pozývajúci dostane polovičnú kartičku, keď pozvaný kamarát prvýkrát overene zamáva
function inviteRewardCheck(okN){
  okN=okN|0;const was=LS.get("ctl_invOk",-1)|0;
  if(was<0){LS.set("ctl_invOk",okN);return} // prvé načítanie po aktualizácii: staré pozvania len zapíšeme
  if(okN<=was||KID())return;
  LS.set("ctl_invOk",okN);
  const k=halfCardGift(STARTER_GIFTS,"kamarát, ktorého si pozval(a)");
  toast("🤝 Tvoj kamarát prvýkrát zamával!",k?"Darček pre teba: kartička "+catGuess(k).name+" 🎁":"Ďakujeme, že šíriš Čo to letí? 💚","#ffcf4f");confetti(60);
}
HOOKS.caught.push((a,r,o)=>{if(o&&o.upgrading||!LS.get("ctl_ref","")||LS.get("ctl_refThanks",0)||KID())return;LS.set("ctl_refThanks",1);
  setTimeout(()=>toast("🤝 Kamarát, ktorý ťa pozval, dostal darček","Za tvoje prvé mávnutie. Pozvi aj ty niekoho a dostaneš kartičku.","#ffcf4f"),6000)});

/* ---------- v227 Pre skúsených zberateľov ---------- */
// 🎯 Lovecký zoznam = sledované chýbajúce typy (najviac 3), server pošle upozornenie, keď niektorý letí k hráčovi
const HUNT_MAX=3,DIRW={S:"sever",SV:"severovýchod",V:"východ",JV:"juhovýchod",J:"juh",JZ:"juhozápad",Z:"západ",SZ:"severozápad"};
const huntList=()=>(LS.get("ctl_watchT",[])||[]).filter(k=>!(COL.types[k]&&COL.types[k].n)).slice(-HUNT_MAX);
async function huntSync(force=false){
  if(KID()||typeof apiPost!=="function"||!SOC.api)return;
  const list=huntList(),sig=list.join(",")+"|"+dayKey();
  if(!force&&LS.get("ctl_huntSync","")===sig)return;
  try{const r=await apiPost("/api/hunt",{types:list,names:Object.fromEntries(list.map(k=>[k,catGuess(k).name]))});if(r.ok)LS.set("ctl_huntSync",sig)}catch(e){}
}
setTimeout(()=>huntSync(),9000);
HOOKS.caught.push(()=>{if(LS.get("ctl_watchT",[]).length)setTimeout(()=>huntSync(true),3000)});
// 📍 Kde je teraz?
async function whereNow(types){
  if(!S.pos)return {error:"pos"};
  try{
    const r=await fetch(DEFAULT_PROXY+"/api/where?types="+types.join(",")+"&lat="+(Math.round(S.pos.lat*100)/100)+"&lon="+(Math.round(S.pos.lon*100)/100),{cache:"no-store"});
    if(!r.ok)return {error:r.status};return await r.json();
  }catch(e){return {error:"net"}}
}
function whereText(p){
  const name=catGuess(p.ty).name;
  if(!p.found)return `${name}: teraz nad Slovenskom, Českom ani okolím nelieta.`;
  return `${name}: ${p.km} km na ${DIRW[p.dir]||p.dir}${p.place?" (oblasť: "+p.place+")":""}${p.hdg?", letí na "+(DIRW[p.hdg]||p.hdg):""}${p.alt?", výška "+p.alt.toLocaleString("sk-SK")+" m":""}.${p.soon?" Ak nezmení smer, bude pri tebe asi o "+p.soon+" min 👀":""}`;
}
async function whereShow(types,out){
  if(!out)return;out.hidden=false;out.textContent="📡 Hľadám na radare…";
  const j=await whereNow(types);
  if(!out.isConnected)return;
  if(j.error==="pos"){out.textContent="Najprv povoľ polohu alebo vyber mesto – potrebujem vedieť, odkiaľ rátať vzdialenosť.";return}
  if(j.error||!Array.isArray(j.planes)){out.textContent="Radar teraz neodpovedá. Skús to o chvíľu.";return}
  out.innerHTML=j.planes.map(p=>`<div>${p.found?"📍":"🌫️"} ${esc(whereText(p))}</div>`).join("")+
    (j.planes.some(p=>!p.found)&&!j.planes.every(p=>huntList().includes(p.ty))?'<div class="lookSub">Pridaj si ho do loveckého zoznamu a dám ti vedieť, keď poletí k tebe.</div>':"");
}
function huntListHTML(){
  const L=huntList();
  if(!L.length)return '<div class="huntPanel" style="grid-column:1/-1"><b>🎯 Lovecký zoznam</b><div class="lookSub">Otvor chýbajúcu kartičku a ťukni na 🎯 Chcem získať túto kartičku. Vyber si až 3 lietadlá a dám ti vedieť, keď niektoré poletí k tebe.</div></div>';
  return `<div class="huntPanel" style="grid-column:1/-1"><b>🎯 Lovecký zoznam · ${L.length}/${HUNT_MAX}</b><div class="huntActs">${L.map(k=>`<button class="ghost" data-hunt-open="${esc(k)}">${esc(catGuess(k).name)}</button>`).join("")}<button class="ghost" data-where-all>📍 Kde sú teraz?</button></div><div class="whereOut lookSub" hidden></div></div>`;
}
document.addEventListener("click",e=>{
  const all=e.target.closest("[data-where-all]");
  if(all){whereShow(huntList(),all.closest(".huntPanel")?.querySelector(".whereOut"));haptic(6);return}
  const one=e.target.closest("[data-where]");
  if(one){whereShow([one.dataset.where],one.closest(".mcard")?.querySelector(".whereOut"));haptic(6)}
});

// 🎓 Mentor: odmena, keď pozvaný kamarát získa 5 a 20 kartičiek
function mentorCheck(m){
  if(!m||KID())return;
  const was=LS.get("ctl_mentor",null),now={m5:m.m5|0,m20:m.m20|0};
  if(!was){LS.set("ctl_mentor",now);return} // prvé načítanie: staré úspechy len zapíšeme
  if(now.m5<=(was.m5|0)&&now.m20<=(was.m20|0))return;
  LS.set("ctl_mentor",now);
  const big=now.m20>(was.m20|0);
  COL.pts+=big?40:20;LS.set("ctl_col",COL);grantAch("mentor");
  const k=big?halfCardGift(STARTER_GIFTS,"kamarát, ktorého učíš"):null;
  toast(big?"🎓 Tvoj kamarát má už 20 kartičiek!":"🎓 Tvoj kamarát má už 5 kartičiek!","Mentorská odmena: +"+(big?40:20)+" b"+(k?" a kartička "+catGuess(k).name+" 🎁":""),"#ffcf4f");confetti(60);
}
ACH.push({id:"mentor",i:"🎓",n:"Mentor",h:"Pozvaný kamarát získa 5 kartičiek",soc:1,c:()=>false});
ACH.push({id:"master",i:"🏅",n:"Majster týždňa",h:"Splň majstrovskú výzvu týždňa (Hangár → Rekordy týždňa)",c:()=>false});
ACH.push({id:"record",i:"🏆",n:"Rekordman týždňa",h:"Vyhraj niektorý týždenný rekord: najvyššie, najrýchlejšie alebo najďalej",c:()=>false});

// 🏆 Týždenné rekordy a 🏅 majstrovská výzva
const REC_CAT={alt:["⬆️ Najvyššie","m"],spd:["⚡ Najrýchlejšie","km/h"],far:["🔭 Najďalej od teba","km"]};
const MASTER_TXT={trio:["Trojka za 10 minút","Zamávaj 3 rôznym typom lietadiel do 10 minút."],ten:["Desiatka typov","Zamávaj 10 rôznym typom lietadiel tento týždeň."],rare:["Vzácny úlovok","Zamávaj vzácnemu, epickému alebo legendárnemu lietadlu."],days:["Päť dní pod oblohou","Zamávaj aspoň v 5 rôznych dňoch tohto týždňa."]};
function masterHTML(m){
  if(!m||!MASTER_TXT[m.key])return "";
  const [n,h]=MASTER_TXT[m.key],pct=Math.round(100*Math.min(1,m.prog/m.goal));
  return `<div class="recMaster"><b>🏅 Majstrovská výzva týždňa: ${esc(n)}</b><div class="lookSub">${esc(h)}</div>
    <div class="recBar" role="progressbar" aria-valuemin="0" aria-valuemax="${m.goal}" aria-valuenow="${m.prog}"><i style="width:${pct}%"></i></div>
    <div class="lookSub">${m.done?`✓ Splnené! Si ${m.order}. majster týždňa · odznak Majster týždňa`:`${m.prog}/${m.goal}`}${m.winners&&!m.done?` · splnilo už ${m.winners} ${pl(m.winners,"hráč","hráči","hráčov")}`:""}</div></div>`;
}
function recordsHTML(j){
  const f=(v,u)=>(u==="km"?String(v).replace(".",","):Number(v).toLocaleString("sk-SK"))+" "+u;
  return masterHTML(j.master)+j.cats.map(c=>{const [t,u]=REC_CAT[c.cat]||[c.cat,""];
    const rows=c.rows.length?c.rows.map((r,i)=>`<li class="${r.me?"me":""}"><span>${i===0?"👑":i+1+"."}</span><b>${staffHTML(r.n,r.adm)}</b><em>${esc(r.ty?catGuess(r.ty).name:"")}</em><strong>${f(r.v,u)}</strong></li>`).join(""):'<li><span></span><b class="lookSub">Zatiaľ nikto – buď prvý 👋</b></li>';
    const mine=c.mine&&!c.rows.some(r=>r.me)?`<div class="lookSub">Tvoj najlepší: ${f(c.mine.v,u)} · ${c.mine.rank}. miesto</div>`:"";
    const prev=c.prev?`<div class="lookSub">Minulý týždeň: 👑 ${staffHTML(c.prev.n,c.prev.adm)} · ${f(c.prev.v,u)}</div>`:"";
    return `<section class="recCat"><h3>${t}</h3><ol class="recList">${rows}</ol>${mine}${prev}</section>`}).join("");
}
function recordsRewards(j){
  if(!j||KID())return;
  const m=j.master;
  if(m&&m.done&&LS.get("ctl_master","")!==j.wk){LS.set("ctl_master",j.wk);COL.pts+=30;LS.set("ctl_col",COL);grantAch("master");toast("🏅 Majstrovská výzva splnená!","+30 b · odznak Majster týždňa","#ffcf4f");confetti(80)}
  if(j.cats.some(c=>c.prev&&c.prev.me))grantAch("record");
}
$("goRecords")&&($("goRecords").onclick=()=>{if(typeof openLeague==="function")openLeague("r",true);haptic(6)});
