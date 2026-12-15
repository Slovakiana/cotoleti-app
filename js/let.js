"use strict";
/* ✈️ Môj let – stránka pre cestujúcich: kto im zo zeme mával (len mestá, počty a emoji) */
(()=>{
  const $=id=>document.getElementById(id);
  const API=/(^|\.)cotoleti\.app$|workers\.dev$/.test(location.hostname)?location.origin:"https://cotoleti.app";
  const esc=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
  const T={
    sk:{h1:"Kto ti mával z oblohy?",lead:"Ľudia na Slovensku a v Česku mávajú lietadlám nad sebou cez hru Čo to letí?. Zadaj číslo svojho letu a pozri, odkiaľ ti mávali.",
      go:"Hľadať",ph:"Číslo letu, napr. W6 2201",ph2:"Hľadať podľa mesta alebo aerolinky",hint:"Číslo letu nájdeš na palubnom lístku. Mávanie sa zobrazí pár minút po prelete.",
      today:"Dnes mávali týmto letom",back:"← Iný let",towns:"Odkiaľ ti mávali",mails:"Pozdravy, ktoré niesol tvoj let",save:"⬇️ Uložiť obrázok",share:"↗ Zdieľať",
      note:"Ukazujeme len počty, mestá a emoji. Žiadne mená ani presné polohy ľudí na zemi.",
      foot:"Čo to letí? je slovenská hra pre deti a rodiny: zamávaj skutočnému lietadlu a získaj jeho kartičku.",play:"Hrať",air:"Pre aerolinky",priv:"Súkromie",
      k:"Zo zeme ti mávali",people:n=>n===1?"človek":n>=2&&n<=4?"ľudia":"ľudí",waved:n=>n===1?"ti zamával":"ti zamávali",
      live:"● Práve letí – mávanie pribúda",none:"Dnes zatiaľ nikto nemával. Skús to o chvíľu – stačí, keď lietadlo preletí nad Slovenskom alebo Českom.",
      notfound:"Tomuto letu sme zatiaľ mávanie nenašli. Over číslo letu na palubnom lístku, alebo skús neskôr – mávanie sa zobrazí pár minút po prelete.",
      err:"Nepodarilo sa načítať údaje. Skús to znova.",others:"ďalšie miesta",loading:"Načítavam…",
      imgK:"Z neba mi mávali",imgSub:n=>n===1?"človek zo zeme":n<=4?"ľudia zo zeme":"ľudí zo zeme",imgFoot:"Mávajú hráči hry Čo to letí? · cotoleti.app",
      shareTxt:n=>"Pri lete mi zo zeme zamávalo "+n+" "+(n===1?"človek":n<=4?"ľudia":"ľudí")+" 👋",
      MAILS:["Pekný deň! ☀️","Pozdrav zo Slovenska 🇸🇰","Šťastnú cestu! ✈️","Mávam ti zdola 👋","Dobrú noc 🌙","Zdravím z oblakov ☁️","Usmej sa 😊","Si super! 🔥","Bezpečný let 🙏","Ahoj z gauča 🛋️","Pekný výhľad! 🌄","Ahoj z okna 🪟"],
      from:"z",slovakia:"zo Slovenska",loc:"sk-SK"},
    cs:{h1:"Kdo ti mával ze země?",lead:"Lidé na Slovensku a v Česku mávají letadlům nad sebou ve hře Co to letí?. Zadej číslo svého letu a podívej se, odkud ti mávali.",
      go:"Hledat",ph:"Číslo letu, např. W6 2201",ph2:"Hledat podle města nebo aerolinky",hint:"Číslo letu najdeš na palubní vstupence. Mávání se zobrazí pár minut po přeletu.",
      today:"Dnes mávali těmto letům",back:"← Jiný let",towns:"Odkud ti mávali",mails:"Pozdravy, které nesl tvůj let",save:"⬇️ Uložit obrázek",share:"↗ Sdílet",
      note:"Ukazujeme jen počty, města a emoji. Žádná jména ani přesné polohy lidí na zemi.",
      foot:"Co to letí? je slovenská hra pro děti a rodiny: zamávej skutečnému letadlu a získej jeho kartičku.",play:"Hrát",air:"Pro aerolinky",priv:"Soukromí",
      k:"Ze země ti mávali",people:n=>n===1?"člověk":n>=2&&n<=4?"lidé":"lidí",waved:n=>n===1?"ti zamával":"ti zamávali",
      live:"● Právě letí – mávání přibývá",none:"Dnes zatím nikdo nemával. Zkus to za chvíli – stačí, když letadlo přeletí nad Slovenskem nebo Českem.",
      notfound:"U tohoto letu jsme zatím mávání nenašli. Ověř číslo letu na palubní vstupence, nebo to zkus později – mávání se zobrazí pár minut po přeletu.",
      err:"Údaje se nepodařilo načíst. Zkus to znovu.",others:"další místa",loading:"Načítám…",
      imgK:"Z nebe mi mávali",imgSub:n=>n===1?"člověk ze země":n<=4?"lidé ze země":"lidí ze země",imgFoot:"Mávají hráči hry Co to letí? · cotoleti.app",
      shareTxt:n=>"Při letu mi ze země zamávalo "+n+" "+(n===1?"člověk":n<=4?"lidé":"lidí")+" 👋",
      MAILS:["Hezký den! ☀️","Pozdrav ze Slovenska 🇸🇰","Šťastnou cestu! ✈️","Mávám ti zdola 👋","Dobrou noc 🌙","Zdravím z oblaků ☁️","Usměj se 😊","Jsi super! 🔥","Bezpečný let 🙏","Ahoj z gauče 🛋️","Hezký výhled! 🌄","Ahoj z okna 🪟"],
      from:"z",slovakia:"ze Slovenska",loc:"cs-CZ"},
    en:{h1:"Who waved at you from the ground?",lead:"People in Slovakia and Czechia wave at planes overhead with the game Čo to letí? (What's flying?). Enter your flight number and see where they waved from.",
      go:"Search",ph:"Flight number, e.g. W6 2201",ph2:"Search by city or airline",hint:"Your flight number is on your boarding pass. Waves appear a few minutes after the flyover.",
      today:"Flights people waved at today",back:"← Another flight",towns:"Where they waved from",mails:"Greetings your flight carried",save:"⬇️ Save image",share:"↗ Share",
      note:"We only show counts, towns and emoji. No names or exact locations of people on the ground.",
      foot:"Čo to letí? is a Slovak game for kids and families: wave at a real plane and collect its card.",play:"Play",air:"For airlines",priv:"Privacy",
      k:"From the ground, you were waved at by",people:n=>n===1?"person":"people",waved:n=>n===1?"waved at you":"waved at you",
      live:"● In the air now – waves are coming in",none:"Nobody has waved yet today. Check back soon – it starts once a plane crosses Slovakia or Czechia.",
      notfound:"We haven't found any waves for this flight yet. Check the flight number on your boarding pass, or try later – waves appear a few minutes after the flyover.",
      err:"Couldn't load the data. Please try again.",others:"other places",loading:"Loading…",
      imgK:"Waved at from the sky",imgSub:n=>n===1?"person on the ground":"people on the ground",imgFoot:"Waves from players of Čo to letí? · cotoleti.app",
      shareTxt:n=>n+" "+(n===1?"person":"people")+" on the ground waved at my plane 👋",
      MAILS:["Have a nice day! ☀️","Greetings from Slovakia 🇸🇰","Have a safe trip! ✈️","Waving at you from below 👋","Good night 🌙","Hello from the clouds ☁️","Smile 😊","You're awesome! 🔥","Fly safe 🙏","Hi from the sofa 🛋️","Enjoy the view! 🌄","Hi from my window 🪟"],
      from:"from",slovakia:"from Slovakia",loc:"en-GB"}
  };
  const qs=new URLSearchParams(location.search);
  let lang=qs.get("lang")||(()=>{try{return localStorage.getItem("ctl_letLang")}catch(e){return null}})()||(/^cs/i.test(navigator.language||"")?"cs":/^sk/i.test(navigator.language||"")?"sk":"en");
  if(!T[lang])lang="sk";
  const L=()=>T[lang];
  let cur=null,refreshT=0,listData=null,base=null;
  function applyLang(){
    document.documentElement.lang=lang;
    for(const el of document.querySelectorAll("[data-t]")){const v=L()[el.dataset.t];if(typeof v==="string")el.textContent=v}
    for(const el of document.querySelectorAll("[data-tp]")){const v=L()[el.dataset.tp];if(v)el.placeholder=v}
    for(const b of document.querySelectorAll(".lang button"))b.setAttribute("aria-pressed",String(b.dataset.lang===lang));
    document.title=({sk:"Môj let",cs:"Můj let"}[lang]||"My flight")+" · Čo to letí?";
    if(cur)renderFlight(cur);else if(listData)renderList(listData);
  }
  document.querySelector(".lang").addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;lang=b.dataset.lang;try{localStorage.setItem("ctl_letLang",lang)}catch(e){}
    const u=new URL(location.href);u.searchParams.set("lang",lang);history.replaceState(null,"",u);applyLang()});
  async function get(path){const r=await fetch(API+path,{cache:"no-store"});const j=await r.json().catch(()=>({}));if(!r.ok&&r.status!==404)throw Error(r.status);return {status:r.status,j}}
  const fno=f=>f.iata?f.iata.replace(/^([A-Z0-9]{2})(\d)/,"$1 $2"):f.call;
  const place=(name,code)=>name?(code?name+" ("+code+")":name):code||"";
  const route=f=>{const o=place(f.orig,f.oi),d=place(f.dest,f.di);return o&&d?o+" → "+d:d?"→ "+d:""};
  const hm=t=>new Date(t).toLocaleTimeString(L().loc,{hour:"2-digit",minute:"2-digit",timeZone:"Europe/Bratislava"});
  const nf=n=>Number(n||0).toLocaleString(L().loc);
  /* zoznam dnešných letov */
  async function loadList(c){
    $("list").innerHTML=`<div class="empty">${esc(L().loading)}</div>`;
    try{const {j}=await get("/api/flights"+(c?"?"+(/^[A-Za-z0-9 ]{3,9}$/.test(c)&&/\d/.test(c)?"q="+encodeURIComponent(c.replace(/\s/g,"")):"c="+encodeURIComponent(c)):""));listData=j;renderList(j)}
    catch(e){$("list").innerHTML=`<div class="empty">${esc(L().err)}</div>`}
  }
  function renderList(j){
    const ls=j&&j.list||[];
    $("list").innerHTML=ls.length?ls.map(f=>`<button class="fl" type="button" data-fk="${esc(f.fk)}"><b>${esc(fno(f))}${f.al?" · "+esc(f.al):""}</b><small>${esc(route(f)||f.type||"")} · ${esc(hm(f.t1))}</small><span class="n">👋 ${nf(f.n)}</span></button>`).join(""):`<div class="empty">${esc(L().none)}</div>`;
  }
  $("list").addEventListener("click",e=>{const b=e.target.closest("[data-fk]");if(b)open({fk:b.dataset.fk})});
  let ct=0;$("city").addEventListener("input",()=>{clearTimeout(ct);ct=setTimeout(()=>loadList($("city").value.trim()),350)});
  $("form").addEventListener("submit",e=>{e.preventDefault();const q=$("q").value.toUpperCase().replace(/[^A-Z0-9]/g,"");if(q.length>=3)open({q})});
  /* detail letu */
  async function open(o,push=true){
    clearTimeout(refreshT);
    try{
      const {status,j}=await get("/api/flight?"+(o.fk?"fk="+encodeURIComponent(o.fk):"q="+encodeURIComponent(o.q)));
      if(status===404){cur=null;$("flight").hidden=true;$("find").hidden=false;$("list").innerHTML=`<div class="empty">${esc(L().notfound)}</div>`;$("todayH").hidden=true;return}
      cur=j;$("find").hidden=true;$("flight").hidden=false;
      if(push){const u=new URL(location.href);u.search="";u.searchParams.set("f",j.fk);if(lang!=="sk")u.searchParams.set("lang",lang);history.pushState({fk:j.fk},"",u)}
      renderFlight(j);window.scrollTo(0,0);
      if(Date.now()-j.t1<30*60e3)refreshT=setTimeout(()=>open({fk:j.fk},false),60e3);
    }catch(e){$("list").innerHTML=`<div class="empty">${esc(L().err)}</div>`}
  }
  addEventListener("popstate",()=>{const f=new URLSearchParams(location.search).get("f");if(f)open({fk:f},false);else{cur=null;$("flight").hidden=true;$("find").hidden=false;$("todayH").hidden=false;loadList("")}});
  $("back").addEventListener("click",e=>{e.preventDefault();history.pushState(null,"","let.html"+(lang!=="sk"?"?lang="+lang:""));cur=null;$("flight").hidden=true;$("find").hidden=false;$("todayH").hidden=false;loadList("")});
  function renderFlight(f){
    const t=L(),em=Object.entries(f.emoji||{}).sort((a,b)=>b[1]-a[1]);
    const day=new Date(f.t0).toLocaleDateString(t.loc,{day:"numeric",month:"long",timeZone:"Europe/Bratislava"});
    $("hero").innerHTML=`<div class="k">${esc(t.k)}</div><div class="big">${nf(f.n)}</div><div class="sub">${esc(t.people(f.n))} 👋</div>
      <div class="rt"><b>${esc(fno(f))}</b>${f.al?" · "+esc(f.al):""}${route(f)?"<br>"+esc(route(f)):""}<br>${esc(day)} · ${esc(hm(f.t0))}${f.t1-f.t0>60e3?"–"+esc(hm(f.t1)):""}${f.type?" · "+esc(f.type):""}</div>
      ${Date.now()-f.t1<20*60e3?`<div class="live">${esc(t.live)}</div>`:""}
      ${em.length?`<div class="emo">${em.slice(0,8).map(([e,n])=>`<span>${esc(e)} ${nf(n)}</span>`).join("")}</div>`:""}`;
    const tw=f.towns||[],inTowns=tw.reduce((s,x)=>s+x.n,0),rest=f.n-inTowns;
    $("townsH").hidden=!tw.length;
    $("towns").innerHTML=tw.slice(0,24).map(x=>`<div><span>${esc(x.t)}</span><b>${nf(x.n)}</b></div>`).join("")+(tw.length&&rest>0?`<div><span>${esc(t.others)}</span><b>${nf(rest)}</b></div>`:"");
    const ms=(f.mails||[]).map(m=>({txt:m.m||t.MAILS[m.i]||t.MAILS[0],town:m.town}));
    $("mailsH").hidden=!ms.length;
    $("mails").innerHTML=ms.slice(0,12).map(m=>`<div class="mail"><p>${esc(m.txt)}</p><small>✉️ ${esc(m.town?"📍 "+m.town:t.slovakia)}</small></div>`).join("");
    drawMap(f);
  }
  /* mapa Slovenska s bodkami */
  // len Slovensko; keď mávali aj z Česka, mapa sa rozšíri na obe krajiny
  const BB_SK={w:16.75,e:22.65,s:47.65,n:49.7},BB_CSK={w:12,e:22.65,s:47.65,n:51.1},MW=760;
  let BB=BB_SK,MH=0,HOME=["SK"];
  function setBB(tw){const wide=tw.some(q=>q.lo<16.84||q.la>49.62);BB=wide?BB_CSK:BB_SK;HOME=wide?["SK","CZ"]:["SK"];
    MH=Math.round(MW*(BB.n-BB.s)/((BB.e-BB.w)*Math.cos((BB.n+BB.s)/2*Math.PI/180)))}
  setBB([]);
  // popisy miest bez prekrývania: najväčšie mestá prvé, kolíziu preskočíme
  function placeLabels(tw,pos,rad,fs,max){const out=[],boxes=[];
    for(const q of tw){if(out.length>=max)break;const [X,Y]=pos(q),r=rad(q),w=q.t.length*fs*.56+8,b={x:X-w/2,y:Y-r-14-fs,w,h:fs+14};
      if(boxes.some(o=>b.x<o.x+o.w&&o.x<b.x+b.w&&b.y<o.y+o.h&&o.y<b.y+b.h))continue;
      // ani cez bodku iného mesta
      boxes.push(b);out.push({t:q.t,x:X,y:Y-r-8})}
    return out}
  const px=(lo,la,W=MW,H=MH)=>[(lo-BB.w)/(BB.e-BB.w)*W,(BB.n-la)/(BB.n-BB.s)*H];
  async function loadBase(){
    if(base)return base;
    try{const r=await fetch("lib/map-base.json");const j=await r.json();
      base=j.features.filter(f=>["SK","CZ","AT","HU","PL","UA","DE"].includes(f.properties.country)).map(f=>({c:f.properties.country,p:f.geometry.type==="Polygon"?[f.geometry.coordinates]:f.geometry.coordinates}))}catch(e){base=[]}
    return base;
  }
  function pathD(polys,W,H){return polys.map(poly=>poly.map(ring=>ring.map((p,i)=>{const [x,y]=px(p[0],p[1],W,H);return (i?"L":"M")+x.toFixed(1)+","+y.toFixed(1)}).join("")+"Z").join("")).join("")}
  async function drawMap(f){
    const tw=(f.towns||[]).filter(x=>x.la!=null);
    $("map").hidden=!tw.length;if(!tw.length)return;
    setBB(tw);const b=await loadBase(),max=Math.max(...tw.map(x=>x.n));
    const land=b.filter(x=>!HOME.includes(x.c)).map(x=>`<path d="${pathD(x.p,MW,MH)}" fill="rgba(255,255,255,.04)" stroke="rgba(255,255,255,.12)" stroke-width="1"/>`).join("");
    const sk=b.filter(x=>HOME.includes(x.c)).map(x=>`<path d="${pathD(x.p,MW,MH)}" fill="rgba(79,195,255,.10)" stroke="rgba(79,195,255,.55)" stroke-width="2"/>`).join("");
    const dots=tw.slice().sort((a,c)=>a.n-c.n).map(x=>{const [cx,cy]=px(x.lo,x.la),r=5+Math.sqrt(x.n/max)*18;return `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${(r*2).toFixed(1)}" fill="rgba(255,207,79,.16)"/><circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${r.toFixed(1)}" fill="#ffcf4f" stroke="#05070f" stroke-width="2"><title>${esc(x.t)}: ${x.n}</title></circle>`}).join("");
    const labels=placeLabels(tw,q=>px(q.lo,q.la),q=>5+Math.sqrt(q.n/max)*18,20,4).map(l=>{return `<text x="${l.x.toFixed(1)}" y="${l.y.toFixed(1)}" text-anchor="middle" fill="#fff" font-family="Inter,sans-serif" font-weight="800" font-size="20" stroke="#05070f" stroke-width="5" paint-order="stroke">${esc(l.t)}</text>`}).join("");
    $("map").innerHTML=`<svg viewBox="0 0 ${MW} ${MH}" role="img" aria-label="${esc(L().towns)}">${land}${sk}${dots}${labels}</svg>`;
  }
  /* obrázok na zdieľanie 1080×1350 */
  function wrap(x,txt,X,Y,maxW,lh,maxL){const w=String(txt).split(" ");let line="",n=0;for(let i=0;i<w.length;i++){const t=line?line+" "+w[i]:w[i];if(x.measureText(t).width>maxW&&line){x.fillText(line,X,Y+n*lh);n++;line=w[i];if(n>=maxL-1){line=w.slice(i).join(" ");break}}else line=t}x.fillText(line,X,Y+n*lh);return n+1}
  async function makeImage(){
    const f=cur;if(!f)return null;const t=L(),W=1080,H=1350,c=document.createElement("canvas");c.width=W;c.height=H;const x=c.getContext("2d");
    try{await document.fonts.ready}catch(e){}
    const g=x.createLinearGradient(0,0,W*.4,H);g.addColorStop(0,"#0b1240");g.addColorStop(.55,"#2c2160");g.addColorStop(1,"#ff8a4f");x.fillStyle=g;x.fillRect(0,0,W,H);
    x.fillStyle="rgba(255,255,255,.5)";for(let i=0;i<70;i++){const sx=(i*397)%W,sy=(i*211)%(H*.45);x.globalAlpha=.25+((i*13)%10)/20;x.fillRect(sx,sy,2,2)}x.globalAlpha=1;
    x.textAlign="center";x.fillStyle="#ffcf4f";x.font="800 32px Inter, sans-serif";x.fillText(t.imgK.toUpperCase(),W/2,110);
    x.fillStyle="#fff";x.font="900 230px Unbounded, sans-serif";x.fillText(nf(f.n),W/2,330);
    x.font="800 48px Inter, sans-serif";x.fillText(t.imgSub(f.n)+" 👋",W/2,410);
    x.font="700 34px Inter, sans-serif";x.fillStyle="rgba(255,255,255,.88)";x.fillText([fno(f),f.al].filter(Boolean).join(" · "),W/2,480);
    if(route(f)){x.font="500 32px Inter, sans-serif";wrap(x,route(f),W/2,528,W-160,40,2)}
    // mapa
    const tw=(f.towns||[]).filter(q=>q.la!=null);setBB(tw);const b=await loadBase(),mw=860,mh=Math.round(mw*MH/MW),ox=(W-mw)/2,oy=585;
    x.save();x.translate(ox,oy);x.save();x.beginPath();x.rect(-ox,-20,W,mh+40);x.clip();
    for(const p of b){x.beginPath();for(const poly of p.p)for(const ring of poly)ring.forEach((q,i)=>{const [X,Y]=px(q[0],q[1],mw,mh);i?x.lineTo(X,Y):x.moveTo(X,Y)});
      if(HOME.includes(p.c)){x.fillStyle="rgba(79,195,255,.16)";x.strokeStyle="rgba(160,220,255,.8)";x.lineWidth=3}else{x.fillStyle="rgba(0,0,0,0)";x.strokeStyle="rgba(255,255,255,.15)";x.lineWidth=1.5}
      x.fill();x.stroke()}
    x.restore();
    const max=Math.max(1,...tw.map(q=>q.n));
    for(const q of tw.slice().sort((a,c)=>a.n-c.n)){const [X,Y]=px(q.lo,q.la,mw,mh),r=7+Math.sqrt(q.n/max)*24;x.fillStyle="rgba(255,207,79,.2)";x.beginPath();x.arc(X,Y,r*2,0,7);x.fill();x.fillStyle="#ffcf4f";x.beginPath();x.arc(X,Y,r,0,7);x.fill();x.strokeStyle="#0b1240";x.lineWidth=3;x.stroke()}
    x.font="800 28px Inter, sans-serif";x.lineWidth=7;x.strokeStyle="#0b1240";x.fillStyle="#fff";
    for(const l of placeLabels(tw,q=>px(q.lo,q.la,mw,mh),q=>7+Math.sqrt(q.n/max)*24,28,4)){x.strokeText(l.t,l.x,l.y);x.fillText(l.t,l.x,l.y)}
    x.restore();
    // emoji a mestá
    const em=Object.entries(f.emoji||{}).sort((a,c)=>c[1]-a[1]).slice(0,5);
    x.fillStyle="#fff";x.font="700 40px Inter, sans-serif";x.fillText(em.map(([e,n])=>e+" "+nf(n)).join("   "),W/2,oy+mh+62);
    const top=(f.towns||[]).slice(0,4).map(q=>q.t+" "+nf(q.n));
    if(top.length){x.font="600 30px Inter, sans-serif";x.fillStyle="rgba(255,255,255,.9)";let tl=top.join(" · ");while(top.length>1&&x.measureText(tl).width>W-140){top.pop();tl=top.join(" · ")}x.fillText(tl,W/2,oy+mh+112)}
    x.fillStyle="#fff";x.font="900 44px Unbounded, sans-serif";x.fillText("Čo to letí? ✈️",W/2,H-88);
    x.font="500 28px Inter, sans-serif";x.fillStyle="rgba(255,255,255,.85)";x.fillText(t.imgFoot,W/2,H-46);
    return await new Promise(r=>c.toBlob(r,"image/png"));
  }
  $("save").addEventListener("click",async()=>{const b=await makeImage();if(!b)return;const a=document.createElement("a");a.href=URL.createObjectURL(b);a.download="mavanie-"+(cur.iata||cur.call)+".png";document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),4000)});
  $("share").addEventListener("click",async()=>{
    const f=cur;if(!f)return;const url=location.origin+location.pathname+"?f="+encodeURIComponent(f.fk)+(lang!=="sk"?"&lang="+lang:""),text=L().shareTxt(f.n);
    try{const b=await makeImage(),file=b&&new File([b],"mavanie.png",{type:"image/png"});
      if(file&&navigator.canShare&&navigator.canShare({files:[file]})){await navigator.share({files:[file],text:text+" "+url});return}
      if(navigator.share){await navigator.share({title:"Čo to letí?",text,url});return}
      await navigator.clipboard.writeText(text+" "+url);$("share").textContent="✓";
    }catch(e){}
  });
  applyLang();
  const f0=qs.get("f"),q0=qs.get("q");
  if(f0)open({fk:f0},false);else if(q0){$("q").value=q0;open({q:q0.toUpperCase().replace(/[^A-Z0-9]/g,"")},false)}
  loadList("");
})();
