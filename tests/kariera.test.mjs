// Letiská sveta a Kariéra (v241)
import {readFileSync} from "node:fs";
import assert from "node:assert/strict";
import vm from "node:vm";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
const src=read("js/kariera.js"),html=read("index.html");
assert.ok(html.indexOf("js/sampion.js")<html.indexOf("js/kariera.js")&&html.indexOf("js/kariera.js")<html.indexOf("js/main.js"));
assert.ok(read("sw.js").includes('"js/kariera.js"'),"offline");assert.ok(html.includes('data-htab="career"')&&html.includes('id="careerBox"'));
const sent=[],ctx={COL:{cx:{},n:0,pts:0},ACH:[],HOOKS:{caught:[]},toasts:[],LS:{get:()=>"Janka",set(){}},SOC:{api:"x"},S:{},kid:false,sent,
  $:()=>({addEventListener(){}}),setTimeout(){},SKD:new Intl.DateTimeFormat("sv-SE",{timeZone:"Europe/Bratislava"}),dayKey:()=>"2027-01-05",own:0,flags:0};
vm.createContext(ctx);
vm.runInContext("const KID=()=>kid;const ownTypes=()=>own;const fleetCounts=()=>({WZZ:30});const fleetMedal=n=>2;const yearBest=()=>0;const grantAch=()=>{};const toast=t=>toasts.push(t);const apiPost=async(p,b)=>{sent.push([p,b.t]);return {ok:true}};"+src+";Object.assign(this,{airportBook,airportFar,airportRewards,careerTitle,careerTitleText,careerSync,careerFields,reset(){airportMemo=null}})",ctx);
const T=Date.parse("2027-01-01T10:00:00Z"),D=864e5;
ctx.COL.cx.a={t:T,ap:"LHR",dest:"Londýn",dc:"GB",dlat:51.5,dlon:-.5,oa:"VIE",oc:"AT",re:[{t:T+D,ap:"SIN",dest:"Singapur",dc:"SG",dlat:1.4,dlon:104,oa:"LHR",on:"Londýn",olat:51.5,olon:-.5}]};
ctx.COL.cx.b={t:T+D,ap:"<b>",oa:""};
let b=ctx.airportBook();assert.deepEqual(Object.keys(b).sort(),["LHR","SIN","VIE"]);assert.equal(b.LHR.n,2);assert.equal(b.VIE.city,"");
const far=ctx.airportFar(b);assert.equal(far.code,"SIN");assert.ok(Math.abs(far.km-9500)<400,far.km);
ctx.airportRewards();assert.equal(ctx.COL.pts,0);
for(let i=0;i<12;i++)ctx.COL.cx["c"+i]={t:T,ap:"X"+String.fromCharCode(65+i)+"Y"};
ctx.reset();ctx.airportRewards();assert.equal(ctx.COL.aptM,1);assert.equal(ctx.COL.pts,30);ctx.airportRewards();assert.equal(ctx.COL.pts,30,"medaila raz");
ctx.own=50;assert.equal(ctx.careerTitle(),"t3");assert.equal(ctx.careerTitleText("t3"),"Znalec typov");
ctx.COL.title="f";assert.equal(ctx.careerTitle(),"f1");assert.equal(ctx.careerTitleText("<x"),"");
assert.equal(ctx.careerFields().find(x=>x.f==="d").val,2,"dni s mávnutím");
ctx.kid=true;ctx.careerSync();assert.equal(sent.length,0,"Detský režim nič neposiela");
ctx.kid=false;ctx.careerSync();ctx.careerSync();assert.equal(JSON.stringify(sent),`[["/api/title","f1"]]`);
console.log("✓ v241: Letiská sveta a Kariéra pozorovateľa");
