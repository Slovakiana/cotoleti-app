"use strict";
/* ============ 🧭 Letiská sveta a Kariéra pozorovateľa (v241) ============
   Letiská: odkiaľ a kam leteli lietadlá, ktorým hráč zamával (z COL.cx vrátane opätovných stretnutí). COL.aptM = udelené medaily.
   Kariéra: päť odborov, každý 5 stupňov. Titul si hráč vyberie, server ho ukáže pri prezývke v lige (len kód, napr. „f4“). */
const PORT_MEDALS=[[10,"🥉","Bronz",30],[25,"🥈","Striebro",60],[50,"🥇","Zlato",120],[100,"💎","Platina",200]];
const CAREER_RANKS=["","Učeň","Pozorovateľ","Znalec","Majster","Legenda"];
const CAREER=[
  {f:"t",i:"🃏",n:"Typy",of:"typov",steps:[10,25,50,80,120],unit:["typ","typy","typov"],tab:"cards",v:()=>ownTypes()},
  {f:"f",i:"🛫",n:"Letky",of:"letiek",steps:[1,3,6,10,20],unit:["medaila","medaily","medailí"],tab:"regs",v:()=>Object.values(fleetCounts()).reduce((s,n)=>s+fleetMedal(n),0)},
  {f:"a",i:"🌍",n:"Letiská",of:"letísk",steps:[10,25,50,100,200],unit:["letisko","letiská","letísk"],tab:"",v:()=>Object.keys(airportBook()).length},
  {f:"d",i:"🔥",n:"Vytrvalosť",of:"vytrvalosti",steps:[5,20,50,100,200],unit:["deň","dni","dní"],tab:"",v:()=>careerDays()},
  {f:"y",i:"📅",n:"Ročník",of:"ročníka",steps:[10,25,50,80,110],unit:["typ","typy","typov"],tab:"year",v:()=>yearBest()}
];
let airportMemo=null,careerSent="";
function careerFlights(){const out=[];for(const c of Object.values(COL.cx||{})){if(!c||!c.t)continue;out.push(c);for(const r of Array.isArray(c.re)?c.re:[])if(r&&r.t)out.push(r)}return out}
// album letísk: kód IATA → mesto, krajina, súradnice, prvý dátum, počet stretnutí
function airportBook(){
  const key=Object.keys(COL.cx||{}).length+":"+(COL.n|0)+":"+dayKey();
  if(airportMemo&&airportMemo.key===key&&Date.now()-airportMemo.t<5e3)return airportMemo.book;
  const book={};
  const add=(code,city,cc,la,lo,t)=>{
    code=String(code||"").toUpperCase();if(!/^[A-Z]{3}$/.test(code))return;
    const p=book[code]=book[code]||{n:0,t,city:"",cc:"",la:null,lo:null};p.n++;p.t=Math.min(p.t,t);
    if(!p.city&&city)p.city=city;if(!p.cc&&/^[A-Z]{2}$/.test(cc||""))p.cc=cc;
    if(p.la==null&&Number.isFinite(la)&&Number.isFinite(lo)){p.la=la;p.lo=lo}
  };
  for(const c of careerFlights()){add(c.ap,c.dest,c.dc,c.dlat,c.dlon,c.t);add(c.oa,c.on,c.oc,c.olat,c.olon,c.t)}
  airportMemo={key,t:Date.now(),book};return book;
}
const careerDays=()=>new Set(careerFlights().map(c=>SKD.format(new Date(c.t)))).size;
// najďalej od Slovenska (stred krajiny), nie od hráča – poloha sa nikde neukáže
function airportFar(book){
  const R=Math.PI/180,km=p=>{const a=Math.sin((p.la-48.7)*R/2)**2+Math.cos(48.7*R)*Math.cos(p.la*R)*Math.sin((p.lo-19.7)*R/2)**2;return 12742*Math.asin(Math.sqrt(a))};
  let best=null;for(const [code,p] of Object.entries(book)){if(p.la==null)continue;const d=Math.round(km(p));if(!best||d>best.km)best={code,km:d,...p,}}
  return best;
}
const portMedal=n=>PORT_MEDALS.filter(m=>n>=m[0]).length;
PORT_MEDALS.forEach(([need,icon,name],i)=>ACH.push({id:"port"+(i+1),i:icon,n:"Letiská sveta · "+name,h:"Zamávaj lietadlám z "+need+" alebo na "+need+" rôznych letísk",c:()=>Object.keys(airportBook()).length>=need}));
function airportRewards(){
  const n=Object.keys(airportBook()).length,m=portMedal(n),had=COL.aptM|0;if(m<=had)return;
  const first=COL.aptM==null&&m>0&&n>PORT_MEDALS[0][0],pts=PORT_MEDALS.slice(had,m).reduce((s,x)=>s+x[3],0);
  COL.aptM=m;COL.pts+=pts;LS.set("ctl_col",COL);for(let i=had;i<m;i++)grantAch("port"+(i+1),{quiet:true});
  const x=PORT_MEDALS[m-1];toast(x[1]+" Letiská sveta: "+x[2],(first?"Z doterajšej zbierky už máš ":"Máš ")+n+" letísk · +"+pts+" b","#ffcf4f");
}

