"use strict";
/* ============ 🔔 Upozornenia + spoločný moment ============ */
const PUSH={on:LS.get("ctl_push",false),moment:LS.get("ctl_moment",false),joined:LS.get("ctl_momJoined","")};
const pushSupported=()=>"serviceWorker" in navigator&&"PushManager" in window&&"Notification" in window;
const isIOS=()=>/iPhone|iPad|iPod/.test(navigator.userAgent)||(/Macintosh/.test(navigator.userAgent)&&navigator.maxTouchPoints>1);
const isStandalone=()=>matchMedia("(display-mode: standalone)").matches||navigator.standalone===true;
const u8=s=>{s=s.replace(/-/g,"+").replace(/_/g,"/");s+="===".slice((s.length+3)%4);return Uint8Array.from(atob(s),c=>c.charCodeAt(0))};
async function swTell(){
  try{
    const reg=await navigator.serviceWorker.ready,tok=await ensureTok();
    if(tok&&PUSH.on&&!KID()&&storageCurrent())(reg.active||navigator.serviceWorker.controller)?.postMessage({cid:SOC.cid,tok});
  }catch(e){}
}
async function enablePush(silent,options={}){
  if(!SOC.api||KID())return false;
  if(!pushSupported()){
    if(!silent)toast(isIOS()&&!isStandalone()?"📲 Najprv si pridaj appku na plochu":"Upozornenia tu nefungujú",isIOS()&&!isStandalone()?"Ťukni Zdieľať ⬆️ → Pridať na plochu, potom ju otvor z plochy":"Skús iný prehliadač");
    return false;
  }
  try{
    const perm=Notification.permission==="granted"?"granted":await Notification.requestPermission();
    if(perm!=="granted"){if(!silent)toast("Upozornenia sú vypnuté","Povoľ ich v nastaveniach prehliadača");return false}
    const reg=await navigator.serviceWorker.ready;
    const {key}=await fetch(SOC.api+"/api/vapid").then(r=>r.json());
    let sub=await reg.pushManager.getSubscription();
    if(!sub)sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:u8(key)});
    const response=await apiPost("/api/sub",{sub:{endpoint:sub.toJSON().endpoint},...posR(),moment:options.moment??PUSH.moment,
      streak:options.streak??LS.get("ctl_streakp",true),leg:options.leg??LS.get("ctl_legp",true),nt:options.nt??LS.get("ctl_ntp",true),
      wk:options.wk??LS.get("ctl_wkp",true),am:options.am??LS.get("ctl_amp",false),ov:options.ov??LS.get("ctl_ovp",false),hunt:options.hunt??LS.get("ctl_huntp",true),lang:pushLang(),have:pushHave()});
    if(!response.ok||(await response.json()).ok!==true)throw Error("subscription");
    pushHaveSig=pushHave().join(",");LS.set("ctl_pushLang",pushLang());PUSH.on=true;LS.set("ctl_push",true);LS.set("ctl_pushT",Date.now());swTell();syncPushUI();
    return true;
  }catch(e){if(!silent)toast("Upozornenia sa nepodarilo zapnúť","Skontroluj, či máš appku pridanú na plochu, a skús znova.");return false}
}
$("b-push-off").onclick=async()=>{
  if(pushPrefBusy)return;
  pushPrefBusy=true;
  try{
    const response=await apiPost("/api/unsub",{});
    if(!response.ok||(await response.json()).ok!==true)throw Error("subscription");
  }catch(e){pushPrefBusy=false;toast("Upozornenia sa nepodarilo vypnúť","Skús znova, keď budeš online.");return}
  PUSH.on=false;LS.set("ctl_push",false);syncPushUI();
  try{
    const registration=await navigator.serviceWorker?.getRegistration();
    const subscription=await registration?.pushManager?.getSubscription();
    await subscription?.unsubscribe();
    await caches.delete("ctl-id");
  }catch(e){}
  pushPrefBusy=false;$("pushSettingsStatus").textContent="Upozornenia sú vypnuté.";
  toast("Upozornenia vypnuté","Ďalšie upozornenia z hry už tento profil nedostane.");
};
const pushPrefs={moment:["t-moment","ctl_moment"],streak:["t-streakp","ctl_streakp"],leg:["t-leg","ctl_legp"],nt:["t-nt","ctl_ntp"],hunt:["t-huntp","ctl_huntp"],wk:["t-wkp","ctl_wkp"],am:["t-amp","ctl_amp",false],ov:["t-ovp","ctl_ovp",false]};
// 🇨🇿 jazyk upozornení = jazyk appky (server ho pozná až po odbere, pri zmene jazyka ho dorovná)
function pushLang(){return typeof I18N!=="undefined"&&I18N.lang==="cs"?"cs":"sk"}
async function pushLangSync(){
  if(!PUSH.on||KID()||!navigator.onLine||LS.get("ctl_pushLang","")===pushLang())return;
  try{const r=await apiPost("/api/subopt",{lang:pushLang()});if(r.ok)LS.set("ctl_pushLang",pushLang())}catch(e){}
}
setTimeout(pushLangSync,15000);
// ✨ zoznam typov v zbierke pre upozornenie „Nová kartička nad tebou“ (server pozná aj overené kartičky)
function pushHave(){return Object.keys(COL.types||{}).filter(k=>COL.types[k]&&COL.types[k].n>0)}
let pushHaveSig="",pushHaveT=0;
async function pushHaveSync(){
  if(!PUSH.on||KID()||!navigator.onLine)return;
  const have=pushHave(),sig=have.join(",");
  if(sig===pushHaveSig)return;
  try{const r=await apiPost("/api/subopt",{have});if(r.ok)pushHaveSig=sig}catch(e){}
}
HOOKS.caught.push(()=>{clearTimeout(pushHaveT);pushHaveT=setTimeout(pushHaveSync,5000)});
setTimeout(pushHaveSync,20000);
let pushPrefBusy=false;
function syncPushUI(){
  $("pushOffRow").style.display=PUSH.on&&!KID()?"":"none";
  $("pushOffRow").hidden=!PUSH.on||KID();
  for(const [name,[id,key,def=true]] of Object.entries(pushPrefs)){
    const on=PUSH.on&&(name==="moment"?PUSH.moment:LS.get(key,def));
    $(id).classList.toggle("on",on);
    $(id).setAttribute("aria-checked",String(on));
  }
  $("momStat").textContent=PUSH.on&&PUSH.moment?"Zapnuté ✓ – dám ti vedieť":"Upozornenie, keď sa celé Slovensko pozrie hore";
  maybeAskPush();
}
async function changePushPref(name){
  if(pushPrefBusy||KID())return;
  const [id,key]=pushPrefs[name],button=$(id),status=$("pushSettingsStatus");
  const enabled=button.getAttribute("aria-checked")!=="true";
  if(!PUSH.on&&isIOS()&&!isStandalone()){installGuide();return}
  pushPrefBusy=true;button.setAttribute("aria-disabled","true");
  status.textContent="Ukladám nastavenie upozornenia…";
  try{
    if(!PUSH.on){
      if(!await enablePush(false,{[name]:enabled}))throw Error("push");
    }else{
      const r=await apiPost(name==="moment"?"/api/subset":"/api/subopt",{[name]:enabled});
      if(r.status===409){
        if(!await enablePush(false,{[name]:enabled}))throw Error("push");
      }else if(!r.ok||(await r.json()).ok!==true)throw Error("push");
    }
    if(name==="moment")PUSH.moment=enabled;
    LS.set(key,enabled);
    status.textContent=enabled?"Upozornenie je zapnuté.":"Upozornenie je vypnuté.";
  }catch(e){status.textContent="Zmenu sa nepodarilo potvrdiť. Skús znova."}
  finally{pushPrefBusy=false;button.removeAttribute("aria-disabled");syncPushUI()}
}
for(const [name,[id]] of Object.entries(pushPrefs))$(id).onclick=()=>changePushPref(name);
syncPushUI();
// Ponuka po prvej kartičke je dobrovoľná akcia, nie automatické modálne okno.
function maybeAskPush(){
  $("wavePushOffer").hidden=!SOC.api||KID()||PUSH.on||LS.get("ctl_pushAsked",false)||!COL.n;
}
function openPushOffer(huntName=""){
  huntName=typeof huntName==="string"?huntName:"";
  maybeAskPush();
  if($("wavePushOffer").hidden||activeOverlay()||document.querySelector("dialog[open]"))return;
  const st=typeof streakLive==="function"?streakLive().n:0,ios=isIOS()&&!isStandalone();
  $("pushMLead").textContent=st>=2?`🔥 ${st} ${pl(st,"deň","dni","dní")} v rade! Aby ti nič neušlo, pošlem ti upozornenie, keď:`
    :COL.n<=1?"Prvá kartička je tvoja! Aby ti neušli ďalšie, pošlem ti upozornenie, keď:":"Aby ti neušli ďalšie kartičky, pošlem ti upozornenie, keď:";
  if(huntName)$("pushMLead").textContent="🎯 "+huntName+": dám ti vedieť, keď poletí k tebe. A tiež, keď:";
  const linked=!!LS.get("ctl_account_rev",0);
  $("pushMHint").hidden=ios;$("pushMWhy").hidden=ios;$("pushMIos").hidden=!ios;
  if(ios)$("pushMLead").textContent=(COL.n<=1?"Prvá kartička je tvoja! ":"")+"Chceš vedieť, keď k tebe poletí lietadlo, ktoré ešte nemáš v zbierke?";
  $("pushMHint").textContent="Najviac 4 správy denne. Spoločný moment (raz denne sa celé Slovensko pozrie hore) si môžeš zapnúť v nastaveniach, počíta sa do limitu.";
  $("pushMIosWarn").textContent=linked?"✓ Zbierku máš zabezpečenú. V appke na ploche sa prihlás: ⚙️ → Účet → Mám účet.":"⚠️ Appka na ploche má vlastné úložisko. Najprv si zabezpeč zbierku e-mailom a na ploche sa prihlás, inak tam začneš od nuly.";
  $("pushMYes").textContent=ios?(linked?"Rozumiem, idem na to":"🔒 Zabezpečiť zbierku e-mailom"):"🔔 Zapnúť upozornenia";
  $("pushM").returnFocus=document.activeElement;$("pushM").classList.add("on");
}
$("wavePushOffer").onclick=openPushOffer;
async function pushAccept(){
  LS.set("ctl_pushAsked",true);LS.set("ctl_streakp",true);LS.set("ctl_legp",true);LS.set("ctl_ntp",true);LS.set("ctl_wkp",true);LS.set("ctl_huntp",true);if(LS.get("ctl_moment",null)===null){PUSH.moment=false;LS.set("ctl_moment",false)}
  $("pushAsk").classList.remove("on");$("pushM").classList.remove("on");maybeAskPush();
  if(isIOS()&&!isStandalone()){ // po pridaní na plochu sa ponuka zopakuje
    LS.set("ctl_pushAsked",false);
    if(!LS.get("ctl_account_rev",0)&&!KID()&&typeof openAccountDialog==="function"&&typeof accountRollout!=="undefined"&&accountRollout!=="off")openAccountDialog("link");
    return;
  }
  if(await enablePush()){ev("push_ok")}
  if(PUSH.on)toast("🔔 Hotovo!","Dám ti vedieť, keď nad tebou poletí niečo zaujímavé");
  if(typeof syncPushUI==="function")syncPushUI();
}
function pushDecline(){LS.set("ctl_pushAsked",true);$("pushAsk").classList.remove("on");$("pushM").classList.remove("on");maybeAskPush()}
$("pushYes").onclick=pushAccept;$("pushNo").onclick=pushDecline;
$("pushMYes").onclick=pushAccept;$("pushMNo").onclick=pushDecline;

