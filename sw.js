// Offline obal appky + upozornenia. Vždy najprv skúša sieť, aby si mal najnovšiu verziu.
const V="cotoleti-v250";
const SHELL=["./","index.html","privacy.html","rules.html","deti.html","js/deti.js","lib/legal.css","fonts/inter.woff2","fonts/unbounded.woff2","js/core.js","js/ui.js","js/ar.js","js/space.js","js/weather.js","js/extras.js","js/social.js","js/atlas.js","js/account.js","js/wrapped.js","js/push.js","js/track.js","js/towns.js","js/catalog.js","js/cards.js","lib/card-art/classic.webp","lib/card-art/flight-copper.webp","lib/card-art/n.webp","lib/card-art/g.webp","lib/card-art/z.webp","lib/card-art/h.webp","lib/card-art/f.webp","lib/card-art/a388.webp","lib/card-art/e190.webp","lib/card-art/b789.webp","lib/card-art/a333.webp","lib/card-art/b772.webp","lib/card-art/bcs3.webp","lib/card-art/c17.webp","lib/card-art/do328.webp","lib/card-art/ed-halloween2027.webp","lib/card-art/w3.webp","lib/card-art/m28.webp","lib/card-art/ed-stefanik2027.webp","lib/card-art/ed-snp2027.webp","lib/card-art/ed-slnovrat2027.webp","lib/card-art/ed-detom2027.webp","lib/card-art/ed-zatmenie2027.webp","lib/card-art/ed-perzeidy2027.webp","lib/card-art/an124.webp","lib/card-art/falcon.webp","lib/card-art/heli.webp","lib/card-art/b429.webp","lib/card-art/h225.webp","lib/card-art/mi24.webp","lib/card-art/kc135.webp","lib/card-art/e3.webp","lib/card-art/an12.webp","lib/card-art/c390.webp","lib/card-art/a306.webp","lib/card-art/globalhawk.webp","lib/card-art/p2006.webp","lib/card-art/f100.webp","lib/card-art/dc6.webp","lib/card-art/blanik.webp","lib/card-art/regio.webp","lib/card-art/an30.webp","lib/card-art/uh1y.webp","lib/card-art/pc7.webp","lib/card-art/twin.webp","lib/card-art/wilga.webp","lib/card-art/an2.webp","lib/card-art/p28a.webp","lib/card-art/c208.webp","lib/card-art/beluga.webp","lib/card-art/b779.webp","lib/card-art/kingair.webp","lib/card-art/dreamlifter.webp","lib/card-art/tbm.webp","lib/card-art/a400.webp","lib/card-art/c295.webp","lib/card-art/l39.webp","lib/card-art/mi8.webp","lib/card-art/h60.webp","lib/card-art/chinook.webp","lib/card-art/f16.webp","lib/card-art/aw139.webp","lib/card-art/c130.webp","lib/card-art/f35.webp","lib/card-art/gripen.webp","lib/card-art/robinson.webp","lib/card-art/h135.webp","lib/card-art/b737c.webp","lib/card-art/b757.webp","lib/card-art/md11.webp","lib/card-art/ul.webp","lib/card-art/cmelak.webp","lib/card-art/zlin.webp","lib/card-art/c172.webp","lib/card-art/l410.webp","lib/card-art/crj.webp","lib/card-art/dv20.webp","lib/card-art/b763.webp","lib/card-art/pc12.webp","lib/card-art/bizjet.webp","lib/card-art/a343.webp","lib/card-art/c5m.webp","lib/card-art/il76.webp","lib/card-art/a388-n.webp","lib/card-art/at76.webp","lib/card-art/at76-g.webp","lib/card-art/at76-z.webp","lib/card-art/at76-f.webp","lib/card-art/z43.webp","lib/card-art/z43-h.webp","lib/card-art/a318.webp","lib/card-art/a319.webp","lib/card-art/a320.webp","lib/card-art/a321.webp","lib/card-art/a20n.webp","lib/card-art/a21n.webp","lib/card-art/b737.webp","lib/card-art/b738.webp","lib/card-art/b739.webp","lib/card-art/b38m.webp","lib/card-art/b39m.webp","lib/card-art/ed-advent2026.webp","lib/card-art/ed-mikulas2026.webp","lib/card-art/ed-lucia2026.webp","lib/card-art/ed-zslnovrat2026.webp","lib/card-art/ed-vianoce2026.webp","lib/card-art/ed-santa2026.webp","lib/card-art/a35k.webp","lib/card-art/at75-original.webp","lib/card-art/at43-original.webp","lib/card-art/d328.webp","lib/card-art/crj9.webp","lib/card-art/b429-original.webp","lib/card-art/b06.webp","lib/card-art/a139.webp","lib/card-art/a109.webp","lib/card-art/as50.webp","lib/card-art/shrk.webp","lib/card-art/z42.webp","lib/card-art/pc7-original.webp","lib/card-art/c25a.webp","lib/card-art/f2th.webp","lib/card-art/cl60.webp","lib/card-art/c208-original.webp","lib/card-art/wt9.webp","lib/card-art/sd4.webp","lib/card-art/l13s.webp","lib/card-art/bl13.webp","lib/card-art/c680.webp","lib/card-art/ga7c.webp","lib/card-art/gl5t.webp","lib/card-art/c510.webp","lib/card-art/b737-original.webp","lib/card-art/bcs3-original.webp","lib/card-art/a21n-original.webp","lib/card-art/a20n-original.webp","lib/card-art/a169.webp","lib/card-art/f900.webp","lib/card-art/b350.webp","lib/card-art/e50p.webp","lib/card-art/sr22.webp","lib/card-art/p28a-original.webp","lib/card-art/lj60.webp","lib/card-art/c25b.webp","lib/card-art/u2.webp","lib/card-art/an22.webp","lib/card-art/b2.webp","lib/card-art/vc25.webp","lib/card-art/f18.webp","lib/card-art/f15.webp","lib/card-art/p8.webp","lib/card-art/cn35.webp","lib/card-art/dc3.webp","lib/card-art/ju52.webp","lib/card-art/b742.webp","lib/card-art/b778.webp","lib/card-art/su95.webp","lib/card-art/e3cf.webp","lib/card-art/b52.webp","lib/card-art/a225.webp","lib/card-art/an26.webp","lib/card-art/c650.webp","lib/card-art/h25c.webp","lib/card-art/pc24.webp","lib/card-art/pc12-original.webp","lib/card-art/lj45.webp","lib/card-art/fa7x.webp","lib/card-art/m600.webp","lib/card-art/p06t.webp","lib/card-art/pa34.webp","lib/card-art/da42.webp","lib/card-art/tbm9.webp","lib/card-art/be20.webp","lib/card-art/c56x.webp","lib/card-art/e55p.webp","lib/card-art/glf6.webp","lib/card-art/b77w-original.webp","lib/card-art/b77l.webp","lib/card-art/b772-original.webp","lib/card-art/c68a.webp","lib/card-art/cl35.webp","lib/card-art/glex.webp","lib/card-art/ga6c.webp","lib/card-art/an12-original.webp","lib/card-art/c27j.webp","lib/card-art/k35r.webp","lib/card-art/c30j.webp","lib/card-art/b752.webp","lib/card-art/b734.webp","lib/card-art/b39m-original.webp","lib/card-art/b739-original.webp","lib/card-art/grif.webp","lib/card-art/eufi.webp","lib/card-art/f16-original.webp","lib/card-art/l39-original.webp","lib/card-art/a306-original.webp","lib/card-art/a333-original.webp","lib/card-art/dh8d-original.webp","lib/card-art/at76-original.webp","lib/card-art/crj7.webp","lib/card-art/e290.webp","lib/card-art/e190-original.webp","lib/card-art/e75l.webp","lib/card-art/z43-original.webp","lib/card-art/b38m-original.webp","lib/card-art/b738-original.webp","lib/card-art/b738-full.webp","lib/card-art/b77w-full-f.webp","lib/card-art/b77w-full-g.webp","lib/card-art/b77w-full-n.webp","lib/card-art/b77w-full.webp","lib/card-art/a21n-full-f.webp","lib/card-art/a21n-full-g.webp","lib/card-art/a21n-full-n.webp","lib/card-art/a21n-full.webp","lib/card-art/b738-full-n.webp","lib/card-art/b738-full-g.webp","lib/card-art/b738-full-s.webp","lib/card-art/l159.webp","lib/card-art/ec25.webp","lib/card-art/w3-original.webp","lib/card-art/mi8-original.webp","lib/card-art/h60-original.webp","lib/card-art/sf34.webp","lib/card-art/m28-original.webp","lib/card-art/pz04.webp","lib/card-art/z26.webp","lib/card-art/q4.webp","lib/card-art/r135.webp","lib/card-art/c295-original.webp","lib/card-art/e390.webp","lib/card-art/uh1y-original.webp","lib/card-art/mi24-original.webp","lib/card-art/h47.webp","lib/card-art/a189.webp","lib/card-art/f100-original.webp","lib/card-art/crj2.webp","lib/card-art/glf5.webp","lib/card-art/gl7t.webp","lib/card-art/b3xm.webp","lib/card-art/b748-original.webp","lib/card-art/b744-original.webp","lib/card-art/a343-original.webp","lib/card-art/z37t.webp","lib/card-art/z37.webp","lib/card-art/an2-original.webp","lib/card-art/l410-original.webp","lib/card-art/e3tf.webp","lib/card-art/c17-original.webp","lib/card-art/c130-original.webp","lib/card-art/a400-original.webp","lib/card-art/dc6-original.webp","lib/card-art/an30-original.webp","lib/card-art/il76-original.webp","lib/card-art/md11-original.webp","lib/card-art/a337.webp","lib/card-art/a3st.webp","lib/card-art/blcf.webp","lib/card-art/c5m-original.webp","lib/card-art/b779-original.webp","lib/card-art/f35-original.webp","lib/card-art/a124.webp","lib/card-art/ec45.webp","lib/card-art/ec35.webp","lib/card-art/r44.webp","lib/card-art/r22.webp","lib/card-art/b763-original.webp","lib/card-art/b789-original.webp","lib/card-art/a35k-original.webp","lib/card-art/a388-original.webp","lib/card-art/da40.webp","lib/card-art/dv20-original.webp","lib/card-art/c140.webp","lib/card-art/c172-original.webp","lib/card-art/b735.webp","lib/card-art/a321-original.webp","lib/card-art/a320-original.webp","lib/card-art/a319-original.webp","lib/card-art/a318-original.webp","lib/card-art/b762.webp","lib/card-art/c152.webp","lib/card-art/e195.webp","lib/card-art/a332.webp","lib/card-art/r66.webp","lib/card-art/a338.webp","lib/card-art/a339.webp","lib/card-art/a346.webp","lib/card-art/b764.webp","lib/card-art/b78x.webp","lib/card-art/b788.webp","lib/card-art/at72.webp","lib/card-art/e295.webp","lib/card-art/a359.webp","lib/card-art/bcs1.webp","lib/card-art/a359-shiny.webp","lib/card-art/a388-collector.webp","lib/card-art/b744.webp","lib/card-art/b748.webp","lib/card-art/b77w.webp","lib/card-art/ed-silvester2026.webp","lib/card-art/ed-novyrok2027.webp","lib/card-art/at43.webp","lib/card-art/at75.webp","lib/card-art/dh8d.webp","lib/card-art/ed-valentin2027.webp","lib/card-art/ed-rovnodennost2027.webp","js/journal-model.js","js/journal-share.js","js/journal.js","lib/tokens.css","lib/app.css","lib/journal.css","lib/experience.css","lib/brand.css","js/brand.js","lib/journal-world.json","lib/journal-brands.json","lib/plane-facts.json","js/mail.js","js/golden.js","js/teams.js","js/duel.js","js/sound.js","js/santa.js","js/moment.js","js/skyreal.js","js/game.js","js/rocnik.js","js/sampion.js","js/kariera.js","js/ciel.js","js/zdielaj.js","js/spolu.js","js/vysledky.js","js/return-moments.js","js/avgeek.js","js/livemap.js","js/start.js","js/main.js","js/guard.js","js/i18n.js","lib/cs.json","lib/plane-facts.cs.json","let.html","airlines.html","js/let.js","js/air.js","lib/pages.css","og/let-sample.jpg","og/default.jpg","lib/aircraft-art/h25b.svg","lib/aircraft-art/c25c.svg","lib/aircraft-art/cl60.svg","lib/aircraft-art/lj45.svg","manifest.webmanifest","icons/icon-192.png","icons/icon-512.png"];
const REV=V.slice("cotoleti-v".length);
// veľké súbory (ilustrácie, mapy) sa nesťahujú pri inštalácii, ale až keď ich appka prvý raz potrebuje
const LAZY=path=>/^lib\/card-art\/(?!(classic|n|g|z|h|f)\.webp$)/.test(path)||/^lib\/(journal-world|journal-brands|map-base|cs|plane-facts\.cs)\.json$/.test(path);
const ART="ctl-art";
const REQUIRED=SHELL.filter(path=>path==="index.html"||/^(js\/.*\.js|lib\/(tokens|app|experience|brand|journal)\.css)$/.test(path));
self.addEventListener("install",event=>{
  event.waitUntil((async()=>{
    const cache=await caches.open(V);
    // „no-cache“ = vždy sa opýtaj servera, ale nezmenený súbor (rovnaký ETag) sa znova nesťahuje → menej dát pri každej verzii
    const fresh=path=>new Request(new URL(path,self.registration.scope),{cache:"no-cache"});
    const requests=REQUIRED.map(fresh);
    await cache.addAll(requests);
    const index=await cache.match(new URL("index.html",self.registration.scope));
    if(!index||!(await index.text()).includes("js/core.js?v="+REV))throw Error("Neúplná verzia appky");
    await Promise.allSettled(SHELL.filter(path=>!REQUIRED.includes(path)&&!LAZY(path)).map(path=>cache.add(fresh(path))));
    await self.skipWaiting();
  })());
});
self.addEventListener("activate",event=>{
  event.waitUntil((async()=>{
    // ilustrácie, ktoré už appka nepozná, z trvalej cache uprac
    try{const art=await caches.open(ART),known=new Set(SHELL.filter(p=>p.startsWith("lib/card-art/")).flatMap(p=>[p,p.replace("lib/card-art/","lib/card-art/sm/")]).map(p=>new URL(p,self.registration.scope).href));
      for(const req of await art.keys())if(!known.has(req.url.split("?")[0]))await art.delete(req)}catch(e){}
    const older=(await caches.keys()).filter(key=>/^cotoleti-v\d+$/.test(key)&&key!==V)
      .sort((a,b)=>Number(b.slice(10))-Number(a.slice(10)));
    await Promise.all(older.slice(1).map(key=>caches.delete(key)));
    await self.clients.claim();
  })());
});
// 🗺️ mapa pre Okno do neba (satelit, popisy, terén): zo siete, pri výpadku z uloženej kópie; najviac ~900 kúskov, staré sa mažú
const MAP_CACHE="ctl-map",MAP_MAX=900;let mapPuts=0;
function isMapTile(url){return (url.hostname==="server.arcgisonline.com"&&/\/MapServer\/tile\//.test(url.pathname))||(url.hostname==="s3.amazonaws.com"&&url.pathname.startsWith("/elevation-tiles-prod/terrarium/"))}
async function mapTile(event,request){
  const cache=await caches.open(MAP_CACHE),key=request.url;
  const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),5000);
  try{
    const r=await fetch(request,{signal:ctl.signal});
    if(r.ok&&(r.type==="cors"||r.type==="basic")){
      event.waitUntil((async()=>{try{await cache.put(key,r.clone());if(++mapPuts%60===0){const ks=await cache.keys();for(const k of ks.slice(0,Math.max(0,ks.length-MAP_MAX)))await cache.delete(k)}}catch(e){}})());
      return r;
    }
    return await cache.match(key)||r;
  }catch(e){return await cache.match(key)||Response.error()}
  finally{clearTimeout(timer)}
}
self.addEventListener("fetch",event=>{
  const request=event.request,url=new URL(request.url),scope=new URL(self.registration.scope);
  if(request.method==="GET"&&isMapTile(url)){event.respondWith(mapTile(event,request));return}
  if(request.method!=="GET"||url.origin!==scope.origin||!url.pathname.startsWith(scope.pathname))return;
  const path=url.pathname.slice(scope.pathname.length);
  if(/^(api|s|admin)(\/|$)/.test(path)||url.searchParams.has("url"))return;
  // ilustrácie: vlastná trvalá cache naprieč verziami (rovnaký obrázok sa po aktualizácii nesťahuje znova), na pozadí sa overí
  if(path.startsWith("lib/card-art/")){
    event.respondWith((async()=>{
      const art=await caches.open(ART),key=new Request(new URL(path,scope)),saved=await art.match(key);
      const refresh=fetch(key,{cache:"no-cache"}).then(r=>{if(r.ok&&r.type==="basic")return art.put(key,r.clone()).then(()=>r);return r}).catch(()=>null);
      if(saved){event.waitUntil(refresh);return saved}
      return await refresh||Response.error();
    })());
    return;
  }
  const navigation=request.mode==="navigate",revision=url.searchParams.get("v");
  const versioned=!navigation&&/^\d+$/.test(revision||"");
  event.respondWith((async()=>{
    const cache=await caches.open(V);
    if(versioned){
      const version="cotoleti-v"+revision;
      const bundle=version===V?cache:(await caches.keys()).includes(version)?await caches.open(version):null;
      const saved=bundle&&(await bundle.match(request)||await bundle.match(request,{ignoreSearch:true}));
      if(saved)return saved;
      // URL historickej verzie sa nesmie doplniť dnešným súborom z rovnakého path.
      // Novšiu verziu (stránka je už aktualizovaná, pomocník ešte nie) treba pustiť zo siete – inak appka ostane prázdna.
      if(Number(revision)<Number(REV))return Response.error();
    }
    const fallback=async()=>{
      if(navigation&&(!path||path==="index.html"))return cache.match(new URL("index.html",scope));
      const saved=await cache.match(request)||(!versioned&&await cache.match(request,{ignoreSearch:true}));
      return saved;
    };
    const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),navigation?3500:6000);
    try{
      const response=await fetch(request,{cache:"no-cache",signal:ctl.signal});
      if(response.status>=500)return await fallback()||response;
      if(response.ok&&response.type==="basic"&&path&&!REQUIRED.includes(path)&&!/\bno-store\b/i.test(response.headers.get("Cache-Control")||""))
        event.waitUntil(cache.put(request,response.clone()).catch(()=>{}));
      return response;
    }catch(error){
      return await fallback()||Response.error();
    }finally{clearTimeout(timer)}
  })());
});
const SW_ORIGIN=new URL(self.registration.scope);
const API=SW_ORIGIN.hostname.endsWith("-cotoleti-app.radovan-kudela.workers.dev")
  ?SW_ORIGIN.origin:"https://cotoleti-app.radovan-kudela.workers.dev";
