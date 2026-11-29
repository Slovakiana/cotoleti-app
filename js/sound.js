"use strict";
/* ============ 🎵 Počúvaj oblohu – živá hudba z lietadiel nad tebou ============ */
/* harmónia: C dur, akordy Cmaj9 – Am9 – Fmaj9 – G6/9 (mäkký „lofi“ postup, nič neladí falošne) */
const MUS={
  prog:[{r:0,t:[0,4,7,11,14]},{r:-3,t:[-3,0,4,7,11]},{r:-7,t:[-7,-3,0,4,7]},{r:-5,t:[-5,-1,2,4,9]}],
  hz:m=>440*Math.pow(2,(m-69)/12),
  // melódia len z tónov aktuálneho akordu v dvoch oktávach -> vždy súzvuk
  tone(ci,idx){const t=MUS.prog[ci].t,n=t.length;return 60+t[((idx%n)+n)%n]+12*Math.floor(idx/n)},
  // efekty: kompresor + ozvena + dozvuk
  fx(ctx,dest){
    const comp=ctx.createDynamicsCompressor();comp.threshold.value=-18;comp.ratio.value=3;comp.connect(dest);
    const dry=ctx.createGain();dry.connect(comp);
    const rev=ctx.createConvolver();rev.buffer=MUS.impulse(ctx);const wet=ctx.createGain();wet.gain.value=.45;rev.connect(wet).connect(comp);
    const dl=ctx.createDelay(2),fb=ctx.createGain(),dg=ctx.createGain(),lp=ctx.createBiquadFilter();
    lp.type="lowpass";lp.frequency.value=2500;fb.gain.value=.35;dg.gain.value=.3;
    dry.connect(dl);dl.connect(lp).connect(fb).connect(dl);lp.connect(dg).connect(comp);
    dry.connect(rev);
    return {in:dry,delay:dl};
  },
  impulse(ctx){const len=ctx.sampleRate*2.5|0,b=ctx.createBuffer(2,len,ctx.sampleRate);for(let ch=0;ch<2;ch++){const d=b.getChannelData(ch);let x=0;for(let i=0;i<len;i++){x=x*.6+(Math.random()*2-1)*.4;d[i]=x*Math.pow(1-i/len,3)}}return b},
  // jemný „zvonček / marimba“ tón
  pluck(ctx,dest,t,m,vol,pan,bell){
    const f=MUS.hz(m),g=ctx.createGain(),lp=ctx.createBiquadFilter();lp.type="lowpass";lp.frequency.value=bell?6000:2400;
    g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+.008);g.gain.exponentialRampToValueAtTime(.0005,t+(bell?2.6:1.4));
    let node=g;if(ctx.createStereoPanner&&pan){const p=ctx.createStereoPanner();p.pan.value=pan;g.connect(p);node=p}
    node.connect(dest);lp.connect(g);
    const parts=bell?[[1,1],[2,.35],[3,.12],[4.2,.06]]:[[1,1],[2,.25],[3,.06]];
    parts.forEach(([r,a])=>{const o=ctx.createOscillator(),og=ctx.createGain();o.type="sine";o.frequency.value=f*r;og.gain.value=a;
      if(r>1){og.gain.setValueAtTime(a,t);og.gain.exponentialRampToValueAtTime(.0005,t+.5)}o.connect(og).connect(lp);o.start(t);o.stop(t+(bell?2.8:1.6))});
  },
  // krátky úder akordu (elektrické piano) – nič nezostáva znieť donekonečna
  strum(ctx,dest,t,ci,vol=.05){MUS.prog[ci].t.slice(0,4).forEach((x,i)=>MUS.pluck(ctx,dest,t+i*.03,48+x+12,vol,(i-1.5)*.25,false))},
  bass(ctx,dest,t,ci,len=.7,vol=.16){const o=ctx.createOscillator(),g=ctx.createGain();o.type="sine";o.frequency.value=MUS.hz(36+((MUS.prog[ci].r+12)%12));
    g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+.02);g.gain.exponentialRampToValueAtTime(.001,t+len);o.connect(g).connect(dest);o.start(t);o.stop(t+len+.05)},
  // mäkký pad akordu + basa
  pad(ctx,dest,t,ci,dur,vol=.05){
    const c=MUS.prog[ci],g=ctx.createGain(),lp=ctx.createBiquadFilter();lp.type="lowpass";lp.frequency.setValueAtTime(500,t);lp.frequency.linearRampToValueAtTime(1100,t+dur/2);lp.frequency.linearRampToValueAtTime(600,t+dur);
    g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+Math.min(1.5,dur*.3));g.gain.setValueAtTime(vol,t+dur-.4);g.gain.linearRampToValueAtTime(0,t+dur+1.2);
    lp.connect(g).connect(dest);
    c.t.slice(0,4).forEach((x,i)=>[-6,6].forEach(det=>{const o=ctx.createOscillator();o.type=i?"triangle":"sine";o.frequency.value=MUS.hz(48+x+(i>2?0:12));o.detune.value=det;o.connect(lp);o.start(t);o.stop(t+dur+1.4)}));
    const b=ctx.createOscillator(),bg=ctx.createGain();b.type="sine";b.frequency.value=MUS.hz(36+((c.r+12)%12));
    bg.gain.setValueAtTime(0,t);bg.gain.linearRampToValueAtTime(vol*2.2,t+.3);bg.gain.setValueAtTime(vol*2.2,t+dur-.3);bg.gain.linearRampToValueAtTime(0,t+dur+.6);
    b.connect(bg).connect(dest);b.start(t);b.stop(t+dur+.8);
  }
};
const hexN=h=>{let x=0;for(const ch of String(h))x=(x*31+ch.charCodeAt(0))>>>0;return x};
/* ============ 🎼 Kapela oblohy ============
   Celá obloha diriguje skladbu: počet lietadiel = veľkosť kapely, priemerná rýchlosť = tempo,
   stúpanie/klesanie = nálada harmónie, čas dňa = farba. Každé lietadlo je hudobník:
   typ = nástroj, výška letu = výška tónov, rýchlosť = počet nôt, stúpanie = melódia hore,
   výška na oblohe = hlasitosť, smer = strana v slúchadlách, kód lietadla = vlastný motív. */
