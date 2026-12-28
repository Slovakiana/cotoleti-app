"use strict";
/* ============ 🃏 Zberateľské kartičky – Atlas oblohy ============ */
const PILOT_SPEC={
  B738:{fw:.096,wp:.42,rc:.21,sw:25,tc:.058,eng:[{at:.31,k:"jet"}],tp:.86,ts:.34,tsw:28,winglets:true},
  AT76:{fw:.102,wp:.38,rc:.15,sw:2,tc:.074,eng:[{at:.34,k:"prop"}],tp:.89,ts:.32,tsw:9},
  A320:{fw:.102,wp:.385,rc:.225,sw:24,tc:.062,eng:[{at:.32,k:"jet"}],tp:.87,ts:.35,tsw:30},
  B38M:{fw:.096,wp:.42,rc:.21,sw:25,tc:.058,eng:[{at:.32,k:"jet",big:1}],tp:.86,ts:.34,tsw:28,winglets:true,split:true},
  E190:{fw:.085,wp:.41,rc:.205,sw:22,tc:.053,eng:[{at:.34,k:"jet"}],tp:.87,ts:.35,tsw:29,winglets:true},
  A388:{fw:.105,wp:.39,rc:.22,sw:33,tc:.058,eng:[{at:.29,k:"jet",big:1},{at:.57,k:"jet",big:1}],tp:.865,ts:.36,tsw:34},
  Z43:{fw:.16,wp:.28,rc:.23,sw:1,tc:.12,eng:[{nose:1}],tp:.86,ts:.37,tsw:5}
};
const SPEC={
  twin:{fw:.105,wp:.38,rc:.2,sw:26,tc:.06,eng:[{at:.34,k:"jet"}],tp:.86,ts:.34,tsw:32},
  twinW:{fw:.095,wp:.4,rc:.21,sw:31,tc:.05,eng:[{at:.33,k:"jet",big:1}],tp:.87,ts:.33,tsw:34},
  quad:{fw:.095,wp:.39,rc:.21,sw:33,tc:.05,eng:[{at:.3,k:"jet"},{at:.6,k:"jet"}],tp:.87,ts:.33,tsw:34},
  tri:{fw:.1,wp:.4,rc:.2,sw:32,tc:.05,eng:[{at:.34,k:"jet"},{tail:1}],tp:.86,ts:.34,tsw:34},
  rj:{fw:.11,wp:.42,rc:.18,sw:27,tc:.06,eng:[{rear:1}],tp:.92,ts:.36,tsw:32},
  prop:{fw:.11,wp:.4,rc:.12,sw:3,tc:.08,eng:[{at:.32,k:"prop"}],tp:.9,ts:.3,tsw:12},
  prop4:{fw:.13,wp:.36,rc:.15,sw:6,tc:.08,eng:[{at:.26,k:"prop"},{at:.55,k:"prop"}],tp:.88,ts:.4,tsw:10},
  mil:{fw:.13,wp:.36,rc:.2,sw:25,tc:.07,eng:[{at:.3,k:"jet"},{at:.56,k:"jet"}],tp:.9,ts:.4,tsw:28},
  beluga:{fw:.2,wp:.4,rc:.18,sw:28,tc:.06,eng:[{at:.34,k:"jet"}],tp:.86,ts:.36,tsw:32,bulge:1},
  fighter:{fw:.11,wp:.48,rc:.32,sw:40,tc:.08,eng:[],tp:.88,ts:.5,tsw:40,jet:1},
  delta:{fw:.1,wp:.42,rc:.5,sw:55,tc:.04,eng:[],tp:0,ts:0,tsw:0,canard:1,jet:1},
  jetT:{fw:.1,wp:.42,rc:.2,sw:5,tc:.12,eng:[],tp:.88,ts:.36,tsw:8,tipTanks:1},
  ga:{fw:.12,wp:.28,rc:.17,sw:0,tc:.14,eng:[{nose:1}],tp:.9,ts:.32,tsw:5},
  ga1:{fw:.11,wp:.4,rc:.16,sw:2,tc:.1,eng:[{nose:1,big:1}],tp:.9,ts:.32,tsw:8},
  glider:{fw:.081,wp:.3,rc:.2,sw:2,tc:.085,eng:[],tp:.88,ts:.22,tsw:4},
  motorGlider:{fw:.14,wp:.33,rc:.2,sw:2,tc:.085,eng:[{nose:1}],tp:.88,ts:.21,tsw:4},
};
/* silueta zhora (tak ho vidíš zo zeme), v presných pomeroch dĺžky a rozpätia */
function planeSVG(c,o){
  if(c.code==="SLEIGH"){const b=o.box||200;return `<g font-family="Apple Color Emoji,Segoe UI Emoji,Noto Color Emoji,sans-serif" text-anchor="middle"><text x="${b/2}" y="${b*.62}" font-size="${b*.42}">🛷</text><text x="${b*.36}" y="${b*.46}" font-size="${b*.26}">🎅</text><text x="${b*.82}" y="${b*.4}" font-size="${b*.2}">🦌</text><text x="${b*.2}" y="${b*.22}" font-size="${b*.1}">✨</text><text x="${b*.86}" y="${b*.78}" font-size="${b*.09}">⭐</text></g>`}
  const box=o.box||200,cx=box/2,cy=box/2,col=o.body||"#f4f7ff",acc=o.acc||"#3d7bff",sh=o.shade||"#c9d3ea",id=o.id||"p";
  if(c.fam==="heli"){
    const k=(box*.84)/Math.max(c.len,c.span),L=c.len*k,R=c.span*k/2,bw=L*.26,by=cy-L*.5;
    return `<g filter="url(#ds${id})"><path d="M${cx} ${by} C${cx+bw*.62} ${by} ${cx+bw*.55} ${by+L*.42} ${cx+bw*.2} ${by+L*.48} L${cx+bw*.08} ${by+L*.98} L${cx-bw*.08} ${by+L*.98} L${cx-bw*.2} ${by+L*.48} C${cx-bw*.55} ${by+L*.42} ${cx-bw*.62} ${by} ${cx} ${by}Z" fill="url(#bg${id})"/>
      <rect x="${cx-bw*.5}" y="${by+L*.9}" width="${bw}" height="${L*.04}" rx="2" fill="${acc}"/>
      <ellipse cx="${cx}" cy="${by+L*.12}" rx="${bw*.32}" ry="${L*.07}" fill="#1b2340" opacity=".85"/></g>
      <circle cx="${cx}" cy="${by+L*.3}" r="${R}" fill="${acc}" opacity=".10" stroke="${acc}" stroke-opacity=".35"/>
      ${[0,45,90,135].map(a=>`<rect x="${cx-R}" y="${by+L*.3-1.6}" width="${R*2}" height="3.2" rx="1.6" fill="#2a3352" opacity=".8" transform="rotate(${a+15} ${cx} ${by+L*.3})"/>`).join("")}
      <circle cx="${cx}" cy="${by+L*.3}" r="${bw*.14}" fill="${acc}"/>`;
  }
  const P=PILOT_SPEC[c.code]||SPEC[c.fam]||SPEC.twin,k=(box*.86)/Math.max(c.len,c.span),L=c.len*k,hs=c.span*k/2,w=Math.max(4,P.fw*L),y0=cy-L/2,y1=cy+L/2;
  const t=a=>Math.tan(a*Math.PI/180),rLE=y0+P.wp*L,c0=P.rc*L,c1=P.tc*L,tLE=rLE+(hs-w/2)*t(P.sw);
  const le=x=>rLE+(x-w/2)*t(P.sw);
  let s=`<g filter="url(#ds${id})">`;
  // krídla
  const wing=sg=>`M${cx+sg*w/2} ${rLE} L${cx+sg*hs} ${tLE} L${cx+sg*hs} ${tLE+c1} L${cx+sg*w/2} ${rLE+c0}Z`;
  s+=`<path d="${wing(1)} ${wing(-1)}" fill="url(#wg${id})"/>`;
  if(P.winglets)for(const sg of [1,-1])s+=`<path d="M${cx+sg*(hs-4)} ${tLE+c1*.66}l${sg*8} -9" fill="none" stroke="${col}" stroke-width="3" stroke-linecap="round"/>`;
  if(P.split)for(const sg of [1,-1])s+=`<path d="M${cx+sg*(hs-3)} ${tLE+c1*.7}l${sg*6} 6" fill="none" stroke="${sh}" stroke-width="2.5" stroke-linecap="round"/>`;
  if(P.tipTanks)[1,-1].forEach(sg=>s+=`<rect x="${cx+sg*hs-3}" y="${tLE-6}" width="6" height="${c1+12}" rx="3" fill="${acc}"/>`);
  // chvost
  if(P.tp){const ty=y0+P.tp*L,th=P.ts*hs,tc0=.11*L,tt=ty+th*t(P.tsw);
    s+=`<path d="M${cx+w*.3} ${ty} L${cx+th} ${tt} L${cx+th} ${tt+tc0*.45} L${cx+w*.3} ${ty+tc0}Z M${cx-w*.3} ${ty} L${cx-th} ${tt} L${cx-th} ${tt+tc0*.45} L${cx-w*.3} ${ty+tc0}Z" fill="url(#wg${id})"/>`}
  if(P.canard)s+=`<path d="M${cx+w*.4} ${y0+L*.24} L${cx+hs*.38} ${y0+L*.3} L${cx+hs*.38} ${y0+L*.33} L${cx+w*.4} ${y0+L*.32}Z M${cx-w*.4} ${y0+L*.24} L${cx-hs*.38} ${y0+L*.3} L${cx-hs*.38} ${y0+L*.33} L${cx-w*.4} ${y0+L*.32}Z" fill="url(#wg${id})"/>`;
  // motory
  for(const e of P.eng){
    if(e.rear){const pl=.16*L,pw=Math.max(5,.055*L);[1,-1].forEach(sg=>s+=`<rect x="${cx+sg*(w/2+pw*.55)-pw/2}" y="${y0+L*.66}" width="${pw}" height="${pl}" rx="${pw/2}" fill="${acc}"/>`);continue}
    if(e.tail){const pw=Math.max(5,.06*L);s+=`<rect x="${cx-pw/2}" y="${y0+L*.8}" width="${pw}" height="${.13*L}" rx="${pw/2}" fill="${acc}"/>`;continue}
    if(e.nose){const pd=(e.big?.36:.3)*L;s+=`<ellipse cx="${cx}" cy="${y0-1}" rx="${pd/2}" ry="2.2" fill="${acc}" opacity=".7"/><circle cx="${cx}" cy="${y0+2}" r="3" fill="${acc}"/>`;continue}
    [1,-1].forEach(sg=>{const x=w/2+e.at*(hs-w/2),ly=le(x);
      if(e.k==="prop"){const nl=.2*L,nw=Math.max(4,.045*L),pd=.15*L;s+=`<rect x="${cx+sg*x-nw/2}" y="${ly-nl*.35}" width="${nw}" height="${nl}" rx="${nw/2}" fill="${acc}"/><ellipse cx="${cx+sg*x}" cy="${ly-nl*.37}" rx="${pd}" ry="2" fill="${acc}" opacity=".55"/>`}
      else{const pl=(e.big?.15:.12)*L,pw=Math.max(5,(e.big?.055:.042)*L);s+=`<rect x="${cx+sg*x-pw/2}" y="${ly-pl*.62}" width="${pw}" height="${pl}" rx="${pw/2}" fill="${acc}"/><rect x="${cx+sg*x-pw/2+1}" y="${ly-pl*.62}" width="${pw-2}" height="${pl*.18}" rx="${pw/3}" fill="#0b1020" opacity=".55"/>`}});
  }
  // trup
  const bw=P.bulge?w*1.25:w,nose=P.jet?L*.16:Math.min(bw*1.3,L*.12);
  s+=`<path d="M${cx} ${y0} C${cx+bw*.5} ${y0+nose*.15} ${cx+bw/2} ${y0+nose*.6} ${cx+bw/2} ${y0+nose} L${cx+w/2} ${P.bulge?y0+L*.45:y0+nose} L${cx+w/2} ${y1-L*.2} C${cx+w/2} ${y1-L*.08} ${cx+w*.18} ${y1} ${cx} ${y1} C${cx-w*.18} ${y1} ${cx-w/2} ${y1-L*.08} ${cx-w/2} ${y1-L*.2} L${cx-w/2} ${P.bulge?y0+L*.45:y0+nose} L${cx-bw/2} ${y0+nose} C${cx-bw/2} ${y0+nose*.6} ${cx-bw*.5} ${y0+nose*.15} ${cx} ${y0}Z" fill="url(#bg${id})"/>`;
  s+=`<path d="M${cx} ${y0+nose*.35} C${cx+bw*.3} ${y0+nose*.4} ${cx+bw*.32} ${y0+nose*.7} ${cx+bw*.26} ${y0+nose*.8} L${cx-bw*.26} ${y0+nose*.8} C${cx-bw*.32} ${y0+nose*.7} ${cx-bw*.3} ${y0+nose*.4} ${cx} ${y0+nose*.35}Z" fill="#1b2340" opacity=".8"/>`;
  s+=`<rect x="${cx-1}" y="${y1-L*.17}" width="2" height="${L*.15}" fill="${acc}"/>`;
  if(c.code==="A388")for(const sg of [1,-1])s+=`<path d="M${cx+sg*w*.28} ${y0+L*.16}v${L*.58}" fill="none" stroke="${acc}" stroke-width="2" stroke-dasharray="1 3" opacity=".65"/>`;
  if(c.code==="E3TF")s+=`<ellipse cx="${cx}" cy="${y0+L*.68}" rx="${L*.11}" ry="${L*.11}" fill="${acc}" stroke="#fff" stroke-width="2"/>`;
  s+="</g>";
  return s;
}
function svgDefs(id,col,sh,acc){
  return `<filter id="ds${id}" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="4" dy="8" stdDeviation="5" flood-color="#000" flood-opacity=".35"/></filter>
  <linearGradient id="bg${id}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${sh}"/><stop offset=".45" stop-color="${col}"/><stop offset="1" stop-color="${sh}"/></linearGradient>
  <linearGradient id="wg${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${col}"/><stop offset="1" stop-color="${sh}"/></linearGradient>`;
}
const FRAME={c:["#e3e9f5","#8d9bb8"],u:["#a8f5c6","#1f9e5a"],r:["#a9d4ff","#2f6fd6"],e:["#e3a8ff","#7b3fe4"],l:["#fff1a8","#d9a000"]};
// 🌙🌅🎯🏠❄️ formy kartičky – odomknú sa podmienkou pri stretnutí (vedomosti o oblohe, nie náhoda)
const FORMS=[["n","🌙","Noc","po zotmení, aspoň 20° nad obzorom"],["g","🌅","Zlatá hodinka","okolo východu alebo západu slnka"],["z","🎯","Nad hlavou","priamo nad hlavou (80°+)"],["h","🏠","Domov","let na Slovensko"],["f","❄️","Mráz","keď je vonku pod 0 °C"],
  // formy počasia (v160): podľa aktuálneho počasia v mieste hráča (Open-Meteo)
  ["o","🌫️","Hmla","keď je hmla alebo dohľadnosť pod 1,5 km"],["d","🌧️","Dážď","keď prší alebo je búrka"],["s","🌨️","Sneh","keď sneží"],["c","☁️","Nad mrakmi","nízka oblačnosť zakrýva oblohu (85 %+)"],["w","💨","Víchor","keď fúka vietor 40 km/h a viac"]];