async function pushIdentity(){
  const cache=await caches.open("ctl-id"),stored=await cache.match("/__id");
  return stored?stored.json():null;
}
async function pushApi(path,body){
  const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),5000);
  try{
    const response=await fetch(API+path,{method:"POST",cache:"no-store",headers:{"Content-Type":"text/plain"},body:JSON.stringify(body),signal:ctl.signal});
    if(!response.ok)throw Object.assign(Error("push HTTP "+response.status),{status:response.status});
    return await response.json();
  }finally{clearTimeout(timer)}
}
self.addEventListener("pushsubscriptionchange",event=>{
  event.waitUntil((async()=>{
    const identity=await pushIdentity();
    if(!identity?.tok)return;
    const options=event.oldSubscription?.options;
    const sub=event.newSubscription||(options&&await self.registration.pushManager.subscribe(options));
    if(sub)await pushApi("/api/sub",{id:identity.cid,tok:identity.tok,sub:sub.toJSON(),keep:1});
  })());
});
self.addEventListener("message",e=>{
  const d=e.data||{};if(!d.cid)return;
  try{if(e.source&&e.source.url&&!e.source.url.startsWith(self.registration.scope))return}catch(err){return}
  if(d.clear){e.waitUntil(caches.delete("ctl-id"));return}
  e.waitUntil(caches.open("ctl-id").then(c=>c.put("/__id",new Response(JSON.stringify({cid:d.cid,tok:d.tok||""})))));
});
// rovnaký prekladač ako js/i18n.js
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
// 🇨🇿 upozornenia v jazyku appky: jazyk zapíše appka do vyrovnávacej pamäte, slovník je lib/cs.json
async function pushLang(){
  try{
    const r=await (await caches.open("ctl-lang")).match("lang");
    if(!r||(await r.text())!=="cs")return s=>s;
    const key=new URL("lib/cs.json",self.registration.scope);
    const res=await (await caches.open(V)).match(key)||await fetch(key);
    const d=await res.json();
    return makeTr(d);
  }catch(e){return s=>s}
}
async function showPushMessages(){
  const identity=await pushIdentity();
  const credentials=identity?.tok?{id:identity.cid,tok:identity.tok}:null;
  let messages;
  if(credentials){
    for(let attempt=0;attempt<2;attempt++){
      try{
        const result=await pushApi("/api/msg",{...credentials,inbox:1});
        messages=Array.isArray(result?.messages)?result.messages:result?.title?[result]:null;
        break;
      }catch(error){if(error.status&&error.status<500)break}
    }
  }
  if(!messages)messages=[{title:"✈️ Pozri hore!",body:"Otvor appku a pozri, čo sa deje.",url:"./"}];
  const shown=[],tr=await pushLang();
  for(const message of messages){
    if(message.expires&&message.expires<=Date.now())continue;
    try{
      await self.registration.showNotification(tr(message.title),{body:tr(message.body),icon:"icons/icon-192.png",badge:"icons/icon-192.png",
        data:{url:message.url||"./"},tag:message.qid?"cotoleti-"+message.qid:"cotoleti",vibrate:[200,100,200]});
      if(message.qid)shown.push(message.qid);
    }catch(error){}
  }
  if(shown.length){
    try{await self.navigator.setAppBadge?.(shown.length)}catch(error){}
    if(credentials)await pushApi("/api/msg",{...credentials,ack:shown}).catch(()=>{});
  }
}
let pushWork=Promise.resolve();
self.addEventListener("push",event=>{
  pushWork=pushWork.catch(()=>{}).then(showPushMessages);
  event.waitUntil(pushWork);
});
self.addEventListener("notificationclick",e=>{
  e.notification.close();
  const scope=new URL(self.registration.scope);
  let url=scope.href;
  try{
    const target=new URL(e.notification.data?.url||"./",scope);
    if(target.origin===scope.origin&&target.pathname.startsWith(scope.pathname))url=target.href;
  }catch(err){}
  e.waitUntil((async()=>{
    const all=await clients.matchAll({type:"window",includeUncontrolled:true});
    for(const w of all){if(w.url.startsWith(self.registration.scope)){await w.focus();try{await w.navigate(url)}catch(err){}return}}
    await clients.openWindow(url);
  })());
});
