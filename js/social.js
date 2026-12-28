"use strict";
/* ============ 👋 Mávanie lietadlám + živé Slovensko ============ */
const SOC={api:MYPROXY||"",data:null,busy:false,waved:LS.get("ctl_waved",{}),local:{}};
// tajné id (nikdy neodchádza v odkazoch) – staré id z odkazov sa nahrádza novým
SOC.cid=(()=>{let v=LS.get("ctl_cid","");// pozor: staré id majú 26 znakov (24 B) – musia ostať platné, inak by appka pri každom spustení vyrobila nového hráča
if(!/^v2[A-Za-z0-9]{24,30}$/.test(v)){const b=new Uint8Array(30);crypto.getRandomValues(b);v="v2"+Array.from(b,x=>"ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789"[x%56]).join("").slice(0,30);LS.set("ctl_cid",v);LS.set("ctl_tok","");LS.set("ctl_pid","")}return v})();
/* identita: server vydá podpísaný token, bez neho sa nič nezapočíta */
let TOK=LS.get("ctl_tok",""),PID=LS.get("ctl_pid",""),FK=LS.get("ctl_fk","");
// pozvánkový kľúč platí 24 h – obnov ho, ak je starší
if(Date.now()-LS.get("ctl_fkT",0)>12*3600e3)FK="";
function newIdentity(){["ctl_cid","ctl_tok","ctl_pid","ctl_fk"].forEach(k=>LS.set(k,""));location.reload()}
// Overenie identity po štarte, návrate z pozadia a návrate internetu.
// Neplatnosť účtu potvrdzuje výhradne server; výpadok siete nikdy nemaže zbierku.
SOC.authVerified=false;SOC.authChecked=0;SOC.resetting=false;SOC.moved=false;
async function apiRequest(url,options,timeout=11000,readJSON=false){
  const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),timeout);
  try{
    const response=await fetch(url,{...options,signal:ctl.signal});
    if(readJSON){
      const data=response.ok?await response.json():readJSON==="all"?await response.json().catch(()=>null):null;
      return {ok:response.ok,status:response.status,headers:response.headers,data};
    }
    return response;
  }finally{clearTimeout(timer)}
}
async function ensureTok(force=false){
  if(!storageCurrent()||!SOC.api||SOC.resetting||SOC.moved||(!TOK&&!LS.get("ctl_onb",0)))return "";
  if(SOC.helloP)return SOC.helloP;
  if(!force&&TOK&&FK&&SOC.authVerified&&Date.now()-SOC.authChecked<60000)return TOK;
  if(!navigator.onLine)return "";
  if(!TOK&&typeof refreshAccountStatus==="function"){
    await refreshAccountStatus();
    if(accountNeedsChoice())return "";
    if(SOC.helloP)return SOC.helloP;
  }
  if(SOC.helloNext&&Date.now()<SOC.helloNext)return "";
  SOC.helloP=(async()=>{
    // v226: prvý výpadok siete (prebudenie mobilu) sa skúsi znova o 2 s a nehlási sa; hlási sa až opakovaný
    const fail=er=>{SOC.helloErr=er;SOC.helloFail=(SOC.helloFail||0)+1;const quiet=er==="net"&&(SOC.helloFail===1||!navigator.onLine||document.hidden);SOC.helloNext=Date.now()+(er==="net"&&SOC.helloFail===1?2e3:Math.min(120e3,10e3*SOC.helloFail));SOC.authVerified=false;if(!quiet)errBeacon("hello "+er)};
    try{
      const r=await apiRequest(SOC.api+"/api/hello",{method:"POST",headers:{"Content-Type":"text/plain"},cache:"no-store",body:JSON.stringify({id:SOC.cid,tok:LS.get("ctl_tok0",""),epoch:LS.get("ctl_reset_epoch",0),r:LS.get("ctl_ref",""),kid:typeof KID==="function"&&KID()?1:0})});
      const j=await r.json().catch(()=>({error:"json"}));
      if(r.status===409&&j.error==="reset"&&Number.isSafeInteger(j.epoch)&&j.epoch>Number(LS.get("ctl_reset_epoch",0))&&!LS.get("ctl_tok0","")){
        // Nové zariadenie (ešte nikdy nemalo token): nie je to stará sezóna, len prevezmeme číslo sezóny a skúsime znova. Nič nemažeme.
        LS.set("ctl_reset_epoch",j.epoch);SOC.helloP=null;
        return ensureTok(true);
      }
      if(r.status===409&&j.error==="reset"&&Number.isSafeInteger(j.epoch)&&j.epoch>Number(LS.get("ctl_reset_epoch",0))){
        // Presne overená vyššia generácia. Počas prechodu nepúšťame ďalšie API volania.
        SOC.resetting=true;SOC.authVerified=false;
        LSP.clear();try{for(const k of Object.keys(localStorage))if(k.startsWith("ctl_")||k.startsWith("nm_"))localStorage.removeItem(k)}catch(e){}
        LS.set("ctl_reset_epoch",j.epoch);TOK="";PID="";FK="";SOC.cid="";
        toast("🆕 Nová testovacia sezóna","Všetci hráči začínajú od nuly.");
        setTimeout(()=>location.reload(),150);
        return "";
      }
      if(j.error==="moved"&&r.status===401){
        // Prenos na iné zariadenie NESMIE sám zmazať lokálnu zbierku.
        SOC.moved=true;SOC.authVerified=false;
        toast("🔁 Účet je na inom zariadení","Táto zbierka ostala v mobile. Kontaktuj podporu pred vytvorením novej.");
        return "";
      }
      if(!r.ok||!j.tok||!j.pid){fail(r.status+"/"+(j.error||"?"));return ""}
      const was=!!SOC.helloFail;SOC.helloErr="";SOC.helloFail=0;SOC.helloNext=0;
      LS.set("ctl_reset_epoch",j.epoch||0);LS.set("ctl_tok0",j.tok);TOK=j.tok;LS.set("ctl_tok",TOK);
      PID=j.pid;LS.set("ctl_pid",PID);FK=j.fk||"";LS.set("ctl_fk",FK);LS.set("ctl_fkT",Date.now());
      SOC.authVerified=true;SOC.authChecked=Date.now();
      if(typeof syncNicknameProfile==="function"&&j.nickname)syncNicknameProfile(j.nickname);
      if(was)setTimeout(()=>typeof flushWq==="function"&&flushWq(),500);
    }catch(e){fail("net")}
    return SOC.authVerified?TOK:"";
  })().finally(()=>{SOC.helloP=null});
  return SOC.helloP;
}
async function apiPost(path,obj,readJSON=false){
  const tok=await ensureTok();
  if(!tok||!SOC.authVerified||SOC.resetting||SOC.moved||!storageCurrent())throw Error("auth_pending");
  const r=await apiRequest(SOC.api+path,{method:"POST",headers:{"Content-Type":"text/plain"},body:JSON.stringify({...obj,id:SOC.cid,tok})},path==="/api/xfer"||path.startsWith("/api/account/")?30000:11000,readJSON&&"all");
  if(r.status===401){SOC.authVerified=false;SOC.authChecked=0;SOC.helloNext=0}
  return r;
}
const posR=()=>S.pos?{lat:Math.round(S.pos.lat*100)/100,lon:Math.round(S.pos.lon*100)/100}:{};
const KRAJ={BA:[48.15,17.11,"Bratislavský"],TT:[48.38,17.59,"Trnavský"],TN:[48.89,18.04,"Trenčiansky"],NR:[48.31,18.08,"Nitriansky"],ZA:[49.22,18.74,"Žilinský"],BB:[48.74,19.15,"Banskobystrický"],PO:[49.0,21.24,"Prešovský"],KE:[48.72,21.26,"Košický"],PH:[50.088,14.42,"Pražský"],SC:[50.147,14.103,"Středočeský"],JC:[48.975,14.474,"Jihočeský"],PL:[49.747,13.378,"Plzeňský"],KV:[50.231,12.872,"Karlovarský"],UL:[50.661,14.032,"Ústecký"],LB:[50.767,15.056,"Liberecký"],HK:[50.209,15.833,"Královéhradecký"],PA:[50.038,15.779,"Pardubický"],VY:[49.396,15.591,"Vysočina"],JM:[49.195,16.608,"Jihomoravský"],OL:[49.594,17.251,"Olomoucký"],ZL:[49.226,17.667,"Zlínský"],MS:[49.835,18.282,"Moravskoslezský"],XX:[0,0,"Zo zahraničia"]};
const KRAJ_CZ=new Set(["PH", "SC", "JC", "PL", "KV", "UL", "LB", "HK", "PA", "VY", "JM", "OL", "ZL", "MS"]);
function krajOf(p){
  if(typeof czTown==="function"){const cz=czTown(p);if(cz)return cz.t[3]}
  if(!p||p.lat<47.72||p.lat>49.62||p.lon<16.83||p.lon>22.57)return "XX";
  let best="BA",bd=1e9;
  for(const [k,v] of Object.entries(KRAJ)){if(k==="XX"||KRAJ_CZ.has(k))continue;const d=Math.hypot(p.lat-v[0],(p.lon-v[1])*Math.cos(rad(48.7)));if(d<bd){bd=d;best=k}}
  return best;
}
// deň podľa slovenského času (rovnako ako server), aj keď je mobil v inom pásme
const SKD=new Intl.DateTimeFormat("sv-SE",{timeZone:"Europe/Bratislava"});
const dayKey=()=>SKD.format(new Date());
const dayAgo=n=>SKD.format(new Date(Date.now()-n*864e5));
const ludia=n=>n===1?"človek":n>=2&&n<=4?"ľudia":"ľudí";
// sloveso k počtu ľudí: 1 zamával, 2–4 zamávali, 5+ zamávalo
const zam=n=>n===1?"zamával":n>=2&&n<=4?"zamávali":"zamávalo";

ACH.push({id:"discover",i:"🧭",n:"Objaviteľ – prvý na Slovensku",h:"Buď prvý na Slovensku, kto overí tento typ lietadla",c:()=>false},{id:"mayor",i:"🏛️",n:"Starosta oblohy",h:"Maj najviac mávnutí vo svojom meste za celý mesiac",c:()=>false},{id:"together",i:"👯",n:"Spoločné mávnutie s kamarátom",h:"Zamávaj tomu istému lietadlu ako tvoj kamarát",soc:1,c:()=>false},{id:"wave",i:"👋",n:"Prvé mávnutie",h:"Ťukni na 👋 Mávni pri lietadle nad tebou",pr:()=>[LS.get("ctl_waveN",0)|0,1],c:()=>(LS.get("ctl_waveN",0)|0)>=1},{id:"wave10",i:"🙌",n:"10 mávnutí",h:"Zamávaj 10-krát",pr:()=>[LS.get("ctl_waveN",0)|0,10],c:()=>(LS.get("ctl_waveN",0)|0)>=10},{id:"recruit",i:"🤝",n:"Náborár · priviesť kamaráta",h:"Pošli kamarátovi odkaz – keď si appku otvorí, odznak je tvoj",soc:1,c:()=>false});
if(typeof DAILY_POOL!=="undefined")DAILY_POOL.push({id:"wave",i:"👋",n:"Zamávaj lietadlu",h:"Ťukni na „Mávni“ pri lietadle nad tebou",ev:true});

