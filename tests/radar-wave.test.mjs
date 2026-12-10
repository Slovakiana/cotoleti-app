import {readFileSync} from "node:fs";
import assert from "node:assert/strict";
import vm from "node:vm";

const src=readFileSync(new URL("../js/social.js",import.meta.url),"utf8"),
  core=readFileSync(new URL("../js/core.js",import.meta.url),"utf8");
const part=(source,from,to)=>source.slice(source.indexOf(from),source.indexOf(to,source.indexOf(from)));

function harness({response={ok:true,ver:1,type:"A320"},status=200,offline=false,gps=true,fix=false,staleOnFix=false}={}){
  const events={catch:[],remeet:[],metrics:[],queue:[],request:[],result:[]};
  const els=new Map(),storage=new Map(),n=()=>{},d="2026-12-09";
  const $=id=>{if(!els.has(id))els.set(id,{textContent:"",style:{},dataset:{},classList:{contains:()=>false,toggle:n,add:n,remove:n}});return els.get(id)};
  const COL={hex:{},types:{},cx:{},pts:0}, S={manual:false,loaded:true,list:[]}, SOC={api:true,waved:{},local:{}};
  const ctx=vm.createContext({COL,S,SOC,$,LASTWAVE:null,WB:null,navigator:{onLine:!offline},
    Date, SKD:{format:()=>d}, dayKey:()=>d, LS:{get:(k,def)=>storage.get(k)??def,set:(k,v)=>storage.set(k,v)},
    HOOKS:{live:[],heroStatic:[]},CAT:{A320:{name:"Airbus A320"}},RM:()=>true,haptic:n,setWavePicker:n,
    grantAch:n,confetti:n,markFirstWaveVerified:n,renderFirstWaveGuide:n,betaStep:n,SFX:{play:n}, toast:n,ev:n,showWaveCard:(_t,msg)=>events.result.push(msg),
    showFirstWaveResult:msg=>events.result.push(msg),socPoll:n,setTimeout:n,errBeacon:n,nf:String,
    routeOf:()=>({destination:{municipality:"Nitra"}}),planeType:a=>a.type,normalizeType:x=>x||"",
    citySk:x=>x,planeWaves:()=>({total:0,emoji:{}}),esc:String,zam:n,ludia:n,
    missingTypeCatch:hex=>COL.cx[hex]?.ty==="?",cardProgress:()=>"",
    radarUseAttempt:()=>d,radarUseOutcome:(reason,day)=>events.metrics.push([reason,day]),
    apiPost:async(_path,body)=>{events.request.push(body);if(offline)throw Error("offline");
      return {ok:status===200,status,json:async()=>response}},
    wqPush:b=>(events.queue.push(b),true),scheduleWaveQueue:n,waveQueueDelay:()=>2000,
    UNKNOWN_TYPE_WAVE:"neznámy",nextLv:()=>false,
    journalRemeet:(a,rx)=>events.remeet.push([a.el,rx]),
    gpsFresh:()=>gps,gpsWaitFresh:async()=>{gps=fix;return fix},skyStale:()=>gps&&staleOnFix,posR:()=>({la:48,lo:17}),
    withCollectionStorage:async f=>f(),storageCurrent:()=>true,adoptCurrentCollection:()=>true,lsFlush:()=>true,
    renderRadarAvailability:n,radarViewState:()=>({mode:offline?"offline-queue":"ready"}),clearWaveRewards:n,journalWaveReward:n,journalWaveLink:n});
  vm.runInContext(part(core,"const WAVE_EL=","function distBear")+
    'function waveBatchStart(hex){WB={hex,items:[]}};function waveBatchEnd(){events.result.push(WB.result);WB=null;}'+
    'function tryCatch(a,serverVerified=false){if(!serverVerified&&!waveEl(a)||COL.hex[a.hex]&&!missingTypeCatch(a.hex))return false;'+
    'events.catch.push([a.el,serverVerified]);COL.hex[a.hex]=1;COL.cx[a.hex]={ty:a.type,el:a.el};COL.types[a.type]={n:1};}'+
    part(src,"function waveCanRetry","function setWavePicker(open")+
    'globalThis.run=doWave;globalThis.hint=cardHint;globalThis.label=waveActionLabel;globalThis.zone=waveEl;',Object.assign(ctx,{events}));
  const arm=(el,dist)=>{S.top={hex:"00af12",type:"A320",el,dist};return S.top};
  return {ctx,S,SOC,COL,arm,events,$,storage,d};
}

