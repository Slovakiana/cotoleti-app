// 🇨🇿 Čeština (v222): slovník lib/cs.json a prekladač v js/i18n.js a sw.js
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const read = f => readFileSync(new URL("../" + f, import.meta.url), "utf8");
const dict = JSON.parse(read("lib/cs.json"));
const grab = (src) => { const a = src.indexOf("function makeTr"), b = src.indexOf("\n  }", a) > 0 && src.slice(a).match(/^function makeTr[\s\S]*?\n\s*return last\?o\+s\.slice\(last\):s\}\n\s*\}/m); assert.ok(b, "makeTr chýba"); return b[0].replace(/\s+/g, " "); };
const app = grab(read("js/i18n.js")), sw = grab(read("sw.js"));
assert.equal(app, sw, "prekladač v js/i18n.js a sw.js musí byť rovnaký");
const makeTr = new Function(read("sw.js").match(/function makeTr[\s\S]*?\n\}/)[0] + ";return makeTr")();
const tr = makeTr(dict);
assert.ok(Object.keys(dict).length > 2500, "slovník je príliš malý");
for (const [k, v] of Object.entries(dict)) {
  assert.equal(typeof v, "string", k);
  assert.ok(v.length > 0, "prázdny preklad: " + k);
  assert.notEqual(k, v, "zbytočný kľúč: " + k);
  assert.equal(tr(v), v, "český text sa nesmie prekladať druhýkrát: " + v);
}
assert.equal(tr("Tento typ ti v zbierke ešte chýba – keď poletí nad tebou, zamávaj mu."), "Tento typ ti ve sbírce ještě chybí – až poletí nad tebou, zamávej mu.");
assert.equal(tr("constructor"), "constructor");
assert.equal(tr("Pilotka 7"), "Pilotka 7");
// zaujímavosti: rovnaká štruktúra, čísla a súradnice
const sk = JSON.parse(read("lib/plane-facts.json")), cs = JSON.parse(read("lib/plane-facts.cs.json"));
const shape = x => Array.isArray(x) ? x.map(shape) : x && typeof x === "object" ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k, shape(v)])) : typeof x === "string" ? "s" : x;
assert.deepEqual(shape(cs), shape(sk), "plane-facts.cs.json musí mať rovnakú štruktúru ako plane-facts.json");
// zapojenie
assert.match(read("index.html"), /<script src="js\/i18n\.js\?v=\d+"><\/script>\s*<\/head>/, "i18n.js sa načítava v hlavičke");
assert.match(read("index.html"), /id="langSel"/, "prepínač jazyka v Nastaveniach");
assert.match(read("sw.js"), /"lib\/cs\.json"/, "slovník je v SHELL");
// v245: v pevných textoch appky nesmie po preklade ostať slovenčina (písmená, ktoré čeština nemá)
{const html=read("index.html").replace(/<script[\s\S]*?<\/script>|<!--[\s\S]*?-->|<svg[\s\S]*?<\/svg>/g,"");
  const texts=new Set([...html.matchAll(/>([^<>]{3,})</g),...html.matchAll(/(?:aria-label|placeholder|title)="([^"]{3,})"/g)].map(m=>m[1].trim()).filter(Boolean));
  assert.deepEqual([...texts].map(t=>tr(t)).filter(t=>/[ľĺŕôäĽÔÄ]/.test(t)),[],"nepreložené texty v index.html");}
for(const s of ["Všetky stretnutia s týmto typom ›","Rám na všetky tvoje kartičky (dá sa prepínať)","Ďalší míľnik: 100 lietadiel (ešte 10)","1 stretnutie · 1 nový typ"])
  assert.ok(!/ľ|Všetky|stretnutie|tvoje/.test(tr(s)),"zvyšok slovenčiny: "+tr(s));
console.log("i18n ok:", Object.keys(dict).length, "výrazov");