// spoločný moment v appke
let momTimer=null,momentJoinPending=false,momentRetryAt=0;
function stopMomentUI(){
  $("momentBar").classList.remove("on");
  const wasLive=document.body.classList.contains("moment");
  document.body.classList.remove("moment");
  if(momTimer){clearInterval(momTimer);momTimer=null}
  if(wasLive&&!$("ar").classList.contains("on"))wakeOff();
}
async function joinMoment(day){
  momentJoinPending=true;momentRetryAt=Date.now()+10000;
  try{
    const response=await apiPost("/api/moment",{},true),result=response.data;
    if(!response.ok||result?.ok!==true||result.joined!==true||day!==dayKey()||!storageCurrent())return;
    await withCollectionStorage(()=>{
      if(!storageCurrent()||day!==dayKey()||!adoptCurrentCollection())return;
      const rewarded=COL.momentRewardDay===day||LS.get("ctl_momPts","")===day;
      if(!rewarded){
        COL.pts+=5;COL.momentRewardDay=day;LS.set("ctl_col",COL);
        if(!lsFlush())return;
      }
      PUSH.joined=day;LS.set("ctl_momJoined",day);
      if(SOC.data?.moment&&result.n)SOC.data.moment.n=result.n;
      if(rewarded)return;
      grantAch("moment");if(typeof streakTouch==="function")streakTouch();
      toast("👀 Si pri tom!",result.n>1?"Pozorovateľov spolu: "+nf(result.n):"Celé Slovensko sa teraz pozerá hore");
      confetti(60);haptic([30,60,30]);
    });
  }catch(e){}
  finally{momentJoinPending=false}
}
function momentUI(mo){
  const left=mo?.live?Math.ceil((mo.end-(Date.now()+(SOC.skew||0)))/1000):0;
  if(left<=0){
    if(mo?.live&&momTimer)setTimeout(socPoll,1500);
    stopMomentUI();return;
  }
  const bar=$("momentBar"),day=dayKey();
  if(!document.body.classList.contains("moment"))wakeOn();
  bar.classList.add("on");document.body.classList.add("moment");
  const mini=LS.get("ctl_momMini","")===day;bar.classList.toggle("mini",mini);
  const time=`${Math.floor(left/60)}:${String(left%60).padStart(2,"0")}`;
  bar.textContent=mini?time:"Pozri hore · "+time;
  if(!document.hidden&&PUSH.joined!==day&&!momentJoinPending&&Date.now()>=momentRetryAt&&LS.get("ctl_onb",0)&&S.pos)joinMoment(day);
  if(!momTimer)momTimer=setInterval(()=>{if(!document.hidden)momentUI(SOC.data?.moment)},1000);
}
// ťuk na pás: najprv vysvetlenie, potom kamera alebo zmenšenie pásu (nezakrýva obsah)
$("momentBar").onclick=()=>{haptic(10);const mo=SOC.data&&SOC.data.moment;$("momN").textContent=mo&&mo.n>1?"Práve sa hore pozerá "+nf(mo.n)+" "+ludia(mo.n)+" zo Slovenska.":"Celé Slovensko sa teraz na chvíľu pozerá hore.";$("momM").classList.add("on")};
$("momCam").onclick=()=>{$("momM").classList.remove("on");openAR()};
$("momMini").onclick=()=>{$("momM").classList.remove("on");LS.set("ctl_momMini",dayKey());$("momentBar").classList.add("mini")};
$("momClose").onclick=()=>$("momM").classList.remove("on");
ACH.push({id:"moment",i:"👀",n:"Spoločný moment",h:"Buď v appke počas spoločného momentu (červený pás Pozri hore)",c:()=>false});
HOOKS.social=HOOKS.social||[];HOOKS.social.push(D=>{if(D.now)SOC.skew=D.now-Date.now();momentUI(D.moment)});
// pri spustení: obnov prihlásenie raz denne a pošli SW identitu
setTimeout(()=>{syncPushUI();maybeAskPush();if(PUSH.on&&pushSupported()&&Notification.permission==="granted"){swTell();if(Date.now()-LS.get("ctl_pushT",0)>86400e3)enablePush(true)}},3000);
HOOKS.caught.push(()=>{if(COL.n===1)setTimeout(maybeAskPush,5000)});

