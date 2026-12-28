// 2. iterácia (AvGeek): Sky-Lock s hysteréziou, formáty pre spotterov, zapojenie skriptu.
import {readFileSync} from "node:fs";
import assert from "node:assert/strict";
import vm from "node:vm";
const src=readFileSync(new URL("../js/avgeek.js",import.meta.url),"utf8");
const cut=(a,b)=>src.slice(src.indexOf(a),src.indexOf(b,src.indexOf(a)));
const store={};
const ctx={S:{heading:null},LS:{get:(k,d)=>k in store?store[k]:d},KID:()=>false,nf:(x,d=0)=>Number(x).toFixed(d).replace(".",","),angDiff:(a,b)=>((b-a+540)%360)-180};
const core=readFileSync(new URL("../js/core.js",import.meta.url),"utf8");
ctx.flTxt=new Function("nf","return "+core.slice(core.indexOf("function flTxt"),core.indexOf("\n",core.indexOf("function flTxt"))))(ctx.nf);
vm.createContext(ctx);
vm.runInContext(cut("function dataSimple","function avApply")+cut("const fmtAlt","\n",)+"\n"+cut("const fmtSpd","\n")+"\n"+cut("const fmtVs","\n")+"\n"+cut("const LOCK_IN","function hudRender")+";this.r={dataSimple,unitsAv,fmtAlt,fmtSpd,fmtVs,aimError,skyLockState,setPitch:p=>{skyPitch=p}}",ctx);
const r=ctx.r;
// režim údajov
assert.equal(r.dataSimple(),true,"predvolene jednoduchý režim pre bežného hráča");assert.equal(r.unitsAv(),false,"jednoduchý režim = metre");
store.ctl_data="spotter";assert.equal(r.dataSimple(),false);
// jednotky (spotter)
assert.equal(r.fmtAlt({alt:3353,fl:110}),"FL110");
assert.equal(r.fmtAlt({alt:1433,fl:47}),"4700 ft","pod 10 000 stôp stopy, nie letová hladina");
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
// Overhaul 2027: herná slučka nesmie prezradiť cieľ ani typ, radar má sever hore a výber bez „mŕtvych“ ťukov
{
  const ui=readFileSync(new URL("../js/ui.js",import.meta.url),"utf8");
  assert.ok(/const skyRot=\(\)=>0;/.test(ui),"radar má sever vždy hore");
  assert.ok(!/SKY\.paintedT!==S\.rawT\)return;\n  const r=\$\("sky"\)/.test(ui)&&/function skyHit\(x,y,max=64\)/.test(ui),"ťuk sa nezahodí a hľadá do 64 px");
  assert.ok(/SKY\.fan=\{/.test(ui)&&/pointermove/.test(ui),"zhluk sa rozvinie a výber ide aj potiahnutím");
  assert.ok(/function headlineRender\(a\)\{\n  if\(a&&destSecret\(a\)\)/.test(src),"nadpis trasy počká na tip");
  const listSource=ui.slice(ui.indexOf("function renderList(list)"),ui.indexOf("function renderCol("));
  assert.ok(!listSource.includes("routeOf("),"zoznam okolia neprezradí cieľ");
  assert.ok(/typeof typeShown==="function"\?typeShown\(a,m\)/.test(ui),"nezískaný typ sa na Oblohe ukáže ako rodina");
  const html=readFileSync(new URL("../index.html",import.meta.url),"utf8");
  const now=html.slice(html.indexOf('<main id="v-now"'),html.indexOf("</main>",html.indexOf('<main id="v-now"')));
  for(const id of ["huntHome","atlasQuick","dailyStrip","nearCard"])assert.ok(!now.includes(`id="${id}"`),id+" už nie je na Oblohe");
  assert.ok(now.indexOf('id="adventCard"')>now.indexOf('id="dailyBox"'),"adventný kalendár je v rozbaľovacom Dnes na oblohe");
  assert.ok(html.includes('class="hangarTabs"')&&html.includes('id="nearSheet"'),"Hangár so záložkami a zoznam v paneli");
}
console.log("✓ Overhaul: bez prezradenia, radar, Obloha a Hangár");