async function socPoll(){
  if(!SOC.api||SOC.busy||document.hidden)return;
  SOC.busy=true;
  try{
    const hs=S.list.filter(a=>a.el>0).slice(0,15).map(a=>a.hex);
    if(typeof TR!=="undefined"&&TR&&TR.hex&&!hs.includes(TR.hex))hs.push(TR.hex);
    await ensureTok();const pr=posR();
    // id a token v tele požiadavky, nie v adrese (nekončia v záznamoch)
    const r=await apiRequest(`${SOC.api}/api/sky`,{method:"POST",cache:"no-store",headers:{"Content-Type":"text/plain"},body:JSON.stringify({id:SOC.cid,tok:TOK,...pr,hexes:hs.join(","),ad:LS.get("ctl_adopt","")||undefined})},11000,true);
    if(!storageCurrent()||SOC.resetting||SOC.moved)return;
    if(r.ok){SOC.data=r.data;SOC.back=SOC.data.flags&&SOC.data.flags.social==="min"?4:1;socRender();if(SOC.data.myInvites>0)grantAch("recruit");
      // 👋 koľko ľudí prišlo cez tvoje odkazy (a ozvi sa, keď pribudne)
      {const n=SOC.data.myInvites|0,was=LS.get("ctl_inv",0)|0,el=$("invCount");if(el){el.hidden=!n;el.textContent=n?`👋 Cez tvoje odkazy ${n===1?"prišiel":n<5?"prišli":"prišlo"} ${n} ${ludia(n)}`:""}
        // 🎁 za každého nového spottera cez tvoj odkaz +100 míľ
        if(n>was){LS.set("ctl_inv",n);if(LS.get("ctl_invSeen",0)){COL.mi=(COL.mi|0)+100*(n-was);LS.set("ctl_col",COL);toast("👋 Cez tvoj odkaz prišiel nový spotter!","+"+100*(n-was)+" míľ ✈ · spolu už "+n)}LS.set("ctl_invSeen",1)}}
      if(typeof inviteRewardCheck==="function"&&SOC.data.myInvitesOk!=null)inviteRewardCheck(SOC.data.myInvitesOk);
      if(typeof mentorCheck==="function"&&SOC.data.myMentor)mentorCheck(SOC.data.myMentor);
      const gk=dayKey()+SOC.data.goldMine;if(SOC.data.goldMine&&LS.get("ctl_goldWon","")!==gk&&typeof goldenWon==="function")goldenWon(null)}
    else if(r.status===429||r.status>=500)SOC.back=Math.min(8,(SOC.back||1)*2);
  }catch(e){SOC.back=Math.min(8,(SOC.back||1)*2)}
  finally{SOC.busy=false;if(!SOC.data&&leagueDialog.open&&LG!=="d"&&LG!=="f")renderLeague()}
}
function planeWaves(hex){
  const d=SOC.data&&SOC.data.planes&&SOC.data.planes[hex],l=SOC.local[hex];
  if(!d&&!l)return {total:0,emoji:{}};
  if(!d)return l;if(!l)return d;
  return d.total>=l.total?d:l;
}

/* 🏆 Súťažný pulz: iba overené týždenné mávnutia z existujúcej divízie; bez nových herných odmien. */
function competitionPulseModel(j){
  if(!j||!j.div)return {eyebrow:"🏅 Tvoja týždenná liga",title:"Nastúp do divízie",detail:"Zamávaj overenému lietadlu s GPS a získaš prvé miesto v ligovej tabuľke.",pct:0};
  const rows=Array.isArray(j.rows)?j.rows:[],my=rows.find(r=>r.me);
  if(!my)return {eyebrow:divName(j),title:"Pozri svoje poradie",detail:"Prebieha aktualizácia výsledkov tvojej divízie.",pct:0};
  const rank=rows.findIndex(r=>r.me)+1,up=rank>1?rows[rank-2]:null,down=rank===1?rows[1]:null;
  const count=Math.max(1,j.of||rows.length),mine=Math.max(0,Number(my.w)||0);
  if(up){const gap=Math.max(1,Math.floor((Number(up.w)||0)-mine)+1);
    return {eyebrow:divName(j)+" · "+rank+". z "+count,title:"Do vyššieho miesta: "+gap+" 👋",detail:"Najbližší súper: "+String(up.n||"Spotter")+". Rátajú sa overené mávnutia, najviac 100 za deň.",pct:Math.max(0,Math.min(100,Math.round(100*mine/Math.max(mine+gap,Number(up.w)||1))))};}
  if(down){const lead=Math.max(0,mine-(Number(down.w)||0));
    return {eyebrow:"👑 "+divName(j).slice(3)+" · 1. z "+count,title:"Vedieš svoju divíziu!",detail:lead?"Pred druhým hráčom máš náskok "+lead+" 👋. Udrž si prvenstvo do konca týždňa.":"O prvenstvo sa delíš počtom mávnutí. Každé overené stretnutie rozhoduje.",pct:100};}
  return {eyebrow:divName(j),title:"Si prvý v divízii 👑",detail:"Zatiaľ si tu sám. Pozvi ďalších spotterov a začnite súťažiť.",pct:100};
}
// S2: po mávnutí krátky riadok s poradím a súperom priamo pod mávnutím
function waveRankLine(j){
  if(!j||!j.div||!j.rank||KID())return;
  const rows=Array.isArray(j.rows)?j.rows:[],i=rows.findIndex(r=>r.me),up=i>0?rows[i-1]:null;
  if(typeof goalLeague==="function"&&goalLeague(j.rank,up?Math.max(1,(Number(up.w)||0)-(Number(rows[i].w)||0)+1):0))return;
  let el=$("waveRank");if(!el){const dock=$("waveDock");if(!dock)return;el=document.createElement("button");el.type="button";el.id="waveRank";el.className="linkBtn waveRank";el.onclick=()=>openLeague("d");dock.append(el)}
  el.textContent="🏅 Si "+j.rank+". v divízii"+(up?" · na "+(j.rank-1)+". miesto ti chýba "+Math.max(1,(Number(up.w)||0)-(Number(rows[i].w)||0)+1)+" 👋":" · vedieš 👑")+" ›";
  el.hidden=false;
}
function divName(j){return "🏅 "+(j&&j.divs>1?"Divízia "+j.div:"Hráči tento týždeň")}
function renderCompetitionPulse(){
  const el=$("compPulse");if(!el||!SOC.api||!SOC.data)return;
  el.hidden=false;
  const old=SOC.dv,j=old&&old.j,model=competitionPulseModel(j);
  $("compPulseEyebrow").textContent=model.eyebrow;
  $("compPulseTitle").textContent=model.title;
  $("compPulseDetail").textContent=model.detail;
  $("compPulseBar").style.width=model.pct+"%";
  if(j&&j.div&&j.rank)$("goLeaguePlace").textContent=j.rank+". miesto v divízii";
  // v236: rovnaké poradie aj na Oblohe hneď pod mávnutím (deti bez ligy)
  {const h=$("homeLeague");if(h){h.hidden=KID();$("hlEye").textContent=model.eyebrow;$("hlTitle").textContent=model.title;$("hlBar").style.width=model.pct+"%"}}
  if(j&&j.med)LS.set("ctl_lgMed",j.med);
  renderRival();
  if(!old||Date.now()-old.t>120e3){
    if(!SOC.pulseLoading&&!leagueRequests.has("division")&&(!SOC.pulseRetry||Date.now()>SOC.pulseRetry)){
      SOC.pulseLoading=true;
      apiPost("/api/division",{}).then(r=>{if(!r.ok)throw Error("division "+r.status);return r.json()}).then(j=>{
        if(!j||!Object.hasOwn(j,"div"))throw Error("division");
        SOC.dv={t:Date.now(),j};SOC.pulseRetry=0;SOC.pulseLoading=false;
        renderCompetitionPulse();if(LG==="d")renderLeague();
      }).catch(()=>{SOC.pulseLoading=false;SOC.pulseRetry=Date.now()+120e3;
        $("compPulseDetail").textContent="Poradie sa teraz nedá obnoviť. Môžeš ďalej zbierať kartičky."});
    }
  }
}

function renderWeeklyMission(mission){
  $("weeklyMission").hidden=!mission;
  if(!mission)return;
  const {goal,total,mine,previous}=mission;
  $("weeklyMissionTotal").textContent=nf(total)+" z "+nf(goal)+" overených mávnutí tento týždeň";
  const progress=$("weeklyMissionProgress");
  progress.max=goal;
  progress.value=total;
  $("weeklyMissionMine").hidden=mine==null;
  if(mine!=null)$("weeklyMissionMine").textContent="Tvoj príspevok: "+nf(mine);
  $("weeklyMissionDone").hidden=total<goal;
  $("weeklyMissionPrevious").hidden=!previous;
  if(previous){
    const outcome=previous.total>=previous.goal?"🏅 Cieľ splnený":"Cieľ nesplnený";
    const personal=previous.mine==null?"":" · Tvoj príspevok: "+nf(previous.mine);
    $("weeklyMissionRecap").textContent=outcome+" · "+nf(previous.total)+" z "+nf(previous.goal)+personal;
  }
}

