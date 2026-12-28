"use strict";
/* ============ 🗺️ Živá obloha nad Slovenskom a Českom (v239) ============
   Prvá obrazovka appky a stránka „Aké lietadlo letí nado mnou?“. Bez polohy návštevníka: server pošle len snímku lietadiel.
   Samostatný súbor bez závislostí, texty má v oboch jazykoch. */
const LiveMap=(()=>{
  const LAND={"sk":[[22.54,49.07],[22.3,48.69],[22.14,48.57],[22.11,48.39],[21.72,48.35],[21.45,48.55],[21.07,48.51],[20.87,48.55],[20.49,48.53],[20.33,48.3],[19.95,48.15],[19.62,48.22],[19.47,48.11],[18.91,48.05],[18.79,48.0],[18.75,47.94],[18.78,47.85],[18.72,47.79],[17.76,47.77],[17.64,47.81],[17.32,47.99],[17.09,48.04],[16.86,48.39],[16.98,48.68],[17.14,48.84],[17.48,48.83],[17.76,48.89],[18.09,49.06],[18.16,49.26],[18.6,49.49],[18.94,49.5],[18.97,49.4],[19.15,49.4],[19.25,49.51],[19.44,49.6],[19.63,49.41],[19.77,49.37],[19.76,49.2],[19.8,49.19],[19.92,49.22],[20.06,49.18],[20.16,49.32],[20.36,49.38],[20.62,49.39],[20.95,49.32],[21.08,49.42],[21.35,49.43],[21.64,49.41],[21.89,49.34],[22.02,49.21],[22.54,49.07]],"cz":[[18.83,49.51],[18.6,49.49],[18.16,49.26],[18.09,49.06],[17.76,48.89],[17.48,48.83],[17.14,48.84],[16.95,48.6],[16.88,48.7],[16.54,48.8],[16.37,48.74],[16.06,48.76],[15.82,48.86],[14.99,49.0],[14.92,48.77],[14.79,48.75],[14.69,48.6],[14.49,48.63],[14.37,48.58],[14.19,48.58],[14.05,48.6],[13.99,48.69],[13.55,48.96],[13.44,48.96],[12.92,49.33],[12.81,49.33],[12.68,49.41],[12.39,49.74],[12.51,49.9],[12.21,50.1],[12.09,50.3],[12.18,50.29],[12.28,50.18],[12.55,50.39],[12.77,50.43],[12.94,50.41],[13.02,50.49],[13.18,50.51],[13.24,50.58],[13.38,50.62],[13.44,50.6],[13.56,50.7],[14.37,50.9],[14.26,51.0],[14.28,51.03],[14.55,50.99],[14.62,50.91],[14.61,50.86],[14.72,50.81],[14.98,50.89],[14.99,51.01],[15.26,50.96],[15.35,50.81],[15.73,50.74],[15.95,50.67],[16.01,50.61],[16.28,50.66],[16.36,50.62],[16.42,50.57],[16.38,50.52],[16.21,50.42],[16.33,50.37],[16.64,50.1],[16.99,50.24],[16.88,50.43],[17.15,50.38],[17.41,50.26],[17.7,50.31],[17.73,50.23],[17.59,50.16],[17.63,50.12],[17.83,49.98],[18.03,50.03],[18.3,49.91],[18.56,49.88],[18.59,49.76],[18.81,49.61],[18.83,49.51]]};
  const VIEW={sk:[16.6,22.75,47.6,49.75],cs:[11.9,19.0,48.4,51.2]};
  const CITY={sk:[["Bratislava",17.11,48.15],["Žilina",18.74,49.22],["B. Bystrica",19.15,48.74],["Košice",21.26,48.72],["Poprad",20.3,49.06]],cs:[["Praha",14.42,50.08],["Brno",16.61,49.2],["Ostrava",18.28,49.83],["Plzeň",13.38,49.74],["Liberec",15.06,50.77]]};
  const NAMES={A319:"Airbus A319",A320:"Airbus A320",A20N:"Airbus A320neo",A321:"Airbus A321",A21N:"Airbus A321neo",A332:"Airbus A330-200",A333:"Airbus A330-300",A339:"Airbus A330neo",A359:"Airbus A350-900",A35K:"Airbus A350-1000",A388:"Airbus A380",BCS1:"Airbus A220-100",BCS3:"Airbus A220-300",B737:"Boeing 737-700",B738:"Boeing 737-800",B739:"Boeing 737-900",B38M:"Boeing 737 MAX 8",B39M:"Boeing 737 MAX 9",B744:"Boeing 747-400",B748:"Boeing 747-8",B752:"Boeing 757-200",B763:"Boeing 767-300",B772:"Boeing 777-200",B77L:"Boeing 777F",B77W:"Boeing 777-300ER",B788:"Boeing 787-8",B789:"Boeing 787-9",B78X:"Boeing 787-10",E190:"Embraer E190",E195:"Embraer E195",E290:"Embraer E190-E2",E295:"Embraer E195-E2",E75L:"Embraer E175",AT75:"ATR 72-500",AT76:"ATR 72-600",DH8D:"Dash 8 Q400",CRJ9:"Bombardier CRJ900"};
  const TX={sk:{n:k=>k===1?"Práve teraz letí nad Slovenskom <b>1 lietadlo</b>":k<5?`Práve teraz letia nad Slovenskom <b>${k} lietadlá</b>`:`Práve teraz letí nad Slovenskom <b>${k} lietadiel</b>`,none:"Nad Slovenskom je práve ticho",p:"lietadlo",wait:"Načítavam živú oblohu…",bad:"Živá obloha je na chvíľu nedostupná"},
    cs:{n:k=>k===1?"Právě teď letí nad Českem <b>1 letadlo</b>":k<5?`Právě teď letí nad Českem <b>${k} letadla</b>`:`Právě teď letí nad Českem <b>${k} letadel</b>`,none:"Nad Českem je právě ticho",p:"letadlo",wait:"Načítám živou oblohu…",bad:"Živá obloha je na chvíli nedostupná"}};
  const inside=(poly,x,y)=>{let c=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const [a,b]=poly[i],[d,e]=poly[j];if(b>y!==e>y&&x<(d-a)*(y-b)/(e-b)+a)c=!c}return c};
  // poloha dopočítaná od času snímky (najviac 90 s)
  const now=(a,t)=>{const s=Math.max(0,Math.min(90,(Date.now()-t)/1000)),km=a[3]*s/3600,r=a[2]*Math.PI/180;
    return [a[0]+km*Math.cos(r)/111.2,a[1]+km*Math.sin(r)/(111.2*Math.cos(a[0]*Math.PI/180))]};
  const planeName=ty=>NAMES[ty]||ty||"";
  function start(cv,{api="",lang="sk",count=null,label=null}={}){
    const L=lang==="cs"?"cs":"sk",v=VIEW[L],home=L==="cs"?LAND.cz:LAND.sk,T=TX[L],k=Math.cos((v[2]+v[3])/2*Math.PI/180);
    let data=null,pick=null,off=false,poll=0,W=0,H=0;
    const ctx=cv.getContext("2d");
    const xy=(la,lo)=>{const s=Math.min(W/((v[1]-v[0])*k),H/(v[3]-v[2]));return [W/2+(lo-(v[0]+v[1])/2)*k*s,H/2-(la-(v[2]+v[3])/2)*s]};
    const path=p=>{ctx.beginPath();p.forEach(([x,y],i)=>{const q=xy(y,x);i?ctx.lineTo(...q):ctx.moveTo(...q)});ctx.closePath()};
    function draw(){
      if(off)return;
      const d=Math.min(3,devicePixelRatio||1);W=cv.clientWidth;H=cv.clientHeight;if(!W||!H)return;
      if(cv.width!==Math.round(W*d)||cv.height!==Math.round(H*d)){cv.width=Math.round(W*d);cv.height=Math.round(H*d)}
      ctx.setTransform(d,0,0,d,0,0);ctx.clearRect(0,0,W,H);
      for(const p of [LAND.sk,LAND.cz]){path(p);const h=p===home;if(h){ctx.fillStyle="rgba(109,255,199,.13)";ctx.fill()}ctx.strokeStyle=h?"rgba(109,255,199,.75)":"rgba(235,240,255,.2)";ctx.lineWidth=h?1.5:1;ctx.stroke()}
      ctx.font="600 11px Inter,system-ui,sans-serif";ctx.textBaseline="middle";
      for(const [n,lo,la] of CITY[L]){const [x,y]=xy(la,lo);ctx.fillStyle="rgba(235,240,255,.55)";ctx.beginPath();ctx.arc(x,y,2,0,7);ctx.fill();ctx.fillText(n,x+5,y+8)}
      for(const a of data?.ac||[]){const [la,lo]=now(a,data.t),[x,y]=xy(la,lo);if(x<-10||y<-10||x>W+10||y>H+10)continue;
        const h=inside(home,lo,la),on=a===pick;
        ctx.save();ctx.translate(x,y);ctx.rotate(a[2]*Math.PI/180);const z=on?1.5:h?1.1:.8;ctx.scale(z,z);
        ctx.fillStyle=on?"rgb(255,207,79)":h?"rgb(255,255,255)":"rgba(235,240,255,.42)";
        ctx.beginPath();ctx.moveTo(0,-8);ctx.lineTo(1.4,-3);ctx.lineTo(8,1.6);ctx.lineTo(8,3);ctx.lineTo(1.4,1.2);ctx.lineTo(1,5.4);ctx.lineTo(3,7);ctx.lineTo(3,8);ctx.lineTo(0,7.2);ctx.lineTo(-3,8);ctx.lineTo(-3,7);ctx.lineTo(-1,5.4);ctx.lineTo(-1.4,1.2);ctx.lineTo(-8,3);ctx.lineTo(-8,1.6);ctx.lineTo(-1.4,-3);ctx.closePath();ctx.fill();ctx.restore()}
    }
    function texts(state){
      if(count){if(!data)count.textContent=state==="bad"?T.bad:T.wait;else{const n=data.ac.filter(a=>{const p=now(a,data.t);return inside(home,p[1],p[0])}).length;count.innerHTML=n?T.n(n):T.none}}
      if(label)label.textContent=pick?[planeName(pick[4])||T.p,pick[5],pick[6]!=null?pick[6].toLocaleString("sk-SK")+" m":""].filter(Boolean).join(" · "):"";
    }
    async function load(){
      if(off)return;
      if(!document.hidden)try{const r=await fetch(api+"/api/over",{cache:"no-store"});if(!r.ok)throw 0;const j=await r.json();if(!Array.isArray(j.ac))throw 0;
        const key=pick&&pick[5];data=j;LM.last=j;pick=key?j.ac.find(a=>a[5]===key)||null:null;texts();draw()}catch(e){if(!data||Date.now()-data.t>180e3){data=null;pick=null;texts("bad");draw()}}
      if(!off)poll=setTimeout(load,data?15e3:20e3);
    }
    cv.addEventListener("click",e=>{if(!data)return;const b=cv.getBoundingClientRect(),X=e.clientX-b.left,Y=e.clientY-b.top;let best=30,hit=null;
      for(const a of data.ac){const p=now(a,data.t),q=xy(...p),d=Math.hypot(q[0]-X,q[1]-Y);if(d<best){best=d;hit=a}}pick=hit;texts();draw()});
    texts();draw();load();const tick=setInterval(()=>{if(!document.hidden)draw()},500);
    return {stop(){off=true;clearInterval(tick);clearTimeout(poll)}};
  }
  // najbližšie lietadlá k zadanému miestu – počíta sa v telefóne, poloha sa nikam neposiela
  function near(la,lo,n=5){
    const d=LM.last;if(!d)return [];const R=Math.PI/180,k=Math.cos(la*R);
    return d.ac.map(a=>{const p=now(a,d.t),y=(p[0]-la)*111.2,x=(p[1]-lo)*111.2*k;return {name:planeName(a[4]),call:a[5],alt:a[6],spd:a[3],km:Math.hypot(x,y),brg:(Math.atan2(x,y)/R+360)%360}})
      .filter(a=>a.km<150).sort((a,b)=>a.km-b.km).slice(0,n);
  }
  const LM={start,near,last:null};
  return LM;
})();
