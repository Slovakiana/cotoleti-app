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
  MODES:{ionian:[0,2,4,5,7,9,11],lydian:[0,2,4,6,7,9,11],mixolydian:[0,2,4,5,7,9,10],dorian:[0,2,3,5,7,9,10],aeolian:[0,2,3,5,7,8,10]},
  MOOD:{lydian:"svetlá – lietadlá stúpajú",ionian:"jasná",mixolydian:"vznášajúca sa – cestovná výška",dorian:"mäkká – lietadlá klesajú na pristátie",aeolian:"nočná"},
  // progresie ako stupne stupnice (akordy sa skladajú z tónov aktuálnej stupnice → nikdy nič neladí)
  PROG:[[0,5,3,4],[0,3,5,4],[5,3,0,4],[0,2,3,3],[1,4,0,5],[0,4,5,3],[3,4,2,5],[0,3,0,4],[5,4,3,4],[0,1,3,4]],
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
  step:0,next:0,bpm:84,mode:"ionian",root:2,shift:0,shiftUntil:0,prog:BAND.PROG[0],layer:0,
  prev:new Map(),lead:null,leadUntil:0,events:[],voices:new Map(),night:false};
const mtof=m=>440*Math.pow(2,(m-69)/12);

/* ---------- syntéza nástrojov (bez nahrávok, všetko v telefóne) ---------- */
function envG(c,t,a,peak,d,sus=0){const g=c.createGain();g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(peak,t+a);g.gain.exponentialRampToValueAtTime(Math.max(.0004,peak*sus||.0004),t+a+d);return g}
function panTo(c,node,pan,dest){if(c.createStereoPanner&&pan){const p=c.createStereoPanner();p.pan.value=Math.max(-1,Math.min(1,pan));node.connect(p).connect(dest)}else node.connect(dest)}
const INSTR={
  // FM „Rhodes“: nosná + modulátor 1:1, index klesá
  epiano(c,d,t,m,v,pan,len){const f=mtof(m),car=c.createOscillator(),mod=c.createOscillator(),mi=c.createGain(),g=envG(c,t,.005,v,Math.max(.6,len*1.6));
    car.frequency.value=f;mod.frequency.value=f;mi.gain.setValueAtTime(f*1.1,t);mi.gain.exponentialRampToValueAtTime(f*.05,t+.5);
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
  // zvonkohra: neharmonické FM
  bell(c,d,t,m,v,pan){const f=mtof(m),car=c.createOscillator(),mod=c.createOscillator(),mi=c.createGain(),g=envG(c,t,.002,v,2.6);
    car.frequency.value=f;mod.frequency.value=f*3.5;mi.gain.setValueAtTime(f*2.2,t);mi.gain.exponentialRampToValueAtTime(f*.05,t+1.8);
    mod.connect(mi).connect(car.frequency);car.connect(g);panTo(c,g,pan,d);car.start(t);mod.start(t);car.stop(t+2.8);mod.stop(t+2.8)},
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
const scaleMidi=(deg,base)=>{const sc=BAND.MODES[SND.mode],n=sc.length,o=Math.floor(deg/n);return base+SND.root+SND.shift+sc[((deg%n)+n)%n]+12*o};
const fitRange=(m,lo,hi)=>{while(m<lo)m+=12;while(m>hi)m-=12;return m};
function bandPlanes(){
  return (S.list||[]).filter(a=>a.el!=null&&a.el>0&&!a.ground).sort((x,y)=>y.el-x.el).slice(0,10).map(a=>{
    const v=SND.voices.get(a.hex)||{hex:a.hex,n:0,motif:null};
    const h=hexN(a.hex),inst=BAND.inst(a);
    // vlastný motív z kódu lietadla – to isté lietadlo zahrá vždy tú istú melódiu
    if(!v.motif){const steps=[0,1,2,-1,3,-2,4,2];v.motif=Array.from({length:5},(_,i)=>steps[(h>>>(i*3))%8]);v.rot=h%3}
    Object.assign(v,{a,inst,el:a.el,alt:a.alt||0,spd:a.spd||0,vr:a.vr||0,
      pan:Math.sin(rad(((a.bear-(S.heading||0))%360+540)%360-180)),
      dens:a.spd>800?6:a.spd>500?4:a.spd>250?3:a.spd>0?2:2});
    SND.voices.set(a.hex,v);return v;
  });
}
// na začiatku každej frázy (8 taktov) obloha prediriguje skladbu
function bandConduct(){
  const pl=bandPlanes(),n=pl.length,now=Date.now();
  const sun=typeof SPACE!=="undefined"&&S.pos?SPACE.sunAlt():10;SND.night=sun<-6;
  const spd=n?pl.reduce((s,v)=>s+(v.spd||0),0)/n:0;
  SND.bpm=Math.round(Math.max(62,Math.min(108,(n?64+(spd-250)/650*44:66)*(SND.night?.88:1))));
  const up=pl.filter(v=>v.vr>400).length,down=pl.filter(v=>v.vr<-400).length;
  SND.mode=SND.night?(down>up?"aeolian":"dorian"):up>down&&up>0?"lydian":down>up?"dorian":n>=3?"mixolydian":"ionian";
  // tónina dňa: každý deň a každé miesto inak
  const day=Math.floor(now/864e5),place=S.pos?Math.round(S.pos.lat*10)+Math.round(S.pos.lon*10):0;
  SND.root=((day*7+place)%12+12)%12;if(SND.root>6)SND.root-=12;
  if(now>SND.shiftUntil)SND.shift=0;
  // progresia zo „zloženia oblohy“ – iné lietadlá = iná postupnosť akordov
  const sig=pl.reduce((s,v)=>s+hexN(v.hex),0)+n*13;
  SND.prog=BAND.PROG[sig%BAND.PROG.length];
  SND.layer=n===0?0:n<=2?1:n<=5?2:3;
  if(SND.rev)SND.rev.gain.setTargetAtTime(SND.night?.7:.42,SND.ctx.currentTime,1.5);
}
function chordDeg(){const bar=Math.floor(SND.step/8);return SND.prog[Math.floor(bar/2)%4]}
function chordTones(){const r=chordDeg();return [r,r+2,r+4,r+6]}
function nearestChordDeg(deg){const ct=chordTones();let best=deg,bd=99;for(const c of ct)for(const o of [-7,0,7]){const d=Math.abs(c+o-deg);if(d<bd){bd=d;best=c+o}}return best}

/* ---------- jedna osmina ---------- */
function bandStep(c,t){
  const st=SND.step%8,bar=Math.floor(SND.step/8),pl=bandPlanes(),beat=60/SND.bpm,len8=beat/2,lay=SND.layer,out=SND.fx.in;
  if(SND.step%64===0)bandConduct();
  // vietor: vždy jemne, v tichu výraznejšie
  if(lay<=1&&st===0&&bar%2===0)KIT.swell(c,out,t,beat*6,lay===0?.035:.012);
  // podklad akordu pri zmene akordu
  if(st===0&&bar%2===0){const ct=chordTones();const g=lay===0?.035:.028;
    ct.forEach((d,i)=>INSTR.cello(c,out,t+i*.04,fitRange(scaleMidi(d,48),48,67),g*(i?0.7:1),(i-1.5)*.3,beat*7.2))}
  // ticho na oblohe: občas vzdialený zvonček
  if(lay===0&&st===4&&bar%4===1)INSTR.bell(c,out,t,fitRange(scaleMidi(chordDeg()+4,72),72,90),.05,0);
  // basa
  if(lay>=2){const r=chordDeg();
    if(st===0)INSTR.cello(c,out,t,fitRange(scaleMidi(r,36),31,48),.16,0,beat*1.6);
    if(st===4)INSTR.cello(c,out,t,fitRange(scaleMidi(r+4,36),31,50),.12,0,beat*.9);
    if(lay>=3&&st===7)INSTR.cello(c,out,t,fitRange(scaleMidi(r+1,36),31,50),.09,0,len8)}
  // arpeggio
  if(lay>=2&&pl.length>=4){const ct=chordTones(),d=ct[(st+bar)%4];INSTR.marimba(c,out,t,fitRange(scaleMidi(d,72),67,86),.03,st%2?.35:-.35)}
  // rytmus pri plnej kapele
  if(lay>=3){if(st===0||st===4||(st===7&&bar%4===3))KIT.kick(c,out,t,.42);if(st%2)KIT.hat(c,out,t+len8*.08,.022);if(st===2||st===6)KIT.brush(c,out,t,.045)}
  // hudobníci: hlavný (najvyššie na oblohe) hrá každý takt, ďalší traja striedavo, ostatní len občas
  const lead=SND.lead&&Date.now()<SND.leadUntil?pl.find(v=>v.hex===SND.lead)||pl[0]:pl[0];
  pl.forEach((v,rank)=>{
    const isLead=v===lead,turn=isLead||(rank<=3&&(bar+rank)%2===0)||(rank>3&&(bar+rank)%4===0);
    if(!turn)return;
    // rytmus z hustoty (rýchlosť) a z kódu lietadla
    const pri=[0,4,2,6,1,5,3,7],d=Math.min(8,v.dens+(isLead?1:0)),slots=pri.slice(0,d).map(x=>(x+v.rot)%8);
    if(!slots.includes(st))return;
    const I=BAND.INST[v.inst];
    // výška letu = poloha tónov; stúpanie = melódia ide hore
    const base=v.inst==="drum"?40:Math.round(I.lo+(I.hi-I.lo-12)*Math.min(1,v.alt/12500));
    const contour=v.vr>400?Math.floor(v.n/2)%5:v.vr<-400?-(Math.floor(v.n/2)%5):0;
    let deg=chordDeg()+v.motif[v.n%v.motif.length]+contour;
    if(st===0||st===4)deg=nearestChordDeg(deg);
    const m=fitRange(scaleMidi(deg,base),I.lo,I.hi);
    const vol=(.025+Math.min(1,v.el/80)*.11)*(isLead?1.35:rank>3?.5:.8)*(v.inst==="cello"?.7:1);
    const noteLen=v.dens<=2?beat*1.8:v.dens<=3?beat:len8*1.1;
    INSTR[v.inst](c,out,t,m,vol,v.pan,noteLen);
    // vzácny hudobník má k tomu zvonkohru o oktávu vyššie
    if(isLead&&v.inst!=="bell"&&typeof rarity==="function"&&RORD[rarity(v.a)]>=1&&st===0)INSTR.bell(c,out,t,fitRange(m+12,72,96),vol*.4,v.pan);
    v.n++;
  });
  // udalosti (vletenie do zóny, prelet nad hlavou, odlet)
  while(SND.events.length){const e=SND.events.shift();bandEvent(c,out,t,e,beat)}
}
function bandEvent(c,out,t,e,beat){
  const v=SND.voices.get(e.hex),I=v?BAND.INST[v.inst]:BAND.INST.epiano;
  if(e.k==="zone"){KIT.swell(c,out,t,beat*4,.1);SND.lead=e.hex;SND.leadUntil=Date.now()+40000}
  else if(e.k==="over"){// vrchol skladby: posun o celý tón vyššie a zvonkový akord
    SND.shift=2;SND.shiftUntil=Date.now()+60000;chordTones().forEach((d,i)=>INSTR.bell(c,out,t+i*.07,fitRange(scaleMidi(d,79),72,96),.06,(i-1.5)*.4));
    if(SND.layer>=2){for(let i=0;i<4;i++)KIT.kick(c,out,t+i*beat/4,.25+i*.05)}}
  else if(e.k==="gone"&&v){// motív doznie ozvenou
    [0,1,2].forEach(i=>INSTR[v.inst==="drum"?"marimba":v.inst](c,SND.echo||out,t+i*beat*.75,fitRange(scaleMidi(chordDeg()+v.motif[i]-i,I.lo+12),I.lo,I.hi),.04*(1-i*.25),v.pan,beat*.6))}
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
  const comp=ctx.createDynamicsCompressor();comp.threshold.value=-16;comp.ratio.value=3.5;master.connect(comp).connect(ctx.destination);
  const dry=ctx.createGain();dry.connect(master);
  const rv=ctx.createConvolver();rv.buffer=MUS.impulse(ctx);const wet=SND.rev=ctx.createGain();wet.gain.value=.42;dry.connect(rv);rv.connect(wet).connect(master);
  const dl=ctx.createDelay(2),fb=ctx.createGain(),lp=ctx.createBiquadFilter(),dg=ctx.createGain();lp.type="lowpass";lp.frequency.value=2200;fb.gain.value=.45;dg.gain.value=.35;
  const echo=SND.echo=ctx.createGain();echo.connect(dl);dl.connect(lp).connect(fb).connect(dl);lp.connect(dg).connect(dry);echo.connect(dry);
  SND.fx={in:dry};
  try{SND.dest=ctx.createMediaStreamDestination();comp.connect(SND.dest)}catch(e){SND.dest=null}
  SND.voices=new Map();SND.prev=new Map();SND.events=[];SND.shift=0;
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
  $("sndMood").textContent=`Nálada: ${BAND.MOOD[SND.mode]} · tempo ${SND.bpm}${SND.shift?" · vrchol skladby ✨":""}`;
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
