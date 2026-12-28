// v249: ranný súhrn, výsledky týždňa a pohľady v Lige
import {readFileSync} from "node:fs";
import assert from "node:assert/strict";
import vm from "node:vm";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8"),src=read("js/vysledky.js"),html=read("index.html"),worker=read("server/worker.js");
assert.ok(html.indexOf("js/spolu.js")<html.indexOf("js/vysledky.js")&&html.indexOf("js/vysledky.js")<html.indexOf("js/main.js"),"poradie skriptov");
assert.ok(read("sw.js").includes('"js/vysledky.js"')&&worker.includes('"vysledky"'),"offline a povolený skript");
for(const id of ["recapM","recapGo","recapOff","t-recap","t-amp","t-ovp","hlRival"])assert.ok(html.includes('id="'+id+'"'),id);
const store={ctl_onb:1},day={v:"2027-02-03"},KIDS={on:false};
const box={LS:{get:(k,d)=>k in store?store[k]:d,set:(k,v)=>{store[k]=v}},COL:{n:5},KID:()=>KIDS.on,ROBOT:true,I18N:{lang:"sk"},SOC:{api:"x"},S:{},TOGETHER:{shown:false},
  $:()=>({classList:{add(){},toggle(){}},dataset:{},setAttribute(){},addEventListener(){}}),dayKey:()=>day.v,SKD:new Intl.DateTimeFormat("sv-SE",{timeZone:"Europe/Bratislava"}),
  careerFlights:()=>[{t:Date.parse("2027-02-02T10:00:00Z")}],pl:(n,a,b,c)=>n===1?a:n>=2&&n<=4?b:c,nf:n=>String(n),esc:s=>String(s).replace(/</g,"&lt;"),
  staffHTML:s=>String(s).replace(/</g,"&lt;"),catGuess:t=>({code:t,name:"Typ "+t}),cardArtURL:()=>"x.webp",location:{hash:""},addEventListener(){},setInterval(){},Date,Intl};
vm.createContext(box);vm.runInContext(src+"\n;Object.assign(globalThis,{recapDue,recapPick,recapDayHTML,recapWeekHTML,rankNote,fameHTML,rivalHTML})",box);
assert.equal(box.recapDue(),true);
store.ctl_recap={d:day.v};assert.equal(box.recapDue(),false,"najviac raz denne");
store.ctl_recap={d:"2027-02-02",off:1};assert.equal(box.recapDue(),false,"vypnuté ostane vypnuté");
store.ctl_recap={d:"2027-02-02"};box.COL.n=0;assert.equal(box.recapDue(),false,"nováčik bez mávnutia");box.COL.n=5;
box.careerFlights=()=>[{t:Date.parse("2027-02-03T08:00:00Z")}];assert.equal(box.recapDue(),false,"prvý deň hrania bez súhrnu");
const top=[{r:1,n:"<b>Zlý",w:9},{r:2,n:"Ty",me:true,w:5},{r:2,n:"B",w:5}],d={day:"2027-02-02",players:4,planes:12,me:{n:5,nc:1,r:2,gap:5},top};
const wk={wk:"2027-01-25",players:4,me:{n:20,r:1,med:1,prev:3},top};
assert.equal(box.recapPick({d,wk},{}),"w");assert.equal(box.recapPick({d,wk},{w:"2027-01-25"}),"d");
assert.equal(box.recapPick({d:{...d,players:2}},{}),"","pri dvoch hráčoch sa nič nevyhlasuje");
assert.equal(box.recapPick({kid:1,d,wk},{}),"k");assert.equal(box.recapPick({kid:1,d:{...d,me:{n:0}}},{}),"");
const h=box.recapDayHTML({d});assert.match(h,/2\. miesto/);assert.match(h,/chýbalo 5/);assert.ok(!h.includes("<b>Zlý"),"mená sú escapované");
const kid=box.recapDayHTML({kid:1,d});assert.ok(!/miesto|Zlý|rcPod/.test(kid),"dieťa nevidí poradie ani mená");
assert.match(box.recapWeekHTML({wk}),/1\. miesto v lige[\s\S]*o 2 miesta lepšie[\s\S]*Medailu/);
assert.match(box.rankNote({rank:0},""),/Zamávaj/);assert.match(box.rankNote({rank:3,gap:2},"t"),/2 typy/);assert.match(box.rankNote({rank:1,gap:0},""),/Vedieš/);
assert.match(box.fameHTML({weeks:[],med:[0,0,0]}),/vyhlásime/);assert.equal(box.rivalHTML({}),"");
console.log("✓ výsledky: ranný súhrn, týždeň, deti, súper");