// pozadie formy (maľba) majú len pôvodné formy; ostatné dostanú farebný tón a efekt počasia
const FORM_BG=new Set(["n","g","z","h","f"]);
const SEATSX={A306:48,E390:26,R135:0,AN30:0,A124:150,IL76:50,BLCF:113,A3ST:47,A337:51,K35R:90,E3TF:0,C17:77,A400:37,C130:20,C30J:20,AN12:20,MD11:90,B748:137,B744:120};
const SVGE=s=>String(s??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
function wrapLines(s,n){const out=[];let l="";for(const w of String(s).replace(/(\d) (?=\d{3}\b)/g,"$1\u00a0").replace(/ (\d{1,4}[.,]?)$/,"\u00a0$1").split(" ")){if((l+" "+w).trim().length>n&&l){out.push(l);l=w}else l=(l+" "+w).trim()}if(l)out.push(l);return out}
/* celá kartička ako SVG (rovnaká v appke aj pri zdieľaní) */
// kúpené rámy z obchodu (vonkajší okraj kartičky)
const FRAMES_SHOP={fr_tatry:["#eef4ff","#5b7da8"],fr_dunaj:["#5fd3f0","#0a4a7a"],fr_noc:["#ffcf4f","#1b1f4a"]};
// skráti text po slove (nie uprostred slova)

/* Collector Edition: rozdielne výtvarné motívy podľa rarity, žiadne vymyslené drop rate. */
const CARD_ART_REV=new URL(document.currentScript.src).search;
const COLLECTOR_TIER={
  c:{label:"SKY CLASSIC",sign:"●",hue:"#b7d2ff",low:"#27395c"},
  u:{label:"DISCOVERY",sign:"◆",hue:"#70ffcf",low:"#083d3a"},
  r:{label:"RARE SIGNAL",sign:"✦",hue:"#82c5ff",low:"#0c2b6d"},
  e:{label:"EPIC FLIGHT",sign:"✧",hue:"#d6a6ff",low:"#40216b"},
  l:{label:"SKY LEGEND",sign:"♛",hue:"#ffe5a3",low:"#5b3512"}
};
function collectorEditionArt(k,v,mini=false){
  const r=typeTier(k),t=COLLECTOR_TIER[r],sh=!!(v&&v.shiny);
  const w=mini?200:528,h=mini?170:330,x=mini?0:36,y=mini?0:104;
  const cx=x+w/2,cy=y+h/2;
  if(!v)return "";
  let a="";
  if(r==="c"){a=`<path d="M${x+12} ${y+h*.64}Q${cx} ${y+h*.31} ${x+w-12} ${y+h*.64}" fill="none" stroke="${t.hue}" stroke-opacity=".21" stroke-width="${mini?2:4}"/>`;}
  if(r==="u"){for(let i=0;i<5;i++){let dx=x+15+i*w/5;a+=`<path d="M${dx} ${y+10}l${w*.23} ${h*.23}l-${w*.23} ${h*.23}l-${w*.23} -${h*.23}Z" fill="none" stroke="${t.hue}" stroke-opacity=".25" stroke-width="2"/>`}}
  if(r==="r"){for(let i=0;i<7;i++){let rad=(mini?19:38)+i*(mini?10:23);a+=`<circle cx="${cx}" cy="${cy}" r="${rad}" fill="none" stroke="${t.hue}" stroke-opacity="${.30-i*.027}" stroke-dasharray="${mini?"4 8":"12 18"}" stroke-width="${mini?1.5:2.8}"/>`}}
  if(r==="e"){for(let i=0;i<7;i++){const yy=y+15+i*h/7,dx=i%2?w*.24:w*.12;a+=`<path d="M${x-30} ${yy}L${cx+dx} ${yy-h*.18}L${x+w+20} ${yy}" fill="none" stroke="${t.hue}" stroke-opacity=".21" stroke-width="${mini?2:4}"/>`}a+=`<path d="M${cx} ${y+5}L${x+w-12} ${cy}L${cx} ${y+h-5}L${x+12} ${cy}Z" fill="none" stroke="${t.hue}" stroke-opacity=".35" stroke-width="3"/>`;}
  if(r==="l"){for(let i=0;i<14;i++){let ang=i*Math.PI*2/14;let x1=cx+Math.cos(ang)*w*.21,y1=cy+Math.sin(ang)*h*.33,x2=cx+Math.cos(ang)*w*.63,y2=cy+Math.sin(ang)*h*.78;a+=`<path d="M${x1.toFixed(1)} ${y1.toFixed(1)}L${x2.toFixed(1)} ${y2.toFixed(1)}" stroke="${t.hue}" stroke-opacity=".24" stroke-width="${mini?2:4}"/>`}a+=`<circle cx="${cx}" cy="${cy}" r="${mini?67:147}" fill="none" stroke="${t.hue}" stroke-opacity=".3" stroke-width="${mini?3:7}"/>`;}
  if(sh){for(let i=0;i<9;i++){const h0=hash(k+"foil"+i),xx=x+(h0%w),yy=y+((h0>>>7)%h),z=mini?3:8;a+=`<path d="M${xx} ${yy-z}L${xx+z} ${yy}L${xx} ${yy+z}L${xx-z} ${yy}Z" fill="#fff" opacity=".65"/>`;}}
  return a;
}
function collectorRevealTitle(k,v){
  if(v.shiny)return "✨ PRIZMATICKÝ ÚLOVOK!";
  if(v.seq===1)return "👑 PRVÝ NA SLOVENSKU!";
  return ({c:"✈️ NOVÝ OBJAV",u:"◆ NEZVYČAJNÝ OBJAV",r:"💠 VZÁCNY ÚLOVOK!",e:"⚡ EPICKÝ ÚLOVOK!",l:"👑 LEGENDA JE TVOJA!"})[typeTier(k)];
}

// Kulisy sú spoločné pre sériu. Silueta, uhol letu a zberateľské prvky patria konkrétnej karte.
const FORM_ART={
  n:{ink:"#e2c9ff",dark:"#160d35",metal:"#8b62dd",mark:'<path d="M16 2a10 10 0 1 0 10 15A10 10 0 0 1 16 2Z"/><path d="M23 5v6m-3-3h6"/>'},
  g:{ink:"#ffddb0",dark:"#30150f",metal:"#d88949",mark:'<path d="M5 19h22M9 23h14M10 16a6 6 0 0 1 12 0M16 4v4m-9 2 3 2m15-2-3 2"/>'},
  z:{ink:"#b6fff7",dark:"#062431",metal:"#4bbac6",mark:'<circle cx="16" cy="14" r="7"/><path d="M16 2v7m0 10v7M4 14h7m10 0h7"/>'},
  h:{ink:"#daffbc",dark:"#102b26",metal:"#79a66d",mark:'<path d="m3 22 9-14 5 7 4-9 8 16H3Zm6-9 3 2 3-2"/>'},
  f:{ink:"#e0f9ff",dark:"#0d233d",metal:"#87bfdc",mark:'<path d="M16 3v22M6 8l20 12M6 20 26 8M12 5l4 4 4-4m-8 18 4-4 4 4"/>'},
  o:{ink:"#eef2f5",dark:"#1c2328",metal:"#9aa7b1",mark:'<path d="M4 10h24M2 16h28M5 22h22"/>'},
  d:{ink:"#cfe6ff",dark:"#0b1a2e",metal:"#5d86b8",mark:'<path d="M8 11a8 8 0 0 1 16 0H8ZM10 16l-2 6m8-6-2 6m8-6-2 6"/>'},
  s:{ink:"#ffffff",dark:"#14223a",metal:"#b9cfe8",mark:'<path d="M16 4v24M6 10l20 12M6 22 26 10"/><circle cx="16" cy="16" r="3"/>'},
  c:{ink:"#f4f8ff",dark:"#16274a",metal:"#8ea6d4",mark:'<path d="M7 22a5 5 0 0 1 1-10 7 7 0 0 1 13-2 5 5 0 0 1 4 12Z"/><path d="M16 2v5"/>'},
  w:{ink:"#d9fff1",dark:"#0e2a2a",metal:"#6fbfa5",mark:'<path d="M3 11h17a4 4 0 1 0-4-4M3 17h23a4 4 0 1 1-4 4M3 23h11"/>'}
};
// efekt počasia na kartičke (pevný vzor, rovnaký pri každom vykreslení)
const FORM_FX=(()=>{let seed=11;const r=()=>(seed=(seed*16807)%2147483647)/2147483647,n=(k,f)=>Array.from({length:k},f).join("");
  return {
    d:`<g data-card-fx="d" stroke="#e3f1ff" stroke-width="2" stroke-linecap="round" opacity=".62">${n(64,()=>{const x=17+r()*386,y=72+r()*330;return `<path d="M${x.toFixed(0)} ${y.toFixed(0)}l-8 22"/>`})}</g>`,
    s:`<g data-card-fx="s" fill="#ffffff" opacity=".8">${n(60,()=>`<circle cx="${(17+r()*386).toFixed(0)}" cy="${(72+r()*346).toFixed(0)}" r="${(1+r()*2.6).toFixed(1)}"/>`)}</g>`,
    o:`<g data-card-fx="o" fill="#e9eef2">${n(5,(_,i)=>`<rect x="17" y="${110+i*62}" width="386" height="${34+(i%2)*16}" opacity="${(.26+.06*(i%3)).toFixed(2)}"/>`)}</g>`,
    c:`<g data-card-fx="c" fill="#f3f7ff" opacity=".6">${n(11,(_,i)=>`<circle cx="${17+i*38}" cy="${404-((i*37)%22)}" r="${30+((i*13)%18)}"/>`)}</g>`,
    w:`<g data-card-fx="w" fill="none" stroke="#e5fff5" stroke-width="2.6" stroke-linecap="round" opacity=".7">${n(7,(_,i)=>{const y=110+i*44,x=40+((i*71)%120);return `<path d="M${x} ${y}h${110+((i*53)%90)}c26 0 26-22 6-22"/>`})}</g>`
  }})();
const CARD_ILLUSTRATIONS={
  "CL60:":"cl60",
  "LJ45:":"lj45",
  "F16:":"f16-original",
  "F35:":"f35-original",
  "GRIF:":"grif",
  "EUFI:":"eufi",
  "C130:":"c130-original",
  "C30J:":"c30j",
  "A139:":"a139",
  "A109:":"a109",
  "A169:":"a169",
  "A189:":"a189",
  "R22:":"r22",
  "R44:":"r44",
  "R66:":"r66",
  "A400:":"a400-original",
  "C295:":"c295-original",
  "C27J:":"c27j",
  "L39:":"l39-original",
  "L159:":"l159",
  "MI8:":"mi8-original",
  "H60:":"h60-original",
  "H47:":"h47",
  "D328:":"d328",
  "W3:":"w3-original",
  "M28:":"m28-original",
  "A124:":"a124",
  "FA7X:":"fa7x",
  "F900:":"f900",
  "AS50:":"as50",
  "B06:":"b06",
  "B429:":"b429-original",
  "EC25:":"ec25",
  "MI24:":"mi24-original",
  "K35R:":"k35r",
  "R135:":"r135",
  "E3TF:":"e3tf",
  "AN12:":"an12-original",
  "E390:":"e390",
  "A306:":"a306-original",
  "Q4:":"q4",
  "P06T:":"p06t",
  "F100:":"f100-original",
  "DC6:":"dc6-original",
  "BL13:":"bl13",
  "L13S:":"l13s",
  "SF34:":"sf34",
  "AN30:":"an30-original",
  "UH1Y:":"uh1y-original",
  "PC7:":"pc7-original",
  "DA42:":"da42",
  "PA34:":"pa34",
  "PZ04:":"pz04",
  "AN2:":"an2-original",
  "P28A:":"p28a-original",
  "SR22:":"sr22",
  "C208:":"c208-original",
  "A3ST:":"a3st",
  "A337:":"a337",
  "B779:":"b779-original",
  "BE20:":"be20",
  "B350:":"b350",
  "BLCF:":"blcf",
  "TBM9:":"tbm9",
  "M600:":"m600",
  "CRJ2:":"crj2",
  "CRJ7:":"crj7",
  "CRJ9:":"crj9",
  "L410:":"l410-original",
  "C172:":"c172-original",
  "C152:":"c152",
  "C140:":"c140",
  "Z26:":"z26",
  "Z42:":"z42",
  "Z37:":"z37",
  "Z37T:":"z37t",
  "SHRK:":"shrk",
  "WT9:":"wt9",
  "SD4:":"sd4",
  "MD11:":"md11-original",
  "B752:":"b752",
  "B734:":"b734",
  "B735:":"b735",
  "EC35:":"ec35",
  "EC45:":"ec45",
  "AT72:":"at72",
  "B3XM:":"b3xm",
  "F2TH:":"f2th",
  "A359:":"a359",
  "C25B:":"c25b",
  "LJ60:":"lj60",
  "C5M:":"c5m-original",
  "DV20:":"dv20-original",
  "DA40:":"da40",
  "B762:":"b762",
  "B763:":"b763-original",
  "B764:":"b764",
  "PC12:":"pc12-original",
  "GLF5:":"glf5",
  "GLF6:":"glf6",
  "GA6C:":"ga6c",
  "GA7C:":"ga7c",
  "GLEX:":"glex",
  "GL5T:":"gl5t",
  "GL7T:":"gl7t",
  "CL35:":"cl35",
  "C68A:":"c68a",
  "C680:":"c680",
  "C56X:":"c56x",
  "C25A:":"c25a",
  "C510:":"c510",
  "E55P:":"e55p",
  "E50P:":"e50p",
  "PC24:":"pc24",
  "A343:":"a343-original",
  "A346:":"a346",
  "IL76:":"il76-original",
  "E190:":"e190-original",
  "E195:":"e195",
  "E290:":"e290",
  "E295:":"e295",
  "E75L:":"e75l",
  "B788:":"b788",
  "B789:":"b789-original",
  "B78X:":"b78x",
  "A332:":"a332",
  "A333:":"a333-original",
  "A338:":"a338",
  "A339:":"a339",
  "B772:":"b772-original",
  "B77L:":"b77l",
  "BCS1:":"bcs1",
  "BCS3:":"bcs3-original",
  "C17:":"c17-original",
  "A318:":"a318-original",
  "A319:":"a319-original",
  "A320:":"a320-original",
  "A321:":"a321-original",
  "A20N:":"a20n-original",
  "A21N:":"a21n-original",
  "A35K:":"a35k-original",
  "A388:":"a388-original",
  "B744:":"b744-original",
  "B748:":"b748-original",
  "B77W:":"b77w-original",
  "B737:":"b737-original",
  "B738:":"b738-original",
  "B739:":"b739-original",
  "B39M:":"b39m-original",
  "B38M:":"b38m-original",
  "A388:n":"a388-n",
  "AT43:":"at43-original",
  "AT75:":"at75-original",
  "AT76:":"at76-original",
  "DH8D:":"dh8d-original",
  "AT76:g":"at76-g",
  "AT76:z":"at76-z",
  "AT76:f":"at76-f",
  "Z43:":"z43-original",
  "Z43:h":"z43-h"
};
const FORM_POSES={
  n:{x:226,y:266,size:260,angle:24,body:"#e6edff"},
  g:{x:212,y:220,size:333,angle:-21,body:"#fff5d6"},
  z:{x:210,y:245,size:335,angle:0,body:"#ecfffd"},
  h:{x:220,y:206,size:278,angle:28,body:"#f6ffe9"},
  f:{x:200,y:237,size:286,angle:-41,body:"#f0fcff"}
};
let cardRenderSerial=0;
function hasCardForm(v,k){
  return !!(v?.n&&Object.prototype.hasOwnProperty.call(FORM_ART,k)&&(v.forms?.[k]||(k==="n"&&v.night)));
}
function cardCoverForm(v){
  if(v?.coverForm==="-")return "";
  if(hasCardForm(v,v?.coverForm))return v.coverForm;
  const newest=FORMS.filter(([k])=>hasCardForm(v,k))
    .sort(([a],[b])=>(v.forms?.[b]||(b==="n"&&v.night)||0)-(v.forms?.[a]||(a==="n"&&v.night)||0));
  return newest[0]?.[0]||"";
}
// ilustrácia typu: vlastná pre formu, inak základná ilustrácia typu (forma sa naznačí tónom), až potom všeobecné pozadie formy
// Celoplošné maľby 2:3 (800×1200) cez celú kartičku: "KÓD:forma" → súbor, lesklá má kľúč "KÓD:x".
// Forma bez vlastnej celoplošnej maľby ostáva v pôvodnom vzhľade.
const CARD_FULL={
  "B738:":"b738-full",
  "B738:n":"b738-full-n",
  "B738:g":"b738-full-g",
  "B738:s":"b738-full-s",
  "A21N:":"a21n-full",
  "A21N:n":"a21n-full-n",
  "A21N:g":"a21n-full-g",
  "A21N:f":"a21n-full-f",
  "B77W:":"b77w-full",
  "B77W:n":"b77w-full-n",
  "B77W:g":"b77w-full-g",
  "B77W:f":"b77w-full-f"
};
function cardFull(code,form,shiny){return shiny&&CARD_FULL[code+":x"]||CARD_FULL[code+":"+(form||"")]||""}
// maľba, ktorú kartička naozaj ukáže (celoplošná má prednosť)
function cardFaceURL(form,code,small,shiny){
  const full=cardFull(code,form,shiny);
  return full?"lib/card-art/"+(small?"sm/":"")+full+".webp"+CARD_ART_REV:cardArtURL(form,code,small,shiny);
}
// Typy mimo Atlasu (napr. BE9L, P46T, E35L) dostanú maľbu najpodobnejšieho lietadla; ak typ nepoznáme vôbec, rozhodne rodina.
// v233: vlastné maľby pre vzácne typy mimo Atlasu a biznis jety, ktoré hráči stretli (U2 … H25C)
const CARD_ALIAS={"U2":"u2","AN22":"an22","B2":"b2","VC25":"vc25","F18":"f18","F15":"f15","P8":"p8","CN35":"cn35","DC3":"dc3","JU52":"ju52","B742":"b742","B778":"b778","SU95":"su95","E3CF":"e3cf","B52":"b52","A225":"a225","AN26":"an26","C650":"c650","H25C":"h25c","P208":"c172","EV97":"c172","C42":"c172","SIRA":"p28a","E35L":"bizjet","E545":"bizjet","E550":"bizjet","E55P":"bizjet","BE40":"bizjet","PRM1":"bizjet","HA4T":"bizjet","H25B":"bizjet","C750":"bizjet","C700":"bizjet","C25C":"bizjet","C525":"bizjet","C501":"bizjet","C550":"bizjet","C551":"bizjet","C560":"bizjet","FA10":"bizjet","FA20":"bizjet","FA50":"bizjet","FA8X":"bizjet","GLF4":"bizjet","GL6T":"bizjet","CL30":"bizjet","LJ31":"bizjet","LJ35":"bizjet","LJ40":"bizjet","LJ55":"bizjet","LJ70":"bizjet","LJ75":"bizjet","HDJT":"bizjet","SF50":"bizjet","G150":"bizjet","G280":"bizjet","GALX":"bizjet","C25M":"bizjet","C55B":"bizjet","ASTR":"bizjet","WW24":"bizjet","E135":"bizjet","E145":"bizjet","BE9L":"kingair","BE9T":"kingair","BE10":"kingair","BE30":"kingair","BE99":"kingair","BE1900":"kingair","B190":"kingair","PAY1":"kingair","PAY2":"kingair","PAY3":"kingair","PAY4":"kingair","MU2":"kingair","C425":"kingair","C441":"kingair","AC90":"kingair","AC95":"kingair","P180":"kingair","PA42":"kingair","P46T":"tbm","PA46":"tbm","TBM7":"tbm","TBM8":"tbm","TBM9":"tbm","EPIC":"tbm","KODI":"tbm","M500":"tbm","PC21":"tbm","C208":"c208","PC6T":"c208","C206":"c208","C207":"c208","C210":"c208","GA8":"c208","C150":"c172","C152":"c172","C162":"c172","C170":"c172","C172":"c172","C175":"c172","C177":"c172","C180":"c172","C182":"c172","C82R":"c172","C185":"c172","P210":"c172","SKRA":"c172","P28B":"p28a","P28R":"p28a","P28T":"p28a","P32R":"p28a","P32T":"p28a","PA32":"p28a","PA24":"p28a","PA38":"p28a","M20P":"p28a","M20T":"p28a","BE33":"p28a","BE35":"p28a","BE36":"p28a","BE23":"p28a","BE24":"p28a","SR20":"p28a","TB10":"p28a","TB20":"p28a","TB21":"p28a","AC11":"p28a","TOBA":"p28a","RV6":"p28a","RV7":"p28a","RV8":"p28a","RV9":"p28a","RV10":"p28a","DA40":"p28a","DA50":"p28a","G115":"p28a","CP10":"p28a","CP30":"p28a","MS89":"p28a","DA62":"twin","PA44":"twin","PA30":"twin","PA31":"twin","PA34":"twin","PA23":"twin","BE58":"twin","BE55":"twin","BE60":"twin","BE76":"twin","C310":"twin","C340":"twin","C414":"twin","C421":"twin","P68":"twin","AEST":"twin","EC30":"heli","EC20":"heli","AS55":"heli","AS50":"heli","B06":"heli","B407":"heli","B505":"heli","MD52":"heli","MD60":"heli","H500":"heli","A119":"heli","EN48":"heli","EN28":"heli","G2CA":"heli","BK17":"h135","EC35":"h135","EC45":"h135","H145":"h135","A109":"h135","AS65":"aw139","EC55":"aw139","EC75":"aw139","H160":"aw139","S76":"aw139","A139":"aw139","S92":"h225","AS32":"h225","EC25":"h225","NH90":"h225","B412":"uh1y","B212":"uh1y","UH1":"uh1y","H1":"uh1y","A310":"a306","A30B":"a306","A3ST":"a306","B733":"b737c","B734":"b737c","B735":"b737c","B736":"b737c","B37M":"b38m","B753":"b757","A342":"a343","A345":"a343","CRJX":"crj","CRJ1":"crj","E170":"e190","E175":"e190","E75S":"e190","E75L":"e190","AT45":"at43","AT46":"at43","AT73":"at76","DH8A":"dh8d","DH8B":"dh8d","DH8C":"dh8d","SB20":"regio","SF34":"regio","J328":"do328","F70":"f100","MD81":"f100","MD82":"f100","MD83":"f100","MD87":"f100","MD88":"f100","MD90":"f100","B712":"f100","DC93":"f100","DC95":"f100","DC10":"md11","IL78":"il76","C30J":"c130","L100":"c130","B78X":"b789","A332":"a333"};
const CARD_FAMILY_ART={heli:"heli",rj:"bizjet",ga:"p28a",twinW:"b789"};
// Tieto typy majú vlastné SVG profily (nejde o fotografie konkrétnych strojov).
const BIZJET_PROFILES=new Set(["H25B","C25C"]);
function usesA350Pearl(code,form,shiny){
  return !!shiny&&code==="A359"&&(!form||form==="n");
}
function cardIllustration(code,form,shiny){
  if(usesA350Pearl(code,form,shiny))return "a359-shiny";
  if(BIZJET_PROFILES.has(code))return code.toLowerCase();
  const own=CARD_ILLUSTRATIONS[code+":"+form]||CARD_ILLUSTRATIONS[code+":"];
  if(own)return own;
  if(typeof CAT!=="undefined"&&CAT[code])return "";
  if(CARD_ALIAS[code])return CARD_ALIAS[code];
  try{return CARD_FAMILY_ART[catGuess(code).fam]||""}catch(e){return ""}
}
// UX-04: v mriežke zbierky stačí náhľad 480 px (4× menej dát), plná ilustrácia len v detaile
const FLIGHT_COPPER="flight-copper";
function usesFlightCopper(code,form){return code==="A320"&&form==="g"}
function cardArtURL(form,code,small,shiny){
  if(usesFlightCopper(code,form))return "lib/card-art/"+(small?"sm/":"")+FLIGHT_COPPER+".webp"+CARD_ART_REV;
  if(BIZJET_PROFILES.has(code))return "lib/aircraft-art/"+code.toLowerCase()+".svg"+CARD_ART_REV;
  return "lib/card-art/"+(small?"sm/":"")+(cardIllustration(code,form,shiny)||(FORM_BG.has(form)?form:"classic"))+".webp"+CARD_ART_REV
}
async function cardExportSVG(k,v,opt){
  let artHref="";
  try{
    const response=await fetch(cardFaceURL(cardCoverForm(v),catGuess(k).code,false,v.shiny),{signal:AbortSignal.timeout(3500)});
    if(response.ok){
      const blob=await response.blob();
      artHref=await new Promise((resolve,reject)=>{
        const reader=new FileReader();
        reader.onload=()=>resolve(reader.result);
        reader.onerror=reject;
        reader.readAsDataURL(blob);
      });
    }
  }catch(error){} // Pri nedostupnej kulise ostáva v exporte vektorová kresba.
  return cardSVG(k,v,{...opt,artHref});
}
// Emblém a rytina sa menia podľa vzácnosti aj pri zvolenej forme a kúpenom ráme.
const TIER_MARKS={
  c:'<circle cx="12" cy="12" r="4"/>',
  u:'<path d="m12 3 8 9-8 9-8-9Z"/>',
  r:'<path d="m12 1 3 8 8 3-8 3-3 8-3-8-8-3 8-3Z"/>',
  e:'<path d="m12 2 9 5v10l-9 5-9-5V7Z M3 7l9 10 9-10 M7 4l5 13 5-13"/>',
  l:'<path d="m2 7 5 5 5-9 5 9 5-5-3 13H5Z"/>'
};
const TIER_ENGRAVING={
  c:"",
  u:'<path d="m17 115 30-30h39 m250 322h43l24-24" stroke-width="3"/>',
  r:'<path d="M17 140V110l38-38h59 M305 420h85l13-13v-43 M17 155v9m386 174v12" stroke-width="4"/>',
  e:'<path d="m17 144 71-72h38M17 127l55-55 M284 420h51l68-68 M350 420l53-53" stroke-width="3"/>',
  l:'<path d="M17 146V111l39-39h68 M17 124l52-52 M279 420h69l55-55v-30 M367 420l36-36" stroke-width="5"/><path d="M102 79h16m-8-8v16M303 414h16m-8-8v16" stroke-width="2"/>'
};
function cardTierStamp(r,locked){
  const ink=COLLECTOR_TIER[r].hue;
  const name=(locked?"Zamknutá":RAR[r].n).toUpperCase();
  const right=389, textWidth=Math.max(59,Math.ceil(name.length*10.5)), x=right-textWidth-48;
  return `<path d="M${x+10} 376H389V410H${x}V386Z" fill="#080d19" fill-opacity=".93" stroke="${ink}" stroke-opacity="${locked?.5:.9}"/>
    <g transform="translate(${x+11} 382) scale(.9)" fill="none" stroke="${ink}" stroke-width="1.7" stroke-linejoin="round">${TIER_MARKS[r]}</g>
    <text data-card-tier-label="" x="${x+36}" y="399" fill="${ink}" font-size="15" font-weight="800" letter-spacing=".7" textLength="${textWidth}" lengthAdjust="spacingAndGlyphs">${name}</text>`;
}
function cardStars(level,id){
  if(!level)return "";
  const max=level===4,stroke=max?"#ffe4a1":"#859abb";
  const stars=Array.from({length:4},(_,i)=>`<path data-level-star="${i<level?"earned":"empty"}" transform="translate(${259+35*i} 540)" d="M0-12 3.6-4 12-3.6 5.5 2 7.5 11 0 6.5-7.5 11-5.5 2-12-3.6-3.6-4Z" fill="${i<level?`url(#stars${id})`:"#151e30"}" stroke="${i<level?"#ffe4a1":"#7083a0"}" stroke-width="1.3"/>`).join("");
  return `<defs><linearGradient id="stars${id}" x2="0" y2="1"><stop stop-color="#fff6dc"/><stop offset=".48" stop-color="#ffd47c"/><stop offset="1" stop-color="#b8752f"/></linearGradient></defs>
    <path d="M244 520H379L394 534V563H230V535Z" fill="${max?"#39250f":"#0b1221"}" stroke="${stroke}" stroke-opacity="${max?1:.65}"/>
    ${stars}
    ${max?'<path d="m237 553 6 4m-7-10 7 4m144 2-6 4m7-10-7 4" fill="none" stroke="#ffe4a1" stroke-width="1.5"/>':""}`;
}
function cardFoil(id,scene,pearl){
  if(scene)return `<g data-card-foil="scene" fill="none" opacity="${pearl?.36:1}">
    <path d="M-4 340 215 65m-124 356L374 67m-118 356 162-199" stroke="url(#foil${id})" stroke-width="34" opacity=".24"/>
    <path d="M-4 340 215 65m-124 356L374 67m-118 356 162-199" stroke="url(#foil${id})" stroke-width="2" opacity=".64"/>
    <path d="M67 141v33m-16-16h32m271 144v32m-16-16h32" stroke="#fff7ff" stroke-width="2"/>
    </g>`;
  return `<g data-card-foil="label"><path d="M17 329h159l-18 33H17Z" fill="#101626" stroke="url(#foil${id})" stroke-width="2"/>
    <path d="m34 335 2.7 7.3 7.3 2.7-7.3 2.7-2.7 7.3-2.7-7.3-7.3-2.7 7.3-2.7Z" fill="url(#foil${id})"/>
    <text x="51" y="351" fill="#fff0ff" font-size="18" font-weight="850" letter-spacing="2">LESKLÁ</text></g>`;
}
// Podpis kartičky: čiara preletu a rytý horizont sú statické aj v exporte.
function cardFlightEngraving(r,form,shiny,moment){
  if(!moment&&!shiny&&form!=="g"&&!["r","e","l"].includes(r))return "";
  return `<g aria-hidden="true" data-flight-engraving="" fill="none" stroke="currentColor">
    <g opacity=".45"><path d="M66 129h108m72 0h108M73 135h66m142 0h66M90 141h34m172 0h34M181 129l29 14 29-14" stroke-width="1.6"/>
    <path d="M156 121a68 68 0 0 1 108 0m-94-10 3 6m14-14 3 7m20-10v7m20-4-3 7m20 1-3 6" stroke-width="2"/></g>
    <path data-flight-trace="" d="M46 331C109 326 130 280 187 268S275 245 369 177" pathLength="100" stroke-width="2" stroke-opacity=".58" stroke-linecap="round"/>
    <circle cx="46" cy="331" r="3" stroke-opacity=".6"/><circle cx="369" cy="177" r="4" stroke-opacity=".65"/>
  </g>`;
}
function cardScene(k,v,id,form,ink,dark,metal,href,locked,small,moment){
  const c=catGuess(k);
  const pearl=usesA350Pearl(k,form,v.shiny);
  const art=locked?"":href===undefined?cardArtURL(form,k,small,v.shiny):href;
  const illustrated=!!(art&&cardIllustration(k,form,v.shiny)&&!usesFlightCopper(k,form));
  const formTint=illustrated&&!pearl&&form&&!CARD_ILLUSTRATIONS[k+":"+form]?(FORM_ART[form]||{}).metal:"";
  const mirrored=!form&&!illustrated&&hash(k+"scene")%2===1;
  const pose=FORM_POSES[form]||{x:210,y:245,size:328,angle:[-34,-24,23,34][hash(k)%4],body:"#f8fcff"};
  const size=illustrated?220:pose.size,half=size/2;
  const x=illustrated?210:pose.x,y=illustrated?245:pose.y;
  const body=locked?"#aabdd5":pose.body,shade=locked?"#465f80":metal;
  const silhouette=`<g opacity="${locked?.65:1}" transform="translate(${x-half} ${y-half}) rotate(${pose.angle} ${half} ${half})">${planeSVG(c,{box:size,id,acc:ink,body,shade})}</g>`;
  const planes=svgDefs(id,body,shade,locked?"#627c99":dark);
  return `<defs>${planes}
    <clipPath id="scene${id}"><path d="M17 72H374L403 101V407L390 420H17Z"/></clipPath>
    <radialGradient id="sky${id}"><stop stop-color="${metal}"/><stop offset="1" stop-color="${dark}"/></radialGradient>
    <linearGradient id="shade${id}" x2="0" y2="1"><stop stop-color="${dark}" stop-opacity=".02"/><stop offset=".53" stop-color="${dark}" stop-opacity=".18"/><stop offset="1" stop-color="${dark}" stop-opacity=".82"/></linearGradient></defs>
    <g clip-path="url(#scene${id})" data-card-art="${illustrated?"illustration":locked?"locked":"silhouette"}">
    <rect x="17" y="72" width="386" height="348" fill="url(#sky${id})"/>
    ${illustrated&&href===undefined?silhouette.replace("<g ","<g data-card-sil "):""}
    ${art?`<image href="${SVGE(art)}" x="17" y="72" width="386" height="348" preserveAspectRatio="xMidYMid ${illustrated?"meet":"slice"}"${mirrored?' transform="translate(420 0) scale(-1 1)"':""}/>`:""}
    <rect x="17" y="72" width="386" height="348" fill="${dark}" opacity="${illustrated||usesFlightCopper(k,form)?0:form?.10:.29}"/>
    ${formTint?`<rect data-card-tint="${form}" x="17" y="72" width="386" height="348" fill="${formTint}" opacity="${FORM_BG.has(form)?.34:.5}" style="mix-blend-mode:color"/>`:""}
    ${!locked&&!pearl&&FORM_FX[form]?FORM_FX[form]:""}
    <rect x="17" y="72" width="386" height="348" fill="url(#shade${id})" opacity="${illustrated?.55:usesFlightCopper(k,form)?.72:1}"/>
    ${illustrated?"":`<g transform="translate(19 85) scale(.72 .93)">${collectorEditionArt(k,locked?null:v)}</g>`}
    <g fill="none" stroke="${ink}" stroke-opacity=".5">
      <path d="M31 129v-40h30m298 0h9l19 18v22M31 366v38h30m298 0h28v-38"/>
      <path d="M34 199v100m-4-90h8m-8 20h8m-8 20h12m-12 20h8m-8 20h8m352-90v100m-4-90h8m-8 20h8m-8 20h8m-8 20h8m-8 20h8"/>
      ${form==="z"||locked?'<circle cx="210" cy="245" r="105" stroke-dasharray="3 8"/><circle cx="210" cy="245" r="122"/><path d="M210 96v28m0 242v30M61 245h28m242 0h28"/>':""}
    </g>
    ${v.shiny?cardFoil(id,true,pearl):""}
    <g color="${ink}">${locked?"":cardFlightEngraving(typeTier(k),form,!!v.shiny,moment)}</g>
    ${illustrated?"":silhouette}
    </g><path d="M17 72H374L403 101V407L390 420H17Z" fill="none" stroke="${ink}" stroke-opacity=".57"/>
    ${locked?"":`<g fill="none" stroke="${COLLECTOR_TIER[typeTier(k)].hue}" stroke-opacity=".82">${TIER_ENGRAVING[typeTier(k)]}</g>`}`;
}
// Celoplošná kartička: maľba siaha až po rám, údaje ležia na jej pokojných okrajoch. Žiadny filter, kreslené počasie ani fóliové pruhy.
function cardFullScene(k,v,id,form,ink,dark,metal,href,small){
  const art=href===undefined?cardFaceURL(form,k,small,v.shiny):href;
  return `<defs><clipPath id="scene${id}"><rect x="7" y="7" width="406" height="574" rx="21"/></clipPath>
    <linearGradient id="sky${id}" x2="0" y2="1"><stop stop-color="${metal}"/><stop offset="1" stop-color="${dark}"/></linearGradient>
    <linearGradient id="top${id}" x2="0" y2="1"><stop stop-color="#060a14" stop-opacity=".62"/><stop offset="1" stop-color="#060a14" stop-opacity="0"/></linearGradient>
    <linearGradient id="low${id}" x2="0" y2="1"><stop stop-color="#060a14" stop-opacity="0"/><stop offset=".55" stop-color="#060a14" stop-opacity=".62"/><stop offset="1" stop-color="#060a14" stop-opacity=".86"/></linearGradient></defs>
    <g clip-path="url(#scene${id})" data-card-art="full">
    <rect x="7" y="7" width="406" height="574" fill="url(#sky${id})"/>
    ${art?`<image href="${SVGE(art)}" x="7" y="7" width="406" height="609" preserveAspectRatio="xMidYMid slice"/>`:""}
    <rect x="7" y="7" width="406" height="96" fill="url(#top${id})"/>
    <rect x="7" y="372" width="406" height="209" fill="url(#low${id})"/>
    </g>`;
}
function cardRelay(code,v){
  if(!v?.n||!v.ver||typeof KID==="function"&&KID())return null;
  return SOC.data?.relay?.find(leg=>leg.type===code&&relayStory(leg))||null;
}
function relayStory(leg){
  if(!leg||leg.k===leg.other||!Object.hasOwn(KRAJ,leg.k)||!Object.hasOwn(KRAJ,leg.other)||
     !Number.isFinite(leg.t)||leg.t<=0||leg.t>Date.now()||Date.now()-leg.t>30*86400e3)return null;
  // Doterajší server neposiela poradie miest. Nezamieňaj vlastný kraj za začiatok letu.
  const region=[leg.k,leg.other].sort().map(k=>KRAJ[k][2]+" kraj").join(" · ");
  return {region,day:new Date(leg.t).toLocaleDateString("sk-SK",{timeZone:"Europe/Bratislava"}),
    text:"Tomu istému preletu ste zamávali v dvoch krajoch."};
}
function relayStoryPanel(leg){
  const proof=relayStory(leg);
  return proof?`<section class="relayProof" aria-label="Letová štafeta"><b>Jeden prelet. Dva kraje.</b>
    <p>${esc(proof.region)}</p><p>${esc(proof.text)}</p><small>${esc(proof.day)}</small></section>`:"";
}
function relayMedallion(){
  return '<g data-relay-seal=""><rect x="26" y="82" width="124" height="24" rx="5" fill="#181621" stroke="#efc272"/><circle cx="38" cy="94" r="2.5" fill="#ffe5ae"/><path d="M41 94h12" stroke="#efc272" stroke-dasharray="2 2"/><circle cx="56" cy="94" r="2.5" fill="#ffe5ae"/><text x="64" y="98" fill="#ffe5ae" font-size="11.5" font-weight="800" letter-spacing=".7">ŠTAFETA</text></g>';
}
function cardSVG(code,v,opt={}){
  const c=catGuess(code),key=c.code,r=typeTier(key),tier=COLLECTOR_TIER[r];
  const id="card"+(++cardRenderSerial);
  const form=cardCoverForm(v),edition=FORM_ART[form],locked=!v,relay=cardRelay(key,v);
  v=v||{};
  const ink=edition?.ink||tier.hue,metal=edition?.metal||FRAME[r][1],dark=edition?.dark||tier.low;
  const custom=!opt.mini&&FRAMES_SHOP[COL.frame];
  const prestige=v.n?cardPrestige(v.n,key):0,pr=prestige?PRESTIGE_LV[prestige-1]:null;
  const edge=v.gold?"#ffcf67":pr?.[3]||custom?.[0]||(form==="g"?"#FFDBAC":tier.hue);
  const edgeMid=pr?.[4]||custom?.[1]||(form==="g"?"#B15F33":FRAME[r][1]);
  const label=form?FORMS.find(([k])=>k===form)[2]:locked?"Neulovená":v.gift&&!v.n?"Darovaná kópia":"Originál";
  // UI2: dlaždica v mriežke nesie len maľbu, kód, vzácnosť, hviezdy a väčší názov (zvyšok je v detaile)
  const lean=!!opt.mini&&typeof UI2!=="undefined"&&UI2;
  const names=wrapLines(c.name,lean?17:21);
  const size=lean?Math.min(names.length===1?50:40,Math.floor(640/Math.max(...names.map(s=>s.length)))):Math.min(names.length===1?43:33,Math.floor(595/Math.max(...names.map(s=>s.length))));
  const level=v.n?cardLvl(v.n,key):0;
  const number=c.no?"№ "+String(c.no).padStart(3,"0"):key;
  const trophy=!locked&&TROPHY.has(key);
  const description=[c.name,RAR[r].n,trophy?"Trofej":null,label,v.shiny?"Lesklá":"",level?"Hviezdy "+level+" zo 4":"",pr?pr[2]+" prestíž":"",relay?"Letová štafeta":""].filter(Boolean).join(" · ");
  const full=!locked&&!!cardFull(key,form,v.shiny);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 588" data-card-form="${form||"classic"}"${full?' data-card-full=""':""} data-card-tier="${r}" data-card-level="${level}" role="img" aria-label="${SVGE(description)}" font-family="Inter,system-ui,sans-serif">
  <defs>
    <linearGradient id="metal${id}" x2=".85" y2="1"><stop stop-color="${edge}"/><stop offset=".23" stop-color="${edgeMid}"/><stop offset=".44" stop-color="${edge}"/><stop offset=".67" stop-color="${edgeMid}"/><stop offset=".88" stop-color="${edge}"/><stop offset="1" stop-color="${edgeMid}"/></linearGradient>
    ${v.shiny?`<linearGradient id="foil${id}" x2="1" y2=".94"><stop stop-color="#ffb6e5"/><stop offset=".2" stop-color="#92e5ff"/><stop offset=".38" stop-color="#aeffdd"/><stop offset=".56" stop-color="#ffe5a0"/><stop offset=".78" stop-color="#dbb2ff"/><stop offset="1" stop-color="#b5f4ff"/></linearGradient>`:""}
    <linearGradient id="stock${id}" x2="1" y2="1"><stop stop-color="${dark}"/><stop offset=".88" stop-color="#090e18"/></linearGradient>
  </defs>
  <rect x="2" y="2" width="416" height="584" rx="26" fill="url(#${v.shiny?"foil":"metal"}${id})"/>
  <rect x="7" y="7" width="406" height="574" rx="21" fill="url(#stock${id})"/>
  ${full?cardFullScene(key,v,id,form,ink,dark,metal,opt.artHref,!!opt.mini):""}
  <rect x="12" y="12" width="396" height="564" rx="16" fill="none" stroke="${edge}" stroke-opacity="${full?.7:.36}"/>
  ${!locked&&(v.shiny||["r","e","l"].includes(r))?`<rect data-card-engraved-edge="" x="15" y="15" width="390" height="558" rx="14" fill="none" stroke="${edge}" stroke-opacity=".42" stroke-width="1"/>`:""}
  ${lean?"":`<text x="27" y="42" fill="${ink}" font-size="19" font-weight="800" letter-spacing="2">ATLAS OBLOHY</text>
  <text x="27" y="60" fill="#f6f9ff" opacity=".8" font-size="13" font-weight="600" letter-spacing="1.5">${SVGE(number)}</text>`}
  ${trophy?`<g data-card-trophy="">
    <path d="M${lean?27:106} ${lean?28:46}h82l6 6v14h-88Z" fill="#201707" stroke="${tier.hue}" stroke-opacity=".72"/>
    <text x="${lean?36:115}" y="${lean?43:61}" fill="${tier.hue}" font-size="13" font-weight="850" letter-spacing="1.3">TROFEJ</text>
  </g>`:""}
  <path d="M291 23h94l10 10v27H291Z" fill="#080d19" stroke="${edge}" stroke-opacity=".60"/>
  <text x="342" y="50" text-anchor="middle" fill="${ink}" font-size="23" letter-spacing="1.5" font-weight="800">${SVGE(key)}</text>
  ${full?"":cardScene(key,v,id,form,ink,dark,metal,opt.artHref,locked,!!opt.mini,!!opt.moment)}
  ${form?`${full?`<circle cx="45" cy="${lean?424:412}" r="19" fill="#060a14" fill-opacity=".72" stroke="${edge}"/>`:`<path d="M17 372h32l17 17v31H17Z" fill="${dark}" stroke="${edge}"/>`}
  <g transform="translate(${full?`32 ${lean?411:399}`:"26 381"})" fill="none" stroke="${edge}" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">${edition.mark}</g>`:""}
  ${full?`<g transform="translate(0 ${lean?31:19})">${cardTierStamp(r,locked)}</g>`:cardTierStamp(r,locked)}
  ${relay?relayMedallion():""}
  ${full?'<g transform="translate(0 -22)">':""}${v.n&&typeof yearCardStamp==="function"?yearCardStamp(code):""}${v.n&&typeof champCardStamp==="function"?champCardStamp(code):""}${full?"</g>":""}
  ${v.shiny?cardFoil(id,false):""}
  ${names.slice(0,2).map((line,i)=>`<text x="27" y="${lean?(names.length===1?498:470+i*40):names.length===1?481:464+i*35}" fill="#fff" font-size="${size}" font-weight="800" letter-spacing="-.75">${SVGE(line)}</text>`).join("")}
  ${lean?"":`<path d="M27 519H393" stroke="${ink}" stroke-opacity=".5"/>
  <text x="27" y="554" fill="${ink}" font-size="${label.length>13?23:26}" font-weight="750">${label}</text>`}
  ${cardStars(level,id)}
  ${pr?`<g data-card-prestige="${pr[0]}"><rect x="2.5" y="2.5" width="415" height="583" rx="25.5" fill="none" stroke="${pr[3]}" stroke-width="${2+prestige}" stroke-opacity=".95"/><rect x="9" y="9" width="402" height="570" rx="19" fill="none" stroke="${pr[3]}" stroke-opacity=".55" stroke-dasharray="${prestige===3?"2 6":"none"}"/>
    <rect x="${lean?20:276}" y="${lean?527:497}" width="${lean?168:117}" height="${lean?30:22}" rx="${lean?15:11}" fill="#0b1221" stroke="${pr[3]}" stroke-width="1.5"/><text x="${lean?104:334.5}" y="${lean?548:513}" text-anchor="middle" fill="${pr[3]}" font-size="${lean?17:12.5}" font-weight="850" letter-spacing="2">MAJSTER · ${"I".repeat(prestige)}</text></g>`:""}
  </svg>`;
}


HOOKS.social=HOOKS.social||[];
HOOKS.social.push(data=>{
  const latest=data?.relay?.[0];
  const proof=relayStory(latest);
  if(!proof||!cardRelay(latest.type,COL.types[latest.type]))return;
  const last=Number(LS.get("ctl_relaySeen",0))||0;
  if(latest.t<=last)return;
  LS.set("ctl_relaySeen",latest.t);
  if(S.view==="col")renderCards();
  toast("✦ Jeden prelet. Dva kraje.",proof.text+" Spomienku nájdeš na kartičke v Hangári.","#efc272");
});
const collectorFormCount=v=>Object.values((v&&v.forms)||{}).filter(Boolean).length;
const collectorEditions=k=>Object.values(COL.ed||{}).filter(ed=>ed.ty===k);
const collectorSpecial=(k,v)=>!!(v&&(v.shiny||(v.seq>0&&v.seq<=10)||RORD[typeTier(k)]>=2||collectorEditions(k).length||collectorFormCount(v)>=3));
function collectorTitle(k,v){
  if(v.shiny)return "✨ Lesklý originál";
  if(v.seq===1)return "👑 Prvý na Slovensku";
  if(v.seq>1&&v.seq<=10)return "🏅 Prvá desiatka · č. "+v.seq;
  if(collectorEditions(k).length)return "📅 Limitovaná edícia";
  if(typeTier(k)==="l")return "♛ Legendárne stretnutie";
  if(typeTier(k)==="e")return "⬟ Epické stretnutie";
  if(typeTier(k)==="r")return "▲ Vzácne stretnutie";
  if(collectorFormCount(v)>=3)return "🌈 Majster foriem";
  return "✈️ Atlas oblohy";
}
function collectorProof(k,v){
  const badges=[RAR[typeTier(k)].s+" "+RAR[typeTier(k)].n];
  if(v.shiny)badges.push("✨ Lesklá");
  if(v.seq>0&&v.seq<=10)badges.push(v.seq===1?"👑 Prvý overený v SR":"🏅 Číslo "+v.seq+" v SR");
  if(v.ver)badges.push("✓ Overená");
  else if(v.n)badges.push("Neoverená");
  const ed=collectorEditions(k);if(ed.length)badges.push("📅 "+ed.length+" "+pl(ed.length,"edícia","edície","edícií"));
  const fc=collectorFormCount(v);if(fc)badges.push("🌌 "+fc+"/"+FORMS.length+" foriem");
  return badges;
}
function collectorDossier(k,v){
  const first=v.fp?.t||(!v.srv&&v.first),when=first?new Date(first):null;
  const date=when&&!isNaN(when.getTime())?when.toLocaleDateString("sk-SK",{day:"numeric",month:"long",year:"numeric"}):"Neznámy dátum";
  const badges=collectorProof(k,v);
  return `<section class="collectorDossier" aria-label="Zberateľský certifikát"><div class="collectorDossierTop"><span>✦ OSOBNÝ ZBERATEĽSKÝ LIST</span><b>SÉRIA 01</b></div>
    <div class="collectorDossierTitle">${esc(collectorTitle(k,v))}</div>
    <div class="collectorProof">${badges.map(b=>`<span>${esc(b)}</span>`).join("")}</div>
    <div class="collectorRecord"><div><small>PRVÝ ÚLOVOK</small><strong>${esc(date)}</strong></div><div><small>ÚROVEŇ KARTY</small><strong>${cardLvl(v.n||1,k)}/4 ★</strong></div></div>
    <p>Každá kartička je spomienka na skutočné zamávanie. Overenie a poradie v SR sa zobrazujú len vtedy, keď ich potvrdia údaje.</p></section>`;
}
function collectorVaultHTML(keys,owned){
  const all=keys.filter(k=>owned[k]&&owned[k].n);
  const rare=all.filter(k=>RORD[typeTier(k)]>=2).length,shiny=all.filter(k=>owned[k].shiny).length;
  const forms=all.filter(k=>collectorFormCount(owned[k])>=3).length;
  const goals=[[rare,1,"Získaj prvú vzácnu kartičku","▲"],[shiny,1,"Objav lesklú kartičku","✨"],[forms,1,"Odomkni 3 formy jednej karty","🌌"]];
  const special=all.filter(k=>collectorSpecial(k,owned[k]));
  return `<div class="collectorVault" style="grid-column:1/-1">
    <div class="vaultEyebrow">✦ TVOJ SÚKROMNÝ ATLAS</div>
    <div class="vaultHeading"><div><strong id="hangarVaultTitle" tabindex="-1" role="heading" aria-level="3">💎 Klenotnica</strong><small>Klenoty sú tvoje výnimočné stretnutia: nočné, pri západe slnka alebo veľmi vzácne lietadlá.</small></div><span class="vaultCounter">${special.length} ${pl(special.length,"klenot","klenoty","klenotov")}</span></div>
    <div class="vaultGoals">${goals.map(([got,target,label,sym])=>`<div class="vaultGoal ${got>=target?"done":""}"><span>${sym}</span><div><b>${esc(label)}</b><small>${got>=target?"✓ Splnené":got+"/"+target+" · zatiaľ neobjavené"}</small></div></div>`).join("")}</div>
  </div>`;
}


/* 🎯 Osobný cieľ: cieľ je lokálny, nie náhodne pridelená exkluzívna edícia. */
const huntFormInfo=form=>(form==="n"||form==="g")?FORMS.find(([key])=>key===form):null;
function skyFormMet(form,sun,el){
  if(!Number.isFinite(sun))return false;
  return form==="n"?sun<-6&&el>=20:form==="g"&&sun>-4&&sun<6;
}
function collectorHuntKey(){const slot=LS.get("ctl_collectorHunt","");return typeof slot==="string"?slot.split(":")[0]:""}
function collectorHuntModel(){
  const slot=LS.get("ctl_collectorHunt",""),[k,form,...extra]=typeof slot==="string"?slot.split(":"):[],v=COL.types[k],c=CAT[k];
  const info=huntFormInfo(form);
  if(!c||TROPHY.has(k)||extra.length||(form!==undefined&&(!info||!v?.n)))return {k:"",done:false,name:"",tier:""};
  return {k,form:info?.[0]||"",rule:info?.[3]||"",done:info?hasCardForm(v,info[0]):!!v?.n,name:c.name+(info?" · "+info[2]:""),tier:RAR[typeTier(k)].n};
}
function collectorFormHuntEligible(k,v){
  // Kópia darovanej karty ani špeciálna trofej nie je vlastné miestne stretnutie.
  return !!(CAT[k]&&!TROPHY.has(k)&&v?.n&&(v.fp||LS.get("ctl_seenT",{})[k]));
}
function collectorFormHuntHTML(k,v){
  if(!collectorFormHuntEligible(k,v))return "";
  const hunt=collectorHuntModel(),active=hunt.k===k&&hunt.form;
  const options=["n","g"].filter(form=>!hasCardForm(v,form));
  if(!options.length&&!active)return "";
  return `<section class="cardFormHunt" aria-label="Osobný lov formy">
    <strong>${active?(hunt.done?"✓ Forma získaná":"🎯 Môj cieľ")+": "+esc(hunt.name):"Hľadať ďalšiu formu"}</strong>
    <div class="acts">${options.map(form=>{
      const [,icon,name,rule]=huntFormInfo(form),picked=active===form;
      return `<button type="button" class="btn sec" data-hunt-form-pick="${form}" ${picked?'disabled': 'data-collector-use="hunt"'} aria-label="${esc((picked?"Môj cieľ: ":"Hľadať ")+name+" · "+rule)}">${icon} ${picked?"Hľadáš: ":"Hľadať: "}${name}</button>`;
    }).join("")}${active?'<button type="button" class="ghost" data-hunt-form-clear>Zrušiť cieľ</button>':""}</div>
    ${options.length?'<p class="lookSub">Forma je vzácnejšia verzia tejto kartičky: získaš ju, keď zamávaš rovnakému typu lietadla v noci alebo pri západe slnka. Naraz môžeš mať jeden cieľ.</p>':""}
  </section>`;
}
function refreshCollectorFormHunt(focus=""){
  const root=$("cardBig");
  const section=root.querySelector(".cardFormHunt");
  if(section)section.outerHTML=collectorFormHuntHTML(cardK,COL.types[cardK]);
  if(focus)(root.querySelector(focus)||root.querySelector(".cardFormHunt button:not(:disabled)")||root.querySelector("h2"))?.focus({preventScroll:true});
  if(S.view==="col")renderCards();
  if(typeof collectorUseObserve==="function")collectorUseObserve(root);
  renderHangarSpotlight();
  renderCollectorHuntHome();
}
function collectorHuntHTML(){
  const m=collectorHuntModel();
  if(!m.k||(m.done&&!m.form)){
    const goal=collectionNextSet();
    if(goal)return `<div class="huntPanel" style="grid-column:1/-1"><b>${esc(goal.set.n)} · ${goal.got}/${goal.set.t.length}</b><button class="ghost" data-hunt-open="${esc(goal.next)}">Hľadaj ${esc(CAT[goal.next].name)}</button></div>`;
    return '<div class="huntPanel" style="grid-column:1/-1"><b>Vyber si ďalší cieľ</b><button class="ghost" data-m="miss">Pozrieť chýbajúce kartičky</button></div>';
  }
  return `<div class="huntPanel" style="grid-column:1/-1"><b>${m.form?(m.done?"✓ Forma získaná":"Osobný cieľ · forma chýba"):"Osobný cieľ"} · ${esc(m.name)}</b><div class="huntActs"><button class="ghost" data-hunt-open="${esc(m.k)}">Detail cieľa</button><button class="ghost" data-hunt-clear="1">Zrušiť</button></div></div>`;
}


/* 🔭 Živý osobný lov: žiadny umelý výskyt, iba dáta z aktuálneho radaru. */
// Bežný typový cieľ ostáva v Hangári; aktívna forma používa rovnakú kartu pri radare.
const huntHomeOrigin=document.createComment("huntHomeOrigin");
$("huntHome").before(huntHomeOrigin);
function collectorHuntLiveModel(){
  const m=collectorHuntModel();
  if(!m.k)return {kind:"empty",title:"Vyber si vysnívanú kartičku",detail:"V Atlase otvor Chýbajú a vyber typ, ktorý chceš stretnúť.",k:""};
  if(m.done)return {kind:"done",title:"🏆 Získané: "+m.name,detail:m.form?"Forma je v Hangári. Môžeš si ju pozrieť alebo vybrať nový cieľ.":"Tvoja trofej už je v zbierke. Pozri si ju alebo vyber nový cieľ.",k:m.k,form:m.form};
  if(m.form){
    const live=S.pos&&S.rawT&&S.loaded&&!S.failN&&!S.manual&&!SOC.inflight&&navigator.onLine&&!skyStale()&&gpsFresh();
    const sun=live&&typeof SPACE!=="undefined"?SPACE.sunAlt():null;
    const close=Array.isArray(S.list)&&live?S.list.filter(a=>planeType(a)===m.k&&firstWaveEligible(a)&&
      !COL.hex?.[a.hex]&&!SOC.waved[dayKey()+a.hex]&&skyFormMet(m.form,sun,a.el))
      .sort((a,b)=>Number(b.hex===S.pick)-Number(a.hex===S.pick)||b.el-a.el)[0]:null;
    if(close)return {kind:"near",title:"Teraz máš šancu na formu",detail:m.name+" · "+Math.round(close.el)+"° nad obzorom. Podmienky na radare sedia, prelet sa môže zmeniť.",k:m.k,form:m.form,hex:close.hex};
    return {kind:"waiting",title:"🔭 Čakáš na formu: "+m.name,detail:(S.manual?"Šancu môže radar ukázať pri hre s GPS.":!live?"Keď bude radar živý a GPS pripravené, ukážeme vhodný prelet.":"Radar teraz nevidí vhodný nový stroj. Podmienka: "+m.rule+"."),k:m.k,form:m.form};
  }
  const list=S.loaded&&!S.lastKnown&&!S.failN&&navigator.onLine&&!S.manual&&Array.isArray(S.list)?S.list:[];
  const close=list.filter(a=>a.type===m.k&&!a.emg&&!a.santa&&waveEl(a)&&!SOC.waved[dayKey()+a.hex]).sort((a,b)=>(b.el||0)-(a.el||0))[0];
  if(close)return {kind:"near",title:"🚨 Tvoj cieľ je na oblohe!",detail:m.name+" · "+Math.round(close.el)+"° nad obzorom. Otvor lietadlo a zamávaj.",k:m.k,hex:close.hex};
  return {kind:"waiting",title:"🔭 Hľadáš: "+m.name,detail:m.tier+" · sleduj oblohu a zapni upozornenie na tento typ.",k:m.k};
}
function renderCollectorHuntHome(){
  const root=$("huntHome");if(!root)return;
  const m=collectorHuntLiveModel();
  root.dataset.state=m.kind;
  root.hidden=m.kind!=="near"&&!m.form;
  if(m.form&&!root.hasAttribute("data-form-hunt")){
    root.dataset.formHunt=m.form;
    root.classList.remove("ui2Off");
    $("waveFeedback").before(root);
  }else if(m.form)root.dataset.formHunt=m.form;
  else if(root.hasAttribute("data-form-hunt")){
    delete root.dataset.formHunt;
    huntHomeOrigin.after(root);
  }
  const title=$("huntHomeTitle"),detail=$("huntHomeDetail"),b=$("huntHomeGo");
  const canShow=m.kind==="near"&&(!m.form||!S.pick||S.pick===m.hex);
  if(title.textContent!==m.title)title.textContent=m.title;
  if(detail.textContent!==m.detail)detail.textContent=m.detail;
  const label=canShow?"✈️ Ukáž lietadlo":m.kind==="done"?"🏆 Pozri kartičku":m.kind==="empty"?"🃏 Vyber v Atlase":"🎯 Detail cieľa";
  if(b.textContent!==label)b.textContent=label;
  if(m.form&&m.kind==="near"){
    if(!b.dataset.collectorUse){
      b.dataset.collectorUse="form";
      if(typeof collectorUseObserve==="function")collectorUseObserve(root);
    }
  }else delete b.dataset.collectorUse;
}
HOOKS.live.push(renderCollectorHuntHome);
HOOKS.view.push(v=>{if(v==="now"){renderCollectorHuntHome();if(typeof collectorUseObserve==="function")collectorUseObserve($("huntHome"))}});
document.addEventListener("visibilitychange",()=>{
  if(document.hidden||typeof collectorUseObserve!=="function")return;
  if(S.view==="now")collectorUseObserve($("huntHome"));
  if($("cardM").classList.contains("on"))collectorUseObserve($("cardBig"));
});
$("huntHomeGo").onclick=()=>{
  const m=collectorHuntLiveModel();
  if(m.kind==="near"&&m.hex&&(!m.form||!S.pick||S.pick===m.hex)){
    if(m.form){if(S.pick!==m.hex)skySelect(m.hex,false)}
    else{S.pick=m.hex;try{tick(true)}catch(e){}}
    $("hero").scrollIntoView({behavior:RM()?"auto":"smooth",block:"start"});return;
  }
  if(m.k&&(m.done||m.form)){openCard(m.k,false,m.done?m.form:undefined);return}
  if(m.kind==="waiting"&&m.k){openLocked(m.k);return}
  atlasMode="miss";atlasOpen=false;document.querySelector('nav [data-v="col"]')?.click();
};

/* ---- Atlas v Zbierke ---- */
let atlasOpen=false;let atlasMode="mine";let atlasRare=false;
const cardRar=k=>typeTier(k);
const inSeries=k=>CAT[k]&&!TROPHY.has(k);
// 🃏 malá kartička do mriežky: čitateľná silueta, názov, stupeň, úroveň ako bodky
function cardMini(k,v){return cardSVG(k,v,{id:"mini",mini:true})}
function renderCards(){
  const root=$("c-types"),focused=root.contains(document.activeElement)?document.activeElement:null;
  const choices=["data-k","data-m","data-hsort","data-alb","data-lk","data-hunt-open","data-hunt-clear","data-first-hunt","data-all","data-open-edition"];
  const attr=choices.find(key=>focused?.hasAttribute(key));
  const focusSelector=focused?.matches(".editionArchive > summary")?".editionArchive > summary":focused?.matches(".editionLater > summary")?".editionLater > summary":focused?.matches(".atlasMore > summary")?".atlasMore > summary":attr?`[${attr}="${CSS.escape(focused.getAttribute(attr))}"]`:
    (focused?.matches("summary")&&focused.parentElement.dataset.setId?`[data-set-id="${CSS.escape(focused.parentElement.dataset.setId)}"] > summary`:null);
  const openSets=new Set([...root.querySelectorAll("details[data-set-id][open]")].map(el=>el.dataset.setId));
  const owned=COL.types,ownedKeys=Object.keys(owned).filter(k=>k!=="?"),inCat=ownedKeys.filter(k=>inSeries(k)&&owned[k].n).length,tot=CATALOG.filter(c=>!TROPHY.has(c[0])).length;
  const shinyN=ownedKeys.filter(k=>owned[k].shiny).length,trN=ownedKeys.filter(k=>TROPHY.has(k)).length,edN=Object.keys(COL.ed||{}).length,prN=ownedKeys.filter(k=>cardPrestige(owned[k].n,k)>0).length;
  const ownCount=ownedKeys.filter(k=>owned[k].n).length, hasGift=ownedKeys.some(k=>!owned[k].n);
  $("c-cardsN").textContent=`${inCat} zo ${tot}`;
  const inSet=k=>SETS.some(s=>!(COL.sets||{})[s.id]&&s.t&&s.t.includes(k)&&s.t.some(x=>owned[x]))?-1:0;
  const mine=ownedKeys.sort((x,y)=>(owned[y].first||0)-(owned[x].first||0));
  const vault=mine.filter(k=>owned[k].n&&collectorSpecial(k,owned[k])).sort((a,b)=>prestige(b,owned[b])-prestige(a,owned[a]));
  // chýba = ešte si mu nezamával (darovaná kópia 🤝 sa neráta ako vlastná)
  // 👀 typy, ktoré dnes preleteli nad tebou, idú na začiatok
  const seenT=LS.get("ctl_seenT",{}),today=SKD.format(new Date()),seenToday=k=>seenT[k]&&SKD.format(new Date(seenT[k]))===today;
  const missing=CATALOG.map(c=>c[0]).filter(k=>!(owned[k]&&owned[k].n)&&!TROPHY.has(k)).sort((x,y)=>(seenToday(y)?1:0)-(seenToday(x)?1:0)||inSet(x)-inSet(y)||RORD[typeTier(x)]-RORD[typeTier(y)]||CAT[x].no-CAT[y].no);
  const trophies=CATALOG.map(c=>c[0]).filter(k=>TROPHY.has(k));
  let list=atlasMode==="mine"?(atlasRare?mine.filter(k=>RORD[typeTier(k)]>=2&&owned[k].n):mine):atlasMode==="miss"?missing:atlasMode==="trophy"?trophies:atlasMode==="vault"?vault:[];
  if(typeof hangarSort==="function"&&(atlasMode==="mine"||atlasMode==="miss"))list=hangarSort(list,owned);
  const listCount=list.length, more=!atlasOpen&&listCount>6&&atlasMode!=="trophy";if(more)list=list.slice(0,6);
  const tab=(m,l)=>`<button class="${atlasMode===m?"on":""}" data-m="${m}" aria-pressed="${atlasMode===m}">${l}</button>`;
  const measured=atlasMode==="mine"||atlasMode==="vault"?list.find(k=>owned[k]?.n):"";
  $("c-types").innerHTML=`<div class="atlasTop" style="grid-column:1/-1"><div class="xp"><i style="width:${inCat/tot*100}%"></i></div>
    <p class="lookSub" id="atlasExtras"${trN||shinyN||edN||prN?"":" hidden"}>${[
      trN?"🏆 "+trN+" "+pl(trN,"trofej","trofeje","trofejí"):"",
      prN?"🏅 "+prN+" "+pl(prN,"majstrovská","majstrovské","majstrovských"):"",
      shinyN?"✨ "+shinyN+" "+pl(shinyN,"lesklá","lesklé","lesklých"):"",
      edN?"📅 "+edN+" "+pl(edN,"edícia","edície","edícií"):""
    ].filter(Boolean).join(" · ")}</p>
    ${ownCount>inCat?'<p class="lookSub atlasCountNote">Moje typy zahŕňajú aj kartičky mimo Série 1.</p>':""}
    <div class="atTabs">${["mine","miss"].includes(atlasMode)?tab("mine",`Moje typy · ${ownCount}${hasGift?" + 🤝":""}`)+tab("miss",`Chýbajú v sérii · ${missing.length}`)+(vault.length?tab("vault","💎 Klenoty · "+vault.length).replace("<button",'<button data-hangar-use="hangar_vault_entry_seen"'):""):tab("sets","Sady")+tab("vault","Klenoty ("+vault.length+")")+tab("ed","Edície")+tab("trophy","Trofeje")}</div></div>`+
    (atlasMode==="sets"?setsHTML():atlasMode==="ed"?edHTML():"")+
    (atlasMode==="vault"?collectorVaultHTML(ownedKeys,owned):"")+
    (atlasMode==="miss"?wantedHTML()+(typeof huntListHTML==="function"?huntListHTML():""):"")+
    (atlasMode==="trophy"?`<div class="lookSub" style="grid-column:1/-1">Legendy, ktoré nad Slovenskom takmer nelietajú. Bonus, nie povinnosť – nerátajú sa do 100 %.</div>`:"")+
    (atlasMode==="sets"||atlasMode==="ed"?"":list.length?list.map(k=>`${typeof hangarGroup==="function"&&(atlasMode==="mine"||atlasMode==="miss")?hangarGroup(k,owned):""}<button class="mini ${typeof hangarTile==="function"?"hBtn":""} ${owned[k]&&owned[k].shiny?"shiny":""} ${typeTier(k)} ${owned[k]?"owned":"lock"}" data-k="${esc(k)}"${k===measured?` data-hangar-use="hangar_${atlasMode==="vault"?"vault_cards":"album"}_seen"`:""} aria-label="${esc((CAT[k]?CAT[k].name:k)+" · "+RAR[typeTier(k)].n+(owned[k]?.shiny?" · lesklá":"")+(owned[k]?.n?" · hviezdy "+cardLvl(owned[k].n,k)+" zo 4":owned[k]?.gift?" · darovaná kópia":" · ešte nemáš"))}">${typeof hangarTile==="function"?hangarTile(k,owned[k]):cardMini(k,owned[k])}${atlasMode==="vault"?`<b class="vaultCardBadge">${esc(collectorTitle(k,owned[k]))}</b>`:""}${atlasMode==="miss"&&seenToday(k)?'<b class="seenB">👀 dnes</b>':""}</button>`).join(""):`<div class="lookSub" style="grid-column:1/-1;padding:10px 0">${atlasMode==="mine"?'<span class="journeyEmpty"><strong>Tvoja prvá kartička ešte len čaká.</strong><span>Nájdi na radare vhodné lietadlo a zamávaj mu.</span><button class="ghost" type="button" data-first-hunt>Na oblohu</button></span>' :atlasMode==="vault"?"Tvoja prvá výnimočná kartička ešte len čaká. Stretni vzácny typ alebo objav špeciálnu formu.":"Máš celú sériu! 🏆"}</div>`);
  if(list.length>1&&typeof hangarSortHTML==="function"&&(atlasMode==="mine"||atlasMode==="miss"))
    root.insertAdjacentHTML("beforeend",'<div class="journeyAlbumSort">'+hangarSortHTML()+'</div>');
  if(more)root.insertAdjacentHTML("beforeend",`<button class="btn sec atlasAll" style="grid-column:1/-1" data-all="1">${atlasMode==="miss"?"Zobraziť chýbajúce typy":"Zobraziť všetky kartičky"} (${listCount}) ›</button>`);
  if(atlasMode==="miss"&&mine.some(k=>owned[k].n))root.insertAdjacentHTML("beforeend",collectorHuntHTML());
  for(const set of root.querySelectorAll("details[data-set-id]"))set.open=openSets.has(set.dataset.setId);
  hangarUseObserve(root);
  const next=focusSelector&&root.querySelector(focusSelector);
  if(next)next.focus({preventScroll:true});
  else if(focused)root.querySelector(".atTabs .on, .atTabs button")?.focus({preventScroll:true});
}
let cardK=null,cardVisibleForm="";
$("c-types").onclick=e=>{
  if(e.target.closest("[data-first-hunt]")){setView("now");return}
  const hs=e.target.closest("[data-hsort]");if(hs){LS.set("ctl_hSort",hs.dataset.hsort);atlasOpen=atlasOpen||hs.dataset.hsort==="maker";renderCards();return}
  const choose=e.target.closest("[data-hunt-open]");if(choose){const k=choose.dataset.huntOpen;if(COL.types[k]&&COL.types[k].n)openCard(k);else openLocked(k);return}
  if(e.target.closest("[data-hunt-clear]")){LS.set("ctl_collectorHunt","");renderCards();renderHangarSpotlight();renderCollectorHuntHome();return}
  const tb=e.target.closest("button[data-m]");if(tb){if(tb.dataset.hangarUse&&hangarUseClicked(tb,"vaultShortcut",e))hangarUseResult("vaultShortcut");atlasMode=tb.dataset.m;atlasRare=false;renderCards();$("c-types").querySelector('.atTabs [data-m="'+atlasMode+'"]')?.focus({preventScroll:true});return}
  const ab=e.target.closest("[data-alb]");if(ab){albumSel=ab.dataset.alb;renderCards();$("c-types").querySelector('[data-alb="'+albumSel+'"]')?.focus({preventScroll:true});return}
  if(e.target.closest("[data-all]")){atlasOpen=true;renderCards();$("c-types").querySelectorAll(".mini")[6]?.focus();return}
  const edition=e.target.closest("[data-open-edition]");if(edition){openEdition(edition.dataset.openEdition);return}
  const sl=e.target.closest("[data-lk]");if(sl){const k=sl.dataset.lk;if(COL.types[k]?.n){openCard(k)}else openLocked(k);return}
  const m=e.target.closest(".mini");if(!m)return;const k=m.dataset.k;
  if(!COL.types[k]){openLocked(k);haptic(20);return}
  const source=COL.types[k].n&&(atlasMode==="mine"?"album":atlasMode==="vault"?"vault":"");
  cardK=k;openCard(k,false,undefined,null,source&&hangarUseClicked(m,source,e)?source:"");
};
function collectionNextSet(){
  let goal=null;
  for(const set of SETS_T){
    const missing=set.t.filter(k=>!COL.types[k]?.n);
    if(!missing.length||missing.length===set.t.length)continue;
    const got=set.t.length-missing.length;
    if(!goal||missing.length<goal.remaining||(missing.length===goal.remaining&&got>goal.got))
      goal={set,got,remaining:missing.length,next:missing.find(k=>S.loaded&&!S.lastKnown&&S.list.some(a=>a.type===k&&waveEl(a)&&!a.emg))||missing[0]};
  }
  return goal;
}
function cardSetResult(k){
  const relevant=SETS_T.filter(set=>set.t.includes(k));
  if(!relevant.length)return "";
  const ranks=relevant.map(set=>({name:set.n,total:set.t.length,got:set.t.filter(type=>COL.types[type]?.n).length}));
  ranks.sort((a,b)=>(a.total-a.got)-(b.total-b.got)||b.got-a.got);
  const {name,total,got}=ranks[0];
  return got===total?"Sada dokončená: "+name:name+" · "+got+"/"+total;
}
function firstCatchNote(v){
  const time=v.fp?.t||(!v.srv&&v.first);
  if(!time||!Number.isFinite(Number(time)))return v.srv?"Kartička obnovená zo zbierky":"";
  const date=new Date(Number(time));
  if(!Number.isFinite(date.getTime()))return "";
  const day=date.toLocaleDateString("sk-SK",{timeZone:"Europe/Bratislava",day:"numeric",month:"long",year:"numeric"});
  return (v.srv?"Prvé zaznamenané stretnutie":"Prvé stretnutie")+" · "+day+(v.fp?.town?" · "+v.fp.town:"");
}
function cardProgress(k,v){
  if(v.srv&&!v.fp)return "Obnovená kartička";
  const next=nextLv(v.n,k);
  if(next)return v.n+" z "+next+" lietadiel do ďalšej hviezdy";
  const p=cardPrestige(v.n,k),np=nextPrestige(v.n,k);
  return np?v.n+" z "+np+" do "+PRESTIGE_LV[p][2].toLowerCase().replace(/á$/,"ej")+" prestíže":"💎 Platinová prestíž · Majster typu";
}
function cardStarMilestone(k,v){
  const level=cardLvl(v.n,k);
  return level>1&&level>cardLvl(v.n-1,k)?level:0;
}
function cardCatchProgress(k,v){
  const pNow=cardPrestige(v.n,k);
  if(pNow>cardPrestige(v.n-1,k)){const p=PRESTIGE_LV[pNow-1];return p[1]+" "+p[2]+" prestíž · Majster "+catGuess(k).name+(pNow<3?" · "+cardProgress(k,v):"")}
  const level=cardStarMilestone(k,v);
  const title=level?"Nová hviezda · úroveň "+level+" z 4":"Ďalší "+catGuess(k).name+" v zbierke";
  return title+" · "+cardProgress(k,v);
}
function cardFormPicker(v){
  const owned=FORMS.filter(([key])=>hasCardForm(v,key));
  if(!owned.length)return "";
  const form=cardVisibleForm||"-";
  return `<div class="cardFormPicker" role="group" aria-label="Vzhľad kartičky">${[["-","","Originál"],...owned].map(([key,icon,label])=>
    `<button type="button" data-card-form-choice="${key}" aria-pressed="${key===form}" style="--form-ink:${FORM_ART[key]?.ink||"#d5e6ff"}"><span aria-hidden="true">${icon||"◇"}</span> ${label}</button>`).join("")}</div>`;
}
// Ilustráciu si stiahni a dekóduj vopred. Kým nie je pripravená, náhradná kresba pod ňou je skrytá,
// aby pri novej kartičke na chvíľu nezablikala pôvodná (vektorová) podoba.
const CARD_ART_READY=new Map();
function cardArtPreload(k,form,shiny){
  const url=cardFull(k,form,shiny)||cardIllustration(k,form||"",shiny)?cardFaceURL(form||"",k,false,shiny):"";
  if(!url)return null;
  if(CARD_ART_READY.has(url))return CARD_ART_READY.get(url);
  const img=new Image();img.src=url;
  const loaded=img.decode?img.decode():new Promise((ok,no)=>{img.onload=ok;img.onerror=no});
  const entry={done:false,p:null};
  entry.p=Promise.race([loaded.catch(()=>{}),new Promise(r=>setTimeout(r,4000))]).then(()=>{entry.done=true});
  CARD_ART_READY.set(url,entry);
  return entry;
}
function cardArtGate(wrap,entry){
  if(!wrap||!entry||entry.done)return;
  wrap.classList.add("artWait");
  entry.p.then(()=>wrap.classList.remove("artWait"));
}
function shownCard(v){return {...v,coverForm:cardVisibleForm||"-"}}
let cardOpenGeneration=0,cardReturnAction=null;
function closeCard(){
  const modal=$("cardM");
  if(!modal.classList.contains("on"))return;
  ++cardOpenGeneration;
  const back=cardReturnAction;cardReturnAction=null;
  modal.classList.remove("on","locked");
  $("cardShare").style.display="";$("cardVideo").hidden=true;
  if(back)back();
}
function openCard(k,reveal,form,onReturn=null,hangarSource="",revealKind="",onFrontVisible=null){
  const moment=["first","shiny","form"].includes(revealKind)?revealKind:"";
  const v=COL.types[k];if(!v)return;
  const generation=++cardOpenGeneration;cardReturnAction=onReturn;
  if(typeof renderAtlasCardResult==="function")renderAtlasCardResult(k);
  const modal=$("cardM"),root=$("cardBig"),video=$("cardVideo"),share=$("cardShare"),r=typeTier(k);
  if(!modal.classList.contains("on")){
    modal.returnFocus=document.activeElement;
    modal.scrollTop=0;
  }
  // počas hádanky a otáčania kartičky ešte neprezrádzame, kam patrí
  $("cardCollection").hidden=true;
  $("cardCollection").textContent=collectorSpecial(k,v)?"Pozrieť v Klenotoch":"Pozrieť v Hangári";
  $("cardCollection").onclick=()=>{
    cardReturnAction=null;closeCard();
    atlasMode=collectorSpecial(k,v)?"vault":"mine";atlasOpen=true;atlasRare=false;setView("col");
    hangarTabSet(atlasMode==="vault"?"spec":"cards");
    const tile=$("c-types").querySelector('[data-k="'+CSS.escape(k)+'"]');
    if(tile){tile.scrollIntoView({block:"center"});requestAnimationFrame(()=>tile.focus({preventScroll:true}))}
  };
  cardK=k;
  cardVisibleForm=hasCardForm(v,form)?form:cardCoverForm(v);
  modal.classList.remove("locked");
  const art=cardArtPreload(k,cardVisibleForm,v.shiny);
  const face=()=>{
    if(generation!==cardOpenGeneration||!modal.classList.contains("on"))return;
    const first=firstCatchNote(v),relay=cardRelay(k,v);
    root.innerHTML=`<h2 class="cardHeadline" tabindex="-1">${esc(catGuess(k).name)}</h2>
      <div class="holoWrap ${r} ${v.shiny?"shiny":""} ${reveal&&!moment&&!RM()?"reveal":""}"${moment?` data-reveal-kind="${moment}"`:""}>${cardSVG(k,shownCard(v),{id:"b",moment})}</div>
      ${typeof reveal==="string"&&reveal.startsWith("Nová hviezda")?`<p class="cardLevelReward" role="status">${esc(reveal.split(" · ")[0])} · ${cardLvl(v.n,k)}/4</p>`:""}
      ${v.n&&collectorSpecial(k,v)?`<div class="hangarCardProof"><b>${esc(collectorTitle(k,v))}</b>
      <span>${collectorProof(k,v).map(esc).join(" · ")}</span></div>`:""}
      ${relayStoryPanel(relay)}
      ${cardFormPicker(v)}
      ${collectorFormHuntHTML(k,v)}
      <p class="cardIdentity">${v.ver?"✓ Overená":v.n?"Neoverená":"Darovaná kópia"}${v.n?" · "+esc(cardProgress(k,v)):""}</p>
      <p class="cardIdentity" id="champStat"></p>
      ${first&&v.n?`<p class="cardFirstCatch">${esc(first)}</p>`:""}
      <details class="cardDetails"><summary>Údaje o kartičke</summary>${collectorDossier(k,v)}${cardExtras(k,v)}</details>`;
    const wrap=root.querySelector(".holoWrap");
    cardArtGate(wrap,art);
    if(onFrontVisible){
      const active=()=>generation===cardOpenGeneration&&modal.classList.contains("on");
      const mounted=()=>watchRevealFront(wrap.querySelector("svg"),active,onFrontVisible);
      if(art&&!art.done)art.p.then(mounted);else mounted();
    }
    if(v.n&&hangarSource==="premiumReveal"){
      const opened=()=>{if(generation===cardOpenGeneration&&modal.classList.contains("on")&&wrap.isConnected&&wrap.querySelector("svg"))hangarUseResult("premiumReveal")};
      if(art&&!art.done)art.p.then(opened);else opened();
    }
    hangarUseObserve(root);
    if(typeof collectorUseObserve==="function")collectorUseObserve(root);
    $("cardCollection").hidden=!reveal;
    share.style.visibility="";share.style.display=v.n?"":"none";
    video.hidden=!vidOK()||!v.n;
    cardStat(k);
    if(giftDrafts.has(giftOwnerKey(k))||giftPending.has(giftOwnerKey(k)))giftRender(k);
    root.querySelector("h2").focus({preventScroll:true});
    if(v.n&&hangarSource&&hangarSource!=="premiumReveal")hangarUseResult(hangarSource);
    if(reveal)ping(r);
  };
  modal.classList.add("on");bindTilt();
  if(!reveal||RM()){face();return}
  share.style.display="none";video.hidden=true;
  // Pri už zapnutej tipovačke ponechaj otázku, po preskočení ukáž predok bez čakania na obrázok.
  if((moment==="first"||typeof reveal==="string"&&reveal.startsWith("Nová kartička"))&&typeof cardGuessScene==="function"){
    if(cardGuessScene(root,k,r,()=>{if(generation===cardOpenGeneration&&modal.classList.contains("on")&&root.querySelector(".guessScene"))face()}))return;
  }
  if(moment){face();return}
  root.innerHTML=`<div class="revealScene ${r}"><button type="button" class="cardBack ${r}"><b aria-hidden="true">✈</b><span>Odhaliť kartičku</span></button></div>`;
  const back=root.querySelector(".cardBack");
  // otočenie počká na ilustráciu (najviac ~1,6 s), aby sa nová kartička ukázala hneď celá
  const flip=()=>{if(modal.classList.contains("on")&&root.contains(back))face()};
  const waitArt=()=>art&&!art.done?Promise.race([art.p,new Promise(r=>setTimeout(r,1600))]):Promise.resolve();
  back.onclick=()=>waitArt().then(flip);
  back.focus({preventScroll:true});
  setTimeout(()=>waitArt().then(flip),typeof reveal==="string"&&reveal.startsWith("Nová kartička")?450:800);
}
function cardExtras(k,v){
  const r=typeTier(k),al=v.al?Object.keys(v.al):[];
  const aircraft=CAT[k];
  const verL=v.ver?`<div class="verOk">✓ Overená · v Atlase Slovenska${v.seq?" · č. "+v.seq+" na Slovensku":""}</div>`:v.n?`<div class="verNo">⏳ Zatiaľ neoverená, do Atlasu Slovenska sa neráta · <button data-why="1" style="display:inline;margin:0">🔎 Prečo?</button><div class="whyList" id="whyList"></div></div>`:"";
  let h=`<div class="cardInfo">${verL}${v.n?`<div class="lookSub" style="text-align:center">${stars(cardLvl(v.n,k))} · ${esc(cardProgress(k,v))}</div>`:""}<div class="lookSub" id="cardStat"></div>`;
  // tlačidlá hneď pod kartičkou (na malom displeji nie sú schované pod lištou)
  if(v.n){h+=`<div class="cardBtns"><button class="btn sec" data-card-link="${esc(k)}">Zdieľať odkaz</button>`;const pin=COL.showManual&&(COL.show||[]).includes(k),available=!pin&&(!COL.showManual||showList().length<showSlots());h+=`<button class="btn sec" data-pin="${esc(k)}"${available?' data-hangar-use="hangar_pin_seen"':""}>${pin?"📌 Vo vitríne":"📌 Do vitríny"}</button>`;
    if(["c","u"].includes(r)&&(v.n|0)>=2&&!(typeof KID==="function"&&KID()))h+=v.ver?`<button class="btn sec" data-gift="${esc(k)}">🎁 Daruj kópiu</button>`:`<button class="btn sec" disabled title="Darovať sa dá len overená kartička">🎁 Daruj (po overení)</button>`;
    h+=`</div>${["c","u"].includes(r)&&v.n>=2&&v.ver&&!KID()?`<section class="lookSub" id="cardGiftPanel" hidden><p id="cardGiftStatus" role="status"></p><div id="cardGiftQR"></div><input id="cardGiftLink" type="url" aria-label="Odkaz na darček" readonly hidden><div class="acts"><button class="btn sec" id="cardGiftSend" type="button" hidden>Poslať odkaz</button><button class="btn sec" id="cardGiftNew" type="button" hidden>Ďalší darček</button></div></section>`:""}`}
  if(!aircraft&&typeof TYPE_FACT!=="undefined"&&TYPE_FACT[k])h+=`<p class="lookSub">💡 ${esc(TYPE_FACT[k])}</p>`;
  if(aircraft)h+=`<dl class="cardAircraft"><div><dt>Rozpätie</dt><dd>${nf(aircraft.span,1)} m</dd></div><div><dt>Dĺžka</dt><dd>${nf(aircraft.len,1)} m</dd></div>${aircraft.range==null?"":`<div><dt>Dolet</dt><dd>${nf(aircraft.range)} km</dd></div>`}<div><dt>Kapacita</dt><dd>${aircraft.seats?nf(aircraft.seats)+" "+pl(aircraft.seats,"miesto","miesta","miest"):"—"}</dd></div></dl>
    <p class="lookSub">${esc(aircraft.fact)}</p>`;
  if(v.n)h+=`<ul class="cardFormGuide" aria-label="Podmienky foriem">${FORMS.map(([key,icon,label,rule])=>`<li><span aria-hidden="true">${icon}</span><b>${label}</b><small>${hasCardForm(v,key)?"Odomknutá":rule}</small></li>`).join("")}</ul>`;
  // mesto je už v päte kartičky – tu len to, čo tam nie je (kam letel, výška, dátum)
  if(v.fp&&(v.fp.dest||v.fp.alt))h+=`<div class="lookSub">Pri prvom stretnutí${v.fp.dest?" letel → "+esc(v.fp.dest):""}${v.fp.alt?" · "+nf(v.fp.alt).replace(/\s/g,"\u00a0")+"\u00a0m":""}</div>`;
  {const eds=Object.entries(COL.ed||{}).filter(([,g])=>g.ty===k);if(eds.length)h+=`<div class="lookSub">📅 ${eds.map(([,g])=>esc(g.n)+(g.no?" · č. "+g.no:"")).join(" · ")}</div>`}
  if(al.length)h+=`<div class="lookSub">🎨 Aerolinky na tejto kartičke: ${al.map(x=>esc(AIRLINES[x]||x)).join(", ")}</div>`;
  return h+`</div>`;
}
// 🇸🇰 „Má ju X % hráčov“ + objaviteľ (server)
async function cardStat(k){
  if(typeof champCard==="function")champCard(k);
  if(!SOC.api)return;try{const {ok,j}=await getJSON(SOC.api+"/api/cardstat?type="+encodeURIComponent(k)+(S.pos&&typeof krajOf==="function"?"&k="+krajOf(S.pos):""),5000);const el=$("cardStat");if(!ok||!j||!el||cardK!==k||!$("cardM").classList.contains("on"))return;
    const pct=j.players?Math.max(.1,Math.round(j.own/j.players*1000)/10):0;
    if(!j.own&&COL.types[k]&&COL.types[k].ver){el.innerHTML="";return}
    el.innerHTML=(j.own?`🇸🇰 Na Slovensku ju ${j.own>=2&&j.own<=4?"majú":"má"} ${nf(j.own)} ${pl(j.own,"spotter","spotteri","spotterov")}${j.players?" ("+String(pct).replace(".",",")+" %)":""}`:"🇸🇰 Na Slovensku ju ešte nikto nemá overenú – buď prvý!")+(j.kraj?(()=>{const kp=Math.round(j.kraj.own/j.kraj.players*1000)/10,KN=(typeof KRAJ!=="undefined"&&KRAJ[j.kraj.k]?KRAJ[j.kraj.k][2]:j.kraj.k);return `<br>📍 ${esc(KN)} kraj: ${String(kp).replace(".",",")} % zberateľov${kp<5&&kp<pct?" – <b>u vás vzácna 🔥</b>":kp>pct*2?" – u vás bežná":""}`})():"")+(j.first?`<br>🧭 Objaviteľ: <b>${staffHTML(typeof KID==="function"&&KID()?"Spotter":j.first.nick,j.first.adm)}</b>${j.first.town?" · "+esc(j.first.town):""} · ${new Date(j.first.t).toLocaleDateString("sk-SK")}`:"")}catch(e){}
}
$("cardBig").addEventListener("click",async e=>{
  const huntPick=e.target.closest("[data-hunt-form-pick]"),huntClear=e.target.closest("[data-hunt-form-clear]");
  if(huntPick||huntClear){
    const k=cardK,v=COL.types[k],form=huntPick?.dataset.huntFormPick;
    if(huntPick&&(!huntFormInfo(form)||!collectorFormHuntEligible(k,v)||hasCardForm(v,form)||huntPick.disabled))return;
    if(huntClear&&collectorHuntModel().k!==k)return;
    LS.set("ctl_collectorHunt",huntPick?k+":"+form:"");
    refreshCollectorFormHunt(huntPick?"[data-hunt-form-clear]":"");
    if(huntPick&&typeof collectorUseHuntChosen==="function")collectorUseHuntChosen();
    return;
  }
  const choice=e.target.closest("[data-card-form-choice]");
  if(choice){
    const v=COL.types[cardK],key=choice.dataset.cardFormChoice;
    if(!v?.n||(key!=="-"&&!hasCardForm(v,key)))return;
    cardVisibleForm=key==="-"?"":key;
    v.coverForm=key;
    LS.set("ctl_col",COL);
    const wrap=$("cardBig").querySelector(".holoWrap");
    wrap.classList.remove("reveal");
    wrap.innerHTML=cardSVG(cardK,v);
    cardArtGate(wrap,cardArtPreload(cardK,cardVisibleForm,v.shiny));
    if(!RM())wrap.querySelector("svg").animate([{opacity:.55},{opacity:1}],{duration:240,easing:"ease-out"});
    for(const b of choice.parentElement.children)b.setAttribute("aria-pressed",String(b===choice));
    for(const tile of $("c-types").querySelectorAll(".mini[data-k]")){
      if(tile.dataset.k===cardK){
        const svg=tile.querySelector("svg[data-card-form]");
        if(svg){svg.insertAdjacentHTML("afterend",cardMini(cardK,v));svg.remove()}
      }
    }
    renderShow();
    return;
  }
  const pn=e.target.closest("[data-pin]");if(pn){const k=pn.dataset.pin;if(!COL.types[k]?.n)return;
    const list=COL.showManual?showList():[],i=list.indexOf(k);
    if(i>=0)list.splice(i,1);else{if(list.length>=showSlots()){toast("🏛️ Vitrína je plná","Najprv odopni niektorú kartičku.");return}if(hangarUseClicked(pn,"pin",e))hangarPinIntent(k);list.push(k)}
    COL.show=list;COL.showManual=true;LS.set("ctl_col",COL);pn.textContent=COL.show.includes(k)?"📌 Vo vitríne":"📌 Do vitríny";
    if(!COL.show.includes(k)&&list.length<showSlots())pn.dataset.hangarUse="hangar_pin_seen";else delete pn.dataset.hangarUse;
    hangarUseObserve($("cardBig"));renderShow();haptic(10);return}
  const gf=e.target.closest("[data-gift]");if(gf)giftMake(gf.dataset.gift);
  if(e.target.closest("[data-why]"))whyShow();
});
$("cardClose").onclick=closeCard;
function tiltTo(rx,ry){const c=$("cardBig").querySelector(".holoWrap");if(!c)return;if(typeof RM==="function"&&RM()){rx=0;ry=0}c.style.setProperty("--rx",rx+"deg");c.style.setProperty("--ry",ry+"deg");c.style.setProperty("--mx",(50+ry*3)+"%");c.style.setProperty("--my",(50-rx*3)+"%");c.style.setProperty("--ang",(ry*10+rx*6)+"deg")}
let tiltBound=false;
function bindTilt(){
  if(tiltBound)return;tiltBound=true;
  addEventListener("deviceorientation",e=>{if(!$("cardM").classList.contains("on")||e.beta==null)return;tiltTo(Math.max(-16,Math.min(16,(e.beta-45)/2)),Math.max(-16,Math.min(16,(e.gamma||0)/1.5)))});
  // náklon len pri pohybe prsta nad samotnou kartičkou (nie pri ťuknutí na tlačidlá pod ňou)
  $("cardBig").addEventListener("pointermove",e=>{const el=e.target.closest(".holoWrap");if(!el){tiltTo(0,0);return}const r=el.getBoundingClientRect();tiltTo(-((e.clientY-r.top)/r.height-.5)*26,((e.clientX-r.left)/r.width-.5)*26)});
  $("cardBig").addEventListener("pointerleave",()=>tiltTo(0,0));
}
/* ---- varianty pri ulovení: ✨ shiny určí server (lietadlo + deň), formy podľa oblohy, poradie v SR ---- */
let LASTWAVE=null;
HOOKS.caught.push((a,r,{upgrading})=>{
  const ty=a.type||"?",v=COL.types[ty];if(!v)return;
  const W=LASTWAVE&&LASTWAVE.hex===a.hex?LASTWAVE:null;let msg=null;
  if(W&&W.shiny&&!v.shiny&&WB){WB.special="Lesklá kartička";WB.type=ty;WB.jewel="shiny"}
  if(W&&W.shiny){v.shinyN=(v.shinyN|0)+1;if(!v.shiny){v.shiny=Date.now();msg=["✨ LESKLÁ KARTIČKA!",(v.name||ty)+" – dnes je toto lietadlo lesklé pre všetkých, čo mu zamávajú"]}}
  if(W&&W.seq&&!v.seq)v.seq=W.seq;
  if(W&&(W.firstK||W.firstT)&&W.seq!==1){v.firstK=W.firstK?1:0;v.firstT=W.firstT?1:0}
  if(W&&W.ed&&edAdd(ty,W.ed)){
    if(WB){WB.special=WB.special||W.ed.n;WB.type=ty;WB.jewel=WB.jewel||"edition";WB.editionId=W.ed.id}
    msg=msg||["📅 Edícia: "+W.ed.n,"Tvoja kartička má číslo "+W.ed.no+" – bol si pri tom!"];
  }
  // Dochované formy patria k pôvodnému pozorovaniu, nie k neskoršiemu dohľadaniu typu.
  if(upgrading){LS.set("ctl_col",COL);return}
  v.forms=v.forms||{};
  const sa=Object.hasOwn(a,"formSun")?a.formSun:typeof SPACE!=="undefined"?SPACE.sunAlt():null,c=COL.cx&&COL.cx[a.hex],fm=v.forms,got=[];
  const met=[],set=(k)=>{met.push(k);if(!fm[k]){fm[k]=Date.now();got.push(FORMS.find(f=>f[0]===k))}};
  const goal=collectorHuntModel();
  for(const form of ["n","g"])if(skyFormMet(form,sa,a.el))set(form);
  if(a.el>=80)set("z");
  if(c&&c.dc==="SK")set("h");
  try{if(WX&&WX.data&&WX.data.current&&WX.data.current.temperature_2m<0)set("f")}catch(e){}
  // formy počasia: len s čerstvým počasím z miesta hráča (do 1 h)
  try{const w=typeof weatherHere==="function"&&Date.now()-WX.t<3600e3?weatherHere()?.current:null;
    if(w){const code=+w.weather_code;
      if(code===45||code===48||(w.visibility!=null&&w.visibility<1500))set("o");
      if((code>=51&&code<=67)||(code>=80&&code<=82)||code>=95)set("d");
      if((code>=71&&code<=77)||code===85||code===86)set("s");
      if(w.cloud_cover_low>=85&&a.alt!=null&&a.alt>1500)set("c");
      if(w.wind_speed_10m>=40)set("w")}}catch(e){}
  if(fm.n&&!v.night)v.night=fm.n;
  // Denník: forma tohto konkrétneho stretnutia (nová aj už získaná)
  if(c&&met.length)c.fm=got.length?got[0][0]:met[0];
  if(got.length&&WB&&ty!=="?"){
    WB.form=got[0][0];
    WB.special=WB.special||"Nová forma · "+got[0][2];
    WB.type=ty;
  }
  if(got.length&&!msg)msg=[got[0][1]+" Nová forma: "+got[0][2],(v.name||ty)+" · formy "+FORMS.filter(f=>fm[f[0]]).length+"/"+FORMS.length];
  if(v.gift&&v.n===1){v.gift.done=1;COL.pts+=5;msg=msg||["🤝 Splnený sľub!",(v.name||ty)+" – darovaná kartička je teraz celá tvoja · +5 b"]}
  if(!CAT[ty]&&!v.offset){v.offset=1;msg=msg||["⭐ Mimo série!",(v.name||ty)+" – typ, ktorý nie je ani v atlase"]}
  LS.set("ctl_col",COL);
  if(goal.k===ty&&goal.form&&!goal.done&&got.some(([key])=>key===goal.form)){
    if(WB){WB.form=goal.form;WB.formHunt=true;}
    renderCollectorHuntHome();
    if(typeof collectorUseFormCompleted==="function")collectorUseFormCompleted();
  }
  if(msg){if(WB)WB.items.push(msg);else setTimeout(()=>toast(msg[0],msg[1],"#ff4fd8"),3500)}
});
$("cardBig").addEventListener("click",async event=>{
  const button=event.target.closest("[data-card-link]");
  const key=button?.dataset.cardLink;
  if(!key||!COL.types[key]?.n)return;
  const url=shareUrl("c",key),title=catGuess(key).name+" · Čo to letí?";
  try{
    if(navigator.share){await navigator.share({title,url});return}
  }catch(error){if(error.name==="AbortError")return}
  try{
    await navigator.clipboard.writeText(url);
    button.textContent="Odkaz skopírovaný";
  }catch(error){prompt("Skopíruj odkaz na kartičku",url)}
});
$("cardShare").onclick=async()=>{
  const key=cardK,card=COL.types[key];if(!card)return;
  const v=shownCard(card);
  const svg=await cardExportSVG(key,v,{id:"s",public:true}),img=new Image(),W=1080,H=1920;
  img.onload=()=>{
    const c=document.createElement("canvas");c.width=W;c.height=H;const x=c.getContext("2d");
    const g=x.createLinearGradient(0,0,W,H);g.addColorStop(0,"#0d1430");g.addColorStop(1,v.shiny?"#5a1f6b":{c:"#1b2a6b",u:"#0b4a33",r:"#0a2a66",e:"#3a1670",l:"#5a3d00"}[typeTier(key)]);x.fillStyle=g;x.fillRect(0,0,W,H);
    for(let i=0;i<120;i++){x.fillStyle=`rgba(255,255,255,${Math.random()*.6})`;x.beginPath();x.arc(Math.random()*W,Math.random()*H,Math.random()*2.2,0,7);x.fill()}
    // osobná trofej, obsah v bezpečnej zóne príbehu (Instagram: 250–1600 px), spodok voľný na nálepky
    x.textAlign="center";x.fillStyle="#fff";x.font="800 50px Unbounded, sans-serif";x.fillText(v.shiny?"✨ Mám lesklú kartičku!":"👋 Zamával(a) som mu!",W/2,290);
    x.drawImage(img,(W-750)/2,390,750,1050);
    x.font="800 40px Inter, sans-serif";x.fillStyle=v.ver?"#6dffc7":"rgba(255,255,255,.6)";x.fillText(v.ver?"✓ Overená"+(v.seq?" · č. "+v.seq+" na Slovensku":""):"⏳ zatiaľ neoverená",W/2,1495);
    x.fillStyle="#6dffc7";x.font="900 52px Unbounded, sans-serif";x.fillText("Čo to letí? ✈️",W/2,1565);
    x.fillStyle="rgba(255,255,255,.85)";x.font="500 32px Inter, sans-serif";x.fillText("Zamávaj aj ty → "+APP_HOST,W/2,1612);

    // Z7: JPEG namiesto PNG (asi 400 kB namiesto 2,4 MB)
    c.toBlob(b=>b&&shareBlob(b,"kartička.jpg",(v.shiny?"✨ Lesklá ":"")+"kartička: "+(catGuess(key).name)+(v.ver&&v.seq?" · č. "+v.seq+" na Slovensku":"")+" ✈️ "+shareUrl("c",key)+TAGS),"image/jpeg",.86);
  };
  img.src="data:image/svg+xml;charset=utf-8,"+encodeURIComponent(svg);
};

/* ============ 📚 zberateľské sady a albumy ============ */
// typové sady – každá kartička série patrí aspoň do jednej
const SETS_T=[
  {id:"a320",i:"✈️",n:"Rodina A320",d:"Najčastejšie lietadlá nad Slovenskom",t:["A318","A319","A320","A321","A20N","A21N"]},
  {id:"b737",i:"🛫",n:"Rodina 737",d:"Od klasiky po MAX",t:["B737","B738","B739","B38M","B39M"]},
  {id:"jumbo",i:"🐘",n:"Obri oblohy",d:"Najväčšie dopravné lietadlá",t:["A388","B744","B748","B77W","A35K"]},
  {id:"dream",i:"🌙",n:"Dreamlinery a spol.",d:"Moderné diaľkové stroje",t:["B788","B789","B78X","A359","A339"]},
  {id:"a330",i:"🌍",n:"Rodina A330/A340",d:"Diaľkové Airbusy",t:["A332","A333","A339","A343","A346"]},
  {id:"b7x7",i:"🇺🇸",n:"Boeing 7x7 klasika",d:"Staré dobré Boeingy",t:["B752","B763","B764","B772","B77L"]},
  {id:"baby",i:"🛫",n:"Baby jety",d:"Malé prúdové dopravné",t:["BCS1","BCS3","CRJ7","CRJ9","CRJ2"]},
  {id:"emb",i:"🇧🇷",n:"Embraery",d:"Menšie prúdové lietadlá",t:["E190","E195","E290","E295","E75L"]},
  {id:"prop",i:"🌀",n:"Vrtuľové",d:"Turbovrtuľové regionálky",t:["AT43","AT75","AT76","DH8D"]},
  {id:"heli",i:"🚁",n:"Záchranári a vrtuľníky",d:"Pozor, lietajú nízko",t:["B429","EC35","EC45","A109","A139","R44","B06"]},
  {id:"biz",i:"💼",n:"Biznis jety",d:"Súkromné tryskáče",t:["GLF6","GLF5","GL7T","GLEX","C68A","CL35","FA7X","PC24","LJ45","E55P","C56X"]},
  {id:"tprop",i:"🛩️",n:"Turbovrtuľové súkromné",d:"King Air, TBM a spol.",t:["BE20","TBM9","PC12","C208"]},
  {id:"heavy",i:"🏋️",n:"Ťažké transporty",d:"Nákladné a vojenské obry",t:["A400","C17","C130","C30J","MD11","AN12"]},
  {id:"nato",i:"🎖️",n:"NATO nad nami",d:"Tankery, AWACS a transporty",t:["E3TF","K35R","C17","A400","C130"]},
  {id:"guard",i:"🛡️",n:"Strážcovia neba",d:"Stíhačky a cvičné tryskáče",t:["F16","GRIF","EUFI","L39"]},
  {id:"cssr",i:"🇸🇰",n:"Made in ČSSR a naši",d:"Domáce legendy a slovenské letectvo",t:["L39","L410","C27J","H60","MI8"]},
  {id:"para",i:"🪂",n:"Parašutisti",d:"Výsadkové lietadlá",t:["AN2","L410","C208"]},
  {id:"small",i:"🛩️",n:"Malé lietadielka",d:"Aerokluby a súkromníci",t:["C152","C172","P28A","SR22","DA40"]},
  {id:"whale",i:"🐳",n:"Lietajúce veľryby",d:"Trofeje – nad SR takmer nikdy",t:["A3ST","A337","BLCF","A124"]},
].map(s=>({...s,alb:"typ",t:s.t.filter(k=>CAT[k])})).filter(s=>s.t.length>=3);
// album Chvosty: aerolinky (skupiny kódov = jeden slot)
const AL_SETS=[
  ["lowcost","💸","Lowcost liga",[["Ryanair","RYR RUK LDM MAY"],["Wizz Air","WZZ WMT WUK WAZ"],["easyJet","EZY EJU EZS"],["Eurowings","EWG"],["Transavia","TRA"],["Vueling","VLG"],["Pegasus","PGT"],["Norwegian","NOZ NSZ"]]],
  ["lhg","🦅","Lufthansa Group",[["Lufthansa","DLH"],["Austrian","AUA"],["Swiss","SWR"],["Eurowings","EWG"],["Brussels","BEL"],["ITA","ITY"]]],
  ["sused","🧭","Vlajkoví dopravcovia susedov",[["Czech/Smartwings","CSA TVS"],["LOT","LOT"],["TAROM","ROT"],["airBaltic","BTI"],["Croatia","CTN"],["Air Serbia","ASL"],["Aegean","AEE"]]],
  ["gulf","🕌","Zálivoví obri",[["Emirates","UAE"],["Qatar","QTR"],["Etihad","ETD"],["flydubai","FDB"],["Saudia","SVA"]]],
  ["east","🐉","Ďaleký východ",[["Singapore","SIA"],["Cathay","CPA"],["Air China","CCA"],["China Eastern","CES"],["China Southern","CSN"],["Korean","KAL"],["Air India","AIC"]]],
  ["atl","🗽","Cez Atlantik",[["American","AAL"],["United","UAL"],["Delta","DAL"],["Air Canada","ACA"]]],
  ["cargo","📦","Kuriéri",[["DHL","DHK BCS DHX"],["UPS","UPS"],["FedEx","FDX"],["Cargolux","CLX"],["Lufthansa Cargo","GEC"],["ASL","ABR"],["Kalitta","CKS"],["Atlas","GTI"]]],
  ["natoAF","🎖️","Letectvá NATO",[["USAF","RCH"],["Nemecko","GAF"],["Taliansko","IAM"],["Česko","CEF"],["Poľsko","PLF"],["Maďarsko","HUF"],["Belgicko","BAF"],["Francúzsko","FAF"],["RAF","RRR"],["NATO","NATO"]]],
].map(([id,i,n,sl])=>({id:"al_"+id,i,n,d:"Album Chvosty · aerolinky",alb:"al",slots:sl.map(([l,c])=>({l,m:x=>c.split(" ").includes(x.al)||(c==="NATO"&&/^NATO/.test(x.al))}))}));
// album Pečiatky: krajiny cieľa alebo odletu
const CT_SETS=[
  ["sused","🤝","Susedia","AT CZ PL HU UA"],["more","🌊","K moru","HR GR IT ES PT TR CY MT EG TN"],["zapad","🗼","Západ","GB IE FR BE NL DE CH LU"],
  ["sever","❄️","Sever","NO SE FI DK IS"],["balkan","🌄","Balkán","SI RS BA ME MK AL BG RO"],["blv","🏜️","Blízky východ","AE QA SA IL JO KW BH OM"],
  ["dv","🏯","Ďaleký východ","CN JP KR IN SG TH HK VN"],["ocean","🌎","Za oceánom","US CA MX BR"],["afr","🦁","Afrika","EG MA TN KE ET ZA"],
].map(([id,i,n,cs])=>({id:"ct_"+id,i,n,d:"Album Pečiatky · krajiny",alb:"ct",slots:cs.split(" ").map(c=>({l:c,m:x=>x.dc===c||x.oc===c}))}));
// album Rekordy a skryté sady
const REC_SETS=[
  {id:"rc_hi",i:"🏔️",n:"Výškari",d:"Album Rekordy",alb:"rec",slots:[[11500,"nad 11 500 m"],[12500,"nad 12 500 m"],[13500,"nad 13 500 m"]].map(([h,l])=>({l,m:x=>x.alt>=h}))},
  {id:"rc_lo",i:"🛬",n:"Nízkoletci",d:"Album Rekordy",alb:"rec",slots:[[1500,"pod 1 500 m"],[800,"pod 800 m"],[400,"pod 400 m"]].map(([h,l])=>({l,m:x=>x.alt!=null&&x.alt<h}))},
  {id:"rc_sp",i:"⚡",n:"Rýchlici",d:"Album Rekordy",alb:"rec",slots:[[950,"nad 950 km/h"],[1050,"nad 1 050 km/h"],[1150,"nad 1 150 km/h"]].map(([v,l])=>({l,m:x=>x.spd>=v}))},
  {id:"rc_ze",i:"🎯",n:"Priamo nad hlavou",d:"Album Rekordy",alb:"rec",slots:[[80,"80°+"],[85,"85°+"],[88,"88°+"]].map(([v,l])=>({l,m:x=>x.el>=v}))},
  {id:"rc_hr",i:"🕐",n:"Deň a noc",d:"Stretnutie v každej hodine dňa",alb:"rec",slots:Array.from({length:24},(_,h)=>({l:h+" h",m:x=>new Date(x.t).getHours()===h}))},
];
const HID_SETS=[
  {id:"h_abcd",i:"✉️",n:"A-B-C-D Airbusu",d:"Počítaj od najmenšieho.",alb:"hid",b:50,t:["A318","A319","A320","A321"]},
  {id:"h_om",i:"✉️",n:"Slovenské chvosty",d:"Hľadaj slovenské lietadlá (registrácia OM- na chvoste).",alb:"hid",b:50,slots:[1,5,15].map(n=>({l:n+"× 🇸🇰 OM-",m:()=>Object.keys(COL.om||{}).length>=n}))},
  {id:"h_quad",i:"✉️",n:"Štvorlístok",d:"Štyri motory, štyri typy.",alb:"hid",b:50,t:["A388","B744","B748","A343","A346"].slice(0,4)},
];
const SETS=[...SETS_T,...AL_SETS,...CT_SETS,...REC_SETS,...HID_SETS];
const FORM_SETS=[
  {id:"sky_night",i:"🌙",n:"Nočné krídla",d:"Formu Noc získaj na dvoch rôznych typoch.",steps:[{keys:["n"],count:1,l:"Noc na prvom type"},{keys:["n"],count:2,l:"Noc na druhom type"}]},
  {id:"sky_gold",i:"🌅",n:"Zlaté krídla",d:"Formu Zlatá hodinka získaj na dvoch rôznych typoch.",steps:[{keys:["g"],count:1,l:"Zlatá hodinka na prvom type"},{keys:["g"],count:2,l:"Zlatá hodinka na druhom type"}]},
  {id:"sky_twilight",i:"🌗",n:"Od zlata po noc",d:"Získaj obe formy na tom istom type.",steps:[{keys:["n","g"],count:1,l:"Noc aj Zlatá hodinka na jednom type"}]}
];
function formSetProgress(set){
  const cards=Object.entries(COL.types).filter(([k,v])=>k!=="?"&&!TROPHY.has(k)&&v?.n);
  return set.steps.map(({keys,count})=>cards.filter(([,v])=>keys.every(key=>hasCardForm(v,key))).length>=count);
}
const ALBUMS=[["typ","Typy"],["form","Formy"],["rec","Rekordy"],["hid","Skryté"]];
let albumSel="typ";
// koľko slotov sady je splnených
function setProg(s){
  if(s.t)return s.t.map(k=>!!(COL.types[k]&&COL.types[k].n));
  const cx=Object.values(COL.cx||{});return s.slots.map(sl=>cx.some(sl.m)||(sl.m.length===0&&sl.m()));
}
// odmena: 1,5× hodnota kartičiek sady, min. 25 b
const setReward=s=>s.b||(s.t?Math.max(25,Math.round(1.5*s.t.reduce((a,k)=>a+RAR[typeTier(k)].p,0))):Math.max(25,s.slots.length*8));
// úroveň ★ podľa vzácnosti: bežnú A320 nevymaxuješ za týždeň, legendu stačí pár razy
const LVT={c:[1,5,20,60],u:[1,3,10,25],r:[1,2,5,10],e:[1,2,3,5],l:[1,2,3,5]};
const lvTab=k=>LVT[typeTier(k)]||LVT.u;
const CARD_LV=LVT.u;
const cardLvl=(n,k)=>lvTab(k).filter(x=>n>=x).length;
// ⭐ prestíž (v161): po 4 hviezdach ďalšie stretnutia s typom dávajú strieborný, zlatý a platinový rám („Majster typu“)
const PRESTIGE={c:[100,160,250],u:[40,65,100],r:[16,26,40],e:[8,13,20],l:[8,13,20]};
const PRESTIGE_LV=[["s","🥈","Strieborná","#eef3fa","#8794a8"],["g","🥇","Zlatá","#ffe08a","#a8721a"],["p","💎","Platinová","#e4f9ff","#6aaed0"]];
const cardPrestige=(n,k)=>(PRESTIGE[typeTier(k)]||PRESTIGE.u).filter(x=>(n|0)>=x).length;
const nextPrestige=(n,k)=>(PRESTIGE[typeTier(k)]||PRESTIGE.u).find(x=>x>(n|0));
const nextLv=(n,k)=>lvTab(k).find(x=>x>n);
const stars=l=>"★".repeat(l)+"☆".repeat(4-l);
function monthKey(){return new Intl.DateTimeFormat("sv-SE",{timeZone:"Europe/Bratislava",year:"numeric",month:"2-digit"}).format(new Date())}
const _mkF=new Intl.DateTimeFormat("sv-SE",{timeZone:"Europe/Bratislava",year:"numeric",month:"2-digit"}),mkOf=t=>_mkF.format(new Date(t));
// mesačná výzva: 3 nové čokoľvek – typ, aerolinka na kartičke, krajina alebo OM- (nevyčerpá sa ani spotterovi)
function monthNew(){const mk=monthKey();let n=Object.values(COL.types).filter(v=>v.first&&v.n&&mkOf(v.first)===mk).length;
  const cx=Object.values(COL.cx||{}),old=cx.filter(c=>mkOf(c.t)!==mk),cur=cx.filter(c=>mkOf(c.t)===mk);
  const oldAl=new Set(old.map(c=>c.ty+":"+c.al)),oldC=new Set(old.map(c=>c.dc));
  n+=new Set(cur.filter(c=>c.al&&!oldAl.has(c.ty+":"+c.al)).map(c=>c.ty+":"+c.al)).size;
  n+=new Set(cur.filter(c=>c.dc&&!oldC.has(c.dc)).map(c=>c.dc)).size;
  n+=Object.values(COL.om||{}).filter(t=>mkOf(t)===mk).length;return n}
const MONTH_GOAL=3,MONTH_BONUS=40;
function monthHTML(){
  const mn=monthNew(),mdone=(COL.month||"")===monthKey();
  const mname=new Date().toLocaleDateString("sk-SK",{month:"long"});
  return `<div class="monthly" style="grid-column:1/-1">🗓️ <b>Mesačná výzva (${mname}):</b> ${MONTH_GOAL} nové objavy – typ, aerolinka, krajina alebo slovenské lietadlo (OM-) · ${Math.min(mn,MONTH_GOAL)}/${MONTH_GOAL}${mdone?" ✅ +"+MONTH_BONUS+" b":" · odmena +"+MONTH_BONUS+" b"}</div>`;
}
function setsHTML(){
  const tabs=`<div class="albums" style="grid-column:1/-1">${ALBUMS.map(([a,l])=>{
    const list=a==="form"?FORM_SETS:SETS.filter(s=>s.alb===a),done=list.filter(s=>a==="form"?formSetProgress(s).every(Boolean):COL.sets?.[s.id]).length;
    return `<button class="${albumSel===a?"on":""}" data-alb="${a}" aria-pressed="${albumSel===a}">${l}<small>${done}/${list.length}</small></button>`;
  }).join("")}</div>`;
  return tabs+setRows(albumSel);
}
// Obálka používa reprezentanta danej typovej sady.
const SET_COVERS={
  a320:["A320","#6eeaca"],b737:["B738","#9ba9ff"],jumbo:["A388","#78c6ff"],dream:["B789","#d5b4ff"],
  a330:["A333","#71d8e2"],b7x7:["B752","#edb66a"],baby:["CRJ9","#b3e887"],emb:["E190","#67e0b0"],
  prop:["AT76","#e9d082"],heli:["B429","#ffad84"],biz:["GLF6","#e2d0ff"],tprop:["PC12","#91c6ec"],
  heavy:["A400","#c0d3a2"],nato:["E3TF","#8fc9df"],guard:["EUFI","#f5b08e"],cssr:["L410","#feaa9f"],
  para:["AN2","#e5ce91"],small:["C172","#a7def4"],whale:["A3ST","#a6a3fb"]
};
function setCover(set){
  const [chosen,ink]=SET_COVERS[set.id]||[set.t[0],"#a6bfd9"];
  const code=set.t.includes(chosen)?chosen:set.t[0];
  const id="set-"+set.id;
  const asset=CARD_ILLUSTRATIONS[code+":"];
  const illustration=asset?`<img src="${cardArtURL("",code)}" alt="" loading="lazy" width="76" height="54">`:
    `<svg viewBox="0 0 76 54" width="76" height="54" aria-hidden="true"><defs>${svgDefs(id,"#eff7ff",ink,"#acc9e5")}</defs>
      <path d="M1 44 41 4m3 50 31-31" stroke="${ink}" stroke-opacity=".26"/><circle cx="39" cy="26" r="19" fill="none" stroke="${ink}" stroke-opacity=".34"/>
      <g transform="translate(11 1) rotate(-31 26 26)">${planeSVG(CAT[code],{box:52,id,acc:ink})}</g></svg>`;
  return `<span class="setCover" style="--set-ink:${ink}" aria-hidden="true">${illustration}</span>`;
}
function setRows(mode){
  if(mode==="form")return `<div class="sets">${FORM_SETS.map(set=>{
    const progress=formSetProgress(set),got=progress.filter(Boolean).length,done=got===progress.length;
    return `<details class="setRow ${done?"done":""}" data-set-id="${set.id}"><summary class="setSummary">
      <span class="si" aria-hidden="true">${set.i}</span><span class="sn">${set.n}<small>${set.d}</small></span><span class="sp">${done?"✓ "+got+"/"+progress.length:got+"/"+progress.length} <span aria-hidden="true">›</span></span></summary>
      <div class="setSlots">${set.steps.map(({l},i)=>`<span class="${progress[i]?"got":""}">${progress[i]?"✅":"🔒"} ${l}</span>`).join("")}</div></details>`;
  }).join("")}</div>`;
  // Z2: najprv rozbehnuté sady, ktorým chýba najmenej; hotové na koniec
  const miss=s=>{if(COL.sets?.[s.id])return 1e3;const pr=setProg(s),h=pr.filter(Boolean).length;return h?pr.length-h:500+pr.length};
  const list=SETS.filter(s=>s.alb===mode).map((s,i)=>[s,miss(s),i]).sort((a,b)=>a[1]-b[1]||a[2]-b[2]).map(x=>x[0]);
  return `<div class="sets">${list.map(s=>{const pr=setProg(s),h=pr.filter(Boolean).length,dn=!!COL.sets?.[s.id],hid=s.alb==="hid"&&!dn&&h===0;
    const lab=(x,i)=>s.t?(CAT[s.t[i]]?CAT[s.t[i]].name:s.t[i]):s.slots[i].l;
    const left=pr.map((ok,i)=>ok?null:lab(ok,i)).filter(Boolean),hint=!dn&&!hid&&h&&left.length<=2?"chýba "+left.length+": "+left.join(", "):"";
    return `<details class="setRow ${dn?"done":""}" data-set-id="${esc(s.id)}"><summary class="setSummary">${s.alb==="typ"?setCover(s):`<span class="si" aria-hidden="true">${hid?"✉️":s.i}</span>`}<span class="sn">${hid?"Skrytá sada":s.n}<small>${hint?esc(hint):hid?"Hádanka: "+s.d:s.d} · ${dn?"hotovo ✅":"odmena +"+setReward(s)+"\u00a0bodov"}</small></span><span class="sp">${dn?"✅":h+"/"+pr.length} <span aria-hidden="true">›</span></span></summary>
      <div class="setSlots">${hid?"":pr.map((ok,i)=>s.t?`<button data-lk="${esc(s.t[i])}" class="${ok?"got":""}">${ok?"✅":"🔒"} ${esc(lab(ok,i))}</button>`:`<span class="${ok?"got":""}">${ok?"✅":"🔒"} ${esc(lab(ok,i))}</span>`).join("")}</div></details>`}).join("")}</div>`;
}
function setsCheck(a){
  COL.sets=COL.sets||{};const rewards=[];
  for(const s of SETS){if(COL.sets[s.id])continue;if(setProg(s).every(Boolean)){const b=setReward(s);COL.sets[s.id]=Date.now();COL.pts+=b;rewards.push(["📚 Kompletná sada: "+s.n,"+"+b+" bodov"+(s.alb==="hid"?" · odhalil si skrytú sadu!":"")])}}
  const mk=monthKey();if(COL.month!==mk&&monthNew()>=MONTH_GOAL){COL.month=mk;COL.pts+=MONTH_BONUS;rewards.push(["🗓️ Mesačná výzva splnená!","+"+MONTH_BONUS+" bodov za "+MONTH_GOAL+" nové objavy"])}
  if(rewards.length){
    LS.set("ctl_col",COL);
    if(typeof WB!=="undefined"&&WB){for(const reward of rewards)WB.items.push(reward)}
    else setTimeout(()=>{const [first,...rest]=rewards;toast(first[0],[first[1],...rest.map(r=>r.join(" · "))].join(" · "),"#ffcf4f");confetti(90)},3600);
  }
}
/* 📅 edície „Bol som pri tom“ – číslované serverom, zmeškané sa nedajú doplniť */
const EDS=[["advent2026","🕯️","Prvá adventná nedeľa 2026","29. 11. 2026","2026-11-28T23:00:00Z","2026-11-29T23:00:00Z"],["mikulas2026","🎅","Mikulášske lietadlo 2026","6. 12. 2026","2026-12-05T23:00:00Z","2026-12-06T23:00:00Z"],["lucia2026","🕯️","Lucia 2026","13. 12. 2026","2026-12-12T23:00:00Z","2026-12-13T23:00:00Z"],["zslnovrat2026","🌌","Zimný slnovrat 2026","21. 12. 2026 – najdlhšia noc","2026-12-20T23:00:00Z","2026-12-21T23:00:00Z"],["vianoce2026","🎄","Štedrý deň 2026","24. 12. 2026","2026-12-23T23:00:00Z","2026-12-24T23:00:00Z"],["santa2026","🛷","Santa 2026","24. 12. 2026 15:00–22:00 · zamávaj Santovým saniam","2026-12-24T14:00:00Z","2026-12-24T21:00:00Z"],["silvester2026","🎆","Posledné lietadlo 2026","31. 12. 2026 večer","2026-12-31T19:00:00Z","2026-12-31T23:00:00Z"],["novyrok2027","🥂","Prvé lietadlo 2027","1. 1. 2027","2026-12-31T23:00:00Z","2027-01-01T23:00:00Z"],["valentin2027","❤️","Valentínske lietadlo 2027","14. 2. 2027","2027-02-13T23:00:00Z","2027-02-14T23:00:00Z"],["rovnodennost2027","🌗","Jarná rovnodennosť 2027","20. 3. 2027","2027-03-19T23:00:00Z","2027-03-20T23:00:00Z"],["stefanik2027","⭐","Deň Štefánika 2027","4. 5. 2027","2027-05-03T22:00:00Z","2027-05-04T22:00:00Z"],["detom2027","🧒","Deň detí 2027","1. 6. 2027","2027-05-31T22:00:00Z","2027-06-01T22:00:00Z"],["slnovrat2027","☀️","Letný slnovrat 2027","21. 6. 2027","2027-06-20T22:00:00Z","2027-06-21T22:00:00Z"],["zatmenie2027","🌘","Zatmenie Slnka 2027","2. 8. 2027, 10:10–12:30 (do Slnka nepozeraj!)","2027-08-02T08:10:00Z","2027-08-02T10:30:00Z"],["perzeidy2027","🌠","Noc Perzeíd 2027","12./13. 8. 2027","2027-08-12T20:00:00Z","2027-08-13T02:00:00Z"],["snp2027","🇸🇰","Výročie SNP 2027","29. 8. 2027","2027-08-28T22:00:00Z","2027-08-29T22:00:00Z"],["halloween2027","🎃","Strašidelné lietadlo 2027","31. 10. 2027 po zotmení","2027-10-31T16:00:00Z","2027-10-31T23:00:00Z"]];
// zapíše edíciu zo servera (živé mávnutie, odložené z fronty aj synchronizácia); true = nová
function edAdd(ty,ed){if(!ed||!ed.id)return false;COL.ed=COL.ed||{};if(COL.ed[ed.id])return false;COL.ed[ed.id]={n:ed.n,no:ed.no|0,t:Date.now(),ty:ty||""};LS.set("ctl_col",COL);return true}
// Voliteľná siedma položka je zoznam polootvorených UTC okien tej istej edície.
function editionWindowState(edition,now=Date.now()){
  let live=false,next=Infinity,started=false;
  for(const [from,to] of edition[6]||[[edition[4],edition[5]]]){
    const start=Date.parse(from),end=Date.parse(to);
    if(!(start<end))continue;
    if(now>=start){started=true;if(now<end)live=true}
    else next=Math.min(next,start);
  }
  return live?{phase:"live"}:Number.isFinite(next)?{phase:started?"between":"upcoming",next}:{phase:"ended"};
}
const editionTimeFormat=new Intl.DateTimeFormat("sk-SK",{timeZone:"Europe/Bratislava",day:"numeric",month:"numeric",year:"numeric",hour:"2-digit",minute:"2-digit"});
function editionTimingLabel(edition){
  if(!edition[6])return edition[3];
  return edition[6].map(pair=>pair.map(value=>editionTimeFormat.format(Date.parse(value))).join(" – ")).join(" · ")+" (čas na Slovensku)";
}
// Bez Santa – jeho čas a odmena patria samostatnej vianočnej hre.
function edNext(now=Date.now(),editions=EDS){
  let soon=null,at=Infinity;
  for(const edition of editions){
    if(edition[0].startsWith("santa"))continue;
    const state=editionWindowState(edition,now);
    if(state.phase==="live")return edition;
    if(state.next<at){soon=edition;at=state.next}
  }
  return soon;
}
function edCountdown(){
  const now=Date.now(),e=edNext(now);if(!e)return "";
  const state=editionWindowState(e,now),live=state.phase==="live",gap=state.phase==="between",g=(COL.ed||{})[e[0]];
  const hh=Math.ceil((state.next-now)/36e5),dd=Math.ceil((state.next-now)/864e5);
  const title=live?(g?"Máš ju! Edícia ":"PRÁVE TERAZ: ")+e[2]+(g?.no?" · č. "+g.no:""):(gap?"Ďalšie okno: ":"Najbližšia edícia: ")+e[2];
  const description=live?(g?"Z tejto edície môžeš získať len jednu kartičku.":"Overené mávnutie počas edície môže priniesť číslovanú kartičku."):
    hh<=48?"začína približne o "+hh+" "+pl(hh,"hodinu","hodiny","hodín"):"začína približne o "+dd+" "+pl(dd,"deň","dni","dní");
  return `<div class="setRow ${live?"done":""}" style="grid-column:1/-1"><span class="si">${e[1]}</span><span class="sn">${esc(title)}<small>${esc(description)}</small></span><span class="sp">${live?(g?"✅":"⏳"):"📅"}</span></div>`;
}
// Každá edícia má vlastné farby a scénu. Ilustrované položky používajú samostatný WebP.
const EDITION_DESIGN={
  advent2026:["#fff1a3","#193c36","n",true],
  mikulas2026:["#ffd0ce","#501936","f",true],
  lucia2026:["#eef7ff","#324766","f",true],
  zslnovrat2026:["#d5c4ff","#222656","n",true],
  vianoce2026:["#ffe6a6","#142c46","n",true],
  santa2026:["#ffd697","#523058","n",true],
  silvester2026:["#fec9fa","#36245c","z",true],
  novyrok2027:["#ffecb4","#183c49","g",true],
  valentin2027:["#ffbad5","#63213d","g",true],
  rovnodennost2027:["#c9ffcf","#244c50","h",true],
  stefanik2027:["#ffd59e","#394650","classic",true],
  detom2027:["#9ef4ff","#224a73","classic",true],
  slnovrat2027:["#fff59b","#63521b","g",true],
  zatmenie2027:["#f3e4ff","#32253f","z",true],
  perzeidy2027:["#bacaff","#1f1d48","n",true],
  snp2027:["#e1f3bc","#42513b","h",true],
  halloween2027:["#ffd0a2","#4e2e55","n",true]
};
function editionCard(edition,owned,preview=false){
  const [id,icon,name,dateLabel]=edition;
  const [ink,base,scene,illustrated]=EDITION_DESIGN[id]||["#b7d2ff","#27395c","classic"];
  const art=illustrated?"lib/card-art/ed-"+id+".webp"+CARD_ART_REV:cardArtURL(scene);
  const now=Date.now();
  const status=owned?(owned.no>0?"Č. "+nf(owned.no):"Získaná"):({ended:"Ukončená",live:"Prebieha",between:"Medzi oknami",upcoming:"Pripravuje sa"})[editionWindowState(edition,now).phase];
  const timing=edition[6]?edition[6].length+" "+pl(edition[6].length,"okno","okná","okien"):dateLabel.split(" · ")[0];
  return editionCardFace({id,name,ink,base,art,illustrated,detail:preview,caption:status+" · "+timing,label:owned?"BOL SOM PRI TOM":({ended:"UKONČENÁ",live:"PREBIEHA",between:"ČOSKORO",upcoming:"ČOSKORO"})[editionWindowState(edition,now).phase],
    mark:illustrated?"":`<span class="editionIcon" aria-hidden="true">${icon}</span>`});
}
function editionCardFace({id,name,ink,base,art,illustrated,detail,caption,mark,label="BOL SOM PRI TOM"}){
  return `<div class="editionCard${detail?" editionCardDetail":""}" style="--ed-ink:${ink};--ed-base:${base}" data-edition-card="${id}">
    <span class="editionLabel">${label}</span>
    <div class="editionArt${illustrated?" editionPainted":""}"><img src="${art}" alt="" loading="${detail?"eager":"lazy"}" width="386" height="310">
      ${mark}</div>
    <div class="editionCaption"><strong>${esc(name)}</strong><small>${esc(caption)}</small></div>
  </div>`;
}
function openEdition(id,rewardMeasure=false,onFrontVisible=null){
  const edition=EDS.find(e=>e[0]===id);
  if(!edition)return;
  const dialog=$("editionDetail"),owned=COL.ed?.[id];
  $("editionDetailTitle").textContent=edition[2];
  const editionFace=$("editionDetailFace");
  editionFace.toggleAttribute("data-edition-reveal",!!(owned&&onFrontVisible));
  editionFace.innerHTML=editionCard(edition,owned,true);
  const caught=owned?.ty;
  const aircraft=caught==="SLEIGH"?"Santove sane":caught&&caught!=="?"?catGuess(caught).name:"";
  const state=editionWindowState(edition);
  $("editionDetailProof").textContent=owned?(aircraft?"Získaná pri stretnutí · "+aircraft:"Získaná edícia"):
    state.phase==="ended"?"Táto edícia sa skončila a už sa nedá získať.":
    id==="santa2026"?"Získava sa pri stretnutí so Santovými saňami.":
    state.phase==="between"?"Ďalšia možnosť získať túto edíciu bude v nasledujúcom okne.":
    "Získava sa overeným mávnutím počas edície.";
  $("editionDetailDate").textContent=editionTimingLabel(edition);
  if(!dialog.open)dialog.showModal();
  if((rewardMeasure||onFrontVisible)&&owned){
    const image=$("editionDetailFace").querySelector("img");
    const opened=()=>{if(image?.isConnected&&image.naturalWidth>0&&dialog.open){
      watchRevealFront(image,()=>dialog.open,()=>{
        if(rewardMeasure)hangarUseResult("premiumReveal");
        if(onFrontVisible)onFrontVisible();
      });
    }};
    if(image?.complete)opened();else image?.addEventListener("load",opened,{once:true});
  }
}
function edHTML(){
  const owned=COL.ed||{},now=Date.now();
  const shinyCount=Object.values(COL.types).filter(card=>card.shiny).length;
  const collected=EDS.filter(e=>owned[e[0]]);
  const scheduledAll=EDS.filter(e=>!owned[e[0]]&&editionWindowState(e,now).phase!=="ended");
  // Z4: naplno len najbližšie 3, ďalšie v zbalenom zozname
  const scheduled=scheduledAll.slice(0,3),later=scheduledAll.slice(3);
  const laterOpen=$("c-types").querySelector(".editionLater")?.open;
  const missed=EDS.filter(e=>!owned[e[0]]&&editionWindowState(e,now).phase==="ended");
  const grid=items=>`<div class="editionGrid">${items.map(edition=>{
    const [id]=edition;
    return `<button class="editionTile" type="button" data-open-edition="${id}">${editionCard(edition,owned[id])}</button>`;
  }).join("")}</div>`;
  const archOpen=$("c-types").querySelector(".editionArchive")?.open;
  return `<div class="sets">${edCountdown()}<p class="lookSub" style="grid-column:1/-1">Získané edície: ${collected.length} · Každá má vlastné obdobie získania.</p></div>
    ${collected.length?`<h3 class="lookSub" style="grid-column:1/-1">Moje získané edície</h3>${grid(collected)}`:""}
    ${scheduled.length?`<h3 class="lookSub" style="grid-column:1/-1">Prebiehajúce a plánované</h3>${grid(scheduled)}`:""}
    ${later.length?`<details class="editionLater" style="grid-column:1/-1"${laterOpen?" open":""}><summary>Neskôr v roku (${later.length})</summary>${grid(later)}</details>`:""}
    ${missed.length?`<details class="editionArchive" style="grid-column:1/-1"${archOpen?" open":""}><summary>Archív nezískaných edícií (${missed.length})</summary><p class="lookSub">Tieto edície sa skončili a už sa nedajú získať.</p>${grid(missed)}</details>`:""}
    <p class="lookSub" style="grid-column:1/-1">✨ Približne 1 zo 70 lietadiel je lesklé. Pri vzácnejších typoch je šanca vyššia, pri legendárnych až 1 z 10.
      ${shinyCount?"Máš "+shinyCount+" "+pl(shinyCount,"lesklú","lesklé","lesklých")+".":"Zatiaľ nemáš žiadnu lesklú kartičku."}</p>`;
}
// Krátky tip iba pri naozaj otvorenom okne; maximálne raz na ID edície.
setTimeout(()=>{try{const e=edNext(),now=Date.now();if(!e||editionWindowState(e,now).phase!=="live"||(COL.ed||{})[e[0]]||LS.get("ctl_edHint","")===e[0])return;LS.set("ctl_edHint",e[0]);toast(e[1]+" Dnes je edícia: "+e[2],"Overené mávnutie počas edície môže priniesť číslovanú kartičku „Bol som pri tom“.","#ffcf4f")}catch(x){}},9000);
// opakovaný úlovok toho istého typu zvyšuje úroveň kartičky
HOOKS.caught.push(a=>{
  const v=COL.types[a.type||"?"];if(!v)return;
  const l=cardLvl(v.n,a.type),pl=cardLvl(v.n-1,a.type);
  if(v.n>1&&l>pl&&!(typeof WB!=="undefined"&&WB))setTimeout(()=>toast("⭐ Kartička povýšená: "+(v.name||a.type),stars(l)+" · zamávané "+v.n+"×","#ffcf4f"),2600);
  setsCheck(a);
});
// do atlasu: sady nad kartičkami, hviezdy na kartičkách
{const base=renderCards;renderCards=function(){setsCheck();base();
  $("monthlyChallenge").innerHTML=monthHTML();}}

/* 📖 Encyklopédia: aj neulovené lietadlo má svoju stránku – vieš, čo hľadať */
const WANT_OFF="🎯 Chcem získať túto kartičku",WANT_ON="🎯 Čakáš na ňu – zrušiť";
function wantsCard(k){return typeWatched(k)||(collectorHuntKey()===k&&!collectorHuntModel().form)}
function openLocked(k){
  const c=CAT[k];if(!c){toast("🔒 "+k,"Toto lietadlo ešte v zbierke nemáš. Pozeraj hore!");return}
  ++cardOpenGeneration;cardReturnAction=null;
  if(!$("cardM").classList.contains("on"))$("cardM").returnFocus=document.activeElement;
  $("cardCollection").hidden=true;
  const r=cardRar(k),nf2=n=>n==null?"–":Number(n).toLocaleString("sk-SK");
  const glider=c.fam==="glider"||c.fam==="motorGlider";
  const hint=glider||k==="Z43"?"Hľadaj ho pri aerokluboch počas lietania. Na radare sa objaví, keď živé dáta zachytia jeho polohu.":r==="l"?"Legendárne – nad Slovenskom ho uvidíš len párkrát do roka. Keď poletí pri tebe, appka ti dá vedieť (ak máš zapnuté upozornenia).":r==="e"?"Epické – vojenské a špeciálne lietadlá, nad Slovenskom len občas. Sleduj oblohu pri cvičeniach a leteckých dňoch.":r==="r"?"Vzácne – občas preletí, najčastejšie na diaľkových linkách vysoko nad nami.":r==="u"?"Menej bežné – oplatí sa pozerať hore ráno a podvečer.":"Bežné – nad Slovenskom lieta denne. Stačí pozrieť hore a zamávať.";
  $("cardBig").innerHTML=`<div class="mcard lockedCard" style="text-align:left">
    <div class="lbl"><span>📖 Atlas · č. ${c.no}</span><span>🔒 neulovené</span></div>
    <div class="lockSil">${cardSVG(k,null,{id:"locked"})}</div>
    <div style="font-size:26px;font-weight:900;margin:6px 0 2px">${esc(c.name)}</div>
    <div class="lookSub">${esc(c.maker)} · ${RAR[r].n}</div>
    <div class="lockStats">
      <div><b>${nf2(c.len)} m</b><small>dĺžka</small></div><div><b>${nf2(c.span)} m</b><small>rozpätie</small></div>
      <div><b>${c.seats?nf2(c.seats):"—"}</b><small>${c.seats?pl(c.seats,"miesto","miesta","miest"):"náklad"}</small></div>${c.range==null?"":`<div><b>${nf2(c.range)} km</b><small>dolet</small></div>`}
      <div><b>${nf2(c.spd)} km/h</b><small>${glider?"max. rýchlosť":"rýchlosť"}</small></div>${c.year?`<div><b>${c.year}</b><small>prvý let</small></div>`:""}
    </div>
    <p style="margin:12px 0 6px;line-height:1.45">💡 ${esc(c.fact)}</p>
    <p class="lookSub" style="margin:0">🔭 ${hint}</p>
    ${(()=>{const ls=lastSeenType(k);return ls?`<p class="lookSub" style="margin:8px 0 0">👀 Naposledy nad tebou: ${ls}</p>`:""})()}
    <details class="cardDetails"><summary>Ďalšie možnosti</summary>
    ${["c","u"].includes(r)&&!(typeof KID==="function"&&KID())?`<div class="acts" style="margin-top:8px"><button class="btn sec" data-ask="${esc(k)}">🤝 Popros kamaráta o kópiu</button></div>`:""}
</details>
    <div class="whereOut lookSub" hidden></div>
    <div class="acts lockedActs"><button class="btn sec" data-where="${esc(k)}">📍 Kde je teraz?</button>${TROPHY.has(k)?"":`<button class="btn ${wantsCard(k)?"sec":"pri"}" data-hunt-pick="${esc(k)}">${wantsCard(k)?WANT_ON:WANT_OFF}</button>`}</div>
  </div>`;
  $("cardShare").style.display="none";$("cardM").classList.add("on","locked");
}
const _ol=openLocked;openLocked=k=>{_ol(k);if($("cardVideo"))$("cardVideo").hidden=true};

function openSharedCard(){
  const match=location.hash.match(/^#karta=([A-Z0-9]{2,5})$/);
  if(!match||!CAT[match[1]])return;
  if(!LS.get("ctl_onb",0)){afterOnb(openSharedCard);return}
  history.replaceState(null,"",location.pathname+location.search);
  const k=match[1],owned=COL.types[k]?.n;
  atlasMode=owned?"mine":"miss";setView("col");
  if(owned)openCard(k);else openLocked(k);
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",openSharedCard,{once:true});
else openSharedCard();
addEventListener("hashchange",openSharedCard);
// v245: jedno tlačidlo = osobný cieľ aj sledovanie (najviac 3 typy); druhé ťuknutie oboje zruší
$("cardBig").addEventListener("click",e=>{
  const b=e.target.closest("[data-hunt-pick]");if(!b)return;const k=b.dataset.huntPick;if(!CAT[k]||TROPHY.has(k))return;
  const on=!wantsCard(k);let L=LS.get("ctl_watchT",[]).filter(x=>x!==k&&!(COL.types[x]&&COL.types[x].n)),out="";
  if(on){out=L.length>=3?L[0]:"";L=[...L,k].slice(-3);LS.set("ctl_collectorHunt",k)}
  else if(collectorHuntKey()===k)LS.set("ctl_collectorHunt","");
  LS.set("ctl_watchT",L);haptic(8);
  b.textContent=on?WANT_ON:WANT_OFF;b.classList.toggle("pri",!on);b.classList.toggle("sec",on);
  if(atlasMode==="mine"||atlasMode==="miss")renderCards();
  renderHangarSpotlight();renderCollectorHuntHome();
  if(typeof huntSync==="function")huntSync(true);
  if(!on)return;
  if(typeof pushHuntOffer==="function"&&pushHuntOffer(k))return;
  const pushOn=typeof PUSH!=="undefined"&&PUSH.on;
  toast("🎯 Osobný cieľ: "+CAT[k].name,(pushOn?"Dám ti vedieť, keď poletí k tebe 🔔":"Uvidíš ho na Oblohe. Upozornenie na prelet zapneš v Nastaveniach.")+(out?" Zo zoznamu vypadlo: "+catGuess(out).name+".":""));
});

/* 🎬 6-sekundové video s odhalením kartičky (na TikTok/Reels/stories), bez hudby */
function vidOK(){return typeof MediaRecorder!=="undefined"&&!!HTMLCanvasElement.prototype.captureStream}
function vidMime(){for(const m of ["video/mp4;codecs=avc1","video/mp4","video/webm;codecs=vp9","video/webm"])try{if(MediaRecorder.isTypeSupported(m))return m}catch(e){}return ""}
if($("cardVideo"))$("cardVideo").onclick=async()=>{
  const key=cardK,card=COL.types[key];if(!card||!vidOK())return;
  const v=shownCard(card);
  const btn=$("cardVideo");btn.disabled=true;btn.textContent="⏳";
  const done=()=>{btn.disabled=false;btn.textContent="🎬"};
  const img=new Image(),W=720,H=1280,CW=560,CH=784;
  img.onload=()=>{
    const c=document.createElement("canvas");c.width=W;c.height=H;const x=c.getContext("2d");
    const stars=Array.from({length:90},()=>[Math.random()*W,Math.random()*H,Math.random()*2+.4,Math.random()*6]);
    const sp=Array.from({length:40},()=>[Math.random()*Math.PI*2,120+Math.random()*320,Math.random()*.6+.4]);
    const name=catGuess(key).name,shiny=!!v.shiny,col=shiny?"#ff4fd8":(RAR[typeTier(key)]||RAR.c).col;
    // dôkaz na konci videa: poradie, mesto, overenie, prezývka
    const proof=v.ver?"✓ Overená":"Neoverená";
    const mime=vidMime(),st=c.captureStream(30),rec=new MediaRecorder(st,mime?{mimeType:mime,videoBitsPerSecond:4e6}:{}),chunks=[];
    rec.ondataavailable=e=>e.data.size&&chunks.push(e.data);
    rec.onstop=()=>{done();const b=new Blob(chunks,{type:(mime||"video/webm").split(";")[0]});if(b.size)grantAch("video");shareBlob(b,"kartička."+(b.type.includes("mp4")?"mp4":"webm"),(shiny?"✨ Lesklá ":"")+"kartička: "+name+" ✈️ "+shareUrl("c",key)+TAGS)};
    const T=6000,t0=performance.now();
    const frame=now=>{
      const t=Math.min(1,(now-t0)/T),ms=now-t0;
      const g=x.createLinearGradient(0,0,W,H);g.addColorStop(0,"#0d1430");g.addColorStop(1,shiny?"#5a1f6b":"#1b2a6b");x.fillStyle=g;x.fillRect(0,0,W,H);
      for(const s of stars){x.fillStyle=`rgba(255,255,255,${.3+.3*Math.sin(ms/400+s[3])})`;x.beginPath();x.arc(s[0],s[1],s[2],0,7);x.fill()}
      x.textAlign="center";x.fillStyle="#fff";x.font="800 34px Unbounded, sans-serif";
      x.fillText(ms<2200?"Čo mi letelo nad hlavou? 👀":shiny?"✨ LESKLÁ KARTIČKA! ✨":"Nová kartička! ✈️",W/2,150);
      // otočenie kartičky v 1,4–2,2 s
      const flip=Math.max(0,Math.min(1,(ms-1400)/800)),sx=Math.abs(Math.cos(flip*Math.PI)),front=flip>=.5;
      const wob=ms<1400?Math.sin(ms/90)*6*(ms/1400):0,sc=front?1+.06*Math.max(0,1-(ms-2200)/600):1;
      x.save();x.translate(W/2+wob,H/2-40);x.scale(sx*sc,sc);
      if(front){
        if(ms>2200){const a=Math.max(0,1-(ms-2200)/1800);x.shadowColor=col;x.shadowBlur=60+80*a}
        x.drawImage(img,-CW/2,-CH/2,CW,CH);
      }else{
        const bg=x.createLinearGradient(-CW/2,-CH/2,CW/2,CH/2);bg.addColorStop(0,"#26336e");bg.addColorStop(1,"#121a45");
        x.fillStyle=bg;x.beginPath();x.roundRect(-CW/2,-CH/2,CW,CH,36);x.fill();x.strokeStyle="rgba(255,255,255,.25)";x.lineWidth=4;x.stroke();
        x.fillStyle="#fff";x.font="900 180px Unbounded, sans-serif";x.textBaseline="middle";x.fillText("?",0,0);x.textBaseline="alphabetic";
      }
      x.restore();
      // iskry po odhalení
      if(ms>2200){const k=Math.min(1,(ms-2200)/1500);for(const p of sp){const r=p[1]*k,a=(1-k)*p[2];if(a<=0)continue;x.fillStyle=shiny?`rgba(255,120,230,${a})`:`rgba(255,230,120,${a})`;x.beginPath();x.arc(W/2+Math.cos(p[0])*r,H/2-40+Math.sin(p[0])*r,5,0,7);x.fill()}}
      if(ms>2600){x.globalAlpha=Math.min(1,(ms-2600)/500);x.fillStyle="#fff";x.font="800 38px Unbounded, sans-serif";x.fillText(name,W/2,H-250);if(proof){x.fillStyle=v.ver?"#6dffc7":"rgba(255,255,255,.8)";x.font="700 26px Inter, sans-serif";x.fillText(proof,W/2,H-205)}
        x.fillStyle="#6dffc7";x.font="900 40px Unbounded, sans-serif";x.fillText("Čo to letí? ✈️",W/2,H-130);
        x.fillStyle="rgba(255,255,255,.8)";x.font="500 23px Inter, sans-serif";x.fillText("Pozri hore a zamávaj · "+APP_HOST,W/2,H-82);x.globalAlpha=1}
      if(t<1)requestAnimationFrame(frame);else setTimeout(()=>rec.stop(),120);
    };
    rec.start(250);requestAnimationFrame(frame);
  };
  img.onerror=done;
  img.src="data:image/svg+xml;charset=utf-8,"+encodeURIComponent(await cardExportSVG(key,v,{id:"v",public:true}));
};

/* 🏛️ vitrína: 3 najlepšie kartičky na profile (1 slot zadarmo, ďalšie za míle) */
const prestige=(k,v)=>RAR[typeTier(k)].p*(v.shiny?3:1)*(v.night?1.3:1)+cardLvl(v.n||1,k)*2+(v.seq&&v.seq<=10?25:0)+(v.seq===1?100:0);
function showSlots(){return 1+((COL.shop||{}).slot2?1:0)+((COL.shop||{}).slot3?1:0)}
function showList(){const own=Object.keys(COL.types).filter(k=>k!=="?"&&COL.types[k].n);let L=Array.isArray(COL.show)?COL.show.filter(k=>own.includes(k)):null;
  if(!L?.length&&!COL.showManual)L=own.sort((a,b)=>prestige(b,COL.types[b])-prestige(a,COL.types[a])).slice(0,showSlots());return (L||[]).slice(0,showSlots())}
function hangarJewelDate(k,v){
  return Math.max(Number(v.shiny)||0,Number(v.first)||0,...(collectorFormCount(v)>=3?Object.values(v.forms).map(x=>Number(x)||0):[]),...collectorEditions(k).map(x=>Number(x.t)||0));
}
function renderHangarSpotlight(){
  const root=$("hangarSpotlight"),owned=COL.types,keys=Object.keys(owned).filter(k=>k!=="?"&&owned[k]?.n);
  const goal=collectorHuntModel(),set=collectionNextSet();
  const active=root.contains(document.activeElement)?document.activeElement?.dataset.hAction:null;
  // v244: hore len jeden ďalší cieľ; obľúbené kartičky sú vo Vitríne a Klenoty majú jedno tlačidlo v albume
  root.toggleAttribute("data-empty",!keys.length);
  const html=keys.length?hangarNextGoal(goal,set):hangarNextGoal(goal,set)+`<p class="hangarEyebrow" data-hangar-use="hangar_first_empty">TVOJA PRVÁ KARTIČKA</p><p>Zamávaj skutočnému lietadlu na Oblohe. Keď získaš kartičku, nájdeš ju tu.</p>
    <div class="hangarActions"><button type="button" class="btn pri" data-h-action="sky">Na Oblohu</button></div>`;
  root.hidden=!html;
  if(root.hangarHTML===html)return;
  root.innerHTML=html;root.hangarHTML=html;
  hangarUseObserve(root);
  if(active)root.querySelector(`[data-h-action="${CSS.escape(active)}"]`)?.focus({preventScroll:true});
}
// Hangár: jeden „Ďalší cieľ“ – vlastný cieľ hráča, potom to, čo beží dnes, potom najbližšia sada, nakoniec denné výzvy
function hangarNextGoal(goal,set){
  let ico="",t="",d="",act="",ty="",go="";
  if(goal?.k&&(goal.form||!goal.done)){ico="🎯";t=(goal.done?"✓ Forma získaná":goal.form?"Môj cieľ · forma chýba":"Môj cieľ")+": "+goal.name;d=goal.done?"Pozri si kartičku":"Keď poletí nad tebou, zamávaj mu";act="goal";ty=goal.k}
  else{const m=typeof seasonMsg==="function"?seasonMsg():null;
    if(m&&["events","advent","santa"].includes(m.go)){const p=m.t.indexOf(" ");ico=m.t.slice(0,p);t=m.t.slice(p+1);d=m.go==="events"?"Choď na Oblohu a zamávaj":m.go==="advent"?"Otvor kalendár":"Pozri, kde je";act="season";go=m.go}
    else if(set){ico="🧩";t=set.set.n+" · "+set.got+" z "+set.set.t.length;d="Chýba "+catGuess(set.next).name;act="goal";ty=set.next}
    else if(typeof DAILY==="object"&&$("dailyTxt")){ico="🎯";t=$("dailyTxt").textContent.replace(/^🎯\s*/,"").replace(/\s*›\s*$/,"");d="Pozri, čo dnes splniť";act="daily"}}
  if(!t)return "";
  return `<div class="nextGoal"><p class="hangarEyebrow">ĎALŠÍ CIEĽ</p><button type="button" class="nextGoalBtn hangarGoal" data-h-action="${act}"${ty?` data-type="${esc(ty)}"`:""}${go?` data-go="${go}"`:""}><span class="nextGoalIco" aria-hidden="true">${esc(ico)}</span><span class="nextGoalTxt"><b>${esc(t)}</b><small>${esc(d)}</small></span><span aria-hidden="true">›</span></button></div>`;
}
$("hangarSpotlight").onclick=e=>{
  const b=e.target.closest("[data-h-action]");if(!b)return;
  const action=b.dataset.hAction,k=b.dataset.type;
  if(action==="sky"){setView("now");return}
  if(action==="daily"){$("dailyStrip").onclick();return}
  if(action==="season"){const go=b.dataset.go;haptic(8);
    if(go==="santa"){$("santaChip").onclick();return}
    if(go==="events"){setView("now");return}
    openCollectionSection("dailyBox");$("adventCard")?.scrollIntoView({behavior:RM()?"auto":"smooth",block:"center"});return}
  if(action==="goal"&&k){
    const goal=collectorHuntModel();
    if(goal.k===k&&goal.form){openCard(k,false,goal.done?goal.form:undefined);return}
    if(!COL.types[k]?.n){openLocked(k);return}
  }
  if(k&&COL.types[k]?.n)openCard(k,false,undefined,null,"");
};
document.addEventListener("visibilitychange",()=>{
  if(document.hidden)return;
  if(hangarUseVisible())for(const id of ["hangarSpotlight","c-types","showcase"])hangarUseObserve($(id));
  if(S.view==="now")hangarUseObserve($("waveJewel")?.parentElement);
  if($("cardM")?.classList.contains("on"))hangarUseObserve($("cardBig"));
});
// Kľúč ostáva iba v pamäti do zápisu existujúcej zbierky a neodchádza v tele telemetrie.
let hangarPendingPins=new Set(),hangarPinDay="";
function hangarPinIntent(k){
  const day=usageDate.format(new Date());
  if(day!==hangarPinDay){hangarPendingPins.clear();hangarPinDay=day}
  hangarPendingPins.add(k);
}
function hangarPinCommitted(saved){
  if(!hangarPendingPins.size)return;
  const committed=hangarPinDay===usageDate.format(new Date())&&saved.showManual&&Array.isArray(saved.show)&&saved.show.some(k=>hangarPendingPins.has(k));
  hangarPendingPins.clear();
  if(committed)hangarUseResult("pin");
}
function renderShow(){
  renderHangarSpotlight();
  const el=$("showcase"),L=showList();
  const previous=el.contains(document.activeElement)?document.activeElement:null;
  el.hidden=!L.length&&!Object.values(COL.types).some(v=>v.n);const lb=$("showcaseLbl");if(lb){lb.hidden=el.hidden;if(lb.nextElementSibling!==el)el.before(lb)}
  if(el.hidden){el.replaceChildren();el.renderedHTML="";return}
  const available=showSlots()>L.length&&Object.keys(COL.types).some(k=>k!=="?"&&COL.types[k]?.n&&!L.includes(k));
  const html=L.map((k,i)=>`<button data-sk="${esc(k)}"${i?"":' data-hangar-use="hangar_feature_seen"'} aria-label="${esc(catGuess(k).name)}">${cardMini(k,COL.types[k])}</button>`).join("")+Array.from({length:showSlots()-L.length},(_,i)=>`<button class="emp" data-empty="1"${i===0&&available?' data-hangar-use="hangar_pin_seen"':""} style="flex:0 0 28%">📌 voľné<br><small>vybrať</small></button>`).join("");
  if(el.renderedHTML===html)return;
  el.innerHTML=html;el.renderedHTML=html;
  hangarUseObserve(el);
  if(previous){
    const replacement=previous.dataset.sk?el.querySelector(`[data-sk="${CSS.escape(previous.dataset.sk)}"]`):el.querySelector("[data-empty]");
    (replacement||el.querySelector("button"))?.focus({preventScroll:true});
  }
}
$("showcase")&&($("showcase").onclick=e=>{const b=e.target.closest("[data-sk]");if(b){cardK=b.dataset.sk;openCard(cardK,false,undefined,null,b.dataset.hangarUse&&hangarUseClicked(b,"feature",e)?"feature":"");return}
  // 📌 prázdne miesto: ponuka 6 najcennejších kartičiek, ktoré ešte nie sú vo vitríne
  if(e.target.closest("[data-empty]")){const inS=showList(),cand=Object.keys(COL.types).filter(k=>COL.types[k].n&&!inS.includes(k)).sort((x,y)=>prestige(y,COL.types[y])-prestige(x,COL.types[x])).slice(0,6);
    if(!cand.length){toast("📌 Zatiaľ nemáš čo vystaviť","Zamávaj lietadlu a získaj kartičku");return}
    $("showcaseBox").innerHTML=`<div class="lbl"><span>📌 Vyber kartičku do vitríny</span></div><div class="cdPick" id="showPick">${cand.map(k=>`<button data-pk="${esc(k)}">${cardMini(k,COL.types[k])}</button>`).join("")}</div><div class="acts"><button class="btn ico" id="showcaseClose" style="flex:1">Zrušiť</button></div>`;
    const modal=$("showcaseM");modal.returnFocus=e.target.closest("[data-empty]");modal.classList.add("on");
    $("showcaseClose").onclick=()=>closeModal(modal);
    $("showPick").onclick=ev=>{const p=ev.target.closest("[data-pk]");if(!p)return;const key=p.dataset.pk,list=showList();if(!COL.types[key]?.n||list.length>=showSlots()||list.includes(key))return;if(hangarUseClicked(p,"pin",ev))hangarPinIntent(key);COL.show=[...list,key];COL.showManual=true;LS.set("ctl_col",COL);closeModal(modal);renderShow();$("showcase").querySelector(`[data-sk="${CSS.escape(key)}"]`)?.focus({preventScroll:true});haptic(10);toast("📌 Vo vitríne","Ukáž ju kamarátom v Hangári")}}});
/* ✈ míle: druhá mena bez platenia – z denných bodov (prvých 60 b naplno, potom 25 %) */
// 🌅 prvé dni hráča: koľký deň hrá (1 = deň inštalácie) a typy, ktoré videl za 7 dní, no kartičku nemá (najvzácnejšie prvé)
function playDay(){const f=LS.get("ctl_first",0);if(!f)return 1;const a=Date.parse(SKD.format(new Date(f))),b=Date.parse(dayKey());return isNaN(a)||isNaN(b)?1:Math.round((b-a)/864e5)+1}
function seenMissing(){const L=LS.get("ctl_seenT",{}),now=Date.now(),R={c:0,u:1,r:2,e:3,l:4};
  return Object.keys(L).filter(k=>now-L[k]<7*864e5&&!(COL.types[k]&&COL.types[k].n)&&!TROPHY.has(k)).sort((a,b)=>(R[typeTier(b)]|0)-(R[typeTier(a)]|0)||L[b]-L[a])}
function mileSync(){
  COL.mi=COL.mi|0;if(COL.ptsSeen==null){COL.ptsSeen=COL.pts;COL.mi=Math.min(300,Math.round(COL.pts/10))}
  const d=COL.pts-COL.ptsSeen;if(d<=0){COL.ptsSeen=COL.pts;return}
  const day=dayKey();if(COL.miDay!==day){COL.miDay=day;COL.miToday=0}
  const full=Math.max(0,Math.min(d,60-COL.miToday)),gain=(full+Math.floor((d-full)*.25))*(playDay()===2?2:1);
  COL.mi+=gain;COL.miToday+=d;COL.ptsSeen=COL.pts;LS.set("ctl_col",COL);
}
const SHOP=[
  {id:"freeze",i:"❄️",n:"Zmrazenie série",d:"Keď vynecháš deň, séria nespadne (max. 3)",c:80,ok:()=>((typeof DAILY!=="undefined"&&DAILY&&DAILY.freeze)|0)<3,buy:()=>{const D=dailyEnsure();D.freeze=(D.freeze|0)+1;LS.set("ctl_daily",D);renderDaily()}},
  {id:"swap",i:"🔄",n:"Ďalšia výmena výzvy",d:"Vymeň dnes ešte jednu výzvu",c:25,ok:()=>true,buy:()=>{const D=dailyEnsure();D.swapped=false;LS.set("ctl_daily",D);renderDaily()}},
  {id:"slot2",i:"🏛️",n:"2. miesto vo vitríne",d:"Vystav ďalšiu kartičku v Hangári",c:200,once:1},
  {id:"slot3",i:"🏛️",n:"3. miesto vo vitríne",d:"Plná vitrína",c:500,once:1,ok:()=>!!(COL.shop||{}).slot2},
  {id:"fr_tatry",i:"🏔️",n:"Rám Tatry",d:"Rám na všetky tvoje kartičky (dá sa prepínať)",c:150,once:1},
  {id:"fr_dunaj",i:"🌊",n:"Rám Dunaj",d:"Rám na všetky tvoje kartičky (dá sa prepínať)",c:250,once:1},
  {id:"fr_noc",i:"🌃",n:"Rám Noc nad mestom",d:"Rám na všetky tvoje kartičky (dá sa prepínať)",c:400,once:1},
];
// v244: koľko míľ hráč získa za bežný deň – z jeho vlastných bodov a dní, keď naozaj mával (prvých 60 b naplno, potom 25 %)
function mileRate(){const days=typeof careerDays==="function"?careerDays():0;if(days<3)return 0;const p=(COL.pts|0)/days;return Math.round(Math.min(60,p)+Math.max(0,p-60)*.25)}
function shopOpen(){
  const list=$("shopList"),focused=list.contains(document.activeElement)?document.activeElement:null;
  if(!$("shopM").classList.contains("on"))$("shopStatus").textContent="";
  const key=focused?.dataset.frame||focused?.dataset.buy;
  mileSync();COL.shop=COL.shop||{};
  $("shopMi").textContent="✈ "+nf(COL.mi)+" "+pl(COL.mi,"míľa","míle","míľ");
  {const r=mileRate(),el=$("shopRate");el.hidden=!r;if(r)el.textContent="Podľa tvojho hrania: bežný deň je asi "+nf(r)+" "+pl(r,"míľa","míle","míľ")+"."}
  $("shopList").innerHTML=SHOP.map(x=>{const own=x.once&&COL.shop[x.id],can=!own&&(!x.ok||x.ok())&&COL.mi>=x.c;
    const fr=own&&x.id.startsWith("fr_"),act=fr&&COL.frame===x.id;
    return `<div class="shopRow"><span style="font-size:26px">${x.i}</span><div>${x.n}<small>${x.d}</small></div>${fr?`<button class="btn ${act?"pri":"sec"}" data-frame="${x.id}">${act?"✓ používaš":"Použiť"}</button>`:`<button class="btn ${can?"pri":"sec"}" data-buy="${x.id}" ${can?"":"disabled"}>${own?"✓ máš":"✈ "+x.c}</button>`}</div>`}).join("");
  $("shopM").classList.add("on");
  if(key){
    const target=[...list.querySelectorAll("button:not([disabled])")].find(b=>b.dataset.frame===key||b.dataset.buy===key);
    (target||$("shopClose")).focus({preventScroll:true});
  }
}
$("b-miles")&&($("b-miles").onclick=shopOpen);$("shopClose")&&($("shopClose").onclick=()=>$("shopM").classList.remove("on"));
$("shopList")&&($("shopList").onclick=e=>{const f=e.target.closest("[data-frame]");if(f){COL.frame=COL.frame===f.dataset.frame?"":f.dataset.frame;LS.set("ctl_col",COL);haptic(10);$("shopStatus").textContent=COL.frame?"Rám nastavený – uvidíš ho na kartičkách.":"Rám vypnutý.";shopOpen();renderShow();return}
  const b=e.target.closest("[data-buy]");if(!b)return;const x=SHOP.find(q=>q.id===b.dataset.buy);if(!x||b.disabled||(x.once&&COL.shop[x.id])||(x.ok&&!x.ok())||COL.mi<x.c)return;
  COL.mi-=x.c;if(x.once)COL.shop[x.id]=Date.now();if(x.buy)x.buy();LS.set("ctl_col",COL);haptic(20);$("shopStatus").textContent=x.n+" – hotovo. Zostáva "+nf(COL.mi)+" "+pl(COL.mi,"míľa","míle","míľ")+". ";if(x.id.startsWith("fr_"))COL.frame=x.id,LS.set("ctl_col",COL);shopOpen();renderShow();renderMileBalance()});
/* 🎁 daruj kópiu – odkaz pre kamaráta (server overí duplikát) */
const giftDrafts=new Map(),giftPending=new Set();
function giftOwnerKey(k){return SOC.cid+":"+k}
function giftPanel(k){
  if(cardK!==k||!$("cardM").classList.contains("on")||KID())return null;
  return $("cardGiftPanel");
}
function loadQR(){return window.qrcode?Promise.resolve():new Promise((res,rej)=>{const s=document.createElement("script");s.src="lib/qrcode.js";s.onload=res;s.onerror=rej;document.head.appendChild(s)})}
function giftRender(k,message=""){
  const panel=giftPanel(k);if(!panel)return;
  const key=giftOwnerKey(k),draft=giftDrafts.get(key),busy=giftPending.has(key);
  panel.hidden=!draft&&!busy&&!message;
  $("cardGiftStatus").textContent=message||(busy?"Pripravujem darček…":draft?"Darček je pripravený. Kamarát môže nasnímať QR kód alebo otvoriť odkaz.":"");
  const button=$("cardBig").querySelector("[data-gift]");
  if(button){button.disabled=busy;button.textContent=draft?"🎁 Zobraziť pripravený darček":"🎁 Daruj kópiu"}
  const qr=$("cardGiftQR"),link=$("cardGiftLink"),send=$("cardGiftSend"),next=$("cardGiftNew");
  qr.replaceChildren();qr.style.cssText="max-width:220px;margin:10px auto;background:#fff";
  link.hidden=send.hidden=next.hidden=!draft||busy;
  if(!draft||busy)return;
  link.value=draft.url;
  loadQR().then(()=>{
    if(!qr.isConnected||giftDrafts.get(key)!==draft||giftPending.has(key))return;
    const q=qrcode(0,"M");q.addData(draft.url);q.make();qr.innerHTML=q.createSvgTag({cellSize:6,margin:2,scalable:true,alt:"QR kód darčeka"});
  }).catch(()=>{});
  send.onclick=async()=>{
    try{if(navigator.share){await navigator.share({title:"Darček",text:draft.text,url:draft.url});return}}catch(e){if(e.name==="AbortError")return}
    try{await navigator.clipboard.writeText(draft.text+" "+draft.url);if(panel.isConnected)$("cardGiftStatus").textContent="Odkaz je skopírovaný."}
    catch(e){if(link.isConnected){link.focus();link.select();$("cardGiftStatus").textContent="Skopíruj označený odkaz."}}
  };
  next.onclick=()=>giftMake(k,true);
}
async function giftMake(k,again=false){
  if(KID()||!giftPanel(k))return;
  const key=giftOwnerKey(k);
  if(giftPending.has(key))return;
  if(giftDrafts.has(key)&&!again){giftRender(k);return}
  if(!SOC.api){giftRender(k,"Darovať môžeš, keď budeš online.");return}
  giftPending.add(key);giftRender(k);
  let message="";
  try{
    const r=await apiPost("/api/gift",{type:k}),j=await r.json();
    if(giftOwnerKey(k)!==key)return;
    if(!j.code){message={dup:"Potrebuješ aspoň 2 overené stretnutia tohto typu.",tier:"Darovať sa dajú len bežné a nezvyčajné kartičky.",new:"Darovať môžeš po 7 dňoch v appke.",rate:"Dnes si už daroval(a) 3×.",kid:"V detskom režime to nejde."}[j.error]||"Darček sa nepodarilo pripraviť. Skús neskôr.";return}
    const url=shareUrl("g",j.code,"n="+encodeURIComponent(LS.get("ctl_nick","")||"Kamarát")+"&ty="+k),text=`🎁 Darujem ti kartičku ${catGuess(k).name} z appky Čo to letí? ✈️ Keď mu potom sám zamávaš, bude celá tvoja.`;
    giftDrafts.set(key,{url,text});
  }catch(e){message="Darček sa nepodarilo pripraviť. Skontroluj pripojenie."}
  finally{giftPending.delete(key);if(giftOwnerKey(k)===key)giftRender(k,message)}
}
async function giftClaim(){const m=location.hash.match(/dar=([A-Za-z0-9]{6,8})/);if(!m)return;
  if(!LS.get("ctl_onb",0)){afterOnb(giftClaim);return}if(typeof KID==="function"&&KID())return;
  // prehliadač v Messengeri/Instagrame má vlastné úložisko – darček by ostal tam; najprv ponúkni Safari, po ✕ ho otvoríme tu
  if(typeof inApp!=="undefined"&&inApp&&!LS.get("ctl_inappX",false)){inAppBar();const x=document.querySelector(".inappBar .inappClose");x&&x.addEventListener("click",()=>setTimeout(giftClaim,300));toast("🎁 Darček otvor v Safari","Ťukni ⋯ → Otvoriť v prehliadači, nech sa kartička nestratí");return}
  history.replaceState(null,"",location.pathname);
  try{const r=await apiPost("/api/giftclaim",{code:m[1]});if(r.status===401||r.status>=500)throw 0;const j=await r.json();if(!j.type){toast("🎁 Darček už nie je platný",j.error==="self"?"Toto je tvoj vlastný darček 🙂":"Možno ho už niekto použil");return}
    const v=COL.types[j.type];if(v&&v.n){toast("🎁 Túto kartičku už máš","Aj tak vďaka – darček poslal(a) "+j.from+" 💛");return}
    COL.types[j.type]={n:0,r:typeTier(j.type),name:catGuess(j.type).name,first:Date.now(),gift:{from:j.from,t:Date.now()}};LS.set("ctl_col",COL);
    toast("🎁 Máš darček! Posiela: "+j.from,catGuess(j.type).name+" – zamávaj mu a kartička bude celá tvoja");confetti(60);renderCol();
  }catch(e){try{history.replaceState(null,"",location.pathname+"#dar="+m[1])}catch(x){}toast("🎁 Darček sa zatiaľ neotvoril","Skúsim znova, keď budeš online")}}
setTimeout(giftClaim,1500);addEventListener("hashchange",giftClaim);addEventListener("online",giftClaim);
function renderMileBalance(){
  $("c-miles").textContent=nf(COL.mi|0);
  $("c-milesL").textContent=pl(COL.mi|0,"míľa","míle","míľ");
}
HOOKS.view.push(v=>{if(v==="col"){mileSync();renderMileBalance()}});
// 🛷 Santa = edícia roka
HOOKS.caught.push(a=>{if(a.santa){COL.ed=COL.ed||{};const id="santa"+new Date().getFullYear();if(!COL.ed[id]){COL.ed[id]={n:"Santa "+new Date().getFullYear(),no:0,t:Date.now(),ty:"SLEIGH"};LS.set("ctl_col",COL)}}});

/* 🔎 prečo moje mávnutia neboli overené (vlastné dáta zo servera) */
// dôvod zo servera → kód podmienky (staré aj nové texty)
const whyCode=w=>!w?"":/nenaš/.test(w)?"nf":/nedostup|neodpoved/.test(w)?"net":/nízko/.test(w)?"low":/GPS/.test(w)?"gps":/Slovensk|VPN/.test(w)?"cc":/30 km|ďaleko/.test(w)?"far":"?";
const WHY_CHECK=[["nf","Lietadlo je v dátach o letoch"],["low","Bolo aspoň 8° nad obzorom"],["gps","Poloha je z GPS (nie ručne vybrané mesto)"],["cc","Si na Slovensku a bez VPN"],["far","Do 30 km od miesta, kde si dnes začal(a)"]];
const WHY_DO={nf:"Lietadlo nebolo v dátach o letoch (napr. vojenské bez odpovedača). Skús ďalšie lietadlo tohto typu.",net:"Dáta o letoch boli chvíľu nedostupné. Zamávaj tomuto typu znova – overí sa.",low:"Zamávaj, keď bude lietadlo vyššie nad obzorom (aspoň 10°).",gps:"Mávnutie sa ráta len s čerstvou polohou z GPS. Zapni polohu v mobile, ťukni hore na pilulku s miestom a vyber 📍 Moja poloha (GPS). Pred mávnutím počkaj, kým sa poloha načíta.",cc:"Vypni VPN alebo Súkromné prenášanie iCloudu a zamávaj znova.",far:"Overujú sa mávnutia do 30 km od miesta, kde si dnes prvýkrát zamával(a), alebo počas cesty (auto, vlak), keď medzi mávnutiami naozaj cestuješ. Zajtra sa to vynuluje."};
async function whyShow(){
  const el=$("whyList");if(!el)return;el.textContent="Načítavam…";const k=cardK;
  try{const r=await apiPost("/api/mywhy",{});const j=await r.json().catch(()=>({}));
    if(!r.ok){el.innerHTML="⚠️ Teraz sa nedá zistiť, prečo. Skús to o chvíľu.<br><small>kód "+r.status+(j.error?" / "+esc(j.error):"")+(SOC.helloErr?" · prihlásenie "+esc(SOC.helloErr):"")+"</small>";return}
    const tm=t=>new Date(t).toLocaleTimeString("sk-SK",{hour:"2-digit",minute:"2-digit"});
    const rows=j.rows||[],mine=rows.filter(x=>x.type===k),last=mine[0];
    const det=`<details class="whyDet"><summary>Podrobnosti</summary><small>Server ťa pozná ako „${esc(j.nick||"bez prezývky")}“ · dnes ${j.wavesToday|0} ${pl(j.wavesToday|0,"mávnutie","mávnutia","mávnutí")} · ${j.verified|0} ${pl(j.verified|0,"overený typ","overené typy","overených typov")} · krajina ${esc(j.country||"?")}${j.today?" · dnešné miesto: "+esc(j.today.town||"?"):""}</small><br>`+
      rows.map(x=>`${tm(x.t)} · ${esc(x.type||"?")} · ${x.el==null?"?":Math.round(x.el)+"°"} · ${x.ok?"✓ overené":"✗ "+esc(x.why||"")}`).join("<br>")+`</details>`;
    let head;
    if(!last)head=`Pri tejto kartičke server nemá záznam z posledných dní (možno bola získaná bez internetu alebo pred opravou). Overí sa, keď tomuto typu zamávaš znova.`+(S.manual?`<br>📍 ${WHY_DO.gps}`:"");
    else if(last.ok)head=`✓ Posledné mávnutie (${tm(last.t)}) server overil. Ak kartička ešte nesvieti ako overená, zavri ju a otvor znova.`;
    else{const c=whyCode(last.why);
      head=`<b>Mávnutie o ${tm(last.t)}:</b><div class="whyChk">`+(c==="net"?`<div>✗ Dáta o letoch boli dočasne nedostupné</div>`:WHY_CHECK.map(([id,t],i)=>{const idx=WHY_CHECK.findIndex(x=>x[0]===c);const st=idx<0?"✓":i<idx?"✓":i===idx?"✗":"·";return `<div class="${st==="✗"?"no":st==="·"?"na":""}">${st} ${t}${id==="low"&&last.el!=null?" ("+Math.round(last.el)+"°)":""}</div>`}).join(""))+`</div>👉 ${WHY_DO[c]||"Zamávaj tomuto typu znova."}`}
    el.innerHTML=head+det;
  }catch(e){el.textContent="Bez internetu – skús neskôr."}
}

// dlaždice na profile: ťuk → atlas (typy / vzácne)
for(const [id,rare] of [["c-t",false],["c-r",true]]){const el=$(id)&&$(id).parentElement;if(!el)continue;
  el.onclick=()=>{atlasMode="mine";atlasRare=rare;atlasOpen=true;renderCards();haptic(6);setTimeout(()=>{const atlas=$("c-types");atlas.scrollIntoView({behavior:RM()?"auto":"smooth",block:"start"});atlas.querySelector(".atTabs .on")?.focus({preventScroll:true})},50);if(rare)toast("💎 Tvoje vzácne typy","Vzácne, epické a legendárne")}}

// 👀 kedy bol typ naposledy nad tebou + 🔔 strážca typu (upozorní, keď taký typ preletí nad tebou)
function lastSeenType(k){const L=LS.get("ctl_seenT",{}),t=L[k];if(!t)return "";const d=new Date(t),today=SKD.format(new Date())===SKD.format(d);
  return (today?"dnes ":d.toLocaleDateString("sk-SK",{day:"numeric",month:"numeric"})+" ")+d.toLocaleTimeString("sk-SK",{hour:"2-digit",minute:"2-digit"})}
function typeWatched(k){return (LS.get("ctl_watchT",[])||[]).includes(k)}
HOOKS.live.push(()=>{if(!S.list||!S.loaded||S.failN||skyStale()||!navigator.onLine)return;const now=Date.now(),L=LS.get("ctl_seenT",{});let ch=false;
  for(const a of S.list){if(!a.type||!waveEl(a))continue;if(!L[a.type]||now-L[a.type]>60e3){L[a.type]=now;ch=true}
    if(typeWatched(a.type)&&!(COL.types[a.type]&&COL.types[a.type].n)&&!(SOC.watchHit||{})[a.hex]){SOC.watchHit=SOC.watchHit||{};SOC.watchHit[a.hex]=1;S.pick=a.hex;try{tick(true)}catch(e){}
      toast("🔔 "+catGuess(a.type).name+" je nad tebou!","Zamávaj – kartička ti chýba 👋","#ffcf4f");haptic([60,40,60,40,200]);
      try{if(document.hidden&&Notification.permission==="granted")new Notification("🔔 "+catGuess(a.type).name+" je nad tebou!",{body:"Zamávaj – kartička ti chýba",tag:"watch"})}catch(e){}}}
  if(ch){const ks=Object.keys(L);if(ks.length>400)for(const k of ks.sort((x,y)=>L[x]-L[y]).slice(0,100))delete L[k];LS.set("ctl_seenT",L)}});

// 🎯 Hľadaná kartička dňa: 1 chýbajúca bežná/nezvyčajná kartička (rovnaká pre celý kraj), za stretnutie v ten deň +50 míľ
function wantedToday(){
  // pevná na celý deň (vyberie sa, až keď appka pozná polohu), aby sa po stretnutí nezmenila
  const sv=LS.get("ctl_wantedK","");if(sv.slice(0,10)===dayKey())return sv.slice(10)||null;
  if(!S.pos)return null;
  const w=wantedPick();if(w)LS.set("ctl_wantedK",dayKey()+w);return w}
function wantedPick(){const kk=typeof krajOf==="function"?krajOf(S.pos):"XX",pool=CATALOG.map(c=>c[0]).filter(k=>!TROPHY.has(k)&&["c","u"].includes(typeTier(k))).sort();
  if(playDay()===3){const sm=seenMissing().find(k=>pool.includes(k));if(sm)return sm} // 3. deň: hľadaná je typ, ktorý už nad tebou letel
  const order=pool.slice().sort((a,b)=>hash(dayKey()+kk+a)-hash(dayKey()+kk+b));return order.find(k=>!(COL.types[k]&&COL.types[k].n))||null}
function wantedHTML(){const k=wantedToday();if(!k)return "";const got=LS.get("ctl_wanted","")===dayKey()+k;
  return `<div class="wanted" style="grid-column:1/-1" data-lk="${esc(k)}" role="button"><div class="wT">🎯 HĽADANÁ DNES</div><div class="wN">${esc(catGuess(k).name)}</div><div class="lookSub">${got?"✅ Máš ju! +50 míľ":"Zamávaj jej dnes a dostaneš +50 míľ ✈ a odznak"}</div></div>`}
HOOKS.caught.push(a=>{const k=a.type;if(!k||k!==wantedToday())return;
  if(LS.get("ctl_wanted","")===dayKey()+k)return;LS.set("ctl_wanted",dayKey()+k);COL.mi=(COL.mi|0)+50;LS.set("ctl_col",COL);grantAch("wanted");
  if(WB)toast("🎯 Hľadaná kartička dňa!","+50 míľ ✈ – presne túto si dnes mal(a) nájsť","#ffcf4f");
  else setTimeout(()=>toast("🎯 Hľadaná kartička dňa!","+50 míľ ✈ – presne túto si dnes mal(a) nájsť","#ffcf4f"),3000)});
ACH.push({id:"wanted",i:"🔎",n:"Hľadaná kartička dňa",h:"Získaj kartičku, ktorú appka v Atlase označí ako Hľadaná dnes",c:()=>false});

// 🤝 popros kamaráta: ten, kto má 2 overené kópie, ti môže jednu darovať (🎁 Daruj kópiu na kartičke)
$("cardBig").addEventListener("click",async e=>{const b=e.target.closest("[data-ask]");if(!b)return;const k=b.dataset.ask,nm=catGuess(k).name;
  const text=`🤝 Chýba mi kartička ${nm} v appke Čo to letí? ✈️ Ak ju máš aspoň 2×, otvor ju a ťukni na 🎁 Daruj kópiu – pošli mi odkaz 🙏`,url=appLink();
  try{if(navigator.share){await navigator.share({text,url});return}}catch(er){if(er.name==="AbortError")return}
  try{await navigator.clipboard.writeText(text+" "+url);toast("📋 Skopírované","Pošli to kamarátom")}catch(er){prompt("Skopíruj:",text+" "+url)}});
