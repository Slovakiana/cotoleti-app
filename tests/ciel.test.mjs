// v244: najbližší cieľ pod lietadlom, zisk z mávnutia, pokojný začiatok, štyri záložky Hangára
import {readFileSync} from "node:fs";
import assert from "node:assert/strict";
import vm from "node:vm";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
const src=read("js/ciel.js"),html=read("index.html"),push=read("js/push.js");
assert.ok(html.indexOf("js/kariera.js")<html.indexOf("js/ciel.js")&&html.indexOf("js/ciel.js")<html.indexOf("js/main.js"));
assert.ok(read("sw.js").includes('"js/ciel.js"')&&read("server/worker.js").includes('"ciel"'),"offline a hlásenie chýb");
assert.equal((html.match(/role="tab" data-htab=/g)||[]).length,4,"Hangár má štyri záložky");
for(const t of ["regs","al","ach"])assert.ok(new RegExp(`id="careerSubs"[\\s\\S]*data-htab="${t}"`).test(html),t+" je časť Kariéry");
const now=html.slice(html.indexOf('<main id="v-now"'),html.indexOf('<main id="v-journal"'));
assert.ok(now.indexOf('id="more"')<now.indexOf('id="homeLeague"'),"Detail letu je hneď pod lietadlom");
assert.ok(!html.slice(html.indexOf('<main id="v-col"')).includes('id="settings"'),"Nastavenia nie sú v Hangári");
assert.ok(!/HOOKS\.caught\.push\([^\n]*pushAutoOffer/.test(push),"ponuka upozornení nevyskočí po mávnutí");
const els={},el=()=>({hidden:false,dataset:{},classList:{toggle(){}},kids:[],textContent:"",replaceChildren(){this.kids=[]},append(...k){this.kids.push(...k)},setAttribute(){},scrollIntoView(){}});
const ctx={document:{createElement:el,body:{dataset:{}}},$:id=>els[id]||(els[id]=el()),HOOKS:{live:[],heroStatic:[],caught:[],view:[]},store:{},
  COL:{n:9,types:{},hex:{},cx:{},pts:0},SOC:{waved:{}},S:{list:[],top:null,manual:false},SKD:{format:()=>"2026-12-28"},CHAMPS:{j:null},SETS_T:[{n:"Pár",t:["A320","B738"]}],FLEET_MEDALS:[[10,"🥉"],[25,"🥈"]],fleet:{},year:false,kid:false,setTimeout(){}};
vm.createContext(ctx);
vm.runInContext(`const pl=(n,a,b,c)=>n===1?a:n>1&&n<5?b:c;const planeType=a=>a.type;const LS={get:(k,d)=>k in store?store[k]:d,set:(k,v)=>{store[k]=v}};const KID=()=>kid;const skyStale=()=>false;
const yearStarted=()=>year;const yearOwn=()=>({});const yearNow=()=>"2027";const nextLv=n=>[2,5,10].find(x=>x>n);const cardStarMilestone=(k,v)=>[2,5,10].includes(v.n)?2:0;const catchAirline=a=>({al:a.al||""});const routeOf=()=>null;
const fleetCounts=()=>fleet;const fleetName=x=>x;const champTop=k=>CHAMPS.j&&CHAMPS.j.tops[k]||null;const champMine=k=>CHAMPS.j.mine[k]|0;const leagueCapToday=()=>false;const catGuess=k=>({name:"Lietadlo "+k});const firstWaveEligible=a=>a.el>=10;const haptic=()=>{};const RM=()=>true;
${src};Object.assign(this,{goalPick,goalGain,goalLeague,calmLevel,GOAL,goalRender})`,ctx);
const a={hex:"a1",type:"A320",el:40};
// nezískaný typ: bez názvu; posledný chýbajúci v sade má prednosť
assert.equal(ctx.goalPick(a)[2],"Tento typ ešte nemáš");
ctx.COL.types.B738={n:3};assert.match(ctx.goalPick(a)[2],/dokončí sadu Pár/);
// vlastnený typ: hviezda na dosah, potom cudzie lietadlo s novým typom
ctx.COL.types.A320={n:4};assert.match(ctx.goalPick(a)[2],/ďalšiu hviezdu/);
ctx.COL.types.A320.n=7;assert.match(ctx.goalPick(a)[2],/chýbajú 3 lietadlá/);
ctx.S.list=[a,{hex:"b2",type:"A388",el:30}];const o=ctx.goalPick(a);assert.equal(o[3],"pick:b2");assert.ok(!/A388/.test(o[2]),"typ sa neprezradí");
ctx.SOC.waved["2026-12-28b2"]=1;assert.match(ctx.goalPick(a)[2],/3 lietadlá/,"dnes zamávané sa neponúka");
ctx.year=true;assert.match(ctx.goalPick(a)[2],/Ročníka 2027/);ctx.year=false;
ctx.CHAMPS.j={tops:{},mine:{A320:2},min:3};assert.match(ctx.goalPick(a)[2],/koruna typu je tvoja/);
ctx.S.manual=true;assert.equal(ctx.goalPick(a),null,"v režime mesta sa nemáva");ctx.S.manual=false;
// zisk: najviac tri veci, liga až zo servera
ctx.S.top=a;ctx.COL.types.A320.n=8;ctx.COL.cx.a1={al:"KLM"};ctx.fleet.KLM=7;
ctx.goalGain({hex:"a1",items:[["👑 Do koruny typu ti chýba 1 stretnutie"]],caught:{type:"A320",newType:false}});
assert.equal(ctx.GOAL.gain.parts.join("|"),"Lietadlo A320 8 z 10|Letka KLM 7 z 10|👑 Do koruny typu ti chýba 1 stretnutie");
assert.equal(ctx.goalLeague(2,5),true);assert.equal(ctx.GOAL.gain.parts[2],"Liga 2. miesto, vyššie o 5");
ctx.kid=true;assert.equal(ctx.goalLeague(2,5),false,"Detský režim bez ligy");ctx.kid=false;
ctx.S.top={hex:"zz",type:"A320"};assert.equal(ctx.goalLeague(2,5),false,"iné lietadlo");ctx.goalRender();assert.equal(ctx.GOAL.gain,null);
// pokojný začiatok
ctx.COL.n=0;assert.equal(ctx.calmLevel(),0);ctx.S.manual=true;assert.equal(ctx.calmLevel(),2,"bez GPS nič neskrývať");ctx.S.manual=false;ctx.COL.n=3;assert.equal(ctx.calmLevel(),1);ctx.COL.n=5;assert.equal(ctx.calmLevel(),2);
console.log("✓ v244: cieľ pod lietadlom, zisk z mávnutia, pokojný začiatok");
