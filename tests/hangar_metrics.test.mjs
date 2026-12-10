import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFileSync} from "node:fs";
import vm from "node:vm";

const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
let instant=Date.parse("2026-12-10T22:59:59Z"), allowStorage=true;
const sent=[], local=new Map(), browser=vm.createContext({
  S:{view:"now"}, document:{hidden:false}, ROBOT:false, DEFAULT_PROXY:"https://preview.example",
  Date:class extends Date { constructor(...args){ super(...(args.length?args:[instant])); } },
  LS:{get:(k,d)=>local.has(k)?JSON.parse(local.get(k)):d,set:(k,v)=>{if(allowStorage)local.set(k,JSON.stringify(v))}},
  innerWidth:390,innerHeight:840,
  node:{getBoundingClientRect:()=>({top:11,bottom:40,left:10,right:90})},
  offscreen:{getBoundingClientRect:()=>({top:850,bottom:880,left:10,right:90})},
  fetch:async(url,opt)=>{
    assert.equal(url,"https://preview.example/api/ev");
    assert.equal(opt.method,"POST");
    const b=JSON.parse(opt.body);assert.deepEqual(Object.keys(b),["step"]);sent.push(b.step);
  }
});
const ui=read("js/ui.js").split("const JOURNAL_USE_KEYS=")[1].split('HOOKS.view.push(v=>useMark("v_"+v));')[0];
vm.runInContext("const JOURNAL_USE_KEYS="+ui,browser);
const run=code=>vm.runInContext(code,browser);
run("hangarUseExposure('hangar_first_empty');S.view='col';document.hidden=true;hangarUseExposure('hangar_first_empty');document.hidden=false;");
run("hangarUseResult('album');hangarUseClicked(node,'vaultShortcut',{isTrusted:false});hangarUseClicked(offscreen,'vaultShortcut',{isTrusted:true});hangarUseExposure('hangar_vault_open')");
assert.deepEqual(sent,[],"hidden, outside, unpaired, untrusted, invisible or invalid are ignored");
run("hangarUseExposure('hangar_first_empty');hangarUseExposure('hangar_first_owned');");
for(const kind of ["album","feature","vaultShortcut","vault"]){
  const cmd=`hangarUseClicked(node,'${kind}',{isTrusted:true});hangarUseResult('${kind}');`;
  run(cmd+cmd);
}
assert.deepEqual(sent,["u:hangar_first_empty","u:hangar_album_seen","u:hangar_album_detail","u:hangar_feature_seen","u:hangar_feature_detail","u:hangar_vault_entry_seen","u:hangar_vault_open","u:hangar_vault_cards_seen","u:hangar_vault_detail"]);
instant+=2000;run("hangarUseResult('album');hangarUseExposure('hangar_first_owned');");
assert.equal(sent.at(-1),"u:hangar_first_owned");
assert.equal(sent.length,10);
instant+=86400e3;allowStorage=false;
run("hangarUseExposure('hangar_first_owned');hangarUseClicked(node,'vaultShortcut',{isTrusted:true});hangarUseResult('vaultShortcut');");
assert.equal(sent.length,10,"cannot classify with storage disabled");
allowStorage=true;
run("S.view='col';hangarUseClicked(node,'premiumReveal',{isTrusted:true});hangarUseResult('premiumReveal');");
assert.equal(sent.length,10,"ordinary Hangár card opens don't affect the optional premium offer");
run("S.view='now';hangarUseClicked(node,'premiumReveal',{isTrusted:true});hangarUseResult('premiumReveal');hangarUseClicked(node,'pin',{isTrusted:true});hangarUseResult('pin');");
assert.deepEqual(sent.slice(-4),["u:hangar_reveal_offer","u:hangar_reveal_art","u:hangar_pin_seen","u:hangar_pin_saved"]);
console.log("✓ Hangár: súkromné denné udalosti, viditeľnosť, páry, bez opakovania");

