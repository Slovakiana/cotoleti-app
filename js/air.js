"use strict";
/* 🤝 Stránka pre aerolinky – EN/SK prepínač a živé čísla */
(()=>{
  const $=id=>document.getElementById(id);
  const API=/(^|\.)cotoleti\.app$|workers\.dev$/.test(location.hostname)?location.origin:"https://cotoleti.app";
  const SK={h1:"Vaši cestujúci. Zamávaní zo zeme.",
    lead:"Deti a rodiny na Slovensku a v Česku každý deň mávajú skutočným lietadlám nad sebou cez hru Čo to letí?. Vieme presne, ktorému letu mávali. Po pristátí vaši cestujúci uvidia, kto im mával – a môžu zdieľať peknú kartičku.",
    try:"Pozrieť skutočný let →",talk:"Porozprávajme sa",alt:"Ukážka kartičky: letu zamávalo 128 ľudí zo zeme",liveH:"Práve teraz",
    howH:"Ako to funguje",s1h:"Niekto zamáva",s1:"Dieťa v Poprade uvidí lietadlo a zamáva cez appku. Z verejných letových údajov (ADS-B) vieme presne, ktorý let to je.",
    s2h:"Zbierame mávnutia",s2:"Pri každom lete rátame mávnutia, mestá, emoji a krátke pozdravy. Len počty a mestá – žiadne mená ani osobné údaje.",
    s3h:"Cestujúci to uvidí",s3:"Po pristátí cestujúci zadá číslo letu (alebo otvorí váš odkaz) a dostane kartičku: „Zamávalo ti 128 ľudí zo zeme.“",
    whyH:"Prečo to aerolinky zaujme",w1:"Milé prekvapenie po pristátí, ktoré nikto iný neponúka – skutoční ľudia, skutočné mávanie, skutočný let.",
    w2:"Obsah na zdieľanie s vaším číslom letu, ktorý vytvoria samotní cestujúci.",w3:"Rodiny a deti: budúci cestujúci, ktorí sa hrou učia o lietaní.",
    w4:"Funguje už dnes, bez akéhokoľvek prepojenia – používame verejné letové údaje.",w5:"Bezpečné pre súkromie: len súhrnné počty a mestá, detské účty sú chránené.",
    optH:"Ako môžeme spolupracovať",o1h:"Bez prepojenia",o1:"Hlásenie posádky alebo QR kód vo vrecku sedadla: „Letíte nad Slovenskom alebo Českom? Ľudia vám mávajú – pozrite kto.“",
    o2h:"Jednoduché",o2:"Odkaz na let pridáte do e-mailu alebo upozornenia po pristátí. Formát odkazu aj kartičku dodáme.",
    o3h:"Partnerstvo",o3:"Spoločné kartičky, špeciálne dni (nové linky, Deň detí), mávanie priamo vo vašej appke pri detaile cesty.",
    pilotH:"Návrh pilotu",pilot:"Jeden mesiac na vybraných linkách cez Slovensko a Česko. Meriame mávnutia na let, návštevy stránky cestujúcich a zdieľania a pošleme vám krátku správu. Pilot je bez poplatku.",
    cH:"Kontakt",c:"Čo to letí? je nezávislý nekomerčný slovenský projekt. Nie je spojený so žiadnou aerolinkou. Napíšte nám: <a href=\"mailto:radovan.kudela@icloud.com?subject=%C4%8Co%20to%20let%C3%AD%3F\">radovan.kudela@icloud.com</a>.",
    play:"Hrať hru",mine:"Môj let",priv:"Súkromie",
    st:{f:"letov dnes dostalo mávnutie",w:"mávnutí letom dnes",y:"mávnutí tento rok",u:"hráčov tento rok"},title:"Pre aerolinky"};
  const EN={};
  for(const el of document.querySelectorAll("[data-t]"))EN[el.dataset.t]=el.innerHTML;
  EN.alt=document.querySelector("[data-ta]").alt;
  EN.st={f:"flights waved at today",w:"waves at flights today",y:"waves this year",u:"players this year"};EN.title="For airlines";
  const qs=new URLSearchParams(location.search);
  let lang=qs.get("lang")==="sk"||(!qs.get("lang")&&/^(sk|cs)/i.test(navigator.language||""))?"sk":"en";
  let stats=null;
  function apply(){
    const D=lang==="sk"?SK:EN;document.documentElement.lang=lang;document.title=D.title+" · Čo to letí?";
    for(const el of document.querySelectorAll("[data-t]")){const v=D[el.dataset.t];if(typeof v==="string")el.innerHTML=v}
    document.querySelector("[data-ta]").alt=D.alt;
    $("tryLink").href="let.html?lang="+lang;
    for(const b of document.querySelectorAll(".lang button"))b.setAttribute("aria-pressed",String(b.dataset.lang===lang));
    renderStats();
  }
  const nf=n=>Number(n||0).toLocaleString(lang==="sk"?"sk-SK":"en-GB");
  function renderStats(){
    if(!stats)return;const D=lang==="sk"?SK:EN,items=[];
    if(stats.f>=3)items.push([stats.f,D.st.f]);if(stats.w>=20)items.push([stats.w,D.st.w]);
    if(stats.y>=1000)items.push([stats.y,D.st.y]);if(stats.u>=100)items.push([stats.u,D.st.u]);
    $("live").hidden=!items.length;$("stats").innerHTML=items.map(([n,t])=>`<div class="card"><b>${nf(n)}</b><span>${t}</span></div>`).join("");
  }
  document.querySelector(".lang").addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;lang=b.dataset.lang;const u=new URL(location.href);u.searchParams.set("lang",lang);history.replaceState(null,"",u);apply()});
  apply();
  (async()=>{try{
    const [a,b]=await Promise.all([fetch(API+"/api/flights").then(r=>r.json()).catch(()=>({})),fetch(API+"/api/year").then(r=>r.json()).catch(()=>({}))]);
    stats={f:a.flights||0,w:a.waves||0,y:b.waves||0,u:b.users||0};renderStats();
  }catch(e){}})();
})();
