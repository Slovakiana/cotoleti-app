"use strict";
/* ============ 👋 Prvá minúta nováčika (v239) ============
   1. najprv živá obloha, potom otázky  2. cvičné mávnutie, keď práve nič neletí (bez bodov a kartičky)
   3. návod, ako appku otvoriť z TikToku v Safari alebo v Chrome */
let onbMap=null;
function onbStart(){
  const cv=$("onbMap");if(!cv||onbMap)return;
  if(ROBOT){$("onbMapN").hidden=true;return}
  onbMap=LiveMap.start(cv,{api:DEFAULT_PROXY,lang:I18N.lang,count:$("onbMapN"),label:$("onbMapPick")});
  if(inApp)inAppGuide($("onbInApp"));
}
function onbStop(){if(onbMap){onbMap.stop();onbMap=null}}

// 📱 prehliadač v TikToku, Instagrame či Facebooku: poloha v ňom často nejde a zbierka by ostala len tam
const inAppIOS=/iPhone|iPad|iPod/.test(navigator.userAgent);
const inAppName=/musical_ly|Bytedance|TikTok/i.test(navigator.userAgent)?"TikTok":/Instagram/i.test(navigator.userAgent)?"Instagram":/FBAN|FBAV|Messenger/i.test(navigator.userAgent)?"Facebook":"";
function inAppLink(){
  const u=new URL("https://cotoleti.app/"),s=LS.get("ctl_src",""),r=LS.get("ctl_ref","");
  if(s)u.searchParams.set("s",s+"-x"); // „-x“: návšteva je už započítaná, meria sa len prvé mávnutie
  if(/^[A-Za-z0-9]{16}$/.test(r)){u.searchParams.set("r",r);const f=LS.get("ctl_refk",null);if(f&&f.p===r)u.searchParams.set("k",f.k)}
  if(I18N.lang==="cs")u.searchParams.set("l","cs");
  return u.href;
}
function inAppGuide(box){
  if(!box)return;
  const br=inAppIOS?"Safari":"Chrome";
  box.innerHTML=`<b>📱 Otvor hru v prehliadači ${br}</b><span>${inAppName?`Si v prehliadači aplikácie ${inAppName}.`:"Si v prehliadači inej aplikácie."} Poloha v ňom často nefunguje.</span>
    <ol><li>Ťukni na <b>⋯</b> alebo na šípku v rohu obrazovky.</li><li>Vyber <b>Otvoriť v prehliadači</b>.</li></ol>
    <button type="button" class="linkBtn">📋 Skopírovať odkaz do ${br}</button>`;
  box.hidden=false;
  box.querySelector("button").onclick=async e=>{const b=e.currentTarget,u=inAppLink();
    try{await navigator.clipboard.writeText(u);b.textContent="✅ Skopírované, vlož ho do prehliadača "+br}catch(x){b.textContent=u}};
}

/* 👋 cvičné mávnutie */
const demoOffer=()=>!LS.get("ctl_demo",0)&&!COL.n&&!firstWaveComplete()&&!!$("demoM");
function demoOpen(){
  const m=$("demoM");m.classList.remove("done");$("demoT").textContent="Cvičné lietadlo letí okolo";$("demoTxt").textContent="Ťukni na Mávni, kým ho vidíš. Je to len ukážka, bez bodov a kartičky.";
  $("demoGo").textContent="👋 Mávni";$("demoGo").onclick=demoWave;$("demoX").hidden=false;
  m.returnFocus=$("firstWaveAction");m.classList.add("on");
}
function demoWave(){
  LS.set("ctl_demo",1);ev("demo");haptic([20,40,20]);
  $("demoM").classList.add("done");
  $("demoT").textContent="Presne takto!";
  $("demoTxt").textContent="Lietadlo ti zakývalo krídlami. Keď zamávaš skutočnému lietadlu nad sebou, získaš jeho kartičku do zbierky.";
  const eta=typeof nextArrivalMin==="function"?nextArrivalMin():0,kid=typeof KID==="function"&&KID(),b=$("demoGo");
  if(eta>=3&&!S.manual&&!kid){b.textContent="🔔 Upozorni ma, keď poletí";b.onclick=()=>{closeModal($("demoM"));quietArm(eta)}}
  else{b.textContent="Rozumiem";b.onclick=()=>closeModal($("demoM"));$("demoX").hidden=true}
  renderFirstWaveGuide(S.top);
}
$("demoX").onclick=()=>closeModal($("demoM"));
