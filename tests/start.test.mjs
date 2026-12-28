// Prvá minúta nováčika a stránky pre vyhľadávače (v239)
import {readFileSync,existsSync} from "node:fs";
import assert from "node:assert/strict";
import vm from "node:vm";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8"),has=p=>existsSync(new URL("../"+p,import.meta.url));
const html=read("index.html"),ui=read("js/ui.js"),start=read("js/start.js"),sw=read("sw.js");
for(const f of ["livemap","start"]){assert.ok(sw.includes(`"js/${f}.js"`),f+" offline");assert.ok(html.indexOf(`js/${f}.js`)<html.indexOf("js/main.js")&&html.includes(`js/${f}.js`),f+" pred main.js")}
assert.match(html,/<link rel="canonical" href="https:\/\/cotoleti\.app\/">/);
assert.ok(!/COL\.(n|pts|types)[^;]*=[^=]/.test(start)&&!/award|apiPost\("\/api\/wave/.test(start),"cvičné mávnutie nedáva body ani kartičku");
assert.ok(ui.includes('ev(LS.get("ctl_src","")+"_wave")'),"prvé mávnutie z označeného odkazu");
// najbližšie lietadlá: vzdialenosť a smer
const ctx={fetch(){},document:{},Math,Date};vm.createContext(ctx);vm.runInContext(read("js/livemap.js")+";this.LiveMap=LiveMap",ctx);
ctx.LiveMap.last={t:Date.now(),ac:[[49,18,0,0,"A320","ABC1",11000],[48.5,18.5,0,0,"","",null],[40,0,0,0,"B738","FAR",1]]};
const n=ctx.LiveMap.near(48.5,18);
assert.equal(n.length,2);assert.ok(Math.abs(n[0].km-36.8)<1&&Math.abs(n[0].brg-90)<1);assert.equal(n[1].name,"Airbus A320");assert.ok(Math.abs(n[1].km-55.6)<1&&n[1].brg<1);
// jazykové verzie odkazujú na seba aj navzájom, mapa webu vedie na existujúce stránky
const pages=["ake-lietadlo-leti-nado-mnou","cs/jake-letadlo-leti-nade-mnou"];
for(const p of pages){const h=read(p+".html");assert.ok(h.includes(`rel="canonical" href="https://cotoleti.app/${p}"`));for(const q of pages)assert.ok(h.includes(`href="https://cotoleti.app/${q}">`),p+" → "+q)}
for(const [,u] of read("sitemap.xml").matchAll(/<loc>https:\/\/cotoleti\.app\/([^<]*)<\/loc>/g))assert.ok(!u||has(u+".html"),"sitemap: "+u);
assert.match(read("robots.txt"),/Sitemap: https:\/\/cotoleti\.app\/sitemap\.xml/);
console.log("✓ v239: prvá obrazovka, cvičné mávnutie, označené odkazy, stránky pre vyhľadávače");