function socRender(){
  const D=SOC.data;
  renderWeeklyMission(D?.mission);
  if(D){
    const a=D.active||0,w=D.wavesToday||0;
    $("liveLine").innerHTML=(a?`🟢 ${nf(a)} ${ludia(a)} na Slovensku práve ${a===1?"pozerá":a<5?"pozerajú":"pozerá"} hore`:"🟢 Práve sa nikto nepozerá hore")+(w?` · 👋 ${nf(w)} dnes`:"");
    leagueCardVisibility();
    const rec=D.record;
    $("recBox").innerHTML=rec&&rec.n?`<div class="recBar"><i style="width:${Math.min(100,w/rec.n*100)}%"></i></div><div class="recLine">${w>rec.n?"🏆 <b>NOVÝ NÁRODNÝ REKORD!</b>":"🏆 Denný rekord: "+nf(rec.n)+" ("+new Date(rec.day).toLocaleDateString("sk-SK",{day:"numeric",month:"numeric"})+") · do rekordu chýba "+nf(Math.max(0,rec.n-w+1))+" 👋"}</div><div class="recLine">Spolu sme už zamávali ${nf(D.allTime||0)}× 🇸🇰</div>`:(D.allTime?`<div class="recLine">Spolu sme už zamávali ${nf(D.allTime)}× 🇸🇰</div>`:"");
    if(rec&&rec.n&&w>rec.n&&LS.get("ctl_recCel","")!==dayKey()){LS.set("ctl_recCel",dayKey());toast("🇸🇰 NOVÝ NÁRODNÝ REKORD!","Dnes sme zamávali už "+nf(w)+"× – viac ako kedykoľvek predtým","#ffcf4f");confetti(90)}
    renderLeague();renderTeamsTop();renderMayor();renderAdopt();renderHidden();renderCompetitionPulse();
    if(typeof refreshAtlasRank==="function"&&(S.view==="now"||S.view==="col"))refreshAtlasRank();
  }
  waveInfo(S.top);
  if(D&&HOOKS.social)HOOKS.social.forEach(f=>{try{f(D)}catch(e){softFail("hook",e)}});
}
let LG="k";
// v244: tri záložky (Moja divízia, Kamaráti, Slovensko); pohľady Slovenska sú v druhom rade
const LG_SUB={w:0,m:0},LG_VIEWS=[["k",0,"Dnes"],["w",0,"Týždeň"],["w",1,"⚖️ Férovo"],["m",0,"🏙️ Mestá"],["m",1,"🏘️ Menšie mestá"]];
const lgGroup=t=>t==="w"||t==="m"?"k":t==="dd"||t==="dt"||t==="df"?"d":t;
const lgEff=()=>LG==="w"&&LG_SUB.w?"o":LG==="m"&&LG_SUB.m?"s":LG;
// počet obyvateľov krajov (približne, ŠÚ SR 2024) – pre derby na obyvateľa
const KRAJ_POP={BA:736e3,TT:565e3,TN:570e3,NR:666e3,ZA:688e3,BB:615e3,PO:809e3,KE:778e3,PH:1357e3,SC:1439e3,JC:645e3,PL:591e3,KV:294e3,UL:812e3,LB:448e3,HK:552e3,PA:525e3,VY:512e3,JM:1196e3,OL:631e3,ZL:579e3,MS:1189e3};
// kraje krajiny hráča (prázdne „buď prvý“ len z vlastnej krajiny; Česko od v221)
const homeKraje=me=>Object.keys(KRAJ_POP).filter(k=>KRAJ_CZ.has(k)===KRAJ_CZ.has(me));
const LG_HEAD={k:"🇸🇰 Dnes mávalo Slovensko",w:"🇸🇰 Kraje tento týždeň",m:"🏙️ Mestá dnes",s:"🏘️ Menšie mestá dnes",a:"🃏 Zberatelia v kraji",d:"🏅 Tvoja divízia",dd:"☀️ Dnešné poradie",dt:"🎨 Najviac typov tento týždeň",df:"🏆 Víťazi týždňov",f:"👯 Kamaráti tento týždeň",r:"🏆 Rekordy týždňa",o:"⚖️ Kraje férovo (na 100 000 obyvateľov)"};
const LG_RULES={
  k:"Do súťaže sa za deň započíta najviac 100 overených mávnutí od každého hráča (nie 100 na celý kraj). Ostatné mávnutia môžeš ďalej zbierať do Atlasu. Na ligu treba GPS na Slovensku; mesto sa na deň určí podľa prvého mávnutia.",
  w:"Súčet ligových mávnutí za týždeň (pondelok–nedeľa) s GPS na Slovensku; najviac 100 započítaných mávnutí denne od jedného hráča, nie od celého kraja.",
  m:"Mávnutia z GPS podľa mesta, kde si dnes prvýkrát zamával(a). Mestá do 20 000 obyvateľov nájdeš pod prepínačom Menšie mestá.",
  s:"Mestá do 20 000 obyvateľov. Mávnutia z GPS podľa mesta prvého mávnutia dňa.",
  f:"Overené mávnutia do ligy od pondelka. Kamaráti ste cez pozvánku – obaja ste ju potvrdili.",
  d:"Hráči sú zoradení podľa overených mávnutí od pondelka a rozdelení po 30 – súperíš s ľuďmi, ktorí mávajú podobne ako ty. Ako mávaš, posúvaš sa medzi divíziami.",
  dd:"Mávnutia do ligy od polnoci do polnoci, najviac 100 za deň. Výsledok ti ráno ukážeme v súhrne Včera na oblohe.",
  dt:"Koľkým rôznym typom lietadiel si od pondelka zamával(a) s GPS na Slovensku. Rovnaký typ sa ráta raz, takže nerozhoduje, ako dlho si vonku.",
  df:"Každý pondelok dostanú prví traja v lige medailu. Pri rovnakom počte mávnutí ju dostanú všetci na tom mieste.",
  o:"Mávnutia kraja tento týždeň na 100 000 obyvateľov (počty obyvateľov približne podľa ŠÚ SR) – férové derby veľkých aj malých krajov.",
  r:"Rekordy sa počítajú z overených mávnutí od pondelka: najvyššia výška lietadla, najvyššia rýchlosť a najväčšia vzdialenosť lietadla od teba pri mávnutí. Súkromné lety sa nepočítajú. Majstrovská výzva sa mení každý týždeň."};
// 📈 posun v poradí oproti predošlému dňu (len v mobile): „▲ 2 od včera“
function lgDelta(key,rank){const A=LS.get("ctl_lgRank",{}),d=dayKey(),o=A[key];if(!o||o.d!==d){A[key]={d,r:rank,p:o&&(key!=="d"||o.d>=weekBounds().from)?o.r:0,l:o&&o.d===dayAgo(1)?"od včera":"od minule"};LS.set("ctl_lgRank",A)}else if(o.r!==rank){o.r=rank;LS.set("ctl_lgRank",A)}
  const p=A[key].p,l=A[key].l||"od včera";return !p||p===rank?"":p>rank?` · <b style="color:#7be08a">▲ ${p-rank}</b> ${l}`:` · <b style="color:#ff8a8a">▼ ${rank-p}</b> ${l}`}
