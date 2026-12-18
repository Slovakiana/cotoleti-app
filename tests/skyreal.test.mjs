// v229: Okno do neba · skutočnejšia obloha – počasie z kódu WMO, pristávanie na dráhu, lietadlo na slnku po západe, prelet popred Mesiac.
import {readFileSync} from "node:fs";
import assert from "node:assert/strict";
import vm from "node:vm";
const src=readFileSync(new URL("../js/skyreal.js",import.meta.url),"utf8");
const ctx={location:{search:"",hash:""},SKY_R:Math.PI/180,S:{pos:{lat:48.22,lon:17.40,alt:130}},SKYV:{planes:new Map()},skyKind:a=>a.cat==="B2"?"balloon":"jet",skyMix:(a,b,t)=>a.map((v,i)=>Math.round(v+(b[i]-v)*t))};
vm.createContext(ctx);vm.runInContext(src+";this.SKYR=SKYR;this.T=skyrWxTarget;this.W=skyrWxWord;this.C=skyrClassify;this.RW=skyrRunways;this.L=skyrSunlit;this.SEP=skyrSep;this.CUR=skyrCur;this.AC=skyrAltCol;",ctx);
const {T,W,C,RW,L,SEP,CUR,AC,SKYR}=ctx;
// počasie
assert.equal(T({weather_code:63}).rain,.75,"stredný dážď");
assert.equal(T({weather_code:75}).snow,1,"husté sneženie");
assert.equal(T({weather_code:95}).storm,1,"búrka");
assert.ok(T({weather_code:45}).fog>.8,"hmla");
assert.ok(T({weather_code:0,visibility:800}).fog>.8,"zlá viditeľnosť = hmla");
assert.equal(T({weather_code:0,visibility:30000}).fog,0,"jasno");
assert.ok(T({temperature_2m:-6}).frost>.9,"mráz = námraza na skle");
assert.equal(T({temperature_2m:2}).frost,0,"nad nulou bez námrazy");
assert.equal(W({weather_code:61}),"🌧️ prší");assert.equal(W({weather_code:53}),"🌦️ mrholí");assert.equal(W({weather_code:96}),"⛈️ búrka");assert.equal(W({weather_code:1}),"");
SKYR.demo="sneh";assert.equal(CUR({temperature_2m:20}).weather_code,73,"ukážka ?nebo=sneh");SKYR.demo="";
// letiská: Bratislava je v dosahu a lietadlo na priamom priblížení na dráhu 31 je „pristáva“
const rw=RW();assert.ok(rw.some(r=>r.icao==="LZIB"),"dráhy Bratislavy");assert.equal(SKYR.apNear[0].icao,"LZIB","najbližšie letisko");
const r=rw.find(r=>r.icao==="LZIB"&&r.ends.some(e=>e.id==="31")),Te=r.ends.find(e=>e.id==="31"),h=Te.hdg*Math.PI/180;
const mk=(d,trk,alt,vr)=>({hex:"x",x:Te.x-Math.sin(h)*d,y:Te.y-Math.cos(h)*d,trk,a:{hex:"x",alt,spd:260,vr}});
const c=C(mk(7000,Te.hdg,130+7000*.052,-700));assert.ok(c&&c.kind==="arr"&&c.id==="31","pristáva na 31");assert.ok(Math.abs(c.eta-7000/(260/3.6))<200,"čas do pristátia");
assert.equal(C(mk(7000,(Te.hdg+90)%360,500,0)),null,"letí bokom – nepristáva");
assert.equal(C(mk(7000,Te.hdg,6000,0)),null,"vysoko – nepristáva");
assert.equal(C({...mk(7000,Te.hdg,500,-700),a:{hex:"x",alt:500,spd:20,cat:"B2"}}),null,"balón nepristáva");
// zapadajúce slnko: lietadlo vo výške 11 km je ešte na slnku pri slnku 2° pod obzorom, nízke už nie
assert.ok(L({alt:11000},-2)>.5,"vysoko na slnku");assert.equal(L({alt:400},-2),0,"nízko v tieni");assert.equal(L({alt:11000},20),0,"cez deň nič");
// uhol medzi dvoma bodmi na oblohe
assert.ok(Math.abs(SEP(45,100,45.5,100)-.5)<1e-6);
assert.equal(AC(0).join(),"255,128,64");
console.log("✓ skyreal: počasie, letiská, slnko, Mesiac");
