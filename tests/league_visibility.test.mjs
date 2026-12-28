// Regresia: zberateľské rebríčky a pravdivé vysvetlenie limitov
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const html=(readFileSync(new URL("../index.html",import.meta.url),"utf8")+readFileSync(new URL("../lib/app.css",import.meta.url),"utf8"));
const social=readFileSync(new URL("../js/social.js",import.meta.url),"utf8");
const atlas=readFileSync(new URL("../js/atlas.js",import.meta.url),"utf8");
const worker=readFileSync(new URL("../server/worker.js",import.meta.url),"utf8");

assert.match(html,/id="atlasScope"/,"Atlas má prepínač rozsahu");
assert.match(html,/data-scope="region"/,"má krajský pohľad");
assert.match(html,/data-scope="sk"/,"má celoslovenský pohľad");
assert.match(atlas,/apiPost\("\/api\/atlasy", \{k: kraj\}\)/,"krajský Atlas sa pýta na kraj");
// v163+: menej rebríčkov – liga má 3 záložky, Atlas jeden vchod, tri počítadlá vysvetlené na jednom mieste
const tabs=(html.match(/id="lgTabs">(.*?)<\/div>/)||[])[1]||"";
assert.equal((tabs.match(/data-t=/g)||[]).length,3,"liga má 3 záložky (divízia, kamaráti, Slovensko)");
assert.doesNotMatch(tabs,/data-more/,"žiadne skryté záložky pod ⋯");
assert.doesNotMatch(html,/id="atlasQuick"/,"Atlas má jeden vchod");
assert.match(html,/id="scoreHelp"/,"vysvetlenie bodov, mávnutí a atlasových bodov");
assert.match(html,/Body za level sa sem nerátajú/,"okno Atlasu vysvetľuje, že nejde o body levelu");
assert.match(social,/100 započítaných mávnutí denne od jedného hráča/,"týždenná liga vysvetľuje limit na hráča");
assert.match(social,/nie 100 na celý kraj/,"denná liga odstraňuje nejasnosť");
assert.match(worker,/dd\.n < LEAGUE_DAY_LIMIT/,"zachovaná serverová ochrana ligy");
assert.match(worker,/r\.position<=20 AS leader/,"server vracia prvých 20 zberateľov");
console.log("✓ atlas: kraj/SR, všetky vrátené pozície a jasný limit na hráča");
