/* 📅 Ročník (v238): každý kalendárny rok nová zbierka typov od nuly, stará zbierka ostáva.
   Pečiatku dáva server pri overenom mávnutí (aj lietadlu, ktorému si už niekedy zamával). Zdroj pravdy je server,
   COL.yr = {"2027":{A320:čas}} je kópia pre kartičky a hranie bez signálu, COL.yrM = {"2027":počet udelených medailí}. */
const YEAR_FIRST=2027;
const YEAR_MEDALS=[[25,"🥉","Bronz",50],[50,"🥈","Striebro",100],[80,"🥇","Zlato",200],[110,"💎","Platina",300]];
const YEARS={j:null,t:0,busy:false,failed:false};
const yearReal=()=>+dayKey().slice(0,4);
const yearNow=()=>String(Math.max(YEAR_FIRST,yearReal()));
const yearStarted=()=>yearReal()>=YEAR_FIRST;
const yearOwn=y=>(COL.yr&&COL.yr[y||yearNow()])||{};
const yearCount=y=>Object.keys(yearOwn(y)).length;
const yearMedal=n=>YEAR_MEDALS.filter(m=>n>=m[0]).length;
const yearBest=()=>Math.max(0,...Object.keys(COL.yr||{}).map(y=>yearCount(y)));
const yearDaysLeft=()=>Math.max(1,Math.round((Date.parse(YEAR_FIRST+"-01-01T12:00:00Z")-Date.parse(dayKey()+"T12:00:00Z"))/864e5));
function yearProgress(n){
  const i=yearMedal(n),next=YEAR_MEDALS[i],from=i?YEAR_MEDALS[i-1][0]:0;
  return {next,left:next?next[0]-n:0,pct:next?Math.round((n-from)/(next[0]-from)*100):100};
}
YEAR_MEDALS.forEach(([need,icon,name],i)=>ACH.push({id:"year"+(i+1),i:icon,n:"Ročník · "+name,h:"Zamávaj "+need+" rôznym typom lietadiel za jeden kalendárny rok",c:()=>yearBest()>=need}));

