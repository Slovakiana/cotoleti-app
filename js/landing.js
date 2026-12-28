"use strict";
/* 🔎 stránka „Aké lietadlo letí nado mnou?“ (v239): živá mapa a najbližšie lietadlá. Poloha sa počíta len v telefóne. */
(()=>{
  const cs=document.documentElement.lang==="cs",$=id=>document.getElementById(id);
  const api=/^(www\.)?cotoleti\.app$/.test(location.hostname)?"":"https://cotoleti-app.radovan-kudela.workers.dev";
  LiveMap.start($("map"),{api,lang:cs?"cs":"sk",count:$("mapN"),label:$("mapPick")});
  const DIR=cs?["severně","severovýchodně","východně","jihovýchodně","jižně","jihozápadně","západně","severozápadně"]:["severne","severovýchodne","východne","juhovýchodne","južne","juhozápadne","západne","severozápadne"];
  const T=cs?{ask:"Zjišťuji polohu…",no:"Polohu se nepodařilo zjistit. Povol ji v prohlížeči, nebo klepni na letadlo na mapě.",none:"Do 150 km od tebe teď žádné letadlo neletí. Zkus to za chvíli.",wait:"Obloha se ještě načítá. Zkus to za chvíli.",u:"Letadlo",from:"od tebe",h:"výška"}
    :{ask:"Zisťujem polohu…",no:"Polohu sa nepodarilo zistiť. Povoľ ju v prehliadači, alebo ťukni na lietadlo na mape.",none:"Do 150 km od teba teraz žiadne lietadlo neletí. Skús to o chvíľu.",wait:"Obloha sa ešte načítava. Skús to o chvíľu.",u:"Lietadlo",from:"od teba",h:"výška"};
  const say=t=>{$("near").replaceChildren();$("nearMsg").textContent=t};
  $("find").onclick=()=>{
    if(!navigator.geolocation){say(T.no);return}
    say(T.ask);
    navigator.geolocation.getCurrentPosition(p=>{
      if(!LiveMap.last){say(T.wait);return}
      const l=LiveMap.near(p.coords.latitude,p.coords.longitude);if(!l.length){say(T.none);return}
      say("");
      for(const a of l){const li=document.createElement("li"),b=document.createElement("b"),s=document.createElement("span");
        b.textContent=(a.name||T.u)+(a.call?" · "+a.call:"");
        s.textContent=Math.round(a.km)+" km "+DIR[Math.round(a.brg/45)%8]+" "+T.from+(a.alt!=null?" · "+T.h+" "+a.alt.toLocaleString("sk-SK")+" m":"")+(a.spd?" · "+a.spd+" km/h":"");
        li.append(b,s);$("near").append(li)}
      $("play").hidden=false;
    },()=>say(T.no),{timeout:12e3,maximumAge:120e3});
  };
})();