const BAND={
  // jedna stupnica (dur) a len súzvučné akordy I, ii, IV, V, vi → nič neznie „divne“; náladu robí výber postupnosti, poloha a tempo
  SCALE:[0,2,4,5,7,9,11],PENTA:[0,1,2,4,5],
  PROGS:{
    bright:[[0,4,5,3],[0,3,4,4],[3,4,0,0],[0,4,3,4]],
    cruise:[[0,3,0,3],[0,3,1,4],[3,0,3,4],[0,1,3,0]],
    soft:[[5,3,0,4],[5,1,4,0],[3,0,5,4],[5,3,1,4]],
    night:[[5,3,0,0],[0,5,3,3],[5,1,3,0],[3,3,0,0]]
  },
  MOOD:{bright:"svetlá – lietadlá stúpajú",cruise:"vznášajúca sa – cestovná výška",soft:"mäkká – lietadlá klesajú na pristátie",night:"nočná a pokojná",calm:"pokojná"},
  KEYS:[0,2,-3,-5,5,3],
  INST:{
    cello:{n:"violončelo",i:"🎻",lo:36,hi:62},epiano:{n:"elektrické piano",i:"🎹",lo:55,hi:79},marimba:{n:"marimba",i:"🪘",lo:60,hi:84},
    drum:{n:"bubny",i:"🥁",lo:40,hi:55},flute:{n:"flauta",i:"🪈",lo:67,hi:91},brass:{n:"lesný roh",i:"🎺",lo:48,hi:72},
    harp:{n:"harfa",i:"🪕",lo:55,hi:84},bell:{n:"zvonkohra",i:"🔔",lo:72,hi:96}
  },
  inst(a){
    const fam=a.type?catGuess(a.type).fam:"",r=typeof rarity==="function"?rarity(a):"c";
    if(a.santa||RORD[r]>=2)return "bell";
    if(fam==="heli")return "drum";
    if(fam==="twinW"||fam==="quad"||fam==="tri"||fam==="beluga")return "cello";
    if(fam==="prop"||fam==="prop4")return "marimba";
    if(fam==="ga"||fam==="ga1")return "flute";
    if(fam==="fighter"||fam==="delta"||fam==="mil"||fam==="jetT"||a.mil)return "brass";
    if(fam==="rj")return "harp";
    return "epiano";
  }
};
const SND={on:false,ctx:null,master:null,fx:null,rev:null,dest:null,rec:null,sched:null,timer:null,
  step:0,next:0,bpm:80,mood:"calm",root:2,lift:0,liftUntil:0,prog:BAND.PROGS.cruise[0],layer:0,
  prev:new Map(),lead:null,leadUntil:0,events:[],voices:new Map(),night:false};
const mtof=m=>440*Math.pow(2,(m-69)/12);

