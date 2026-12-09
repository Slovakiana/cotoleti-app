import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFileSync} from "node:fs";
import vm from "node:vm";

const read = p => readFileSync(new URL("../" + p, import.meta.url), "utf8");
const steps = [];
const saved = new Map();
let clientTime = Date.parse("2026-12-09T22:59:59Z"), allowStorage = true;
const browser = vm.createContext({
  S: {view:"journal"}, document: {hidden:false}, ROBOT:false, DEFAULT_PROXY:"https://preview.example",
  Date: class extends Date { constructor(...args){ super(...(args.length ? args : [clientTime])); } },
  LS: {get:(k,d)=>saved.has(k)?JSON.parse(saved.get(k)):d, set:(k,v)=>{if(allowStorage)saved.set(k,JSON.stringify(v))}},
  fetch: async (url,opt) => {
    assert.equal(url,"https://preview.example/api/ev");
    assert.equal(opt.method,"POST");
    assert.equal(opt.keepalive,true);
    const message = JSON.parse(opt.body);
    assert.deepEqual(Object.keys(message),["step"],"only the allowed slot may leave the device");
    steps.push(message.step);
  },
});
const client = read("js/ui.js").split("const JOURNAL_USE_KEYS=")[1].split('HOOKS.view.push(v=>useMark("v_"+v));')[0];
vm.runInContext("const JOURNAL_USE_KEYS=" + client, browser);
const go = code => vm.runInContext(code,browser);
go("S.view='now'; journalUseView(false); journalUsePassSeen(); S.view='journal'; document.hidden=true; journalUseView(false); journalUsePassSeen(); journalUsePreviewReady(); journalUseMapFailure();");
assert.equal(steps.length,0,"hidden Journal and views outside Journal are not exposures");
go("document.hidden=false; journalUseView(null); journalUseEntryFromList(); journalUsePassFromShortcut();");
assert.equal(steps.length,0,"empty input and unpaired actions do not count");
go("journalUseView(false); journalUseView(false); journalUseEntryFromList(); journalUsePassFromShortcut();");
assert.deepEqual(steps,["u:journal_first_empty"]);
go(`
  journalUseView(true); journalUseView(true); journalUseEntryFromList(); journalUseEntryFromList();
  journalUsePassSeen(); journalUsePassSeen(); journalUsePassFromShortcut(); journalUsePassFromShortcut();
  journalUsePreviewReady(); journalUsePreviewReady(); journalUseMapFailure(); journalUseMapFailure();
`);
assert.deepEqual(steps,["u:journal_first_empty","u:journal_history_seen","u:journal_list_entry","u:journal_pass_seen","u:journal_pass_open","u:journal_preview_ready","u:journal_map_failed"],"history later that day starts a pair without reclassifying the first visit");
clientTime += 2000; // the device day changes in Bratislava even though UTC has not reached midnight
go("journalUseEntryFromList(); journalUsePassFromShortcut();");
assert.equal(steps.length,7,"yesterday's views do not qualify today's actions");
go("journalUseView(true); journalUseView(false); journalUseEntryFromList();");
assert.deepEqual(steps.slice(7),["u:journal_first_filled","u:journal_history_seen","u:journal_list_entry"]);
clientTime += 86400e3;
allowStorage = false;
go("journalUseView(true); journalUsePassSeen(); journalUsePreviewReady();");
assert.equal(steps.length,10,"without local dedup storage no journal event is sent");
allowStorage = true;
go("ROBOT=true; journalUseView(true); journalUsePassSeen(); ROBOT=false;");
assert.equal(steps.length,10,"automated user agent is suppressed");
console.log("✓ Denník: prvá návšteva, lokálne páry, viditeľnosť, nový deň a minimálne telo");

const src = read("server/worker.js")
  .replace('import { DurableObject } from "cloudflare:workers";', "class DurableObject{constructor(ctx,env){this.ctx=ctx;this.env=env}}");