const leagueRequests=new Map();
function leagueData(key,tab,path,payload,state,save,lifetime,valid){
  const entry=state();
  if((!entry?.j||Date.now()-entry.t>lifetime)&&!(entry?.retry>Date.now())&&!leagueRequests.has(key)){
    const request=apiPost(path,payload).then(async r=>{
      const j=await r.json();
      if(!r.ok||!valid(j))throw Error("league");
      save({t:Date.now(),j});
    }).catch(()=>save({...state(),retry:Date.now()+30000})).finally(()=>{
      leagueRequests.delete(key);
      if(LG===tab)renderLeague();
    });
    leagueRequests.set(key,request);
  }
  const result=state();
  if(result?.retry>Date.now()){
    if(!result.j){
      leagueStatus("Rebríček sa nepodarilo načítať.",()=>{save({...result,retry:0});renderLeague()});
      return null;
    }
    $("lgNote").textContent="Posledné uložené poradie. Obnovenie zlyhalo.";
  }
  if(!result?.j)leagueStatus("Načítavam poradie…");
  return result?.j||null;
}
function leagueStatus(text,retry){
  const p=document.createElement("p");p.className="lookSub";p.setAttribute("role","status");p.textContent=text;
  const list=$("kraje");list.replaceChildren(p);
  if(retry){const button=document.createElement("button");button.type="button";button.id="lgRetry";button.className="ghost";button.textContent="Skúsiť znova";button.onclick=retry;list.append(button)}
}
function leagueReady(){
  if(leagueDialog.open&&!leagueCounted){
    leagueCounted=true;
    useMark("league");
    if(leagueFromHangar)useMark("league_loaded");
  }
}
function leagueCardVisibility(){
  const k=$("krajeCard"),D=SOC.data;
  k.style.display=$("leagueSlot").contains(k)||(D&&((D.kraje||[]).some(x=>x.n>0)||D.allTime))?"":"none";
}
function loadLeagueSky(){if(SOC.api&&navigator.onLine&&!SOC.data&&lgGroup(LG)!=="d"&&LG!=="f"&&LG!=="r")socPoll();renderLeague()}
// v226: 🇸🇰 vs 🇨🇿 – priemer overených mávnutí na hráča tento týždeň (férové pre malú aj veľkú krajinu)
function landNote(L){
  const f=n=>String(n).replace(".",","),sk=L.sk||{},cz=L.cz||{};
  const prev=L.prev==="sk"?" · minulý týždeň vyhralo 🏆 Slovensko":L.prev==="cz"?" · minulý týždeň vyhralo 🏆 Česko":"";
  if(!cz.p||!sk.p)return `🇸🇰 vs 🇨🇿 Súboj krajín: ${!cz.p?"Česko":"Slovensko"} tento týždeň ešte čaká na prvého hráča – pozvi kamaráta 👋${prev}`;
  const lead=sk.avg===cz.avg?"zatiaľ remíza":sk.avg>cz.avg?"vedie 🇸🇰 Slovensko":"vedie 🇨🇿 Česko";
  return `🇸🇰 vs 🇨🇿 Súboj krajín (mávnutia na hráča): Slovensko <b>${f(sk.avg)}</b> · Česko <b>${f(cz.avg)}</b> – ${lead}${prev}`;
}
function renderLeague(){
  const D=SOC.data;let note="";
  const L=lgEff(),sub=$("lgSub");
  if(sub){const g=lgGroup(LG);sub.hidden=g!=="k"&&(g!=="d"||KID());if(!sub.hidden){if(sub.dataset.g!==g){sub.dataset.g=g;sub.classList.toggle("four",g==="d");sub.innerHTML=""}if(!sub.childElementCount)sub.innerHTML=(g==="d"?LG_DIV.map(([t,n])=>[t,0,n]):LG_VIEWS).map(([t,s,n])=>`<button type="button" data-view="${t}" data-sub="${s}">${n}</button>`).join("");
    sub.querySelectorAll("button").forEach(b=>{const on=b.dataset.view===LG&&+b.dataset.sub===(LG_SUB[LG]|0);b.classList.toggle("on",on);b.setAttribute("aria-pressed",String(on))})}}
  if($("lgNote"))$("lgNote").innerHTML="";if($("recBox"))$("recBox").style.display=L==="k"?"":"none";if($("lgHead"))$("lgHead").textContent=LG_HEAD[L]||LG_HEAD.k;if($("lgRules"))$("lgRules").textContent=LG_RULES[L]||LG_RULES.k;
  if(!SOC.api){leagueStatus("Liga nie je v tomto režime dostupná.");return}
  if(!D&&lgGroup(LG)!=="d"&&LG!=="f"&&LG!=="r"){
    if(SOC.busy)leagueStatus("Načítavam poradie…");
    else leagueStatus(navigator.onLine?"Rebríček sa nepodarilo načítať.":"Na zobrazenie rebríčka sa pripoj na internet.",loadLeagueSky);
    return;
  }
  const bar=(name,n,max,me,i,rep,position,adm,pre="")=>`<div class="kr${me?" me":""}${adm&&!KID()?" staff":""}"><div class="nm">${i===0?"👑 ":""}${pre}${staffHTML(String(name).split(" · ")[0],adm)}${rep?`<button class="rep" data-rep="${esc(String(name).split(" · ")[0])}" aria-label="Nahlásiť nevhodný názov">🚩</button>`:""}${String(name).includes(" · ")?"<small>"+esc(String(name).split(" · ").slice(1).join(" · "))+"</small>":""}</div><div class="bar"><i style="width:${max?n/max*100:0}%"></i></div><div class="v">${nf(n,n%1?1:0)}</div></div>`;
  let rows=[],tail="",head="";
  if(L==="k"||L==="w"){const me=krajOf(S.pos),src=((LG==="w"?D.krajeWeek:D.kraje)||[]).filter(x=>x.n>0&&x.k!=="XX");
    // S1: všetkých 8 krajov, aj tie bez mávnutia („buď prvý“)
    const all=[...src,...homeKraje(me).filter(k=>!src.some(x=>x.k===k)).map(k=>({k,n:0}))];
    rows=!src.length?[]:all.slice(0,Math.max(8,src.length)).map(x=>[(KRAJ[x.k]||KRAJ.XX)[2]+(x.n?"":" · buď prvý 👋"),x.n,x.k===me]);
    if(L==="w"&&D.land)note=landNote(D.land)}
  else if(LG==="d"){
    const j=leagueData("division","d","/api/division",{},()=>SOC.dv,value=>SOC.dv=value,120e3,
      data=>data&&Object.hasOwn(data,"div"));
    if(!j)return;
    if(!j.div){$("kraje").innerHTML=`<div class="lookSub" style="padding:8px 0">Tento týždeň ešte nemáš overené mávnutie. Zamávaj a zaradíme ťa do divízie s hráčmi, ktorí mávajú podobne ako ty 👋</div>`;leagueReady();return}
    {const me=(j.rows||[]).findIndex(r=>r.me),up=me>0?j.rows[me-1].w-j.rows[me].w+1:0;
    note=`<b class="lgLead">${up?`Na ${j.rank-1}. miesto ti chýba ${up} 👋`:j.rank===1?"Vedieš 👑":`Si ${j.rank}. z ${j.of}`}</b>${j.divs>1?`Divízia ${j.div} z ${j.divs} (1 = najlepšia)`:"Hráči tento týždeň"} · si <b>${j.rank}.</b> z ${j.of}${lgDelta("d",j.rank)}${leagueCapToday()?`<br>✅ Dnes máš do ligy maximum 100 mávnutí. Ďalšie sa ti rátajú do zbierky a Atlasu, do ligy zase zajtra.`:""}`}
    rows=(j.rows||[]).map(r=>{const tt=typeof careerTitleText==="function"?careerTitleText(r.me?careerTitle():r.ttl):"";return [r.n+(tt?" · "+tt:""),r.w,r.me,!r.me&&r.n!=="Spotter",0,r.adm]});
    if(!KID()){head=rivalHTML(j);if(!(PUSH.on&&LS.get("ctl_ovp",false))&&(pushSupported()||isIOS()))tail='<button type="button" class="linkBtn" id="ovGo">🔔 Daj mi vedieť, keď ma niekto predbehne</button>'}
  }
  else if(divView(LG)){
    const j=rankView();if(!j)return;
    if(LG==="df"){$("kraje").innerHTML=fameHTML(j)+'<button type="button" class="linkBtn" id="recapWeekBtn">🏆 Výsledky minulého týždňa ›</button>';leagueReady();return}
    note=`<b class="lgLead">${rankNote(j,LG==="dt"?"t":"")}</b>`+(j.rank?`si <b>${j.rank}.</b> z ${j.of}`:"");
    rows=j.rows.map(r=>[r.n,r.w,r.me,!r.me&&r.n!=="Spotter",0,r.adm,r.r===1,r.r>3?r.r+". ":["","","🥈 ","🥉 "][r.r]]);
    if(LG==="dd")tail='<button type="button" class="linkBtn" id="recapDayBtn">☀️ Ako dopadol včerajšok ›</button>';
  }
  else if(LG==="f"){
    const j=leagueData("friends","f","/api/friends",{},()=>SOC.frw,value=>SOC.frw=value,120e3,
      data=>Array.isArray(data?.friends));
    if(!j)return;
    if(!(j.friends||[]).length){$("kraje").innerHTML='<div class="lookSub" style="padding:8px 0">Zatiaľ nemáš kamarátov. Pošli pozvánku. Keď ju kamarát otvorí a potvrdí, budete súperiť každý týždeň 👯</div><button class="btn pri" id="lgInvite" style="width:100%;margin-top:6px">🎁 Pozvať kamaráta</button><button class="btn sec" id="lgDuel" style="width:100%;margin-top:8px">⚔️ Vyzvať na súboj</button>';$("lgInvite").onclick=inviteShare;$("lgDuel").onclick=()=>typeof sendDuel==="function"&&sendDuel();leagueReady();return}
    const FS=LS.get("ctl_famScore",{}),wkS=weekBounds().from;
    rows=[...j.friends.map(f=>[f.n+(FS[f.n]&&FS[f.n].wk===wkS?` · ⚔️ ${FS[f.n].w}:${FS[f.n].l}`:""),f.w|0,false,false,0,f.adm]),["Ty",j.me|0,true,false,0,D&&D.staff]].sort((a,b)=>b[1]-a[1]);
    {const i=rows.findIndex(r=>r[2]),dl=Math.round((Date.parse(weekBounds().to)-Date.parse(dayKey()))/WEEK_DAY),end=dl===1?"týždeň končí dnes o polnoci":"týždeň končí o "+(dl-1)+" "+pl(dl-1,"deň","dni","dní");
      note=i>0?`${esc(String(rows[i-1][0]).split(" · ")[0])} ti uniká o ${rows[i-1][1]-rows[i][1]+1} 👋 · ${end}`:rows.length>1?`Vedieš o ${rows[0][1]-rows[1][1]} 👋 · ${end}`:end}
  }
  else if(LG==="r"){
    // v227: 🏆 týždenné rekordy a majstrovská výzva
    const j=leagueData("records","r","/api/records",{},()=>SOC.rec,value=>SOC.rec=value,120e3,data=>Array.isArray(data?.cats));
    if(!j)return;
    if(typeof recordsRewards==="function")recordsRewards(j);
    $("kraje").innerHTML=typeof recordsHTML==="function"?recordsHTML(j):"";leagueReady();return;
  }
  else if(L==="m"||L==="s"){const me=typeof townOf==="function"?townOf(S.pos):"";rows=((L==="s"?D.townsSmall:D.towns)||[]).map(x=>[x.town,x.n,x.town===me])}
  else if(L==="o"){const me=krajOf(S.pos),wk=D.krajeWeek||[];rows=[...new Set([...homeKraje(me),...wk.filter(y=>KRAJ_POP[y.k]).map(y=>y.k)])].map(k=>{const x=wk.find(y=>y.k===k);return {k,v:x?Math.round(x.n/KRAJ_POP[k]*1e5*10)/10:0}}).sort((a,b)=>b.v-a.v).map(x=>[(KRAJ[x.k]||KRAJ.XX)[2]+(x.v?"":" · buď prvý 👋"),x.v,x.k===me]);if(!rows.some(r=>r[1]))rows=[]}
  const max=Math.max(1,...rows.map(r=>r[1]));
  if($("lgNote"))$("lgNote").insertAdjacentHTML("beforeend",($("lgNote").textContent&&note?" · ":"")+note);
  $("kraje").innerHTML=head+(rows.length?rows.map((r,i)=>bar(r[0],r[1],max,r[2],r.length>6?+!r[6]:i,r[3],r[4],r[5],r[7])).join(""):`<div class="lookSub" style="padding:8px 0">${LG==="f"?"Tento týždeň ešte nikto z vás nemával. Začni ty 👋":LG==="t"?"Tento týždeň zatiaľ žiadny tím nemával. Založ si tím v Hangári 👥":LG==="o"||LG==="w"?"Tento týždeň ešte nikto nemával. Začni ty 👋":LG==="p"?"Kraj sa ukáže, keď v ňom dnes mávajú aspoň 3 hráči. Pozvi kamarátov z kraja 👯":"Dnes ešte nikto nemával. Začni ty 👋"}</div>`)+tail;
  leagueReady();
}
// 🏡 Adoptuj obec: fandi jednej obci (napr. rodnej) a sleduj, koľko sa v nej máva
// ✋ skryté meno: hráč sa dozvie, prečo a môže požiadať o ľudskú kontrolu
function renderHidden(){
  const el=$("hidBox");if(!el)return;const H=SOC.data&&SOC.data.myHidden,nk=LS.get("ctl_nick","");
  if(!H||!nk||nk.toLowerCase()!==H.name){el.hidden=true;return}
  el.hidden=false;
  el.innerHTML=H.appeal===3?`✅ Tvoje meno „${esc(nk)}“ sme po kontrole vrátili. Ukáže sa pri ďalšom mávnutí.`
    :H.appeal===2?`🚩 Meno „${esc(nk)}“ ostáva skryté – podľa kontroly porušuje pravidlá. Ostatní ťa vidia ako „Spotter“. Vyber si prosím iné meno.`
    :H.appeal===1?`⏳ Tvoju žiadosť o kontrolu mena „${esc(nk)}“ preverí človek, zvyčajne do 48 hodín.`
    :`🚩 Tvoje meno „${esc(nk)}“ sme po nahlásení skryli – ostatní ťa vidia ako „Spotter“. Vyber si iné meno, alebo <button class="linkBtn" id="hidAppeal" style="display:inline;margin:0">požiadaj o kontrolu človekom</button>, ak je podľa teba v poriadku.`;
  if(!LS.get("ctl_hidSeen","")||LS.get("ctl_hidSeen","")!==H.name+H.appeal){LS.set("ctl_hidSeen",H.name+H.appeal);if(!H.appeal)toast("🚩 Tvoje meno je skryté","Pozri Nastavenia ⚙️ hore")}}
document.addEventListener("click",async e=>{if(e.target.id!=="hidAppeal")return;e.target.disabled=true;
  try{const j=await (await apiPost("/api/appeal",{})).json();if(j&&j.ok){if(SOC.data&&SOC.data.myHidden)SOC.data.myHidden.appeal=1;renderHidden();toast("✋ Žiadosť odoslaná","Meno preverí človek, zvyčajne do 48 h")}else toast("Nepodarilo sa","Skús to neskôr")}catch(err){toast("Nepodarilo sa","Skús to, keď budeš online")}});
function renderAdopt(){
  const el=$("adopt");if(!el)return;const t=LS.get("ctl_adopt",""),A=SOC.data&&SOC.data.adopt;
  const hb=`<button class="linkBtn" id="heatBtn">🗺️ Mapa mávania na Slovensku</button>`;
  if(!t){el.innerHTML=`<label class="lookSub">🏡 <select id="adSel" aria-label="Adoptuj obec"><option value="">Adoptuj obec a fanď jej…</option>${TOWNS.map(x=>x[0]).sort((a,b)=>a.localeCompare(b,"sk")).map(n=>`<option>${esc(n)}</option>`).join("")}</select></label>`+hb;return}
  const d=A&&A.town===t?A:{d:"…",w:"…"};
  el.innerHTML=`🏡 Tvoja obec <b>${esc(t)}</b>: dnes ${d.d} 👋 · tento týždeň ${d.w} 👋 <button class="linkBtn" id="adOff">zmeniť</button><br><small>Ráta sa mesto prvého mávnutia dňa každého hráča. Pozvi susedov 😉</small>`+hb}
