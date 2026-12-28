"use strict";
/* ============ 👑 Šampión typu a ✈️ Letky aeroliniek (v240) ============
   Šampión: kto má na serveri najviac overených stretnutí s typom (aspoň 3). Koruna je živá, preto sa neukladá do zbierky.
   Letka: rôzne lietadlá jednej aerolinky (COL.cx). COL.flM = {WZZ:2} je počet udelených medailí. */
const FLEET_MEDALS=[[10,"🥉","Bronz",30],[25,"🥈","Striebro",60],[50,"🥇","Zlato",120],[100,"💎","Platina",200]];
const CHAMPS={j:null,t:0,busy:false,failed:false};
const champTop=k=>CHAMPS.j&&CHAMPS.j.tops[k]||null;
const champMine=k=>CHAMPS.j&&CHAMPS.j.mine[k]|0;
const champCrowns=()=>CHAMPS.j?Object.keys(CHAMPS.j.tops).filter(k=>CHAMPS.j.tops[k].me).sort((a,b)=>CHAMPS.j.tops[b].c-CHAMPS.j.tops[a].c):[];
async function champLoad(force){
  if(CHAMPS.busy||(!force&&Date.now()-CHAMPS.t<120e3)||typeof apiPost!=="function"||!SOC.api)return;
  CHAMPS.busy=true;
  try{const r=await apiPost("/api/champs",{}),j=await r.json();if(!r.ok||!j.tops||!j.mine)throw Error("champs");
    CHAMPS.j=j;CHAMPS.t=Date.now();CHAMPS.failed=false;if(champCrowns().length)grantAch("crown",{quiet:true})}catch(e){CHAMPS.failed=true}
  CHAMPS.busy=false;
  if(S.view==="col"&&hangarTab==="regs")regRender();
  if(S.view==="col"&&hangarTab==="career"&&typeof careerRender==="function")careerRender();
  if(S.view==="col"&&hangarTab==="cards"&&champCrowns().length)renderCards();
}
ACH.push({id:"crown",i:"👑",n:"Šampión typu",h:"Maj zo všetkých hráčov najviac overených stretnutí s jedným typom (aspoň 3)",c:()=>champCrowns().length>0});
function champFromWave(c){
  if(!c||!c.type)return;
  if(CHAMPS.j){CHAMPS.j.mine[c.type]=c.n;if(c.me)CHAMPS.j.tops[c.type]={n:"Ty",c:c.n,me:true}}CHAMPS.t=0;
  if(typeof WB==="undefined"||!WB)return;
  const name=catGuess(c.type).name;
  if(c.won){WB.items.push(["👑 Si šampión typu "+name+" · "+c.n+" "+pl(c.n,"stretnutie","stretnutia","stretnutí")]);grantAch("crown");confetti(120)}
  else if(!c.me&&c.n>1&&c.gap>0&&c.gap<=3)WB.items.push(["👑 Do koruny typu "+name+" ti "+pl(c.gap,"chýba 1 stretnutie","chýbajú "+c.gap+" stretnutia","chýba "+c.gap+" stretnutí")]);
}
// riadok v detaile kartičky
function champLine(k){
  const top=champTop(k),mine=champMine(k),min=CHAMPS.j&&CHAMPS.j.min||3;if(!CHAMPS.j)return "";
  const enc=n=>n+" "+pl(n,"stretnutie","stretnutia","stretnutí");
  if(!top)return "👑 Koruna je voľná: stačia "+min+" overené stretnutia"+(mine?" (máš "+mine+")":"");
  if(top.me)return "👑 <b>Si šampión tohto typu</b> · "+enc(top.c);
  const nick=typeof KID==="function"&&KID()?"Spotter":top.n,gap=top.c-mine+1;
  return "👑 Šampión: <b translate=\"no\">"+staffHTML(nick,top.adm)+"</b> · "+enc(top.c)+"<br>Ty máš "+mine+", na korunu ešte "+gap;
}
async function champCard(k){
  const put=()=>{const el=$("champStat");if(el&&cardK===k)el.innerHTML=champLine(k)};
  put();await champLoad();put();
}
// koruna na maľbe kartičky, kým ju hráč drží
function champCardStamp(code){
  if(!champTop(code)?.me)return "";
  return '<g data-card-crown transform="translate(56 126)"><circle r="25" fill="#0b1221" fill-opacity=".88" stroke="#ffcf67" stroke-width="2"/><path d="M-14 9 L-16 -8 L-7 0 L0 -12 L7 0 L16 -8 L14 9 Z" fill="#ffcf67"/></g>';
}