// Staršie upozornenia na prelet otvoria radar.
if(location.hash==="#vesmir")history.replaceState(null,"",location.pathname+location.search);

// 👆 odkaz z upozornenia na spoločný moment (aj keď príde neskoro)
function momentFromHash(){if(!/#moment/.test(location.hash))return;try{history.replaceState(null,"",location.pathname)}catch(e){}
  setTimeout(async()=>{try{await socPoll()}catch(e){}const mo=SOC.data&&SOC.data.moment;if(mo&&mo.live)return;
    if(mo&&mo.end){const ago=Math.max(1,Math.round((Date.now()-mo.end)/60e3));toast("👀 Moment skončil pred "+ago+" min",(mo.n?"Pozeralo sa "+nf(mo.n)+" "+ludia(mo.n)+". ":"")+"Ďalší bude zajtra – nech ťa nezmešká 🔔")}},1200)}
momentFromHash();addEventListener("hashchange",momentFromHash);

// 🎉 ponuka upozornení raz automaticky: po prvej kartičke (pri návrate na Oblohu) a po prvom otvorení appky z plochy (iPhone)
function pushAutoOffer(key){
  if(!SOC.api||KID()||PUSH.on||LS.get(key,false)||!COL.n)return;
  let tries=0;
  const t=setInterval(()=>{
    if(++tries>45||PUSH.on){clearInterval(t);return}
    if(document.hidden||activeOverlay()||document.querySelector("dialog[open]")||S.view!=="now")return;
    clearInterval(t);LS.set(key,true);LS.set("ctl_pushAsked",false);openPushOffer();
  },2000);
}
// v245: ponuka vo chvíli, keď si hráč vyberie lietadlo, ktoré chce získať (raz; potom už len Nastavenia)
function pushHuntOffer(k){
  if(!SOC.api||KID()||PUSH.on||!COL.n||!pushSupported()&&!isIOS()||LS.get("ctl_pushHunt",false))return false;
  LS.set("ctl_pushHunt",true);LS.set("ctl_pushAsked",false);closeCard();openPushOffer(CAT[k].name);
  return $("pushM").classList.contains("on");
}
// v244: nie hneď po mávnutí, ale až keď sa hráč na Oblohu vráti z inej záložky alebo do otvorenej appky
let pushWasAway=false;
HOOKS.view.push(v=>{if(v!=="now"){pushWasAway=true;return}if(pushWasAway){pushWasAway=false;setTimeout(()=>pushAutoOffer("ctl_pushAuto"),1200)}});
document.addEventListener("visibilitychange",()=>{if(document.hidden)pushWasAway=true;else if(pushWasAway&&S.view==="now"){pushWasAway=false;setTimeout(()=>pushAutoOffer("ctl_pushAuto"),2500)}});
if(isIOS()&&isStandalone())setTimeout(()=>pushAutoOffer("ctl_pushAutoS"),8000);
