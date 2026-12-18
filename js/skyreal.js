/* 🌦️ Okno do neba · skutočnejšia obloha (v229, balík C)
   Počasie naživo (dážď, sneh, hmla, búrka, kvapky a námraza na skle), letiská a pristávajúce lietadlá,
   farebné stopy letu podľa výšky, lietadlá osvetlené zapadajúcim slnkom, prelet popred Mesiac a balóny s vetroňmi.
   Všetko sa kreslí len na plátno okna, nič nové sa neukladá ani neposiela. Ukážka bez skutočného počasia: adresa ?nebo=dazd|sneh|hmla|burka|mraz|jasno */
const SKYR_AP=[["EDAC","AOC","Altenburg",[["04",50.97424,12.49647,"22",50.99113,12.51853,45]]],["EDDC","DRS","Drážďany",[["04",51.12466,13.75468,"22",51.14404,13.78135,60]]],["EPKK","KRK","Krakov",[["07",50.0754,19.7681,"25",50.0802,19.8029,60]]],["EPKT","KTW","Katovice",[["08",50.4761,19.0596,"26",50.476,19.1046,45]]],["EPLB","LUZ","Lublin",[["07",51.2376,22.6958,"25",51.2427,22.7311,45]]],["EPRZ","RZE","Rzeszów",[["09",50.1102,22.0015,"27",50.1096,22.0463,45]]],["EPWR","WRO","Vroclav",[["11",51.1088,16.8658,"29",51.099,16.898,45]]],["LHBP","BUD","Budapešť",[["13L",47.4454,19.2575,"31R",47.423,19.2939,45],["13R",47.4487,19.2208,"31L",47.4305,19.2502,45]]],["LHDC","DEB","Debrecín",[["04R",47.4814,21.603,"22L",47.4964,21.6276,40]]],["LHPR","","Győr",[["11",47.6329,17.7932,"29",47.6239,17.8167,30]]],["LHTL","","Tököl",[["14",47.35,18.98,"32",47.35,18.98,60]]],["LKCS","JCL","České Budějovice",[["09",48.9464,14.4104,"27",48.9464,14.4445,80]]],["LKCV","","Čáslav",[["13",49.9476,15.3705,"31",49.9317,15.3932,60]]],["LKKB","","Praha-Kbely",[["06",50.1172,14.5313,"24",50.1255,14.556,45]]],["LKKU","UHE","Kunovice",[["02C",49.0213,17.434,"20C",49.0375,17.4457,30]]],["LKKV","KLV","Karlove Vary",[["11",50.20685,12.90126,"29",50.19926,12.92902,30]]],["LKLN","","Plzeň",[["06",49.6718,13.266,"24",49.6786,13.2832,60]]],["LKMT","OSR","Ostrava",[["04",49.6853,18.0932,"22",49.7071,18.1284,63]]],["LKNA","","Náměšť",[["12",49.17305,16.11165,"30",49.15937,16.13711,45]]],["LKPD","PED","Pardubice",[["09",50.014,15.7212,"27",50.0129,15.7561,75]]],["LKPO","PRV","Přerov",[["06",49.4214,17.3893,"24",49.4304,17.4205,60]]],["LKPR","PRG","Praha",[["06",50.1018,14.2263,"24",50.116,14.2734,45],["12",50.108,14.2454,"30",50.0905,14.2817,45]]],["LKTB","BRQ","Brno",[["09",49.1529,16.6759,"27",49.1498,16.7119,60]]],["LKVO","VOD","Vodochody",[["10",50.21957,14.37863,"28",50.2138,14.4125,45]]],["LOWL","LNZ","Linz",[["08",48.2325,14.1674,"26",48.2339,14.2077,60]]],["LOWS","SZG","Salzburg",[["15",47.80563,12.99619,"33",47.78206,13.01109,45]]],["LOWW","VIE","Viedeň",[["11",48.1228,16.5334,"29",48.109,16.5756,45],["16",48.1198,16.5782,"34",48.0886,16.5913,45]]],["LZIB","BTS","Bratislava",[["04",48.1608,17.1994,"22",48.1796,17.2265,60],["13",48.1757,17.204,"31",48.1558,17.2348,45]]],["LZKZ","KSC","Košice",[["01",48.6494,21.2364,"19",48.6766,21.2459,45]]],["LZMC","","Kuchyňa",[["01",48.3913,17.11327,"19",48.41274,17.12341,60]]],["LZPP","PZY","Piešťany",[["01",48.6165,17.8252,"19",48.634,17.8317,30]]],["LZSL","SLD","Sliač",[["18",48.64887,19.13473,"36",48.62729,19.13362,57]]],["LZTT","TAT","Poprad",[["09",49.0744,20.2235,"27",49.0728,20.2588,45]]],["LZZI","ILZ","Žilina",[["06",49.23123,18.60644,"24",49.23565,18.6207,30]]],["UKLU","UDJ","Užhorod",[["10",48.6364,22.2499,"28",48.6322,22.2768,40]]]];
const SKYR={w:{rain:0,snow:0,fog:0,storm:0,frost:0,driz:0},wt:null,pp:[],ppMode:"",drops:[],dropT:0,bolt:null,nextBolt:0,frostC:null,glow:{},tr:new Map(),trT:0,ap:new Map(),apT:0,apPos:"",apNear:[],rw:null,mt:new Map(),mtT:0,lens:null,moonC:null,alerted:new Set(),demo:""};
try{const m=/[?&#]nebo=(\w+)/.exec(location.search+location.hash);if(m)SKYR.demo=m[1].toLowerCase()}catch(e){}
const SKYR_DEMO={dazd:{weather_code:63,cloud_cover:96,visibility:6000,temperature_2m:9},sneh:{weather_code:73,cloud_cover:94,visibility:3500,temperature_2m:-3},hmla:{weather_code:45,cloud_cover:100,visibility:400,temperature_2m:2},
  burka:{weather_code:95,cloud_cover:100,visibility:7000,temperature_2m:19},mraz:{weather_code:0,cloud_cover:8,visibility:30000,temperature_2m:-8},jasno:{weather_code:0,cloud_cover:0,visibility:40000}};
// skutočné počasie (alebo ukážka z adresy)
function skyrCur(cur){const d=SKYR_DEMO[SKYR.demo];return d?{...(cur||{}),...d}:(cur||{})}
// kód počasia WMO → čo má padať z oblohy (0 až 1)
function skyrWxTarget(cur){
  const c=cur.weather_code,v=cur.visibility,t=cur.temperature_2m;let o={rain:0,snow:0,fog:0,storm:0,frost:0,driz:0};
  if(c===45||c===48)o.fog=.85;
  else if(c>=51&&c<=57){o.rain=c>=55?.45:.3;o.driz=1}
  else if(c>=61&&c<=67)o.rain=c===61||c===66?.5:c===63?.75:1;
  else if(c>=80&&c<=82)o.rain=c===80?.6:c===81?.85:1;
  else if(c>=71&&c<=77)o.snow=c===71?.45:c===73?.75:c===77?.3:1;
  else if(c===85||c===86)o.snow=c===85?.6:1;
  else if(c>=95)o={...o,rain:1,storm:1};
  if(v!=null&&v<5000)o.fog=Math.max(o.fog,Math.min(.9,(5000-v)/4500));
  if(t!=null&&t<=-1)o.frost=Math.min(1,Math.max(.4,-t/6));
  return o;
}
function skyrWxWord(cur){
  const o=skyrWxTarget(skyrCur(cur));
  return o.storm?"⛈️ búrka":o.snow>0?"❄️ sneží":o.driz?"🌦️ mrholí":o.rain>0?"🌧️ prší":o.fog>.3?"🌫️ hmla":o.frost?"🥶 mrzne":"";
}
// raz za snímku: plynulý prechod počasia (dážď nezačne naraz)
function skyrFrame(cur,dt,wind){
  SKYR.wind=wind;const t=skyrWxTarget(cur),w=SKYR.w,k=Math.min(1,dt*.8);
  for(const n in w)w[n]+=(t[n]-w[n])*k;
  if(!SKYR.wt){for(const n in w)w[n]=t[n];SKYR.wt=1}
  return w;
}
// žiara v hmle a daždi: svetlá lietadiel sú väčšie a mäkšie
function skyrBloom(night){const w=SKYR.w;return 1+(w.fog*1.7+w.rain*.8+w.snow*.6)*(.4+.6*(night||0))}
// v hmle sú vzdialené lietadlá bledšie (svetlá presvitajú ďalej)
function skyrVis(p){const w=SKYR.w;if(w.fog<.02&&w.rain<.3&&w.snow<.3)return 1;const d=(p.a&&p.a.dist)||0;return Math.max(.18,1-(w.fog*.8+w.rain*.15+w.snow*.25)*Math.min(1,d/14000))}
// predpripravené svetielka (rýchlejšie ako kresliť prechod pre každé svetlo)
function skyrGlow(col){
  let c=SKYR.glow[col];if(c)return c;
  c=document.createElement("canvas");c.width=c.height=64;const x=c.getContext("2d"),g=x.createRadialGradient(32,32,0,32,32,32);
  g.addColorStop(0,"rgba(255,255,255,1)");g.addColorStop(.12,"rgba("+col+",1)");g.addColorStop(.4,"rgba("+col+",.3)");g.addColorStop(1,"rgba("+col+",0)");
  x.fillStyle=g;x.fillRect(0,0,64,64);SKYR.glow[col]=c;return c;
}
function skyrDot(x,px,py,col,r,al){if(al<=.01||r<=.3)return;x.globalAlpha=Math.min(1,al);x.drawImage(skyrGlow(col),px-r,py-r,r*2,r*2)}
// nízke slnko: väčšie a oranžové
function skyrSunCol(alt){const k=Math.max(0,Math.min(1,(9-alt)/10));return {k,c0:skyMix([255,252,235],[255,214,150],k),c1:skyMix([255,236,190],[255,150,80],k),s:1+k*.45}}
// lietadlo vysoko ešte svieti na slnku, keď je na zemi už šero (zemský tieň)
function skyrSunlit(a,sunAlt){
  const h=Math.max(0,(a.alt||0)-((S.pos&&S.pos.alt)||0))/1000;if(h<.3||sunAlt>4)return 0;
  const dip=Math.acos(6371/(6371+h))/SKY_R,m=sunAlt+dip;
  return Math.max(0,Math.min(1,m/.7))*Math.max(0,Math.min(1,(4-sunAlt)/4));
}

/* ✈️ letiská: dráhy, svetlá v noci, pristávanie a odlety */
function skyrM(lat,lon){const p=S.pos;return [(lon-p.lon)*111320*Math.cos(p.lat*SKY_R),(lat-p.lat)*111320]}
function skyrRunways(){
  if(!S.pos)return [];
  const key=S.pos.lat.toFixed(2)+","+S.pos.lon.toFixed(2);
  if(SKYR.apPos===key&&SKYR.rw)return SKYR.rw;
  SKYR.apPos=key;const rw=[],near=[];
  for(const [icao,iata,name,rws] of SKYR_AP){
    let cx=0,cy=0,nr=0;
    for(const [i1,la1,lo1,i2,la2,lo2,wd] of rws){
      const [x1,y1]=skyrM(la1,lo1),[x2,y2]=skyrM(la2,lo2),len=Math.hypot(x2-x1,y2-y1);if(len<300)continue;
      const h12=(Math.atan2(x2-x1,y2-y1)/SKY_R+360)%360;cx+=(x1+x2)/2;cy+=(y1+y2)/2;nr++;
      rw.push({icao,iata,name,ends:[{id:i1,x:x1,y:y1,la:la1,lo:lo1,hdg:h12},{id:i2,x:x2,y:y2,la:la2,lo:lo2,hdg:(h12+180)%360}],len,wd:wd||45});
    }
    if(!nr)continue;cx/=nr;cy/=nr;const d=Math.hypot(cx,cy);
    if(d<80e3)near.push({iata,icao,name,d,b:(Math.atan2(cx,cy)/SKY_R+360)%360,la:rws[0][1],lo:rws[0][2]});
  }
  SKYR.rw=rw.filter(r=>Math.hypot(r.ends[0].x,r.ends[0].y)<160e3);
  SKYR.apNear=near.sort((a,b)=>a.d-b.d);
  return SKYR.rw;
}
function skyrApName(r){return r.iata||r.icao}
// pristáva? = je pred prahom dráhy, v úzkom kuželi, letí smerom na dráhu a klesá približne po zostupovej dráhe
function skyrClassify(p){
  const a=p.a;if(!a||a.alt==null||(a.spd||0)<90||(a.spd||0)>520)return null;
  const k=skyKind(a);if(k==="balloon"||k==="glider")return null;
  const agl=a.alt-((S.pos&&S.pos.alt)||0);if(agl>3200)return null;
  let best=null;
  for(const r of skyrRunways()){
    for(let e=0;e<2;e++){
      const T=r.ends[e],O=r.ends[1-e],ux=Math.sin(T.hdg*SKY_R),uy=Math.cos(T.hdg*SKY_R);
      const dx=T.x-p.x,dy=T.y-p.y,along=dx*ux+dy*uy,cross=Math.abs(-dx*uy+dy*ux),dtr=Math.abs(((p.trk-T.hdg+540)%360)-180);
      // príchod: pred prahom, smer do 20°, výška pod ~3,5° sklonom
      if(along>300&&along<30e3&&cross<Math.max(700,along*.13)&&dtr<20&&agl<300+along*.07&&(a.vr==null||a.vr<600)){
        const s=along+cross*3;if(!best||s<best.s)best={s,kind:"arr",r,T,id:T.id,along,eta:along/(a.spd/3.6)};
      }
      // odlet: za koncom dráhy v smere vzletu, stúpa
      const bx=p.x-O.x,by=p.y-O.y,past=bx*ux+by*uy,cr2=Math.abs(-bx*uy+by*ux);
      if(past>-r.len&&past<14e3&&cr2<Math.max(900,past*.2)&&dtr<25&&agl<2600&&(a.vr==null||a.vr>250)){
        const s=past+cr2*3+5e3;if(!best||s<best.s)best={s,kind:"dep",r,T,id:T.id,along:past};
      }
    }
  }
  return best;
}
function skyrApproaches(now){
  if(now-SKYR.apT<1000)return SKYR.ap;SKYR.apT=now;
  const m=new Map();
  if(S.pos)for(const p of SKYV.planes.values()){const c=skyrClassify(p);if(c)m.set(p.hex,c)}
  SKYR.ap=m;
  for(const [h,c] of m){
    if(c.kind==="arr"&&c.along<12e3&&!SKYR.alerted.has("a"+h)){
      const p=SKYV.planes.get(h);if(!p||!p.a||(p.el??-1)<2)continue;SKYR.alerted.add("a"+h);
      skyAlert("🛬 Pristáva na letisku "+c.r.name,skyWinName(p.a).title+" · dráha "+c.id,"var(--c-action)",1,false);
    }
  }
  return m;
}
// doplnok k menovke: „🛬 BTS 31 · 3 min“
function skyrTag(a){
  const c=a&&SKYR.ap.get(a.hex);if(!c)return "";
  if(c.kind==="dep")return "🛫 z "+skyrApName(c.r);
  const s=c.eta||0;return "🛬 "+skyrApName(c.r)+" "+c.id+" · "+(s<60?Math.max(5,Math.round(s/5)*5)+" s":Math.round(s/60)+" min");
}
// zostupová dráha: prerušovaná čiara od lietadla až na prah dráhy
function skyrGlide(x,MAP,alt0){
  for(const [h,c] of SKYR.ap){
    if(c.kind!=="arr")continue;const p=SKYV.planes.get(h);if(!p||!p.a||p.sx==null)continue;
    const a=p.a,n=16,pts=[];
    for(let i=0;i<=n;i++){
      const t=i/n,gx=p.x+(c.T.x-p.x)*t,gy=p.y+(c.T.y-p.y)*t,al=a.alt+(alt0-a.alt)*t;
      if(MAP)pts.push(skyMapXY(gx,gy,al));
      else{const e=Math.atan2(al-alt0,Math.hypot(gx,gy))/SKY_R;if(e<-.5)break;pts.push(skyProject(e,(Math.atan2(gx,gy)/SKY_R+360)%360))}
    }
    if(pts.length<2)continue;
    x.save();x.lineCap="round";x.setLineDash([2,7]);x.lineWidth=2.2;x.strokeStyle="rgba(255,207,79,.8)";x.shadowColor="rgba(255,190,60,.7)";x.shadowBlur=6;
    x.beginPath();x.moveTo(p.sx,p.sy);for(const q of pts.slice(1))x.lineTo(q[0],q[1]);x.stroke();x.setLineDash([]);x.shadowBlur=0;
    // šípky k dráhe
    const L=pts[pts.length-1];x.fillStyle="rgba(255,207,79,.95)";x.beginPath();x.arc(L[0],L[1],3.2,0,6.283);x.fill();
    x.restore();
  }
}
// mapa: dráhy letísk; cez deň len označenie, v noci okrajové, prahové a približovacie svetlá s bežiacim zábleskom
function skyrMapGround(x,night,dayL,now,cover){
  const m=SKYM.map;if(!m||!S.pos)return;const W=SKYV.W,H=SKYV.H,tt=now/1000,over=SKYM.mode==="over";
  // zamračené: mapa šedne
  if(cover>70){x.fillStyle="rgba(120,128,140,"+Math.min(.22,(cover-70)/30*.18+SKYR.w.rain*.06)+")";x.fillRect(0,0,W,H)}
  const labels=new Map();
  x.save();
  for(const r of skyrRunways()){
    const [ax,ay]=skyMapLLXY(r.ends[0].la,r.ends[0].lo),[bx,by]=skyMapLLXY(r.ends[1].la,r.ends[1].lo);
    if(Math.max(ax,bx)<-200||Math.min(ax,bx)>W+200||Math.max(ay,by)<-200||Math.min(ay,by)>H+200)continue;
    const L=Math.hypot(bx-ax,by-ay);if(L<3)continue;
    const ppm=L/r.len,ux=(bx-ax)/L,uy=(by-ay)/L,nx=-uy,ny=ux,hw=Math.max(1,r.wd*ppm/2);
    const lb=labels.get(r.iata||r.icao);if(!lb)labels.set(r.iata||r.icao,{x:(ax+bx)/2,y:(ay+by)/2,n:1,r});
    if(night>.15){
      x.globalCompositeOperation="lighter";
      const k=night;
      // z diaľky splývajú svetlá do žiariacej čiary
      if(L<120){x.lineCap="round";x.strokeStyle="rgba(255,226,170,"+.22*k+")";x.lineWidth=Math.max(5,hw*5);x.beginPath();x.moveTo(ax,ay);x.lineTo(bx,by);x.stroke();x.strokeStyle="rgba(255,246,220,"+.7*k+")";x.lineWidth=Math.max(1.4,hw*1.6);x.stroke()}
      const dr=Math.max(1.2,Math.min(5,ppm*28)),step=Math.max(4,ppm*60),ne=Math.min(80,Math.floor(L/step));
      // okrajové svetlá (biele, posledná tretina žltá)
      for(let i=0;i<=ne;i++){const t=i/Math.max(1,ne),px=ax+ux*L*t,py=ay+uy*L*t;
        skyrDot(x,px+nx*hw,py+ny*hw,"255,244,214",dr*2.2,.85*k);skyrDot(x,px-nx*hw,py-ny*hw,"255,244,214",dr*2.2,.85*k)}
      // stredová čiara pri priblížení
      if(ppm*30>3)for(let i=0;i<=ne*2;i++){const t=i/Math.max(1,ne*2),px=ax+ux*L*t,py=ay+uy*L*t;skyrDot(x,px,py,"235,240,255",dr*1.3,.5*k)}
      for(let e=0;e<2;e++){
        const sx=e?bx:ax,sy=e?by:ay,dx=e?ux:-ux,dy=e?uy:-uy;
        // prah: zelený rad, koniec: červený rad
        const nt=Math.max(3,Math.min(12,Math.round(hw*2/Math.max(2.5,dr*1.6))));
        for(let i=0;i<=nt;i++){const s=-hw+2*hw*i/nt;skyrDot(x,sx+nx*s+dx*dr*.8,sy+ny*s+dy*dr*.8,"80,255,140",dr*2.4,.95*k);skyrDot(x,sx+nx*s-dx*dr*.8,sy+ny*s-dy*dr*.8,"255,70,60",dr*2,.8*k)}
        // približovacie svetlá: 900 m pred prahom, priečka na 300 m, bežiaci záblesk („králik“) 2× za sekundu
        const AL=900*ppm;if(AL<8)continue;
        const nb=Math.max(4,Math.min(30,Math.round(AL/Math.max(3,ppm*30))));
        for(let i=1;i<=nb;i++){const d=AL*i/nb,px=sx+dx*d,py=sy+dy*d;skyrDot(x,px,py,"255,236,200",dr*2,.7*k);
          if(Math.abs(d-300*ppm)<AL/nb/2)for(let s=-3;s<=3;s++)skyrDot(x,px+nx*s*hw*.55,py+ny*s*hw*.55,"255,236,200",dr*1.8,.75*k)}
        const ph=(tt*2+e*.5)%1,rd=AL*(1-ph),rx=sx+dx*rd,ry=sy+dy*rd;skyrDot(x,rx,ry,"255,255,255",dr*6,k);skyrDot(x,rx,ry,"200,220,255",dr*12,.35*k);
      }
      x.globalCompositeOperation="source-over";x.globalAlpha=1;
    }
    // označenie dráhy na koncoch (keď je dráha dosť dlhá na obrazovke)
    if(L>90){
      x.font="800 "+Math.round(Math.min(13,8+L/80))+"px Inter,system-ui,sans-serif";x.textAlign="center";x.textBaseline="middle";
      for(let e=0;e<2;e++){const sx=e?bx:ax,sy=e?by:ay,dx=e?ux:-ux,dy=e?uy:-uy,tx=sx+dx*16,ty=sy+dy*16;
        x.fillStyle="rgba(5,7,15,.55)";x.beginPath();x.roundRect(tx-15,ty-9,30,18,8);x.fill();x.fillStyle=night>.4?"#ffe9b0":"#fff";x.fillText(r.ends[e].id,tx,ty+.5)}
    }
  }
  // kód letiska v prehľade („✈ BTS“)
  if(over){
    x.font="800 11px Inter,system-ui,sans-serif";x.textAlign="left";x.textBaseline="middle";
    for(const [k,l] of labels){if(l.x<10||l.y<90||l.x>SKYV.view.fr-40||l.y>SKYV.view.fb-20)continue;
      const t="✈ "+k,tw=x.measureText(t).width;x.fillStyle="rgba(5,7,15,.62)";x.beginPath();x.roundRect(l.x+8,l.y-9,tw+12,18,8);x.fill();x.strokeStyle="rgba(255,207,79,.6)";x.lineWidth=1;x.stroke();
      x.fillStyle="#ffcf4f";x.fillText(t,l.x+14,l.y+.5)}
  }
  x.restore();
}
// pohľad hore: letiská v okolí ako značky na obzore v skutočnom smere
function skyrHorizon(x,v,night){
  skyrRunways();const W=SKYV.W,mx=W>=700?3:2;let n=0;const used=[];
  x.save();x.font="700 11px Inter,system-ui,sans-serif";x.textAlign="center";x.textBaseline="middle";
  for(const ap of SKYR.apNear){
    if(n>=mx)break;
    let [px,py]=skyProject(-2.5,ap.b);if(py>v.fb-12||py<90)continue;px=Math.max(80,Math.min(v.fr-80,px));
    if(used.some(u=>Math.abs(u[0]-px)<120&&Math.abs(u[1]-py)<26))continue;used.push([px,py]);n++;
    const t="✈ Letisko "+ap.name+" · "+Math.max(1,Math.round(ap.d/1000))+" km",tw=x.measureText(t).width+18;
    x.fillStyle="rgba(5,7,15,"+(.36+.14*night)+")";x.beginPath();x.roundRect(px-tw/2,py-10,tw,20,10);x.fill();
    x.fillStyle="rgba(255,226,160,.92)";x.fillText(t,px,py+.5);
  }
  x.restore();
}

/* 🌈 stopy letu: kade lietadlo letelo posledných 10 minút, farba podľa výšky */
const SKYR_TRC=[[0,[255,128,64]],[1500,[255,190,70]],[3500,[240,230,90]],[6000,[100,230,130]],[8500,[70,210,255]],[11000,[170,130,255]],[13000,[230,120,255]]];
function skyrAltCol(alt){
  const T=SKYR_TRC;if(alt<=T[0][0])return T[0][1];
  for(let i=1;i<T.length;i++)if(alt<=T[i][0]){const k=(alt-T[i-1][0])/(T[i][0]-T[i-1][0]);return skyMix(T[i-1][1],T[i][1],k)}
  return T[T.length-1][1];
}
function skyrTrailRec(now){
  if(now-SKYR.trT<1000)return;SKYR.trT=now;
  for(const p of SKYV.planes.values()){
    if(p.x==null||!p.a)continue;let t=SKYR.tr.get(p.hex);if(!t){t=[];SKYR.tr.set(p.hex,t)}
    const l=t[t.length-1];
    if(!l||(now-l[3]>3500&&Math.hypot(p.x-l[0],p.y-l[1])>200))t.push([p.x,p.y,p.a.alt||0,now]);
    while(t.length&&now-t[0][3]>600e3)t.shift();
  }
  for(const h of [...SKYR.tr.keys()])if(!SKYV.planes.has(h))SKYR.tr.delete(h);
}
function skyrTrails(x,MAP,alt0,now,night){
  skyrTrailRec(now);
  const B=new Map(),w=MAP?(SKYM.mode==="over"?2.4:3):2;
  for(const [h,t] of SKYR.tr){
    const p=SKYV.planes.get(h);if(!p||p.sx==null||t.length<1)continue;
    // menej bodov na kreslenie (na mape v 3D je prepočet bodu drahší)
    const pts=[],st=Math.max(1,Math.ceil(t.length/(MAP?45:80)));
    for(let i=0;i<t.length;i+=st){const q=t[i];
      if(MAP){const s=skyMapXY(q[0],q[1],q[2]);pts.push([s[0],s[1],q[2],q[3]])}
      else{const e=Math.atan2(q[2]-alt0,Math.hypot(q[0],q[1]))/SKY_R;if(e<-.5){pts.push(null);continue}const s=skyProject(e,(Math.atan2(q[0],q[1])/SKY_R+360)%360);pts.push([s[0],s[1],q[2],q[3]])}
    }
    pts.push([p.sx,p.sy,p.a.alt||0,now]);
    for(let i=1;i<pts.length;i++){
      const A=pts[i-1],C=pts[i];if(!A||!C)continue;
      const age=(now-A[3])/600e3,al=Math.max(0,1-age),ai=Math.min(4,Math.floor(al*5)),ci=Math.max(0,Math.min(26,Math.round((A[2]+C[2])/2/500)));
      if(ai<=0)continue;const k=ci*8+ai;let b=B.get(k);if(!b){b=[];B.set(k,b)}b.push(A[0],A[1],C[0],C[1]);
    }
  }
  if(!B.size)return;
  x.save();x.lineCap="round";x.lineJoin="round";
  const glow=night>.4;
  for(const [k,s] of B){
    const ci=Math.floor(k/8),ai=k%8,c=skyrAltCol(ci*500),al=ai/4*(MAP?.85:.7);
    x.beginPath();for(let i=0;i<s.length;i+=4){x.moveTo(s[i],s[i+1]);x.lineTo(s[i+2],s[i+3])}
    if(glow){x.strokeStyle="rgba("+c+","+al*.25+")";x.lineWidth=w*3.2;x.stroke()}
    x.strokeStyle="rgba("+c+","+al+")";x.lineWidth=w;x.stroke();
  }
  x.restore();
}
// legenda výšky (tablet): farebný pásik 0–12 km
function skyrLegend(x,v,MAP){
  if(!SKYR.tr.size||SKYV.W<700||MAP&&SKYM.mode!=="over")return;
  const h=Math.min(150,v.fb*.24),bx=18,by=MAP?Math.min(200,v.fb-h-36):Math.max(110,v.fb-h-36);
  x.save();x.fillStyle="rgba(5,7,15,.5)";x.beginPath();x.roundRect(bx-6,by-24,54,h+38,10);x.fill();
  const g=x.createLinearGradient(0,by+h,0,by);for(const [al,c] of SKYR_TRC)g.addColorStop(Math.min(1,al/13000),"rgb("+c+")");
  x.fillStyle=g;x.beginPath();x.roundRect(bx,by,6,h,3);x.fill();
  x.font="700 10px Inter,system-ui,sans-serif";x.textAlign="left";x.textBaseline="middle";x.fillStyle="rgba(255,255,255,.85)";
  x.fillText("výška",bx-1,by-13);
  for(const km of [0,4,8,12]){const y=by+h-h*km*1000/13000;x.fillText(km+" km",bx+11,y)}
  x.restore();
}

/* 🎈 balóny a vetrone */
function skyrBalCols(hex){
  const P=[[230,57,70],[255,183,3],[33,158,188],[42,157,143],[244,162,97],[131,56,236],[255,255,255],[6,214,160],[239,71,111]];
  let s=parseInt(hex,16)||7;const r=()=>(s=(s*16807)%2147483647)/2147483647;
  return [P[Math.floor(r()*P.length)],P[Math.floor(r()*P.length)],P[Math.floor(r()*P.length)]];
}
// horák v noci: krátke záblesky, balón sa rozžiari zvnútra
function skyrBurner(hex,tt){const s=(parseInt(hex,16)%97)/97,ph=(tt*.13+s)%1;return ph<.14?Math.min(1,Math.sin(ph/.14*Math.PI)*1.4)*(.75+.25*Math.sin(tt*31)):0}
// pohľad zospodu: kruh z farebných pruhov, v strede ústie s košom
function skyrBalloonUp(x,cx,cy,r,a,night,tt,al){
  const C=skyrBalCols(a.hex),n=14,bu=skyrBurner(a.hex,tt)*night,dk=night>.5?.42+.58*bu:1-night*.45;
  x.save();x.globalAlpha=al;x.translate(cx,cy);
  for(let i=0;i<n;i++){const c=C[i%3],a0=i/n*6.283,a1=(i+1)/n*6.283;
    const g=x.createRadialGradient(0,0,r*.1,0,0,r);const f=dk;g.addColorStop(0,skyRGB(skyMix([20,14,10],c,f*.55)));g.addColorStop(.55,skyRGB(c.map(v=>Math.round(v*f))));g.addColorStop(1,skyRGB(c.map(v=>Math.round(v*f*.7))));
    x.fillStyle=g;x.beginPath();x.moveTo(0,0);x.arc(0,0,r,a0,a1);x.closePath();x.fill()}
  // švy medzi pruhmi
  x.strokeStyle="rgba(0,0,0,"+(.18*dk)+")";x.lineWidth=Math.max(.6,r*.015);x.beginPath();for(let i=0;i<n;i++){const an=i/n*6.283;x.moveTo(0,0);x.lineTo(Math.cos(an)*r,Math.sin(an)*r)}x.stroke();
  x.beginPath();x.arc(0,0,r,0,6.283);x.stroke();
  // ústie a kôš
  x.fillStyle="rgba(10,8,8,.8)";x.beginPath();x.arc(0,0,r*.26,0,6.283);x.fill();
  if(bu>.02){const g=x.createRadialGradient(0,0,0,0,0,r*.9);g.addColorStop(0,"rgba(255,220,140,"+.95*bu+")");g.addColorStop(.3,"rgba(255,150,50,"+.6*bu+")");g.addColorStop(1,"rgba(255,120,40,0)");x.globalCompositeOperation="lighter";x.fillStyle=g;x.beginPath();x.arc(0,0,r*.9,0,6.283);x.fill();x.globalCompositeOperation="source-over"}
  x.fillStyle="#7a5530";x.fillRect(-r*.1,-r*.1,r*.2,r*.2);x.strokeStyle="rgba(40,24,10,.9)";x.lineWidth=Math.max(.6,r*.02);x.strokeRect(-r*.1,-r*.1,r*.2,r*.2);
  x.restore();
}
// pohľad zboku (3D mapa): kvapka s pruhmi, lanká a kôš
function skyrBalloonSide(x,cx,cy,sz,a,night,tt,al,dim){
  const C=skyrBalCols(a.hex),r=sz*.62,bu=skyrBurner(a.hex,tt)*night,top=cy-r*1.05;
  x.save();x.globalAlpha=al;
  const env=()=>{x.beginPath();x.moveTo(cx-r*.28,cy+r*.75);x.bezierCurveTo(cx-r*1.15,cy+r*.1,cx-r*1.05,top-r*.6,cx,top-r*.62);x.bezierCurveTo(cx+r*1.05,top-r*.6,cx+r*1.15,cy+r*.1,cx+r*.28,cy+r*.75);x.closePath()};
  env();x.save();x.clip();
  const n=8;for(let i=0;i<n;i++){const u0=-1+2*i/n,u1=-1+2*(i+1)/n,s0=Math.sin(u0*Math.PI/2),s1=Math.sin(u1*Math.PI/2);x.fillStyle=skyRGB(C[i%3].map(v=>Math.round(v*dim)));x.fillRect(cx+s0*r*1.2,top-r,(s1-s0)*r*1.2+.5,r*3)}
  // tieň a lesk (svetlo zľava zhora)
  const g=x.createLinearGradient(cx-r,0,cx+r,0);g.addColorStop(0,"rgba(255,255,255,.28)");g.addColorStop(.45,"rgba(255,255,255,0)");g.addColorStop(1,"rgba(0,0,0,.42)");x.fillStyle=g;x.fillRect(cx-r*1.3,top-r,r*2.6,r*3);
  if(bu>.02){x.globalCompositeOperation="lighter";const bg=x.createRadialGradient(cx,cy+r*.5,0,cx,cy+r*.3,r*1.3);bg.addColorStop(0,"rgba(255,190,90,"+.8*bu+")");bg.addColorStop(1,"rgba(255,140,40,0)");x.fillStyle=bg;x.fillRect(cx-r*1.3,top-r,r*2.6,r*3);x.globalCompositeOperation="source-over"}
  x.restore();
  x.strokeStyle="rgba(40,30,20,.7)";x.lineWidth=Math.max(.6,sz*.012);x.beginPath();x.moveTo(cx-r*.28,cy+r*.75);x.lineTo(cx-r*.12,cy+r*1.12);x.moveTo(cx+r*.28,cy+r*.75);x.lineTo(cx+r*.12,cy+r*1.12);x.stroke();
  if(bu>.02){x.globalCompositeOperation="lighter";skyrDot(x,cx,cy+r*.85,"255,170,60",r*.4,bu);x.globalCompositeOperation="source-over";x.globalAlpha=al}
  x.fillStyle="rgb("+[122,85,48].map(v=>Math.round(v*dim))+")";x.fillRect(cx-r*.14,cy+r*1.1,r*.28,r*.22);
  x.restore();
}
// pohľad zospodu pre balón a vetroň; vráti true, keď lietadlo nakreslil sám
function skyrPlaneUp(x,p,kind,sz,rot,lit,fade,night,tt){
  // balón má priemer ~20 m a letí nízko: na oblohe je oveľa väčší ako dopravné lietadlo vo výške
  if(kind==="balloon"){skyrBalloonUp(x,p.sx,p.sy,sz*1.5,p.a,night,tt,fade);return true}
  return false;
}

/* 🌙 prelet popred Mesiac: predpoveď na 2 minúty, zväčšenina ako v ďalekohľade */
function skyrSep(a1,z1,a2,z2){const r=SKY_R,c=Math.sin(a1*r)*Math.sin(a2*r)+Math.cos(a1*r)*Math.cos(a2*r)*Math.cos((z1-z2)*r);return Math.acos(Math.max(-1,Math.min(1,c)))/r}
function skyrTransit(now,mo,alt0){
  if(now-SKYR.mtT<500)return SKYR.lens;SKYR.mtT=now;SKYR.lens=null;
  if(!mo||mo.alt<4)return null;let best=null;
  for(const p of SKYV.planes.values()){
    const a=p.a;if(!a||(a.spd||0)<60||p.x==null)continue;
    const v=a.spd/3.6,tr=p.trk*SKY_R,vx=v*Math.sin(tr),vy=v*Math.cos(tr);let mn=9,mt=0;
    for(let t=-4;t<=120;t+=1){const X=p.x+vx*t,Y=p.y+vy*t,e=Math.atan2(a.alt-alt0,Math.hypot(X,Y))/SKY_R,z=(Math.atan2(X,Y)/SKY_R+360)%360,s=skyrSep(e,z,mo.alt,mo.az);if(s<mn){mn=s;mt=t}}
    if(mn<.5&&(!best||mt<best.t))best={p,t:mt,sep:mn};
  }
  if(best){
    const h=best.p.hex;SKYR.lens=best;
    if(best.t<=60&&best.t>0&&!SKYR.alerted.has("m"+h)){SKYR.alerted.add("m"+h);
      skyAlert(best.sep<.27?"🌙 Lietadlo prejde popred Mesiac o "+Math.round(best.t)+" s":"🌙 Lietadlo preletí tesne popri Mesiaci o "+Math.round(best.t)+" s","Pozri sa na Mesiac "+swDir(SW_LOC,mo.az),"var(--c-gold)",3,true)}
  }
  return SKYR.lens;
}
// detailný Mesiac: moria, krátery, Tycho s lúčmi, popolavý svit na tmavej strane
function skyrMoonTex(R,k){
  const key=Math.round(R)+":"+Math.round(k*60);if(SKYR.moonC&&SKYR.moonC.key===key)return SKYR.moonC.c;
  const c=document.createElement("canvas");c.width=c.height=Math.ceil(R*2+4);const x=c.getContext("2d"),o=R+2;
  x.translate(o,o);x.save();x.beginPath();x.arc(0,0,R,0,6.283);x.clip();
  const g=x.createRadialGradient(-R*.2,-R*.2,0,0,0,R);g.addColorStop(0,"#f2efe4");g.addColorStop(.75,"#d9d4c6");g.addColorStop(1,"#a9a497");x.fillStyle=g;x.fillRect(-R,-R,R*2,R*2);
  for(const [mx,my,mr,al] of [[-.42,-.05,.34,.4],[-.2,-.36,.27,.5],[.12,-.33,.17,.5],[.27,-.07,.2,.45],[.6,-.24,.12,.55],[.5,.17,.13,.45],[.3,.26,.1,.4],[-.17,.33,.15,.4],[-.36,.44,.1,.3],[-.62,.22,.12,.35],[.05,-.6,.08,.3]]){
    const mg=x.createRadialGradient(mx*R,my*R,0,mx*R,my*R,mr*R);mg.addColorStop(0,"rgba(96,98,108,"+al+")");mg.addColorStop(.7,"rgba(104,106,114,"+al*.8+")");mg.addColorStop(1,"rgba(110,112,120,0)");x.fillStyle=mg;x.beginPath();x.arc(mx*R,my*R,mr*R,0,6.283);x.fill()}
  const rnd=skySeed(77);
  for(let i=0;i<70;i++){const a=rnd()*6.283,d=Math.sqrt(rnd())*.95,cr=(.008+rnd()*rnd()*.06)*R,px=Math.cos(a)*d*R,py=Math.sin(a)*d*R;
    x.fillStyle="rgba(70,70,76,.22)";x.beginPath();x.arc(px+cr*.2,py+cr*.2,cr,0,6.283);x.fill();x.fillStyle="rgba(255,255,250,.25)";x.beginPath();x.arc(px-cr*.25,py-cr*.25,cr*.7,0,6.283);x.fill()}
  // Tycho a Koperník: jasné krátery s lúčmi
  for(const [tx,ty,rl] of [[-.12,.62,.7],[-.28,-.08,.3]]){x.strokeStyle="rgba(255,255,250,.13)";x.lineWidth=Math.max(.6,R*.012);x.beginPath();for(let i=0;i<14;i++){const an=i/14*6.283+rnd()*.3;x.moveTo(tx*R,ty*R);x.lineTo((tx+Math.cos(an)*rl*(.5+rnd()*.5))*R,(ty+Math.sin(an)*rl*(.5+rnd()*.5))*R)}x.stroke();
    x.fillStyle="rgba(255,255,250,.75)";x.beginPath();x.arc(tx*R,ty*R,R*.025,0,6.283);x.fill()}
  // tieň: tmavá strana s popolavým svitom (pri kosáku je ho vidieť viac), mäkký terminátor
  const rx=R*Math.abs(1-2*k),dark=k<.35?.8:.9,a1=1-Math.pow(1-dark,1/3);
  for(const dd of [-1.5,0,1.5]){x.fillStyle="rgba(8,12,28,"+a1+")";x.beginPath();x.arc(0,0,R+1,Math.PI/2,Math.PI*1.5,false);x.ellipse(0,0,Math.max(.01,rx+dd*(k<.5?1:-1)),R+1,0,-Math.PI/2,Math.PI/2,k>=.5);x.fill()}
  x.restore();
  // jemný okraj
  x.strokeStyle="rgba(255,255,255,.12)";x.lineWidth=1;x.beginPath();x.arc(0,0,R,0,6.283);x.stroke();
  SKYR.moonC={key,c};return c;
}
function skyrLensDraw(x,v,mo,sun,alt0,now,night,dayL,reduce){
  const L=SKYR.lens;if(!L||L.t>95||!mo||mo.alt<4)return;
  const p=L.p,a=p.a;if(!a||p.x==null)return;
  const W=SKYV.W,H=SKYV.H,big=W>=700,lr=Math.round(Math.min(W,H)*(big?.15:.16)),cx=v.fr-lr-18,cy=v.fb-lr-(big?64:44);
  const FOV=.75,sc=lr/FOV,ca=Math.cos(mo.alt*SKY_R);
  const off=(e,z)=>[((((z-mo.az+540)%360)-180)*ca)*sc,-(e-mo.alt)*sc];
  const pe=(X,Y)=>[Math.atan2(a.alt-alt0,Math.hypot(X,Y))/SKY_R,(Math.atan2(X,Y)/SKY_R+360)%360];
  x.save();
  // rám ďalekohľadu
  x.fillStyle="rgba(5,7,15,.7)";x.beginPath();x.arc(cx,cy,lr+7,0,6.283);x.fill();
  x.beginPath();x.arc(cx,cy,lr,0,6.283);x.save();x.clip();
  const sk=night>.5?["#050a1c","#0d1636"]:dayL>.5?["#4a86d0","#6d9fdc"]:["#2a2f6a","#5b4a7a"],sg=x.createRadialGradient(cx,cy,0,cx,cy,lr);sg.addColorStop(0,sk[1]);sg.addColorStop(1,sk[0]);x.fillStyle=sg;x.fillRect(cx-lr,cy-lr,lr*2,lr*2);
  // Mesiac natočený osvetlenou stranou k slnku
  const mR=.26*sc,tex=skyrMoonTex(mR,mo.k),so=off(Math.max(-40,sun.alt),sun.az),ang=Math.atan2(so[1],so[0]);
  x.save();x.translate(cx,cy);x.rotate(ang);x.globalAlpha=dayL>.5?.85:1;x.drawImage(tex,-tex.width/2,-tex.height/2);x.restore();x.globalAlpha=1;
  if(night>.3){x.globalCompositeOperation="lighter";skyrDot(x,cx,cy,"220,230,255",mR*2.6,.25*mo.k);x.globalCompositeOperation="source-over";x.globalAlpha=1}
  // dráha lietadla cez zorné pole a lietadlo v skutočnej veľkosti
  const vv=a.spd/3.6,tr=p.trk*SKY_R,vx=vv*Math.sin(tr),vy=vv*Math.cos(tr);
  x.setLineDash([2,6]);x.strokeStyle="rgba(255,207,79,.7)";x.lineWidth=1.5;x.beginPath();
  for(let t=L.t-30;t<=L.t+30;t+=1){const [e,z]=pe(p.x+vx*t,p.y+vy*t),q=off(e,z);t===L.t-30?x.moveTo(cx+q[0],cy+q[1]):x.lineTo(cx+q[0],cy+q[1])}x.stroke();x.setLineDash([]);
  const [e0,z0]=pe(p.x,p.y),[e1,z1]=pe(p.x+vx,p.y+vy),q0=off(e0,z0),q1=off(e1,z1);
  const rng=Math.hypot(Math.hypot(p.x,p.y),a.alt-alt0),kind=skyKind(a),Lm={heavy:66,quad:70,jet:40,rj:30,prop:16,heli:13,glider:8,balloon:22}[kind]||40;
  const half=Math.max(3,Lm/rng/SKY_R*sc/2),rot=Math.atan2(q1[0]-q0[0],-(q1[1]-q0[1]));
  if(Math.hypot(q0[0],q0[1])<lr+half*2){
    x.save();x.translate(cx+q0[0],cy+q0[1]);x.rotate(rot);x.scale(half,half);
    if(kind==="balloon"){x.beginPath();x.arc(0,0,.6,0,6.283)}else skyPlanePath(x,kind);
    x.fillStyle="rgba(6,8,14,.95)";x.fill();x.lineWidth=1/half;x.strokeStyle="rgba(255,255,255,.22)";x.stroke();x.restore();
  }
  x.restore();
  // ryska a okraj skla
  x.strokeStyle="rgba(255,255,255,.08)";x.lineWidth=1;x.beginPath();x.moveTo(cx-lr,cy);x.lineTo(cx+lr,cy);x.moveTo(cx,cy-lr);x.lineTo(cx,cy+lr);x.stroke();
  const rg=x.createRadialGradient(cx,cy,lr*.78,cx,cy,lr);rg.addColorStop(0,"rgba(0,0,0,0)");rg.addColorStop(1,"rgba(0,0,0,.45)");x.fillStyle=rg;x.beginPath();x.arc(cx,cy,lr,0,6.283);x.fill();
  x.strokeStyle="rgba(255,207,79,.85)";x.lineWidth=2;x.beginPath();x.arc(cx,cy,lr+3,0,6.283);x.stroke();
  x.strokeStyle="rgba(255,255,255,.25)";x.lineWidth=1;x.beginPath();x.arc(cx,cy,lr+7,-2.6,-1.2);x.stroke();
  // nápis pod šošovkou
  const t=L.t>1.5?"🌙 Popred Mesiac o "+Math.ceil(L.t)+" s":L.t>-4?"🌙 TERAZ popred Mesiac!":"";
  if(t){x.font="800 13px Inter,system-ui,sans-serif";x.textAlign="center";x.textBaseline="middle";const tw=x.measureText(t).width+22;
    x.fillStyle="rgba(5,7,15,.72)";x.beginPath();x.roundRect(cx-tw/2,cy+lr+12,tw,26,13);x.fill();x.fillStyle="#ffcf4f";x.fillText(t,cx,cy+lr+25.5)}
  x.restore();
}

/* 🌧️ zrážky, hmla, blesky */
function skyrRnd(){return Math.random()}
function skyrPrecip(x,v,W,H,MAP,dt,tt,night,dayL,reduce){
  const w=SKYR.w,rain=w.rain,snow=w.snow;
  if(rain<.03&&snow<.03){SKYR.pp.length=0;return}
  if(reduce)dt=0;
  const pitch=MAP?SKYM.pitch:0,side=MAP&&pitch>25,mode=(side?"s":MAP?"d":"u")+(snow>rain?"n":"r");
  if(SKYR.ppMode!==mode){SKYR.pp.length=0;SKYR.ppMode=mode}
  const isSnow=snow>rain,amt=Math.max(rain,snow),lowQ=(SKYV.q||0)>=1,big=Math.max(W,H)>=900;
  const N=Math.round(amt*(isSnow?(big?420:260):(big?620:380))*(lowQ?.5:1)),P=SKYR.pp,f=Math.min(W,H)*.55;
  const cx=MAP?W/2:v.cx,cy=MAP?H/2:v.cy,wd=(SKYR.wind||12)/40;
  const spawn=q=>{
    if(side){q.x=skyrRnd()*W*1.2-W*.1;q.y=-skyrRnd()*H;q.z=.25+skyrRnd()*.75}
    else{const h=(MAP?1.5+skyrRnd()*10:isSnow?1.2+Math.pow(skyrRnd(),1.6)*12:3+skyrRnd()*22),s=Math.max(W,H)/f*.75;q.h=MAP?1.5+skyrRnd()*10:h;q.u=(skyrRnd()*2-1)*s*(MAP?12:h);q.v=(skyrRnd()*2-1)*s*(MAP?12:h);q.h0=MAP?12:h}
    q.ph=skyrRnd()*6.283;return q;
  };
  while(P.length<N)P.push(spawn({}));if(P.length>N)P.length=N;
  // proti svetlej oblohe sú kvapky a vločky tmavšie, v noci svetlé
  const col=night>.5?"190,204,232":side?"215,224,238":dayL>.5?"84,100,128":"120,120,150",sCol=night>.5||side?"255,255,255":"104,114,136";
  x.save();
  if(isSnow){
    const spr=skyrGlow(sCol);
    for(const q of P){
      let px,py,r;
      if(side){q.y+=(30+q.z*55)*dt;q.x+=(Math.sin(tt*1.3+q.ph)*14+wd*40)*q.z*dt;px=q.x;py=q.y;r=1+q.z*3.2;if(py>H+10)spawn(q)}
      else if(MAP){q.h+=dt*1.2;const k=f/q.h;px=cx+q.u*k/12;py=cy+q.v*k/12;r=Math.max(.6,4.5/q.h*1.5);if(q.h>12)spawn(q)}
      else{q.h-=dt*1.4;const k=f/Math.max(.25,q.h),sw=Math.sin(tt*1.1+q.ph)*.35;px=cx+(q.u+sw+wd*(q.h0-q.h))*k;py=cy+(q.v+Math.cos(tt*.9+q.ph)*.25)*k;r=Math.min(20,.9+k*.035);
        if(q.h<.35||px<-40||py<-40||px>W+40||py>H+40)spawn(q)}
      const al=(side?.45+q.z*.5:MAP?.75:Math.min(.95,.35+3/Math.max(1,q.h)))*Math.min(1,amt*1.6);
      // blízke vločky sú väčšie a rozmazané (bokeh)
      x.globalAlpha=al*(r>9?.55:1);x.drawImage(spr,px-r*1.6,py-r*1.6,r*3.2,r*3.2);
    }
  }else{
    const B=[[],[],[]];
    for(const q of P){
      if(side){const vy=(900+q.z*700),vx=wd*260+40;q.y+=vy*dt*q.z;q.x+=vx*dt*q.z;const ln=(18+q.z*34);B[q.z<.5?0:q.z<.8?1:2].push(q.x,q.y,q.x-vx/vy*ln,q.y-ln);if(q.y>H+40)spawn(q);continue}
      if(MAP){const h0=q.h;q.h+=dt*7;const k0=f/h0/12,k1=f/q.h/12;B[q.h<4?2:q.h<7?1:0].push(cx+q.u*k0,cy+q.v*k0,cx+q.u*k1,cy+q.v*k1);if(q.h>12)spawn(q);continue}
      const h1=q.h;q.h-=dt*11;const hh=Math.max(.3,q.h),k0=f/Math.max(.3,h1+.9),k1=f/hh,ox=wd*(q.h0-hh);
      const x0=cx+(q.u+ox)*k0,y0=cy+q.v*k0,x1=cx+(q.u+ox)*k1,y1=cy+q.v*k1;
      B[hh<4?2:hh<10?1:0].push(x0,y0,x1,y1);
      if(q.h<.4||x1<-60||y1<-60||x1>W+60||y1>H+60)spawn(q);
    }
    x.lineCap="round";
    for(let b=0;b<3;b++){const s=B[b];if(!s.length)continue;x.strokeStyle="rgba("+col+","+[.3,.42,.55][b]*Math.min(1,.55+amt*.6)+")";x.lineWidth=[.8,1.2,1.8][b];x.beginPath();for(let i=0;i<s.length;i+=4){x.moveTo(s[i],s[i+1]);x.lineTo(s[i+2],s[i+3])}x.stroke()}
  }
  x.restore();x.globalAlpha=1;
}
function skyrFog(x,v,W,H,MAP,tt,night,reduce){
  const fg=SKYR.w.fog,dim=Math.max(SKYR.w.rain,SKYR.w.snow)*.35;if(fg<.03&&dim<.05)return;
  const c=night>.5?[62,60,70]:[200,206,214];
  x.save();
  x.fillStyle=skyRGB(c,Math.min(.62,(fg*.5+dim*.25)*(night>.5?.8:1)));x.fillRect(0,0,W,H);
  // v noci hmlu zospodu presvetľujú mestá: teplý opar pri obzore
  if(night>.3&&fg>.05){const cx=MAP?W/2:v.cx,cy=MAP?H/2:v.cy,R=MAP?Math.max(W,H)*.7:v.R*1.2,g=x.createRadialGradient(cx,cy,R*.3,cx,cy,R);g.addColorStop(0,"rgba(150,110,80,0)");g.addColorStop(1,"rgba(170,120,80,"+.38*fg*night+")");x.fillStyle=g;x.fillRect(0,0,W,H)}
  if(fg>.05){
    // hustejšie pri obzore, pomaly sa prelievajúce chuchvalce
    if(!MAP){const g=x.createRadialGradient(v.cx,v.cy,v.R*.35,v.cx,v.cy,v.R*1.15);g.addColorStop(0,skyRGB(c,0));g.addColorStop(1,skyRGB(c,.55*fg));x.fillStyle=g;x.fillRect(0,0,W,H)}
    else{const g=x.createLinearGradient(0,0,0,H);g.addColorStop(0,skyRGB(c,.35*fg));g.addColorStop(.5,skyRGB(c,.1*fg));g.addColorStop(1,skyRGB(c,.3*fg));x.fillStyle=g;x.fillRect(0,0,W,H)}
    if(SKYV.sprites){const sp=SKYV.sprites.day,dr=reduce?0:tt*6;
      for(let i=0;i<5;i++){const cw=Math.max(W,H)*(.8+i*.12),ch=cw*.5,px=((i*0.37*W+dr*(1+i*.3))%(W+cw))-cw,py=(i*.23%1)*H-ch*.3;x.globalAlpha=(night>.5?.1:.22)*fg;x.drawImage(sp[i%sp.length],px,py,cw,ch)}}
  }
  x.restore();x.globalAlpha=1;
}
// blesk: záblesk oblohy a rozvetvený kanál; hrom o pár sekúnd neskôr (len so zapnutým zvukom). Pri „obmedziť pohyb“ bez zábleskov.
function skyrBoltPath(x0,y0,x1,y1,dep,rnd,out){
  const n=10;let px=x0,py=y0;const seg=[[px,py]];
  for(let i=1;i<=n;i++){const t=i/n,jx=(rnd()-.5)*Math.hypot(x1-x0,y1-y0)*.12*(1-t*.5),jy=(rnd()-.5)*Math.hypot(x1-x0,y1-y0)*.12*(1-t*.5);px=x0+(x1-x0)*t+jx;py=y0+(y1-y0)*t+jy;seg.push([px,py]);
    if(dep<2&&rnd()<.25){const an=Math.atan2(y1-y0,x1-x0)+(rnd()-.5)*1.6,l=Math.hypot(x1-x0,y1-y0)*(.15+rnd()*.25);skyrBoltPath(px,py,px+Math.cos(an)*l,py+Math.sin(an)*l,dep+1,rnd,out)}}
  out.push([seg,dep]);
}
function skyrStorm(x,v,W,H,MAP,now,reduce){
  if(SKYR.w.storm<.5||reduce)return;
  if(!SKYR.bolt&&now>SKYR.nextBolt){
    if(SKYR.nextBolt){const rnd=skySeed(Math.floor(now)%2147483646+1),out=[],a0=rnd()*6.283,cx=MAP?W/2:v.cx,cy=MAP?H/2:v.cy,R=MAP?Math.min(W,H)*.45:v.R;
      const x0=cx+Math.cos(a0)*R*(.2+rnd()*.5),y0=cy+Math.sin(a0)*R*(.2+rnd()*.5),a1=a0+(rnd()-.5)*1.2,x1=cx+Math.cos(a1)*R*1.05,y1=cy+Math.sin(a1)*R*1.05;
      skyrBoltPath(x0,y0,x1,y1,0,rnd,out);SKYR.bolt={t0:now,segs:out,d:900+rnd()*3000};skyrThunder(SKYR.bolt.d)}
    SKYR.nextBolt=now+5000+Math.random()*9000;
  }
  const b=SKYR.bolt;if(!b)return;const k=(now-b.t0)/700;if(k>1){SKYR.bolt=null;return}
  const fl=(k<.12?1:k<.22?.25:k<.32?.8:Math.max(0,1-(k-.32)/.68))*(1-k*.3);
  x.save();x.fillStyle="rgba(210,220,255,"+.28*fl+")";x.fillRect(0,0,W,H);
  x.globalCompositeOperation="lighter";x.lineCap="round";x.lineJoin="round";
  for(const [seg,dep] of b.segs){
    for(const [lw,al] of [[8/(dep+1),.18],[2.6/(dep+1),.9]]){x.strokeStyle="rgba(215,225,255,"+al*fl+")";x.lineWidth=lw;x.beginPath();x.moveTo(seg[0][0],seg[0][1]);for(const s of seg)x.lineTo(s[0],s[1]);x.stroke()}
  }
  x.restore();
}
function skyrThunder(delay){
  if(typeof SFX==="undefined"||!skySndOn()||document.hidden)return;
  setTimeout(()=>{try{const c=SFX.ac();if(!c||c.state!=="running")return;
    const len=c.sampleRate*3.5,b=c.createBuffer(1,len,c.sampleRate),d=b.getChannelData(0);let last=0;
    for(let i=0;i<len;i++){const t=i/c.sampleRate,env=Math.min(1,t*6)*Math.exp(-t*1.1)*(1+.6*Math.sin(t*7)*Math.sin(t*2.3));last=(last+.03*(Math.random()*2-1))/1.03;d[i]=last*6*env}
    const s=c.createBufferSource(),lp=c.createBiquadFilter(),g=c.createGain();s.buffer=b;lp.type="lowpass";lp.frequency.value=160;g.gain.value=.22;s.connect(lp).connect(g).connect(c.destination);s.start()}catch(e){}},delay);
}

/* 💧 kvapky a námraza na skle okna */
function skyrDropSprite(){
  if(SKYR.dropC)return SKYR.dropC;const c=document.createElement("canvas");c.width=c.height=48;const x=c.getContext("2d");
  // šošovka vody: tmavší okraj dole, jasný odlesk hore, svetlejší stred
  let g=x.createRadialGradient(24,26,4,24,24,22);g.addColorStop(0,"rgba(255,255,255,.16)");g.addColorStop(.72,"rgba(255,255,255,.2)");g.addColorStop(.9,"rgba(20,30,50,.5)");g.addColorStop(1,"rgba(20,30,50,0)");
  x.fillStyle=g;x.beginPath();x.arc(24,24,22,0,6.283);x.fill();
  g=x.createLinearGradient(0,4,0,44);g.addColorStop(0,"rgba(0,10,30,0)");g.addColorStop(1,"rgba(0,10,30,.38)");x.fillStyle=g;x.beginPath();x.arc(24,24,20,0,6.283);x.fill();
  x.fillStyle="rgba(255,255,255,.85)";x.beginPath();x.ellipse(17,15,5,3,-.6,0,6.283);x.fill();
  x.fillStyle="rgba(255,255,255,.35)";x.beginPath();x.ellipse(30,34,4,2,-.4,0,6.283);x.fill();
  SKYR.dropC=c;return c;
}
function skyrGlass(x,W,H,dt,now,reduce){
  const rain=SKYR.w.rain,D=SKYR.drops;
  if(rain>.1&&!reduce){
    if(!SKYR.dropSeed){SKYR.dropSeed=1;for(let i=0;i<Math.round(rain*(W>=900?60:36));i++)D.push({x:Math.random()*W,y:Math.random()*H,r:2+Math.random()*Math.random()*9,born:now-Math.random()*4e3,life:9e3+Math.random()*16e3,vy:0,wob:Math.random()*6})}
    SKYR.dropT+=dt*rain*5;
    while(SKYR.dropT>1&&D.length<(W>=900?90:55)){SKYR.dropT-=1;D.push({x:Math.random()*W,y:Math.random()*H,r:2+Math.random()*Math.random()*9,born:now,life:9e3+Math.random()*16e3,vy:0,wob:Math.random()*6})}
    if(SKYR.dropT>1)SKYR.dropT=1;
  }
  if(!D.length)return;
  const spr=skyrDropSprite();x.save();
  for(let i=D.length-1;i>=0;i--){
    const d=D[i],age=now-d.born;
    // veľká kvapka sa rozbehne dolu a cestou zbiera menšie
    if(!reduce){if(d.r>7&&d.vy===0&&Math.random()<dt*.6)d.vy=40+Math.random()*60;
      if(d.vy){const oy=d.y;d.y+=d.vy*dt;d.x+=Math.sin(now/300+d.wob)*.4;if(Math.floor(oy/22)!==Math.floor(d.y/22)&&D.length<120)D.push({x:d.x+(Math.random()-.5)*2,y:oy,r:Math.max(.9,d.r*.28),born:now,life:4e3+Math.random()*4e3,vy:0,wob:0})}}
    const al=Math.min(1,age/400)*Math.min(1,(d.life-age)/1500);
    if(al<=0||d.y>H+20){D.splice(i,1);continue}
    x.globalAlpha=al*(.55+.45*Math.min(1,rain*2+.3));const rr=d.r*(d.vy?1:1),h=d.vy?rr*1.25:rr;x.drawImage(spr,d.x-rr,d.y-h,rr*2,h*2);
  }
  x.restore();x.globalAlpha=1;
}
// námraza v rohoch okna: ľadové kryštáliky (pripravené raz pre veľkosť obrazovky)
function skyrFrost(x,W,H){
  const fr=SKYR.w.frost;if(fr<.05)return;
  let F=SKYR.frostC;
  if(!F||F.W!==W||F.H!==H){
    const c=document.createElement("canvas");c.width=W;c.height=H;const g=c.getContext("2d"),rnd=skySeed(404),M=Math.min(W,H);
    for(const [cx,cy] of [[0,0],[W,0],[0,H],[W,H]]){
      const hz=g.createRadialGradient(cx,cy,0,cx,cy,M*.42);hz.addColorStop(0,"rgba(235,244,255,.55)");hz.addColorStop(.5,"rgba(225,238,255,.18)");hz.addColorStop(1,"rgba(225,238,255,0)");g.fillStyle=hz;g.fillRect(0,0,W,H);
      const br=(x0,y0,an,len,dep)=>{if(dep>4||len<3)return;const x1=x0+Math.cos(an)*len,y1=y0+Math.sin(an)*len;g.strokeStyle="rgba(245,250,255,"+(.5-dep*.08)+")";g.lineWidth=Math.max(.4,1.4-dep*.28);g.beginPath();g.moveTo(x0,y0);g.lineTo(x1,y1);g.stroke();
        const n=2+Math.floor(rnd()*3);for(let i=1;i<=n;i++){const t=i/(n+1),bx=x0+(x1-x0)*t,by=y0+(y1-y0)*t;br(bx,by,an+1.05,len*.38*(1-t*.4),dep+1);br(bx,by,an-1.05,len*.38*(1-t*.4),dep+1)}};
      const base=Math.atan2(H/2-cy,W/2-cx);
      for(let i=0;i<16;i++){const an=base+(rnd()-.5)*1.7,l=M*(.07+rnd()*.17);br(cx+(rnd()-.5)*30,cy+(rnd()-.5)*30,an,l,0)}
      for(let i=0;i<220;i++){const an=base+(rnd()-.5)*1.8,d=Math.pow(rnd(),1.8)*M*.36;g.fillStyle="rgba(255,255,255,"+(.15+rnd()*.4)+")";g.fillRect(cx+Math.cos(an)*d,cy+Math.sin(an)*d,1+rnd()*1.4,1+rnd()*1.4)}
    }
    F=SKYR.frostC={c,W,H};
  }
  x.globalAlpha=Math.min(1,fr*.9);x.drawImage(F.c,0,0,W,H);x.globalAlpha=1;
}
// pristávacie svetlo v hmle a daždi: kužeľ svetla pred lietadlom
function skyrBeam(x,px,py,rot,sz,k){
  const w=SKYR.w,m=Math.min(1,.25+w.fog*1.2+w.rain*.8+w.snow*.6)*k;if(m<.03)return;
  const L=sz*7,an=rot-Math.PI/2;x.save();x.translate(px,py);x.rotate(an);x.globalCompositeOperation="lighter";
  const g=x.createLinearGradient(0,0,L,0);g.addColorStop(0,"rgba(255,248,225,"+.35*m+")");g.addColorStop(1,"rgba(255,248,225,0)");x.fillStyle=g;
  x.beginPath();x.moveTo(0,0);x.lineTo(L,-L*.2);x.lineTo(L,L*.2);x.closePath();x.fill();x.restore();
}

/* napojenie na Okno do neba (volá skyWinFrame v moment.js) */
// pohľad hore: zamračená obloha šedne, letiská na obzore
function skyrSky(x,v,W,H,cover,night){
  if(cover>65){const k=Math.min(1,(cover-65)/35),c=night>.5?[26,30,40]:[146,156,170];x.fillStyle=skyRGB(c,k*(.5+SKYR.w.rain*.15+SKYR.w.snow*.1));x.fillRect(0,0,W,H)}
  skyrHorizon(x,v,night);
}
// pred lietadlami: pristávania, farebné stopy a zostupové dráhy
function skyrPre(x,v,W,H,MAP,alt0,now,tt,night,reduce){skyrFog(x,v,W,H,MAP,tt,night,reduce);skyrApproaches(now);if((SKYV.q||0)<2)skyrTrails(x,MAP,alt0,now,night);skyrGlide(x,MAP,alt0)}
// nad lietadlami a mrakmi: hmla, dážď alebo sneh, blesky
function skyrWeather(x,v,W,H,MAP,dt,tt,now,night,dayL,reduce){skyrPrecip(x,v,W,H,MAP,dt,tt,night,dayL,reduce);skyrStorm(x,v,W,H,MAP,now,reduce)}
// úplne navrchu: sklo okna, ďalekohľad s Mesiacom, legenda výšky
function skyrPost(x,v,W,H,A,sun,alt0,now,night,dayL,dt,reduce,MAP){
  skyrFrost(x,W,H);skyrGlass(x,W,H,dt,now,reduce);
  const mo=skyMoon(A);skyrTransit(now,mo,alt0);skyrLensDraw(x,v,mo,sun,alt0,now,night,dayL,reduce);
  skyrLegend(x,v,MAP);
}
