// Stránky lietadiel (v242): sú vygenerované z aktuálnych údajov, obrázky existujú a jazyky na seba odkazujú
import {readFileSync,existsSync} from "node:fs";
import assert from "node:assert/strict";
import {build} from "../tools/aircraft-pages.mjs";
import {GUIDES} from "../tools/guides.mjs";
const at=p=>new URL("../"+p,import.meta.url),{files,planes}=build();
assert.equal(planes.length,30);assert.equal(new Set(planes.map(p=>p.slug)).size,30);
for(const [p,s] of Object.entries(files))assert.equal(existsSync(at(p))&&readFileSync(at(p),"utf8"),s,p+" nie je aktuálny – spusti node tools/aircraft-pages.mjs");
for(const p of planes)for(const d of ["","sm/"])assert.ok(existsSync(at("lib/card-art/"+d+p.code.toLowerCase()+".webp")),p.code);
for(const p of planes){const sk="lietadla/"+p.slug,cs="cs/letadla/"+p.slug;
  for(const u of [sk,cs]){const h=files[u+".html"];for(const v of [sk,cs])assert.ok(h.includes(`href="https://cotoleti.app/${v}">`),u+" → "+v);assert.ok(!/undefined|NaN|null/.test(h),u);
    for(const [,l] of h.matchAll(/(?:href|src)="((?:\.\.?\/)+[^"?#]*)"/g)){const t=new URL(l,at(u)).href.replace(at("").href,"");assert.ok(!t||existsSync(at(t))||existsSync(at(t+".html")),u+": "+l)}}}
// v246: články, jedinečné nadpisy a popisy rozumnej dĺžky, žiadny mŕtvy odkaz, každá stránka je odniekiaľ dosiahnuteľná
const titles=new Set(),descs=new Set(),linked=new Set();
const all={...files};for(const p of ["index.html","deti.html","rules.html","let.html","airlines.html","privacy.html","ake-lietadlo-leti-nado-mnou.html","cs/jake-letadlo-leti-nade-mnou.html"])all[p]=readFileSync(at(p),"utf8");
for(const [p,h] of Object.entries(all)){if(!p.endsWith(".html"))continue;
  const t=h.match(/<title>([^<]*)/)[1],d=h.match(/<meta name="description" content="([^"]*)/)?.[1]||"";
  assert.ok(!titles.has(t),"rovnaký nadpis: "+t);titles.add(t);if(d){assert.ok(!descs.has(d),"rovnaký popis: "+p);descs.add(d);assert.ok(d.length<=165,p+" popis "+d.length)}assert.ok(t.length<=75,p+" nadpis "+t.length);
  assert.ok(h.includes(`rel="canonical" href="https://cotoleti.app/${p==="index.html"?"":p.slice(0,-5)}"`),p+" canonical");
  for(const [,j] of h.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/g))JSON.parse(j);
  for(const [,l] of h.matchAll(/<a\b[^>]*href="(?!https?:|mailto:|#)([^"#?]+)[^"]*"/g)){const x=new URL(l,"https://x/"+p).pathname.slice(1).replace(/\.html$/,"")||"index";assert.ok(existsSync(at(x+".html"))||existsSync(at(x)),p+": mŕtvy odkaz "+l);if(x+".html"!==p)linked.add(x)}}
for(const [,u] of files["sitemap.xml"].matchAll(/<loc>https:\/\/cotoleti\.app\/([^<]*)/g))assert.ok(linked.has(u||"index"),"nikto neodkazuje na "+u);
for(const g of GUIDES)for(const [a,b] of [["sk","cs"],["cs","sk"]]){assert.equal(g[a].s.length,g[b].s.length,g.sk.slug);assert.ok(existsSync(at("lib/card-art/"+g.img+".webp"))&&existsSync(at("lib/card-art/sm/"+g.img+".webp")),g.img)}
console.log("✓ v246: "+GUIDES.length+" článkov, "+titles.size+" stránok bez mŕtvych odkazov");
console.log("✓ v242: 30 lietadiel, SK a CZ stránky aktuálne");
