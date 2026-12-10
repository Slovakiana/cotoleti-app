import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";
import model from "../js/journal-model.js";

const {entries, groupTrips, filterTrips, validCoordinates, townCoordinates, distanceKm, distanceToDestination, GAP_MS}=model;
const H=3600000, day=24*H, base=Date.UTC(2026,11,9,16);
assert.deepEqual(entries(),[]);
assert.deepEqual(entries({empty:null,invalid:{t:NaN},negative:{t:-1},huge:{t:9e15}}),[]);
const first={t:base,ty:"A320",reg:"OM-TEST",town:"Bratislava",alt:9111,el:30,spd:820,call:"QATEST",al:"TST",an:"Test",dest:"Londýn",ap:"LHR",oa:"VIE",dc:"GB",oc:"AT",dlat:51.5,dlon:-0.5,fm:"ice",rx:"wave",mil:1};
assert.deepEqual(entries({one:first}),[{...first,hex:"one",key:"one:0",n:1,nth:1}]);
const recent={...first,re:[
  {t:base+day,town:"Košice",alt:3200,el:12,ignored:"not a flight field"},
  {t:base+2*day,town:"Žilina",call:"QANEW",oa:"KSC",ap:"PRG",dest:"Praha"},
  null,{t:base-1},{t:"yesterday"}
]};
const [original,repeat,withOwnRoute]=entries({one:recent});
assert.equal(original.key,"one:0");
assert.equal(original.n,3);
assert.deepEqual(repeat,{t:base+day,ty:"A320",reg:"OM-TEST",town:"Košice",alt:3200,el:12,hex:"one",key:"one:r:"+(base+day),n:3,nth:2});
assert.equal(withOwnRoute.call,"QANEW");
assert.equal(withOwnRoute.dest,"Praha");
assert.equal(withOwnRoute.spd,undefined);
assert.equal(withOwnRoute.al,undefined);
assert.equal(withOwnRoute.nth,3);

const repeats=Array.from({length:21},(_,i)=>({t:base+(i+1)*day}));
const before=entries({one:{...first,re:repeats.slice(0,20)}});
const after=entries({one:{...first,re:repeats.slice(-20)}});
assert.equal(before.at(-1).key,after.at(-2).key,"ID pretrvá posun okna záznamov");
assert.equal(before[0].key,after[0].key);
assert.equal(after.length,21);
assert.equal(new Set(entries({one:{...first,re:[repeats[0],repeats[0]]}}).map(e=>e.key)).size,3);

const row=(ms,town,key,rare=false)=>({t:base+ms,town,key,rare});
const rows=[row(0,"Bratislava","a",true),row(1.5*H,"Bratislava","b"),row(3*H,"Bratislava","c",true),row(3.1*H,"Košice","d"),row(3.1*H+GAP_MS,"","e"),row(3.1*H+2*GAP_MS+1,"","f")];
const groups=groupTrips(rows.slice().reverse());
assert.equal(groups.length,3,"presne dve hodiny ešte nezakladajú novú výpravu");
assert.deepEqual(groups.map(g=>g.items.map(e=>e.key)),[["f"],["e","d"],["c","b","a"]]);
assert.equal(groups[1].town,"Košice");
assert.deepEqual(groups[2].items.map(e=>e.key),["c","b","a"],"najnovšie najprv");
const filtered=filterTrips(groups,e=>e.rare);
assert.equal(filtered.length,1,"filter nezmení hranice výpravy");
assert.deepEqual(filtered[0],{...groups[2],items:[rows[2],rows[0]]});
assert.equal(groupTrips(rows.filter(e=>e.rare)).length,2,"kontrola reprodukcie predošlej chyby");
assert.equal(filterTrips(groups,()=>false).length,0);
assert.deepEqual(groupTrips([]),[]);
assert.equal(groupTrips([row(0,"A","x"),row(0,"B","y")]).map(t=>t.id).join(","),"y,x","rôzne výpravy s rovnakou časovou značkou");

const towns=[["Bratislava",48.148,17.107],["Košice",48.716,21.261],["Chybná",NaN,17]];
assert.deepEqual(townCoordinates("Košice",towns),[48.716,21.261]);
for(const name of ["","Iné miesto","Chybná",undefined])assert.equal(townCoordinates(name,towns),null);
for(const point of [[91,5],[0,181],[null,0],[0,"0"],[NaN,2],[Infinity,0],[]])assert.equal(validCoordinates(point),false);
assert.equal(distanceKm([0,0],[0,0]),0);
assert.ok(Math.abs(distanceKm([0,0],[0,180])-Math.PI*6371)<.01);
assert.equal(distanceToDestination({town:"Košice",dlat:48.716,dlon:21.261},towns),0,"nula je platná vzdialenosť");
assert.ok(distanceToDestination(first,towns)>1000);
for(const broken of [{town:""},{town:"Iné miesto"},{dlat:undefined},{dlon:null},{dlon:182}]){
  assert.equal(distanceToDestination({...first,...broken},towns),null);
}
const context={};
vm.runInNewContext(readFileSync(new URL("../js/journal-model.js",import.meta.url),"utf8"),context);
assert.equal(typeof context.JournalModel.entries,"function","model je dostupný aj z obyčajného script tagu");
console.log("✓ Denník: model histórie, stabilné identifikátory, filtrovanie výprav, platné súradnice");

assert.ok(model.matchesSearch("kosice omqa",["Košice","OM-QA001"]));
assert.equal(model.matchesSearch("kosice praha",["Košice","Airbus A320"]),false);
assert.ok(model.matchesSearch("a320",["Airbus A320"]));
assert.ok(model.spansDays(Date.parse("2026-12-31T22:52Z"),Date.parse("2026-12-31T23:11Z")));
assert.equal(model.spansDays(Date.parse("2026-10-25T00:15Z"),Date.parse("2026-10-25T01:15Z")),false);
