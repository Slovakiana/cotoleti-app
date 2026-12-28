// Herný audit 2027: korisť, Album tvojho neba, gesto, hádanka, pohľadnice, výprava, rituály.
import {readFileSync} from "node:fs";
import assert from "node:assert/strict";
import vm from "node:vm";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
const src=read("js/game.js"),html=read("index.html"),sw=read("sw.js"),worker=read("server/worker.js"),cards=read("js/cards.js");
assert.ok(html.indexOf("js/game.js")>html.indexOf("js/moment.js")&&html.indexOf("js/game.js")<html.indexOf("js/main.js"),"poradie skriptov");
assert.ok(sw.includes('"js/game.js"'),"offline");
assert.ok(/"game", "rocnik", "sampion", "kariera", "ciel", "zdielaj", "spolu", "vysledky", "livemap", "start", "avgeek", "main"\]/.test(worker),"hlásenie chýb pozná game.js");
for(const id of ["postcardM","postcardClose","journalPostcards"])assert.ok(html.includes(`id="${id}"`),id);
assert.match(html,/id="postcardM" role="dialog" aria-modal="true" aria-label=/);
for(const a of ["skymaster","eagle","walk1","walkweek"])assert.ok(src.includes(`grantAch("${a}")`)&&src.includes(`id:"${a}"`),a);
assert.ok(src.includes('grantAch("postman",{quiet:true})')&&src.includes('id:"postman"'),"pohľadnice pripíšu odznak potichu");
assert.ok(cards.includes("cardGuessScene(root,k,r,"),"hádanka pred odhalením novej kartičky");
assert.ok(worker.includes('b.kind === "post"')&&worker.includes('b.kind === "soon"'),"server: pohľadnica a Upozorni ma");
assert.ok(worker.includes("configured === -1"),"misia podľa veľkosti komunity");
// týždeň výprav začína v pondelok
const i=src.indexOf("function gameWeek"),j=src.indexOf("\n",i);const ctx={dayKey:()=>"2026-11-29"};vm.createContext(ctx);
vm.runInContext("const gameDay=()=>dayKey();"+src.slice(i,j)+";this.w=gameWeek();",ctx);
assert.equal(ctx.w,"2026-11-23","nedeľa patrí k týždňu od pondelka");
console.log("✓ hra: korisť, album, gesto, hádanka, pohľadnice, výprava, Upozorni ma");