document.addEventListener("change",e=>{if(e.target.id!=="adSel"||!e.target.value)return;LS.set("ctl_adopt",e.target.value);toast("🏡 Adoptoval(a) si obec "+e.target.value,"Uvidíš, koľko sa v nej dnes máva");renderAdopt();socPoll()});
document.addEventListener("click",e=>{if(e.target.id==="heatBtn"&&typeof openHeat==="function"){if(leagueDialog.open)leagueDialog.close();openHeat();return}if(e.target.id!=="adOff")return;LS.set("ctl_adopt","");renderAdopt()});
function renderMayor(){
  const M=SOC.data&&SOC.data.mayor,el=$("mayor");if(!el)return;
  const was=LS.get("ctl_mayor","");
  // odznak a titul až po uzávierke mesiaca (server: sieň slávy) – aj v šetriacom režime servera (bez mesta)
  if(M&&M.won&&was!=="won:"+M.won+dayKey().slice(0,7)){LS.set("ctl_mayor","won:"+M.won+dayKey().slice(0,7));grantAch("mayor");setTimeout(()=>{toast("🏛️ Si Starosta oblohy!",M.won+" – minulý mesiac si bol(a) najaktívnejší spotter","#ffcf4f");confetti(80)},1500)}
  if(!M||!M.town){el.hidden=true;return}
  el.hidden=false;
  const end=M.left!=null?(M.left===0?" · mesiac končí dnes":" · do konca mesiaca "+M.left+" "+pl(M.left,"deň","dni","dní")):"";
  const kd=typeof KID==="function"&&KID();if(kd&&M.nick)M.nick="Spotter";
  const hof=M.prev?`<br><small>🏆 Starosta minulého mesiaca: ${M.prev.me?"<b>ty</b>":kd?"Spotter":staffHTML(M.prev.nick,M.prev.adm)} (${M.prev.n} 👋)</small>`:"";
  el.innerHTML=(M.me?`🏛️ <b>Vedieš v meste ${esc(M.town)}</b> – na Starostu oblohy (${M.n} 👋)<br><small>Udrž si náskok do konca mesiaca${end}.</small>`
    :M.nick?`🏛️ Vedie v meste ${esc(M.town)}: <b>${staffHTML(M.nick,M.adm)}</b>${M.nick!=="Spotter"?` <button class="rep" data-rep="${esc(M.nick)}" aria-label="Nahlásiť nevhodné meno">🚩</button>`:""} (${M.n}\u00a0👋)<br><small>Ty máš tento mesiac ${M.mine|0} ${pl(M.mine|0,"mávnutie","mávnutia","mávnutí")}.${M.n-(M.mine|0)+1>0?" Na vedenie ti chýba ešte "+(M.n-(M.mine|0)+1)+".":""}${end}</small>`
    :`🏛️ <b>${esc(M.town)}</b> tento mesiac ešte nikto nevedie<br><small>Kto bude mať na konci mesiaca najviac mávnutí, bude Starosta oblohy${end}.</small>`)+hof;
}
$("kraje").onclick=e=>{const b=e.target.closest("[data-rep]");if(b)reportName(b.dataset.rep,b)};
// nahlásenie nevhodného mena (po 3 nahláseniach od rôznych ľudí zmizne všade)
let REP=null;
function reportName(name,btn){
  if(!name)return;REP={name,btn};$("repName").textContent="„"+name+"“";$("repM").classList.add("on");haptic(10);
}
$("repM").addEventListener("click",async e=>{
  const b=e.target.closest("[data-why]");if(e.target.id==="repClose"||e.target===$("repM")){$("repM").classList.remove("on");return}
  if(!b||!REP)return;
  const report=REP;REP=null;$("repM").classList.remove("on");
  try{
    const response=await apiPost("/api/report",{name:report.name,why:b.dataset.why});
    const result=await response.json();
    if(!response.ok||!result.ok)throw Error("report");
    report.btn?.remove();
    toast("Nahlásenie prijaté",result.hidden?"Meno je počas kontroly skryté.":"Podnet posúdime.");
  }catch(e){toast("Nahlásenie sa nepodarilo","Skús znova alebo použi kontakt v pravidlách hry.")}

});
function setLeagueTab(tab){
  LG=tab;
  for(const button of $("lgTabs").children){const on=button.dataset.t===lgGroup(tab);button.classList.toggle("on",on);button.setAttribute("aria-pressed",String(on))}
  $("lgTabs").hidden=tab==="r"; // v227: rekordy sa otvárajú z Hangára, bez záložiek ligy
  loadLeagueSky();
}
$("lgTabs").onclick=e=>{const b=e.target.closest("button");if(!b)return;setLeagueTab(b.dataset.t);haptic(6)};
// Inline League can be quiet during a small beta, but the explicit entry always shows the card.
const leagueDialog=$("leagueDialog"),leagueHome=document.createComment("krajeCard");
let leagueCounted=false,leagueFromHangar=false;
function openLeague(tab="d",fromHangar=false){
  const k=$("krajeCard");
  if(!leagueHome.parentNode)k.before(leagueHome);
  $("leagueSlot").append(k);leagueCardVisibility();
  if(!leagueDialog.open){leagueCounted=false;leagueFromHangar=fromHangar;leagueDialog.showModal()}
  setLeagueTab(tab);
}
// S5: nováčik bez divízie začína na „Dnes“, nie na prázdnej divízii
$("goLeague").onclick=()=>{useMark("league_open");openLeague(KID()?"k":"d",true)};
$("homeLeague").onclick=()=>{useMark("league_open");openLeague("d",true)};
$("leagueClose").onclick=()=>leagueDialog.close();
leagueDialog.addEventListener("close",()=>{if(leagueDialog.open)return;const k=$("krajeCard");if(k&&leagueHome.parentNode){leagueHome.replaceWith(k);leagueCardVisibility()}});
$("compPulseGo").onclick=()=>{openLeague("d");haptic(6)};
$("lgSub").onclick=e=>{const b=e.target.closest("button[data-view]");if(!b)return;const t=b.dataset.view;if(t in LG_SUB)LG_SUB[t]=+b.dataset.sub;setLeagueTab(t);haptic(6)};
// 👥 rebríček tímov patrí ku karte Tím (nie medzi záložky ligy)
function renderTeamsTop(){
  const el=$("teamTop");if(!el)return;const T=(SOC.data&&SOC.data.teamsTop)||[];
  el.innerHTML=T.length?`<div class="lookSub" style="margin-top:10px">Tímy tento týždeň (mávnutia do ligy)</div>`+T.slice(0,10).map((x,i)=>`<div class="kr${x.me?" me":""}"><div class="nm">${i+1}. ${esc(x.name)}${!x.me?`<button class="rep" data-rep="${esc(x.name)}" aria-label="Nahlásiť nevhodný názov">🚩</button>`:""}</div><div class="bar"><i style="width:${x.n/Math.max(1,T[0].n)*100}%"></i></div><div class="v">${nf(x.n)}</div></div>`).join(""):"";
}
$("teamTop").onclick=e=>{const b=e.target.closest("[data-rep]");if(b)reportName(b.dataset.rep,b)};
// ⓘ jedno vysvetlenie troch počítadiel (body, mávnutia do ligy, atlasové body)
let leagueHelpReturn=null;
document.addEventListener("click",e=>{
  const trigger=e.target.closest("[data-score-help]"),d=$("scoreHelp");
  if(!trigger||d.open)return;
  leagueHelpReturn=leagueDialog.open?{tab:LG,fromHangar:leagueFromHangar,trigger}:null;
  if(leagueHelpReturn)leagueDialog.close();
  d.showModal();
});
$("scoreHelpClose").onclick=()=>$("scoreHelp").close();
$("scoreHelp").addEventListener("close",()=>{
  const back=leagueHelpReturn;leagueHelpReturn=null;
  if(!back||document.hidden||activeOverlay()||document.querySelector("dialog[open]"))return;
  openLeague(back.tab,back.fromHangar);
  if(back.trigger.isConnected)back.trigger.focus({preventScroll:true});
  else $("leagueClose").focus({preventScroll:true});
});
function waveCanRetry(a,mine){
  return !!a&&!!mine&&(!COL.hex[a.hex]||(a.type&&missingTypeCatch(a.hex)))&&waveEl(a);
}
function waveActionLabel(a,view=radarViewState(a)){
  const mine=a&&SOC.waved[dayKey()+a.hex],retry=waveCanRetry(a,mine),done=!!mine&&!retry;
  const label=SOC.inflight&&SOC.inflight===a?.hex?"Odosielam…":done?"✓ Zamávané":
    view.mode==="offline-queue"?"Uložiť mávnutie":view.mode==="low"?"Mávni bez kartičky":retry?"Mávni pre kartičku":"👋 Mávni";
  if($("waveLbl").textContent!==label)$("waveLbl").textContent=label;
  $("b-wave").classList.toggle("waved",done);
}
function waveMeasureOutcome(code,marker){
  if(marker&&typeof radarUseOutcome==="function")radarUseOutcome(code,marker);
}
function waveMeasuredResult(j){
  if(j.ver===true||j.ver===1)return "verified";
  const why=String(j.why||"");
  if(why.startsWith("nízko nad obzorom"))return "low";
  if(why.includes("GPS"))return "gps";
  return "other";
}
function waveInfo(a){
  if(!SOC.api){$("waveInfo").textContent="";return}
  if(!a){$("waveInfo").textContent="";$("waveN").style.display="none";return}
  const p=planeWaves(a.hex),mine=SOC.waved[dayKey()+a.hex];
  $("waveN").style.display=p.total?"":"none";if($("waveN").textContent!==nf(p.total)){$("waveN").textContent=nf(p.total);$("waveN").classList.remove("bump");void $("waveN").offsetWidth;$("waveN").classList.add("bump")}
  $("waveHint").style.display=mine||(LS.get("ctl_waveN",0)|0)>=3?"none":"";
  const em=Object.entries(p.emoji||{}).sort((x,y)=>y[1]-x[1]).slice(0,4).map(([e,n])=>e+" "+n).join("  ");
  const fr=SOC.data&&SOC.data.friends&&SOC.data.friends[a.hex];
  const frTxt=fr&&fr.length?`<div class="frLine">👯 ${fr.slice(0,3).map(f=>staffHTML(f.n,f.adm)).join(", ")} ${fr.length===1?"mu dnes zamával":"mu dnes zamávali"}</div>`:"";
  const mOn=SOC.data&&SOC.data.mailOn&&SOC.data.mailOn[a.hex];
  const mailTxt=mOn?`<div class="frLine" style="color:#ffcf8a">✉️ Nesie ${mOn} ${mOn===1?"pozdrav":mOn<5?"pozdravy":"pozdravov"} po Slovensku</div>`:"";
  if(!(LS.get("ctl_waveN",0)|0))return void($("waveInfo").innerHTML=p.total?`Dnes mu ${zam(p.total)} <b>${nf(p.total)} ${ludia(p.total)}</b>`:"");
  $("waveInfo").innerHTML=(p.total?`Dnes mu ${zam(p.total)} <b>${nf(p.total)} ${ludia(p.total)}</b>${mine?" vrátane teba":""} · ${em}`:"Dnes mu ešte nikto nemával. Začni ty 👋")+frTxt+mailTxt;
}
HOOKS.heroStatic.push(a=>{waveInfo(a);cardHint(a)});
/* 🃏 čo ti zamávanie prinesie – ešte PRED mávnutím (prepojenie hlavnej akcie a zbierky) */
// 📉 nízke lietadlo: zapamätaj si ho a ozvi sa, keď vystúpi nad 10°
HOOKS.live.push(()=>{const w=SOC.lowWatch;if(!w)return;if(Date.now()-w.t>20*60e3){SOC.lowWatch=null;return}
  const p=S.list&&S.list.find(x=>x.hex===w.hex);if(!p)return;
  if(radarViewState(p).mode==="ready"&&!COL.hex[p.hex]){
    SOC.lowWatch=null;
    // Neber výber hráčovi. Keď stále sleduje tento let, názov Mávni sa už zmenil v renderi.
    if(S.top?.hex===p.hex)haptic([40,40,40]);
  }});
// kam lietadlo doletí v najbližších 20 minútach (podľa kurzu a rýchlosti) → prvé veľké mesto pod ním
function cardHint(a){
  const el=$("cardHint");
  let text="";
  if(a&&!a.santa&&!a.emg&&!S.manual&&!S.lastKnown&&!S.failN&&navigator.onLine){
    const v=COL.types[a.type];
    if(SOC.waved[dayKey()+a.hex]&&!waveCanRetry(a,true))text="✓ Dnes zamávané";
    else if(!waveEl(a))text="Lietadlo je zatiaľ nízko. Na kartičku počkaj, kým vystúpi vyššie.";
    else if(waveCanRetry(a,SOC.waved[dayKey()+a.hex]))text="Teraz je v dosahu. Zamávaj znova pre kartičku.";
    else if(COL.hex[a.hex])text="Tento stroj už máš. Mávnutie sa započíta pre dnešok.";
    else if(v?.n)text="Ďalší stroj · "+cardProgress(a.type,v);
    else if(CAT[a.type])text="Nová kartička · "+CAT[a.type].name;
    else text="Typ lietadla sa ešte zisťuje.";
  }
  if(el.textContent!==text)el.textContent=text;
}
HOOKS.live.push(()=>cardHint(S.top));