const src=read("server/worker.js").replace('import { DurableObject } from "cloudflare:workers";',"class DurableObject{constructor(ctx,env){this.ctx=ctx;this.env=env}}");
const mod=await import("data:text/javascript;base64,"+Buffer.from(src).toString("base64"));
const db=new DatabaseSync(":memory:");
const sql={exec(q,...p){
  if(!p.length&&q.trim().split(";").filter(s=>s.trim()).length>1){db.exec(q);return{toArray:()=>[]}}
  const st=db.prepare(q);if(/^\s*(SELECT|WITH)\b/i.test(q))return{toArray:()=>st.all(...p)};
  st.run(...p);return{toArray:()=>[]};
}};
const cache=new Map(),sky=new mod.Sky({storage:{sql,get:async k=>cache.get(k),put:async(k,v)=>cache.set(k,v)}},{ADMIN_KEY:"fixture-key"});
const event=(step,extra)=>sky.fetch(new Request("https://example.test/api/ev",{
  method:"POST",headers:{"cf-connecting-ip":"192.0.2.1"},body:JSON.stringify({step,...extra}),
}));
const stats=key=>sky.fetch(new Request("https://example.test/api/stats",{headers:key?{"x-admin-key":key}:{}}));
assert.equal((await stats()).status,401);
const prior=await(await stats("fixture-key")).json();
assert.ok(prior.hangarUsage.every(r=>r.percent===null));
for(const step of sent)assert.equal((await event(step)).status,200);
await event("u:hangar_not_allowed",{type:"test_private_content",id:"test_not_saved"});
const result=await(await stats("fixture-key")).json();
assert.deepEqual(result.hangarUsage,[
  {metric:"firstEmpty",completed:1,eligible:2,percent:50},
  {metric:"albumDetail",completed:1,eligible:1,percent:100},
  {metric:"featureDetail",completed:1,eligible:1,percent:100},
  {metric:"vaultOpening",completed:1,eligible:1,percent:100},
  {metric:"vaultDetail",completed:1,eligible:1,percent:100},
  {metric:"premiumReveal",completed:1,eligible:1,percent:100},
  {metric:"pinSaved",completed:1,eligible:1,percent:100},
]);
assert.equal(result.days[0].ev_u_hangar_album_detail,1);
assert.deepEqual(result.hangarWindow,{start:sky.shiftDay(result.today,-29),end:result.today,days:30,firstObserved:result.today});
const earlier=sky.shiftDay(result.today,-10);
db.prepare("INSERT INTO funnel(day,step,n) VALUES(?,?,?)").run(earlier,"u:hangar_album_seen",3);
sky.archiveDays(Date.now());
const seven=await(await sky.fetch(new Request("https://example.test/api/stats",{method:"POST",headers:{"x-admin-key":"fixture-key"},body:JSON.stringify({range:7})}))).json();
const thirty=await(await stats("fixture-key")).json();
assert.equal(seven.hangarWindow.firstObserved,result.today);
assert.equal(seven.hangarUsage.find(r=>r.metric==="albumDetail").eligible,1);
assert.equal(thirty.hangarWindow.firstObserved,earlier);
assert.equal(thirty.hangarUsage.find(r=>r.metric==="albumDetail").eligible,4);
assert.equal(thirty.usage.find(r=>r.key==="hangar_album_seen").n,1,"legacy function totals remain on the 7-day window");
await event("u:hangar_vault_open",{type:"test_private_content",id:"test_not_saved"});
const next=await(await stats("fixture-key")).json();
assert.deepEqual(next.hangarUsage.find(r=>r.metric==="vaultOpening"),{metric:"vaultOpening",completed:2,eligible:1,percent:null});
assert.doesNotMatch(JSON.stringify(next),/test_private_content|test_not_saved|hangar_not_allowed/);
const rows=db.prepare("SELECT * FROM funnel ORDER BY step").all();
assert.equal(rows.length,15);
assert.ok(rows.every(r=>Object.keys(r).sort().join(",")==="day,n,step"));
const html=await(await mod.default.fetch(new Request("https://example.test/admin"),{})).text();
assert.match(html,/id="hangarUsage"/);
const js=await(await mod.default.fetch(new Request("https://example.test/admin.js"),{})).text();
new vm.Script(js);
const runCSV=vm.createContext({j:result});
vm.runInContext(js.slice(js.indexOf("const L="),js.indexOf("const table="))+
  'const NL="\\n";'+js.slice(js.indexOf("const cell="),js.indexOf("const csvFile="))+
  'globalThis.output=csvText(j);',runCSV);
assert.match(runCSV.output,/# Hangár \(dni zariadení, zvolené obdobie\)/);
assert.match(runCSV.output,/# Obdobie merania Hangára/);
assert.match(runCSV.output,/vaultOpening;[^;]+;1;1;100/);
assert.match(runCSV.output,/hangar_vault_entry_seen;1;Videná hlavná skratka Klenotnice/);
console.log("✓ Hangár: povolené udalosti, chránený súhrn s menovateľmi a CSV");