/* ---------- kariéra ---------- */
function careerFields(){return CAREER.map(c=>{const v=c.v(),l=c.steps.filter(s=>v>=s).length,next=c.steps[l],from=l?c.steps[l-1]:0;
  return {...c,val:v,l,next,pct:next?Math.round((v-from)/(next-from)*100):100}})}
const careerName=(f,l)=>{const c=CAREER.find(x=>x.f===f);return c&&CAREER_RANKS[l]?CAREER_RANKS[l]+" "+c.of:""};
const careerTitleText=code=>/^[tfady][1-5]$/.test(code||"")?careerName(code[0],+code[1]):"";
// titul: ručne vybraný odbor, inak najvyšší stupeň; ukazuje sa od 1. stupňa
function careerTitle(fields=careerFields()){
  const own=fields.filter(x=>x.l>0),pick=own.find(x=>x.f===COL.title)||own.sort((a,b)=>b.l-a.l||b.pct-a.pct)[0];
  return pick?pick.f+pick.l:"";
}
function careerSync(){
  if(typeof KID==="function"&&KID()||!SOC.api||!LS.get("ctl_nick",""))return;
  const code=careerTitle();if(!code||code===careerSent)return;careerSent=code;
  apiPost("/api/title",{t:code}).then(r=>{if(!r.ok)careerSent=""}).catch(()=>{careerSent=""});
}
// rozcestník: hviezdy, koruny, medaily a odznaky na jednom mieste, každé vedie na svoju časť
function careerTiles(){
  const stars=Object.entries(COL.types).filter(([k,v])=>k!=="?"&&v.n).reduce((s,[k,v])=>s+cardLvl(v.n,k),0),
    medals=Object.values(fleetCounts()).reduce((s,n)=>s+fleetMedal(n),0)+portMedal(Object.keys(airportBook()).length)+yearMedal(yearBest()),
    kid=typeof KID==="function"&&KID(),ach=ACH.filter(x=>!(kid&&x.soc)),got=ach.filter(x=>COL.ach[x.id]).length;
  const tile=(go,i,n,name)=>'<button type="button" data-career-go="'+go+'"><span aria-hidden="true">'+i+"</span><b>"+n+"</b><small>"+name+" ›</small></button>";
  return '<div class="crTiles">'+tile("cards","⭐",nf(stars),"Hviezdy")+tile("regs","👑",CHAMPS.j?champCrowns().length:"–","Koruny")+tile("regs","🏅",medals,"Medaily")+(!kid&&leagueMedals()?tile("fame","🏆",leagueMedals(),"Medaily z ligy"):"")+tile("ach","🎖️",got+"/"+ach.length,"Odznaky")+"</div>";
}
function careerRender(){
  const box=$("careerBox");if(!box)return;
  const F=careerFields(),title=careerTitle(F),book=airportBook(),codes=Object.keys(book),n=codes.length,m=portMedal(n),nx=PORT_MEDALS[m],far=airportFar(book);
  const kid=typeof KID==="function"&&KID();
  const rows=F.map(x=>{const on=title[0]===x.f&&x.l>0;
    return '<li class="'+(on?"on":"")+'"><span class="crI" aria-hidden="true">'+x.i+'</span><div><b>'+x.n+"</b><small>"+(x.l?CAREER_RANKS[x.l]+" "+x.of:"Zatiaľ bez stupňa")+'</small><div class="recBar"><i style="width:'+x.pct+'%"></i></div><small>'+nf(x.val)+" "+pl(x.val,...x.unit)+(x.next?" · ďalší stupeň pri "+x.next:" · najvyšší stupeň")+"</small></div>"+
      (x.l?'<button type="button" class="regChip" data-career-title="'+x.f+'" aria-pressed="'+on+'">'+(on?"✓ Titul":"Zvoliť")+"</button>":"")+"</li>"}).join("");
  const city=c=>book[c].city||c,sorted=codes.sort((a,b)=>book[b].n-book[a].n||book[a].t-book[b].t);
  box.innerHTML='<div class="crHero"><small>Tvoj titul</small><b>'+(title?careerTitleText(title):"Ešte bez titulu")+"</b><span>"+(title?kid?"V Detskom režime ho vidíš len ty.":"Ostatní ho vidia pri tvojej prezývke v lige.":"Zamávaj prvým lietadlám a získaš ho.")+'</span></div>'+careerTiles()+'<h3 class="regHead">🧭 Odbory</h3><ul class="crList">'+rows+"</ul>"+(kid||!COL.n?"":'<button type="button" class="btn sec" id="crShare">💌 Zdieľať moju zbierku</button>')+
    '<h3 class="regHead">🌍 Letiská sveta · '+n+'</h3><p class="lookSub">Každé letisko, odkiaľ alebo kam letelo lietadlo, ktorému si zamával(a). '+(nx?nx[1]+" "+nx[2]+" pri "+nx[0]+" letiskách.":"💎 Všetky medaily máš.")+"</p>"+
    (far?'<p class="crFar">✈️ Najďalej: <b>'+esc(city(far.code))+"</b> "+(typeof flagOf==="function"?flagOf(far.cc):"")+" · "+nf(far.km)+" km od Slovenska</p>":"")+
    (n?'<div class="regChips">'+sorted.slice(0,60).map(c=>'<span class="regChip"><span aria-hidden="true">'+(book[c].cc&&typeof flagOf==="function"?flagOf(book[c].cc):"✈️")+"</span> "+esc(city(c))+(book[c].city?" <small>"+c+"</small>":"")+(book[c].n>1?" <b>"+book[c].n+"×</b>":"")+"</span>").join("")+"</div>"+(n>60?'<p class="lookSub">a ďalších '+(n-60)+"</p>":""):"");
}
function careerOpen(){airportRewards();careerRender();careerSync();if(!CHAMPS.j)champLoad()}
$("careerBox").addEventListener("click",e=>{const go=e.target.closest("[data-career-go]");if(go){if(go.dataset.careerGo==="fame"){openLeague("df");return}hangarTabSet(go.dataset.careerGo);haptic(8);$("albumModes").scrollIntoView({block:"start"});return}if(e.target.closest("#crShare")){shareAskOpen();return}const b=e.target.closest("[data-career-title]");if(!b)return;COL.title=b.dataset.careerTitle;LS.set("ctl_col",COL);haptic(8);careerRender();careerSync()});
HOOKS.caught.push(()=>setTimeout(()=>{airportRewards();careerSync()},4000));
setTimeout(()=>{airportRewards();careerSync()},14000);
