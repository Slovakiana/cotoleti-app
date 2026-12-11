import {readFileSync} from "node:fs";
import assert from "node:assert/strict";
import vm from "node:vm";

const src=readFileSync(new URL("../js/journal-share.js",import.meta.url),"utf8");

function fixture({native=true,rejectShare=null,png=true,decode=null}={}){
  const events=[];
  class Element{
    constructor(){this.style={};this.handlers={};this.isConnected=true;this.open=false;}
    setAttribute(k,v){this[k]=v}
    removeAttribute(k){delete this[k]}
    showModal(){this.open=true;events.push(["modal"])}
    close(){this.open=false;this.fire("close")}
    focus(){events.push(["focus",this.key])}
    addEventListener(name,fn){this.handlers[name]=fn}
    fire(name,e={target:this}){return this.handlers[name]?.(e)}
  }
  const make=key=>Object.assign(new Element(),{key});
  const el=make("dialog"),title=make("title"),img=Object.assign(make("image"),{decode:()=>decode||Promise.resolve()}),
    status=make("status"),share=make("share"),save=make("save"),close=make("close"),trigger=make("trigger");
  const selectors={"img":img,"h2":title,'[role="status"]':status,"[data-log-share-file]":share,
    "[data-log-save-file]":save,"[data-log-share-close]":close};
  el.querySelector=s=>selectors[s];
  const canvas={
    getContext:()=>new Proxy({},{
      get(_,key){
        if(key==="createLinearGradient")return ()=>({addColorStop(){}});
        if(key==="fillText")return value=>events.push(["paint",value]);
        return ()=>{};
      }
    }),
    toBlob(fn,mime){assert.equal(mime,"image/png");queueMicrotask(()=>fn(png?{size:1024,type:"image/png"}:null))}
  };
  const ctx=vm.createContext({
    document:{activeElement:trigger,body:{append:node=>assert.equal(node,el)},
      createElement:tag=>tag==="dialog"?el:canvas},
    navigator:{canShare:payload=>native&&payload.files[0]?.type==="image/png",
      share:async d=>{events.push(["native share",d]);if(rejectShare)throw rejectShare}},
    URL:{createObjectURL:blob=>{assert.equal(blob.type,"image/png");return "blob:local-picture"},
      revokeObjectURL:url=>events.push(["revoke",url])},
    File:class{constructor(parts,name,options){Object.assign(this,{parts,name,type:options.type})}},
    journalUsePreviewReady:()=>events.push(["preview ready"])
  });
  vm.runInContext(src+"\nthis.read=JournalShare.model;this.show=journalSharePreview;",ctx);
  return {events,ctx,el,title,img,status,share,save,close,trigger};
}

const t=Date.parse("2026-03-03T23:59:59Z"); // 4. marca v Bratislave
const hiddenField=new Proxy({},{
  get(_t,key){throw Error("Citlivé pole nesmie byť prečítané: "+String(key))},
  ownKeys(){throw Error("Riadok sa nesmie kopírovať")}
});
const unknown={start:t,end:t+1000,town:"Mesto vylúčiť",pos:[18,49],items:[hiddenField,hiddenField]};
const fx=fixture();
const summary=fx.ctx.read(unknown);
assert.deepEqual(Object.keys(summary).sort(),["count","day","label"]);
assert.match(summary.day,/4\. marca 2026/);
assert.equal(summary.count,2);
assert.equal(summary.label,"stretnutia");
assert.equal(fx.ctx.read({start:t,items:[hiddenField]}).label,"stretnutie");
assert.equal(fx.ctx.read({start:t,items:Array(13).fill(hiddenField)}).label,"stretnutí");
assert.equal(fx.ctx.read({start:NaN,items:[hiddenField]}),null);
assert.equal(fx.ctx.read({start:t,items:[]}),null);

assert.equal(await fx.ctx.show(unknown,fx.trigger),true);
assert.equal(fx.el.open,true);
assert.equal(fx.img.hidden,false);
assert.match(fx.img.alt,/4\. marca 2026, 2 stretnutia/);
assert.match(fx.save.href,/^blob:/);
assert.equal(fx.share.hidden,false);
assert.equal(fx.events.filter(([key])=>key==="preview ready").length,1);
assert.ok(!fx.events.some(([key])=>key==="native share"),"najprv náhľad, bez akcie zdieľania");
assert.ok(fx.events.filter(([key])=>key==="paint").every(([,s])=>!/23:59|Mesto/.test(s)));
await fx.share.fire("click");
assert.equal(fx.events.find(([key])=>key==="native share")[1].files[0].name,"moja-vyprava.png");
fx.close.fire("click");
assert.equal(fx.el.open,false);
assert.ok(fx.events.some(e=>e[0]==="revoke"&&e[1]==="blob:local-picture"));
assert.equal(fx.img.src,undefined);
assert.equal(fx.events.at(-1)[1],"trigger","fokus po zatvorení");

const saveOnly=fixture({native:false});
assert.equal(await saveOnly.ctx.show(unknown,saveOnly.trigger),true);
assert.equal(saveOnly.share.hidden,true);
assert.equal(saveOnly.save.hidden,false);
const cancel=fixture({rejectShare:{name:"AbortError"}});
await cancel.ctx.show(unknown,cancel.trigger);
await cancel.share.fire("click");
assert.equal(cancel.status.textContent,"");
assert.equal(cancel.el.open,true);
const failed=fixture({rejectShare:{name:"NotAllowedError"}});
await failed.ctx.show(unknown,failed.trigger);
await failed.share.fire("click");
assert.match(failed.status.textContent,/nepodarilo/);
assert.equal(failed.save.hidden,false);

const noImage=fixture({png:false});
assert.equal(await noImage.ctx.show(unknown,noImage.trigger),false);
assert.match(noImage.status.textContent,/nepodarilo/);
assert.equal(noImage.save.hidden,true);
assert.ok(!noImage.events.some(([e])=>e==="preview ready"));

let continueDecode;
const racing=fixture({decode:new Promise(resolve=>{continueDecode=resolve})});
const pending=racing.ctx.show(unknown,racing.trigger);
await new Promise(resolve=>setImmediate(resolve));
racing.close.fire("click");continueDecode();
assert.equal(await pending,false);
assert.ok(!racing.events.some(([e])=>e==="preview ready"));
assert.ok(racing.events.some(([e])=>e==="revoke"));
assert.equal(racing.save.hidden,true);
console.log("✓ Denník: súkromný obrázok, náhľad pred zdieľaním, offline uloženie, zrušenie a fokus");

const across=fx.ctx.read({start:Date.parse("2026-12-31T22:52Z"),end:Date.parse("2026-12-31T23:11Z"),items:[hiddenField,hiddenField]});
assert.match(across.day,/31\. decembra 2026.*1\. januára 2027/);
