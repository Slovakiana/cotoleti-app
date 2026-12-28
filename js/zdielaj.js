"use strict";
/* ============ 💌 Prosba o zdieľanie s obrázkom zbierky (v243) ============
   Aktívnemu hráčovi (aspoň 10 lietadiel a 3 dni s mávnutím) sa ukáže raz, po „Neskôr“ ešte raz o týždeň.
   Na obrázku sú len súčty zo zbierky: žiadna poloha, obec ani prezývka. V Detskom režime sa neponúka. */
const SHARE_ASK={blob:null,url:"",busy:false,tries:0};
const shareAskKid=()=>typeof KID==="function"&&KID();
const shareAskLink=()=>{const q=[];if(typeof PID!=="undefined"&&/^[A-Za-z0-9]{16}$/.test(PID))q.push("r="+PID);if(I18N.lang==="cs")q.push("l=cs");return "https://cotoleti.app/z"+(q.length?"?"+q.join("&"):"")};
function shareAskDue(now=Date.now()){
  const st=LS.get("ctl_shareAsk",null);
  if(shareAskKid()||!LS.get("ctl_onb",0)||(COL.n|0)<10||careerDays()<3)return false;
  return !st||(!st.done&&st.n<2&&now-st.t>7*86400e3);
}
// najvzácnejší typ v zbierke, ktorý má vlastnú maľbu
function shareAskPlane(){
  const own=Object.entries(COL.types||{}).filter(([k,v])=>k!=="?"&&v.n>0&&typeof BIZJET_PROFILES!=="undefined"&&!BIZJET_PROFILES.has(k)&&cardIllustration(k,cardCoverForm(v),v.shiny));
  const rank={c:0,u:1,r:2,e:3,l:4},best=own.sort((a,b)=>rank[typeTier(b[0])]-rank[typeTier(a[0])]||a[1].n-b[1].n)[0];
  if(!best)return {name:"",tier:"",art:"lib/card-art/a320.webp"};
  const [k,v]=best;return {name:catGuess(k).name,tier:RAR[typeTier(k)].n,art:cardArtURL(cardCoverForm(v),catGuess(k).code,false,v.shiny)};
}
function shareAskStats(){
  const t=ownTypes(),a=Object.keys(airportBook()).length;
  return [[t,pl(t,"typ","typy","typov")],[a,pl(a,"letisko","letiská","letísk")],[careerDays(),pl(careerDays(),"deň","dni","dní")+" s mávaním"]].filter(x=>x[0]>0);
}
async function shareAskDraw(){
  const W=1080,H=1350,cv=document.createElement("canvas"),x=cv.getContext("2d"),p=shareAskPlane(),css=getComputedStyle(document.documentElement);
  const gold=css.getPropertyValue("--brand-signal").trim()||"gold",night=css.getPropertyValue("--brand-night").trim()||"black",white="white";
  cv.width=W;cv.height=H;
  const im=new Image();im.src=p.art;
  await Promise.all([im.decode().catch(()=>{}),document.fonts?.load("900 80px Unbounded").catch(()=>{}),document.fonts?.load("700 40px Inter").catch(()=>{})]);
  x.fillStyle=night;x.fillRect(0,0,W,H);
  if(im.naturalWidth){const s=Math.max(W/im.naturalWidth,720/im.naturalHeight),w=im.naturalWidth*s,h=im.naturalHeight*s;x.save();x.beginPath();x.rect(0,0,W,720);x.clip();x.drawImage(im,(W-w)/2,(720-h)/2,w,h);x.restore()}
  const shade=(y0,y1,a,b)=>{x.save();x.fillStyle=night;for(let y=y0;y<y1;y+=2){x.globalAlpha=a+(b-a)*(y-y0)/(y1-y0);x.fillRect(0,y,W,2)}x.restore()};
  shade(0,190,.75,0);shade(430,720,0,1);x.fillStyle=night;x.fillRect(0,720,W,H-720);
  x.fillStyle=white;x.font="900 46px Unbounded, sans-serif";x.fillText("Čo to letí?",64,104);
  if(p.name){x.textAlign="right";x.font="700 34px Inter, sans-serif";x.fillText(p.name+" · "+p.tier,W-64,100,480);x.textAlign="left"}
  const n=COL.n|0;
  x.fillStyle=gold;x.font="900 210px Unbounded, sans-serif";x.fillText(nf(n),58,800,960);
  x.fillStyle=white;x.font="900 50px Unbounded, sans-serif";x.fillText(pl(n,"lietadlu","lietadlám","lietadlám")+" som už zamával(a)",64,880,950);
  const st=shareAskStats(),cw=(W-128-(st.length-1)*24)/Math.max(1,st.length);
  st.forEach(([v,l],i)=>{const cx=64+i*(cw+24);x.fillStyle="rgb(255 255 255/.09)";x.beginPath();x.roundRect(cx,930,cw,150,28);x.fill();
    x.textAlign="center";x.fillStyle=gold;x.font="900 58px Unbounded, sans-serif";x.fillText(nf(v),cx+cw/2,1008,cw-30);x.fillStyle=white;x.font="600 32px Inter, sans-serif";x.fillText(l,cx+cw/2,1054,cw-24);x.textAlign="left"});
  x.fillStyle=gold;x.beginPath();x.roundRect(64,1120,W-128,166,36);x.fill();
  x.fillStyle=night;x.textAlign="center";x.font="900 46px Unbounded, sans-serif";x.fillText("A čo letí nad tebou?",W/2,1194,880);x.font="800 40px Inter, sans-serif";x.fillText("cotoleti.app",W/2,1252);x.textAlign="left";
  return new Promise(r=>cv.toBlob(r,"image/jpeg",.92));
}
const shareAskText=()=>"👋 Mávam skutočným lietadlám nad hlavou a zbieram ich kartičky ✈️ Pozri, čo letí nad tebou. Zadarmo a bez registrácie: "+shareAskLink();
async function shareAskOpen(auto=false){
  const m=$("askM");if(!m||shareAskKid())return;
  if(!SHARE_ASK.blob||!auto){SHARE_ASK.blob=await shareAskDraw().catch(()=>null)}
  if(!SHARE_ASK.blob)return;
  // obrázok sa kreslil chvíľu: medzitým sa mohlo otvoriť iné okno
  if(auto&&!shareAskQuiet())return;
  if(SHARE_ASK.url)URL.revokeObjectURL(SHARE_ASK.url);
  SHARE_ASK.url=URL.createObjectURL(SHARE_ASK.blob);$("askImg").src=SHARE_ASK.url;
  const d=dayKey(),yr=d>="2026-12-26"&&d<="2027-01-10";
  $("askYear").hidden=!yr;if(yr)$("askYear").textContent=d<"2027-01-01"?"📅 1. januára začíname všetci Ročník 2027 od nuly. Najlepší čas pridať sa!":"📅 Ročník 2027 sa práve začal a všetci idú od nuly. Najlepší čas pridať sa!";
  $("askLater").textContent=auto?"Neskôr":"Zavrieť";
  if(auto){const st=LS.get("ctl_shareAsk",null)||{n:0};LS.set("ctl_shareAsk",{n:st.n+1,t:Date.now()});useMark("ask_seen")}
  m.classList.add("on");
}
const shareAskQuiet=()=>!document.hidden&&!document.querySelector(".modal.on,dialog[open],[data-overlay].on,#onb.active")&&!document.body.classList.contains("moment")&&!(typeof WB!=="undefined"&&WB);
function shareAskTry(){
  if(!shareAskDue()||(typeof TOGETHER!=="undefined"&&TOGETHER.shown))return;
  if(!shareAskQuiet()){if(SHARE_ASK.tries++<20)setTimeout(shareAskTry,5000);return}
  shareAskOpen(true);
}
$("askGo").onclick=async()=>{
  if(SHARE_ASK.busy||!SHARE_ASK.blob)return;SHARE_ASK.busy=true;useMark("ask_share");
  const st=LS.get("ctl_shareAsk",null)||{n:1,t:Date.now()};LS.set("ctl_shareAsk",{...st,done:1});
  try{closeModal($("askM"));await shareBlob(SHARE_ASK.blob,"moja-zbierka-lietadiel.jpg",shareAskText())}finally{SHARE_ASK.busy=false}
};
$("askCopy").onclick=async()=>{try{await navigator.clipboard.writeText(shareAskLink());$("askCopy").textContent="✅ Odkaz skopírovaný"}catch(e){$("askCopy").textContent=shareAskLink()}};
$("askLater").onclick=()=>closeModal($("askM"));
if(!ROBOT)setTimeout(shareAskTry,9000);
