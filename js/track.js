"use strict";
/* ============ ✈️ Sleduj let (blízky alebo môj) ============ */
const IATA={FR:"RYR",RK:"RUK",W6:"WZZ",W4:"WMT",W9:"WUK",OS:"AUA",LH:"DLH",EW:"EWG",DE:"CFG",U2:"EZY",EC:"EJU",DS:"EZS",BA:"BAW",AF:"AFR",KL:"KLM",HV:"TRA",TO:"TVF",TK:"THY",PC:"PGT",XQ:"SXS",
  EK:"UAE",QR:"QTR",EY:"ETD",FZ:"FDB",LO:"LOT",OK:"CSA",QS:"TVS",LX:"SWR",AZ:"ITY",IB:"IBE",VY:"VLG",SK:"SAS",AY:"FIN",A3:"AEE",RO:"ROT",BT:"BTI",JU:"ASL",OU:"CTN",SN:"BEL",TP:"TAP",EI:"EIN",
  DY:"NOZ",D8:"NSZ",X3:"TUI",BY:"TOM",LS:"EXS",MS:"MSR",LY:"ELY",SV:"SVA",ET:"ETH",AI:"AIC",SQ:"SIA",CX:"CPA",CA:"CCA",KE:"KAL",AA:"AAL",UA:"UAL",DL:"DAL",AC:"ACA",FB:"LZB",H2:"SKU",ZB:"MON",E4:"ENT",SM:"MSC",QR2:"QTR"};