/* ---------- Letky ---------- */
const fleetMedal=n=>FLEET_MEDALS.filter(m=>n>=m[0]).length;
function fleetCounts(){const o={};for(const c of Object.values(COL.cx||{}))if(c&&c.t&&c.al)o[c.al]=(o[c.al]||0)+1;return o}
const fleetName=c=>AIRLINES[c]||c;
FLEET_MEDALS.forEach(([need,icon,name],i)=>ACH.push({id:"fleet"+(i+1),i:icon,n:"Letka · "+name,h:"Zamávaj "+need+" rôznym lietadlám jednej aerolinky",c:()=>Object.values(fleetCounts()).some(n=>n>=need)}));
function fleetRewards(){
  const first=!COL.flM,had=COL.flM=COL.flM||{},won=[];let pts=0;
  for(const [al,n] of Object.entries(fleetCounts())){const m=fleetMedal(n),h=had[al]|0;if(m<=h)continue;
    pts+=FLEET_MEDALS.slice(h,m).reduce((s,x)=>s+x[3],0);had[al]=m;won.push([al,m]);
    for(let i=h;i<m;i++)grantAch("fleet"+(i+1),{quiet:true})}
  if(!won.length){if(first)LS.set("ctl_col",COL);return}
  COL.pts+=pts;LS.set("ctl_col",COL);won.sort((a,b)=>b[1]-a[1]);
  const x=FLEET_MEDALS[won[0][1]-1];
  if(first)toast("✈️ Nové: Letky aeroliniek","Za lietadlá, ktoré už máš, získavaš "+won.length+" "+pl(won.length,"medailu","medaily","medailí")+" · +"+pts+" b","#ffcf4f");
  else{toast(x[1]+" Letka "+fleetName(won[0][0])+": "+x[2],x[0]+" rôznych lietadiel · +"+pts+" b","#ffcf4f");confetti(90)}
}
// blok na vrchu záložky Lietadlá
function crownsHTML(){
  if(!CHAMPS.j)return '<h3 class="regHead">👑 Moje koruny</h3><p class="lookSub">'+(CHAMPS.failed?"Koruny sa teraz nedajú načítať. Skús to o chvíľu.":"Načítavam koruny…")+"</p>";
  const own=champCrowns(),near=Object.keys(CHAMPS.j.mine).filter(k=>champTop(k)&&!champTop(k).me).map(k=>[k,champTop(k).c-champMine(k)+1]).sort((a,b)=>a[1]-b[1]).slice(0,3);
  const chip=(k,t)=>'<button type="button" class="regChip" data-crown-card="'+esc(k)+'">'+esc(catGuess(k).name)+" <b>"+t+"</b></button>";
  return '<h3 class="regHead">👑 Moje koruny · '+own.length+'</h3><p class="lookSub">Korunu typu má ten, kto má s ním najviac overených stretnutí. Ráta sa každé lietadlo raz za deň.</p>'+
    (own.length?'<div class="regChips">'+own.map(k=>chip(k,CHAMPS.j.tops[k].c+"×")).join("")+"</div>":"")+
    (near.length?'<p class="lookSub"><b>Najbližšie na dosah</b></p><div class="regChips">'+near.map(([k,g])=>chip(k,"ešte "+g)).join("")+"</div>":"");
}
function fleetBadge(n){
  const m=fleetMedal(n),next=FLEET_MEDALS[m],from=m?FLEET_MEDALS[m-1][0]:0;
  return {icon:m?FLEET_MEDALS[m-1][1]:"",bar:'<div class="recBar"><i style="width:'+(next?Math.max(4,Math.round((n-from)/(next[0]-from)*100)):100)+'%"></i></div>',txt:next?next[1]+" "+next[2]+" o "+(next[0]-n):"Všetky medaily letky máš"};
}
$("regAlbum").addEventListener("click",e=>{const b=e.target.closest("[data-crown-card]");if(b){openCard(b.dataset.crownCard);haptic(6)}});
HOOKS.caught.push(()=>setTimeout(fleetRewards,1500));
HOOKS.view.push(v=>{if(v==="col")champLoad()});
setTimeout(()=>{fleetRewards();champLoad()},11000);
