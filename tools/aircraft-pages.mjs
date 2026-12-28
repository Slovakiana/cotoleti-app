// Stránky lietadiel pre vyhľadávače (v242). Zdroj: js/catalog.js, lib/plane-facts*.json, lib/cs.json a tools/aircraft-spot.json.
// Spustenie: node tools/aircraft-pages.mjs  (zapíše lietadla/, cs/letadla/ a sitemap.xml). Test tests/aircraft_pages.test.mjs stráži, že sú aktuálne.
import {readFileSync,writeFileSync,mkdirSync,existsSync} from "node:fs";
import {fileURLToPath} from "node:url";
import vm from "node:vm";
const ROOT=new URL("../",import.meta.url),read=p=>readFileSync(new URL(p,ROOT),"utf8"),J=p=>JSON.parse(read(p));
const BASE="https://cotoleti.app/",SITE=["","ake-lietadlo-leti-nado-mnou","cs/jake-letadlo-leti-nade-mnou","deti","rules","let","airlines","privacy"];
const esc=s=>String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
const nf=n=>String(n).replace(".",",").replace(/\B(?=(\d{3})+(?!\d))/g,"\u00a0");
const NAME={B77L:"Boeing 777F a 777-200LR"},SLUG={B77L:"boeing-777f"};
const T={
  sk:{brand:"Čo to letí?",dir:"lietadla/",idx:"lietadla",land:"ake-lietadlo-leti-nado-mnou",title:n=>`${n}: ako ho spoznáš na oblohe · Čo to letí?`,desc:(n,a)=>`${n}: podľa čoho ho spoznáš, dĺžka ${nf(a.len)} m, rozpätie ${nf(a.span)} m, dolet ${nf(a.range)} km a zaujímavosti.`,
    spot:"Ako ho spoznáš",data:"Údaje",facts:"Zaujímavosti",like:"Podobné lietadlá",wave:"👋 Zamávaj mu v hre",now:"Čo letí nado mnou?",rows:["Výrobca","Prvý let","Dĺžka","Rozpätie krídel","Dolet","Rýchlosť letu","Miesta pre cestujúcich"],alt:n=>`Maľba lietadla ${n}`,
    play:"Vyjdi von, nájdi lietadlo nad hlavou a zamávaj mu. Do zbierky dostaneš jeho kartičku s touto maľbou. Hra je zadarmo a bez registrácie.",all:"Všetky lietadlá",h1:"Lietadlá nad Slovenskom",ih:"Lietadlá nad Slovenskom: ako ich spoznáš · Čo to letí?",id:"30 dopravných lietadiel, ktoré môžeš uvidieť na oblohe. Podľa čoho ich spoznáš, aké sú veľké a kam doletia.",il:"Ktoré lietadlo práve preletelo? Vyber si typ a pozri, podľa čoho ho spoznáš.",priv:"Súkromie",approx:"Údaje sú orientačné, líšia sa podľa verzie lietadla."},
  cs:{brand:"Co to letí?",dir:"cs/letadla/",idx:"cs/letadla",land:"cs/jake-letadlo-leti-nade-mnou",title:n=>`${n}: jak ho poznáš na obloze · Co to letí?`,desc:(n,a)=>`${n}: podle čeho ho poznáš, délka ${nf(a.len)} m, rozpětí ${nf(a.span)} m, dolet ${nf(a.range)} km a zajímavosti.`,
    spot:"Jak ho poznáš",data:"Údaje",facts:"Zajímavosti",like:"Podobná letadla",wave:"👋 Zamávej mu ve hře",now:"Co letí nade mnou?",rows:["Výrobce","První let","Délka","Rozpětí křídel","Dolet","Rychlost za letu","Místa pro cestující"],alt:n=>`Malba letadla ${n}`,
    play:"Vyjdi ven, najdi letadlo nad hlavou a zamávej mu. Do sbírky dostaneš jeho kartičku s touto malbou. Hra je zdarma a bez registrace.",all:"Všechna letadla",h1:"Letadla nad Českem",ih:"Letadla nad Českem: jak je poznáš · Co to letí?",id:"30 dopravních letadel, která můžeš vidět na obloze. Podle čeho je poznáš, jak jsou velká a kam doletí.",il:"Které letadlo právě přeletělo? Vyber si typ a podívej se, podle čeho ho poznáš.",priv:"Soukromí",approx:"Údaje jsou orientační, liší se podle verze letadla."}
};
export function build(){
  const box={};vm.createContext(box);vm.runInContext(read("js/catalog.js").match(/const CATALOG=\[[\s\S]*?\n\];/)[0].replace("const CATALOG","CATALOG"),box);
  const spot=J("tools/aircraft-spot.json"),dict=J("lib/cs.json"),facts={sk:J("lib/plane-facts.json").types,cs:J("lib/plane-facts.cs.json").types};
  const planes=Object.keys(spot).map(code=>{const r=box.CATALOG.find(x=>x[0]===code);if(!r)throw Error("katalóg: "+code);
    const name=NAME[code]||r[1];return {code,name,slug:SLUG[code]||r[1].toLowerCase().replace(/[^a-z0-9]+/g,"-"),maker:r[2],len:r[4],span:r[5],spd:r[6],range:r[7],seats:r[8],year:r[9],fact:r[10]}});
  const by=Object.fromEntries(planes.map(p=>[p.code,p])),files={};
  const page=({L,url,alt,title,desc,img,body})=>{
    const t=T[L],R="../".repeat(url.split("/").length-1)||"./",home=R+(L==="cs"?"?l=cs":""),sk=L==="sk"?url:alt,cs=L==="cs"?url:alt;
    return `<!doctype html>
<html lang="${L}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#05070f">
<meta name="referrer" content="strict-origin-when-cross-origin">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${BASE+url}">
<link rel="alternate" hreflang="sk" href="${BASE+sk}">
<link rel="alternate" hreflang="cs" href="${BASE+cs}">
<link rel="alternate" hreflang="x-default" href="${BASE+sk}">
<meta property="og:title" content="${esc(title.split(" · ")[0])}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:image" content="${BASE+img}">
<meta property="og:url" content="${BASE+url}">
<meta property="og:type" content="article">
<link rel="icon" href="${R}icons/icon-192.png">
<link rel="stylesheet" href="${R}lib/pages.css">
</head>
<body>
<div class="wrap">
  <header class="top">
    <a class="brand" href="${home}">${t.brand} ✈️</a>
    <nav class="lang" aria-label="Jazyk"><a href="${R+sk}" hreflang="sk"${L==="sk"?' aria-current="page"':""}>SK</a><a href="${R+cs}" hreflang="cs"${L==="cs"?' aria-current="page"':""}>CZ</a></nav>
  </header>
  <main>
${body(R,home)}
  </main>
</div>
<footer class="f"><a href="${home}">${t.brand}</a> · <a href="${R+t.idx}">${t.all}</a> · <a href="${R+t.land}">${t.now}</a> · <a href="${R}privacy.html">${t.priv}</a></footer>
</body>
</html>
`};
  const tiles=(R,t,list)=>`    <div class="planeGrid">${list.map(p=>`<a href="${R+t.dir+p.slug}"><img src="${R}lib/card-art/sm/${p.code.toLowerCase()}.webp" width="320" height="213" alt="" loading="lazy"><b>${esc(p.name)}</b></a>`).join("")}</div>`;
  for(const L of ["sk","cs"]){
    const t=T[L],o=T[L==="sk"?"cs":"sk"];
    files[t.idx+".html"]=page({L,url:t.idx,alt:o.idx,title:t.ih,desc:t.id,img:"og/default.jpg",body:(R,home)=>`    <h1>${t.h1}</h1>
    <p class="lead">${t.il}</p>
${tiles(R,t,planes)}
    <div class="acts"><a class="btn" href="${R+t.land}">📍 ${t.now}</a><a class="btn ghost" href="${home}">${t.brand}</a></div>`});
    for(const p of planes){
      const s=spot[p.code],f=facts[L][p.code]||[],lead=L==="cs"?dict[p.fact]:p.fact;if(!lead||!f.length||s[L].length<3)throw Error(p.code+" "+L);
      const vals=[p.maker,p.year,nf(p.len)+" m",nf(p.span)+" m",nf(p.range)+" km",nf(p.spd)+" km/h","asi "+p.seats];
      files[t.dir+p.slug+".html"]=page({L,url:t.dir+p.slug,alt:o.dir+p.slug,title:t.title(p.name),desc:t.desc(p.name,p),img:"lib/card-art/"+p.code.toLowerCase()+".webp",body:(R,home)=>`    <h1>${esc(p.name)}</h1>
    <p class="lead">${esc(lead)}</p>
    <img class="planeArt" src="${R}lib/card-art/${p.code.toLowerCase()}.webp" width="960" height="640" alt="${esc(t.alt(p.name))}">
    <h2>${t.spot}</h2>
    <ul class="ul">${s[L].map(x=>`<li>${esc(x)}</li>`).join("")}</ul>
    <div class="card"><p>${t.play}</p><div class="acts"><a class="btn" href="${home}">${t.wave}</a><a class="btn ghost" href="${R+t.land}">📍 ${t.now}</a></div></div>
    <h2>${t.data}</h2>
    <dl class="planeData">${t.rows.map((r,i)=>`<div><dt>${r}</dt><dd>${esc(vals[i])}</dd></div>`).join("")}</dl>
    <p class="note">${t.approx}</p>
    <h2>${t.facts}</h2>
    <ul class="ul">${f.map(x=>`<li>${esc(x)}</li>`).join("")}</ul>
    <h2>${t.like}</h2>
${tiles(R,t,s.like.map(c=>by[c]))}`});
    }
  }
  const urls=[...SITE,...Object.keys(files).map(f=>f.replace(/\.html$/,""))];
  files["sitemap.xml"]=`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(u=>`<url><loc>${BASE+u}</loc></url>\n`).join("")}</urlset>\n`;
  return {files,planes};
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
  const {files}=build();
  for(const [p,s] of Object.entries(files)){const u=new URL(p,ROOT);mkdirSync(new URL("./",u),{recursive:true});writeFileSync(u,s)}
  console.log(Object.keys(files).length+" súborov");
}
