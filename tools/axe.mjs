// axe-core: automatická kontrola prístupnosti hlavných obrazoviek (Obloha, Denník, Hangár).
// Výsledok: tools/reports/axe.json + súhrn v konzole. Zatiaľ len hlási (exit 0), kým neopravíme staré nálezy.
import AxeBuilder from "@axe-core/playwright";
import {mkdirSync, writeFileSync} from "node:fs";
import {startApp, fillCollection} from "./app-harness.mjs";
const app = await startApp(), out = {};
await fillCollection(app.page);
for (const view of ["now", "journal", "col"]) {
  await app.page.evaluate(v => { setView(v); window.scrollTo(0, 0); }, view);
  await app.page.waitForTimeout(800);
  const r = await new AxeBuilder({page: app.page}).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
  out[view] = r.violations.map(v => ({id: v.id, impact: v.impact, help: v.help, nodes: v.nodes.length, sample: v.nodes.slice(0, 3).map(n => n.target.join(" "))}));
  console.log(`${view}: ${r.violations.length} typov problémov` + r.violations.map(v => `\n  - [${v.impact}] ${v.id} (${v.nodes.length}×): ${v.help}`).join(""));
}
mkdirSync(new URL("reports/", import.meta.url), {recursive: true});
writeFileSync(new URL("reports/axe.json", import.meta.url), JSON.stringify(out, null, 2));
if (app.errors.length) console.log("Chyby JavaScriptu:", app.errors);
await app.close();