const a=harness();
assert.equal(a.ctx.zone(a.arm(5,10000)),true);
assert.equal(a.ctx.zone(a.arm(4.99,10000)),false);
assert.equal(a.ctx.zone(a.arm(5,10001)),false);
assert.equal(a.ctx.zone(a.arm(10,10001)),true);
const lowNear=a.arm(7,3500);
a.ctx.label(lowNear);a.ctx.hint(lowNear);
assert.equal(a.$("waveLbl").textContent,"👋 Mávni");
assert.match(a.$("cardHint").textContent,/Nová kartička/);
await a.ctx.run("👋");
assert.deepEqual(JSON.parse(JSON.stringify(a.events.catch)),[[7,true]],"serverovo overený blízky záznam sa uloží s pôvodnou eleváciou");
assert.equal(a.COL.types.A320.ver,1);
assert.deepEqual(a.events.metrics,[["verified",a.d]]);
assert.equal(a.COL.pts,1,"body za mávnutie iba raz");
assert.deepEqual(a.events.result,["Spracúvam mávnutie…","Overené stretnutie"],"jeden priebeh a jeden výsledok");
await a.ctx.run("👋");
assert.equal(a.events.request.length,1,"rovnaký stroj v ten istý deň sa neposiela znovu");
assert.equal(a.COL.pts,1);

const repeat=harness();
repeat.arm(7,9000);repeat.COL.hex["00af12"]=1;repeat.COL.cx["00af12"]={ty:"A320"};
await repeat.ctx.run("👋");
assert.deepEqual(repeat.events.remeet,[[7,"👋"]]);
assert.equal(repeat.events.catch.length,0);

const noCredit=harness({response:{ok:true,ver:0,why:"nízko nad obzorom (7°)"}});
noCredit.arm(7,12000);await noCredit.ctx.run("👋");
assert.equal(noCredit.events.catch.length,0);
assert.deepEqual(noCredit.events.metrics,[["low",noCredit.d]]);
assert.equal(noCredit.SOC.lowWatch.hex,"00af12");

const serverReserve=harness();serverReserve.arm(4,3500);await serverReserve.ctx.run("👋");
assert.deepEqual(JSON.parse(JSON.stringify(serverReserve.events.catch)),[[4,true]],"tolerancia servera nesmie zapísať umelých 10°");

const offline=harness({offline:true});offline.arm(7,3500);await offline.ctx.run("👋");
assert.deepEqual(JSON.parse(JSON.stringify(offline.events.catch)),[[7,false]],"lokálny záznam ešte nie je overený");
assert.equal(offline.COL.types.A320.ver,undefined);
assert.equal(offline.events.queue.length,1);
assert.equal(offline.events.request.length,0,"bez siete sa mávnutie zaradí do frontu hneď");
assert.match(offline.events.result.at(-1),/Čaká na overenie/);
assert.deepEqual(offline.events.metrics,[["pending",offline.d]]);

const retry=harness();retry.arm(7,3500);
retry.storage.set("ctl_waved",{[retry.d+"00af12"]:"👋"});
retry.SOC.waved=retry.storage.get("ctl_waved");
await retry.ctx.run("👋");
assert.deepEqual(JSON.parse(JSON.stringify(retry.events.catch)),[[7,true]],"opakované mávnutie po vstupe do blízkej zóny uloží kartičku");
assert.equal(retry.COL.pts,0,"opakované mávnutie nepridá ďalší bod za pokus");
const noGps=harness({gps:false});noGps.arm(7,3500);await noGps.ctx.run("👋");
assert.equal(noGps.events.request.length,0);
assert.deepEqual(noGps.events.metrics,[["gps",noGps.d]]);
const agedDuringFix=harness({gps:false,fix:true,staleOnFix:true});agedDuringFix.arm(7,3500);await agedDuringFix.ctx.run("👋");
assert.equal(agedDuringFix.events.request.length,0);
assert.deepEqual(agedDuringFix.events.metrics,[["stale",agedDuringFix.d]]);
console.log("✓ Radar: hranice blízkej zóny, výzva, opakovaný stroj, serverová rezerva, čakajúce overenie a denné metriky");