/* ---------- syntéza nástrojov (bez nahrávok, všetko v telefóne) ---------- */
function envG(c,t,a,peak,d,sus=0){const g=c.createGain();g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(peak,t+a);g.gain.exponentialRampToValueAtTime(Math.max(.0004,peak*sus||.0004),t+a+d);return g}
function panTo(c,node,pan,dest){if(c.createStereoPanner&&pan){const p=c.createStereoPanner();p.pan.value=Math.max(-1,Math.min(1,pan));node.connect(p).connect(dest)}else node.connect(dest)}
const INSTR={
  // FM „Rhodes“: nosná + modulátor 1:1, index klesá
  epiano(c,d,t,m,v,pan,len){const f=mtof(m),car=c.createOscillator(),mod=c.createOscillator(),mi=c.createGain(),g=envG(c,t,.005,v,Math.max(.6,len*1.6));
    car.frequency.value=f;mod.frequency.value=f;mi.gain.setValueAtTime(f*.7,t);mi.gain.exponentialRampToValueAtTime(f*.03,t+.45);
    mod.connect(mi).connect(car.frequency);car.connect(g);panTo(c,g,pan,d);const e=t+Math.max(.8,len*1.8);car.start(t);mod.start(t);car.stop(e);mod.stop(e)},
  // sláčik: dve rozladené pílky, pomalý nábeh, vibráto
  cello(c,d,t,m,v,pan,len){const f=mtof(m),lp=c.createBiquadFilter(),g=c.createGain(),L=Math.max(1.2,len),lfo=c.createOscillator(),lg=c.createGain();
    lp.type="lowpass";lp.frequency.setValueAtTime(500,t);lp.frequency.linearRampToValueAtTime(1100,t+L*.5);lp.Q.value=.7;
    g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v*.8,t+.25);g.gain.setValueAtTime(v*.8,t+L);g.gain.linearRampToValueAtTime(0,t+L+.6);
    lfo.frequency.value=5.2;lg.gain.value=f*.006;lfo.connect(lg);
    [-5,5].forEach(det=>{const o=c.createOscillator();o.type="sawtooth";o.frequency.value=f;o.detune.value=det;lg.connect(o.frequency);o.connect(lp);o.start(t);o.stop(t+L+.7)});
    lfo.start(t);lfo.stop(t+L+.7);lp.connect(g);panTo(c,g,pan,d)},
  // marimba: sínus + 4. alikvot, rýchly dozvuk
  marimba(c,d,t,m,v,pan){const f=mtof(m),g=envG(c,t,.003,v,.55);[[1,1],[3.9,.35],[9.2,.08]].forEach(([r,a])=>{const o=c.createOscillator(),og=c.createGain();o.frequency.value=f*r;og.gain.setValueAtTime(a,t);og.gain.exponentialRampToValueAtTime(.001,t+(r>1?.12:.6));o.connect(og).connect(g);o.start(t);o.stop(t+.7)});panTo(c,g,pan,d)},
  // flauta: sínus s dychom a vibrátom
  flute(c,d,t,m,v,pan,len){const f=mtof(m),L=Math.max(.35,len),o=c.createOscillator(),g=c.createGain(),lfo=c.createOscillator(),lg=c.createGain();
    o.type="sine";o.frequency.value=f;lfo.frequency.value=4.8;lg.gain.value=f*.005;lfo.connect(lg).connect(o.frequency);
    g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v*.9,t+.07);g.gain.setValueAtTime(v*.8,t+L);g.gain.linearRampToValueAtTime(0,t+L+.18);
    o.connect(g);const nb=noiseBuf(c),n=c.createBufferSource(),bp=c.createBiquadFilter(),ng=c.createGain();n.buffer=nb;bp.type="bandpass";bp.frequency.value=f*2;bp.Q.value=3;ng.gain.setValueAtTime(v*.25,t);ng.gain.exponentialRampToValueAtTime(.001,t+.25);n.connect(bp).connect(ng).connect(g);
    panTo(c,g,pan,d);o.start(t);lfo.start(t);n.start(t);o.stop(t+L+.25);lfo.stop(t+L+.25);n.stop(t+.3)},
  // lesný roh: pílka s otváraním filtra
  brass(c,d,t,m,v,pan,len){const f=mtof(m),L=Math.max(.4,len),o=c.createOscillator(),lp=c.createBiquadFilter(),g=c.createGain();o.type="sawtooth";o.frequency.value=f;
    lp.type="lowpass";lp.frequency.setValueAtTime(300,t);lp.frequency.linearRampToValueAtTime(f*4,t+.12);lp.frequency.linearRampToValueAtTime(f*2,t+L);
    g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v*.55,t+.06);g.gain.setValueAtTime(v*.5,t+L);g.gain.linearRampToValueAtTime(0,t+L+.2);
    o.connect(lp).connect(g);panTo(c,g,pan,d);o.start(t);o.stop(t+L+.25)},
  // harfa: Karplus–Strong (krátky šum v slučke so spätnou väzbou)
  harp(c,d,t,m,v,pan){const f=mtof(m),dl=c.createDelay(.05),fb=c.createGain(),lp=c.createBiquadFilter(),g=c.createGain(),n=c.createBufferSource();
    dl.delayTime.value=1/f;fb.gain.value=.985;lp.type="lowpass";lp.frequency.value=f*6;n.buffer=noiseBuf(c);
    const ng=c.createGain();ng.gain.setValueAtTime(v,t);ng.gain.setValueAtTime(0,t+1/f*1.2);
    n.connect(ng).connect(dl);dl.connect(lp).connect(fb).connect(dl);lp.connect(g);g.gain.setValueAtTime(1,t);g.gain.exponentialRampToValueAtTime(.001,t+2.2);
    panTo(c,g,pan,d);n.start(t);n.stop(t+.05);setTimeout(()=>{try{fb.disconnect()}catch(e){}},Math.max(0,(t-c.currentTime+2.4)*1000))},
  // zvonkohra (celesta): len harmonické alikvoty – čistý, nie kovovo „falošný“ tón
  bell(c,d,t,m,v,pan){const f=mtof(m),g=envG(c,t,.002,v,2.2);[[1,1],[2,.28],[4,.08]].forEach(([r,a])=>{const o=c.createOscillator(),og=c.createGain();o.frequency.value=f*r;og.gain.setValueAtTime(a,t);og.gain.exponentialRampToValueAtTime(.0005,t+(r>1?.7:2.2));o.connect(og).connect(g);o.start(t);o.stop(t+2.4)});panTo(c,g,pan,d)},
  // mäkký podklad: trojuholník cez dolnú priepusť, pomalý nádych
  pad(c,d,t,m,v,pan,len){const f=mtof(m),L=Math.max(1.5,len),lp=c.createBiquadFilter(),g=c.createGain();lp.type="lowpass";lp.frequency.value=900;
    g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+.6);g.gain.setValueAtTime(v,t+L);g.gain.linearRampToValueAtTime(0,t+L+1.2);
    [-4,4].forEach(det=>{const o=c.createOscillator();o.type="triangle";o.frequency.value=f;o.detune.value=det;o.connect(lp);o.start(t);o.stop(t+L+1.3)});lp.connect(g);panTo(c,g,pan,d)},
  // vrtuľník: tlmené tomy v rytme rotora
  drum(c,d,t,m,v,pan){const o=c.createOscillator(),g=envG(c,t,.002,v*1.4,.32),f=mtof(m);o.frequency.setValueAtTime(f*1.6,t);o.frequency.exponentialRampToValueAtTime(f,t+.12);o.connect(g);panTo(c,g,pan,d);o.start(t);o.stop(t+.4)}
};
let NOISE=null;function noiseBuf(c){if(NOISE&&NOISE.sampleRate===c.sampleRate)return NOISE;const b=c.createBuffer(1,c.sampleRate,c.sampleRate),x=b.getChannelData(0);for(let i=0;i<x.length;i++)x[i]=Math.random()*2-1;return NOISE=b}
const KIT={
  kick(c,d,t,v=.5){const o=c.createOscillator(),g=envG(c,t,.002,v,.32);o.frequency.setValueAtTime(120,t);o.frequency.exponentialRampToValueAtTime(45,t+.16);o.connect(g).connect(d);o.start(t);o.stop(t+.4)},
  hat(c,d,t,v=.05){const n=c.createBufferSource(),hp=c.createBiquadFilter(),g=envG(c,t,.001,v,.05);n.buffer=noiseBuf(c);hp.type="highpass";hp.frequency.value=8000;n.connect(hp).connect(g).connect(d);n.start(t,Math.random()*.5);n.stop(t+.08)},
  brush(c,d,t,v=.07){const n=c.createBufferSource(),bp=c.createBiquadFilter(),g=envG(c,t,.01,v,.18);n.buffer=noiseBuf(c);bp.type="bandpass";bp.frequency.value=2500;bp.Q.value=.6;n.connect(bp).connect(g).connect(d);n.start(t,Math.random()*.5);n.stop(t+.25)},
  swell(c,d,t,dur=2.5,v=.12){const n=c.createBufferSource(),bp=c.createBiquadFilter(),g=c.createGain();n.buffer=noiseBuf(c);n.loop=true;bp.type="bandpass";bp.Q.value=.8;bp.frequency.setValueAtTime(300,t);bp.frequency.exponentialRampToValueAtTime(5000,t+dur);
    g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+dur*.9);g.gain.linearRampToValueAtTime(0,t+dur+.3);n.connect(bp).connect(g).connect(d);n.start(t);n.stop(t+dur+.4)}
};

