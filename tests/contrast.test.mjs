// Redizajn 2027 · Fáza 4: kontrast farieb z tokenov podľa WCAG 2.2 (text 4,5 : 1, veľký text a ikony 3 : 1).
import {readFileSync} from "node:fs";
import assert from "node:assert/strict";
const tokens=readFileSync(new URL("../lib/tokens.css",import.meta.url),"utf8");
const val=n=>{const m=tokens.match(new RegExp("--"+n+":(#[0-9a-fA-F]{3,6})"));assert.ok(m,n);let h=m[1].slice(1);if(h.length===3)h=[...h].map(c=>c+c).join("");return [0,2,4].map(i=>parseInt(h.slice(i,i+2),16)/255)};
const lum=c=>{const [r,g,b]=c.map(x=>x<=.03928?x/12.92:((x+.055)/1.055)**2.4);return .2126*r+.7152*g+.0722*b};
const ratio=(a,b)=>{const [x,y]=[lum(val(a)),lum(val(b))].sort((p,q)=>q-p);return (x+.05)/(y+.05)};
const pairs=[["c-text","c-bg",4.5],["c-text","c-surface-1",4.5],["c-text","c-surface-2",4.5],["c-text-2","c-surface-1",4.5],["c-text-3","c-surface-1",4.5],["c-on-action","c-action",4.5],["c-white","c-surface-3",4.5],["c-gold","c-surface-1",4.5],["c-action","c-surface-1",4.5],["c-brand","c-surface-1",4.5]];
for(const [f,b,min] of pairs){const r=ratio(f,b);assert.ok(r>=min,`${f} na ${b}: ${r.toFixed(2)} < ${min}`)}
console.log(`✓ kontrast: ${pairs.length} dvojíc farieb spĺňa WCAG AA`);
