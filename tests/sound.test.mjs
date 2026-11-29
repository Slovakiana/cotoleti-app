// Kapela oblohy: nástroj podľa typu, harmónia z tónov stupnice, obloha diriguje tempo a náladu.
import {readFileSync} from "node:fs";
import assert from "node:assert/strict";
import vm from "node:vm";
const src=readFileSync(new URL("../js/sound.js",import.meta.url),"utf8");
const cut=(a,b)=>src.slice(src.indexOf(a),src.indexOf(b,src.indexOf(a)));
const fams={B738:"twin",A388:"quad",AT76:"prop",EC35:"heli",C172:"ga",F16:"fighter",CRJ9:"rj",B77W:"twinW"};
const ctx={RORD:{c:0,u:1,r:2,e:3,l:4},catGuess:t=>({fam:fams[t]||"twin"}),rarity:a=>a.r||"c",S:{list:[],pos:{lat:48.15,lon:17.11},heading:0},SPACE:{sunAlt:()=>20},rad:d=>d*Math.PI/180,Math,Date,console};
vm.createContext(ctx);
vm.runInContext(cut("const hexN=","/* ---------- syntéza")+cut("/* ---------- harmónia a dirigent","/* ---------- jedna osmina")+";this.t={BAND,SND,bandConduct,scaleMidi,bandPlanes,chordTones};",ctx);
const {BAND,SND,bandConduct,scaleMidi,bandPlanes}=ctx.t;
const inst=t=>BAND.inst({type:t});
assert.equal(inst("B738"),"epiano");assert.equal(inst("A388"),"cello");assert.equal(inst("AT76"),"marimba");
assert.equal(inst("EC35"),"drum");assert.equal(inst("C172"),"flute");assert.equal(inst("F16"),"brass");assert.equal(inst("CRJ9"),"harp");
assert.equal(BAND.inst({type:"B738",r:"r"}),"bell","vzácne lietadlo hrá zvonkohru");
// tichá obloha = ambient, plná = celá kapela; rýchlosť = tempo; stúpanie = svetlá nálada
bandConduct();assert.equal(SND.layer,0);
const pl=(n,spd,vr)=>Array.from({length:n},(_,i)=>({hex:"a"+i,el:20+i*5,alt:9000,spd,vr,bear:i*40,type:"B738"}));
ctx.S.list=pl(7,850,1500);bandConduct();assert.equal(SND.layer,3);assert.equal(SND.mode,"lydian");const fast=SND.bpm;
ctx.S.list=pl(2,300,-1200);bandConduct();assert.equal(SND.layer,1);assert.equal(SND.mode,"dorian");assert.ok(SND.bpm<fast,"pomalé lietadlá = pomalšie tempo");
ctx.SPACE.sunAlt=()=>-20;bandConduct();assert.ok(["aeolian","dorian"].includes(SND.mode),"v noci mäkká harmónia");
// tóny vždy zo stupnice aktuálneho módu
const sc=BAND.MODES[SND.mode];for(let d=-10;d<20;d++){const m=scaleMidi(d,60)-SND.root-SND.shift;assert.ok(sc.includes(((m%12)+12)%12),"tón mimo stupnice")}
// motív lietadla je stabilný (to isté lietadlo = tá istá melódia)
const m1=JSON.stringify(bandPlanes()[0].motif);SND.voices=new Map();assert.equal(JSON.stringify(bandPlanes()[0].motif),m1);
console.log("✓ Kapela oblohy: nástroje, dirigent, stupnica a motívy");
