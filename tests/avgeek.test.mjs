// 2. iterácia (AvGeek): Sky-Lock s hysteréziou, formáty pre spotterov, zapojenie skriptu.
import {readFileSync} from "node:fs";
import assert from "node:assert/strict";
import vm from "node:vm";
const src=readFileSync(new URL("../js/avgeek.js",import.meta.url),"utf8");
const cut=(a,b)=>src.slice(src.indexOf(a),src.indexOf(b,src.indexOf(a)));
const store={};
const ctx={S:{heading:null},LS:{get:(k,d)=>k in store?store[k]:d},KID:()=>false,nf:(x,d=0)=>Number(x).toFixed(d).replace(".",","),angDiff:(a,b)=>((b-a+540)%360)-180};
vm.createContext(ctx);
vm.runInContext(cut("function dataSimple","function avApply")+cut("const fmtAlt","\n",)+"\n"+cut("const fmtSpd","\n")+"\n"+cut("const fmtVs","\n")+"\n"+cut("const LOCK_IN","function hudRender")+";this.r={dataSimple,unitsAv,fmtAlt,fmtSpd,fmtVs,aimError,skyLockState,setPitch:p=>{skyPitch=p}}",ctx);
const r=ctx.r;
// režim údajov
assert.equal(r.dataSimple(),false,"predvolene údaje pre spotterov");
store.ctl_data="simple";assert.equal(r.dataSimple(),true);assert.equal(r.unitsAv(),false,"jednoduchý režim = metre");delete store.ctl_data;
// jednotky
assert.equal(r.fmtAlt({alt:3353,fl:110}),"FL110");
assert.equal(r.fmtSpd({spd:796,kt:430}),"430 kt");
assert.equal(r.fmtVs({vr:-640}),"↓ 600 ft/min");assert.equal(r.fmtVs({vr:100}),"","vodorovný let bez šípky");
store.ctl_units="metric";assert.equal(r.fmtAlt({alt:3353,fl:110}),"3,4 km");delete store.ctl_units;
// Sky-Lock: bez kompasu nič, hysterézia 6°/10°, držanie 400 ms
assert.equal(r.aimError({bear:90,el:40}),null);
ctx.S.heading=90;r.setPitch(40);assert.ok(r.aimError({bear:90,el:40})<.01);
assert.equal(r.skyLockState(null,"hud",0),"off");
assert.equal(r.skyLockState(4,"aim",100),"aim","krátko pod 6° = ešte mieri");
assert.equal(r.skyLockState(4,"aim",450),"lock","po 400 ms zamerané");
assert.equal(r.skyLockState(8,"lock",0),"lock","zámok drží do 10°");
assert.equal(r.skyLockState(11,"lock",0),"aim","nad 10° sa pustí");
assert.equal(r.skyLockState(30,"aim",0),"hud");
// zapojenie
const html=readFileSync(new URL("../index.html",import.meta.url),"utf8"),sw=readFileSync(new URL("../sw.js",import.meta.url),"utf8");
assert.ok(html.indexOf("js/game.js")<html.indexOf("js/avgeek.js")&&html.indexOf("js/avgeek.js")<html.indexOf("js/main.js"),"poradie skriptov");
assert.ok(sw.includes('"js/avgeek.js"'),"avgeek.js v offline balíku");
assert.ok(/HAPTIC=\{tick:8,warm:12,lock:\[20,40,20\],wave:60/.test(src),"haptická stupnica");
assert.ok(!/className="sr"/.test(src),"skrytý text cez .sr-only");
const tokens=readFileSync(new URL("../lib/tokens.css",import.meta.url),"utf8");
for(const t of ["--z-ground","--z-surface","--z-raised","--z-overlay","--ease-out","--ease-lock","--ease-sheet","--dur-1","--dur-2","--dur-3"])assert.ok(tokens.includes(t+":"),t);
console.log("✓ AvGeek: Sky-Lock, jednotky, režim údajov, tokeny");
