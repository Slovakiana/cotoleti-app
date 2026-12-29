// Dizajn systém (Fáza 1): farby, písmo a zaoblenia idú cez lib/tokens.css.
// „Račňa“: čísla môžu len klesať. Ak test zlyhá, použi token namiesto novej hodnoty.
import {readFileSync} from "node:fs";
import assert from "node:assert/strict";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
const files=["lib/app.css","lib/brand.css","lib/experience.css","lib/journal.css"];
const css=files.map(read).join("\n");
const html=read("index.html");
assert.ok(!/<style>[\s\S]{8000,}?<\/style>/.test(html),"veľké štýly patria do lib/app.css, nie do index.html");
assert.ok(html.indexOf("lib/tokens.css")>0&&html.indexOf("lib/tokens.css")<html.indexOf("lib/app.css"),"tokeny sa načítajú prvé");
const blocks=css.match(/\{[^{}]*\}/g)||[];
const hex=new Set(blocks.flatMap(b=>[...b.matchAll(/(?<![\w-])#([0-9a-fA-F]{6}|[0-9a-fA-F]{3})(?![\w-])/g)].map(m=>m[1].toLowerCase())));
const fonts=new Set([...css.matchAll(/font(?:-size)?\s*:[^;}]*/g)].flatMap(m=>[...m[0].matchAll(/(\d+(?:\.\d+)?)px/g)].map(x=>Number(x[1]))));
const radii=new Set([...css.matchAll(/border-radius\s*:([^;}]*)/g)].flatMap(m=>[...m[1].matchAll(/(\d+)px/g)].map(x=>Number(x[1]))));
const important=(css.match(/!important/g)||[]).length;
const BUDGET={hex:22,important:66};
const FONT_SCALE=[10,11,12,13,14,15,16,18,20,22,24,28,32,36,40,44,48,54,70,80,96];
const RADIUS_SCALE=[0,1,4,6,8,12,16,20,24,28,99];
assert.ok(hex.size<=BUDGET.hex,`priveľa farieb mimo tokenov: ${hex.size} > ${BUDGET.hex}`);
assert.ok(important<=BUDGET.important,`!important pribudol: ${important} > ${BUDGET.important}`);
const badF=[...fonts].filter(f=>!FONT_SCALE.includes(f));
assert.deepEqual(badF,[],"veľkosť písma mimo stupnice");
const badR=[...radii].filter(r=>!RADIUS_SCALE.includes(r));
assert.deepEqual(badR,[],"zaoblenie mimo stupnice");
const tokens=read("lib/tokens.css");
for(const t of ["--c-action","--c-on-action","--c-surface-1","--c-text","--fs-xs","--r-card"])assert.ok(tokens.includes(t+":"),t);
// v250: .btn:active mení transform, preto plávajúce „Mávni“ nesmie byť cez transform vycentrované (uskočilo a ťuknutie sa stratilo)
for(const m of css.matchAll(/\.waveFloat[^{},]*\{([^}]*)\}/g))assert.ok(!/transform:[^;]*translate/.test(m[1]),"plávajúce Mávni vycentruj okrajmi, nie cez transform");
console.log(`✓ CSS: ${hex.size} farieb mimo tokenov, ${fonts.size} veľkostí písma, ${radii.size} zaoblení, ${important}× !important`);
