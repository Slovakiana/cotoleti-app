"use strict";
/* ============ 🎯 Najbližší cieľ a zisk z mávnutia (v244) ============
   Jeden riadok pod menom lietadla. Pred mávnutím povie, čo hráč práve týmto lietadlom získa,
   po mávnutí v tom istom riadku ukáže, čo pribudlo. Nezískaný typ sa nikdy nepomenuje (prezradil by kartičku).
   Pokojný začiatok: kým hráč nemá 3 mávnutia, Obloha ukazuje len radar, lietadlo a „Prvý deň“. */
const GOAL={hex:"",t:0,sig:"",gain:null,act:null,champAsked:false};
const goalWaved=hex=>!!(SOC.waved&&SOC.waved[SKD.format(new Date())+hex]);
const goalPieces=n=>pl(n,"chýba 1 lietadlo","chýbajú "+n+" lietadlá","chýba "+n+" lietadiel");
// návrhy pre jedno lietadlo: [priorita, ikona, text, kam vedie]
function goalOptions(a){
  const out=[],k=planeType(a);if(!k||k==="?")return out;
  const v=COL.types[k],own=!!(v&&v.n);
  if(!own){
    const last=SETS_T.find(s=>s.t.includes(k)&&s.t.every(x=>x===k||COL.types[x]?.n));
    out.push(last?[120,"🧩","Tento typ ti dokončí sadu "+last.n,"spec"]:[100,"✨","Tento typ ešte nemáš","cards"]);
  }
  if(typeof yearStarted==="function"&&yearStarted()&&!yearOwn(yearNow())[k])out.push([80,"📅","Nová pečiatka do Ročníka "+yearNow(),"year"]);
  if(own&&!COL.hex[a.hex]){
    const next=nextLv(v.n,k),gap=next?next-v.n:0;
    if(gap===1)out.push([90,"⭐","Toto lietadlo ti dá ďalšiu hviezdu","card:"+k]);
    else if(gap&&gap<=5)out.push([50-gap,"⭐","Do ďalšej hviezdy "+goalPieces(gap),"card:"+k]);
  }
  if(!COL.hex[a.hex]){
    const al=catchAirline(a,routeOf(a)).al,n=al?fleetCounts()[al]|0:0,m=n&&FLEET_MEDALS.find(x=>x[0]>n);
    if(m){const gap=m[0]-n;out.push([gap===1?85:gap<=3?60:20,"✈️","Letka "+fleetName(al)+": "+n+" z "+m[0]+(gap===1?", toto ti dá "+m[1]:""),"regs"])}
  }
  if(own){
    const top=champTop(k),need=CHAMPS.j?(top?(top.me?0:top.c-champMine(k)+1):Math.max(1,(CHAMPS.j.min||3)-champMine(k))):0;
    if(need===1)out.push([88,"👑","Stačí jedno stretnutie a koruna typu je tvoja","regs"]);
    else if(need&&need<=3)out.push([65,"👑","Do koruny typu "+pl(need,"chýba 1 stretnutie","chýbajú "+need+" stretnutia","chýba "+need+" stretnutí"),"regs"]);
  }
  const d=SOC.dv&&SOC.dv.j,rows=d&&d.div&&Array.isArray(d.rows)?d.rows:[],i=rows.findIndex(r=>r.me);
  if(i>0&&!KID()&&!leagueCapToday()){const gap=rows[i-1].w-rows[i].w+1;if(gap<=3)out.push([55,"🏅","V lige ti na "+i+". miesto "+pl(gap,"chýba 1 mávnutie","chýbajú "+gap+" mávnutia","chýba "+gap+" mávnutí"),"liga"])}
  return out;
}
function goalPick(a){
  if(!a||a.santa||a.emg||a.ground||S.manual||skyStale())return null;
  const best=goalWaved(a.hex)?null:goalOptions(a).sort((x,y)=>y[0]-x[0])[0];
  if(best&&best[0]>=75)return best;
  // iné lietadlo v dosahu, ktorého typ hráčovi chýba
  const other=S.list.find(b=>b.hex!==a.hex&&firstWaveEligible(b)&&!goalWaved(b.hex)&&!b.ground&&planeType(b)&&planeType(b)!=="?"&&!COL.types[planeType(b)]?.n);
  if(other)return [95,"✨","Neďaleko letí typ, ktorý ešte nemáš","pick:"+other.hex];
  return best||null;
}
function goalPaint(icon,text,act,gain){
  const el=$("goalLine"),sig=[icon,text,act,gain].join("|");if(!el)return;
  GOAL.act=act;el.hidden=!text;if(GOAL.sig===sig)return;GOAL.sig=sig;
  el.classList.toggle("gain",!!gain);el.replaceChildren();if(!text)return;
  const i=document.createElement("span"),t=document.createElement("span"),g=document.createElement("span");
  i.textContent=icon;t.textContent=text;t.className="goalTxt";g.textContent="›";i.setAttribute("aria-hidden","true");g.setAttribute("aria-hidden","true");el.append(i,t,g);
}
function goalRender(force){
  calmApply();
  const a=S.top;
  if(GOAL.gain){if(a&&a.hex===GOAL.gain.hex){goalPaint("🎉",GOAL.gain.parts.join(" · "),"gain",true);return}GOAL.gain=null}
  if(!a){goalPaint("","","");GOAL.hex="";return}
  if(!force&&GOAL.hex===a.hex&&Date.now()-GOAL.t<5e3)return;
  GOAL.hex=a.hex;GOAL.t=Date.now();
  const g=calmLevel()<1?null:goalPick(a);
  if(g)goalPaint(g[1],g[2],g[3]);else goalPaint("","","");
}
// čo mávnutie prinieslo: najviac tri veci, zvyšok je v „Posledné mávnutie“
function goalGain(batch){
  const c=batch.caught,parts=[],v=c&&COL.types[c.type];
  if(c&&c.type!=="?"){
    if(c.newType)parts.push("Nová kartička: "+catGuess(c.type).name);
    else if(v){const name=catGuess(c.type).name,l=cardStarMilestone(c.type,v),next=nextLv(v.n,c.type);
      if(l)parts.push("Nová hviezda ⭐ "+l+" z 4");else if(next)parts.push(name+" "+v.n+" z "+next)}
    const al=COL.cx?.[batch.hex]?.al,n=al?fleetCounts()[al]|0:0,m=n&&FLEET_MEDALS.find(x=>x[0]>n);
    if(m)parts.push("Letka "+fleetName(al)+" "+n+" z "+m[0]);
  }
  const crown=batch.items.find(x=>x[0].startsWith("👑")),set=batch.items.find(x=>x[0].startsWith("📚"));
  if(set)parts.splice(1,0,set[0]);
  if(crown&&parts.length<3)parts.push(crown[0]);
  if(!parts.length)parts.push(batch.low!=null?"Zamávané, do zbierky ho treba vyššie nad obzorom":"Zamávané");
  if(batch.notice&&batch.result)parts.splice(2,9,batch.result);
  if(calmLevel()===1&&!LS.get("ctl_calmTold",false)){LS.set("ctl_calmTold",true);parts.splice(1,9,"Nižšie pribudli výzvy a nástroje")}
  GOAL.gain={hex:batch.hex,parts:parts.slice(0,3)};
  if(!batch.notice)$("waveNotice").textContent=GOAL.gain.parts.join(" · ");
  goalRender();goalFloat();
  if(!GOAL.champAsked&&!KID()){GOAL.champAsked=true;setTimeout(()=>champLoad(),4000)}
}
const goalFloat=()=>{const f=$("waveFloat");if(f&&f.sync)f.sync()};
// poradie v lige príde zo servera o chvíľu neskôr; vráti true, keď ho riadok ukázal
function goalLeague(rank,gap){
  const g=GOAL.gain;if(!g||KID()||!S.top||S.top.hex!==g.hex)return false;
  g.parts=g.parts.slice(0,2);g.parts.push("Liga "+rank+". miesto"+(gap?", vyššie o "+gap:" 👑"));goalRender();goalFloat();return true;
}
$("goalLine").onclick=()=>{
  const [act,arg]=String(GOAL.act||"").split(":");haptic(6);
  if(act==="pick"){S.pick=arg;tick(true);goalRender(true);return}
  if(act==="gain"){const d=$("waveFeedback");if(!d.hidden){d.open=true;d.scrollIntoView({behavior:RM()?"auto":"smooth",block:"center"})}return}
  if(act==="liga"){openLeague("d");return}
  if(act==="card"&&COL.types[arg]?.n){openCard(arg);return}
  if(["cards","spec","year","regs"].includes(act)){setView("col");hangarTabSet(act);scrollTo(0,0)}
};

/* ---------- pokojný začiatok ---------- */
// 0 = len radar, lietadlo a Prvý deň · 1 = od 3. mávnutia aj výzvy a nástroje · 2 = od 5. mávnutia aj liga a Ročník
// bez GPS sa mávať nedá, preto hráč s ručným mestom vidí hneď všetko
const calmLevel=()=>{if(S.manual)return 2;const n=Math.max(COL.n|0,LS.get("ctl_waveN",0)|0);return n<3?0:n<5?1:2};
function calmApply(){const l=String(calmLevel());if(document.body.dataset.calm!==l)document.body.dataset.calm=l}
for(const k of ["live","heroStatic"])HOOKS[k].push(()=>goalRender());
HOOKS.caught.push(()=>{GOAL.t=0;calmApply()});
HOOKS.view.push(v=>{if(v==="now"){GOAL.t=0;goalRender()}});
calmApply();
