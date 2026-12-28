// Prosba o zdieľanie (v243)
import {readFileSync} from "node:fs";
import assert from "node:assert/strict";
import vm from "node:vm";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8"),src=read("js/zdielaj.js"),html=read("index.html");
assert.ok(html.indexOf("js/kariera.js")<html.indexOf("js/zdielaj.js")&&html.includes('id="askM"')&&read("sw.js").includes('"js/zdielaj.js"'));
const store={ctl_onb:1},ctx={store,kid:false,days:3,COL:{n:10,types:{}},ROBOT:true,I18N:{lang:"cs"},PID:"a".repeat(16),$:()=>({}),LS:{get:(k,d)=>k in store?store[k]:d,set:(k,v)=>store[k]=v}};
vm.createContext(ctx);vm.runInContext("const KID=()=>kid;const careerDays=()=>days;"+src+";Object.assign(this,{shareAskDue,shareAskLink})",ctx);
const D=864e5,now=Date.now();
assert.equal(ctx.shareAskDue(),true);
ctx.kid=true;assert.equal(ctx.shareAskDue(),false,"Detský režim");ctx.kid=false;
ctx.COL.n=9;assert.equal(ctx.shareAskDue(),false);ctx.COL.n=10;ctx.days=2;assert.equal(ctx.shareAskDue(),false,"málo dní");ctx.days=3;
store.ctl_shareAsk={n:1,t:now-6*D};assert.equal(ctx.shareAskDue(),false);store.ctl_shareAsk={n:1,t:now-8*D};assert.equal(ctx.shareAskDue(),true,"druhýkrát o týždeň");
store.ctl_shareAsk={n:2,t:now-99*D};assert.equal(ctx.shareAskDue(),false,"najviac dvakrát");store.ctl_shareAsk={n:1,t:now-99*D,done:1};assert.equal(ctx.shareAskDue(),false,"po zdieľaní už nie");
assert.equal(ctx.shareAskLink(),"https://cotoleti.app/z?r="+"a".repeat(16)+"&l=cs");
assert.ok(!/townOf|S\.pos|nick\(|ctl_nick/.test(src),"na obrázku nie je miesto ani meno");
console.log("✓ v243: prosba o zdieľanie");