function flyEmoji(e,fromEl){
  if(typeof RM==="function"&&RM())return;
  const r=fromEl.getBoundingClientRect(),top=SKY.pts.find(p=>S.top&&p.hex===S.top.hex),cv=$("sky").getBoundingClientRect();
  const tx=top?cv.left+top.x:innerWidth/2,ty=top?cv.top+top.y:80;
  for(let i=0;i<7;i++){
    const el=document.createElement("div");el.className="flyE";el.textContent=e;
    const sx=r.left+r.width/2-17+(Math.random()*40-20),sy=r.top-10;
    el.style.left=sx+"px";el.style.top=sy+"px";el.style.animationDelay=i*70+"ms";
    el.style.setProperty("--fx",(tx-sx-17+(Math.random()*30-15))+"px");el.style.setProperty("--fy",(ty-sy-17)+"px");
    document.body.appendChild(el);setTimeout(()=>el.remove(),1600+i*70);
  }
}
// odmeny z odpovede servera (živé mávnutie, opakované mávnutie aj odložené z fronty)
// v234: denný limit ligy – raz za deň vysvetlí, že ďalšie mávnutia idú do zbierky
function leagueCapNotice(n){const d=dayKey();if(LS.get("ctl_lgCap","")===d)return;LS.set("ctl_lgCap",d);
  toast("🏅 Dnes máš v lige maximum: "+n+" mávnutí","Ďalšie mávnutia sa ti rátajú do zbierky a Atlasu. Do ligy zase zajtra.")}
function leagueCapToday(){return LS.get("ctl_lgCap","")===dayKey()}
function waveRewards(j,a){
  if(j.lgCap)leagueCapNotice(j.lgCap);
  if(j.rok&&typeof yearFromWave==="function")yearFromWave(j.rok);
  if(j.champ&&typeof champFromWave==="function")champFromWave(j.champ);
  const k=j.type||a.type||"?",v=COL.types[k];
  if(j.seq===1&&j.ver&&!(v&&v.discShown)){grantAch("discover");confetti(160);if(v){v.discShown=1;LS.set("ctl_col",COL)}}
  if(j.together&&j.together.n){COL.pts+=2;LS.set("ctl_col",COL);grantAch("together");WB&&WB.items.push(["👯 Spoločné mávnutie s kamarátmi ("+j.together.n+")"]);confetti(40)}
  if(j.golden==="entered"){const gs=(SOC.data&&SOC.data.golden&&SOC.data.golden.seq)||dayKey();COL.goldSeq=COL.goldSeq||[];
    // +25 b za každé zlaté lietadlo (aj druhé rovnakého typu), zlatá kartička len raz za typ
    if(!COL.goldSeq.includes(gs)){COL.goldSeq.push(gs);COL.goldSeq=COL.goldSeq.slice(-60);COL.pts+=25;if(v&&!v.gold)v.gold=Date.now();LS.set("ctl_col",COL);grantAch("golden")}
    WB&&WB.items.push(["🏆 Si v zlatej posádke"])}
}
function markVerifiedWave(j){
  if(!j.ver)return;
  if(typeof showAtlasAward==="function")showAtlasAward(j);
  betaStep("verified");
  markFirstWaveVerified();
  renderFirstWaveGuide(S.top);
}
function waveFinalLabel(j,fallback="Dnes zamávané"){
  return j.ver?"Overené stretnutie":j.why?"Neoverené stretnutie: "+j.why:fallback;
}

