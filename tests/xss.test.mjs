// DEV-01 / SEC-04: údaje od iných hráčov (prezývka, mesto, správa, názov tímu) sa do HTML vkladajú len cez esc().
// Statická kontrola všetkých šablón, ktoré tvoria HTML – zachytí zabudnuté esc() skôr, ako by vznikla XSS.
import {readFileSync, readdirSync} from "node:fs";
import assert from "node:assert/strict";

const USER = /(\.|\b)(nick|nickname|town|msg|tname|teamName|fromNick)\b/;
const SAFE = /^\s*(esc|staffHTML|nf|pl|encodeURIComponent|Number|String\(Number)\(|\b(esc|staffHTML)\(/;
const dir = new URL("../js/", import.meta.url), bad = [];
for (const f of readdirSync(dir).filter(f => f.endsWith(".js"))) {
  readFileSync(new URL(f, dir), "utf8").split("\n").forEach((line, i) => {
    if (!/innerHTML|insertAdjacentHTML|outerHTML|`[^`]*<[a-z]/i.test(line)) return;
    for (const m of line.matchAll(/\$\{([^{}]*(?:\{[^{}]*\}[^{}]*)*)\}/g)) {
      // podmienka „x.nick ? … : …“ je v poriadku, kontrolujú sa však obe vetvy
      const e = m[1].replace(/^\s*[\w.]+\s*\?/, "");
      if (USER.test(e) && !SAFE.test(e) && !/\?\s*"[^"]*"\s*:\s*esc\(/.test(e) && !/^\s*"[^"]*"\s*:\s*esc\(/.test(e)) bad.push(`${f}:${i + 1}  \${${e.slice(0, 80)}}`);
    }
  });
}
assert.deepEqual(bad, [], "Údaje hráčov bez esc():\n" + bad.join("\n"));
// staffHTML (titul správcu) sa považuje za bezpečné len preto, že meno vždy escapuje – over to naozaj
{
  const line = n => readFileSync(new URL("extras.js", dir), "utf8").split("\n").find(l => l.startsWith("const " + n + "="));
  const core = ["core.js", "ui.js"].map(f => readFileSync(new URL(f, dir), "utf8")).join("\n").split("\n").find(l => /^(const esc=|function esc\()/.test(l));
  assert.ok(core && line("staffHTML"), "esc a staffHTML existujú");
  for (const kid of [false, true]) for (const adm of [0, 1]) {
    const html = new Function("KID", core + "\n" + line("STAFF_BADGE") + "\n" + line("staffHTML") + "\nreturn staffHTML('<img src=x onerror=1>',"+adm+")")(() => kid);
    assert.ok(!html.includes("<img") && html.includes("&lt;img"), "staffHTML escapuje meno");
    assert.equal(html.includes("Veliteľ veže"), !!adm && !kid, "titul len pri správcovi a nie v detskom režime");
  }
}
// server odstraňuje znaky, ktoré by mohli rozbiť HTML atribút
const w = readFileSync(new URL("../server/worker.js", import.meta.url), "utf8");
assert.ok(/function cleanName[\s\S]{0,300}\[<>"`\]/.test(w), "cleanName odstraňuje < > \" `");
console.log("✓ údaje hráčov sa do HTML vkladajú escapované");
