// pixelmatch: porovná snímky hlavných obrazoviek s uloženými vzormi (tools/visual-baseline/).
// Chýbajúci vzor sa vytvorí. Rozdiely ide do tools/reports/visual/. Čas aj dáta sú pevné, animácie vypnuté.
// Zatiaľ len hlási (exit 0). Nový vzor po zámernej zmene vzhľadu: node visual.mjs --update
// V CI sa vzory vykreslia z vetvy main na tom istom počítači (iný počítač vykresľuje emoji a vyhladzovanie inak).
import pixelmatch from "pixelmatch";
import {PNG} from "pngjs";
import {existsSync, mkdirSync, readFileSync, writeFileSync} from "node:fs";
import {startApp, fillCollection} from "./app-harness.mjs";
// VISUAL_BASE: priečinok so vzormi (v CI sa vzory vykreslia z vetvy main na tom istom počítači)
const update = process.argv.includes("--update"), base = process.env.VISUAL_BASE ? new URL("file://" + process.env.VISUAL_BASE.replace(/\/?$/, "/")) : new URL("visual-baseline/", import.meta.url), rep = new URL("reports/visual/", import.meta.url);
mkdirSync(base, {recursive: true}); mkdirSync(rep, {recursive: true});
const app = await startApp();
await fillCollection(app.page);
const shots = {"obloha": async p => { await p.evaluate(() => { setView("now"); window.scrollTo(0, 0); }); },
  "hangar": async p => { await p.evaluate(() => { setView("col"); window.scrollTo(0, 0); }); },
  "dennik": async p => { await p.evaluate(() => { setView("journal"); window.scrollTo(0, 0); }); }};
let worst = 0;
for (const [name, go] of Object.entries(shots)) {
  await go(app.page); await app.page.waitForTimeout(900);
  const png = PNG.sync.read(await app.page.screenshot()), file = new URL(name + ".png", base);
  writeFileSync(new URL(name + "-now.png", rep), PNG.sync.write(png)); // aktuálna snímka (z CI sa dá použiť ako nový vzor)
  if (update || !existsSync(file)) { writeFileSync(file, PNG.sync.write(png)); console.log(`• ${name}: uložený nový vzor`); continue; }
  const ref = PNG.sync.read(readFileSync(file));
  if (ref.width !== png.width || ref.height !== png.height) { console.log(`✗ ${name}: iný rozmer (${ref.width}×${ref.height} → ${png.width}×${png.height})`); worst = 100; continue; }
  const diff = new PNG({width: png.width, height: png.height});
  const n = pixelmatch(ref.data, png.data, diff.data, png.width, png.height, {threshold: 0.15});
  const pct = n / (png.width * png.height) * 100; worst = Math.max(worst, pct);
  writeFileSync(new URL(name + "-diff.png", rep), PNG.sync.write(diff));
  console.log(`${pct > 1 ? "✗" : "✓"} ${name}: ${pct.toFixed(2)} % pixelov sa líši`);
}
if (app.errors.length) console.log("Chyby JavaScriptu:", app.errors);
await app.close();
console.log(worst > 1 ? "Vzhľad sa zmenil – pozri tools/reports/visual/*-diff.png" : "Vzhľad bez nečakaných zmien");