function toCallsign(inp){
  const s=String(inp||"").toUpperCase().replace(/[\s-]/g,"");
  let m=s.match(/^([A-Z]{3})(\d{1,4}[A-Z]?)$/);if(m)return m[1]+m[2].replace(/^0+(?=\d)/,"");
  m=s.match(/^([A-Z0-9]{2})(\d{1,4}[A-Z]?)$/);if(m&&IATA[m[1]])return IATA[m[1]]+m[2].replace(/^0+(?=\d)/,"");
  return null;
}
let TR=LS.get("ctl_track",null);
const TRK={ac:null,t:0,busy:null,next:0,failures:0};
const TRACK_LIVE_AGE=60e3;
const TR_NOTICE={track:null,pending:false,text:""};
async function trFetch(cs){
  try{
    const {ok,j}=await getJSON(DEFAULT_PROXY+"/api/radar-flight?cs="+encodeURIComponent(cs),9000);
    if(ok&&Array.isArray(j?.ac))return j.ac.find(a=>a.lat!=null)||null;
  }catch(e){}
  return undefined;
}
async function trPoll(){
  const track=TR;
  if(!track||TRK.busy===track||Date.now()<TRK.next||!navigator.onLine)return;
  TRK.busy=track;
  const ac=await trFetch(track.cs);
  if(TRK.busy===track)TRK.busy=null;
  if(TR!==track)return;
  if(ac===undefined){
    TRK.next=Date.now()+Math.min(120e3,10000*2**Math.min(4,TRK.failures++));
    trRender();return;
  }
  TRK.failures=0;TRK.next=Date.now()+45000;
  const now=Date.now(),a=ac?normReadsb({ac:[ac]})[0]:null;
  TRK.ac=a&&!a.priv&&!a.ground&&a.seenPos*1000<=TRACK_LIVE_AGE?a:null;TRK.t=now;
  if(TRK.ac){
    if(!track.seen)track.seen=now;
    track.hex=a.hex;track.lastSeen=now;delete track.landed;LS.set("ctl_track",track);
  }else if(a&&!a.priv&&a.ground&&a.seenPos*1000<=TRACK_LIVE_AGE&&track.hex===a.hex){
    track.landed=now;LS.set("ctl_track",track);
  }
  trRender();
}
function trGeom(){
  const a=TRK.ac;if(!a||!S.pos)return null;
  const age=Math.max(0,Date.now()-TRK.t)+(a.seenPos||0)*1000,stale=age>TRACK_LIVE_AGE||!navigator.onLine;
  const dt=stale?0:Math.max(0,Math.min(20,(Date.now()-TRK.t)/1000));let lat=a.lat,lon=a.lon;
  if(a.spd!=null&&a.trk!=null){const m=a.spd/3.6*dt;lat+=m*Math.cos(rad(a.trk))/111320;lon+=m*Math.sin(rad(a.trk))/(111320*Math.cos(rad(lat)))}
  const {d,b}=distBear(S.pos.lat,S.pos.lon,lat,lon);
  const g={...a,lat,lon,dist:d,bear:b,el:a.alt!=null?elev(d,a.alt,S.pos.alt):null};
  return {g,age,stale,ap:stale?null:approach(g)};
}
function trRender(){
  const card=$("trackCard");
  if(!TR){card.classList.remove("on");return}
  card.classList.add("on");
  $("trKick").textContent=TR.me?"🧳 Môj let":"👀 Sleduješ let";
  $("trTitle").textContent=(TR.me?"Ja · ":TR.label?TR.label+" · ":"")+(TR.disp||TR.cs);
  const w=TR.hex&&typeof planeWaves==="function"?planeWaves(TR.hex).total:0;
  $("trWaves").textContent=w?`👋 ${TR.me?"Tebe":"Tomuto lietadlu"} dnes ${zam(w)} ${nf(w)} ${ludia(w)} zo Slovenska`:(TR.me?"Pošli odkaz kamarátom, nech ti zamávajú, keď budeš nad nimi 👋":"");
  const notify=$("trNotify"),hideNotify=TR.me||(PUSH.on&&TR.notifyConfirmed);
  if(hideNotify&&document.activeElement===notify)$("trShare").focus({preventScroll:true});
  notify.hidden=!!hideNotify;
  notify.setAttribute("aria-disabled",String(TR_NOTICE.track===TR&&TR_NOTICE.pending));
  const notice=TR_NOTICE.track===TR?TR_NOTICE.text:"";
  if($("trStatus").textContent!==notice)$("trStatus").textContent=notice;
  $("trStatus").hidden=!notice;
  $("trShare").textContent=TR.me?"📤 Zamávajte mi!":"📤 Pošli odkaz";
  if(TR.landed&&TR.landed>=TR.t&&Date.now()-TR.landed<5*60e3){
    $("trLine").textContent="Poloha potvrdená radarom: lietadlo je na zemi.";
    $("trEta").textContent=w?`Počas letu ${TR.me?"ti":"mu"} ${zam(w)} ${nf(w)} ${ludia(w)} 🥹`:"";return;
  }
  const G=trGeom();
  if(!G){$("trLine").textContent=!navigator.onLine?"Si bez pripojenia. Živú polohu nevidíme.":!S.pos?"Na výpočet vzdialenosti vyber polohu alebo mesto.":"Živá poloha letu nie je dostupná. Skontrolujeme ju znova.";$("trEta").textContent="";return}
  const {g,ap,age,stale}=G,km=g.dist/1000;
  if(stale){
    $("trLine").textContent=`Posledná známa poloha · pred ${Math.floor(age/60000)} min · ${nf(km)} km od ${S.manual?"vybraného miesta":"teba"}`;
    $("trEta").textContent="";
    return;
  }
  $("trLine").textContent=`Živá poloha · ${nf(km)} km od ${S.manual?"vybraného miesta":"teba"} · ${g.alt!=null?nf(g.alt/1000,1)+" km výška":""}${g.spd?" · "+nf(g.spd)+" km/h":""}`;
  let eta="";
  if(km<30&&g.el>5)eta="Teraz v okolí · približný smer: "+dirL(g.bear);
  else if(ap&&ap.t>0&&ap.t<4*3600){
    const mins=Math.max(1,Math.round(ap.t/60)),dk=ap.d/1000;
    eta=`Odhad najbližšieho bodu pri súčasnom smere: ${nf(dk)} km o ~${mins>=60?Math.floor(mins/60)+" h "+(mins%60)+" min":mins+" min"}. Nie je to čas príletu.`;
  }else if(ap&&ap.t<=0)eta="Podľa aktuálneho smeru sa vzďaľuje.";
  $("trEta").textContent=eta;
}
function trUnregister(cs){
  return apiPost("/api/track",{cs,off:1}).catch(()=>{});
}
async function trServer(track=TR,requestPermission=false){
  if(!SOC.api||!track||track.me||KID()||TR_NOTICE.track===track&&TR_NOTICE.pending)return;
  Object.assign(TR_NOTICE,{track,pending:true,text:"Nastavujem upozornenie…"});
  trRender();
  try{
    if(requestPermission&&!await enablePush()){
      if(TR===track)TR_NOTICE.text="Upozornenie ešte nie je zapnuté. Skontroluj povolenia prehliadača.";
      return;
    }
    if(TR!==track)return;
    if(!S.pos)throw Error("position");
    const response=await apiPost("/api/track",{cs:track.cs,label:track.label||"",...posR()});
    const result=await response.json();
    if(!response.ok||result.ok!==true)throw Error("registration");
    if(TR!==track){
      if(TR?.cs!==track.cs)await trUnregister(track.cs);
      return;
    }
    track.notifyConfirmed=true;delete track.srv;LS.set("ctl_track",track);
    TR_NOTICE.text="Upozornenie je zapnuté. Dáme ti vedieť, keď bude let blízko.";
  }catch(error){
    if(TR!==track&&TR?.cs!==track.cs){await trUnregister(track.cs)}
    else if(TR===track){
      delete track.notifyConfirmed;LS.set("ctl_track",track);
      TR_NOTICE.text=error.message==="position"?
        "Na upozornenie treba polohu. Vyber miesto a skús znova.":
        "Upozornenie sa nepodarilo nastaviť. Skús znova.";
    }
  }finally{
    if(TR_NOTICE.track===track)TR_NOTICE.pending=false;
    if(TR===track)trRender();
  }
}
function trStart(cs,disp,label,me){
  const before=TR;
  if(before?.cs!==cs&&(before?.notifyConfirmed||before?.srv)&&SOC.api)trUnregister(before.cs);
  TR={cs,disp,label:label||"",me:!!me,t:Date.now()};LS.set("ctl_track",TR);TRK.ac=null;TRK.t=0;TRK.next=0;TRK.failures=0;
  const m=$("trackM"),wasOpen=m.classList.contains("on"),fromDetail=document.activeElement?.id==="trSelected";m.returnFocus=null;m.classList.remove("on");
  trRender();trPoll();
  if(wasOpen||fromDetail){$("trTitle").focus({preventScroll:true});$("trackCard").scrollIntoView({block:"nearest"})}
}
function trOpen(trigger=$("b-track")){$("trErr").textContent="";$("trackM").returnFocus=trigger;$("trackM").classList.add("on")}
function trSubmit(me){
  const raw=$("trInput").value,cs=toCallsign(raw);
  if(!cs){$("trErr").textContent="Zadaj číslo letu, napr. FR1234 (Ryanair), W6 2201 (Wizz Air) alebo OS 812.";return}
  trStart(cs,raw.toUpperCase().replace(/\s+/g," ").trim(),$("trLabel").value.trim(),me);

}
async function trShareLink(){
  if(!TR)return;
  const nn=TR.me&&LS.get("ctl_nick","")?LS.get("ctl_nick",""):TR.label||"";
  const url=shareUrl("l",encodeURIComponent(TR.cs),nn?"n="+encodeURIComponent(nn):"");
  const text=TR.me?`✈️ Letím ${TR.disp||TR.cs}! Keď budem letieť nad tebou, zamávaj mi 👋 Appka ti dá vedieť:`:`✈️ Sleduj let ${TR.disp||TR.cs}${TR.label?" ("+TR.label+")":""} a zamávaj, keď bude nad tebou 👋`;
  try{if(navigator.share){await navigator.share({title:"Čo to letí?",text,url});return}}catch(e){if(e.name==="AbortError")return}
  try{await navigator.clipboard.writeText(text+" "+url);toast("Odkaz skopírovaný 📋","Pošli ho kamarátom")}catch(e){prompt("Skopíruj odkaz:",url)}
}
function trSelectedCall(){
  const a=S.top;
  return a&&!a.priv&&!a.mil&&!a.emg&&!a.santa&&S.loaded&&!S.failN&&!skyStale()&&navigator.onLine?toCallsign(a.call):null;
}
{
  const area=$("more")?.querySelector(".moreIn");
  if(area){
    const button=document.createElement("button");button.id="trSelected";button.type="button";button.className="btn sec";button.textContent="Sledovať tento let";button.hidden=true;
    area.append(button);
    const update=()=>{const cs=trSelectedCall();button.hidden=!cs;button.textContent=cs&&TR?.cs===cs?"Zobraziť sledovaný let":"Sledovať tento let"};
    button.onclick=()=>{
      const cs=trSelectedCall();if(!cs)return;
      if(TR?.cs===cs){$("trTitle").focus();return}
      if(TR){$("trInput").value=cs;$("trLabel").value="";trOpen(button);return}
      trStart(cs,cs,"",false);
    };
    HOOKS.heroStatic?.push(update);HOOKS.live?.push(update);
  }
}
$("b-track").onclick=()=>{haptic(8);if(TR&&!TR.landed){$("trackCard").scrollIntoView({behavior:"smooth",block:"center"});return}trOpen()};
$("trFriend").onclick=()=>trSubmit(false);$("trMe").onclick=()=>trSubmit(true);$("trCancel").onclick=()=>closeModal($("trackM"));
$("trShare").onclick=trShareLink;
$("trNotify").onclick=()=>trServer(TR,!PUSH.on);
$("trClose").onclick=()=>{
  const track=TR;TR=null;TRK.ac=null;
  LS.set("ctl_track",null);trRender();$("b-track").focus({preventScroll:true});
  if((track?.notifyConfirmed||track?.srv)&&SOC.api)trUnregister(track.cs);
};
// odkaz #let=…
function trFromHash(){
  const m=location.hash.match(/let=([A-Za-z0-9]+)/);if(!m)return;
  let n=(location.hash.match(/[&#]n=([^&]+)/)||[])[1];
  if(typeof KID==="function"&&KID())n="";
  try{n=n?encodeURIComponent((typeof safeNick==="function"?safeNick:(x=>x))(decodeURIComponent(n)).replace(/[<>\u0000-\u001f\u200b-\u200f\u202a-\u202e]/g,"").trim().slice(0,20)):""}catch(e){n=""}
  const cs=toCallsign(m[1])||m[1].toUpperCase();
  trStart(cs,cs,n?decodeURIComponent(n):"",false);

  try{history.replaceState(null,"",location.pathname)}catch(e){}
}
setInterval(()=>{if(TR&&!document.hidden){trRender();trPoll()}},5000);
document.addEventListener("visibilitychange",()=>{if(TR&&!document.hidden){trRender();trPoll()}});
addEventListener("online",()=>{if(TR&&!document.hidden){TRK.next=0;trPoll()}});
setTimeout(()=>{trFromHash();if(TR)trPoll()},1200);
addEventListener("hashchange",trFromHash);