/* ---------- harmónia a dirigent ---------- */
const scaleMidi=(deg,base)=>{const sc=BAND.SCALE,o=Math.floor(deg/7);return base+SND.root+sc[((deg%7)+7)%7]+12*o};
const fitRange=(m,lo,hi)=>{while(m<lo)m+=12;while(m>hi)m-=12;return m};
function bandPlanes(){
  return (S.list||[]).filter(a=>a.el!=null&&a.el>0&&!a.ground).sort((x,y)=>y.el-x.el).slice(0,10).map(a=>{
    const v=SND.voices.get(a.hex)||{hex:a.hex,n:0,motif:null};
    const h=hexN(a.hex),inst=BAND.inst(a);
    // vlastný motív z kódu lietadla (päťtónové kroky) – to isté lietadlo zahrá vždy tú istú melódiu
    if(!v.motif){const steps=[0,1,2,1,-1,0,2,-1];v.motif=Array.from({length:4},(_,i)=>steps[(h>>>(i*3))%8]);v.rhy=h%4}
    Object.assign(v,{a,inst,el:a.el,alt:a.alt||0,spd:a.spd||0,vr:a.vr||0,
      pan:Math.sin(rad(((a.bear-(S.heading||0))%360+540)%360-180))*.8});
    SND.voices.set(a.hex,v);return v;
  });
}
// na začiatku každej frázy (8 taktov) obloha prediriguje skladbu
function bandConduct(){
  const pl=bandPlanes(),n=pl.length,now=Date.now();
  const sun=typeof SPACE!=="undefined"&&S.pos?SPACE.sunAlt():10;SND.night=sun<-6;
  const spd=n?pl.reduce((s,v)=>s+(v.spd||0),0)/n:0;
  SND.bpm=Math.round(Math.max(66,Math.min(96,(n?68+(spd-250)/650*28:70)*(SND.night?.9:1))));
  const up=pl.filter(v=>v.vr>400).length,down=pl.filter(v=>v.vr<-400).length;
  SND.mood=n===0?"calm":SND.night?"night":up>down?"bright":down>up?"soft":"cruise";
  // tónina dňa (len príjemne znejúce polohy)
  const day=Math.floor(now/864e5),place=S.pos?Math.round(S.pos.lat*10)+Math.round(S.pos.lon*10):0;
  SND.root=BAND.KEYS[((day*7+place)%BAND.KEYS.length+BAND.KEYS.length)%BAND.KEYS.length];
  if(now>SND.liftUntil)SND.lift=0;
  // postupnosť akordov podľa nálady a „zloženia oblohy“ – iné lietadlá = iná skladba
  const fam=BAND.PROGS[SND.mood==="calm"?"cruise":SND.mood],sig=pl.reduce((s,v)=>s+hexN(v.hex),0)+n*13;
  SND.prog=fam[sig%fam.length];
  SND.layer=n===0?0:n<=2?1:n<=5?2:3;
  if(SND.rev)SND.rev.gain.setTargetAtTime(SND.night?.55:.36,SND.ctx.currentTime,1.5);
}
function chordDeg(){const bar=Math.floor(SND.step/8);return SND.prog[Math.floor(bar/2)%4]}
function chordTones(){const r=chordDeg();return [r,r+2,r+4]}
function nearestDeg(deg,set){let best=deg,bd=99;for(const c of set)for(const o of [-14,-7,0,7,14]){const d=Math.abs(c+o-deg);if(d<bd||d===bd&&c+o>best){bd=d;best=c+o}}return best}
const chordSnap=deg=>nearestDeg(deg,chordTones());
const pentaSnap=deg=>nearestDeg(deg,BAND.PENTA);
// rytmické vzory (osminy v takte) – od pomalých dlhých tónov po rýchle frázy
const RHY=[[[0],[0,4]],[[0,3,4],[0,4,6],[0,2,4]],[[0,2,3,4],[0,1,4,6],[0,3,4,6]],[[0,1,2,4,6],[0,2,3,4,6],[0,1,3,4,5]]];
/* ---------- jedna osmina ----------
   Poriadok v kapele: 1 sólista (lietadlo najvyššie na oblohe) hrá melódiu, 1 hráč odpovedá v pauzách,
   ostatní len občas pridajú tón akordu. Akordy, basa a podklad držia harmóniu. Takto nikdy nehrá naraz viac ako 3 melódie. */
