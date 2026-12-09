// Denník 2027: výpravy (2 h / zmena miesta), opätovné stretnutie a štruktúra obrazovky.
import {readFileSync} from "node:fs";
import assert from "node:assert/strict";
const src=readFileSync(new URL("../js/journal.js",import.meta.url),"utf8");
const cut=(a,b)=>src.slice(src.indexOf(a),src.indexOf(b,src.indexOf(a)));
assert.ok(src.includes("JournalModel.filterTrips(complete,logMatch)"),"filter nesmie meniť hranice výprav");
// opätovné stretnutie: najviac raz za deň, nanajvýš 20 záznamov, bez bodov
const re=cut("function journalRemeet","ACH.push");
assert.ok(/SKD\.format\(new Date\(last\)\)===SKD\.format\(new Date\(\)\)/.test(re),"druhé stretnutie v ten istý deň sa nepočíta");
assert.ok(/slice\(-20\)/.test(re)&&!/COL\.pts/.test(re),"limit 20 a žiadne body");
for(const id of ["oldFriend","loyalPlane","onTheRoad"])assert.ok(src.includes(`grantAch("${id}")`)&&src.includes(`id:"${id}"`),id);
// štruktúra: pas, filtre, prúd; krajiny v paneli pasu, aerolinky v Hangári; žiadne sady v Denníku
const html=readFileSync(new URL("../index.html",import.meta.url),"utf8");
const view=html.slice(html.indexOf('<main id="v-journal"'),html.indexOf("</main>",html.indexOf('<main id="v-journal"')));
for(const id of ["logFilterToggle","logDiscover","logFilters","logFeed","journalRecent"])assert.ok(view.includes(`id="${id}"`),id);
assert.ok(!view.includes('id="b-wrapped-journal"')&&html.includes('id="b-wrapped-journal"'),"týždeň patrí do pasu a objavov");
assert.ok(!view.includes("data-journal=")&&!src.includes("setRows("),"Denník bez albumových záložiek a sád");
assert.ok(html.includes('id="passSheet"')&&html.includes('id="airlineSection"')&&!html.includes('id="b-wrapped"'),"pas v paneli, aerolinky v Hangári, týždeň len v Denníku");
const core=readFileSync(new URL("../js/core.js",import.meta.url),"utf8");
assert.ok(/oa:route\?\.origin\?\.iata_code/.test(core)&&/dlat:Math\.round/.test(core),"trasa a cieľ pre rekordy");
assert.ok(!/lat:S\.pos|lon:S\.pos/.test(core.slice(core.indexOf("function tryCatch"),core.indexOf("function tryCatch")+3000)),"žiadne súradnice hráča v stretnutí");
console.log("✓ Denník: výpravy, opätovné stretnutie, štruktúra a súkromie");
