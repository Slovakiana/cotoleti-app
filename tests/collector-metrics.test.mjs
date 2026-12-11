import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFileSync} from "node:fs";
import vm from "node:vm";

const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
let instant=Date.parse("2026-12-10T22:59:59Z"), allowStorage=true;
const sent=[], local=new Map(), browser=vm.createContext({
  S:{view:"now"}, document:{hidden:false}, ROBOT:false, DEFAULT_PROXY:"https://preview.example",
  Date:class extends Date { constructor(...args){ super(...(args.length?args:[instant])); } static now(){return instant} },
  LS:{get:(k,d)=>local.has(k)?JSON.parse(local.get(k)):d,set:(k,v)=>{if(allowStorage)local.set(k,JSON.stringify(v))}},
  IntersectionObserver:class{
    constructor(fn,opts){assert.equal(opts.threshold,.5);this.fn=fn}
    disconnect(){}
    observe(t){t.callback=this.fn}
  },
  fetch:async(url,opt)=>{
    assert.equal(url,"https://preview.example/api/ev");
    assert.equal(opt.method,"POST");
    const b=JSON.parse(opt.body);assert.deepEqual(Object.keys(b),["step"]);sent.push(b.step);
  }
});
const ui=read("js/ui.js").split("const JOURNAL_USE_KEYS=")[1].split('HOOKS.view.push(v=>useMark("v_"+v));')[0];
vm.runInContext("const JOURNAL_USE_KEYS="+ui,browser);
const run=code=>vm.runInContext(code,browser);
run("var earned=Date.now(); collectorUseRevealed(earned);collectorUseObtained(earned+1);collectorUseRevealed('fake');collectorUseFormCompleted();collectorUseHuntChosen();");
assert.equal(sent.length,0);
run("collectorUseObtained(earned);collectorUseObtained(earned);document.hidden=true;collectorUseRevealed(earned);collectorUseHuntOpportunity();collectorUseFormOpportunity();document.hidden=false;");
assert.deepEqual(sent,["u:collector_obtained"]);
run(`collectorUseRevealed(earned);collectorUseRevealed(earned);
  var formProbe={dataset:{collectorUse:"form"}},huntProbe={dataset:{collectorUse:"hunt"}};
  collectorUseObserve({querySelectorAll:()=>[formProbe,huntProbe],contains:t=>[formProbe,huntProbe].includes(t)});
  formProbe.callback([{target:formProbe,isIntersecting:true,intersectionRatio:.1}]);
  huntProbe.callback([{target:huntProbe,isIntersecting:false,intersectionRatio:1}]);
`);
assert.equal(sent.length,2,"partial and non-intersecting targets are not an opportunity");
run(`formProbe.callback([{target:formProbe,isIntersecting:true,intersectionRatio:.5}]); collectorUseFormCompleted();
  huntProbe.callback([{target:huntProbe,isIntersecting:true,intersectionRatio:.9}]); collectorUseHuntChosen();`);
assert.deepEqual(sent,["u:collector_obtained","u:collector_revealed","u:collector_form_seen","u:collector_form_completed","u:collector_hunt_seen","u:collector_hunt_chosen"]);
instant+=2000; // 00:00 in Bratislava; previous day even before UTC midnight.
run("collectorUseObtained(earned);collectorUseHuntChosen();collectorUseFormCompleted();collectorUseRevealed(earned);collectorUseRevealed(earned);");
assert.deepEqual(sent.slice(-1),["u:collector_delayed_open"]);
assert.equal(sent.length,7);
run("collectorUseObtained(Date.now());collectorUseRevealed(earned);");
assert.equal(sent.length,8,"a delayed open never converts today's unrelated reward");
instant+=86400e3;allowStorage=false;
run("collectorUseObtained(Date.now());collectorUseRevealed(earned);collectorUseHuntOpportunity();collectorUseFormOpportunity();");
assert.equal(sent.length,8,"cannot classify with storage disabled");
console.log("✓ Zberateľské cesty: rovnaký miestny deň, neskoršie odhalenia oddelene, bez identifikátorov");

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
assert.ok(prior.collectorUsage.every(r=>r.percent===null));
for(const step of sent)assert.equal((await event(step)).status,200);
await event("u:collector_unknown",{type:"test_private_content",id:"test_not_saved"});
const result=await(await stats("fixture-key")).json();
assert.deepEqual(result.collectorUsage,[
  {metric:"sameDayReveal",completed:1,eligible:2,percent:50},
  {metric:"delayedReveal",completed:1,eligible:null,percent:null},
  {metric:"huntChosen",completed:1,eligible:1,percent:100},
  {metric:"formCompleted",completed:1,eligible:1,percent:100},
]);
assert.equal(result.days[0].ev_u_collector_revealed,1);
assert.deepEqual(result.collectorWindow,{start:sky.shiftDay(result.today,-29),end:result.today,days:30,firstObserved:result.today});
const earlier=sky.shiftDay(result.today,-10);
db.prepare("INSERT INTO funnel(day,step,n) VALUES(?,?,?)").run(earlier,"u:collector_obtained",3);
sky.archiveDays(Date.now());
const seven=await(await sky.fetch(new Request("https://example.test/api/stats",{method:"POST",headers:{"x-admin-key":"fixture-key"},body:JSON.stringify({range:7})}))).json();
const thirty=await(await stats("fixture-key")).json();
assert.equal(seven.collectorUsage[0].eligible,2);
assert.equal(thirty.collectorUsage[0].eligible,5);
assert.equal(thirty.collectorWindow.firstObserved,earlier);
assert.equal(thirty.usage.find(r=>r.key==="collector_obtained").n,2,"legacy function totals remain on the 7-day window");
await event("u:collector_form_completed",{type:"test_private_content",id:"test_not_saved"});
const next=await(await stats("fixture-key")).json();
assert.deepEqual(next.collectorUsage.find(r=>r.metric==="formCompleted"),{metric:"formCompleted",completed:2,eligible:1,percent:null});
assert.doesNotMatch(JSON.stringify(next),/test_private_content|test_not_saved|collector_unknown/);
const html=await(await mod.default.fetch(new Request("https://example.test/admin"),{})).text();
assert.match(html,/id="collectorUsage"/);
const js=await(await mod.default.fetch(new Request("https://example.test/admin.js"),{})).text();
new vm.Script(js);
const runCSV=vm.createContext({j:result});
vm.runInContext(js.slice(js.indexOf("const L="),js.indexOf("const table="))+
  'const NL="\\n";'+js.slice(js.indexOf("const cell="),js.indexOf("const csvFile="))+
  'globalThis.output=csvText(j);',runCSV);
assert.ok(runCSV.output.includes("# Zberateľské cesty (dni zariadení, zvolené obdobie)"));
assert.match(runCSV.output,/sameDayReveal;[^;]+;1;2;50/);
assert.match(runCSV.output,/delayedReveal;[^;]+;1;;/);
assert.match(runCSV.output,/collector_form_seen;1;Videná príležitosť na formu/);
console.log("✓ Zberateľské cesty: chránený súhrn s menovateľmi, vybraným rozsahom a CSV");