function bandStep(c,t){
  const st=SND.step%8,bar=Math.floor(SND.step/8),pl=bandPlanes(),beat=60/SND.bpm,len8=beat/2,lay=SND.layer,out=SND.fx.in;
  if(SND.step%64===0)bandConduct();
  const chord=chordTones(),newChord=st===0&&bar%2===0,lift=SND.lift;
  // vietor len v tichu
  if(lay===0&&newChord&&bar%4===0)KIT.swell(c,out,t,beat*6,.02);
  // podklad: trojzvuk v pokojnej polohe
  if(newChord)chord.forEach((d,i)=>INSTR.pad(c,out,t+i*.03,fitRange(scaleMidi(d,60),55,69),lay===0?.05:.035,(i-1)*.35,beat*7.4));
  // ticho na oblohe: občas vzdialený zvonček z akordu
  if(lay===0&&st===4&&bar%2===1)INSTR.bell(c,out,t,fitRange(scaleMidi(chord[(bar>>1)%3]+7,72),76,88),.035,0);
  // basa: základ na 1, kvinta na 3
  if(lay>=2){if(st===0)INSTR.cello(c,out,t,fitRange(scaleMidi(chord[0],36),33,47),.11,0,beat*1.7);
    if(st===4&&bar%2===1)INSTR.cello(c,out,t,fitRange(scaleMidi(chord[2],36),33,50),.08,0,beat*1.2)}
  // jemné arpeggio z tónov akordu
  if(lay>=2&&pl.length>=4&&st%2===0)INSTR.marimba(c,out,t,fitRange(scaleMidi(chord[(st/2+bar)%3],72),69,84),.022,st%4?.3:-.3);
  // rytmus len pri plnej kapele a len jemne
  if(lay>=3){if(st===0||st===4)KIT.kick(c,out,t,.3);if(st===2||st===6)KIT.brush(c,out,t,.035)}
  if(!pl.length){while(SND.events.length)bandEvent(c,out,t,SND.events.shift(),beat);return}
  // sólista: prednosť má lietadlo, ktoré práve vletelo do zóny, inak najvyššie na oblohe
  const lead=SND.lead&&Date.now()<SND.leadUntil&&pl.find(v=>v.hex===SND.lead)||pl[0];
  const others=pl.filter(v=>v!==lead);
  // 4-taktová fráza sólistu: motív, obmena, motív o stupeň vyššie, záver na základnom tóne
  {const v=lead,I=BAND.INST[v.inst],dens=v.spd>800?3:v.spd>500?2:v.spd>250?1:0,ph=bar%4;
    const pat=ph===3?[0]:RHY[dens][(v.rhy+ph)%RHY[dens].length];
    const idx=pat.indexOf(st);
    if(idx>=0){
      const base=v.inst==="drum"?40:Math.round(I.lo+(I.hi-I.lo-12)*Math.min(1,v.alt/12500));
      const climb=v.vr>400?ph:v.vr<-400?-ph:0;
      let deg=ph===3?chord[0]:chord[0]+v.motif[idx%4]+(ph===1?v.motif[(idx+1)%4]:0)+(ph===2?1:0)+climb;
      deg=st===0||st===4||ph===3?chordSnap(deg):pentaSnap(deg);
      const m=fitRange(scaleMidi(deg,base)+lift,I.lo,I.hi);
      const vol=(.05+Math.min(1,v.el/80)*.07)*(v.inst==="cello"?.8:1);
      const L=ph===3?beat*3:dens<=1?beat*1.6:len8*1.4;
      INSTR[v.inst](c,out,t,m,vol,v.pan,L);
      if(st===0&&ph===0&&typeof rarity==="function"&&RORD[rarity(v.a)]>=1&&v.inst!=="bell")INSTR.bell(c,out,t,fitRange(m+12,72,96),vol*.35,v.pan);
      v.n++;
    }}
  // odpoveď: druhý hráč hrá v pauze sólistu (takt 2 a 4 frázy), len tóny akordu
  const resp=others[0];
  if(resp&&(bar%4===1||bar%4===3)&&(st===2||st===6)){const I=BAND.INST[resp.inst];const base=Math.round(I.lo+(I.hi-I.lo-12)*Math.min(1,resp.alt/12500));
    const deg=chord[(resp.n+(st>>2))%3]+(resp.vr>400?2:0);INSTR[resp.inst](c,out,t,fitRange(scaleMidi(deg,base),I.lo,I.hi),.03+Math.min(1,resp.el/80)*.04,resp.pan,beat*1.2);resp.n++}
  // ostatní: jeden tón akordu raz za čas (každý v inom takte), tichšie
  others.slice(1).forEach((v,i)=>{if(st!==((v.rhy*2+1)%8)||(bar+i)%4!==0)return;const I=BAND.INST[v.inst];
    INSTR[v.inst](c,out,t,fitRange(scaleMidi(chord[i%3]+7,I.lo),I.lo,I.hi),.018+Math.min(1,v.el/80)*.02,v.pan,beat)});
  while(SND.events.length)bandEvent(c,out,t,SND.events.shift(),beat);
}
function bandEvent(c,out,t,e,beat){
  const v=SND.voices.get(e.hex),I=v?BAND.INST[v.inst]:BAND.INST.epiano,ch=chordTones();
  if(e.k==="zone"){KIT.swell(c,out,t,beat*3,.04);SND.lead=e.hex;SND.leadUntil=Date.now()+40000}
  else if(e.k==="over"){// vrchol: sólista o oktávu vyššie a stúpajúci akord zvonkohry (bez skoku tóniny)
    SND.lift=12;SND.liftUntil=Date.now()+30000;[0,1,2,0].forEach((k,i)=>INSTR.bell(c,out,t+i*beat/2,fitRange(scaleMidi(ch[k]+(i===3?7:0),79),74,93),.05,(i-1.5)*.3))}
  else if(e.k==="gone"&&v){// motív doznie ozvenou: tri klesajúce tóny akordu
    [2,1,0].forEach((k,i)=>INSTR[v.inst==="drum"?"marimba":v.inst](c,SND.echo||out,t+i*beat,fitRange(scaleMidi(ch[k],I.lo+12),I.lo,I.hi),.035*(1-i*.25),v.pan,beat*.9))}
}
// sleduje zmeny na oblohe raz za sekundu
function bandWatch(){
  const now=new Map((S.list||[]).filter(a=>a.el!=null&&a.el>0).map(a=>[a.hex,a.el]));
  for(const [hex,el] of now){const p=SND.prev.get(hex);
    if(p!=null&&p<10&&el>=10)SND.events.push({k:"zone",hex});
    if(p!=null&&p<75&&el>=75)SND.events.push({k:"over",hex})}
  for(const [hex] of SND.prev)if(!now.has(hex)){SND.events.push({k:"gone",hex});setTimeout(()=>SND.voices.delete(hex),4000)}
  SND.prev=now;
}
/* ---------- štart, plánovač, stop ---------- */
function sndStart(){
  const ctx=SND.ctx=new (window.AudioContext||window.webkitAudioContext)();unlockAudio(ctx);
  const master=SND.master=ctx.createGain();master.gain.value=0;master.gain.linearRampToValueAtTime(.9,ctx.currentTime+2.5);
  const comp=ctx.createDynamicsCompressor();comp.threshold.value=-16;comp.ratio.value=3.5;const tone=ctx.createBiquadFilter();tone.type="lowpass";tone.frequency.value=8500;master.connect(tone).connect(comp).connect(ctx.destination);
  const dry=ctx.createGain();dry.connect(master);
  const rv=ctx.createConvolver();rv.buffer=MUS.impulse(ctx);const wet=SND.rev=ctx.createGain();wet.gain.value=.36;dry.connect(rv);rv.connect(wet).connect(master);
  const dl=ctx.createDelay(2),fb=ctx.createGain(),lp=ctx.createBiquadFilter(),dg=ctx.createGain();lp.type="lowpass";lp.frequency.value=2200;fb.gain.value=.45;dg.gain.value=.35;
  const echo=SND.echo=ctx.createGain();echo.connect(dl);dl.connect(lp).connect(fb).connect(dl);lp.connect(dg).connect(dry);echo.connect(dry);
  SND.fx={in:dry};
  try{SND.dest=ctx.createMediaStreamDestination();comp.connect(SND.dest)}catch(e){SND.dest=null}
  SND.voices=new Map();SND.prev=new Map();SND.events=[];SND.lift=0;
  bandConduct();dl.delayTime.value=60/SND.bpm*.75;
  SND.step=0;SND.next=ctx.currentTime+.2;SND.on=true;
  SND.sched=setInterval(sndSched,100);sndUpdate();SND.timer=setInterval(sndUpdate,1000);
}
function sndSched(){
  const c=SND.ctx;if(!c||document.hidden)return;
  if(SND.next<c.currentTime-.5)SND.next=c.currentTime+.05;
  while(SND.next<c.currentTime+.5){try{bandStep(c,SND.next)}catch(e){console.error(e)}SND.step++;SND.next+=60/SND.bpm/2}
}
document.addEventListener("visibilitychange",()=>{if(!document.hidden&&SND.ctx&&SND.ctx.state!=="running")try{unlockAudio(SND.ctx)}catch(e){}});
function sndStop(){
  if(!SND.ctx)return;const c=SND.ctx;if(SND.rec&&SND.rec.state==="recording")SND.rec.stop();
  SND.master.gain.cancelScheduledValues(c.currentTime);SND.master.gain.setValueAtTime(SND.master.gain.value,c.currentTime);SND.master.gain.linearRampToValueAtTime(0,c.currentTime+1.2);
  clearInterval(SND.sched);clearInterval(SND.timer);
  setTimeout(()=>{try{c.close()}catch(e){}releaseAudio()},1500);SND.ctx=null;SND.on=false;$("sndNow").hidden=true;
}
/* ---------- panel „Práve hrá“ ---------- */
function sndUpdate(){
  if(!SND.ctx)return;bandWatch();
  const pl=bandPlanes(),n=pl.length,word=n===1?"hudobník":n<5?"hudobníci":"hudobníkov";
  $("b-sound").textContent=n?`🎵 Hrá ${n} ${word} · stop`:"🎵 Obloha hrá ticho · stop";
  $("sndNow").hidden=false;
  $("sndMood").textContent=`Nálada: ${BAND.MOOD[SND.mood]} · tempo ${SND.bpm}${SND.lift?" · vrchol skladby ✨":""}`;
  $("sndBand").innerHTML=n?pl.slice(0,6).map((v,i)=>{const a=v.a,I=BAND.INST[v.inst];
    const who=[a.call&&!a.priv?String(a.call).trim():"",typeof airlineOf==="function"?airlineOf(a):"",typeof typeShown==="function"?typeShown(a,S.meta&&S.meta.get(a.hex)):a.type||""].filter(Boolean).slice(0,2).join(" · ");
    return `<li${i===0?' class="lead"':""}><span aria-hidden="true">${I.i}</span><b>${esc(I.n)}</b><small>${esc(who||"lietadlo")}${i===0?" · sólo":""}</small></li>`}).join(""):
    '<li><span aria-hidden="true">🌬️</span><b>vietor a zvonček</b><small>Na oblohe je ticho – čaká sa na prvé lietadlo</small></li>';
}
/* ---------- nahrať skladbu (60 s) ---------- */
function sndRecord(){
  const b=$("b-sndRec");
  if(SND.rec&&SND.rec.state==="recording"){SND.rec.stop();return}
  if(!SND.ctx||!SND.dest||typeof MediaRecorder==="undefined"){toast("Nahrávanie tu nejde","Tento prehliadač nevie nahrať zvuk z appky");return}
  const type=["audio/mp4","audio/webm;codecs=opus","audio/webm"].find(x=>MediaRecorder.isTypeSupported&&MediaRecorder.isTypeSupported(x))||"";
  let rec;try{rec=new MediaRecorder(SND.dest.stream,type?{mimeType:type}:undefined)}catch(e){toast("Nahrávanie tu nejde","Tento prehliadač nevie nahrať zvuk z appky");return}
  const parts=[],t0=Date.now(),n=bandPlanes().length,place=S.pos&&typeof townOf==="function"?townOf(S.pos):"",hm=new Date().toLocaleTimeString("sk-SK",{hour:"2-digit",minute:"2-digit"});
  rec.ondataavailable=e=>{if(e.data&&e.data.size)parts.push(e.data)};
  rec.onstop=()=>{clearInterval(SND.recT);b.textContent="⏺ Nahrať skladbu (60 s)";b.classList.remove("on");
    if(!parts.length)return;const blob=new Blob(parts,{type:rec.mimeType||type||"audio/webm"}),ext=/mp4/.test(blob.type)?"m4a":"webm";
    const title=`Obloha${place?" nad "+place:""} · ${hm} · ${n} ${n===1?"lietadlo":n<5?"lietadlá":"lietadiel"}`;
    const slug=(place||"obloha").normalize("NFD").replace(/[̀-ͯ]/g,"").toLowerCase().replace(/[^a-z0-9]+/g,"-");
    if(typeof shareBlob==="function")shareBlob(blob,`obloha-${slug}-${hm.replace(":","")}.${ext}`,title+" 🎵 Čo to letí?");};
  rec.start(1000);SND.rec=rec;b.classList.add("on");
  SND.recT=setInterval(()=>{const s=Math.round((Date.now()-t0)/1000);b.textContent=`● Nahrávam ${Math.floor(s/60)}:${String(s%60).padStart(2,"0")} · ukončiť`;if(s>=60)rec.stop()},500);
  haptic(12);
}
/* ============ 🔔 Zvuky appky: jedna rodina tónov ============
   Všetky krátke zvuky sú z jednej päťtónovej stupnice (D dur pentatonika), mäkké „kalimba / sklenená marimba“.
   Nikdy nepípajú pílou ani štvorcom, nič netrvá dlho, vzácnejšie veci znejú bohatšie.
   Rešpektujú tichý režim iPhonu (typ „ambient“) a dajú sa vypnúť v nastaveniach („Zvuky appky“). */
