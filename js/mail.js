"use strict";
/* ============ ✉️ Lietadlo ako poštár ============ */
const MAILS=["Pekný deň! ☀️","Pozdrav zo Slovenska 🇸🇰","Šťastnú cestu! ✈️","Mávam ti zdola 👋","Dobrú noc 🌙","Zdravím z oblakov ☁️","Usmej sa 😊","Si super! 🔥","Bezpečný let 🙏","Ahoj z gauča 🛋️","Pekný výhľad! 🌄","Ahoj z okna 🪟"];
const MAIL_EMO=["☀️","🇸🇰","✈️","👋","🌙","❤️","😊","🔥","🙏","🛋️","👀","🥺"];
const POSTQ=[];let postCur=null,mailHex=null;
function openMail(){
  const a=S.top;if(!a){toast("Nad tebou práve nič neletí","Počkaj na lietadlo");return}
  mailHex=a.hex;
  const kid=typeof KID==="function"&&KID();$("mailOwn").hidden=kid;$("mailHint").hidden=kid;$("mailTxt").value="";
  $("mailList").hidden=false;$("mailStatus").hidden=true;$("mailClose").textContent="Zrušiť";
  const rt=routeOf(a);
  $("mailTo").textContent=`Tvoj pozdrav doručí lietadlo ${rt?"→ "+citySk(rt.destination.municipality):titleOf(a)} ľuďom, nad ktorými preletí`;
  $("mailList").innerHTML=MAILS.map((m,i)=>`<button data-i="${i}">${esc(m)}</button>`).join("");
  $("mailM").classList.add("on");haptic(8);
}
$("mailClose").onclick=()=>$("mailM").classList.remove("on");
$("mailList").onclick=e=>{const b=e.target.closest("button");if(b)sendMail(+b.dataset.i,"")};
// ✉️ vlastný text (v220): krátky pozdrav; server odmietne odkazy, čísla a nevhodné slová
$("mailOwn").onsubmit=e=>{e.preventDefault();const t=$("mailTxt").value.replace(/\s+/g," ").trim();
  if(t.length<2){$("mailTxt").focus();return}
  if(/https?:|www\.|@|\d[\d\s\-\/.]{5,}\d/i.test(t)){toast("Bez odkazov a telefónnych čísel 🙂","Napíš len krátky pozdrav");return}
  sendMail(0,t.slice(0,80))};
