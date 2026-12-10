"use strict";

(function(root,factory){
  const model=factory();
  if(typeof module==="object"&&module.exports)module.exports=model;
  else root.JournalModel=model;
})(typeof globalThis==="object"?globalThis:this,function(){
  const GAP_MS=2*60*60*1000;
  const dayKey=new Intl.DateTimeFormat("en-CA",{timeZone:"Europe/Bratislava",year:"numeric",month:"2-digit",day:"2-digit"});
  function spansDays(start,end){return Number.isFinite(start)&&Number.isFinite(end)&&Math.abs(start)<=8.64e15&&Math.abs(end)<=8.64e15&&dayKey.format(start)!==dayKey.format(end)}
  const searchKey=s=>String(s??"").normalize("NFD").replace(/\p{M}/gu,"").toLowerCase().replace(/[^\p{L}\p{N}]+/gu," ").trim();
  function matchesSearch(query,fields){
    const words=searchKey(query).split(" ").filter(Boolean);
    if(!words.length)return true;
    const tokens=fields.filter(Boolean).flatMap(f=>{const key=searchKey(f);return [key,key.replaceAll(" ","")]});
    return words.every(w=>tokens.some(token=>token.includes(w)));
  }
  const FIELDS=["t","ty","reg","town","alt","el","spd","fm","rx","mil","call","al","an","dest","ap","oa","dc","oc","dlat","dlon"];
  const validTime=t=>Number.isSafeInteger(t)&&t>0&&t<=8640000000000000;
  function ownFields(record){
    return Object.fromEntries(FIELDS.filter(k=>Object.prototype.hasOwnProperty.call(record,k)).map(k=>[k,record[k]]));
  }
  function entries(catches){
    const out=[];
    for(const [hex,first] of Object.entries(catches||{})){
      if(!first||!validTime(first.t))continue;
      const saved=Array.isArray(first.re)?first.re.filter(r=>r&&validTime(r.t)&&r.t>first.t).sort((a,b)=>a.t-b.t):[];
      const n=1+saved.length;
      out.push({...ownFields(first),hex,key:hex+":0",n,nth:1});
      const seen=new Map();
      for(const [i,r] of saved.entries()){
        const occurrence=(seen.get(r.t)||0)+1;
        seen.set(r.t,occurrence);
        // Only airframe identity is stable across independent flights.
        // Old repeat records have no route/airline/callsign and stay that way.
        const key=hex+":r:"+r.t+(occurrence>1?":"+occurrence:"");
        out.push({ty:first.ty,reg:first.reg,...ownFields(r),hex,key,n,nth:i+2});
      }
    }
    return out.sort((a,b)=>a.t-b.t);
  }
  function groupTrips(list,gapMs=GAP_MS){
    const trips=[];
    let current=null;
    for(const entry of [...list].sort((a,b)=>a.t-b.t)){
      if(!current||entry.t-current.end>gapMs||(entry.town&&current.town&&entry.town!==current.town)){
        current={id:entry.key||String(entry.t),start:entry.t,end:entry.t,town:entry.town||"",items:[]};
        trips.push(current);
      }
      current.items.push(entry);
      current.end=entry.t;
      if(!current.town&&entry.town)current.town=entry.town;
    }
    for(const trip of trips){trip.items.reverse();trip.total=trip.items.length}
    return trips.reverse();
  }
  function filterTrips(trips,predicate){
    return trips.map(trip=>({...trip,total:trip.total??trip.items.length,items:trip.items.filter(predicate)}))
      .filter(trip=>trip.items.length);
  }
  function validCoordinates(point){
    return Array.isArray(point)&&Number.isFinite(point[0])&&Number.isFinite(point[1])
      &&Math.abs(point[0])<=90&&Math.abs(point[1])<=180;
  }
  function townCoordinates(name,towns){
    if(!name||!Array.isArray(towns))return null;
    const town=towns.find(row=>Array.isArray(row)&&row[0]===name);
    const point=town?[town[1],town[2]]:null;
    return validCoordinates(point)?point:null;
  }
  function distanceKm(a,b){
    if(!validCoordinates(a)||!validCoordinates(b))return null;
    const r=Math.PI/180,dl=(b[0]-a[0])*r,dn=(b[1]-a[1])*r;
    const h=Math.sin(dl/2)**2+Math.cos(a[0]*r)*Math.cos(b[0]*r)*Math.sin(dn/2)**2;
    return 2*6371*Math.asin(Math.sqrt(Math.max(0,Math.min(1,h))));
  }
  function distanceToDestination(entry,towns){
    const km=distanceKm(townCoordinates(entry?.town,towns),[entry?.dlat,entry?.dlon]);
    return km===null?null:Math.round(km);
  }
  return {GAP_MS,spansDays,matchesSearch,entries,groupTrips,filterTrips,validCoordinates,townCoordinates,distanceKm,distanceToDestination};
});
