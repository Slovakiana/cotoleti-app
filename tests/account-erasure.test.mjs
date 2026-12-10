import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";
const code=readFileSync(new URL("../js/ui.js",import.meta.url),"utf8");
const back=code.slice(code.indexOf("const FORGET_INTENTS="),code.indexOf('$("b-forget").onclick='));
const ctx=vm.createContext({STORAGE_JOURNAL:"ctl_storage_recovery",STORAGE_VERSION:"ctl_storage_version",PKEYS:["ctl_cid","ctl_tok","ctl_col","ctl_kpin","ctl_kid"]});
vm.runInContext(back,ctx);
const state={ctl_col:"current",ctl_cid:'"same"',ctl_tok:'"old-token"',ctl_storage_version:"v",ctl_storage_recovery:"protected",
  ctl_forget_intents:'{"other":"pending"}',ctl_reset_epoch:"7",ctl_kid:"true",ctl_kpin:"1234",ctl_night:"auto",
  "ctl_pA:ctl_cid":'"same"',"ctl_pA:ctl_col":"duplicate","ctl_pA:ctl_kpin":"1234","ctl_pB:ctl_cid":'"other"', "ctl_pB:ctl_col":"sibling",
  "ctl_pC:ctl_cid":'"same"',"ctl_pC:ctl_col":"alias",ctl_profs:"names",unrelated:"keep"};
const out=Object.fromEntries(ctx.forgetWrites(Object.keys(state),k=>state[k],"same","A",{A:"Owner",B:"Sibling",C:"Alias"}));
assert.deepEqual(out,{ctl_col:null,ctl_cid:null,ctl_tok:null,"ctl_pA:ctl_cid":null,"ctl_pA:ctl_col":null,
  "ctl_pC:ctl_cid":null,"ctl_pC:ctl_col":null,ctl_profs:'{"cur":"A","n":{"B":"Sibling"}}'});
const mismatch={...state,"ctl_pA:ctl_cid":'"another"', "ctl_pA:ctl_col":"another owner's saved collection"};
const plan=ctx.forgetWrites(Object.keys(mismatch),k=>mismatch[k],"same","A",{A:"Earlier owner",B:"Sibling",C:"Alias"});
assert.equal(plan.has("ctl_pA:ctl_col"),false);
assert.equal(plan.has("ctl_pA:ctl_cid"),false);
assert.equal(JSON.parse(plan.get("ctl_profs")).n.A,"Earlier owner");
assert.equal(Array.from(plan.keys()).at(-1),"ctl_cid");
console.log("✓ Výmaz zhodných lokálnych kópií bez súrodencov, iných žiadostí a generácie zariadení");