async function sendMail(i,txt){
  if(KID())return;
  const a=S.list.find(plane=>plane.hex===mailHex);
  if(!a||a.emg||a.ground||skyStale()){
    $("mailStatus").hidden=false;
    $("mailStatus").textContent="Tento let už nie je dostupný. Zavri pozdrav a vyber iné lietadlo.";
    $("mailClose").textContent="Zavrieť";$("mailClose").focus();
    $("mailList").hidden=true;$("mailOwn").hidden=true;$("mailHint").hidden=true;
    return;
  }
  $("mailM").classList.remove("on");
  haptic([20,40,20]);flyEmoji("✉️",$("b-wave"));
  if(!SOC.api){toast("Pozdrav sa teraz nedá poslať","Skús to, keď budeš online");return}
  try{
    const r=await apiPost("/api/mail",{hex:a.hex,msg:i,...(txt?{txt}:{}),...posR(),nick:LS.get("ctl_nick","")});
    const j=await r.json();
    if(j.error==="txt"){toast("Tento pozdrav sa nedá poslať","Skús iné slová – bez odkazov, čísel a nevhodných slov");$("mailM").classList.add("on");$("mailTxt").value=txt;$("mailTxt").focus();return}
    if(j.dup)toast("✉️ Toto lietadlo už tvoj pozdrav nesie","Skús ďalšie lietadlo");
    else if(j.error==="limit")toast("Na dnes stačilo 😊","Pošli ďalšie zajtra");
    else if(j.error==="far")toast("Toto lietadlo je od teba priďaleko","Pozdrav pošli lietadlu nad tebou");
    else if(j.error)toast("Pozdrav sa nepodarilo poslať","Skús o chvíľu");
    else{toast("✉️ Pozdrav je na palube!","Keď ho lietadlo doručí, dám ti vedieť 📬");grantAch("mail");if(typeof dailyEvent==="function")dailyEvent("mail");{const md=LS.get("ctl_mpd",{d:"",n:0});if(md.d!==dayKey()){md.d=dayKey();md.n=0}if(md.n<3){COL.pts+=2;md.n++}LS.set("ctl_mpd",md)}LS.set("ctl_col",COL);setTimeout(socPoll,800)}
  }catch(err){toast("Pozdrav sa nepodarilo poslať","Skús znova")}
}
const mailText=m=>m.txt||MAILS[m.msg]||"Ahoj!";
function showPost(){
  if(postCur||!POSTQ.length)return;
  // nie cez úvod ani cez iné otvorené okno – počkaj
  if(document.hidden||!LS.get("ctl_onb",0)||activeOverlay()||document.querySelector("dialog[open]")){clearTimeout(showPost.t);showPost.t=setTimeout(showPost,4000);return}
  postCur=POSTQ.shift();const m=postCur,pl=S.list.find(x=>x.hex===m.hex);
  $("postCard").innerHTML=`<div class="stamp">${esc(m.emoji||"✉️")}</div><div class="k">✉️ Z neba ti prišiel pozdrav</div>
    <div class="m${m.txt?" own":""}"${m.txt?' translate="no"':""}>${esc(mailText(m))}${m.txt&&m.mid?` <button class="rep" id="postTxtRep" aria-label="Nahlásiť nevhodný pozdrav">🚩</button>`:""}</div><div class="f">Posiela: <b${m.nick?' translate="no"':""}>${staffHTML(m.nick||"neznámy spotter",m.adm)}</b>${m.nick?` <button class="rep" id="postRep" aria-label="Nahlásiť nevhodné meno">🚩</button>`:""}${m.town?" · "+esc(m.town):m.k&&KRAJ[m.k]?" · "+esc(KRAJ[m.k][2])+" kraj":""}</div>
    <div class="via">✈️ doručil ${esc(pl?[airlineOf(pl),titleOf(pl)].filter(Boolean).join(" "):"let nad tebou")} · ${new Date().toLocaleTimeString("sk-SK",{hour:"2-digit",minute:"2-digit"})}</div>`;
  if($("postRep"))$("postRep").onclick=e=>reportName(m.nick,e.currentTarget);
  if($("postTxtRep"))$("postTxtRep").onclick=async e=>{const btn=e.currentTarget;btn.disabled=true;
    try{await apiPost("/api/mailrep",{mid:m.mid});m.txt="";m.rep=1;btn.closest(".m").textContent=MAILS[m.msg]||"Ahoj!";toast("Ďakujeme, pozdrav sme skryli","Pomáhaš, aby hra bola bezpečná")}catch(err){btn.disabled=false;toast("Nahlásenie sa nepodarilo","Skús znova")}};
  $("postM").classList.add("on");haptic([30,60,30]);ping("r");grantAch("post");
}
$("postClose").onclick=()=>{$("postM").classList.remove("on");postCur=null;setTimeout(showPost,400)};
document.addEventListener("visibilitychange",()=>{if(!document.hidden)showPost()});
$("postReply").onclick=()=>{$("postClose").click();openMail()};
$("postShare").onclick=()=>{
  const m=postCur;if(!m)return;const W=1080,H=1920,c=document.createElement("canvas");c.width=W;c.height=H;const x=c.getContext("2d");
  const g=x.createLinearGradient(0,0,W,H);g.addColorStop(0,"#1b2a6b");g.addColorStop(1,"#ff8a4f");x.fillStyle=g;x.fillRect(0,0,W,H);
  x.fillStyle="#fff8ec";rr(x,90,460,900,900,50);x.fill();x.setLineDash([18,14]);x.strokeStyle="rgba(193,120,40,.5)";x.lineWidth=5;rr(x,120,490,840,840,36);x.stroke();x.setLineDash([]);
  x.fillStyle="#b06a1e";x.font="700 34px Inter, sans-serif";x.textAlign="left";x.fillText("✉️ LIETADLO MI PRINIESLO POZDRAV",160,600);
  x.fillStyle="#2b1d0e";x.font="900 76px Unbounded, sans-serif";if(m.txt){x.font="900 60px Unbounded, sans-serif";wrapText(x,m.txt,160,740,760,76,5)}else wrapText(x,MAILS[m.msg]||"Ahoj!",160,760,760,92,3);
  x.fillStyle="#6b4a2a";x.font="500 40px Inter, sans-serif";x.fillText("Posiela: "+(m.nick||"neznámy spotter")+(m.town?" · "+m.town:""),160,1180);
  x.font="160px sans-serif";x.textAlign="right";x.fillText(m.emoji||"✉️",940,1290);
  // ✈️ trasa pozdravu: kraj odosielateľa → moje mesto, a ktoré lietadlo ho doručilo
  {const kr=KRAJ[m.k],me=S.pos&&typeof townOf==="function"?townOf(S.pos):"",pl=S.list&&S.list.find(q=>q.hex===m.hex);
    if(kr&&kr[0]&&S.pos){const km=Math.round(distBear(kr[0],kr[1],S.pos.lat,S.pos.lon).d/1000);
      x.textAlign="center";x.fillStyle="#fff";x.font="800 40px Inter, sans-serif";x.fillText("Cesta pozdravu",W/2,280);
      x.strokeStyle="rgba(255,255,255,.85)";x.lineWidth=6;x.setLineDash([4,18]);x.lineCap="round";x.beginPath();x.moveTo(200,360);x.quadraticCurveTo(W/2,300,W-200,360);x.stroke();x.setLineDash([]);
      x.fillStyle="#fff";for(const px of [200,W-200]){x.beginPath();x.arc(px,360,14,0,7);x.fill()}
      x.font="60px sans-serif";x.fillText("✈️",W/2,350);
      x.font="600 32px Inter, sans-serif";x.textAlign="left";x.fillText(kr[2]+" kraj",120,420);x.textAlign="right";x.fillText(me||"ku mne",W-120,420);
      x.textAlign="center";x.font="500 30px Inter, sans-serif";x.fillText((km>5?"~"+nf(km)+" km":"")+(pl?(km>5?" · ":"")+"doručil "+titleOf(pl):""),W/2,452)}}
  x.textAlign="center";x.fillStyle="#fff";x.font="900 60px Unbounded, sans-serif";x.fillText("Čo to letí? ✈️",W/2,H-450);
  x.font="500 36px Inter, sans-serif";x.fillText("Lietadlá roznášajú pozdravy po Slovensku",W/2,H-385);x.fillText(APP_HOST,W/2,H-335);
  c.toBlob(b=>b&&shareBlob(b,"pozdrav.png",(m.town?"Z neba mi prišiel pozdrav z "+m.town:"Z neba mi prišiel pozdrav")+" ✉️ Doručilo ho lietadlo. "+appLink()+TAGS),"image/png");
};
ACH.push({id:"mail",i:"✉️",n:"Prvý pozdrav lietadlom",h:"Podrž 👋 a vyber ✉️ – pošli pozdrav lietadlom",soc:1,c:()=>false},{id:"post",i:"📬",n:"Prišiel mi pozdrav",h:"Príde, keď nad tebou preletí lietadlo s pozdravom od iného hráča",soc:1,c:()=>false});
if(typeof DAILY_POOL!=="undefined")DAILY_POOL.push({id:"mail",i:"✉️",n:"Pošli pozdrav lietadlom",h:"Mávni → ✉️",ev:true});
HOOKS.social=HOOKS.social||[];
HOOKS.social.push(D=>{
  (D.mailsIn||[]).forEach(m=>POSTQ.push(m));showPost();
  const out=D.mailsOut||[];
  if(out.length){const places=[...new Set(out.map(o=>o.town||(KRAJ[o.k]?KRAJ[o.k][2]+" kraj":"Slovensko")))];toast("📬 Tvoj pozdrav dorazil!","Pristál v: "+places.join(", "),"#ffcf8a");confetti(40)}
});