function yearStore(y,types){
  COL.yr=COL.yr||{};const own=COL.yr[y]=COL.yr[y]||{};let added=0;
  for(const [k,t] of Object.entries(types||{}))if(/^[A-Z0-9]{2,5}$/.test(k)&&!own[k]){own[k]=+t||Date.now();added++}
  return added;
}
// medaila: raz za rok a stupeň, body navyše
function yearRewards(y,quiet){
  const m=yearMedal(yearCount(y)),had=(COL.yrM&&COL.yrM[y])|0;if(m<=had)return;
  COL.yrM=COL.yrM||{};COL.yrM[y]=m;
  const pts=YEAR_MEDALS.slice(had,m).reduce((s,x)=>s+x[3],0);COL.pts+=pts;LS.set("ctl_col",COL);
  for(let i=had;i<m;i++)grantAch("year"+(i+1),{quiet:true});
  if(quiet)return;
  const x=YEAR_MEDALS[m-1];
  toast(x[1]+" "+x[2]+" ročníka "+y+"!",x[0]+" typov za jeden rok · +"+pts+" b","#ffcf4f");confetti(120);
}
function yearFromWave(r){
  if(!r||!/^\d{4}$/.test(r.y)||!r.type)return;
  yearStore(r.y,{[r.type]:r.t});LS.set("ctl_col",COL);
  if(r.fresh){
    if(typeof WB!=="undefined"&&WB)WB.items.push(["📅 Pečiatka ročníka "+r.y+" · "+r.n+". typ"]);
    YEARS.t=0;yearRewards(r.y);
  }
  yearHome();if(typeof hangarTab!=="undefined"&&hangarTab==="year"&&S.view==="col")yearRender();
}
async function yearLoad(force){
  if(YEARS.busy||(!force&&Date.now()-YEARS.t<120e3)||typeof apiPost!=="function"||!SOC.api)return;
  YEARS.busy=true;
  try{
    const r=await apiPost("/api/rocnik",{}),j=await r.json();
    if(!r.ok||!Array.isArray(j.rows))throw Error("year");
    YEARS.j=j;YEARS.t=Date.now();YEARS.failed=false;
    let added=0;for(const [y,types] of Object.entries(j.mine||{}))if(/^\d{4}$/.test(y)){added+=yearStore(y,types);yearRewards(y,true)}
    if(added){LS.set("ctl_col",COL);if(S.view==="col"&&hangarTab==="cards")renderCards()}
  }catch(e){YEARS.failed=true}
  YEARS.busy=false;yearHome();
  if(hangarTab==="year"&&S.view==="col")yearRender();
}
// 🔖 pečiatka na kartičke (vpravo hore na maľbe)
function yearCardStamp(code){
  const y=yearNow();if(!yearOwn(y)[code])return "";
  return '<g data-card-year="'+y+'" transform="translate(364 126) rotate(-12)"><circle r="25" fill="#0b1221" fill-opacity=".88" stroke="#ffcf67" stroke-width="2"/><circle r="20" fill="none" stroke="#ffcf67" stroke-opacity=".6" stroke-dasharray="2 3"/><text y="8" text-anchor="middle" fill="#ffe5ae" font-size="22" font-weight="850">'+y.slice(2)+"</text></g>";
}
function yearHome(){
  const h=$("homeYear");if(!h)return;
  const y=yearNow(),n=yearCount(y);h.hidden=!LS.get("ctl_onb",0);
  $("hyEye").textContent="📅 Ročník "+y;
  if(!yearStarted()){const d=yearDaysLeft();$("hyTitle").textContent=d===1?"Začína zajtra: nová zbierka od nuly":"Začína o "+d+" "+pl(d,"deň","dni","dní")+": nová zbierka od nuly";$("hyBar").parentNode.hidden=true;return}
  const p=yearProgress(n);$("hyBar").parentNode.hidden=false;$("hyBar").style.width=p.pct+"%";
  $("hyTitle").textContent=!n?"Zamávaj a získaj prvú pečiatku":n+" "+pl(n,"typ","typy","typov")+(p.next?" · "+p.next[2]+" o "+p.left:" · Platina ročníka 💎");
}
function yearRender(){
  const box=$("yearBox");if(!box)return;
  const y=yearNow(),own=yearOwn(y),n=yearCount(y),p=yearProgress(n),j=YEARS.j&&YEARS.j.y===y?YEARS.j:null,on=yearStarted();
  $("yearTitle").textContent="📅 Ročník "+y;$("yearN").textContent=on?nf(n):"";
  const name=k=>esc(catGuess(k).name);
  const medals='<div class="yearMedals">'+YEAR_MEDALS.map(m=>'<div class="'+(n>=m[0]?"on":"")+'"><span aria-hidden="true">'+m[1]+"</span><b>"+m[2]+"</b><small>"+m[0]+" typov"+(n>=m[0]?" ✓":"")+"</small></div>").join("")+"</div>";
  if(!on){
    const d=yearDaysLeft();
    box.innerHTML='<div class="regHero"><b>'+d+"</b><span>"+pl(d,"deň do začiatku","dni do začiatku","dní do začiatku")+'</span></div><p class="lookSub">Od 1. januára si každý začne zbierať typy od nuly. Aj obyčajný Airbus A320 bude mať znova cenu.</p><p class="lookSub">Tvoje kartičky, hviezdy a body ostávajú. Za každý typ, ktorému v roku '+y+" zamávaš, dostane kartička pečiatku ročníka.</p>"+medals;
    return;
  }
  const got=Object.entries(own).sort((a,b)=>b[1]-a[1]);
  const wait=Object.keys(COL.types).filter(k=>k!=="?"&&COL.types[k].n&&!own[k]).sort((a,b)=>COL.types[b].n-COL.types[a].n);
  const chip=k=>'<button type="button" class="regChip" data-year-card="'+esc(k)+'">'+name(k)+"</button>";
  const rows=j?j.rows.map((r,i)=>'<li class="'+(r.me?"me":"")+'"><span>'+(i===0?"👑":i+1+".")+'</span><b translate="no">'+staffHTML(r.n,r.adm)+"</b><strong>"+nf(r.c)+"</strong></li>").join(""):"";
  box.innerHTML='<div class="regHero"><b>'+nf(n)+"</b><span>"+pl(n,"typ","typy","typov")+" v tomto roku</span><div class=\"xp\"><i style=\"width:"+p.pct+'%"></i></div><small>'+(p.next?p.next[1]+" "+p.next[2]+": ešte "+p.left+" "+pl(p.left,"typ","typy","typov"):"💎 Všetky medaily ročníka sú tvoje")+"</small></div>"+medals+
    '<h3 class="regHead">🏆 Poradie ročníka</h3>'+(rows?'<ol class="recList">'+rows+"</ol>"+(j.rank>10?'<p class="lookSub">Tvoje miesto: '+j.rank+". z "+j.players+"</p>":""):'<p class="lookSub">'+(j?"Zatiaľ nikto. Buď prvý 👋":YEARS.failed?"Poradie sa teraz nedá načítať. Skús to o chvíľu.":"Načítavam poradie…")+"</p>")+
    (wait.length?'<h3 class="regHead">⏳ Čakajú na pečiatku · '+wait.length+'</h3><p class="lookSub">Tieto kartičky už máš. Zamávaj im aj tento rok.</p><div class="regChips">'+wait.slice(0,24).map(chip).join("")+"</div>":"")+
    (got.length?'<h3 class="regHead">✅ Už v ročníku · '+got.length+'</h3><div class="regChips">'+got.map(([k])=>chip(k)).join("")+"</div>":"")+
    Object.keys(COL.yr||{}).filter(o=>o<y&&yearCount(o)).sort().reverse().map(o=>{const c=yearCount(o),m=yearMedal(c);return '<p class="lookSub">Ročník '+o+": "+c+" "+pl(c,"typ","typy","typov")+(m?" · "+YEAR_MEDALS[m-1][1]+" "+YEAR_MEDALS[m-1][2]:"")+"</p>"}).join("");
}
function rocnikOpen(){yearRender();yearLoad();if(S.view==="col")useMark("year_open")}
$("yearBox").addEventListener("click",e=>{const b=e.target.closest("[data-year-card]");if(b&&COL.types[b.dataset.yearCard]){openCard(b.dataset.yearCard);haptic(6)}});
$("homeYear").onclick=()=>{setView("col");hangarTabSet("year");$("albumModes").scrollIntoView({block:"start"});haptic(6)};
HOOKS.view.push(v=>{if(v==="now")yearHome();if(v==="col"&&hangarTab==="year")rocnikOpen()});
yearHome();setTimeout(()=>{yearHome();yearLoad()},9000);
