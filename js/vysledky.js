"use strict";
/* ============ 🏆 Víťazi (v249): ranný súhrn, výsledky týždňa, poradie Dnes a Najviac typov, súper týždňa ============
   Mená a poradie posiela server (len prezývky, ktoré sú aj v lige). Detský režim dostane iba vlastný včerajšok. */
const RECAP={busy:false,wait:0,j:null,kind:"",blob:null};
const LG_DIV=[["d","Týždeň"],["dd","Dnes"],["dt","Typy"],["df","Víťazi"]];
const recapKid=()=>typeof KID==="function"&&KID();
const recapState=()=>LS.get("ctl_recap",{})||{};
const recapMedal=n=>["","🥇","🥈","🥉"][n]||"";
const recapDate=(d,o)=>{const t=new Date(d+"T12:00:00Z"),l=I18N.lang==="cs"?"cs-CZ":"sk-SK";return t.toLocaleDateString(l,{timeZone:"UTC",...o})};
function recapWeekText(wk){const e=new Date(Date.parse(wk+"T12:00:00Z")+6*864e5).toISOString().slice(0,10);return recapDate(wk,{day:"numeric",month:"numeric"})+" – "+recapDate(e,{day:"numeric",month:"numeric"})}
const recapPeople=n=>pl(n,"hral 1 človek","hrali "+n+" ľudia","hralo "+n+" ľudí");
const recapWaves=n=>nf(n)+" "+pl(n,"mávnutie","mávnutia","mávnutí");
// ráno sa ukáže len hráčovi, ktorý už pred dneškom niečo zamával, a najviac raz za deň
function recapDue(){
  const st=recapState();
  return !!SOC.api&&!!LS.get("ctl_onb",0)&&(COL.n|0)>0&&!st.off&&st.d!==dayKey()&&careerFlights().some(c=>SKD.format(new Date(c.t))!==dayKey());
}
// čo ukázať: v novom týždni najprv vyhlásenie týždňa, inak včerajšok
function recapPick(j,st=recapState()){
  if(!j||!j.d)return "";
  // vyhlásenie týždňa má zmysel len do stredy
  if(!j.kid&&j.wk&&st.w!==j.wk.wk&&Date.parse(dayKey())-Date.parse(j.wk.wk)<10*864e5)return "w";
  return j.kid?(j.d.me.n>0?"k":""):j.d.players>=3?"d":"";
}
function recapPodium(top){
  const p=top.slice(0,3),order=p.length===3?[p[1],p[0],p[2]]:p;
  return '<div class="rcPod">'+order.map(r=>'<div class="'+(r===p[0]?"first":"")+(r.me?" me":"")+'"><span aria-hidden="true">'+(recapMedal(r.r)||r.r+".")+"</span><b>"+staffHTML(r.n,r.adm)+"</b><small>"+nf(r.w)+" 👋</small></div>").join("")+"</div>";
}
const recapRow=(icon,label,x,sub)=>'<div class="rcRow">'+icon+"<div>"+label+": <b>"+staffHTML(x.n,x.adm)+"</b><small>"+sub+"</small></div></div>";
const recapIcon=i=>'<span class="rcIco" aria-hidden="true">'+i+"</span>";
const recapNew=n=>n?" · "+n+" "+pl(n,"nová kartička","nové kartičky","nových kartičiek"):"";
function recapDayHTML(j){
  const d=j.d,me=d.me;
  if(j.kid)return '<div class="rcMe"><b>'+recapWaves(me.n)+"</b><span>Pekný deň na oblohe!"+recapNew(me.nc)+"</span></div>";
  const main=me.n?"<b>"+me.r+". miesto</b><span>"+recapWaves(me.n)+recapNew(me.nc)+"<br>"+(me.gap?"Na vyššie miesto ti chýbalo "+me.gap+" 👋":"Včera nikto nemal viac 👑")+"</span>"
    :"<b>Dnes môžeš vyhrať ty</b><span>Pozri, kto včera mával najviac</span>";
  const art=d.rare&&'<img src="'+cardArtURL("",catGuess(d.rare.ty).code,true)+'" alt="" width="36" height="54">';
  return '<div class="rcMe">'+main+"</div>"+recapPodium(d.top)
    +(d.rare?recapRow(art,"Najvzácnejší úlovok",d.rare,esc(catGuess(d.rare.ty).name)):"")
    +(d.types?recapRow(recapIcon("🎨"),"Najviac typov",d.types,d.types.c+" "+pl(d.types.c,"typ","rôzne typy","rôznych typov")+" za jeden deň"):"")
    +(d.jump?recapRow(recapIcon("🚀"),"Skokan dňa",d.jump,nf(d.jump.x,1)+"× viac mávnutí ako zvyčajne"):"")
    +'<p class="rcAll">Včera '+recapPeople(d.players)+" · "+nf(d.planes)+" "+pl(d.planes,"lietadlo","lietadlá","lietadiel")+"</p>";
}
function recapWeekHTML(j){
  const w=j.wk,me=w.me,up=me.prev?me.prev-me.r:0;
  const main=me.n?"<b>"+me.r+". miesto v lige</b><span>"+recapWaves(me.n)+(up>0?" · o "+up+" "+pl(up,"miesto","miesta","miest")+" lepšie ako minule":"")+(me.med?"<br>"+recapMedal(me.med)+" Medailu nájdeš v Kariére":"")+"</span>"
    :"<b>Nový týždeň, nová šanca</b><span>Všetci začínajú od nuly</span>";
  const rv=w.rival,R=j.rival;
  return '<div class="rcMe">'+main+"</div>"+recapPodium(w.top)
    +(rv?recapRow(recapIcon("⚔️"),"Tvoj súper",rv,"Skončilo to "+rv.my+" : "+rv.w+" · "+(rv.my>rv.w?"vyhral(a) si!":rv.my<rv.w?"tentoraz vyhral súper":"remíza")):"")
    +(w.types?recapRow(recapIcon("🎨"),"Najviac typov",w.types,w.types.c+" "+pl(w.types.c,"typ","rôzne typy","rôznych typov")+" za týždeň"):"")
    +(w.loyal?recapRow(recapIcon("💪"),"Najvernejší hráč",w.loyal,w.loyal.c+" "+pl(w.loyal.c,"deň","dni","dní")+" s mávnutím"):"")
    +(R?recapRow(recapIcon("⚔️"),R.ok?"Tvoj súper na tento týždeň":"Súper na tento týždeň",R,R.ok?"Výzva platí do nedele":"Mal podobný výsledok ako ty"):"");
}
function recapShow(kind,auto){
  const m=$("recapM"),j=RECAP.j,kid=!!j.kid,week=kind==="w",rival=week&&j.rival&&!j.rival.ok;
  RECAP.kind=kind;RECAP.blob=null;
  $("recapT").textContent=week?"🏆 Týždeň sa skončil":"Včera na oblohe";
  $("recapD").textContent=week?recapWeekText(j.wk.wk)+" · "+recapPeople(j.wk.players):recapDate(j.d.day,{weekday:"long",day:"numeric",month:"long"});
  $("recapB").innerHTML=week?recapWeekHTML(j):recapDayHTML(j);
  $("recapGo").textContent=rival?"⚔️ Beriem výzvu":"👋 Idem mávať";
  $("recapPush").hidden=kid||LS.get("ctl_amp",false)&&PUSH.on||!(pushSupported()||isIOS());
  $("recapShare").hidden=kid||!(week?j.wk.me.n:j.d.me.n);
  $("recapOff").textContent=auto?"Ráno neukazovať":"Zavrieť";$("recapOff").dataset.off=auto?"1":"";
  m.returnFocus=$("statusPill");m.classList.add("on");
  useMark("recap_seen");if(week)useMark("week_seen");
  if(week&&j.wk.me.med&&auto)confetti(70);
  if(!$("recapShare").hidden)recapDraw().then(b=>{RECAP.blob=b}).catch(()=>{});
}
async function recapLoad(){
  const r=await apiPost("/api/recap",{}),j=await r.json();
  if(!r.ok||!j||!j.d)throw Error("recap");
  // detský profil: aj keby server ešte o režime nevedel, mená a poradie sa neukážu
  if(recapKid()&&!j.kid)return RECAP.j={kid:1,d:{day:j.d.day,me:{n:j.d.me.n,nc:j.d.me.nc}}};
  RECAP.j=j;if(j.med)LS.set("ctl_lgMed",j.med);
  return j;
}
async function recapTry(){
  if(RECAP.busy||TOGETHER.shown||document.hidden||!recapDue()||!togetherQuiet())return;
  // lietadlo nad hlavou má prednosť, súhrn počká najviac minútu
  const a=S.top;if(a&&firstWaveEligible(a)&&!SOC.waved[dayKey()+a.hex]&&RECAP.wait++<15)return;
  RECAP.busy=true;
  try{
    const j=await recapLoad(),kind=recapPick(j),st=recapState();
    if(kind&&(!togetherQuiet()||TOGETHER.shown||document.hidden))return; // medzitým sa otvorilo iné okno
    LS.set("ctl_recap",{...st,d:dayKey(),...(kind==="w"?{w:j.wk.wk}:{})});
    if(kind){TOGETHER.shown=true;recapShow(kind,true)}
  }catch(e){RECAP.wait=-60} // skús to znova až o pár minút
  finally{RECAP.busy=false}
}
// ručné otvorenie z ligy alebo z upozornenia
async function recapOpen(kind=""){
  try{
    const j=await recapLoad(),k=kind==="w"&&j.wk?"w":kind==="d"&&!j.kid&&j.d.players>=3?"d":kind?"":recapPick(j);
    if(!k){toast("Včera bolo na oblohe pokojne","Výsledky ukážeme, keď zamávajú aspoň traja hráči.");return}
    LS.set("ctl_recap",{...recapState(),d:dayKey(),...(k==="w"?{w:j.wk.wk}:{})});TOGETHER.shown=true;
    if(leagueDialog.open)leagueDialog.close();
    recapShow(k,false);
  }catch(e){toast("Výsledky sa nepodarilo načítať","Skús to o chvíľu znova.")}
}
/* ---------- obrázok na zdieľanie: len môj výsledok, žiadne cudzie mená ani miesto ---------- */
async function recapDraw(){
  const j=RECAP.j,week=RECAP.kind==="w",me=week?j.wk.me:j.d.me,W=1080,H=1350,cv=document.createElement("canvas"),x=cv.getContext("2d"),css=getComputedStyle(document.documentElement);
  const gold=css.getPropertyValue("--brand-signal").trim()||"gold",night=css.getPropertyValue("--brand-night").trim()||"black",white="white";
  cv.width=W;cv.height=H;
  const im=new Image();im.src=shareAskPlane().art;
  await Promise.all([im.decode().catch(()=>{}),document.fonts?.load("900 80px Unbounded").catch(()=>{}),document.fonts?.load("700 40px Inter").catch(()=>{})]);
  x.fillStyle=night;x.fillRect(0,0,W,H);
  if(im.naturalWidth){const s=Math.max(W/im.naturalWidth,720/im.naturalHeight),w=im.naturalWidth*s,h=im.naturalHeight*s;x.save();x.beginPath();x.rect(0,0,W,720);x.clip();x.drawImage(im,(W-w)/2,(720-h)/2,w,h);x.restore()}
  x.save();x.fillStyle=night;for(let y=0;y<190;y+=2){x.globalAlpha=.75*(1-y/190);x.fillRect(0,y,W,2)}for(let y=430;y<720;y+=2){x.globalAlpha=(y-430)/290;x.fillRect(0,y,W,2)}x.restore();
  x.fillStyle=white;x.font="900 46px Unbounded, sans-serif";x.fillText(("Čo to letí?"),64,104);
  x.font="800 46px Inter, sans-serif";x.fillText((week?"Môj týždeň v lige":"Včera na oblohe"),64,660,950);
  x.fillStyle=gold;x.font="900 170px Unbounded, sans-serif";x.fillText(me.r+". "+("miesto"),58,850,960);
  x.fillStyle=white;x.font="800 54px Inter, sans-serif";x.fillText((recapWaves(me.n)),64,950,950);
  x.font="600 40px Inter, sans-serif";x.fillText((me.med?recapMedal(me.med)+" ":"")+(recapPeople(week?j.wk.players:j.d.players)),64,1024,950);
  x.fillStyle=gold;x.beginPath();x.roundRect(64,1120,W-128,166,36);x.fill();
  x.fillStyle=night;x.textAlign="center";x.font="900 46px Unbounded, sans-serif";x.fillText(("Porazíš ma?"),W/2,1194,880);x.font="800 40px Inter, sans-serif";x.fillText("cotoleti.app",W/2,1252);
  return new Promise(r=>cv.toBlob(r,"image/jpeg",.92));
}
const recapClose=()=>closeModal($("recapM"));
$("recapGo").onclick=async()=>{
  const j=RECAP.j,take=RECAP.kind==="w"&&j&&j.rival&&!j.rival.ok;recapClose();
  if(take)await rivalAccept();
};
$("recapShare").onclick=async()=>{const b=RECAP.blob||await recapDraw().catch(()=>null);if(!b)return;useMark("recap_share");recapClose();
  await shareBlob(b,"vysledok-co-to-leti.jpg","👋 "+(RECAP.kind==="w"?"Môj týždeň v lige":"Môj včerajšok na oblohe")+": "+(RECAP.kind==="w"?RECAP.j.wk.me:RECAP.j.d.me).r+". miesto ✈️ Porazíš ma? "+shareAskLink())};