const SFX={
  ctx:null,
  on(){return LS.get("ctl_sfx",true)!==false&&!document.hidden},
  ac(){
    if(SND.on&&SND.ctx)return SND.ctx;   // keď hrá kapela, zvuky idú do toho istého zvuku (bez prerušenia hudby)
    try{if(!SFX.ctx){SFX.ctx=new (window.AudioContext||window.webkitAudioContext)();try{if(navigator.audioSession&&!SND.on)navigator.audioSession.type="ambient"}catch(e){}}
      if(SFX.ctx.state==="suspended")SFX.ctx.resume();return SFX.ctx}catch(e){return null}
  },
  vol(){return SND.night?.7:1},
  // jeden tón: kal = kalimba, mar = sklenená marimba, bell = zvonček
  tone(m,at=0,{k="kal",v=.06,pan=0}={}){
    const c=SFX.ac();if(!c)return;const t=c.currentTime+.01+at,f=mtof(m),g=c.createGain(),V=v*SFX.vol();
    const parts=k==="bell"?[[1,1,1.6],[2,.25,.5],[4,.06,.25]]:k==="mar"?[[1,1,.55],[4,.22,.09],[10,.04,.03]]:[[1,1,.4],[3,.16,.08],[5.4,.05,.04]];
    g.gain.value=1;panTo(c,g,pan,c===SND.ctx&&SND.fx?SND.master:c.destination);
    parts.forEach(([r,a,d])=>{const o=c.createOscillator(),og=c.createGain();o.frequency.value=f*r;og.gain.setValueAtTime(0,t);og.gain.linearRampToValueAtTime(a*V,t+.004);og.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(og).connect(g);o.start(t);o.stop(t+d+.05)});
  },
  // nádych vzduchu (mávnutie)
  air(up=true,at=0,v=.05){const c=SFX.ac();if(!c)return;const t=c.currentTime+.01+at,n=c.createBufferSource(),bp=c.createBiquadFilter(),g=c.createGain();
    n.buffer=noiseBuf(c);bp.type="bandpass";bp.Q.value=1.2;bp.frequency.setValueAtTime(up?500:2400,t);bp.frequency.exponentialRampToValueAtTime(up?2600:500,t+.32);
    g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v*SFX.vol(),t+.08);g.gain.exponentialRampToValueAtTime(.0001,t+.38);n.connect(bp).connect(g).connect(c===SND.ctx&&SND.master?SND.master:c.destination);n.start(t,Math.random()*.5);n.stop(t+.42)},
  seq(ms,step=.075,opt={}){ms.forEach((m,i)=>SFX.tone(m,i*step,opt))},
  play(name,arg){if(!SFX.on())return;try{SFX.lib[name]&&SFX.lib[name](arg)}catch(e){}},
  lib:{
    tap(){SFX.tone(93,0,{v:.018})},                                          // výber lietadla – ledva počuteľné ťuknutie
    near(){SFX.seq([78,81],.12,{k:"bell",v:.035})},                         // lietadlo sa blíži k zóne
    ready(){SFX.seq([81,86],.09,{v:.06})},                                    // dá sa mávať
    lock(){SFX.air(true,0,.02);SFX.tone(81,0,{v:.05});SFX.tone(86,.0,{v:.04})},// Sky-Lock zameraný
    wave(){SFX.air(true,0,.05);SFX.tone(86,.07,{v:.04})},                     // ťuk na Mávni
    done(){SFX.seq([78,81,86],.07,{v:.055})},                                 // mávnutie zapísané
    soft(){SFX.seq([81,78],.11,{k:"mar",v:.04})},                             // nezapočítané / skús znova – bez „chybového“ bzučania
    right(){SFX.seq([88,93],.1,{v:.07});SFX.tone(98,.2,{k:"bell",v:.03})},    // tip trafený
    wrong(){SFX.seq([76,74],.12,{k:"mar",v:.04})},                            // tip vedľa – vľúdne
    soon(){SFX.seq([81,86,90],.14,{k:"bell",v:.04})},                         // o minútu nad tebou
    // odmena podľa vzácnosti: bežná 3 tóny … legendárna malá fanfára s trblietkou
    reward(r){
      const R={c:[74,78,81],u:[74,78,81,86],r:[74,78,81,86,88],e:[74,78,81,86,90],l:[74,81,86,90,93]}[r]||[74,78,81];
      SFX.seq(R,r==="l"?.11:.08,{k:"mar",v:.065});
      if(r!=="c")SFX.tone(98,R.length*.08+.05,{k:"bell",v:.035});
      if(r==="e"||r==="l"){[62,66,69].forEach((m,i)=>SFX.tone(m,.02+i*.01,{k:"bell",v:.03}));[105,102,98,93,90].forEach((m,i)=>SFX.tone(m,.6+i*.05,{k:"bell",v:.018}))}
    },
    // znova ten istý stroj: jeho vlastný motív (ten istý, ktorý hrá v kapele)
    hello(hex){const h=hexN(hex||"x"),P=[74,76,78,81,83,86,88,90];SFX.seq([0,1,2,3].map(i=>P[(h>>>(i*3))%8]),.1,{v:.055})}
  }
};
// staré volania appky prechádzajú cez jednu rodinu zvukov
ping=function(r){SFX.play("reward",r||"c")};
/* hudba do auto-videa: rovnaká harmónia, k tomu jemný beat (dá sa vyrenderovať aj offline) */
function musicBed(ctx,dest,t0,dur){
  const bpm=100,beat=60/bpm,fx=MUS.fx(ctx,dest);fx.delay.delayTime.value=beat*.75;
  const beats=Math.ceil(dur/beat);
  for(let i=0;i<beats;i++){const t=t0+i*beat,ci=Math.floor(i/4)%4;
    if(i%4===0)MUS.strum(ctx,fx.in,t,ci,.05);
    if(i%2===0)MUS.bass(ctx,dest,t,ci,.45,.14);
    // kick
    if(i%2===0||i%8===7){const k=ctx.createOscillator(),kg=ctx.createGain();k.frequency.setValueAtTime(110,t);k.frequency.exponentialRampToValueAtTime(42,t+.18);kg.gain.setValueAtTime(.55,t);kg.gain.exponentialRampToValueAtTime(.001,t+.35);k.connect(kg).connect(dest);k.start(t);k.stop(t+.4)}
    // rimshot / hat
    const n=ctx.createBufferSource(),b=ctx.createBuffer(1,ctx.sampleRate*.04|0,ctx.sampleRate),d=b.getChannelData(0);for(let j=0;j<d.length;j++)d[j]=(Math.random()*2-1)*Math.pow(1-j/d.length,2);
    n.buffer=b;const hp=ctx.createBiquadFilter();hp.type="highpass";hp.frequency.value=i%2?7000:9000;const hg=ctx.createGain();hg.gain.value=i%2?.12:.05;n.connect(hp).connect(hg).connect(dest);n.start(t+beat/2);
    // arpeggio z tónov akordu
    [0,.5].forEach((h,k)=>{const idx=[0,2,4,1,3,5,2,4][(i*2+k)%8];MUS.pluck(ctx,fx.in,t+h*beat,MUS.tone(ci,idx+2),.07,(k?.3:-.3),i%8===0&&!k)});
  }
  // „whoosh“ preletu v strede videa
  const w=ctx.createBufferSource(),wb=ctx.createBuffer(1,ctx.sampleRate*3,ctx.sampleRate),wd=wb.getChannelData(0);for(let j=0;j<wd.length;j++)wd[j]=(Math.random()*2-1)*Math.sin(Math.PI*j/wd.length);
  w.buffer=wb;const bp=ctx.createBiquadFilter();bp.type="bandpass";bp.Q.value=.7;bp.frequency.setValueAtTime(250,t0+3);bp.frequency.exponentialRampToValueAtTime(2200,t0+6);const wg=ctx.createGain();wg.gain.value=.18;w.connect(bp).connect(wg).connect(fx.in);w.start(t0+3);
}
$("b-sound").onclick=()=>{haptic(8);if(SND.on){sndStop();$("b-sound").textContent="🎵 Počúvaj oblohu"}else{sndStart();toast("🎵 Obloha hrá","Každé lietadlo je hudobník. Najlepšie v slúchadlách 🎧")}};
$("b-sndRec").onclick=sndRecord;