const mod = await import("data:text/javascript;base64," + Buffer.from(src).toString("base64"));
const db = new DatabaseSync(":memory:");
const sql = {exec(q, ...p) {
  if (!p.length && q.trim().split(";").filter(s=>s.trim()).length > 1) { db.exec(q); return {toArray:()=>[]}; }
  const st = db.prepare(q);
  if (/^\s*(SELECT|WITH)\b/i.test(q)) return {toArray:()=>st.all(...p)};
  st.run(...p);
  return {toArray:()=>[]};
}};
const cache = new Map();
const sky = new mod.Sky({storage:{sql, get:async k=>cache.get(k), put:async(k,v)=>cache.set(k,v)}},{ADMIN_KEY:"fixture-key"});
const post = (step,extra) => sky.fetch(new Request("https://example.test/api/ev",{
  method:"POST", headers:{"cf-connecting-ip":"192.0.2.1"}, body:JSON.stringify({step,...extra}),
}));
const stats = key => sky.fetch(new Request("https://example.test/api/stats",{headers:key?{"x-admin-key":key}:{}}));
assert.equal((await stats()).status,401);
const before = await (await stats("fixture-key")).json();
assert.equal(before.journal.find(r=>r.metric==="entryFromList").percent,null);
for (const step of steps) assert.equal((await post(step)).status,200);
await post("u:journal_unknown",{aircraft:"TEST-PRIVATE-CONTENT",lat:49.023,t:1234,id:"test-not-saved"});
await post("u:journal_map_failed",{aircraft:"TEST-PRIVATE-CONTENT",lat:49.023,t:1234,id:"test-not-saved"});
const rows = db.prepare("SELECT * FROM funnel ORDER BY step").all();
assert.equal(rows.length,8);
assert.ok(rows.every(r=>Object.keys(r).sort().join(",")==="day,n,step"));
const j = await (await stats("fixture-key")).json();
assert.deepEqual(j.journal,[
  {metric:"firstEmpty",completed:1,eligible:2,percent:50},
  {metric:"entryFromList",completed:2,eligible:2,percent:100},
  {metric:"passFromShortcut",completed:1,eligible:1,percent:100},
  {metric:"previewReady",completed:1,eligible:null,percent:null},
  {metric:"mapFailed",completed:2,eligible:null,percent:null},
]);
assert.equal(j.days[0].ev_u_journal_history_seen,2);
assert.equal(j.usage.find(x=>x.key==="journal_first_empty").n,1);
assert.doesNotMatch(JSON.stringify(j), /TEST-PRIVATE-CONTENT|test-not-saved|journal_unknown/);
// A failed exposure request can skew the aggregate; keep the counts but suppress that rate.
await post("u:journal_pass_open");
const skew = await (await stats("fixture-key")).json();
assert.deepEqual(skew.journal.find(r=>r.metric==="passFromShortcut"),{metric:"passFromShortcut",completed:2,eligible:1,percent:null});
console.log("✓ Denník: povolené udalosti, chránený súhrn a pomer len pri použiteľnom menovateli");

const adminHTML=await (await mod.default.fetch(new Request("https://example.test/admin"),{})).text();
assert.match(adminHTML,/id="journalMetrics"/);
const adminScript=await (await mod.default.fetch(new Request("https://example.test/admin.js"),{})).text();
new vm.Script(adminScript);
const csvContext=vm.createContext({j});
vm.runInContext(adminScript.slice(adminScript.indexOf("const L="),adminScript.indexOf("const table="))+
  'const NL="\\n";'+adminScript.slice(adminScript.indexOf("const cell="),adminScript.indexOf("const csvFile="))+
  'globalThis.exported = csvText(j);',csvContext);
assert.match(csvContext.exported,/# Denník \(dni zariadení, 7 dní\)/);
assert.match(csvContext.exported,/firstEmpty;Prvé otvorenie bez záznamov \/ všetky klasifikované;1;2;50/);
assert.match(csvContext.exported,/ev_u_journal_first_empty/);
console.log("✓ Denník: CSV obsahuje surové denné počty aj vysvetlené zlomky");
