// Redizajn 2027 · Fáza 2: stavy „momentu“ na Oblohe musia sedieť s pravidlom mávania (od 10°).
import {readFileSync} from "node:fs";
import assert from "node:assert/strict";
import vm from "node:vm";
const src=readFileSync(new URL("../js/moment.js",import.meta.url),"utf8");
const pure=src.slice(src.indexOf("const MOMENT_WAVE_EL"),src.indexOf("function momentSoon"));
const ctx={};vm.createContext(ctx);vm.runInContext(pure+";this.momentState=momentState;this.elevWords=elevWords;",ctx);
const {momentState:ms,elevWords:ew}=ctx;
assert.equal(ms(null,{}),"ticho","prázdna obloha");
assert.equal(ms(null,{soon:120}),"blizi","lietadlo o 2 min");
assert.equal(ms(null,{soon:900}),"ticho","o 15 min je ešte ticho");
assert.equal(ms({el:42},{}),"nad","nad 10° sa dá mávať");
assert.equal(ms({el:9.9},{}),"blizi","pod 10° ešte nie");
assert.equal(ms({el:42},{stale:true}),"blizi","staré dáta – nemávať");
assert.equal(ms({el:42},{manual:true}),"blizi","ručne zvolené mesto bez GPS");
assert.equal(ms({el:42,emg:true},{}),"blizi","núdzový kód – hra vypnutá");
assert.equal(ms({el:42},{waved:true}),"ulovene","po zamávaní");
assert.equal(ew(80),"priamo nad hlavou");assert.equal(ew(5),"tesne nad obzorom");assert.equal(ew(-3),"tesne nad obzorom");
// v165: upozornenie na nízke lietadlo pred mávnutím
{const a=src.indexOf("function lowHintText"),b=src.indexOf("function lowHintRender");
const c2={};vm.createContext(c2);vm.runInContext("const MOMENT_WAVE_EL=10;"+src.slice(a,b)+";this.f=lowHintText;",c2);
assert.equal(c2.f({el:12},null),"","nad 10° žiadne upozornenie");
assert.match(c2.f({el:7.96},null),/7,9°/,"stupne s desatinou, bez zaokrúhlenia nahor");
assert.match(c2.f({el:5},{t:150,el:25}),/asi o 3 min/,"kedy vystúpi");
assert.doesNotMatch(c2.f({el:5},{t:-30,el:25}),/Vystúpi/,"vzďaľujúce sa lietadlo");}
const html=readFileSync(new URL("../index.html",import.meta.url),"utf8");
assert.ok(html.indexOf("js/moment.js")<html.indexOf("js/main.js"),"moment.js pred main.js");
for(const id of ["b-wave","b-ar","sky","hero","h-dir"])assert.ok(html.includes(`id="${id}"`),id+" zostáva (smoke test)");
console.log("✓ moment: 9 stavov oblohy a slová namiesto stupňov");
// Fáza 3: kritické oznámenia nikdy nekončia v Novinkách
{const i=src.indexOf("const toastCritical"),j=src.indexOf("\n",i);const c2={};vm.createContext(c2);vm.runInContext(src.slice(i,j)+";this.tc=toastCritical;",c2);
 for(const a of ["⚠️ Slabý signál","Nepodarilo sa uložiť","Bez pripojenia","📬 Pošta"])assert.ok(c2.tc(a),a);
 for(const a of ["🏅 Nový odznak","+5 bodov","✦ Letová štafeta"])assert.ok(!c2.tc(a),a);
 assert.ok(c2.tc("Hotovo","#ff4f6d"),"červená = kritické");
 assert.ok(/id="newsM" role="dialog" aria-modal="true"/.test(html)&&html.includes('id="newsChip"'),"novinky v HTML");
 console.log("✓ oznámenia: kritické vždy, bežné pri návale do Noviniek");}
