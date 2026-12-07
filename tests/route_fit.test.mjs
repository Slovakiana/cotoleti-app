// Kontrola, či trasa z databázy sedí s polohou lietadla (v172, prípad WZZ8DU).
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const src = fs.readFileSync(new URL("../js/core.js", import.meta.url), "utf8");
const cut = (name) => { const i = src.indexOf("function " + name + "("); assert.ok(i >= 0, name); let j = src.indexOf("\n}\n", i); return src.slice(i, j + 3); };
const ctx = {};
vm.createContext(ctx);
vm.runInContext("const R=6371000,rad=d=>d*Math.PI/180,deg=r=>r*180/Math.PI;\n" + cut("distBear") + cut("routeFit") + "this.routeFit=routeFit;", ctx);
const ap = (la, lo) => ({latitude: la, longitude: lo});
const WAW = ap(52.17, 20.97), NYO = ap(58.79, 16.91), FRA = ap(50.03, 8.57), JFK = ap(40.64, -73.78),
  LHR = ap(51.47, -0.45), ICN = ap(37.46, 126.44), HEL = ap(60.32, 24.95), TLV = ap(32.0, 34.88), BTS = ap(48.17, 17.21), BCN = ap(41.3, 2.08);
// WZZ8DU pristával v Bratislave, databáza tvrdila Varšava → Štokholm
assert.equal(ctx.routeFit(48.13, 17.25, WAW, NYO), false, "WZZ8DU nesmie ukázať WAW→NYO");
// tá istá poloha a správna trasa BCN → BTS
assert.equal(ctx.routeFit(48.13, 17.25, BCN, BTS), true, "BCN→BTS pri Bratislave");
// tesne po štarte z Frankfurtu a nad Atlantikom
assert.equal(ctx.routeFit(50.3, 7.5, FRA, JFK), true);
assert.equal(ctx.routeFit(52, -40, FRA, JFK), true);
// obchádzanie Ruska: Londýn → Soul cez Slovensko, Helsinki → Tel Aviv
assert.equal(ctx.routeFit(48.6, 19.5, LHR, ICN), true, "obchádzka okolo Ruska");
assert.equal(ctx.routeFit(48.6, 19.5, HEL, TLV), true);
// lietadlo nad Slovenskom s trasou Frankfurt → New York nesedí
assert.equal(ctx.routeFit(48.6, 19.5, FRA, JFK), false);
// chýbajúce údaje: nič neskrývať
assert.equal(ctx.routeFit(null, null, WAW, NYO), true);
assert.equal(ctx.routeFit(48, 17, {}, NYO), true);
console.log("route_fit ok");
