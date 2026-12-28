"use strict";
/* 🇨🇿 Jazyk appky (v222). Zdrojom je slovenčina; čeština sa prekladá za behu podľa slovníka lib/cs.json.
   Prekladá text na obrazovke, popisy pre čítačky, obrázky kreslené na plátne, hlas a upozornenia.
   Mená hráčov, tímov a vlastné pozdravy ostávajú (prvky s translate="no"). */
const I18N=(()=>{
  const read=()=>{try{const v=localStorage.getItem("ctl_lang");if(v)return JSON.parse(v)}catch(e){}return null};
  const auto=/^cs\b/i.test(navigator.language||"")?"cs":"sk";
  // v226: odkaz s ?l=cs (český náhľad) – len pri prvej návšteve, kým si hráč jazyk nezvolil
  const hint=(()=>{try{const l=new URLSearchParams(location.search).get("l");return l==="cs"||l==="sk"?l:null}catch(e){return null}})();
  if(hint&&read()==null)try{localStorage.setItem("ctl_lang",JSON.stringify(hint))}catch(e){}
  const lang=read()==="cs"||read()==="sk"?read():auto;
  const I={lang,auto,ready:lang==="sk",dict:null,cache:new Map(),match:null,
    set(l){try{localStorage.setItem("ctl_lang",JSON.stringify(l))}catch(e){}location.reload()}};
  // prepínač v Nastaveniach
  const wire=()=>{const sel=document.getElementById("langSel");if(!sel)return;sel.value=lang;sel.onchange=()=>I.set(sel.value)};
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",wire,{once:true});else wire();
  if(lang==="sk"){try{caches.open("ctl-lang").then(c=>c.put("lang",new Response("sk"))).catch(()=>{})}catch(e){}return I}
  document.documentElement.lang="cs";document.documentElement.classList.add("i18nWait");
  function makeTr(d){
    // slovník → prekladač: presná zhoda celého textu, inak najdlhšie známe časti (kľúče podľa prvých 2 znakov, bez obrovského regexu)
    const WC=/[\p{L}\p{N}]/u,isW=c=>c!==undefined&&WC.test(c),B=new Map();
    for(const k of Object.keys(d)){if(k.length<4)continue;const p=k.slice(0,2);if(!B.has(p))B.set(p,[]);B.get(p).push(k)}
    for(const a of B.values())a.sort((x,y)=>y.length-x.length);
    return s=>{const t=s.trim(),e=Object.prototype.hasOwnProperty.call(d,t)?d[t]:null;if(e!=null)return s.replace(t,e);
      let o="",i=0,last=0;const n=s.length;
      while(i<n){const c=B.get(s.substr(i,2));let hit=null;
        if(c&&!(isW(s[i])&&isW(s[i-1])))for(const k of c)if(s.startsWith(k,i)&&!(isW(k[k.length-1])&&isW(s[i+k.length]))){hit=k;break}
        if(hit){o+=s.slice(last,i)+d[hit];i+=hit.length;last=i}else i++}
      return last?o+s.slice(last):s}
  }
  // celý text: presná zhoda (aj bez okrajových medzier), inak nahradenie známych častí – najdlhšie prvé
  function tr(s){
    if(!I.dict||typeof s!=="string"||s.length<2||!/[A-Za-zÀ-ž]/.test(s))return s;
    const hit=I.cache.get(s);if(hit!==undefined)return hit;
    const out=I.match(s);
    if(I.cache.size>6000)I.cache.clear();I.cache.set(s,out);return out;
  }
  I.tr=tr;
  // v226: text pri zdieľaní (správa pod obrázkom, kópia odkazu) po česky – adresy odkazov ostávajú bez zmeny
  const trShare=t=>typeof t==="string"?t.split(/(https?:\/\/\S+)/).map((x,i)=>i%2?x:tr(x)).join(""):t;
  I.trShare=trShare;
  try{if(typeof navigator.share==="function"){const sh=navigator.share.bind(navigator);navigator.share=d=>sh(d&&typeof d==="object"?{...d,...(d.text!=null?{text:trShare(d.text)}:{}),...(d.title!=null?{title:trShare(d.title)}:{})}:d)}}catch(e){}
  try{const cb=navigator.clipboard;if(cb&&typeof cb.writeText==="function"){const wt=cb.writeText.bind(cb);cb.writeText=t=>wt(trShare(t))}}catch(e){}
  const SKIP=new Set(["SCRIPT","STYLE","TEXTAREA","INPUT","CODE","NOSCRIPT"]);
  const keep=el=>!!(el&&el.closest&&el.closest('[translate="no"],.notranslate'));
  // text: nie v skriptoch, štýloch a poliach; popisy (placeholder, aria-label…) aj na poliach
  const skipText=el=>!el||SKIP.has(el.nodeName)||keep(el);
  const ATTRS=["placeholder","aria-label","title","alt","data-label"];
  function attrs(el){
    if(keep(el))return;
    for(const a of ATTRS)if(el.hasAttribute(a)){const v=el.getAttribute(a),w=tr(v);if(w!==v)el.setAttribute(a,w)}
    if(el.nodeName==="INPUT"&&/^(button|submit)$/.test(el.type)&&el.value){const w=tr(el.value);if(w!==el.value)el.value=w}
  }
  function text(n){if(!skipText(n.parentElement)){const v=tr(n.nodeValue);if(v!==n.nodeValue)n.nodeValue=v}}
  function node(n){
    if(n.nodeType===3){text(n);return}
    if(n.nodeType!==1)return;
    attrs(n);if(skipText(n))return;
    const it=document.createTreeWalker(n,NodeFilter.SHOW_TEXT|NodeFilter.SHOW_ELEMENT);let c;
    while((c=it.nextNode()))c.nodeType===3?text(c):attrs(c);
  }
  function start(){
    node(document.documentElement);document.title=tr(document.title);
    new MutationObserver(ms=>{for(const m of ms){
      if(m.type==="characterData")node(m.target);
      else if(m.type==="attributes")node(m.target);
      else for(const a of m.addedNodes)node(a)}}).observe(document.documentElement,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:ATTRS});
    document.documentElement.classList.remove("i18nWait");I.ready=true;
  }
  // plátno (kartičky, obrázky na zdieľanie, Okno do neba): text sa prekladá pri kreslení aj meraní
  const C=CanvasRenderingContext2D.prototype;
  for(const f of ["fillText","strokeText","measureText"]){const o=C[f];C[f]=function(t,...r){return o.call(this,typeof t==="string"?tr(t):t,...r)}}
  if(typeof OffscreenCanvasRenderingContext2D!=="undefined"){const O=OffscreenCanvasRenderingContext2D.prototype;for(const f of ["fillText","strokeText","measureText"]){const o=O[f];O[f]=function(t,...r){return o.call(this,typeof t==="string"?tr(t):t,...r)}}}
  // hlas: český text a český hlas
  if(window.speechSynthesis){const sp=speechSynthesis.speak.bind(speechSynthesis);speechSynthesis.speak=u=>{try{u.text=tr(u.text);const v=speechSynthesis.getVoices().find(x=>/^cs/i.test(x.lang));if(v){u.voice=v;u.lang=v.lang}else u.lang="cs-CZ"}catch(e){}return sp(u)}}
  // dialógy a upozornenia z appky
  for(const f of ["alert","confirm","prompt"]){const o=window[f];if(o)window[f]=(m,...r)=>o.call(window,tr(String(m==null?"":m)),...r)}
  if(window.Notification){const N=window.Notification;const W=function(t,o){return new N(tr(t),o&&o.body?{...o,body:tr(o.body)}:o)};W.prototype=N.prototype;Object.defineProperty(W,"permission",{get:()=>N.permission});W.requestPermission=(...a)=>N.requestPermission(...a);window.Notification=W}
  // service worker preloží upozornenia zo servera (vie jazyk z úložiska vyrovnávacej pamäte)
  try{caches.open("ctl-lang").then(c=>c.put("lang",new Response(lang))).catch(()=>{})}catch(e){}
  // slovník: z vyrovnávacej pamäte je hneď; obrazovka čaká najviac 1,5 s, potom sa ukáže aj bez neho
  const unhide=setTimeout(()=>document.documentElement.classList.remove("i18nWait"),1500);
  fetch("lib/cs.json").then(r=>r.ok?r.json():null).then(d=>{
    if(!d)return;I.dict=d;
    I.match=makeTr(d);
    clearTimeout(unhide);
    if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",start,{once:true});else start();
  }).catch(()=>{});
  return I;
})();

/* 👋 v245: úplne nový hráč vidí uvítanie hneď, nie až po stiahnutí celej appky.
   Ťuknutie pred koncom načítania si zapamätáme a dokončí ho onbModal() v ui.js. */
if(typeof document==="object"&&typeof localStorage==="object"&&document.documentElement?.classList){
  let fresh=false;try{fresh=!localStorage.getItem("ctl_onb")&&localStorage.getItem("ctl_manual")!=="true"}catch(e){}
  if(fresh){
    const early=window.__ctlEarly={tap:"",checks:{}};
    document.documentElement.classList.add("firstRun");
    document.addEventListener("click",e=>{
      if(!window.__ctlEarly)return;
      const b=e.target.closest?.("#onb button,#onb a");if(!b||!b.id)return;
      e.preventDefault();e.stopImmediatePropagation();
      document.querySelector("#onb [aria-busy]")?.removeAttribute("aria-busy");
      early.tap=b.id;b.setAttribute("aria-busy","true");
    },true);
    document.addEventListener("change",e=>{if(window.__ctlEarly&&e.target.closest?.("#onb")&&e.target.type==="checkbox")early.checks[e.target.id]=e.target.checked},true);
  }
}
