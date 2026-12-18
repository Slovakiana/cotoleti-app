"use strict";
/* ============ štart ============ */
// ⚡ posledná známa obloha (max. 3 min) – kým prídu čerstvé dáta, radar nie je prázdny
{const lk=LS.get("ctl_lastSky",null),p0=LS.get("ctl_pos",null);if(lk&&Array.isArray(lk.raw)&&Date.now()-lk.t>=0&&Date.now()-lk.t<RADAR_PREVIEW_AGE&&p0&&lk.p&&radarPositionKey({lat:lk.p[0],lon:lk.p[1]})===radarPositionKey(p0)){S.raw=lk.raw;S.rawT=lk.t;S.skyPosition=radarPositionKey({lat:lk.p[0],lon:lk.p[1]});S.lastKnown=true}}
// zbierka sa vykreslí, až keď je chvíľa (pri veľkej zbierke to inak brzdí štart)
applyTexts();syncToggles();showPos();if(S.view==="col")renderCol();renderHeroStatic(null);renderDaily();checkDuelLink();installHint();
setTimeout(checkAch,4000);
window.__ctlBooted=1;boot();if(S.lastKnown)setTimeout(()=>{if(S.lastKnown)setStatus(staleSkyLabel(),false)},50);
setInterval(()=>{if(!document.hidden&&S.raw.length)tick(false)},1000);
radarSchedule(RADAR_POLL);
document.addEventListener("visibilitychange",()=>{if(!document.hidden){radarResume();renderDaily()}});
window.addEventListener?.("online",radarResume);
try{speechSynthesis.getVoices()}catch(e){}
// Pri skrytej appke neprepočítavaj počasie ani satelity; po návrate sa cyklus obnoví.
setInterval(()=>{if(document.hidden||S.view!=="now"||!S.pos)return;loadWx();if(Date.now()>(S.spNext||0)){S.spNext=Date.now()+60000;SPACE.init()}},5000);
// počítadlá používania funkcií (anonymné denné súčty, pozri useMark v ui.js)
for(const [fn,k] of [["openAR","ar"],["sndStart","sound"],["sndRecord","record"],["doWave","wave"],["shareBlob","share"],["openCard","card"],["trStart","track"],["giftMake","gift"],["openWrapped","wrapped"],["openPassSheet","pass"],["openLogEntry","entry"],["logShareTrip","tripshare"]]){
  const f=window[fn];if(typeof f==="function")window[fn]=function(...a){useMark(k);return f.apply(this,a)};
}
// v228: čas od otvorenia stránky po spustenie appky (meria sa len pásmo, pozri useMark)
var BOOT_MS=typeof performance!=="undefined"?Math.round(performance.now()):null;
