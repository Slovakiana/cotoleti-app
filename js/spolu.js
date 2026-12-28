"use strict";
/* ============ 👯 Pozvánka s kamarátstvom · 📅 privítanie Ročníka · 📊 Môj mesiac (v245) ============
   Kamarátstvo vznikne, až keď pozvaný ťukne na Áno (ten, kto pozval, poslal vlastný odkaz s kľúčom na 7 dní).
   Mesiac sa ráta len zo zbierky v mobile, nič nové sa neposiela. */
const TOGETHER={shown:false,busy:false};
const togetherQuiet=()=>S.view==="now"&&!!LS.get("ctl_onb",0)&&shareAskQuiet()&&!activeOverlay();

/* ---------- 👯 pozvánka ---------- */
const FRIEND_KEY_MS=7*864e5;
function friendInvite(now=Date.now()){
  const f=LS.get("ctl_refk",null);
  if(!f||!/^[A-Za-z0-9]{16}$/.test(f.p||"")||!/^[A-Za-z0-9]{10}$/.test(f.k||""))return null;
  if(KID()||f.p===LS.get("ctl_pid","")||!(now-f.t<FRIEND_KEY_MS)){if(LS.get("ctl_onb",0))LS.set("ctl_refk",null);return null}
  return f;
}
function friendOffer(){
  // nový hráč najprv zažije prvé mávnutie
  if(!COL.n||!SOC.api||!friendInvite()||!togetherQuiet())return false;
  $("friendM").returnFocus=$("statusPill");$("friendM").classList.add("on");TOGETHER.shown=true;return true;
}
$("friendNo").onclick=()=>{LS.set("ctl_refk",null);closeModal($("friendM"))};
$("friendYes").onclick=async()=>{
  const f=friendInvite();if(!f||TOGETHER.busy){if(!f)closeModal($("friendM"));return}
  TOGETHER.busy=true;$("friendYes").disabled=true;
  try{
    const r=await apiPost("/api/friend",{pid:f.p,fk:f.k}),j=await r.json().catch(()=>({}));
    if(!r.ok&&(r.status===429||r.status>=500))throw Error("retry");
    LS.set("ctl_refk",null);closeModal($("friendM"));
    if(r.ok){SOC.frw=null;toast("👯 Ste kamaráti"+(j.n?": "+j.n:""),"Vašu ligu nájdeš v Liga → Kamaráti","#ffcf4f");confetti(60)}
    else toast("Pozvánka už neplatí","Platí 7 dní. Popros kamaráta o novú.");
  }catch(e){toast("Teraz sa to nepodarilo","Skús to o chvíľu znova.")}
  TOGETHER.busy=false;$("friendYes").disabled=false;
};

/* ---------- 📅 privítanie Ročníka ---------- */
function newYearDue(){return yearStarted()&&dayKey().slice(5,7)==="01"&&COL.n>0&&LS.get("ctl_yearHi","")!==yearNow()}
function newYearOffer(){
  if(!newYearDue()||!togetherQuiet())return false;
  LS.set("ctl_yearHi",yearNow());TOGETHER.shown=true;
  $("newYearT").textContent="Ročník "+yearNow()+" je tu!";
  $("newYearShare").hidden=KID();
  $("newYearM").returnFocus=$("homeYear");$("newYearM").classList.add("on");
  newYearDraw().then(b=>{TOGETHER.blob=b}).catch(()=>{});
  return true;
}
async function newYearDraw(){
  const W=1080,H=1350,cv=document.createElement("canvas"),x=cv.getContext("2d"),css=getComputedStyle(document.documentElement);
  const gold=css.getPropertyValue("--brand-signal").trim()||"gold",night=css.getPropertyValue("--brand-night").trim()||"black",white="white";
  cv.width=W;cv.height=H;
  const im=new Image();im.src=shareAskPlane().art;
  await Promise.all([im.decode().catch(()=>{}),document.fonts?.load("900 80px Unbounded").catch(()=>{}),document.fonts?.load("700 40px Inter").catch(()=>{})]);
  x.fillStyle=night;x.fillRect(0,0,W,H);
  if(im.naturalWidth){const s=Math.max(W/im.naturalWidth,700/im.naturalHeight),w=im.naturalWidth*s,h=im.naturalHeight*s;x.save();x.beginPath();x.rect(0,0,W,700);x.clip();x.drawImage(im,(W-w)/2,(700-h)/2,w,h);x.restore()}
  x.save();x.fillStyle=night;for(let y=0;y<700;y+=2){x.globalAlpha=y<190?.75*(1-y/190):y>400?(y-400)/300:0;if(x.globalAlpha)x.fillRect(0,y,W,2)}x.restore();
  x.fillStyle=white;x.font="900 46px Unbounded, sans-serif";x.fillText("Čo to letí?",64,104);
  x.font="900 54px Unbounded, sans-serif";x.fillText("Ročník",64,720);
  x.fillStyle=gold;x.font="900 230px Unbounded, sans-serif";x.fillText(yearNow(),54,920,970);
  x.fillStyle=white;x.font="900 44px Unbounded, sans-serif";x.fillText("Všetci začíname od nuly.",64,1002,950);
  x.font="600 36px Inter, sans-serif";x.fillText("Koľko typov lietadiel stihneš zazrieť do konca roka?",64,1062,950);
  x.fillStyle=gold;x.beginPath();x.roundRect(64,1120,W-128,166,36);x.fill();
  x.fillStyle=night;x.textAlign="center";x.font="900 46px Unbounded, sans-serif";x.fillText("Pridaj sa ku mne",W/2,1194,880);x.font="800 40px Inter, sans-serif";x.fillText("cotoleti.app",W/2,1252);
  return new Promise(r=>cv.toBlob(r,"image/jpeg",.92));
}
$("newYearGo").onclick=()=>closeModal($("newYearM"));
$("newYearShare").onclick=async()=>{
  if(TOGETHER.busy)return;TOGETHER.busy=true;
  try{const b=TOGETHER.blob||await newYearDraw();closeModal($("newYearM"));
    await shareBlob(b,"rocnik-"+yearNow()+".jpg","📅 Ročník "+yearNow()+" sa začal a všetci ideme od nuly. Zamávaj lietadlu nad sebou a zbieraj so mnou: "+shareAskLink())}catch(e){}
  TOGETHER.busy=false;
};