async function doWave(e){if(typeof SFX!=="undefined")SFX.play("wave");
  const a=S.top;if(!a)return;
  if(S.manual&&!a.santa){showFirstWaveResult("Na mávnutie zapni GPS.","notice");return}
  if(!a.santa&&skyStale()){showFirstWaveResult("Na mávnutie treba živé údaje. Obnov radar.","notice");return}
  if(SOC.inflight||a.emg)return;
  if(typeof accountMayNeedChoice==="function"&&accountMayNeedChoice()&&!await accountBeforeWave())return;
  if(SOC.inflight)return;
  if(typeof clearAtlasAward==="function")clearAtlasAward();
  const measureDay=!a.santa&&typeof radarUseAttempt==="function"&&(!SOC.waved[dayKey()+a.hex]||waveCanRetry(a,true))?radarUseAttempt():"";
  if(!a.santa&&!a.emg)betaStep("wave");
  if(!a.santa&&!gpsFresh()){
    showFirstWaveResult("Čakám na GPS…","notice");
    if(!await gpsWaitFresh(6000)){waveMeasureOutcome("gps",measureDay);showFirstWaveResult("GPS ešte nemá tvoju polohu. Skontroluj, či máš zapnutú polohu, a zamávaj znova o pár sekúnd.","notice");return}
    if(SOC.inflight)return;
  }
  // Povolenie účtu alebo získanie GPS môže trvať dlhšie než živá snímka.
  if(!a.santa&&skyStale()){waveMeasureOutcome("stale",measureDay);showFirstWaveResult("Na mávnutie treba živé údaje. Obnov radar.","notice");return}
  const observation={time:Date.now(),pos:posR(),gps:gpsFresh(),measureDay};
  // Lokálna podmienka formy patrí k tejto snímke, nie k času odpovede servera.
  const formSun=S.pos&&typeof SPACE!=="undefined"?SPACE.sunAlt(observation.time):null;
  SOC.inflight=a.hex;SOC.waveHex=a.hex;
  renderRadarAvailability();
  $("waveResultCard").hidden=true;
  clearWaveRewards();
  journalWaveReward();
  journalWaveLink();
  showFirstWaveResult("Spracúvam mávnutie…","busy");
  try{
    return await withCollectionStorage(async()=>{
      if(!storageCurrent()||!adoptCurrentCollection()){
        if(!a.santa)waveMeasureOutcome("other",measureDay);
        showFirstWaveResult("Zbierka čaká na uloženie. Skús zamávať znova po uložení.","notice");
        return;
      }
      SOC.waved=LS.get("ctl_waved",{});
      await doWave1(e,{...a,formSun},observation);
      lsFlush();
    });
  }finally{
    SOC.inflight=null;renderRadarAvailability();
    if(typeof accountAfterWave==="function")accountAfterWave();
  }
}
async function doWave1(e,a,observation){LASTWAVE=null;
  const measure=code=>waveMeasureOutcome(code,observation.measureDay);
  setWavePicker(false);
  haptic([18,40,18]);if(!RM())flyEmoji(e,$("b-wave"));
  if(a.santa){tryCatch(a);showFirstWaveResult("🎅 Santa ti zamával späť 👋","notice");grantAch("santa");confetti(60);return}
  const key=SKD.format(new Date(observation.time))+a.hex,already=!!SOC.waved[key];
  // Trasa môže doplniť záznam úlovku, aj keď spätná väzba už beží.
  if(!routeOf(a)||!a.type)await Promise.race([loadMeta(a).catch(()=>{}),new Promise(r=>setTimeout(r,1200))]);
  a.type=planeType(a);
  const rt=routeOf(a);
  if(already){
    // predtým bolo nízko a kartička nepribudla – teraz je vysoko: pošli znova, nech sa stretnutie overí (body sa nerátajú druhýkrát)
    if(waveCanRetry(a,true)&&SOC.api){
      let outcome="Mávnutie uložené v zariadení.";
      const retryBody={hex:a.hex,emoji:e,...observation.pos,gps:observation.gps,nick:LS.get("ctl_nick",""),call:a.call||"",type:a.type||"",t:observation.time};
      try{const r=await apiPost("/api/wave",retryBody);const j=await r.json().catch(()=>({}));
        if(r.ok&&j.ok){const type=normalizeType(j.type);rememberWavePlaneType(a,type);a.type=type||a.type}
        const accepted=r.ok&&j.ok,verified=accepted&&(j.ver===true||j.ver===1);
        LASTWAVE=accepted?{hex:a.hex,...j}:null;waveBatchStart(a.hex);tryCatch(a,verified);
        if(verified){const v=COL.types[a.type];if(v){v.ver=1;if(j.seq&&!v.seq)v.seq=j.seq;LS.set("ctl_col",COL)}}
        if(accepted){markVerifiedWave(j);waveRewards(j,a);measure(waveMeasuredResult(j));outcome=waveFinalLabel(j,"Neoverené stretnutie")}
        else measure("other");
      }catch(x){if(!WB)waveBatchStart(a.hex);tryCatch(a);measure("other")}
      WB.result=outcome;WB.notice=!outcome.startsWith("Overené");waveBatchEnd();
      return}
    const upgrade=a.type&&missingTypeCatch(a.hex);
    if(upgrade)waveBatchStart(a.hex);
    tryCatch(a);
    if(upgrade){waveBatchEnd();return}
    const owned=COL.types[a.type];
    if(owned?.n)showWaveCard(a.type,"Dnes už zamávané",false,nextLv(owned.n,a.type)?"Na ďalšiu hviezdu potrebuješ iný stroj rovnakého typu.":"Najvyššia úroveň kartičky");
    else showFirstWaveResult(missingTypeCatch(a.hex)?UNKNOWN_TYPE_WAVE:"Dnes už zamávané.");
    return}
  // body a výzvy sa pripíšu až keď server mávnutie prijme (alebo keď sme offline)
  const credit=(verified=false)=>{
    SOC.waved[key]=e;waveBatchStart(a.hex);
    // úlovok = zamávanie (nie automaticky, keď appka len beží)
    const known=!!COL.hex[a.hex]&&!missingTypeCatch(a.hex);
    const eligible=verified||waveEl(a);
    if(!COL.hex[a.hex]||missingTypeCatch(a.hex)){if(eligible)tryCatch(a,verified);else{WB.low=a.el??0;SOC.lowWatch={hex:a.hex,t:Date.now()}}}
    // Denník: reakcia k stretnutiu a opätovné stretnutie s tým istým strojom v iný deň
    if(!known&&COL.cx?.[a.hex]&&!COL.cx[a.hex].rx)COL.cx[a.hex].rx=e;
    if(known&&eligible&&typeof journalRemeet==="function")journalRemeet(a,e);
    // mávnutie odhalí cieľ aj bez tipu (tipovačka je dobrovoľná)
    if($("guess").classList.contains("on")&&$("guess").dataset.hex===a.hex&&typeof guessDone==="function")guessDone(a.hex);
    if(typeof streakTouch==="function")streakTouch();
    for(const k of Object.keys(SOC.waved))if(k.slice(0,10)!==dayKey())delete SOC.waved[k];
    LS.set("ctl_waved",SOC.waved);
    // The player can select another flight while this wave is being sent.
    if(S.top?.hex!==a.hex&&S.list.some(plane=>plane.hex===a.hex))renderList(S.list);
    // body za mávanie: +1, najviac 10 denne (hra je o pozeraní hore, nie o ťukaní)
    {const wd=LS.get("ctl_wpd",{d:"",n:0});if(wd.d!==dayKey()){wd.d=dayKey();wd.n=0}if(wd.n<10){COL.pts+=1;wd.n++}LS.set("ctl_wpd",wd)}LS.set("ctl_col",COL);
    const n=(LS.get("ctl_waveN",0)|0)+1;LS.set("ctl_waveN",n);
    if(n>=1)grantAch("wave");if(n>=10)grantAch("wave10");ev("wave1");if(n===1&&typeof inAppBar==="function")setTimeout(inAppBar,6000);
    if(typeof dailyEvent==="function"){dailyEvent("wave");dailyEvent("silvester");dailyEvent("miki")}
    if(typeof maybeAskPush==="function")setTimeout(maybeAskPush,8000);
  };
  const fin=(result,notice=false)=>{WB.result=result;WB.notice=notice;waveBatchEnd()};
  if(!SOC.api){credit();measure(waveEl(a)?"other":"low");fin("Uložené v tomto zariadení");return}
  let r,j={},body;
  try{
    body={hex:a.hex,emoji:e,...observation.pos,gps:observation.gps,nick:LS.get("ctl_nick",""),call:a.call||"",type:a.type||"",dest:rt?citySk(rt.destination.municipality):"",t:observation.time,st:typeof streakLive==="function"?(L=>L.st==="done"?L.n:L.st==="dead"?1:L.n+1)(streakLive()):0,pl:a.lat!=null?{la:Math.round(a.lat*1e3)/1e3,lo:Math.round(a.lon*1e3)/1e3,alt:a.alt!=null?Math.round(a.alt/.3048):null}:null};
    if(!navigator.onLine)throw Error("offline"); // ulož do existujúceho frontu bez pokusu o sieť
    r=await apiPost("/api/wave",body);
    if(r.status===401)r=await apiPost("/api/wave",body); // nový token a ešte raz
    j=await r.json().catch(()=>({}));
  }catch(err){ // bez internetu – mávnutie platí aspoň u teba a odošle sa neskôr
    const queued=wqPush(body);
    credit();const cur=planeWaves(a.hex),em={...cur.emoji};em[e]=(em[e]||0)+1;SOC.local[a.hex]={total:cur.total+1,emoji:em};if(S.top?.hex===a.hex)waveInfo(S.top);
    if(queued&&navigator.onLine)scheduleWaveQueue(15000);
    measure(queued?"pending":"other");fin(queued?"Čaká na overenie":"Uložené v tomto zariadení",true);return}
  if(j.error==="far"){measure("other");showFirstWaveResult("Lietadlo je príliš ďaleko. Skús mávnuť bližšiemu.","notice");return}
  if(j.error==="rate"){measure("other");showFirstWaveResult(j.why==="day"?"Dnes si zamával(a) "+(j.limit||400)+"-krát, to je denné maximum. Zajtra môžeš pokračovať.":"Mávnuť môžeš znova o chvíľu.","notice");return}
  if(!r.ok||!j.ok){
    const code=r.status+(j.error?"/"+j.error:"")+(SOC.helloErr?" h"+SOC.helloErr:"");
    errBeacon("wave fail "+code)
    // server nemáva? zbierka a body aspoň u teba, aby hra fungovala
    // prihlásenie/server zlyhali – mávnutie si odložíme a o chvíľu ho pošleme znova (overí sa, kým je lietadlo blízko)
    const queued=(r.status===401||r.status>=500||r.status===429)&&wqPush(body);
    if(queued)scheduleWaveQueue(waveQueueDelay(r,1));
    {const cur=planeWaves(a.hex),em={...cur.emoji};em[e]=(em[e]||0)+1;SOC.local[a.hex]={total:cur.total+1,emoji:em};if(S.top?.hex===a.hex)waveInfo(S.top)}
    LASTWAVE=null;credit();measure(queued?"pending":"other");fin(queued?"Čaká na overenie":"Uložené v tomto zariadení",true);return}
  // server pozná typ z overených dát – kartička dostane ten istý typ, aby sedelo overenie
  const type=normalizeType(j.type);rememberWavePlaneType(a,type);a.type=type||a.type;
  LASTWAVE={hex:a.hex,...j};
  markVerifiedWave(j);
  // Overenie servera má prednosť pred lokálnou snímkou, nameraná výška v Denníku ostáva nezmenená.
  credit(j.ver===true||j.ver===1);
  measure(waveMeasuredResult(j));
  // 🏅 liga hneď po mávnutí: obnov poradie bez ďalšieho toastu
  if(!j.dup){const old=SOC.dv&&SOC.dv.j&&SOC.dv.j.rank;SOC.dv=SOC.frw=null;if(j.ver)SOC.atl=null;
    if(old||j.ver)setTimeout(()=>apiPost("/api/division",{}).then(r=>r.json()).then(x=>{SOC.dv={t:Date.now(),j:x};renderCompetitionPulse();if(LG==="d")renderLeague();waveRankLine(x)}).catch(()=>{}),2500)}
  if(j.ver){const v=COL.types[a.type];if(v){v.ver=1;if(j.seq&&!v.seq)v.seq=j.seq;LS.set("ctl_col",COL)}}
  else if(j.why&&!j.dup&&COL.cx&&COL.cx[a.hex])WB&&WB.items.push(["⏳ neoverené: "+j.why]);
  if(j.seq===1)WB&&WB.items.push(["🧭 PRVÝ NA SLOVENSKU!"]);else if(j.firstK)WB&&WB.items.push(["🧭 Prvý v kraji"]);else if(j.firstT)WB&&WB.items.push(["🧭 Prvý v meste"]);else if(j.seq&&j.seq<=100)WB&&WB.items.push(["č. "+j.seq+" na Slovensku"]);
  waveRewards(j,a);
  if(typeof j.golden==="string"&&j.golden.startsWith("no:")){const GW={gps:"poloha musí byť z GPS",league:"mávnutie sa nerátalo do ligy (nový účet alebo mimo Slovenska)",far:"lietadlo bolo ďalej ako 60 km",new:"posádka je pre hráčov, ktorí mali appku už pred vyhlásením lietadla",days:"posádka je pre hráčov, ktorí appku používajú aspoň 2 dni",active:"appku treba mať otvorenú, keď lietadlo vyhlásime"};
    WB.items.push(["🏆 Do zlatej posádky sa to nerátalo",GW[j.golden.slice(3)]||""])}
  if(j.plane){SOC.data=SOC.data||{planes:{}};SOC.data.planes=SOC.data.planes||{};SOC.data.planes[a.hex]=j.plane;delete SOC.local[a.hex]}
  if(S.top?.hex===a.hex)waveInfo(S.top);
  fin(waveFinalLabel(j),!j.ver&&!!j.why);
  setTimeout(socPoll,800);
}
function setWavePicker(open,focus=false){
  const picker=$("wavePick"),trigger=$("b-reactions");
  if(picker.classList.contains("on")===open)return;
  const hadFocus=picker.contains(document.activeElement);
  picker.classList.toggle("on",open);
  trigger.setAttribute("aria-expanded",String(open));
  if(open&&focus)picker.querySelector("button")?.focus();
  if(!open&&hadFocus){
    if(!trigger.disabled&&!trigger.hidden)trigger.focus({preventScroll:true});
    else $("statusPill").focus({preventScroll:true});
  }
}
{let holdTimer,long=false;const wave=$("b-wave");
  wave.addEventListener("pointerdown",()=>{
    long=false;clearTimeout(holdTimer);
    holdTimer=setTimeout(()=>{if(!S.top||wave.disabled)return;long=true;haptic(12);setWavePicker(true)},380);
  });
  for(const event of ["pointerup","pointerleave","pointercancel"])wave.addEventListener(event,()=>clearTimeout(holdTimer));
  wave.addEventListener("contextmenu",e=>e.preventDefault());
  wave.onclick=e=>{
    const ignore=long&&e.detail!==0;long=false;
    if(!S.top||ignore)return;
    haptic(8);setWavePicker(false);doWave("👋");
  };
  $("b-reactions").onclick=()=>setWavePicker(!$("wavePick").classList.contains("on"),true);
  document.addEventListener("click",e=>{if(!e.target.closest("#wavePick,#b-wave,#b-reactions"))setWavePicker(false)});
  document.addEventListener("keydown",e=>{
    if(e.key==="Escape"&&$("wavePick").classList.contains("on")&&!activeOverlay()&&!document.querySelector("dialog[open]")){
      e.preventDefault();setWavePicker(false);
    }
  });
}
$("wavePick").onclick=e=>{
  const button=e.target.closest("button");if(!button)return;
  if(button.dataset.mail){
    setWavePicker(false);$("mailM").returnFocus=$("b-reactions");openMail();return;
  }
  doWave(button.textContent);
};
if(SOC.api){(function loop(){setTimeout(async()=>{if(!document.hidden)await socPoll();loop()},(45000+Math.random()*18000-9000)*Math.min(8,SOC.back||1))})();setTimeout(socPoll,2500);document.addEventListener("visibilitychange",()=>{if(!document.hidden)socPoll()})}

/* 👯 zoznam kamarátov s možnosťou odobrať */
let friendsGeneration=0,friendRemoval=false;
async function friendsRender(){
  const box=$("frList");
  if(!SOC.api||KID())return;
  const generation=++friendsGeneration;
  try{
    const response=await apiPost("/api/friends",{}),data=await response.json();
    if(!response.ok||!Array.isArray(data.friends))throw Error("friends");
    if(generation!==friendsGeneration)return;
    const fr=data.friends;
    $("frRetry").hidden=true;
    const focused=box.contains(document.activeElement)?document.activeElement.dataset.unf:null;
    if(!fr.length)box.innerHTML='<div class="lookSub">Zatiaľ žiadni kamaráti. Pošli niekomu výzvu.</div>';
    else{
      const all=[...fr,{n:"Ty",w:data.me|0,c:data.meC|0,me:1}].sort((a,b)=>(b.w|0)-(a.w|0));
      box.innerHTML='<div class="lookSub">Súboj týždňa · mávnutia overené serverom</div>'+all.map((f,i)=>`<div class="sr"${f.me?' style="font-weight:800"':""}><div>${["🥇","🥈","🥉"][i]||"👯"} ${staffHTML(f.n,f.me?staffMe():f.adm)} · ${f.w|0} 👋<small>${f.c|0} ${pl(f.c|0,"overené stretnutie","overené stretnutia","overených stretnutí")} ✈️</small></div>${f.me?"":`<button class="ghost" data-unf="${esc(f.p)}">Odobrať</button>`}</div>`).join("");
    }
    if(focused)(box.querySelector(`[data-unf="${CSS.escape(focused)}"]`)||$("friendsBox").querySelector("summary")).focus({preventScroll:true});
    if($("frStatus").dataset.error==="load")$("frStatus").textContent="";
  }catch(e){
    if(generation!==friendsGeneration)return;
    if(!box.querySelector("[data-unf]"))box.textContent="";
    $("frStatus").dataset.error="load";
    $("frStatus").textContent="Kamarátov sa nepodarilo načítať.";
    $("frRetry").hidden=false;
  }
}
$("frRetry").onclick=()=>friendsRender();
document.addEventListener("click",async e=>{
  const button=e.target.closest("[data-unf]");
  if(!button||friendRemoval||KID())return;
  friendRemoval=true;button.setAttribute("aria-disabled","true");
  const status=$("frStatus");
  status.dataset.error="";
  status.textContent="Odoberám kamaráta…";
  try{
    const response=await apiPost("/api/friends",{remove:button.dataset.unf}),data=await response.json();
    if(!response.ok||data.ok!==true)throw Error("remove");
    status.textContent="Kamarát odobratý.";
    SOC.frw=null;
    await friendsRender();
  }catch(e){status.textContent="Kamaráta sa nepodarilo odobrať. Skús znova."}
  finally{friendRemoval=false;button.removeAttribute("aria-disabled")}
});
if($("friendsBox"))$("friendsBox").addEventListener("toggle",()=>{if($("friendsBox").open)friendsRender()});

