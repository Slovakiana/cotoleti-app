import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";

const source=readFileSync(new URL("../js/cards.js",import.meta.url),"utf8");
const extract=(a,b)=>source.slice(source.indexOf(a),source.indexOf(b,source.indexOf(a)));
const ctx=vm.createContext({
  COL:{types:{A320:{n:1,fp:{}},B738:{n:0,gift:true}},hex:{}}, CAT:{A320:{name:"Airbus A320"},B738:{name:"Boeing 737"},SLEIGH:{name:"Santa"}},TROPHY:new Set(["SLEIGH"]),
  RAR:{c:{n:"Bežná"}},typeTier:()=>"c",esc:x=>x,FORM_ART:{n:{},g:{}},
  S:{list:[],pos:{},rawT:Date.now(),loaded:true},SOC:{waved:{}},navigator:{onLine:true},dayKey:()=>"day",gpsFresh:()=>ctx.gps,skyStale:()=>ctx.stale,
  waveEl:a=>a.el>=10,firstWaveEligible:a=>!a.santa&&!a.emg&&!(a.fade<1)&&a.el>=10,planeType:a=>a.type,
  LS:{get:(k,fb)=>k==="ctl_collectorHunt"?ctx.slot:fb}, SPACE:{sunAlt:()=>ctx.sun},
  slot:"A320",sun:-12,gps:true,stale:false,
});
vm.runInContext(extract("const FORMS=","// pozadie formy")+extract("function hasCardForm","function cardCoverForm")+
  extract("const huntFormInfo","function collectorHuntHTML")+extract("function collectorHuntLiveModel()","function renderCollectorHuntHome()")+
  extract("const FORM_SETS=","const ALBUMS="),ctx);
const run=s=>vm.runInContext(s,ctx);
const model=()=>run("collectorHuntLiveModel()");
assert.equal(model().kind,"done","starší cieľ typu funguje bez migrácie");
ctx.slot="A320:n";
assert.equal(model().kind,"waiting");
assert.match(run("collectorFormHuntHTML('A320',COL.types.A320)"),/Hľadáš: Noc/);
assert.equal(run("collectorFormHuntHTML('B738',COL.types.B738)"),"","darovaná kópia nestačí");
ctx.S.list=[{type:"A320",hex:"low",el:19.99},{type:"A320",hex:"night",el:20},{type:"B738",hex:"different",el:40}];
assert.equal(model().hex,"night");
assert.equal(ctx.S.pick,undefined,"zobrazenie nepremiestni výber");
ctx.S.pick="different";assert.equal(model().hex,"night");assert.equal(ctx.S.pick,"different");
for(const [state,k,v] of [[ctx.S,"manual",true],[ctx.S,"rawT",0],[ctx.S,"failN",1],[ctx,"stale",true],[ctx,"gps",false],[ctx.navigator,"onLine",false],[ctx.SOC,"inflight","sending"],[ctx.COL.hex,"night",77],[ctx.SOC.waved,"daynight","👋"],[ctx.S.list[1],"emg",true],[ctx.S.list[1],"santa",true],[ctx.S.list[1],"fade",.8]]){
  const was=state[k];state[k]=v;
  assert.equal(model().kind,"waiting",k);
  state[k]=was;
}
ctx.sun=-6;assert.equal(model().kind,"waiting");
ctx.slot="A320:g";ctx.sun=0;assert.equal(model().kind,"near");
for(const sun of [-4,6,NaN,null]){ctx.sun=sun;assert.equal(model().kind,"waiting")}
ctx.slot="A320:o";assert.equal(model().kind,"empty","lov iných foriem neponúkame");
ctx.slot="A320:n";
ctx.COL.types.A320.night=123;
assert.equal(model().kind,"done","historicky získaná forma sa uzná");
ctx.COL.types.B738={n:1,forms:{g:1}};
assert.deepEqual(JSON.parse(run("JSON.stringify(FORM_SETS.map(formSetProgress))")),[[true,false],[true,false],[false]]);
ctx.COL.types.A320.forms={g:2};
assert.deepEqual(JSON.parse(run("JSON.stringify(FORM_SETS.map(formSetProgress))")),[[true,false],[true,true],[true]]);
assert.doesNotMatch(extract("function formSetProgress","const ALBUMS="),/COL\.pts|LS\.set/);
console.log("✓ Lov formy: jedna voľba, skutočné podmienky radaru, historické formy a tri sady");
