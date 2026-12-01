// Formy kartičiek: každá forma má farby a značku (FORM_ART), formy počasia aj efekt a podmienku pri úlovku,
// a kartička bez vlastnej maľby formy nesiaha po neexistujúcom obrázku.
import {readFileSync} from "node:fs";
import assert from "node:assert/strict";
const src = readFileSync(new URL("../js/cards.js", import.meta.url), "utf8");
const forms = [...src.slice(src.indexOf("const FORMS=["), src.indexOf("const FORM_BG")).matchAll(/\["([a-z])","/g)].map(m => m[1]);
assert.ok(forms.length >= 10, "aspoň 10 foriem: " + forms.join(","));
assert.equal(new Set(forms).size, forms.length, "kľúče foriem sú jedinečné");
const art = src.slice(src.indexOf("const FORM_ART={"), src.indexOf("const FORM_FX"));
for (const k of forms) assert.ok(new RegExp(`\\n  ${k}:\\{ink:`).test(art), "forma " + k + " má FORM_ART");
const weather = ["o", "d", "s", "c", "w"];
for (const k of weather) {
  assert.ok(new RegExp(`\\b${k}:\`<g data-card-fx="${k}"`).test(src), "forma počasia " + k + " má efekt");
  assert.ok(src.includes(`set("${k}")`), "forma počasia " + k + " sa dá získať");
}
assert.ok(/FORM_BG\.has\(form\)\?form:"classic"/.test(src), "bez maľby formy sa použije classic.webp");
const wx = readFileSync(new URL("../js/weather.js", import.meta.url), "utf8");
for (const f of ["weather_code", "visibility", "wind_speed_10m"]) assert.ok(wx.includes(f), "počasie načíta " + f);
assert.ok(!/\/5 foriem|\+"\/5"\]/.test(src), "počet foriem sa neuvádza napevno ako /5");
console.log(`✓ ${forms.length} foriem kartičiek (z toho ${weather.length} počasia) s farbami, efektmi a podmienkami`);
// prestíž (v161): prahy rastú a začínajú až za poslednou hviezdou
const lit = name => Function(`return ${src.match(new RegExp(`const ${name}=(\\{[^;]*\\});`))[1]}`)();
const LVT = lit("LVT"), PRESTIGE = lit("PRESTIGE");
for (const [tier, steps] of Object.entries(PRESTIGE)) {
  assert.equal(steps.length, 3, tier + ": tri stupne prestíže");
  assert.ok(steps[0] > LVT[tier].at(-1), tier + ": prestíž až po 4 hviezdach");
  assert.ok(steps[0] < steps[1] && steps[1] < steps[2], tier + ": prahy rastú");
}
assert.ok(/data-card-prestige/.test(src) && /MAJSTER/.test(src), "kartička s prestížou má rám a nápis MAJSTER");
console.log("✓ prestíž kartičiek: 3 stupne po 4 hviezdach pre každú vzácnosť");
// moje lietadlá (v162): krajina registrácie podľa predpony
const game = readFileSync(new URL("../js/game.js", import.meta.url), "utf8");
const regCode = game.slice(game.indexOf("const REG_PREFIX="), game.indexOf("function regEntries"));
const regCountry = Function(regCode + "; return regCountry;")();
const cases = {"OM-LEX": "SK", "HA-LZB": "HU", "9H-QAA": "MT", "EI-DCL": "IE", "A6-EUA": "AE", "A9C-AB": "BH", "D-AIBA": "DE", "N784AV": "US", "JA731A": "JP", "B-1234": "CN", "OE-LBM": "AT", "G-EZTA": "GB"};
for (const [reg, cc] of Object.entries(cases)) assert.equal(regCountry(reg)?.[1], cc, reg);
assert.equal(regCountry(""), null); assert.equal(regCountry("XYZ"), null);
assert.ok(/data-htab="regs"/.test(readFileSync(new URL("../index.html", import.meta.url), "utf8")), "Hangár má záložku Lietadlá");
console.log("✓ moje lietadlá: krajina registrácie podľa predpony (" + Object.keys(cases).length + " prípadov)");