$("recapOff").onclick=()=>{if($("recapOff").dataset.off){LS.set("ctl_recap",{...recapState(),off:1});useMark("recap_off");recapToggle();toast("Ranný súhrn je vypnutý","Zapneš ho v Nastaveniach.")}recapClose()};
$("recapPush").onclick=async()=>{recapClose();if(await resultPush("am")){useMark("recap_push");toast("🔔 Hotovo","Výsledky ti prídu ráno o 8:00, len keď hráš.")}};
// zapne jedno upozornenie; na iPhone najprv návod na pridanie na plochu
async function resultPush(name){
  const on=()=>PUSH.on&&LS.get(pushPrefs[name][1],false);
  if(!on())await changePushPref(name);
  return on();
}
function recapToggle(){const on=!recapState().off,b=$("t-recap");b.classList.toggle("on",on);b.setAttribute("aria-checked",String(on))}
$("t-recap").onclick=()=>{const st=recapState();LS.set("ctl_recap",{...st,off:st.off?0:1});recapToggle()};
recapToggle();

/* ---------- ⚔️ súper týždňa ---------- */
async function rivalAccept(){
  try{
    const r=await apiPost("/api/rival",{}),j=await r.json();if(!r.ok||!j.ok)throw Error("rival");
    if(SOC.dv&&SOC.dv.j)SOC.dv.j.rival=j.rival;useMark("rival_ok");
    toast("⚔️ Výzva platí!","Do nedele vyhrá ten, kto viac mával. Stav nájdeš v Lige.");renderRival();if(leagueDialog.open)renderLeague();
  }catch(e){toast("Teraz sa to nepodarilo","Skús to o chvíľu znova.")}
}
const rivalScore=r=>r.my>r.w?"Vedieš o "+(r.my-r.w):r.my<r.w?"Chýba ti "+(r.w-r.my):"Zatiaľ remíza";
// riadok na Oblohe pod ligou (len prijatá výzva)
function renderRival(){
  const r=SOC.dv&&SOC.dv.j&&SOC.dv.j.rival,el=$("hlRival");if(!el)return;
  el.hidden=!(r&&r.ok)||recapKid();
  if(!el.hidden)el.innerHTML="⚔️ "+staffHTML(r.n,r.adm)+" "+r.w+" : "+r.my+" ty · "+rivalScore(r)+" 👋";
}
function rivalHTML(j){
  const r=j&&j.rival;if(!r)return "";
  return '<div class="rcRival"><div><small>⚔️ Súper týždňa</small><b>'+staffHTML(r.n,r.adm)+"</b><span>"+(r.ok?"Ty "+r.my+" : "+r.w+" · "+rivalScore(r)+" 👋":"Máva podobne ako ty. Kto bude mať do nedele viac?")+"</span></div>"
    +(r.ok?"":'<button type="button" class="btn pri" id="rivalGo">Beriem výzvu</button>')+"</div>";
}

