"use strict";

/* Dobrovoľný čas na pozorovanie; používa len dáta, ktoré Obloha už má.
   Časovač prekresľuje text, nikdy nezapína GPS, radar, zvuk ani upozornenia. */
(function(){
  const panel=$("shortObserve"),action=$("shortObserveAction"),time=$("shortObserveTime"),status=$("shortObserveStatus");
  const duration=120000;
  let ends=0,timer=0,result="",observed=false;
  function text(el,value){if(el.textContent!==value)el.textContent=value}
  function allowed(view){return view.feed==="live"&&view.mode!=="city"&&view.mode!=="gps"&&!S.manual}
  function state(){return radarViewState(S.top)}
  function visible(){return S.view==="now"&&!document.hidden&&LS.get("ctl_onb",0)&&!$("onb").offsetHeight}
  function finish(message){
    clearTimeout(timer);timer=0;ends=0;result=message;
  }
  function update(){
    if(!visible()){
      if(ends)finish("Pozorovanie sa prerušilo, keď Obloha nebola otvorená.");
      panel.hidden=true;
      return;
    }
    const view=state();
    if(ends&&!allowed(view))finish("Pozorovanie sa prerušilo. Radar momentálne nemá použiteľné živé dáta.");
    if(ends&&S.list.some(a=>!a.priv&&!a.santa&&!a.emg&&!isMil(a)&&firstWaveEligible(a)))observed=true;
    const remaining=ends?Math.max(0,Math.ceil((ends-performance.now())/1000)):0;
    if(ends&&!remaining){
      // P1: za dokončené pozorovanie malá odmena a splnená denná výzva
      COL.mi=(COL.mi|0)+5;LS.set("ctl_col",COL);
      if(typeof dailyComplete==="function")dailyComplete("observe");
      finish((observed?"Dve minúty sú za tebou. Na radare sa objavilo lietadlo v dosahu.":"Dve minúty sú za tebou. Tentoraz nič neletelo blízko.")+" Za trpezlivosť máš +5 míľ.");
    }
    const due=typeof DAILY!=="undefined"&&DAILY&&DAILY.ids?.includes("observe")&&!DAILY.done?.observe;
    const startable=allowed(view)&&(view.mode==="low"||view.mode==="quiet"||due);
    panel.hidden=!ends&&!startable&&!result;
    if(panel.hidden)return;
    text(action,ends?"Ukončiť pozorovanie":result?"Zavrieť pozorovanie":"Pozoruj 2 minúty");
    time.hidden=!ends;
    text(time,ends?Math.floor(remaining/60)+":"+String(remaining%60).padStart(2,"0"):"");
    text(status,ends?"Pozri na oblohu. Je v poriadku, ak nič neuvidíš.":result);
    clearTimeout(timer);
    if(ends)timer=setTimeout(update,Math.max(20,ends-performance.now()-(remaining-1)*1000));
  }
  action.addEventListener("click",()=>{
    if(ends||result){finish("");update();return}
    const view=state();
    const due=typeof DAILY!=="undefined"&&DAILY&&DAILY.ids?.includes("observe")&&!DAILY.done?.observe;
    if(visible()&&allowed(view)&&(view.mode==="low"||view.mode==="quiet"||due)){
      observed=false;ends=performance.now()+duration;
    }
    update();
  });
  HOOKS.live.push(update);
  HOOKS.view.push(update);
  document.addEventListener("visibilitychange",update);
  for(const event of ["online","offline"])window.addEventListener(event,update);
})();

/* Zbierku sumarizujeme po bratislavských kalendárnych týždňoch. Darované
   kópie ani samotné pozorovania sa nevydávajú za nové získané typy. */
function hangarWeekSlice(period,types=COL.types,observations=weekLog(period)){
  let newTypes=0;
  for(const [code,card] of Object.entries(types)){
    if(code!=="?"&&card?.n>0&&weekContains(period,card.fp?.t||card.first))newTypes++;
  }
  return {period,newTypes,observations:observations.length};
}
function renderHangarSkyWeek(){
  if(S.view!=="col")return;
  const panel=$("hangarSkyWeek");
  const current=hangarWeekSlice(weekBounds()),previous=!(current.newTypes||current.observations);
  const model=previous?hangarWeekSlice(weekBounds(Date.now(),true)):current;
  panel.hidden=!model.newTypes&&!model.observations;
  if(panel.hidden)return;
  $("hangarSkyWeekPeriod").textContent=(previous?"Minulý týždeň":"Tento týždeň")+" · "+model.period.label;
  const count=model.newTypes,obs=model.observations;
  const items=[];
  if(count)items.push(count+" "+pl(count,"nový typ","nové typy","nových typov")+" v zbierke");
  if(obs)items.push(obs+" "+pl(obs,"zaznamenané pozorovanie","zaznamenané pozorovania","zaznamenaných pozorovaní")+" radaru");
  $("hangarSkyWeekSummary").textContent=items.join(" · ");
}
HOOKS.view.push(renderHangarSkyWeek);
HOOKS.caught.push(renderHangarSkyWeek);