/* ---------- 📊 Môj mesiac ---------- */
const MONTHS_SK=["Január","Február","Marec","Apríl","Máj","Jún","Júl","August","September","Október","November","December"];
const monthBefore=(key,by=1)=>{const [y,m]=key.split("-").map(Number),i=y*12+m-1-by;return Math.floor(i/12)+"-"+String(i%12+1).padStart(2,"0")};
const monthName=key=>MONTHS_SK[+key.slice(5)-1]+" "+key.slice(0,4);
function monthModel(key,entries=JournalModel.entries(COL.cx)){
  const list=entries.filter(e=>e.ty&&weekDayKey(e.t).slice(0,7)===key),types=new Set(list.map(e=>e.ty).filter(t=>t!=="?")),planes=new Map();
  for(const e of list){const p=planes.get(e.hex)||{n:0,ty:e.ty,reg:e.reg||""};p.n++;planes.set(e.hex,p)}
  const rank={c:0,u:1,r:2,e:3,l:4};
  return {key,waves:list.length,types:types.size,days:new Set(list.map(e=>weekDayKey(e.t))).size,
    fresh:Object.entries(COL.types).filter(([k,v])=>k!=="?"&&v.n&&v.first&&weekDayKey(v.first).slice(0,7)===key).length,
    rare:[...types].sort((a,b)=>rank[typeTier(b)]-rank[typeTier(a)])[0]||"",
    friend:[...planes.values()].filter(p=>p.n>1&&p.reg).sort((a,b)=>b.n-a.n)[0]||null};
}
const lastMonth=()=>monthBefore(dayKey().slice(0,7));
function monthOpen(){
  const m=monthModel(lastMonth()),p=monthModel(monthBefore(m.key)),had=p.waves>0;
  const row=(label,a,b)=>`<div class="yRow"><span>${label}${had?`<small class="lookSub monthWas">${monthName(p.key)}: ${nf(b)}</small>`:""}</span><b>${nf(a)}${had&&a>b?" ▲":""}</b></div>`;
  $("monthT").textContent=monthName(m.key);
  $("monthBody").innerHTML=row("👋 Mávnutia",m.waves,p.waves)+row("✈️ Rôzne typy",m.types,p.types)+row("✨ Nové kartičky",m.fresh,p.fresh)+row("🗓️ Dni s mávnutím",m.days,p.days)+
    (m.rare?`<div class="yRow"><span>💎 Najvzácnejšie lietadlo</span><b>${esc(catGuess(m.rare).name)}</b></div>`:"")+
    (m.friend?`<div class="yRow"><span>🤝 Najvernejší starý známy</span><b>${esc(m.friend.reg)} · ${m.friend.n}×</b></div>`:"");
  LS.set("ctl_monthSeen",m.key);monthHome();
  $("monthM").returnFocus=document.activeElement;$("monthM").classList.add("on");
}
function monthHome(){
  const key=lastMonth(),ok=!!LS.get("ctl_onb",0)&&monthModel(key).waves>=3;
  $("b-month").hidden=!ok;
  $("homeMonth").hidden=!ok||+dayKey().slice(8)>7||LS.get("ctl_monthSeen","")===key;
  if(ok)$("hmTitle").textContent=monthName(key)+": pozri, ako sa ti darilo";
}
$("homeMonth").onclick=monthOpen;$("b-month").onclick=monthOpen;$("monthClose").onclick=()=>closeModal($("monthM"));
HOOKS.view.push(()=>monthHome());

/* ---------- pokojná chvíľa: najviac jedno okno za otvorenie appky ---------- */
function togetherTry(){if(!TOGETHER.shown&&!document.hidden)friendOffer()||newYearOffer()}
if(!ROBOT){setInterval(togetherTry,4000);setTimeout(monthHome,2500)}
