// v245: uvítanie hneď, pozvánka s kamarátstvom, privítanie Ročníka, Môj mesiac
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createRequire} from "node:module";
import vm from "node:vm";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8"),src=read("js/spolu.js"),html=read("index.html"),worker=read("server/worker.js");
const JournalModel=createRequire(import.meta.url)("../js/journal-model.js");
assert.ok(html.indexOf("js/zdielaj.js")<html.indexOf("js/spolu.js")&&read("sw.js").includes('"js/spolu.js"')&&worker.includes('"spolu"'));
assert.ok(!/id="onb"[^>]*display:none/.test(html)&&read("lib/app.css").includes(".firstRun #onb{display:flex}"),"uvítanie sa ukáže hneď z HTML");
// kľúč kamarátstva patrí len do priamej pozvánky, nie do verejného zdieľania
assert.ok(!read("js/zdielaj.js").includes('"k="')&&read("js/social.js").includes('"k="+FK'));
assert.match(worker,/const fk = r && kind === "x"/);
const store={},day={v:"2027-02-03"},KIDS={on:false};
const box={LS:{get:(k,d)=>k in store?store[k]:d,set:(k,v)=>{store[k]=v}},COL:{types:{},cx:{},n:0},JournalModel,KID:()=>KIDS.on,ROBOT:true,HOOKS:{view:[]},
  $:()=>({classList:{add(){},contains:()=>false}}),dayKey:()=>day.v,weekDayKey:t=>new Date(t).toISOString().slice(0,10),typeTier:k=>k==="A388"?"r":"c",
  yearStarted:()=>day.v>="2027",yearNow:()=>day.v.slice(0,4),SOC:{},S:{},Date,Math,Object,Number,Set,Map,String,setTimeout(){},setInterval(){}};
vm.createContext(box);vm.runInContext(src+"\n;Object.assign(globalThis,{friendInvite,monthModel,monthBefore,lastMonth,monthName,newYearDue})",box);
assert.equal(box.monthBefore("2027-01"),"2026-12");assert.equal(box.monthBefore("2027-12",11),"2027-01");assert.equal(box.monthName("2026-12"),"December 2026");
const t=s=>Date.parse(s+"T10:00:00Z");
box.COL.cx={aaa111:{t:t("2027-01-02"),ty:"A320",reg:"OM-ABC",re:[{t:t("2027-01-09")},{t:t("2027-02-01")}]},bbb222:{t:t("2027-01-09"),ty:"A388",reg:"A6-EDA"}};
box.COL.types={A320:{n:3,first:t("2026-12-01")},A388:{n:1,first:t("2027-01-09")}};
const m=box.monthModel("2027-01");
assert.equal(JSON.stringify([m.waves,m.types,m.days,m.fresh,m.rare,m.friend.reg,m.friend.n]),JSON.stringify([3,2,2,1,"A388","OM-ABC",2]));
assert.equal(box.monthModel("2026-11").waves,0);
// pozvánka: platí 7 dní, nie sám sebe, nie v Detskom režime
const good={p:"a".repeat(16),k:"b".repeat(10),t:1e12};
store.ctl_refk=good;assert.equal(box.friendInvite(1e12+1).p,good.p);
KIDS.on=true;assert.equal(box.friendInvite(1e12+1),null);KIDS.on=false;
store.ctl_refk=good;store.ctl_pid=good.p;assert.equal(box.friendInvite(1e12+1),null);store.ctl_pid="";
store.ctl_refk=good;assert.equal(box.friendInvite(1e12+8*864e5),null);
store.ctl_refk={p:"<x>",k:"1"};assert.equal(box.friendInvite(),null);
// Ročník: raz v januári, len hráč so zbierkou
box.COL.n=5;day.v="2026-12-31";assert.equal(box.newYearDue(),false);day.v="2027-01-01";assert.equal(box.newYearDue(),true);
store.ctl_yearHi="2027";assert.equal(box.newYearDue(),false);day.v="2027-02-01";store.ctl_yearHi="";assert.equal(box.newYearDue(),false);
console.log("✓ spolu: uvítanie, pozvánka, ročník, mesiac");