// Fáza 4: teplo–zima
{const i=src.indexOf("function warmWord"),j=src.indexOf("\n",i);const c3={};vm.createContext(c3);vm.runInContext(src.slice(i,j)+";this.w=warmWord;",c3);
 assert.match(c3.w(5),/Pálí/);assert.match(c3.w(30),/Teplo/);assert.match(c3.w(170),/Zima/);
 assert.ok(html.includes('id="t-sun"'),"prepínač Režim slnko");
 console.log("✓ teplo–zima a režim slnko");}
{
  const game=readFileSync(new URL("../js/game.js",import.meta.url),"utf8");
  const block=game.slice(game.indexOf("function shortSkyWindow("),game.indexOf("function showShortSkyTarget("));
  const c={rad:x=>x*Math.PI/180,isMil:a=>a.mil||a.call==="NAT123",CAT:{A320:{name:"Airbus A320"}},TYPES:{},
    dirL:a=>a>135&&a<225?"juh":"iný smer"};
  vm.runInNewContext(block+";Object.assign(this,{shortSkyWindow,soonPlane,skyWindowCopy});",c);
  const a={hex:"d10001",type:"A320",call:"TST121",fade:1,posAge:800,spd:720,trk:0,bear:180,dist:42000,alt:6400};
  const project=()=>({t:210,d:0,el:85});
  assert.equal(c.skyWindowCopy(c.shortSkyWindow([a],project)),"O chvíľu nad tebou: Airbus A320 asi o 3 až 4 min. Pri prelete pozri na juh. Čas je orientačný.");
  assert.equal(c.shortSkyWindow([a],project,"d10002"),null);
  for(const invalid of [{call:"NAT123"},{call:"OMABC"},{priv:true},{mil:true},{emg:true},{santa:true},{posAge:25001},
      {fade:.98},{trk:null},{tr:.6},{vr:-801},{dist:NaN}])assert.equal(c.shortSkyWindow([{...a,...invalid}],project),null);
  for(const invalid of [{t:241},{t:15},{d:27001},{el:17.5}])assert.equal(c.shortSkyWindow([a],()=>({...project(),...invalid})),null);
  const other={...a,hex:"d10002"};
  assert.equal(c.shortSkyWindow([a,other],p=>({...project(),t:p===other?100:180})).a.hex,other.hex);
  Object.assign(c,{S:{pos:{},manual:false,list:[a]},gpsFresh:()=>true,SOC:{inflight:false},approach:project});
  assert.ok(c.soonPlane({feed:"live",mode:"low"}));
  for(const invalid of [{feed:"offline"},{feed:"stale"},{mode:"city"},{mode:"ready"},{mode:"alternate"},{liveOpportunity:true}])
    assert.equal(c.soonPlane({feed:"live",mode:"low",...invalid}),null);
  console.log("✓ krátky výhľad: jeden civilný cieľ, správny smer, žiadna predpoveď na starých dátach");
}
{
  const cards=readFileSync(new URL("../js/cards.js",import.meta.url),"utf8");
  const block=cards.slice(cards.indexOf("function cardRelay("),cards.indexOf("function relayMedallion("));
  const t=Date.now()-1;
  let kid=false;
  const c={KRAJ:{BA:[0,0,"Bratislavský"],TT:[0,0,"Trnavský"]},KID:()=>kid,
    SOC:{data:{relay:[{type:"A320",k:"BA",other:"TT",t}]}},esc:s=>s};
  vm.runInNewContext(block+";Object.assign(this,{cardRelay,relayStory,relayStoryPanel});",c);
  assert.match(c.relayStoryPanel(c.cardRelay("A320",{n:1,ver:1})),/Bratislavský kraj · Trnavský kraj/);
  assert.equal(c.relayStory({k:"TT",other:"BA",t}).region,c.relayStory({k:"BA",other:"TT",t}).region);
  assert.equal(c.relayStoryPanel({k:"BA",other:"BA",t}),"");
  assert.equal(c.relayStoryPanel({k:"BA",other:"__proto__",t}),"");
  assert.equal(c.relayStoryPanel({k:"BA",other:"TT",t:t-31*86400e3}),"");
  assert.equal(c.relayStoryPanel({k:"BA",other:"TT",t:t+86400e3}),"");
  assert.equal(c.cardRelay("A320",{n:1,ver:0}),null);
  kid=true;assert.equal(c.cardRelay("A320",{n:1,ver:1}),null);
  console.log("✓ príbeh štafety bez identity, falošného poradia alebo detského profilu");
}
