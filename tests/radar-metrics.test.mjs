import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFileSync} from "node:fs";
import vm from "node:vm";

const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
const steps=[], saved=new Map();
let clientTime=Date.parse("2026-12-09T22:59:59Z"), allowStorage=true;
const browser=vm.createContext({
  S:{view:"now"},document:{hidden:false},ROBOT:false,DEFAULT_PROXY:"https://preview.example",
  Date:class extends Date{constructor(...a){super(...(a.length?a:[clientTime]))}},
  LS:{get:(k,d)=>saved.has(k)?JSON.parse(saved.get(k)):d,set:(k,v)=>{if(allowStorage)saved.set(k,JSON.stringify(v))}},
  fetch:async(url,opt)=>{
    assert.equal(url,"https://preview.example/api/ev");
    assert.equal(opt.method,"POST");
    const body=JSON.parse(opt.body);
    assert.deepEqual(Object.keys(body),["step"]);
    steps.push(body.step);
  }
});
const client=read("js/ui.js").split("const JOURNAL_USE_KEYS=")[1].split('HOOKS.view.push(v=>useMark("v_"+v));')[0];
vm.runInContext("const JOURNAL_USE_KEYS="+client,browser);
const go=code=>vm.runInContext(code,browser);
go("radarUseView('ready',true); radarUseAttempt(); radarUseOutcome('verified','2026-12-09')");
assert.deepEqual(steps,[],"úvod ešte nie je viditeľná Obloha");
go("LS.set('ctl_onb',1); S.view='col'; radarUseView('ready',true); S.view='now'; document.hidden=true; radarUseView('ready',true); radarUseAttempt();");
assert.equal(steps.length,0);
go("document.hidden=false; radarUseView('gps',false); radarUseView('city',true); radarUseView('quiet',false); globalThis.original=radarUseAttempt(); radarUseOutcome('gps',original)");
assert.deepEqual(steps,["u:radar_first_gps","u:radar_attempt","u:radar_result_gps"]);
go("radarUseView('ready',true); radarUseView('ready',true); let second=radarUseAttempt(); radarUseOutcome('verified',second); radarUseOutcome('verified',second); radarUseOutcome('raw data',second);");
assert.deepEqual(steps.slice(3),["u:radar_opportunity","u:radar_attempt_after_opportunity","u:radar_result_verified"]);
clientTime+=2000;
go("radarUseOutcome('verified',original); radarUseAttempt(); radarUseOutcome('verified',original); radarUseView('quiet',false); radarUseView('stale',false); radarUseOutcome('verified','');");
assert.deepEqual(steps.slice(6),["u:radar_attempt","u:radar_first_quiet"]);
clientTime+=86400e3;
allowStorage=false;
go("radarUseView('ready',true); radarUseOutcome('verified',radarUseAttempt())");
assert.equal(steps.length,8,"bez lokálneho súčtu nič neposielame");
allowStorage=true;
go("ROBOT=true; radarUseView('ready',true); radarUseAttempt(); ROBOT=false;");
assert.equal(steps.length,8);

const src=read("server/worker.js").replace('import { DurableObject } from "cloudflare:workers";',"class DurableObject{constructor(ctx,env){this.ctx=ctx;this.env=env}}");
const mod=await import("data:text/javascript;base64,"+Buffer.from(src).toString("base64"));
const db=new DatabaseSync(":memory:");
const sql={exec(q,...p){
  if(!p.length&&q.trim().split(";").filter(s=>s.trim()).length>1){db.exec(q);return {toArray:()=>[]}}
  const st=db.prepare(q);
  if(/^\s*(SELECT|WITH)\b/i.test(q))return {toArray:()=>st.all(...p)};
  st.run(...p);
  return {toArray:()=>[]};
}};
const cache=new Map();
const sky=new mod.Sky({storage:{sql,get:async k=>cache.get(k),put:async(k,v)=>cache.set(k,v)}},{ADMIN_KEY:"fixture-key"});
const post=(step,extra)=>sky.fetch(new Request("https://example.test/api/ev",{method:"POST",
  headers:{"cf-connecting-ip":"192.0.2.1"},body:JSON.stringify({step,...extra})}));
const stats=key=>sky.fetch(new Request("https://example.test/api/stats",{headers:key?{"x-admin-key":key}:{}}));
assert.equal((await stats()).status,401);
const before=await (await stats("fixture-key")).json();
assert.equal(before.radarUsage.find(r=>r.metric==="attempt_after_opportunity").percent,null);
for(const step of steps)assert.equal((await post(step)).status,200);
await post("u:radar_first_unknown",{aircraft:"TEST-PRIVATE-CONTENT",lat:49.023,t:1234,id:"test-not-saved"});
await post("u:radar_result_low",{aircraft:"TEST-PRIVATE-CONTENT",lat:49.023,t:1234,id:"test-not-saved"});
const rows=db.prepare("SELECT * FROM funnel ORDER BY step").all();
assert.equal(rows.length,8);
assert.ok(rows.every(r=>Object.keys(r).sort().join(",")==="day,n,step"));
const j=await (await stats("fixture-key")).json();
const get=metric=>j.radarUsage.find(r=>r.metric===metric);
assert.deepEqual(get("first_gps"),{metric:"first_gps",completed:1,eligible:2,percent:50});
assert.deepEqual(get("first_quiet"),{metric:"first_quiet",completed:1,eligible:2,percent:50});
assert.deepEqual(get("attempt_after_opportunity"),{metric:"attempt_after_opportunity",completed:1,eligible:1,percent:100});
assert.deepEqual(get("result_verified"),{metric:"result_verified",completed:1,eligible:2,percent:50});
assert.deepEqual(get("result_low"),{metric:"result_low",completed:1,eligible:2,percent:50});
assert.equal(j.days[0].ev_u_radar_result_verified,1);
assert.doesNotMatch(JSON.stringify(j),/TEST-PRIVATE-CONTENT|test-not-saved|radar_first_unknown/);
await post("u:radar_attempt_after_opportunity");
const skew=await (await stats("fixture-key")).json();
assert.equal(skew.radarUsage.find(r=>r.metric==="attempt_after_opportunity").percent,null);
const adminHTML=await (await mod.default.fetch(new Request("https://example.test/admin"),{})).text();
assert.match(adminHTML,/id="radarUsage"/);
const adminScript=await (await mod.default.fetch(new Request("https://example.test/admin.js"),{})).text();
new vm.Script(adminScript);
const csvContext=vm.createContext({j});
vm.runInContext(adminScript.slice(adminScript.indexOf("const L="),adminScript.indexOf("const table="))+
  'const NL="\\n";'+adminScript.slice(adminScript.indexOf("const cell="),adminScript.indexOf("const csvFile="))+
  'globalThis.exported = csvText(j);',csvContext);
assert.match(csvContext.exported,/# Obloha \(dni zariadení, 7 dní\)/);
assert.match(csvContext.exported,/attempt_after_opportunity;Pokus po zobrazení vhodného letu \/ dni s príležitosťou;1;1;100/);
assert.match(csvContext.exported,/ev_u_radar_result_verified/);
console.log("✓ Obloha: prvý stav, denné páry, výsledky, minimum údajov a dashboard / CSV");
