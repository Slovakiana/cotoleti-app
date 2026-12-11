// QA-03: funkcie závislé od dátumu – edície v decembri, Santa 24. 12., adventný kalendár, Silvester a prelom týždňa.
// Spustenie: node tests/dates.test.mjs
import {readFileSync, writeFileSync, mkdtempSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import vm from "node:vm";
import {DatabaseSync} from "node:sqlite";
import assert from "node:assert/strict";

const raw = readFileSync(new URL("../server/worker.js", import.meta.url), "utf8");
const src = raw.replace('import { DurableObject } from "cloudflare:workers";', "class DurableObject{constructor(ctx,env){this.ctx=ctx;this.env=env}}") + "\nexport {EVENTS, eventEditionAt};";
const dir = mkdtempSync(join(tmpdir(), "ctl-")), file = join(dir, "w.mjs");
writeFileSync(file, src);
const {EVENTS, Sky, eventEditionAt} = await import(file);

const configuredWindows = event => event.windows || [[event.from,event.to]];
const active = iso => eventEditionAt(Date.parse(iso))?.id;
// edície v kľúčové dni (čas v UTC = SR − 1 h)
const expect = {
  "2026-11-29T10:00:00Z": "advent2026", "2026-12-06T10:00:00Z": "mikulas2026", "2026-12-13T10:00:00Z": "lucia2026",
  "2026-12-21T10:00:00Z": "zslnovrat2026", "2026-12-24T16:00:00Z": "vianoce2026", "2026-12-31T21:00:00Z": "silvester2026",
};
for (const [iso, id] of Object.entries(expect)) assert.equal(active(iso),id, `${iso}: čakal som edíciu ${id}`);
assert.equal(new Set(EVENTS.map(e=>e.id)).size,EVENTS.length,"Každé vydanie má práve jeden kľúč");
for (const event of EVENTS) {
  let prev=-Infinity;
  for (const [start,end] of configuredWindows(event)) {
    assert.match(start,/Z$/); assert.match(end,/Z$/);
    const from=Date.parse(start), to=Date.parse(end);
    assert.ok(prev<=from && from<to,"platné, usporiadané a neprekrývajúce sa okná "+event.id);
    prev=to;
  }
}
console.log("✓ edície v decembri (Advent, Mikuláš, Lucia, slnovrat, Vianoce, Silvester)");

// Kalendár sa nemení a obe rozhrania používajú zhodné UTC hranice.
const cardSrc = readFileSync(new URL("../js/cards.js", import.meta.url), "utf8");
const vmEnv = vm.createContext({});
const client = vm.runInContext(cardSrc.slice(cardSrc.indexOf("const EDS="),cardSrc.indexOf("function edCountdown("))+";({EDS, editionWindowState, edNext, editionTimingLabel})",vmEnv);
for (const event of EVENTS) {
  const match=client.EDS.find(e=>e[0]===event.id);
  assert.ok(match, event.id);
  const windows=configuredWindows(event);
  assert.equal(JSON.stringify(match[6]||[[match[4],match[5]]]),JSON.stringify(windows));
  for (const [start,end] of windows) {
    const from=Date.parse(start),to=Date.parse(end);
    assert.equal(eventEditionAt(from,[event])?.id,event.id);
    assert.equal(client.editionWindowState(match,from).phase,"live");
    if (!windows.some(([next])=>Date.parse(next)===to)) {
      assert.equal(eventEditionAt(to,[event]),null);
      assert.notEqual(client.editionWindowState(match,to).phase,"live");
    }
  }
  assert.equal(client.editionWindowState(match,Date.parse(windows.at(-1)[1])).phase,"ended");
}
const syntheticWindows=[
  ["2027-03-28T07:00:00Z","2027-03-28T08:00:00Z"],
  ["2027-03-28T16:00:00Z","2027-03-28T17:00:00Z"],
];
const fixture={id:"synthetic",n:"Skúšobná edícia",windows:syntheticWindows};
const display=["synthetic","✦","Skúšobná edícia","skúška",null,null,syntheticWindows];
const later=["other","✦","Iná edícia","skúška","2027-03-28T13:00:00Z","2027-03-28T14:00:00Z"];
const [firstStart,firstEnd]=syntheticWindows[0].map(Date.parse),[lastStart,lastEnd]=syntheticWindows[1].map(Date.parse);
for (const [t,phase] of [
  [firstStart-1,"upcoming"],[firstStart,"live"],[firstEnd-1,"live"],[firstEnd,"between"],
  [lastStart-1,"between"],[lastStart,"live"],[lastEnd-1,"live"],[lastEnd,"ended"],
]) {
  const on=eventEditionAt(t,[fixture]);
  assert.equal(on,phase==="live"?fixture:null);
  assert.equal(client.editionWindowState(display,t).phase,phase);
}
assert.equal(client.editionWindowState(display,firstEnd).next,lastStart);
assert.equal(client.edNext(firstEnd,[display,later]),later);
assert.equal(client.edNext(lastStart,[display,later]),display);
assert.equal(client.edNext(lastEnd,[display,later]),null);
assert.match(client.editionTimingLabel(display),/09:00.*18:00.*čas na Slovensku/); // letný čas

// Jeden hráč cez dve neprekrývajúce sa okná dostane rovnaký kľúč aj číslo.
const edDb=new DatabaseSync(":memory:");
edDb.exec("CREATE TABLE edcatch(ev TEXT, id TEXT, no INTEGER, type TEXT, t INTEGER, PRIMARY KEY(ev,id))");
const edStore={
  row(query,...params){return edDb.prepare(query).get(...params)},
  sql:{exec(query,...params){return edDb.prepare(query).run(...params)}}
};
const issue=(at,person,type)=>{const event=eventEditionAt(at,[fixture]);return event&&Sky.prototype.awardEdition.call(edStore,event,person,type,at)};
assert.deepEqual(issue(firstStart,"a","A320"),{id:"synthetic",n:"Skúšobná edícia",no:1});
assert.equal(issue(firstEnd,"b","A320"),null);
assert.deepEqual(issue(lastStart,"a","B738"),{id:"synthetic",n:"Skúšobná edícia",no:1});
assert.equal(issue(lastStart,"b","B738").no,2);
assert.equal(edDb.prepare("SELECT COUNT(*) AS n FROM edcatch").get().n,2);
assert.equal(edDb.prepare("SELECT type FROM edcatch WHERE id=?").get("a").type,"A320");
edDb.close();
console.log("✓ dve UTC okná, medzera, slovenský letný čas a rovnaké číslo edície pre rovnakého hráča");


// adventný kalendár a Santa v appke pri posunutom dátume
const santa = readFileSync(new URL("../js/santa.js", import.meta.url), "utf8");
const adventSrc = santa.slice(santa.indexOf("function adventOn"), santa.indexOf("function renderAdvent"));
for (const [day, on, n] of [["2026-11-30", false, 30], ["2026-12-01", true, 1], ["2026-12-24", true, 24], ["2026-12-25", false, 25]]) {
  const ctx = vm.createContext({dayKey: () => day, location: {hash: ""}});
  vm.runInContext(adventSrc, ctx);
  assert.equal(ctx.adventOn(), on, "advent " + day);
  if (on) assert.equal(ctx.adventDay(), n);
}
assert.equal((santa.match(/ADVENT_FACTS=\[/g) || []).length, 1);
const facts = vm.runInContext(santa.slice(santa.indexOf("const ADVENT_FACTS="), santa.indexOf("function adventOn")) + ";ADVENT_FACTS", vm.createContext({}));
assert.equal(facts.length, 24, "24 okienok, 24 zaujímavostí");
console.log("✓ adventný kalendár 1.–24. 12. (mimo decembra skrytý)");

// prelom týždňa: pondelok 00:00 v Bratislave
const P = Sky.prototype, week = iso => P.week.call(P, Date.parse(iso));
assert.equal(week("2026-12-27T22:59:00Z"), "2026-12-21", "nedeľa 23:59 v SR patrí do starého týždňa");
assert.equal(week("2026-12-27T23:01:00Z"), "2026-12-28", "pondelok 00:01 v SR je nový týždeň");
assert.equal(week("2027-01-03T20:00:00Z"), "2026-12-28", "týždeň cez Silvester");
console.log("✓ prelom týždňa o polnoci v Bratislave");
