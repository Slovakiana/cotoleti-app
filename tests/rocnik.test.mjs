// Ročník (v238): medaily, prechod roka a pečiatka na kartičke
import {readFileSync} from "node:fs";
import assert from "node:assert/strict";
import vm from "node:vm";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
const src=read("js/rocnik.js"),html=read("index.html");
assert.ok(html.indexOf("js/game.js")<html.indexOf("js/rocnik.js")&&html.indexOf("js/rocnik.js")<html.indexOf("js/avgeek.js"),"poradie skriptov");
assert.ok(read("sw.js").includes('"js/rocnik.js"'),"offline");
const el=()=>({parentNode:{},style:{},addEventListener(){}}),els={};
const ctx={day:"2026-12-29",COL:{types:{},pts:0},ACH:[],HOOKS:{view:[]},LS:{get:()=>1,set(){}},S:{view:"now"},SOC:{},$:id=>els[id]=els[id]||el(),setTimeout(){},
  pl:(n,a,b,c)=>n===1?a:n>1&&n<5?b:c,granted:[],toasts:[]};
vm.createContext(ctx);
vm.runInContext("const dayKey=()=>day;const grantAch=id=>granted.push(id);const toast=t=>toasts.push(t);const confetti=()=>{};"+src+";Object.assign(this,{yearNow,yearStarted,yearProgress,yearMedal,yearFromWave,yearCardStamp,yearCount,yearDaysLeft,yearHome});",ctx);
assert.equal(ctx.yearNow(),"2027");assert.equal(ctx.yearStarted(),false);assert.equal(ctx.yearDaysLeft(),3);
assert.match(els.hyTitle.textContent,/Začína o 3 dni/);
ctx.day="2026-12-31";ctx.yearHome();assert.match(els.hyTitle.textContent,/Začína zajtra/);
ctx.day="2027-01-01";assert.equal(ctx.yearStarted(),true);
assert.equal(ctx.yearCardStamp("A320"),"");
ctx.yearFromWave({y:"2027",type:"A320",t:1,fresh:true,n:1});
assert.equal(ctx.yearCount(),1);assert.match(ctx.yearCardStamp("A320"),/>27</);
assert.equal(ctx.yearMedal(24),0);assert.equal(ctx.yearMedal(25),1);assert.equal(ctx.yearMedal(110),4);
assert.equal(ctx.yearProgress(110).next,undefined);assert.equal(ctx.yearProgress(30).left,20);
// 25 typov: bronz a +50 b práve raz
for(let i=2;i<=26;i++)ctx.yearFromWave({y:"2027",type:"T"+i,t:i,fresh:true,n:i});
assert.equal(ctx.COL.pts,50);assert.deepEqual([...ctx.granted],["year1"]);assert.equal(ctx.toasts.length,1);
// nový rok začína od nuly, starý ostáva
ctx.day="2028-01-01";assert.equal(ctx.yearCount(),0);assert.equal(ctx.yearCount("2027"),26);assert.equal(ctx.yearCardStamp("A320"),"");
console.log("✓ ročník: prechod roka, medaily, pečiatka");
