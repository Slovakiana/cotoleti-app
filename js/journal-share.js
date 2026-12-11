"use strict";

/* Obrázok na zdieľanie je lokálny a má vlastný dátový model.
   Kreslenie nikdy nedostane jednotlivé záznamy, polohu ani identitu stroja. */
const JournalShare=(()=>{
  const dayFormat=new Intl.DateTimeFormat("sk-SK",{
    day:"numeric",month:"long",year:"numeric",timeZone:"Europe/Bratislava"
  });
  const num=new Intl.NumberFormat("sk-SK");
  const plural=new Intl.PluralRules("sk-SK");
  let sheet=null,active=null;

  function model(trip){
    const t=trip?.start,items=trip?.items;
    if(typeof t!=="number"||!Number.isFinite(t)||Math.abs(t)>8.64e15||!Array.isArray(items)||!items.length)return null;
    const count=items.length;
    const end=trip?.end;
    const day=dayFormat.format(t);
    const last=Number.isFinite(end)&&Math.abs(end)<=8.64e15?dayFormat.format(end):day;
    return Object.freeze({
      day:last===day?day:day+" – "+last,count,
      label:({one:"stretnutie",few:"stretnutia",other:"stretnutí"})[plural.select(count)]??"stretnutí"
    });
  }

  function render(summary){
    const canvas=document.createElement("canvas");
    canvas.width=1080;canvas.height=900;
    const ctx=canvas.getContext("2d");if(!ctx)throw Error("canvas");
    const gradient=ctx.createLinearGradient(0,0,1080,900);
    gradient.addColorStop(0,"#101a32");gradient.addColorStop(1,"#122e3d");
    ctx.fillStyle=gradient;ctx.fillRect(0,0,1080,900);
    ctx.strokeStyle="#31586a";ctx.lineWidth=2;ctx.strokeRect(45,45,990,810);
    // Dekoratívny radar je geometrický vzor, nie mapa ani stopa letu.
    ctx.save();ctx.translate(850,570);ctx.strokeStyle="#32616e";ctx.lineWidth=3;
    for(const radius of [100,166,232,296]){ctx.beginPath();ctx.arc(0,0,radius,0,Math.PI*2);ctx.stroke()}
    ctx.beginPath();ctx.moveTo(-295,0);ctx.lineTo(185,0);ctx.moveTo(0,-296);ctx.lineTo(0,280);ctx.stroke();ctx.restore();
    ctx.fillStyle="#77f0d7";ctx.font="bold 44px system-ui, sans-serif";ctx.fillText("ČO TO LETÍ?",85,142,910);
    ctx.fillStyle="#fff";ctx.font="bold 72px system-ui, sans-serif";ctx.fillText("Moja výprava",84,260,906);
    ctx.fillStyle="#c6dce7";ctx.font="38px system-ui, sans-serif";ctx.fillText(summary.day,88,334,904);
    ctx.fillStyle="#77f0d7";ctx.font="bold 188px system-ui, sans-serif";ctx.fillText(num.format(summary.count),80,608,565);
    ctx.fillStyle="#fff";ctx.font="bold 49px system-ui, sans-serif";ctx.fillText(summary.label,88,674,565);
    ctx.fillStyle="#c6dce7";ctx.font="36px system-ui, sans-serif";ctx.fillText("cotoleti.app",88,807,900);
    return new Promise((resolve,reject)=>{
      canvas.toBlob(blob=>blob?.size&&blob.type==="image/png"?resolve(blob):reject(Error("png")),"image/png");
    });
  }

  function createSheet(){
    const el=document.createElement("dialog");
    el.id="logShareSheet";
    el.className="logSheet logShareSheet";
    el.setAttribute("aria-labelledby","logShareSheetTitle");
    el.setAttribute("aria-describedby","logShareSheetNote");
    el.innerHTML=`<div class="logSheetIn">
      <span class="logGrip" aria-hidden="true"></span>
      <h2 id="logShareSheetTitle" tabindex="-1">Náhľad výpravy</h2>
      <p class="logShareNote" id="logShareSheetNote">Na obrázku bude iba dátum a počet stretnutí. Bez polohy, presných časov a údajov o lietadlách.</p>
      <p class="logShareScope" data-log-share-scope hidden></p>
      <p class="logShareStatus" role="status"></p>
      <img class="logSharePreviewImage" alt="" width="1080" height="900" hidden>
      <div class="logSheetActs">
        <button class="btn pri" type="button" data-log-share-file hidden>Zdieľať obrázok</button>
        <a class="btn sec" data-log-save-file download="moja-vyprava.png" hidden>Uložiť obrázok</a>
        <button class="btn sec" type="button" data-log-share-close>Zavrieť náhľad</button>
      </div>
    </div>`;
    document.body.append(el);
    const get=s=>el.querySelector(s);
    sheet={el,img:get("img"),title:get("h2"),scope:get("[data-log-share-scope]"),note:get("#logShareSheetNote"),status:get('[role="status"]'),
      share:get("[data-log-share-file]"),save:get("[data-log-save-file]"),close:get("[data-log-share-close]")};
    sheet.img.style.cssText="display:block;width:100%;height:auto;max-height:36vh;object-fit:contain";
    // Global img/button styles must not override elements hidden during generation.
    for(const target of [sheet.img,sheet.share,sheet.save])toggle(target,false);
    sheet.close.addEventListener("click",()=>el.close());
    el.addEventListener("click",e=>{if(e.target===el)el.close()});
    el.addEventListener("close",()=>{if(!el.open)reset(true)});
    sheet.share.addEventListener("click",shareFile);
    return sheet;
  }

  function toggle(element,show,display){
    element.hidden=!show;
    element.style.display=show?(display||""):"none";
  }

  function reset(restore){
    const job=active;active=null;
    if(!job)return;
    const {img,share,save,status}=sheet;
    img.removeAttribute("src");img.alt="";
    save.removeAttribute("href");share.disabled=false;
    for(const target of [img,share,save])toggle(target,false);
    status.textContent="";
    if(job.url)URL.revokeObjectURL(job.url);
    if(restore&&job.trigger?.isConnected)job.trigger.focus({preventScroll:true});
  }

  function shareSupported(file){
    try{
      return !!file&&typeof navigator.share==="function"&&typeof navigator.canShare==="function"&&navigator.canShare({files:[file]});
    }catch{return false}
  }

  async function shareFile(){
    const job=active;
    if(!job||!shareSupported(job.file)){
      if(job){toggle(sheet.share,false);sheet.save.focus();sheet.status.textContent="Použi možnosť Uložiť obrázok."}
      return;
    }
    const button=sheet.share;
    if(button.disabled)return;
    button.disabled=true;
    sheet.status.textContent="";
    try{
      // Volanie je priamo v kliknutí, bez čakania na render alebo stiahnutie.
      await navigator.share({files:[job.file],title:job.shareTitle});
    }catch(error){
      if(active===job&&error?.name!=="AbortError"){
        sheet.status.textContent="Zdieľanie sa nepodarilo. Obrázok si môžeš uložiť.";
      }
    }finally{
      if(active===job){button.disabled=false;if(sheet.el.open)button.focus({preventScroll:true})}
    }
  }

  async function previewImage(options,trigger=document.activeElement){
    const {draw,alt,scope="",name="moja-vyprava.png",title="Náhľad výpravy",
      note="Na obrázku budú iba kalendárne dni a počet stretnutí. Bez polohy, presných časov a údajov o lietadlách.",
      shareTitle="Moja výprava · Čo to letí?",measure=false}=options;
    const view=sheet||createSheet();
    reset(false);
    const job={trigger,url:null,file:null,shareTitle};active=job;
    view.title.textContent=title;
    if(view.note)view.note.textContent=note;
    if(view.scope){
      view.scope.hidden=!scope;
      view.scope.textContent=scope;
    }
    view.status.textContent="Pripravujem obrázok…";
    if(!view.el.open)view.el.showModal();
    view.title.focus({preventScroll:true});
    try{
      const blob=await draw();
      if(!blob?.size||blob.type!=="image/png")throw Error("png");
      if(active!==job||!view.el.open)return false;
      job.url=URL.createObjectURL(blob);
      // Safari (WebKit) skrytý obrázok nemusí načítať ani dekódovať – najprv ho ukážeme, potom počkáme na načítanie
      const loaded=new Promise(r=>{view.img.onload=view.img.onerror=()=>r()});
      view.img.alt=alt;
      toggle(view.img,true,"block");
      view.img.src=job.url;
      if(view.img.complete===false)await Promise.race([loaded,new Promise(r=>setTimeout(r,5000))]);
      view.img.onload=view.img.onerror=null;
      if(typeof view.img.decode==="function")await view.img.decode().catch(()=>{});
      if(active!==job||!view.el.open)return false;
      if(typeof File==="function")job.file=new File([blob],name,{type:"image/png"});
      view.save.download=name;
      view.save.href=job.url;
      toggle(view.img,true,"block");toggle(view.save,true);
      toggle(view.share,shareSupported(job.file));
      view.status.textContent="";
      if(measure&&typeof journalUsePreviewReady==="function")journalUsePreviewReady();
      return true;
    }catch{
      if(active===job&&view.el.open)view.status.textContent="Náhľad sa nepodarilo pripraviť. Zavri ho a skús to znova.";
      return false;
    }
  }

  function preview(trip,trigger,scope){
    const summary=model(trip);if(!summary)return false;
    const total=num.format(summary.count)+" "+summary.label;
    return previewImage({draw:()=>render(summary),alt:`Moja výprava: ${summary.day}, ${total}.`,
      scope:scope?scope+": "+total+".":"",measure:true},trigger);
  }
  return Object.freeze({model,preview,previewImage});
})();
function journalSharePreview(trip,trigger,scope){return JournalShare.preview(trip,trigger,scope)}
