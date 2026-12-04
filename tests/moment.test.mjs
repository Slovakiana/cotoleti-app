// Redizajn 2027 · Fáza 2: stavy „momentu“ na Oblohe musia sedieť s pravidlom mávania (od 10°).
import {readFileSync} from "node:fs";
import assert from "node:assert/strict";
import vm from "node:vm";
const src=readFileSync(new URL("../js/moment.js",import.meta.url),"utf8");
const pure=src.slice(src.indexOf("const MOMENT_WAVE_EL"),src.indexOf("function momentSoon"));
const ctx={};vm.createContext(ctx);vm.runInContext(pure+";this.momentState=momentState;this.elevWords=elevWords;",ctx);
const {momentState:ms,elevWords:ew}=ctx;
assert.equal(ms(null,{}),"ticho","prázdna obloha");
assert.equal(ms(null,{soon:120}),"blizi","lietadlo o 2 min");
assert.equal(ms(null,{soon:900}),"ticho","o 15 min je ešte ticho");
assert.equal(ms({el:42},{}),"nad","nad 10° sa dá mávať");
assert.equal(ms({el:9.9},{}),"blizi","pod 10° ešte nie");
assert.equal(ms({el:42},{stale:true}),"blizi","staré dáta – nemávať");
assert.equal(ms({el:42},{manual:true}),"blizi","ručne zvolené mesto bez GPS");
assert.equal(ms({el:42,emg:true},{}),"blizi","núdzový kód – hra vypnutá");
assert.equal(ms({el:42},{waved:true}),"ulovene","po zamávaní");
assert.equal(ew(80),"priamo nad hlavou");assert.equal(ew(5),"tesne nad obzorom");assert.equal(ew(-3),"tesne nad obzorom");
// v165: upozornenie na nízke lietadlo pred mávnutím
{const a=src.indexOf("function lowHintText"),b=src.indexOf("function lowHintRender");
const c2={};vm.createContext(c2);vm.runInContext("const MOMENT_WAVE_EL=10;"+src.slice(a,b)+";this.f=lowHintText;",c2);
assert.equal(c2.f({el:12},null),"","nad 10° žiadne upozornenie");
assert.match(c2.f({el:7.96},null),/7,9°/,"stupne s desatinou, bez zaokrúhlenia nahor");
assert.match(c2.f({el:5},{t:150,el:25}),/asi o 3 min/,"kedy vystúpi");
assert.doesNotMatch(c2.f({el:5},{t:-30,el:25}),/Vystúpi/,"vzďaľujúce sa lietadlo");}
const html=readFileSync(new URL("../index.html",import.meta.url),"utf8");
assert.ok(html.indexOf("js/moment.js")<html.indexOf("js/main.js"),"moment.js pred main.js");
for(const id of ["b-wave","b-ar","sky","hero","h-dir"])assert.ok(html.includes(`id="${id}"`),id+" zostáva (smoke test)");
console.log("✓ moment: 9 stavov oblohy a slová namiesto stupňov");
// Fáza 3: kritické oznámenia nikdy nekončia v Novinkách
{const i=src.indexOf("const toastCritical"),j=src.indexOf("\n",i);const c2={};vm.createContext(c2);vm.runInContext(src.slice(i,j)+";this.tc=toastCritical;",c2);
 for(const a of ["⚠️ Slabý signál","Nepodarilo sa uložiť","Bez pripojenia","📬 Pošta"])assert.ok(c2.tc(a),a);
 for(const a of ["🏅 Nový odznak","+5 bodov","✦ Letová štafeta"])assert.ok(!c2.tc(a),a);
 assert.ok(c2.tc("Hotovo","#ff4f6d"),"červená = kritické");
 assert.ok(/id="newsM" role="dialog" aria-modal="true"/.test(html)&&html.includes('id="newsChip"'),"novinky v HTML");
 console.log("✓ oznámenia: kritické vždy, bežné pri návale do Noviniek");}
// Fáza 4: teplo–zima
{const i=src.indexOf("function warmWord"),j=src.indexOf("\n",i);const c3={};vm.createContext(c3);vm.runInContext(src.slice(i,j)+";this.w=warmWord;",c3);
 assert.match(c3.w(5),/Pálí/);assert.match(c3.w(30),/Teplo/);assert.match(c3.w(170),/Zima/);
 assert.ok(html.includes('id="t-sun"'),"prepínač Režim slnko");
 console.log("✓ teplo–zima a režim slnko");}