/* 📴 mávnutia bez internetu: odoslať, keď sa signál vráti (server má kontrolu duplicít) */
// Čas platnosti zodpovedá oknu, v ktorom Worker vie použiť odloženú polohu.
const WAVE_QUEUE_AGE=15*60e3;
const wqFresh=x=>x?.b&&Number.isFinite(x.b.t)&&Date.now()-x.b.t<WAVE_QUEUE_AGE&&(!x.owner||x.owner===SOC.cid);
let waveQueueTimer,waveQueueAt=0;
function scheduleWaveQueue(delay){
  const at=Date.now()+Math.max(0,delay);
  if(waveQueueTimer&&waveQueueAt<=at)return;
  clearTimeout(waveQueueTimer);waveQueueAt=at;
  waveQueueTimer=setTimeout(()=>{waveQueueTimer=null;flushWq()},Math.max(0,at-Date.now()));
}
function wqPush(body){
  if(!body||!storageCurrent()||SOC.resetting||SOC.moved)return false;
  const queue=LS.get("ctl_wq",[]).filter(wqFresh);
  if(queue.length>=20)return false;
  queue.push({d:dayKey(),owner:SOC.cid,b:body});
  return lsWrite("ctl_wq",JSON.stringify(queue));
}
function waveQueueDelay(response,attempt){
  const header=response?.headers?.get("Retry-After"),seconds=Number(header);
  const specified=header?(Number.isFinite(seconds)?seconds*1000:Date.parse(header)-Date.now()):0;
  return Math.max(specified||0,Math.min(120e3,15000*2**Math.min(4,Math.max(0,attempt-1))));
}
function queuedWaveResult(j,type){
  if(j.ok&&type==="?")return UNKNOWN_TYPE_WAVE;
  if(j.ver)return "Overené stretnutie";
  if(j.why)return "Neoverené stretnutie: "+j.why;
  if(j.error==="far")return "Neoverené: lietadlo už bolo ďaleko";
  return "Neoverené · mávnutie ostalo v zariadení";
}

async function flushWq(){
  if(SOC.flushing||SOC.resetting||SOC.moved||!SOC.api||!navigator.onLine||!storageCurrent())return;
  if(!LS.get("ctl_wq",[]).length)return;
  SOC.flushing=true;
  const results=[];
  let retry=0;
  const update=(entry,replacement)=>{
    const items=LS.get("ctl_wq",[]);
    const index=items.findIndex(item=>item.b?.hex===entry.b?.hex&&item.b?.t===entry.b?.t);
    if(index<0)return;
    items.splice(index,1,...(replacement?[replacement]:[]));
    return lsWrite("ctl_wq",JSON.stringify(items));
  };
  try{
    await withCollectionStorage(async()=>{
      if(!storageCurrent()||!adoptCurrentCollection()){retry=30000;return}
      for(const entry of LS.get("ctl_wq",[])){
        if(SOC.resetting||SOC.moved||!storageCurrent())break;
        if(!wqFresh(entry)){
          if(!update(entry)){retry=30000;break}
          if(entry.owner&&entry.owner!==SOC.cid)continue;
          results.push({hex:entry.b?.hex,text:"Čas na overenie vypršal · mávnutie ostalo v zariadení"});
          continue;
        }
        const wait=Number(entry.nextAt)-Date.now();
        if(wait>0){retry=wait;break}
        const b={...entry.b,try:(entry.b.try|0)+1};
        let response;
        try{
          response=await apiPost("/api/wave",b,true);
          if(response.status===401)response=await apiPost("/api/wave",b,true);
        }catch(e){}
        if(SOC.resetting||SOC.moved||!storageCurrent())break;
        // v231: denné maximum mávnutí – opakovanie nepomôže, mávnutie ostane len v zariadení
        if(response?.status===429&&response.data?.why==="day"){
          if(!update(entry)){retry=30000;break}
          if(!(entry.owner&&entry.owner!==SOC.cid))results.push({hex:b.hex,text:"Dnešné maximum mávnutí · mávnutie ostalo v zariadení"});
          continue;
        }
        const temporary=!response||response.status===401||response.status===429||response.status>=500;
        if(temporary){
          retry=Math.min(waveQueueDelay(response,b.try),Math.max(1000,b.t+WAVE_QUEUE_AGE-Date.now()));
          update(entry,{...entry,b,nextAt:Date.now()+retry});
          break;
        }

        const j=response.data||{};
        let type=b.type||"?",special="";
        if(response?.ok&&j.ok){
          const verifiedType=normalizeType(j.type);
          if(verifiedType&&missingTypeCatch(b.hex)){
            const first=!COL.types[verifiedType]?.n;
            const c=COL.cx[b.hex];
            tryCatch({hex:b.hex,type:verifiedType,call:b.call,el:Math.max(10,c.el||0),mil:!!c.mil});
            type=verifiedType;
            if(first&&typeof revealRegister==="function"){
              const id=revealRegister("first",type,"",b.t);
              if(id)revealObtainedInPage.add(id);
            }
          }else if(verifiedType&&verifiedType===COL.cx?.[b.hex]?.ty){
            type=verifiedType;
          }
          const card=COL.types[type];
          if(j.ver){
            if(typeof showAtlasAward==="function")showAtlasAward(j);
            betaStep("verified");
            markFirstWaveVerified();
            if(card&&verifiedType===type){card.ver=1;if(j.seq&&!card.seq)card.seq=j.seq}
          }
          if(card&&j.shiny&&!card.shiny){
            card.shiny=Date.now();
            if(card.n){
              special="Lesklá kartička";
              if(typeof offerWaveJewel==="function")offerWaveJewel({jewel:"shiny"},type);
            }
          }
          if(j.ed&&edAdd(type,j.ed)&&card?.n){
            special=special||j.ed.n;
            if(typeof offerWaveJewel==="function")offerWaveJewel({editionId:j.ed.id},type);
          }
          if(!j.dup)try{waveRewards(j,{hex:b.hex,type})}catch(e){softFail("wave",e)}
          LS.set("ctl_col",COL);
          if(!lsFlush()){retry=30000;break}
        }
        if(!update(entry)){retry=30000;break}
        results.push({hex:b.hex,type,text:queuedWaveResult(j,type),special});
      }
    });
  }catch(e){retry=30000}
  finally{SOC.flushing=false}

  if(retry)scheduleWaveQueue(retry);
  if(typeof renderPendingReveals==="function")renderPendingReveals();
  if(!results.length)return;
  if(SOC.data?.mission)setTimeout(socPoll,800);
  if(S.view==="col")renderCol();
  const current=!SOC.inflight&&results.find(item=>item.hex&&item.hex===SOC.waveHex);
  if(current){
    if(current.special)showWaveCard(current.type,current.special,false,current.text);
    else showFirstWaveResult(current.text);
  }
  const others=results.filter(item=>item!==current);
  if(others.length)toast("Výsledky odložených mávnutí",others.slice(0,3).map(item=>
    (item.type&&item.type!=="?"?catGuess(item.type).name+" · ":"")+item.text).join(" / ")+(others.length>3?" …":""));
}
addEventListener("online",()=>scheduleWaveQueue(1500));
document.addEventListener("visibilitychange",()=>{if(!document.hidden)scheduleWaveQueue(1500)});
scheduleWaveQueue(5000);

$("mayor").addEventListener("click",e=>{const b=e.target.closest("[data-rep]");if(b)reportName(b.dataset.rep,b)});
$("waveInfo").addEventListener("click",e=>{const b=e.target.closest("[data-rep]");if(b)reportName(b.dataset.rep,b)});
$("frList")&&$("frList").addEventListener("click",e=>{const b=e.target.closest("[data-rep]");if(b)reportName(b.dataset.rep,b)});

/* ✓ synchronizácia overených kartičiek zo servera (poradie v SR aj pre staršie stretnutia) */
async function syncCards(){
  if(!SOC.api||!navigator.onLine)return;
  try{const r=await apiPost("/api/mycards",{});const j=await r.json();if(!j.cards)return;let ch=0;
    setTimeout(checkAch,500);for(const [ty0,sq] of j.cards){const ty=T_ALIAS[ty0]||ty0;let v=COL.types[ty];
      // overený typ na serveri, ktorý v mobile chýba (iný prah výšky, prenos, stará chyba identity) → doplniť kartičku
      if(!v&&/^[A-Z0-9]{2,5}$/.test(ty)){v=COL.types[ty]={n:1,r:typeTier(ty),name:catGuess(ty).name||ty,srv:1};ch=1}
      if(!v.ver||v.seq!==sq){v.ver=1;v.seq=sq;ch=1}}
    // ✨ lesklé a 📅 edície zo servera – len pridáva, nič neuberá
    for(const ty of j.sh||[]){const v=COL.types[ty];if(v&&!v.shiny){v.shiny=Date.now();ch=1}}
    for(const [id,n,no,ty] of j.ed||[])if(edAdd(ty,{id,n,no}))ch=1;
    if(ch){LS.set("ctl_col",COL);if(S.view==="col")renderCol()}}catch(e){if(e&&e.message!=="auth_pending")softFail("sync",e)}
}
setTimeout(syncCards,4000);HOOKS.view.push(v=>{if(v==="col")syncCards()});
// Pri otvorení ešte pred ďalšími hernými požiadavkami, a po návrate zo spánku,
// vždy skontroluj generáciu na serveri (bez vymazania pri výpadku siete).
function verifyPlayerOnResume(){
  if(document.hidden||!navigator.onLine||SOC.resetting||SOC.moved)return;
  if(!SOC.authVerified||Date.now()-SOC.authChecked>=60000){
    ensureTok(true).then(tok=>{if(tok)syncKidMode()}).catch(()=>{});
  }
}
setTimeout(verifyPlayerOnResume,0);
addEventListener("online",verifyPlayerOnResume);
document.addEventListener("visibilitychange",verifyPlayerOnResume);


// 🏅 kým je len jedna divízia, volá sa „Hráči tento týždeň“
function divTab(){const b=document.querySelector('#lgTabs [data-t="d"]'),j=SOC.dv&&SOC.dv.j;if(b&&j&&j.div)b.textContent=j.divs>1?"Moja divízia":"Hráči"}
setInterval(divTab,5000);
// v245: priama pozvánka nesie aj kľúč kamarátstva (platí 7 dní); verejné zdieľanie zbierky ho nemá
async function inviteLink(){
  try{if(!FK&&!KID()&&typeof ensureTok==="function")await Promise.race([ensureTok(true),new Promise(r=>setTimeout(r,1500))])}catch(e){}
  return shareUrl("x","",!KID()&&/^[A-Za-z0-9]{10}$/.test(FK)?"k="+FK:"");
}
// 🎁 pozvi kamaráta: odkaz nesie tvoje anonymné verejné id (r=) -> +100 míľ, kamarát dostane uvítaciu kartičku
async function inviteShare(){ev("invite_tap");
  const text="✈️ Hrám Čo to letí? – mávam lietadlám nad Slovenskom a zbieram kartičky. Cez môj odkaz dostaneš uvítaciu kartičku 🎁 a keď prvýkrát zamávaš, darček dostanem aj ja.",url=await inviteLink();
  try{if(navigator.share){await navigator.share({text,url});return}}catch(er){if(er.name==="AbortError")return}
  try{await navigator.clipboard.writeText(text+" "+url);toast("📋 Odkaz skopírovaný","Pošli ho kamarátom")}catch(er){prompt("Skopíruj:",text+" "+url)}}
{const b=$("goInvite");if(b){b.onclick=inviteShare;const upd=()=>{b.hidden=KID()};upd();HOOKS.view.push(upd)}}
