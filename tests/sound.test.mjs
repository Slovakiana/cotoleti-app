// Kapela oblohy: nástroj podľa typu, harmónia z tónov stupnice, obloha diriguje tempo a náladu.
import {readFileSync} from "node:fs";
import assert from "node:assert/strict";
import vm from "node:vm";
const src=readFileSync(new URL("../js/sound.js",import.meta.url),"utf8");
const cut=(a,b)=>src.slice(src.indexOf(a),src.indexOf(b,src.indexOf(a)));
const fams={B738:"twin",A388:"quad",AT76:"prop",EC35:"heli",C172:"ga",F16:"fighter",CRJ9:"rj",B77W:"twinW"};
const ctx={RORD:{c:0,u:1,r:2,e:3,l:4},catGuess:t=>({fam:fams[t]||"twin"}),rarity:a=>a.r||"c",S:{list:[],pos:{lat:48.15,lon:17.11},heading:0},SPACE:{sunAlt:()=>20},rad:d=>d*Math.PI/180,Math,Date,console};
vm.createContext(ctx);
vm.runInContext(cut("const hexN=","/* ---------- syntéza")+cut("/* ---------- harmónia a dirigent","/* ---------- jedna osmina")+";this.t={BAND,SND,bandConduct,scaleMidi,bandPlanes,chordTones,pentaSnap,chordSnap};",ctx);
const {BAND,SND,bandConduct,scaleMidi,bandPlanes,chordTones,pentaSnap,chordSnap}=ctx.t;
const inst=t=>BAND.inst({type:t});
assert.equal(inst("B738"),"epiano");assert.equal(inst("A388"),"cello");assert.equal(inst("AT76"),"marimba");
assert.equal(inst("EC35"),"drum");assert.equal(inst("C172"),"flute");assert.equal(inst("F16"),"brass");assert.equal(inst("CRJ9"),"harp");
assert.equal(BAND.inst({type:"B738",r:"r"}),"bell","vzácne lietadlo hrá zvonkohru");
// tichá obloha = ambient, plná = celá kapela; rýchlosť = tempo; stúpanie = svetlá nálada
bandConduct();assert.equal(SND.layer,0);
const pl=(n,spd,vr)=>Array.from({length:n},(_,i)=>({hex:"a"+i,el:20+i*5,alt:9000,spd,vr,bear:i*40,type:"B738"}));
ctx.S.list=pl(7,850,1500);bandConduct();assert.equal(SND.layer,3);assert.equal(SND.mood,"bright");const fast=SND.bpm;
ctx.S.list=pl(2,300,-1200);bandConduct();assert.equal(SND.layer,1);assert.equal(SND.mood,"soft");assert.ok(SND.bpm<fast,"pomalé lietadlá = pomalšie tempo");
ctx.SPACE.sunAlt=()=>-20;bandConduct();assert.equal(SND.mood,"night","v noci pokojná nálada");
// harmónia: len súzvučné akordy I, ii, IV, V, vi (žiadny zmenšený akord) a tóny len z durovej stupnice
for(const fam of Object.values(BAND.PROGS))for(const p of fam)for(const d of p)assert.ok([0,1,3,4,5].includes(d),"akord "+d+" by znel divne");
for(let d=-10;d<20;d++){const m=scaleMidi(d,60)-SND.root;assert.ok(BAND.SCALE.includes(((m%12)+12)%12),"tón mimo stupnice")}
for(let d=-10;d<20;d++)assert.ok(BAND.PENTA.includes(((pentaSnap(d)%7)+7)%7),"melódia mimo pentatoniky");
SND.step=0;for(let d=-6;d<12;d++)assert.ok(chordTones().map(x=>((x%7)+7)%7).includes(((chordSnap(d)%7)+7)%7),"ťažká doba mimo akordu");
// motív lietadla je stabilný (to isté lietadlo = tá istá melódia)
const m1=JSON.stringify(bandPlanes()[0].motif);SND.voices=new Map();assert.equal(JSON.stringify(bandPlanes()[0].motif),m1);
console.log("✓ Kapela oblohy: nástroje, dirigent, stupnica a motívy");