/* ---------- pohľady v Lige: Dnes, Najviac typov, Víťazi ---------- */
const divView=t=>t==="dd"||t==="dt"||t==="df";
function rankView(){
  const v=LG==="dd"?"day":LG==="dt"?"types":"fame";SOC.rk=SOC.rk||{};
  const j=leagueData("rank-"+v,LG,"/api/rank",{v},()=>SOC.rk[v],x=>{SOC.rk[v]=x;if(x.j&&x.j.med)LS.set("ctl_lgMed",x.j.med)},60e3,x=>Array.isArray(x?.rows||x?.weeks));
  if(j)useMark("rank_"+v);
  return j;
}
function rankNote(j,u){return !j.rank?u==="t"?"Zamávaj a zaradíme ťa do poradia":"Dnes ešte nemáš mávnutie do ligy. Zamávaj a si v hre 👋":j.gap?"Na vyššie miesto ti chýba "+j.gap+" "+(u==="t"?pl(j.gap,"typ","typy","typov"):"👋"):"Vedieš 👑"}
function fameHTML(j){
  const m=j.med||[0,0,0],mine=m[0]+m[1]+m[2];
  return '<div class="lookSub">Tvoje medaily z ligy: '+(mine?m.map((n,i)=>n?recapMedal(i+1)+" "+n:"").filter(Boolean).join(" · "):"zatiaľ žiadna, dostanú ju prví traja každý týždeň")+"</div>"
    +(j.weeks.length?j.weeks.map(w=>'<div class="rcFame"><small>'+recapWeekText(w.wk)+"</small>"+w.top.map(r=>"<div"+(r.me?' class="me"':"")+"><span>"+recapMedal(r.r)+"</span><b>"+staffHTML(r.n,r.adm)+"</b><em>"+nf(r.w)+" 👋</em></div>").join("")+"</div>").join("")
      :'<div class="lookSub" style="padding:8px 0">Prvých víťazov vyhlásime v pondelok ráno 🏆</div>');
}
const leagueMedals=()=>{const m=LS.get("ctl_lgMed",null);return Array.isArray(m)?m.reduce((s,n)=>s+(n|0),0):0};
$("kraje").addEventListener("click",e=>{
  if(e.target.closest("#rivalGo"))rivalAccept();
  else if(e.target.closest("#recapDayBtn"))recapOpen("d");
  else if(e.target.closest("#recapWeekBtn"))recapOpen("w");
  else if(e.target.closest("#ovGo"))resultPush("ov").then(ok=>{if(ok){toast("🔔 Hotovo","Keď ťa niekto predbehne, dáme ti vedieť. Najviac raz denne.");renderLeague()}});
});

function resultsFromHash(){
  const h=location.hash;if(!/^#(vcera|liga)$/.test(h))return;
  try{history.replaceState(null,"",location.pathname)}catch(e){}
  setTimeout(()=>h==="#vcera"?recapOpen():recapKid()||openLeague("d"),1200);
}
resultsFromHash();addEventListener("hashchange",resultsFromHash);
if(!ROBOT)setInterval(recapTry,4000);
