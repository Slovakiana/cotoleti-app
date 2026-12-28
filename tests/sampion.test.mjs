// Šampión typu a Letky (v240): medaily letiek len raz, koruna na kartičke, texty rozdielu
import {readFileSync} from "node:fs";
import assert from "node:assert/strict";
import vm from "node:vm";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
const src=read("js/sampion.js"),html=read("index.html");
assert.ok(html.indexOf("js/game.js")<html.indexOf("js/sampion.js")&&html.indexOf("js/sampion.js")<html.indexOf("js/main.js"));
assert.ok(read("sw.js").includes('"js/sampion.js"'),"offline");
const ctx={COL:{cx:{},pts:0,types:{}},ACH:[],AIRLINES:{WZZ:"Wizz Air"},HOOKS:{view:[],caught:[]},granted:[],toasts:[],WB:{items:[]},cardK:"A320",LS:{set(){}},S:{view:"now"},SOC:{},
  $:()=>({addEventListener(){}}),setTimeout(){},pl:(n,a,b,c)=>n===1?a:n>1&&n<5?b:c,catGuess:k=>({name:k}),esc:x=>x,staffHTML:x=>x};
vm.createContext(ctx);
vm.runInContext("const grantAch=id=>granted.push(id);const toast=t=>toasts.push(t);const confetti=()=>{};"+src+";Object.assign(this,{CHAMPS,fleetRewards,fleetBadge,champFromWave,champLine,champCardStamp,champCrowns})",ctx);
const add=n=>{for(let i=0;i<n;i++)ctx.COL.cx["h"+Object.keys(ctx.COL.cx).length]={t:1,al:"WZZ",ty:"A21N"}};
add(26);ctx.fleetRewards();assert.equal(ctx.COL.flM.WZZ,2);assert.equal(ctx.COL.pts,90);assert.match(ctx.toasts[0],/Letky aeroliniek/);
ctx.fleetRewards();assert.equal(ctx.COL.pts,90,"medaila sa neudelí dvakrát");
add(24);ctx.fleetRewards();assert.equal(ctx.COL.pts,210);assert.match(ctx.toasts[1],/🥇 Letka Wizz Air: Zlato/);
assert.equal(ctx.champLine("A320"),"","bez dát zo servera sa nič netvrdí");
ctx.CHAMPS.j={tops:{A320:{n:"Janka",c:5,me:false}},mine:{A320:3},min:3};
assert.match(ctx.champLine("A320"),/Janka[\s\S]*5 stretnutí[\s\S]*ešte 3/);assert.equal(ctx.champCardStamp("A320"),"");
ctx.champFromWave({type:"A320",n:6,me:true,won:true,gap:0});
assert.match(ctx.WB.items[0][0],/Si šampión typu A320 · 6 stretnutí/);assert.deepEqual([...ctx.champCrowns()],["A320"]);assert.match(ctx.champCardStamp("A320"),/data-card-crown/);
ctx.champFromWave({type:"B738",n:2,me:false,won:false,gap:1});assert.match(ctx.WB.items[1][0],/chýba 1 stretnutie/);
console.log("✓ v240: Šampión typu a Letky aeroliniek");
