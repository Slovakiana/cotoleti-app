// ADS-B audit: dopočet polohy po celú dobu platnosti, oblúk pri zatáčaní, doznenie, plynulý prechod a plánovač.
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";

const core = readFileSync(new URL("../js/core.js", import.meta.url), "utf8");
const a = core.indexOf("// poloha lietadla dopočítaná"), b = core.indexOf("// kedy bude lietadlo najbližšie");
assert.ok(a > 0 && b > a);
const FT = .3048, R = 6371e3;
const ctx = {S: {pos: {lat: 48.15, lon: 17.11, alt: 0}, raw: [], rawT: 0, lastKnown: false}, Math, Map,
  FT, R, rad: d => d * Math.PI / 180, deg: r => r * 180 / Math.PI,
  distBear: (la1, lo1, la2, lo2) => ({d: Math.hypot((la2 - la1) * 111320, (lo2 - lo1) * 74000), b: 0}),
  elev: (d, alt) => Math.atan2(alt, Math.max(d, 1)) * 180 / Math.PI,
  planeType: p => p.type || "", aircraftMeta: () => null};
vm.runInNewContext(core.slice(a, b) + ";globalThis.api={enrich,blendFrom,planeValidMs,deadReckon}", ctx);
const {enrich, blendFrom, planeValidMs, deadReckon} = ctx.api;

const now = 1_800_000_000_000;
const cruise = {hex: "aaa001", lat: 48.3, lon: 17.3, alt: 11000, vr: 0, spd: 900, trk: 90, positionAt: now - 60e3};
const climb = {hex: "aaa002", lat: 48.2, lon: 17.2, alt: 3000, vr: 1800, spd: 500, trk: 0, positionAt: now - 60e3};
assert.equal(planeValidMs(cruise), 90e3, "cestovná výška: 90 s");
assert.equal(planeValidMs(climb), 45e3, "stúpanie: 45 s");
ctx.S.raw = [cruise, climb]; ctx.S.rawT = now - 60e3;
let list = enrich(now);
assert.equal(list.length, 1, "stúpajúce lietadlo po 47 s zmizne, cestovné ostáva");
const moved = list[0];
assert.ok(Math.abs((moved.lon - cruise.lon) * 74000 - 900 / 3.6 * 60) < 400, "dopočet beží celých 60 s (bez stropu 15 s)");
assert.equal(moved.fade, 1);

// doznenie 2 s po hranici platnosti
cruise.positionAt = now - 91e3;
list = enrich(now);
assert.ok(list[0].fade > 0 && list[0].fade < 1, "lietadlo za hranicou plynulo doznieva");
cruise.positionAt = now - 93e3;
assert.equal(enrich(now).length, 0, "po doznení zmizne");
ctx.S.lastKnown = true;
const frozen = enrich(now)[0];
assert.equal(frozen.lat, cruise.lat, "posledná známa obloha sa za hranicou nehýbe");
ctx.S.lastKnown = false;

// oblúk: 3 °/s počas 30 s = otočka o 90°
const turning = {lat: 48, lon: 17, alt: 3000, vr: 0, spd: 360, trk: 0, tr: 3};
const arc = deadReckon(turning, 30);
assert.ok(Math.abs(arc.trk - 90) < .01, "kurz sa otočí o 90°");
const r = 100 / (3 * Math.PI / 180);
assert.ok(Math.abs((arc.lat - 48) * 111320 - r) < 5 && Math.abs((arc.lon - 17) * 111320 * Math.cos(48 * Math.PI / 180) - r) < 5, "poloha leží na oblúku");
const capped = deadReckon({...turning, tr: 6}, 60);
assert.ok(Math.abs(capped.trk - 180) < .01, "otočka najviac o 180°");

// plynulý prechod: nová snímka neposunie lietadlo skokom
cruise.positionAt = now - 5e3;
const before = new Map(enrich(now).map(p => [p.hex, p]));
ctx.S.raw = [{...cruise, lon: cruise.lon + .002, positionAt: now}];
blendFrom(before, now);
const blended = enrich(now)[0];
assert.ok(Math.abs(blended.lon - before.get("aaa001").lon) < 1e-9, "v prvej chvíli ostáva na mieste");
const later = enrich(now + 1600)[0];
assert.ok(later.lon > cruise.lon + .002, "po 1,5 s je na novej polohe");

// plánovač: jeden časovač, žiadny interval 15 s, hlavička X-Next-Snapshot, tolerancia jednej chyby
const main = readFileSync(new URL("../js/main.js", import.meta.url), "utf8");
assert.ok(!/fetchPlanes\(\)\},15000/.test(main), "starý interval 15 s je preč");
assert.match(core, /X-Next-Snapshot/);
assert.match(core, /Chybový stav až po dvoch neúspechoch/);
assert.match(core, /RADAR_LIVE_AGE=45e3/);
const worker = readFileSync(new URL("../server/worker.js", import.meta.url), "utf8");
assert.match(worker, /RADAR_ACTIVE_INTERVAL = 10e3/);
assert.match(worker, /X-Snapshot-Age/);
assert.match(worker, /async radarTick\(\)/);
console.log("✓ ADS-B: dopočet 45/90 s, oblúk, doznenie, plynulý prechod a plánovač");
