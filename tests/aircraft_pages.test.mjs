// Stránky lietadiel (v242): sú vygenerované z aktuálnych údajov, obrázky existujú a jazyky na seba odkazujú
import {readFileSync,existsSync} from "node:fs";
import assert from "node:assert/strict";
import {build} from "../tools/aircraft-pages.mjs";
const at=p=>new URL("../"+p,import.meta.url),{files,planes}=build();
assert.equal(planes.length,30);assert.equal(new Set(planes.map(p=>p.slug)).size,30);
for(const [p,s] of Object.entries(files))assert.equal(existsSync(at(p))&&readFileSync(at(p),"utf8"),s,p+" nie je aktuálny – spusti node tools/aircraft-pages.mjs");
for(const p of planes)for(const d of ["","sm/"])assert.ok(existsSync(at("lib/card-art/"+d+p.code.toLowerCase()+".webp")),p.code);
for(const p of planes){const sk="lietadla/"+p.slug,cs="cs/letadla/"+p.slug;
  for(const u of [sk,cs]){const h=files[u+".html"];for(const v of [sk,cs])assert.ok(h.includes(`href="https://cotoleti.app/${v}">`),u+" → "+v);assert.ok(!/undefined|NaN|null/.test(h),u);
    for(const [,l] of h.matchAll(/(?:href|src)="((?:\.\.?\/)+[^"?#]*)"/g)){const t=new URL(l,at(u)).href.replace(at("").href,"");assert.ok(!t||existsSync(at(t))||existsSync(at(t+".html")),u+": "+l)}}}
console.log("✓ v242: 30 lietadiel, SK a CZ stránky aktuálne");
