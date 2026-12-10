import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";
const code=readFileSync(new URL("../js/ui.js",import.meta.url),"utf8");
const back=code.slice(code.indexOf("function forgetWrites("),code.indexOf('$("b-forget").onclick='));
const ctx=vm.createContext({STORAGE_JOURNAL:"ctl_storage_recovery",STORAGE_VERSION:"ctl_storage_version"});
vm.runInContext(back,ctx);
const state={ctl_col:"current",ctl_cid:'"same"',ctl_storage_version:"v",ctl_storage_recovery:"protected",
  "ctl_pA:ctl_cid":'"same"',"ctl_pA:ctl_col":"duplicate","ctl_pB:ctl_cid":'"other"', "ctl_pB:ctl_col":"sibling",
  "ctl_pC:ctl_cid":'"same"',"ctl_pC:ctl_col":"alias",ctl_profs:"names",unrelated:"keep"};
const out=Object.fromEntries(ctx.forgetWrites(Object.keys(state),k=>state[k],"same","A",{A:"Owner",B:"Sibling",C:"Alias"}));
assert.deepEqual(out,{ctl_col:null,ctl_cid:null,"ctl_pA:ctl_cid":null,"ctl_pA:ctl_col":null,
  "ctl_pC:ctl_cid":null,"ctl_pC:ctl_col":null,ctl_profs:'{"cur":"A","n":{"B":"Sibling"}}'});
console.log("✓ Zmazanie lokálnych kópií rovnakého účtu bez zásahu do rodinných profilov");
