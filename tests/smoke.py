# Dymový test appky v prehliadači (Playwright, Chromium ako iPhone).
# Spustí appku z lokálneho servera, siete a server podvrhne, preklikne hlavné záložky
# a zlyhá pri akejkoľvek chybe JavaScriptu. Spúšťa sa v GitHub Actions pri každom pushi.
import json, subprocess, sys, time, os
from playwright.sync_api import sync_playwright
from league_dialog import league_dialog_regression
from account_erasure import account_erasure_regression
from return_card import return_card_regression
from form_hunt import form_hunt_regression
from edition_archive import edition_archive_regression
from player_journey import player_journey_regression
from journal_journey import journal_journey_regression
from journal_v188 import journal_v188
from radar_journey_v180 import radar_v180_regression
from hangar_mobile import hangar_mobile_regression
from hangar_jewel import hangar_jewel
from return_moments import return_moments_regression
from reveals_pending import reveals_pending
from first_day import first_day_regression
from screen_polish import screen_polish_regression
from short_sky_window import short_sky_window_regression
from wave_feedback import wave_feedback_regression
from radar_canvas_ux import radar_canvas_ux_regression
from radar_second_audit import radar_second_audit

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
NOW = int(time.time() * 1000)
PLANES = {"ac": [
    {"hex": "4ca123", "flight": "RYR4KX ", "r": "EI-DCL", "t": "B738", "lat": 48.17, "lon": 17.15, "gs": 430, "track": 90, "alt_baro": 36000, "alt_geom": 36500},
    {"hex": "49d3c1", "flight": "OKSAR1", "r": "OM-ATA", "t": "B429", "lat": 48.14, "lon": 17.09, "gs": 110, "track": 200, "alt_baro": 1500, "category": "A7"},
], "now": NOW}
SKY = {"now": NOW, "towns": [], "teamsTop": [], "kraje": [], "planes": {}, "friends": {}, "mailsIn": [], "mailsOut": [], "mailOn": {}, "flags": {}}

def stub(route):
    u = route.request.url
    if u.startswith("http://localhost"):
        return route.continue_()
    h = {"access-control-allow-origin": "*"}
    if "/v2/" in u or "adsb" in u and "adsbdb" not in u:
        return route.fulfill(status=200, content_type="application/json", headers=h, body=json.dumps(PLANES))
    if "workers.dev" in u:
        if "/api/hello" in u:
            return route.fulfill(status=200, content_type="application/json", headers=h, body='{"tok":"test-token","pid":"tester","fk":"test-key","epoch":0}')
        if "/api/wave" in u:
            request = json.loads(route.request.post_data or "{}")
            return route.fulfill(status=200, content_type="application/json", headers=h, body=json.dumps({"ok": True, "ver": 1, "type": request["type"]}))
        if "/api/planes" in u:
            return route.fulfill(status=200, content_type="application/json", headers=h, body=json.dumps({**PLANES, "now": int(time.time()*1000), "src": "sky"}))
        if "/api/sky" in u:
            return route.fulfill(status=200, content_type="application/json", headers=h, body=json.dumps(SKY))
        return route.fulfill(status=200, content_type="application/json", headers=h, body='{"ok":true}')
    return route.fulfill(status=200, content_type="application/json", headers=h, body="{}")

def home_regressions(browser, errors):
    headers = {"access-control-allow-origin": "*"}
    received = {"hello": [], "kid": [], "mail": []}
    switches = {"empty": False, "kid_fail": True}
    ctx = browser.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True,
                              geolocation={"latitude": 48.15, "longitude": 17.11}, permissions=["geolocation"])
    ctx.route(lambda url: url.startswith(("http://", "https://")), stub)

    def hello(route):
        request = json.loads(route.request.post_data)
        received["hello"].append(request["kid"])
        route.fulfill(headers=headers, json={"tok": "test-token", "pid": "tester", "fk": "test-key", "epoch": 0,
                                              "nickname": {"name": "Skúšobný pilot", "kid": bool(request["kid"])}})

    def kid_mode(route):
        choice = json.loads(route.request.post_data)["on"]
        received["kid"].append(choice)
        code = 503 if switches["kid_fail"] else 200
        route.fulfill(headers=headers, status=code, json={"ok": code == 200, "kid": choice})

    def planes(route):
        route.fulfill(headers=headers, json={"ac": [] if switches["empty"] else PLANES["ac"],
                                              "now": int(time.time() * 1000), "src": "sky"})

    def mail(route):
        received["mail"].append(json.loads(route.request.post_data)["hex"])
        route.fulfill(headers=headers, json={"ok": True})

    ctx.route("**/api/account/status", lambda route: route.fulfill(headers=headers, json={"rollout": "off"}))
    ctx.route("**/api/hello", hello)
    ctx.route("**/api/kid", kid_mode)
    ctx.route("**/api/planes?*", planes)
    ctx.route("**/api/mail", mail)
    page = ctx.new_page()
    page.on("pageerror", lambda e: errors.append("PAGEERROR Lov " + str(e)))
    try:
        page.goto("http://localhost:8799/index.html")
        page.wait_for_function("() => document.activeElement === $('onbTitle')")
        page.wait_for_timeout(500)
        assert not received["hello"]
        page.locator("#onb-privacy").focus()
        page.keyboard.press("Enter")
        page.wait_for_function("() => $('privM').contains(document.activeElement)")
        page.keyboard.press("Escape")
        assert page.evaluate("document.activeElement.id") == "onb-privacy"
        assert not page.locator("#onbKid").is_checked()
        assert page.evaluate("localStorage.getItem('ctl_kid') === null")
        assert not page.evaluate("LS.get('ctl_pushAsked',false)")
        page.locator("#go").click()
        page.wait_for_function("() => SOC.authVerified && S.loaded && S.top && !$('onb').offsetHeight")
        assert received["hello"] == [0]
        assert not received["kid"]
        assert not page.evaluate("SOC.profileNickname.kid")

        page.evaluate("() => kidSet(true)")
        page.wait_for_function("() => kidSyncFailures === 1 && !kidSyncRequest")
        assert page.locator("#kidSyncStatus").text_content().endswith("Server ho zatiaľ nepotvrdil.")
        assert page.evaluate("pendingKidSync().on && KID()")
        switches["kid_fail"] = False
        page.evaluate("() => $('kidSyncRetry').click()")
        page.wait_for_function("() => !pendingKidSync() && SOC.profileNickname.kid")
        assert received["kid"] == [1, 1]
        page.evaluate("() => kidSet(false)")
        page.wait_for_function("() => !pendingKidSync() && !SOC.profileNickname.kid")
        page.reload()
        page.wait_for_function("() => S.loaded && S.top && SOC.authVerified")
        page.evaluate("() => toast('Kontrola oznámenia','Po návrate do Lovu')")
        page.wait_for_function("""() => $('toastT').textContent === 'Kontrola oznámenia' &&
          $('toast').classList.contains('on') && getComputedStyle($('toast')).visibility === 'visible'""")

        page.evaluate("() => { window.compassCalls=0; enableCompass=()=>{window.compassCalls++}; }")
        page.locator("#compass").focus()
        page.keyboard.press("Enter")
        page.keyboard.press("Space")
        assert page.evaluate("compassCalls") == 2
        page.locator("#b-reactions").focus()
        page.keyboard.press("Enter")
        assert page.locator("#b-reactions").get_attribute("aria-expanded") == "true"
        assert page.evaluate("document.activeElement.parentNode.id") == "wavePick"
        page.keyboard.press("Escape")
        assert page.evaluate("document.activeElement.id") == "b-reactions"
        # pokojný začiatok: Nástroje a „Nájsť číslo letu“ sa ukážu od 3. mávnutia
        assert page.locator("#skyTools").is_hidden() and page.locator("#b-track").is_hidden()
        page.evaluate("LS.set('ctl_waveN',3);calmApply()")
        page.dispatch_event("body", "beforeinstallprompt", {"bubbles": True})
        page.locator("#b-installX").focus()
        page.keyboard.press("Enter")
        assert page.locator("#installBar").is_hidden()
        assert page.evaluate("document.activeElement.id") == "b-track"

        page.evaluate("""() => {
          window.cameraRequests=[];window.stopped=[];window.compassRequests=0;
          enableCompass=async()=>{compassRequests++;return false};
          navigator.mediaDevices.getUserMedia=(options)=>new Promise(resolve=>cameraRequests.push({options,resolve}));
          window.finishCamera=(i)=>{
            const stream=new MediaStream();
            stream.getTracks=()=>[{stop(){stopped.push(i)}}];
            cameraRequests[i].resolve(stream);
          };
          HTMLMediaElement.prototype.play=()=>Promise.resolve();
        }""")
        page.locator("#b-ar").focus()
        page.keyboard.press("Enter")
        page.wait_for_function("() => cameraRequests.length === 1 && document.activeElement === $('arClose')")
        assert page.evaluate("compassRequests === 0 && cameraRequests[0].options.audio === false")
        page.locator("#arCompass").click()
        page.wait_for_function("() => compassRequests === 1 && $('arCompassStatus').textContent.includes('nie je dostupný')")
        page.keyboard.press("Escape")
        page.evaluate("finishCamera(0)")
        page.wait_for_function("() => stopped.includes(0)")
        assert page.evaluate("AR.stream === null && $('arVid').srcObject === null")
        assert page.evaluate("document.activeElement.id") == "b-ar"
        page.keyboard.press("Enter")
        try:
            page.wait_for_function("() => cameraRequests.length === 2", timeout=8000)
        except Exception:
            print("DIAG arFlip:", page.evaluate("() => ({req: cameraRequests.length, on: $('ar').classList.contains('on'), act: document.activeElement && document.activeElement.id, dialog: !!document.querySelector('dialog[open]'), top: activeOverlay() && activeOverlay().id})"), errors[-5:])
            raise
        page.locator("#arFlip").click()
        try:
            page.wait_for_function("() => cameraRequests.length === 3", timeout=8000)
        except Exception:
            print("DIAG arCam:", page.evaluate("""async () => {
                const before = cameraRequests.length;
                let p; try { p = arCam(); } catch (e) { return "SYNC " + e; }
                return await Promise.race([p.then(() => "ok req=" + cameraRequests.length + " status=" + $('arCameraStatus').textContent + " gum=" + String(navigator.mediaDevices && navigator.mediaDevices.getUserMedia).slice(0, 60) + " on=" + $('ar').classList.contains('on') + " hidden=" + document.hidden, e => "ERR " + (e && e.stack || e)),
                  new Promise(r => setTimeout(() => r("pending " + before + "->" + cameraRequests.length + " status=" + $('arCameraStatus').textContent), 800))]);
            }"""))
            print("DIAG flip:", page.evaluate("() => { const r = $('arFlip').getBoundingClientRect(), hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return {req: cameraRequests.length, facing: AR.facing, label: $('arFlip').getAttribute('aria-label'), hit: hit && (hit.id || hit.className), rect: [r.x, r.y, r.width, r.height], vw: innerWidth, vh: innerHeight} }"), errors[-5:])
            raise
        page.evaluate("finishCamera(2); finishCamera(1)")
        page.wait_for_function("() => !!AR.stream && stopped.includes(1)")
        assert page.evaluate("cameraRequests[2].options.video.facingMode.ideal") == "user"
        page.locator("#arClose").click()
        assert page.evaluate("stopped.includes(2) && AR.stream === null")

        page.locator("#skyTools summary").click()
        page.locator("#b-shazam").click()
        assert "podľa radaru" in page.locator("#shzRes").inner_text().lower()
        assert "mikrofón nepoužívame" in page.locator("#shz").inner_text().lower()
        assert page.evaluate("cameraRequests.length") == 3
        page.keyboard.press("Escape")
        page.locator("#b-reactions").click()
        page.locator("#wavePick [data-mail]").click()
        original = page.evaluate("S.top.hex")
        page.evaluate("() => { S.pick=S.list.find(a=>a.hex!==S.top.hex).hex; tick(true); }")
        page.locator("#mailList button").first.click()
        page.wait_for_function("() => COL.ach.mail")
        assert received["mail"] == [original]
        page.locator("#more > summary").click()
        page.locator("#b-share").focus()
        page.evaluate("""() => {
            Object.defineProperty(navigator,"canShare",{configurable:true,value:()=>false});
            return shareBlob(new Blob(["preview"],{type:"image/png"}),"test.png","");
        }""")
        page.wait_for_function("() => document.activeElement === $('shareClose')")
        page.keyboard.press("Escape")
        assert page.locator("#shareM").is_hidden()
        assert page.evaluate("document.activeElement.id === 'b-share' && !$('shareDl').hasAttribute('href')")
        page.evaluate("() => openMail()")

        switches["empty"] = True
        page.evaluate("() => fetchPlanes(true)")
        page.wait_for_function("() => S.loaded && !S.top")
        page.locator("#mailList button").first.click()
        assert "už nie je dostupný" in page.locator("#mailStatus").inner_text()
        assert received["mail"] == [original]
        page.keyboard.press("Escape")
        assert page.locator("#b-map").is_disabled()
        assert page.locator("#b-share").is_hidden()
        assert [page.locator("#" + item).text_content() for item in ["g-spd", "g-trk", "spotLine"]] == ["—", "—", ""]
        assert page.locator("#radarState").text_content() == "Naživo"

        page.evaluate("""() => {
          PUSH.on=true;
          window.trackRequests=[];
          const send=apiPost;
          apiPost=(path,data)=>path !== '/api/track' ? send(path,data) :
            new Promise(resolve=>trackRequests.push({data,resolve}));
          window.finishTrack=(index,ok)=>trackRequests[index].resolve({
            ok, json:async()=>({ok})
          });
        }""")
        page.locator("#b-track").click()
        page.locator("#trInput").fill("FR1234")
        page.locator("#trFriend").click()
        assert page.evaluate("trackRequests.length === 0"), "globálne povolenie nezapína upozornenia pre konkrétny let"
        page.locator("#trNotify").click()
        page.wait_for_function("() => trackRequests.length === 1")
        page.evaluate("finishTrack(0,false)")
        page.wait_for_function("() => $('trStatus').textContent.includes('nepodarilo')")
        assert page.locator("#trNotify").is_enabled()
        assert not page.evaluate("TR.notifyConfirmed")
        page.locator("#trNotify").click()
        page.wait_for_function("() => trackRequests.length === 2")
        page.locator("#trClose").click()
        page.evaluate("finishTrack(1,true)")
        page.wait_for_function("() => trackRequests[2]?.data.off === 1")
        assert page.evaluate("TR === null && trackRequests[2].data.cs === 'RYR1234'")
        page.evaluate("finishTrack(2,true)")
        print("✓ regresie Lovu: úvod a účet, oznámenie, klávesnica, kamera, odhad zvuku, pozdrav, prázdny detail a sledovanie")
    finally:
        ctx.close()


def kid_onboarding_regressions(browser):
    for saved_choice in (None, True):
        ctx = browser.new_context(viewport={"width": 390, "height": 844})
        ctx.route(lambda url: url.startswith(("http://", "https://")), stub)
        received = []

        def hello(route):
            kid = json.loads(route.request.post_data)["kid"]
            received.append(kid)
            route.fulfill(headers={"access-control-allow-origin": "*"},
                          json={"tok": "test-token", "pid": "tester", "fk": "test-key", "epoch": 0,
                                "nickname": {"name": "", "kid": bool(kid)}})

        ctx.route("**/api/hello", hello)
        if saved_choice:
            ctx.add_init_script("if (!localStorage.getItem('ctl_onb')) localStorage.setItem('ctl_kid','true')")
        try:
            page = ctx.new_page()
            page.goto("http://localhost:8799/index.html")
            choice = page.locator("#onbKid")
            assert choice.is_checked() == bool(saved_choice)
            assert not received
            if saved_choice is None:
                choice.check()
            page.locator("#noGps").click()
            page.locator('#cities [data-c="Bratislava"]').click()
            page.wait_for_function("() => SOC.authVerified && LS.get('ctl_onb',0) === 1")
            assert received[0] == 1
            assert page.evaluate("LS.get('ctl_kid',false) && document.body.classList.contains('kid')")
            page.reload()
            page.wait_for_function("() => SOC.authVerified && KID()")
            assert page.locator("#onb").is_hidden()
        finally:
            ctx.close()
    print("✓ detský režim sa zapne výberom a predvoľba nového detského profilu sa zachová")


def collection_regressions(browser, errors):
    headers = {"access-control-allow-origin": "*"}
    ctx = browser.new_context(viewport={"width": 390, "height": 844}, timezone_id="UTC",
                              geolocation={"latitude": 48.15, "longitude": 17.11}, permissions=["geolocation"])
    ctx.route(lambda url: url.startswith(("http://", "https://")), stub)
    ctx.add_init_script("localStorage.setItem('ctl_onb','1')")
    page = ctx.new_page()
    page.on("pageerror", lambda e: errors.append("PAGEERROR Zbierka " + str(e)))
    try:
        page.goto("http://localhost:8799/index.html")
        page.wait_for_function("() => SOC.authVerified && S.loaded")
        page.locator('nav [data-v="col"]').click()
        page.wait_for_function("() => S.view === 'col'")
        page.evaluate("""async () => {
          openLeague("d",true);
          const help=$("krajeCard").querySelector("[data-score-help]");
          if(!help)throw Error("Chýba vysvetlenie ligy");
          help.click();
          if($("leagueDialog").open||!$("scoreHelp").open)throw Error("Prekrývajú sa okná ligy");
          const closed=new Promise(resolve=>$("scoreHelp").addEventListener("close",resolve,{once:true}));
          $("scoreHelpClose").click();await closed;
          if(!$("leagueDialog").open||LG!=="d")throw Error("Návrat do ligy stratil záložku");
          const leagueClosed=new Promise(resolve=>$("leagueDialog").addEventListener("close",resolve,{once:true}));
          $("leagueClose").click();await leagueClosed;
        }""")
        page.locator('[data-htab="spec"]').click()
        page.locator('[data-m="sets"]').click()
        page.evaluate("""() => {
          const save={sets:COL.sets,month:COL.month,pts:COL.pts},old=WB;
          try{
            const testSets=SETS.slice(0,2);COL.sets=Object.fromEntries(SETS.filter(s=>!testSets.includes(s)).map(s=>[s.id,1]));
            COL.month=monthKey();const original=setProg;setProg=s=>testSets.includes(s)?[true]:original(s);
            try{waveBatchStart("fixture");setsCheck();
              if(WB.items.filter(x=>x[0].startsWith("📚")).length!==2)throw Error("Chýba odmena za jednu zo sád");
              const points=COL.pts;setsCheck();if(COL.pts!==points)throw Error("Dvojitá odmena za sadu");
            }finally{setProg=original}
          }finally{WB=old;Object.assign(COL,save);LS.set("ctl_col",COL)}
        }""")
        summary = page.locator(".setRow[data-set-id] > summary").first
        summary.focus()
        page.keyboard.press("Enter")
        assert summary.evaluate("(e) => e.parentElement.open")
        page.keyboard.press("Space")
        assert not summary.evaluate("(e) => e.parentElement.open")
        page.evaluate("""() => {
            COL.types={A320:{n:1,first:Date.now()},B738:{n:1,first:Date.now()-1}};
            COL.shop={slot2:1,slot3:1};COL.show=[];atlasMode='mine';renderCol();
        }""")
        before = page.locator("#showcase [data-sk]").evaluate_all("(els) => els.map(e=>e.dataset.sk)")
        assert len(before) == 2
        page.locator("#showcase [data-empty]").click()
        assert page.locator("#showPick").count() == 0
        assert page.locator("#showcase [data-sk]").evaluate_all("(els) => els.map(e=>e.dataset.sk)") == before
        page.evaluate("""() => {
          COL.types.E190={n:1,first:Date.now()};
          COL.show=["A320"];COL.showManual=true;renderShow();
        }""")
        page.locator("#showcase [data-empty]").first.click()
        assert page.locator("#showcaseM").is_visible()
        assert page.locator("#cdM").is_hidden()
        page.locator("#showcaseClose").click()
        assert page.locator("#showcaseM").is_hidden()
        assert page.locator("#showcase [data-sk]").evaluate_all("(els) => els.map(e=>e.dataset.sk)") == ["A320"]
        page.locator("#showcase [data-empty]").first.click()
        assert page.locator('#showPick [data-pk="A320"]').count() == 0
        page.locator('#showPick [data-pk="B738"]').click()
        assert page.locator("#showcase [data-sk]").evaluate_all("(els) => els.map(e=>e.dataset.sk)") == ["A320", "B738"]
        page.evaluate("""async () => {
          const old={mi:COL.mi,ptsSeen:COL.ptsSeen,shop:{...COL.shop},frame:COL.frame};
          COL.mi=1000;COL.ptsSeen=COL.pts;COL.shop.fr_tatry=1;
          shopOpen();
          const invalid=$("shopList").querySelector('[data-buy="slot2"]');
          invalid.dispatchEvent(new MouseEvent("click",{bubbles:true}));
          if(COL.mi!==1000)throw Error("Obchod znovu zaúčtoval vlastnené miesto");
          $("shopList").querySelector('[data-frame="fr_tatry"]').click();
          if(!$("shopStatus").textContent.includes("Rám")||COL.mi!==1000)
            throw Error("Obchod nezobrazil potvrdenie priamo v okne");
          $("shopClose").click();Object.assign(COL,old);
          const oldCard={...COL.types.A320},post=apiPost,qr=loadQR;
          COL.types.A320.n=2;COL.types.A320.ver=1;
          let calls=0,finish;
          // kartička si sama načíta aj šampióna typu (v240) – rátajú sa len požiadavky na darček
          apiPost=(path,...rest)=>{if(path!=="/api/gift")return post(path,...rest);calls++;return new Promise(resolve=>finish=resolve)};
          loadQR=()=>Promise.reject(Error("fixture"));
          try{
            openCard("A320");
            const one=giftMake("A320"),two=giftMake("A320");
            if(calls!==1)throw Error("Dvojklik vytvoril dva darčeky");
            finish({json:async()=>({code:"ABC123"})});
            await Promise.all([one,two]);
            if($("cardGiftPanel").hidden||$("cardGiftLink").hidden||$("qrM").classList.contains("on"))
              throw Error("Darček neostal v detaile kartičky");
            await giftMake("A320");
            if(calls!==1)throw Error("Opätovné zobrazenie darčeka vytvorilo nový kód");
          }finally{closeCard();giftDrafts.delete(giftOwnerKey("A320"));COL.types.A320=oldCard;apiPost=post;loadQR=qr;LS.set("ctl_col",COL);renderCol()}
        }""")
        page.locator("#c-types [data-k]").first.focus()
        focused = page.evaluate("document.activeElement.dataset.k")
        page.evaluate("""async()=>{const send=apiPost;apiPost=async()=>({ok:true,json:async()=>({cards:[['A320',2]]})});
          try{await syncCards()}finally{apiPost=send}}""")
        assert page.evaluate("document.activeElement.dataset.k") == focused
        assert page.locator("#c-t").evaluate("(e) => e.parentElement.tagName") == "BUTTON"

        page.evaluate("""() => {
          const Original=Date,now=Original.parse("2026-11-29T23:30:00Z");
          try{
            window.Date=class extends Original {
              constructor(...args){super(...(args.length?args:[now]))}
              static now(){return now}
            };
            const days=weekDays();
            if(days[0]!==weekBounds().from||days[6]!=="2026-12-06")throw Error("Neplatný bratislavský týždeň");
          }finally{window.Date=Original}
          const old=DAILY,pts=COL.pts;
          try{
            DAILY={date:today(),ids:["five"],done:{},prog:{five:3}};
            const plane={hex:"abc16a",type:"",el:30};
            tryCatch(plane);
            if(DAILY.prog.five!==4)throw Error("Nový úlovok sa nezapočítal");
            const after=COL.pts;
            tryCatch({...plane,type:"M600"});
            if(DAILY.prog.five!==4||COL.pts!==after||COL.cx[plane.hex].ty!=="M600")
              throw Error("Doplnenie typu zmenilo dennú výzvu alebo body");
          }finally{DAILY=old}
        }""")
        page.evaluate("""() => {
          SOC.data={...SOC.data,kraje:[{k:"BA",n:1}],allTime:1};
          $("krajeCard").style.display="";
          $("community").open=true;
          window.savedApiPost=apiPost;
          // liga: 3 záložky, Slovensko má pohľady Dnes, Týždeň, Férovo, Mestá, Menšie mestá
          SOC.data={...SOC.data,krajeWeek:[{k:"BA",n:50},{k:"TT",n:40}],towns:[{town:"Trnava",n:4}],townsSmall:[{town:"Senec",n:2}]};
          LG="w";LG_SUB.w=1;renderLeague();
          if(!$("lgHead").textContent.includes("férovo")||$("lgSub").hidden)throw Error("Týždeň: chýba férové poradie");
          LG_SUB.w=0;LG="m";LG_SUB.m=1;renderLeague();
          if(!$("kraje").textContent.includes("Senec"))throw Error("Mestá: chýbajú menšie mestá");
          LG_SUB.m=0;LG="k";renderLeague();
          if($("lgSub").hidden||$("lgSub").children.length!==5)throw Error("Slovensko: chýba päť pohľadov");
        }""")
        page.evaluate("""() => {
          apiPost=(path,data)=>path==="/api/friends"||path==="/api/subset"?
            Promise.resolve({ok:false,status:503,json:async()=>({error:"unavailable"})}):savedApiPost(path,data);
          $("friendsBox").open=true;
          PUSH.on=true;PUSH.moment=true;syncPushUI();
        }""")
        page.wait_for_function("() => $('frStatus').textContent.includes('načítať')")
        page.evaluate("""() => {
          $("frList").innerHTML='<button data-unf="test-friend">Odobrať</button>';
          SOC.data.myTeam=null;teamRender();
        }""")
        page.locator("[data-unf]").click()
        page.wait_for_function("() => $('frStatus').textContent.includes('nepodarilo odobrať')")
        assert page.locator("[data-unf]").count() == 1
        page.locator("#tmName").fill("Leteckí sokoli")
        page.evaluate("() => teamRender()")
        assert page.locator("#tmName").input_value() == "Leteckí sokoli"
        page.locator("#b-gear").click()
        page.locator("#t-moment").click()
        page.wait_for_function("() => $('pushSettingsStatus').textContent.includes('nepodarilo potvrdiť')")
        assert page.locator("#t-moment").get_attribute("aria-checked") == "true"
        page.locator("#settingsClose").click()
        assert page.locator("#settings").is_hidden()

        page.evaluate("""async() => {
          const storage=Storage.prototype.setItem;
          const oldId=LS.get("ctl_cid","");
          // zbierka v pamäti aj v úložisku rovnaká – inak ju bežné uloženie appky prepíše a test je nestabilný
          Object.assign(COL,{hex:{},types:{A320:{n:1}},pts:120,n:1});
          LS.set("ctl_col",{hex:{},types:{A320:{n:1}},pts:120,ach:COL.ach,n:1});lsFlush();
          localStorage.setItem("ctl_pB:ctl_col",JSON.stringify({hex:{},types:{B738:{n:1}},pts:55,ach:{},n:1}));
          localStorage.setItem("ctl_pB:ctl_cid",JSON.stringify("fixture-b"));
          Storage.prototype.setItem=function(key,value){
            if(key==="ctl_cid"&&value===JSON.stringify("fixture-b"))throw new DOMException("Fixture","QuotaExceededError");
            return storage.call(this,key,value);
          };
          try{
            await profSwitch("B");
            if(profState().cur!=="A"||LS.get("ctl_cid","")!==oldId||LS.get("ctl_col",{}).pts!==120)
              throw Error("Neúplné prepnutie profilu");
            if(localStorage.getItem(STORAGE_JOURNAL))throw Error("Neukončená obnova");
          }finally{Storage.prototype.setItem=storage}
        }""")
        assert "nepodarilo prepnúť" in page.locator("#profStatus").inner_text()

        stage_calls = []

        def prepare(route):
            stage_calls.append("prepare")
            data = {"ctl_col": json.dumps({"hex": {}, "types": {"B738": {"n": 1}}, "pts": 55, "ach": {}, "n": 1})}
            route.fulfill(headers=headers, json={"id": "fixture-b", "ticket": "fixture-ticket", "data": json.dumps(data)})

        def finish(route):
            call = json.loads(route.request.post_data)
            stage_calls.append(call["ticket"])
            code = 503 if stage_calls.count("fixture-ticket") == 1 else 200
            route.fulfill(headers=headers, status=code, json={"id": "fixture-b", "tok": "other-token", "pid": "other-profile"})

        ctx.route("**/api/xprepare", prepare)
        ctx.route("**/api/xfinish", finish)
        page.evaluate("""() => {
          window.prompt=()=>"ABCD1234";window.confirm=()=>true;
          window.writeBeforeTransfer=Storage.prototype.setItem;
          Storage.prototype.setItem=function(key,value){
            if(key===TRANSFER_STAGE)throw new DOMException("Fixture","QuotaExceededError");
            return writeBeforeTransfer.call(this,key,value);
          };
        }""")
        # v167: riadok s kódmi je skrytý (nahradil ho e-mail), ostáva pre deti a rozpracovaný prenos
        page.evaluate("() => { $('xferRow').hidden = false; settingsOpen() }")
        page.locator("#b-claim").click()
        page.wait_for_function("() => $('xferStatus').textContent.includes('nedala uložiť')")
        assert stage_calls == ["prepare"]
        page.evaluate("() => {Storage.prototype.setItem=writeBeforeTransfer}")
        page.locator("#b-claim").click()
        page.wait_for_function("() => $('xferStatus').textContent.includes('po pripojení')")
        assert page.locator("#b-claim").inner_text() == "Dokončiť prenos"
        assert page.evaluate("LS.get(TRANSFER_STAGE,null).data !== ''")
        page.evaluate("""() => {
          Storage.prototype.setItem=function(key,value){
            if(key==="ctl_cid"&&value===JSON.stringify("fixture-b"))throw new DOMException("Fixture","QuotaExceededError");
            return writeBeforeTransfer.call(this,key,value);
          };
        }""")
        page.locator("#b-claim").click()
        page.wait_for_function("() => $('xferStatus').textContent.includes('nedala uložiť')")
        assert page.evaluate("LS.get(TRANSFER_STAGE,null).id") == "fixture-b"
        # zbierka ostala pôvodná (nie prenesená s 55 bodmi); presné body môže medzitým zvýšiť odznak alebo bonus
        kept = page.evaluate("() => ({stored: LS.get('ctl_col',{}).pts, live: COL.pts})")
        assert kept["stored"] != 55 and kept["stored"] >= 120 and kept["stored"] == kept["live"], kept
        page.evaluate("() => {Storage.prototype.setItem=writeBeforeTransfer}")
        with page.expect_navigation():
            page.locator("#b-claim").click()
        page.wait_for_function("() => typeof COL!=='undefined' && COL.pts===55")
        assert stage_calls == ["prepare", "prepare", "fixture-ticket", "fixture-ticket", "fixture-ticket"]
        assert page.evaluate("LS.get(TRANSFER_STAGE,null)") is None
        page.evaluate("""() => {
          lsFlush();
          const saved=localStorage.getItem("ctl_col");
          localStorage.setItem(STORAGE_JOURNAL,JSON.stringify([["ctl_col",saved]]));
          const damaged=JSON.parse(saved);damaged.pts=777;
          localStorage.setItem("ctl_col",JSON.stringify(damaged));
        }""")
        page.reload()
        page.wait_for_function("() => typeof COL!=='undefined' && storageCurrent() && COL.pts===55")
        assert page.evaluate("!localStorage.getItem(STORAGE_JOURNAL)")
        page.evaluate("""() => {
            COL.ed={advent2026:{n:"Prvá adventná nedeľa 2026",no:42,t:Date.now(),ty:"A320"}};
            setView("col");atlasMode="ed";renderCards();
        }""")
        assert page.locator(".editionTile").count() == page.evaluate("EDS.length")
        first_edition = page.locator('[data-open-edition="advent2026"]')
        first_edition.click()
        assert page.locator("#editionDetail").is_visible()
        assert "42" in page.locator("#editionDetailFace").inner_text()
        assert "Airbus A320" in page.locator("#editionDetailProof").inner_text()
        assert "29. 11. 2026" in page.locator("#editionDetailDate").inner_text()
        assert page.locator("#editionDetailFace img").get_attribute("src").split("?")[0].endswith("ed-advent2026.webp")
        page.keyboard.press("Escape")
        assert page.locator("#editionDetail").is_hidden()
        assert first_edition.evaluate("(button) => document.activeElement === button")
        page.evaluate("""() => {atlasMode="sets";albumSel="typ";renderCards()}""")
        assert page.locator(".setSummary .setCover").count() == page.evaluate("SETS_T.length")
        print("✓ regresie Zbierky: profil, dvojfázový prenos, kalendár, výzva, liga, výpadky a klávesnica")
    finally:
        ctx.close()


def background_regressions(browser, errors):
    ctx = browser.new_context(viewport={"width": 390, "height": 844},
                              geolocation={"latitude": 48.15, "longitude": 17.11},
                              permissions=["geolocation"], service_workers="block")
    ctx.route(lambda url: url.startswith(("http://", "https://")), stub)
    ctx.add_init_script("localStorage.setItem('ctl_onb','1');localStorage.setItem('ctl_kid','false')")
    url = "http://localhost:8799/index.html"

    def open_page():
        page = ctx.new_page()
        page.on("pageerror", lambda e: errors.append("PAGEERROR " + str(e)))
        page.goto(url)
        page.wait_for_function("() => SOC.authVerified && S.loaded")
        return page

    try:
        page = open_page()
        other = open_page()
        for tab, aircraft_type in ((page, "A20N"), (other, "B77W")):
            assert tab.evaluate("""type => {
                COL.types[type]={n:1};LS.set("ctl_col",COL);
                return withCollectionStorage(lsFlush);
            }""", aircraft_type)
        other.reload()
        other.wait_for_function("() => COL.types.A20N?.n === 1 && COL.types.B77W?.n === 1")
        other.close()

        assert page.evaluate("""async () => {
            let finish,released=0;
            Object.defineProperty(navigator,"wakeLock",{value:{request:()=>new Promise(resolve=>finish=resolve)}});
            const request=wakeOn();wakeOff();
            finish({addEventListener(){},release(){released++}});
            await request;
            return !WAKE.want&&!WAKE.l&&released===1;
        }""")
        assert page.evaluate("""() => {
            const dialog=document.createElement("dialog");document.body.append(dialog);
            dialog.showModal();
            const blocked=!canReloadApp();
            dialog.close();dialog.remove();
            return blocked&&canReloadApp();
        }""")
        assert page.evaluate("""async () => {
            let old,watch;
            navigator.geolocation.getCurrentPosition=cb=>{old=cb};
            navigator.geolocation.watchPosition=cb=>{watch=cb;return 77};
            navigator.geolocation.clearWatch=()=>{};
            const refresh=fetchPlanes;fetchPlanes=()=>Promise.resolve();
            startGps();
            const sample=(latitude,longitude,timestamp)=>({coords:{latitude,longitude},timestamp});
            // iOS z plochy: sledovanie sa spustí až po prvej úspešnej polohe (v107)
            if(watch)return false;
            old(sample(48.15,17.11,Date.now()-90000));
            if(typeof watch!=="function")return false;
            watch(sample(48.7,21.2,Date.now()));
            old(sample(48.15,17.11,Date.now()-90000)); // staršia vzorka po novšej sa ignoruje
            fetchPlanes=refresh;
            if(S.pos.lat!==48.7||S.pos.lon!==21.2)return false;

            let finish;
            const get=getJSON;
            getJSON=()=>new Promise(resolve=>finish=resolve);
            Object.assign(WX,{loading:false,t:0,data:null,next:0});
            const request=loadWx();
            S.pos={lat:48.15,lon:17.11};
            finish({ok:true,j:{current:{fixture:"old-location"}}});
            await request;
            getJSON=get;
            return !WX.data&&!WX.loading;
        }""")
        assert page.evaluate("""async () => {
            let requests=0;
            const post=apiPost;
            apiPost=async()=>{requests++;return {status:429,ok:false,headers:new Headers({"Retry-After":"120"})}};
            LS.set("ctl_wq",[{d:dayKey(),owner:SOC.cid,b:{hex:"abcdef",t:Date.now(),type:"A320",try:5}}]);
            await flushWq();
            const saved=LS.get("ctl_wq",[])[0];
            await flushWq();
            apiPost=post;
            LS.set("ctl_wq",[]);
            return saved?.b.try===6&&saved.nextAt>Date.now()+110000&&requests===1;
        }""")
        assert page.evaluate("""async () => {
            const post=apiPost,before=COL.pts,day=dayKey();
            apiPost=async()=>({status:503,ok:false});
            await joinMoment(day);
            if(PUSH.joined===day||COL.pts!==before)return false;
            apiPost=async()=>({status:200,ok:true,data:{ok:true,joined:true,n:1}});
            await joinMoment(day);
            await joinMoment(day);
            apiPost=post;
            return PUSH.joined===day&&COL.pts===before+5&&JSON.parse(localStorage.ctl_col).momentRewardDay===day;
        }""")
        assert page.evaluate("""async () => {
            TR={cs:"RYR1234",disp:"FR1234",seen:Date.now()-1000,me:true};
            Object.assign(TRK,{ac:{...S.pos,alt:9000,spd:800,trk:90},t:Date.now()-20*60000,next:0});
            const lookup=trFetch;trFetch=async()=>undefined;await trPoll();trFetch=lookup;
            return trGeom().g.dist===0&&$("trLine").textContent.includes("Posledná známa poloha")&&
                !$("trEta").textContent&&TRK.next>Date.now();
        }""")
        page.wait_for_function("() => !SOC.busy")
        assert page.evaluate("""async () => {
            const originalFetch=window.fetch,originalTimer=window.setTimeout;
            let requests=0,aborted=false;
            window.setTimeout=(fn,delay,...args)=>originalTimer(fn,delay===11000?80:delay,...args);
            window.fetch=(url,options)=>{
                if(!String(url).endsWith("/api/sky")||++requests>1)return originalFetch(url,options);
                return new Promise((resolve,reject)=>options.signal.addEventListener("abort",()=>{
                    aborted=true;reject(options.signal.reason);
                },{once:true}));
            };
            try{
                await socPoll();await socPoll();
                return aborted&&requests===2&&!SOC.busy;
            }finally{
                window.fetch=originalFetch;window.setTimeout=originalTimer;
            }
        }""")

        page.evaluate("""() => {POSTQ.push({msg:0,nick:"Prvý"},{msg:1,nick:"Druhý"});showPost()}""")
        page.locator("#postM").wait_for(state="visible")
        page.keyboard.press("Escape")
        page.wait_for_function("() => postCur?.nick === 'Druhý' && !POSTQ.length")
        print("✓ regresie pozadia: dve karty, aktualizácia, GPS, počasie, fronta, Spoločný moment, sledovanie, timeout, Wake Lock a pozdravy")
    finally:
        ctx.close()


def main():
    srv = subprocess.Popen([sys.executable, "-m", "http.server", "8799", "-d", ROOT], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    time.sleep(1)
    errs = []
    try:
        with sync_playwright() as p:
            b = getattr(p, os.environ.get("BROWSER", "chromium")).launch(**({"executable_path": os.environ["TEST_BROWSER_EXECUTABLE"]} if os.environ.get("TEST_BROWSER_EXECUTABLE") else {}))  # QA-02: v CI aj WebKit (jadro Safari na iPhone)
            if os.environ.get("RADAR_V180_ONLY") == "1":
                radar_v180_regression(b, stub, errs)
                assert not errs, errs
                return
            if os.environ.get("JOURNAL_JOURNEY_ONLY") == "1":
                journal_journey_regression(b, stub, errs)
                journal_v188(b, stub, errs)
                assert not errs, errs
                return
            if os.environ.get("PLAYER_JOURNEY_ONLY") == "1":
                player_journey_regression(b, stub, errs)
                journal_journey_regression(b, stub, errs)
                journal_v188(b, stub, errs)
                radar_v180_regression(b, stub, errs)
                league_dialog_regression(b, stub, errs)
                hangar_mobile_regression(b, stub, errs)
                hangar_jewel(b, stub, errs)
                return_moments_regression(b, stub, errs)
                reveals_pending(b, stub, errs)
                first_day_regression(b, stub, errs)
                short_sky_window_regression(b, stub, errs)
                wave_feedback_regression(b, stub, errs)
                radar_canvas_ux_regression(b, stub, errs)
                radar_second_audit(b, stub, errs)
                screen_polish_regression(b, stub, errs)
                return_card_regression(b, stub, errs)
                form_hunt_regression(b, stub, errs)
                edition_archive_regression(b, stub, errs)
                assert not errs, errs
                return
            ctx = b.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True,
                                geolocation={"latitude": 48.15, "longitude": 17.11}, permissions=["geolocation"])
            ctx.route(lambda url: url.startswith(("http://", "https://")), stub)
            pg = ctx.new_page()
            pg.on("pageerror", lambda e: errs.append("PAGEERROR " + str(e)))
            pg.on("console", lambda m: errs.append("console: " + m.text) if m.type == "error" and "Failed to load resource" not in m.text else None)
            # 1) prvé spustenie (úvod)
            pg.goto("http://localhost:8799/index.html")
            pg.wait_for_timeout(2500)
            pg.evaluate("""() => {
                const live = {hex: "f10001", el: 30};
                const low = {hex: "f10002", el: 7, dist: 11000};
                const near = {hex: "f10003", el: 5, dist: 10000};
                const before = {...S}, beforeGps=gpsSampleTime;
                try {
                    S.pos = null;
                    if (firstWaveNext(live)[1] !== "Vybrať miesto") throw Error("Chýba voľba polohy");
                    Object.assign(S, {pos: {lat: 48.15, lon: 17.11}, loaded: true, rawT: Date.now(), gpsValid: true, lastKnown: false, failN: 0, list: []});
                    gpsSampleTime=Date.now();
                    // v159: okruh radaru je pevný (46 km), prázdna obloha už neponúka „Hľadať ďalej“
                    // v239: nováčik najprv dostane cvičné mávnutie (raz), potom pôvodnú cestu
                    if (firstWaveNext(null)[1] !== "Skúsiť nanečisto") throw Error("Nováčikovi chýba cvičné mávnutie");
                    LS.set("ctl_demo", 1);
                    if (firstWaveNext(null)[1] !== "Otvoriť Denník") throw Error("Prázdna obloha má ponúknuť užitočnú cestu bez zmeny okruhu");
                    S.farRaw = [{hex: "far001"}];
                    if (!firstWaveNext(null)[0].includes("Siluety okolo radaru")) throw Error("Chýba odkaz na lietadlá za obzorom");
                    S.farRaw = [];
                    S.manual = true;
                    if (firstWaveNext(live)[1] !== "Použiť GPS") throw Error("Chýba prechod na GPS");
                    S.manual = false;
                    if (!firstWaveNext(live)[0].includes("Mávni")) throw Error("Chýba pokyn na mávnutie");
                    if (!firstWaveNext(low)[0].includes("ešte nízko")) throw Error("Chýba vysvetlenie nízkej výšky");
                    if (firstWaveTarget([low, {...live, emg: true}, {...live, fade: .9}, {...live, santa: true}, near]) !== near)
                        throw Error("Blízke vhodné lietadlo sa má uprednostniť pred nízkymi, núdzovými a starými cieľmi");
                    S.list = [low, near];
                    if (firstWaveNext(low)[1] !== "Vybrať vhodné lietadlo") throw Error("Chýba skratka na vhodný let");
                    renderFirstWaveGuide(low);
                    if ($("firstWaveAction").hidden || $("firstWaveHint").dataset.intro !== "true")
                        throw Error("Prvé mávnutie nemá viditeľný návod");
                    S.list = [];
                    showFirstWaveResult(waveFinalLabel({ver: 0, why: "nízko nad obzorom"}));
                    if (!$("firstWaveResult").textContent.includes("nízko nad obzorom")) throw Error("Chýba dôvod");
                    S.top = live;
                    markVerifiedWave({ver: 1});
                    showFirstWaveResult(waveFinalLabel({ver: 1}));
                    if (!COL.firstVerified || !$("firstWaveHint").hidden || !$("firstWaveResult").textContent.includes("Overené")) throw Error("Chýba zapamätané potvrdenie");
                    renderFirstWaveGuide(null);
                    if ($("firstWaveHint").hidden || !$("firstWaveHint").textContent.includes("Zatiaľ tu nie je"))
                        throw Error("Po úlovku chýba správa o prázdnej oblohe");
                } finally {
                    Object.assign(S, before);gpsSampleTime=beforeGps;
                }
            }""")
            assert not pg.locator("#onbKid").is_checked()
            for slug, title in [("privacy.html", "Súkromie"), ("rules.html", "Pravidlá hry")]:
                legal = ctx.new_page()
                legal.goto(f"http://localhost:8799/{slug}")
                assert legal.locator("h1").inner_text() == title
                assert legal.locator('a[href^="mailto:radovan.kudela@icloud.com"]').first.is_visible()
                legal.close()
            # 2) appka po úvode
            pg.evaluate("localStorage.setItem('ctl_onb','1')")
            pg.reload()
            pg.wait_for_timeout(3000)
            for v in ["journal", "col", "now"]:
                pg.click(f'nav [data-v="{v}"]', timeout=5000)
                pg.wait_for_timeout(1200)
            pg.wait_for_function("""() => {
                const state = $("radarState");
                return state.dataset.state === "live" && SKY.paintedT === S.rawT && SKY.pts.length > 0;
            }""")
            pg.evaluate("""async () => {
                if(radarRequest)await radarRequest.promise;
                const saved={...S},fetchSource=tryCombo;
                const position={lat:48.15,lon:17.11,alt:0};
                const next={lat:48.73,lon:19.14,alt:0};
                const first=radarPositionKey(position);
                const live=saved.raw.find(item=>item.hex==="4ca123");
                let resolveOld;
                const delayed=new Promise(resolve=>{resolveOld=resolve});
                try{
                    tryCombo=async (i,q)=>{
                        if(i!==0)throw Error("fixture");
                        if(q.position===first)await delayed;
                        return {i,list:[{...live,hex:q.position===first?"abc123":"abc456"}],age:0,ms:0};
                    };
                    S.pos=position;
                    const old=fetchPlanes(true);
                    S.pos=next;
                    await fetchPlanes(true);
                    resolveOld();
                    await old;
                    if(S.raw[0]?.hex!=="abc456"||S.skyPosition!==radarPositionKey(next))
                        throw Error("Staršia odpoveď prepísala nový radar");
                    $("h-call").textContent="→ Budapešť";
                    $("h-route").classList.add("on");
                    $("h-eta").classList.add("on");
                    S.rawT=Date.now()-46e3;
                    tick(false);
                    if(!$("b-wave").disabled||!$("status").textContent.includes("Posledná známa")
                        || $("h-position-age").hidden || !$("h-position-age").textContent.includes("Posledná známa poloha")
                        || $("h-call").textContent.startsWith("→") || $("h-route").classList.contains("on")
                        || $("h-eta").classList.contains("on"))
                        throw Error("Zastaraná poloha pôsobí na karte ako živý let");
                    renderHeroStatic(S.top);
                    if(!$("b-wave").disabled)throw Error("Aktualizácia údajov povolila mávnutie starej polohe");
                    const delivered=Date.now();
                    S.rawT=delivered;
                    S.raw=[{...live,positionAt:delivered-95000}]; // za hranicou platnosti 45/90 s + 2 s doznenia
                    S.lastKnown=false;
                    if(enrich(delivered).length)throw Error("Stará poloha z čerstvej snímky zostala živá");
                    S.lastKnown=true;
                    const frozen=enrich(delivered)[0];
                    if(frozen?.lat!==live.lat||frozen?.lon!==live.lon)
                        throw Error("Posledná známa poloha sa ďalej posúva");
                    S.rawT=Date.now()-121000;
                    tick(false);
                    if(S.raw.length||!$("status").textContent.includes("nedostupné"))
                        throw Error("Stará snímka sa nezmazala");
                    const hidden=normReadsb({ac:[{hex:"aa123b",lat:48,lon:17,dbFlags:4,flight:"ABC1",r:"OM-AAA",ownOp:"Ukážka"}]})[0];
                    if(hidden.call||hidden.reg||hidden.op)throw Error("Záložný zdroj ukazuje súkromné údaje");
                }finally{
                    tryCombo=fetchSource;
                    Object.assign(S,saved);
                    tick(true);
                    await fetchPlanes(true);
                }
            }""")
            print("✓ zmena polohy počas načítavania, starý radar a súkromie záložného zdroja")
            pg.evaluate("""() => {
                renderWeeklyMission({total: 3, goal: 3, mine: 1});
                if ($("weeklyMission").hidden || $("weeklyMissionDone").hidden
                    || $("weeklyMissionProgress").value !== 3 || !$("weeklyMissionMine").textContent.endsWith("1"))
                    throw Error("Chybný stav dokončenej misie");
                renderWeeklyMission({total: 1, goal: 3, mine: null});
                if (!$("weeklyMissionDone").hidden || !$("weeklyMissionMine").hidden)
                    throw Error("Neoverený hráč vidí osobný postup alebo predčasnú odmenu");
                renderWeeklyMission(null);
                if (!$("weeklyMission").hidden) throw Error("Vypnutá misia je viditeľná");
            }""")
            pg.evaluate("""async () => {
                const saved={...S}, oldTown=LS.get("ctl_adopt","");
                try {
                    const flight=S.list.find(a=>a.type==="B738")||{hex:"4ca123",type:"B738",lat:48.17,lon:17.15};
                    S.top=flight;S.pos={lat:48.15,lon:17.11};
                    await openMap();
                    if(!Object.values(LMAP._layers).some(layer=>layer instanceof L.GeoJSON)
                        || !LLAYER.getLayers().some(layer=>layer instanceof L.Marker)
                        || Object.values(LMAP._layers).some(layer=>layer instanceof L.TileLayer))
                        throw Error("Mapa letu nepoužíva lokálny podklad alebo chýba lietadlo");
                    $("mapClose").click();
                    LS.set("ctl_adopt","Žilina");
                    await openHeat();
                    if(!LLAYER.getLayers().some(layer=>layer.getTooltip()?.getContent()==="Žilina")
                        || !$("map").getAttribute("aria-label").includes("mávania"))
                        throw Error("Adoptovaná obec na mape mávania chýba");
                    $("mapClose").click();
                }finally{LS.set("ctl_adopt",oldTown);Object.assign(S,saved)}
            }""")
            print("✓ mapa letu a adopcia obce fungujú na lokálnom podklade bez dlaždíc")
            pg.evaluate("""async () => {
                const {from,to}=weekBounds(Date.parse("2026-03-29T23:30:00Z"));
                if(from!=="2026-03-30"||to!=="2026-04-06")throw Error("Týždeň sa neposúva podľa Bratislavy");
                const saved={cx:COL.cx,types:COL.types,log:LOG,lastKnown:S.lastKnown,share:shareBlob};
                const p=weekBounds(Date.now(),true),t=Date.parse(p.from+"T12:00:00Z");
                try{
                    COL.cx={dummy:{ty:"B738",t}};
                    COL.types={B738:{n:1,first:t,forms:{n:t}}};
                    LOG=[{d:p.from,h:"abc111",ty:"A388",t:t/1000,r:"r"}];
                    S.lastKnown=true;
                    recordWeekObservations([{hex:"bb0001",el:45,type:"AT76"}]);
                    if(LOG.length!==1)throw Error("Stará poloha vytvorila pozorovanie");
                    openWrapped();
                    const model=WR.model;
                    if(model.hero.ty!=="B738"||model.hero.form!=="n"||model.observations!==1
                        || $("wshare").hidden || !document.querySelector(".weekHeroCard svg"))
                        throw Error("Súhrn uprednostnil pozorovanie pred kartou alebo zakázal zdieľanie");
                    const i=WR.i;
                    $("wnext").click();
                    if(WR.i===i||!$("wslides").children[0].hidden)throw Error("Súhrn sa nedá listovať");
                    let exported=false;
                    shareBlob=async()=>{exported=true};
                    if(!await $("wshare").onclick())throw Error("Týždeň nemá náhľad");
                    const preview=$("logShareSheet"),img=preview.querySelector("img"),save=preview.querySelector("[data-log-save-file]");
                    if(exported||!preview.open||img.hidden||save.download!=="moj-tyzden.png"||!save.href.startsWith("blob:"))
                      throw Error("Týždeň má ukázať súkromný lokálny náhľad pred zdieľaním");
                    if(img.naturalWidth!==1080||img.naturalHeight!==1920)throw Error("PNG nemá formát príbehu "+img.naturalWidth+"x"+img.naturalHeight+" complete="+img.complete+" src="+String(img.currentSrc||img.src).slice(0,12));
                    preview.close();
                    $("wclose").click();
                }finally{COL.cx=saved.cx;COL.types=saved.types;LOG=saved.log;S.lastKnown=saved.lastKnown;shareBlob=saved.share}
            }""")
            print("✓ osobný týždeň, Bratislava, pôvodná forma a ručné listovanie")
            for width in (320, 390, 768):
                pg.set_viewport_size({"width": width, "height": 844})
                pg.evaluate("""() => {
                    const ids = ["hero", "nearCard", "huntHome", "compPulse", "weeklyMission"];
                    const bounds = id => $(id).getBoundingClientRect();
                    if (!ids.slice(1).every((id, i) => $(ids[i]).compareDocumentPosition($(id)) & Node.DOCUMENT_POSITION_FOLLOWING))
                        throw Error("Herné karty odsunuli zoznam lietadiel");
                    skySize();
                    if (Math.abs(SKY.cx - bounds("stage").width/2)>2 || SKY.R<72
                        || bounds("radarTitle").right>bounds("radarState").left
                        || bounds("stage").bottom>bounds("hero").top)
                        throw Error("Radar nie je vycentrovaný alebo prekrýva kartu a stav");
                    setView("col");
                    if (!($("atlasSection").compareDocumentPosition($("community")) & Node.DOCUMENT_POSITION_FOLLOWING))
                        throw Error("Zbierka neukazuje Atlas pred Komunitou");
                    $("community").open = true;
                    renderWeeklyMission({goal: 100, total: 28, mine: 2, previous: {goal: 100, total: 104, mine: 4}});
                    const past = $("weeklyMissionPrevious");
                    if (past.hidden || past.open || !past.textContent.includes("Cieľ splnený"))
                        throw Error("Výsledok minulého týždňa má byť dostupný a zbalený");
                    past.querySelector("summary").click();
                    if (!past.open || bounds("weeklyMissionRecap").height === 0)
                        throw Error("Výsledok minulého týždňa sa nedá rozbaliť");
                    if (bounds("weeklyMission").right > document.documentElement.clientWidth
                        || bounds("weeklyMissionProgress").right > bounds("weeklyMission").right
                        || past.querySelector("summary").getBoundingClientRect().height < 44)
                        throw Error("Misia sa nezmestí do šírky alebo má malý dotykový cieľ");
                    past.open = false;
                    renderWeeklyMission(null);
                    $("community").open = false;
                    setView("now");
                }""")
                print(f"✓ poradie kariet, šírka misie a dotykové ovládanie pri {width} px")
            pg.set_viewport_size({"width": 1024, "height": 768})
            pg.evaluate("""() => {
                const box=id=>$(id).getBoundingClientRect();
                // zoznam okolia je v paneli (Overhaul 2027), na Oblohe sú vedľa seba radar a karta
                if(box("stage").right>box("hero").left)
                    throw Error("Lov nemá na širokom okne radar a detail vedľa seba");
                setView("col");
                if(box("atlasSection").right>document.querySelector(".collectionOverview").getBoundingClientRect().left)
                    throw Error("Zbierka a komunita nie sú na iPade vedľa seba");
                const saved=LOG;
                try{
                    LOG=[{t:Math.floor(Date.now()/1000),ty:"A320"}];
                    setView("journal");
                    if(!$("journalRecent").textContent.includes("A320"))
                        throw Error("V Denníku chýba zaznamenané pozorovanie");
                    if(box("journalRecent").right>document.documentElement.clientWidth)
                        throw Error("Pozorovania presahujú displej");
                    $("logDiscover").click();
                    $("b-wrapped-journal").click();
                    if(!$("wrap").classList.contains("on"))throw Error("Týždeň sa z Denníka neotvoril");
                    $("wclose").click();
                }finally{LOG=saved}
                setView("col");
            }""")
            pg.set_viewport_size({"width": 390, "height": 844})
            pg.evaluate("""() => {
                if(S.view!=="col"||document.querySelector(".collectionOverview").getBoundingClientRect().top<$("atlasSection").getBoundingClientRect().bottom)
                    throw Error("Po zúžení okna sa nezachovala záložka a poradie Zbierky");
                setView("now");
            }""")
            print("✓ iPad na šírku, návrat na mobil a zdieľaný týždeň z Denníka aj Zbierky")
            pg.evaluate("""() => {
                const [selected, waved, untouched] = ["4ca123", "49d3c1", "abc123"].map(hex=>({hex, el: 30, bear: 90, alt: 10000, type: "B738"}));
                const oldTop = S.top;
                try {
                    S.top = selected;
                    $("list").nearOrder=null; $("list").nearGroups=null; $("nearSheet").showModal();
                    SOC.waved["2000-01-01"+untouched.hex] = "👋";
                    renderList([selected, waved, untouched]);
                    const row = hex => $("list").querySelector('[data-hex="'+hex+'"]');
                    if ($("list").querySelector(".nearWaved")) throw Error("Stará história sa zobrazuje ako dnešná");
                    SOC.waved[dayKey()+waved.hex] = "👋";
                    renderList([selected, waved, untouched]);
                    const marked = row(waved.hex);
                    if (!marked.querySelector(".nearWaved") || !marked.getAttribute("aria-label").includes("Dnes zamávané")
                        || row(untouched.hex).querySelector(".nearWaved"))
                        throw Error("Zoznam nerozlišuje dnešné mávnutie");
                } finally {
                    $("nearSheet").close();
                    delete SOC.waved[dayKey()+waved.hex];
                    delete SOC.waved["2000-01-01"+untouched.hex];
                    S.top = oldTop;
                    renderList(S.list);
                }
            }""")
            pg.set_viewport_size({"width": 320, "height": 844})
            pg.evaluate("""() => {
                const flight = S.list.find(a=>a.hex==="4ca123");
                if (!flight) throw Error("Chýba skúšobný Boeing");
                S.pick=flight.hex; tick(true);
                const selected=S.top;
                void doWave("👋");
                if (!$("firstWaveResult").textContent.includes("Spracúvam"))
                    throw Error("Mávnutie nemá okamžitú odozvu");
                if (S.top!==selected) throw Error("Zmenil sa vybraný let");
            }""")
            pg.wait_for_function("() => !$('waveResultCard').hidden && !SOC.inflight", timeout=7000)
            pg.locator("#cardM.on").wait_for(state="visible")
            # Pri prvom úlovku typu má prednosť pôvodná hádanka alebo odhalenie.
            pg.wait_for_function("() => document.querySelector('#cardBig h2') || document.querySelector('#cardBig [data-guess-skip]')", timeout=7000)
            if pg.locator("#cardBig [data-guess-skip]").count():
                pg.click("#cardBig [data-guess-skip]")
            pg.locator("#cardBig h2").wait_for(timeout=7000)
            pg.evaluate("""async () => {
                const h=$("cardBig").querySelector("h2");
                const illustration=$("cardBig").querySelector(".holoWrap svg");
                if (h.textContent!=="Boeing 737-800" || !illustration.textContent.includes("ATLAS OBLOHY")
                    || !COL.types.B738.ver || COL.types.B738.n!==1)
                    throw Error("Odhalenie nesedí s overeným úlovkom");
                const w=illustration.getBoundingClientRect();
                if (w.left<0 || w.right>document.documentElement.clientWidth)
                    throw Error("Kartička preteká na 320 px");
                const first=COL.types.B738;
                first.forms={...first.forms,n:100,g:200};
                first.coverForm="-";
                openCard("B738",undefined,"n");
                const root=$("cardBig"),form=()=>root.querySelector(".holoWrap svg").dataset.cardForm;
                if(form()!=="n"||first.coverForm!=="-")throw Error("Odhalenie zmenilo uložený vzhľad");
                const golden=root.querySelector('[data-card-form-choice="g"]');
                golden.click();
                if (form()!=="g" || golden.getAttribute("aria-pressed")!=="true"
                    || LS.get("ctl_col",{}).types.B738.coverForm!=="g"
                    // forma s vlastnou celoplošnou maľbou: nový obrázok bez tónovania a kresleného počasia (v247)
                    || !root.querySelector(".holoWrap image").getAttribute("href").includes("/b738-full-g.webp")
                    || root.querySelector(".holoWrap [data-card-tint],.holoWrap [data-card-fx]"))
                    throw Error("Výber formy nezmenil ilustráciu alebo sa neuložil");
                // forma bez vlastnej maľby: ilustrácia typu ostáva, forma sa prejaví tónom (v108)
                const tinted=document.createElement("template");
                tinted.innerHTML=cardSVG("B738",{...first,forms:{d:1},coverForm:"d"});
                if (!tinted.content.querySelector("image").getAttribute("href").includes("/b738-original.webp")
                    || !tinted.content.querySelector('[data-card-tint="d"]'))
                    throw Error("Forma bez vlastnej maľby stratila tónovanie");
                if (root.querySelector('[data-card-form-choice="z"]'))throw Error("Zamknutá forma sa dá vybrať");
                openCard("B738");
                if (form()!=="g")throw Error("Pri opätovnom otvorení sa stratil zvolený vzhľad");
                const parsed=document.createElement("template");
                for(const [n,level] of [[1,1],[5,2],[20,3],[60,4]]){
                    parsed.innerHTML=cardSVG("B738",{...first,n,shiny:1});
                    const card=parsed.content.firstElementChild;
                    if (+card.dataset.cardLevel!==level || card.dataset.cardTier!=="c" || card.dataset.cardForm!=="g"
                        || card.querySelectorAll('[data-level-star="earned"]').length!==level
                        || card.querySelectorAll('[data-level-star="empty"]').length!==4-level
                        || !card.querySelector("[data-card-foil]") || !card.textContent.includes("LESKLÁ"))
                        throw Error("Forma, vzácnosť, lesk alebo hviezdy sa na kartičke stratili");
                }
                parsed.innerHTML=cardSVG("A388",null,{artHref:""});
                if (parsed.content.querySelector("[data-level-star],[data-card-foil]"))
                    throw Error("Zamknutá kartička vyzerá ako získaná");
                const testTiers=["A320","AT76","A388","F16","B779"];
                for(const type of testTiers){
                    const sample=document.createElement("div");
                    sample.style.cssText="position:fixed;visibility:hidden;width:220px";
                    sample.innerHTML=cardSVG(type,{n:1},{artHref:""});
                    document.body.append(sample);
                    const text=sample.querySelector("[data-card-tier-label]");
                    const box=text.getBBox();
                    if (box.x+box.width>385) throw Error("Štítok vzácnosti preteká z rámu");
                    sample.remove();
                }
                const social=SOC.data;
                SOC.data={relay:[{type:"B738",k:"TT",other:"TN",t:Date.now()}]};
                try{
                    parsed.innerHTML=cardSVG("B738",{...first,ver:1},{artHref:""});
                    if (!parsed.content.querySelector("[data-relay-seal]"))
                        throw Error("Overená štafeta v kartičke chýba");
                }finally{SOC.data=social}
                const svg=await cardExportSVG("B738",shownCard(first),{public:true});
                if (new DOMParser().parseFromString(svg,"image/svg+xml").querySelector("parsererror"))
                    throw Error("Export kartičky neobsahuje platné SVG");
                if (!svg.includes('href="data:image/webp;base64,') || !svg.includes("Zlatá hodinka"))
                    throw Error("Export nepriložil ilustráciu zvolenej formy");
                window.savedCardAsset=null;
                shareBlob=async(blob,name,caption)=>{window.savedCardAsset={blob,name,caption};};
                $("cardShare").click();
            }""")
            for _ in range(30):
                if pg.evaluate("() => (window.savedCardAsset?.blob.size || 0) > 1000"):
                    break
                pg.wait_for_timeout(100)
            else:
                raise AssertionError("Export kartičky nevytvoril obrázok")
            pg.evaluate("""async () => {
                const {blob,caption}=window.savedCardAsset;
                const img=await createImageBitmap(blob);
                if(img.width!==1080||img.height!==1920||!caption.includes("/s/c/B738"))
                    throw Error("Zdieľanie neexportovalo zobrazenú kartu");
                img.close();
                $("cardCollection").click();
                if(S.view!=="col"||!$("c-types").querySelector('[data-k="B738"] [data-card-form="g"]'))
                    throw Error("Prvý úlovok alebo zvolená forma chýba v Zbierke");
            }""")
            pg.evaluate("""async () => {
                setView("now");
                const previous = S.top;
                const source = S.list.find(a => a.hex === "4ca123");
                const second = {...source, hex:"4ca124", type:"B738"};
                S.top = second;
                await doWave("👋");
                if (COL.types.B738.n!==2 || !$("firstWaveResult").textContent.includes("2 z 5")
                    || $("cardM").classList.contains("on"))
                    throw Error("Ďalší stroj nepridal postup alebo znovu otvoril odhalenie");
                if ($("waveOpenLog").hidden) throw Error("Po mávnutí chýba odkaz na stretnutie");
                $("waveOpenLog").click();
                if (S.view!=="journal"||!$("logSheet").open||
                    document.activeElement?.id!=="logSheetTitle"||
                    !document.querySelector('[data-log="4ca124:0"]'))
                    throw Error("Odkaz po mávnutí neotvoril uložené stretnutie");
                const cardLink=$("logSheet").querySelector("[data-log-card]");
                cardLink.click();
                if($("logSheet").open||!$("cardM").classList.contains("on"))
                    throw Error("Detail stretnutia a kartička sa prekrývajú");
                $("cardClose").click();
                if(!$("logSheet").open||$("cardM").classList.contains("on")||
                    document.activeElement!==cardLink)
                    throw Error("Zatvorenie kartičky nevrátilo pôvodné stretnutie");
                $("logSheet").close();
                setView("now");
                S.top = second;
                await doWave("👋");
                if (COL.types.B738.n!==2 || !$("firstWaveResult").textContent.includes("Dnes už zamávané"))
                    throw Error("Opakované mávnutie tomu istému stroju zmenilo úroveň");
                if (!cardCatchProgress("B738",{n:5}).includes("Nová hviezda")
                    || cardStarMilestone("B738",{n:5})!==2 || cardStarMilestone("B738",{n:6})!==0
                    || !cardCatchProgress("B738",{n:60}).includes("do striebornej prestíže")
                    || !cardCatchProgress("B738",{n:100}).includes("Strieborná prestíž")
                    || !cardCatchProgress("B738",{n:250}).includes("Platinová prestíž"))
                    throw Error("Chybná spätná väzba pri novej alebo poslednej hviezde");
                S.top = previous;
                openCard("B738");
                if (!$("cardBig").querySelector(".cardFirstCatch")?.textContent.includes("Prvé stretnutie"))
                    throw Error("Chýba skutočný prvý úlovok");
                Object.defineProperty(navigator,"share",{configurable:true,value:async data=>{window.sharedCardLink=data.url}});
                $("cardBig").querySelector("[data-card-link]").click();
                if (!window.sharedCardLink.includes("/s/c/B738")) throw Error("Zdieľaný odkaz nesedí");
                $("cardClose").click();
                location.hash = "karta=A320";
            }""")
            pg.locator("#cardM.on.locked .lockSil > svg").wait_for(timeout=5000)
            pg.evaluate("""() => {
                if(S.view!=="col" || COL.types.A320 || location.hash || !$("cardBig").querySelector('[data-hunt-pick="A320"]'))
                    throw Error("Zdieľaný odkaz neotvoril správnu neulovenú kartičku");
                closeModal($("cardM"));
                if($("cardM").classList.contains("on")||$("cardM").classList.contains("locked")||
                    $("cardShare").style.display==="none")
                    throw Error("Zatvorenie Atlasu nezjednotilo stav kartičky");
            }""")
            print("✓ druhý stroj, opakované mávnutie, hviezdy a otvorenie zdieľanej kartičky")
            pg.evaluate("""async () => {
                const cases=[cardSVG("B738",{n:1,ver:1}),cardSVG("B738",null),cardSVG("A321",{n:1}),cardMini("A321",{n:0,gift:{from:"Spotter"}})];
                if (!cases.every(svg=>svg.includes('viewBox="0 0 420 588"'))||!cases.slice(0,3).every(svg=>svg.includes("ATLAS OBLOHY"))
                    || !cases[1].includes("Neulovená") || !cases[3].includes("Darovaná kópia"))
                    throw Error("Karty nepoužívajú jednotný rám alebo správny stav");
                const realPost=apiPost;
                const stamp=Date.now();
                const body={hex:"def123",type:"B738",t:stamp};
                SOC.waveHex=body.hex;
                LS.set("ctl_wq",[{d:dayKey(),b:body}]);
                try{
                    apiPost=async (path, body, readJSON)=> {
                        if(path!=="/api/wave")return realPost(path,body,readJSON);
                        if(!LS.get("ctl_wq",[]).some(x=>x.b.hex===body.hex))
                            throw Error("Fronta zmizla ešte pred odpoveďou");
                        return {status:200,ok:true,data:{ok:true,ver:0,why:"bez GPS"}};
                    };
                    await flushWq();
                    if(LS.get("ctl_wq",[]).length||!$("firstWaveResult").textContent.includes("Neoverené stretnutie: bez GPS"))
                        throw Error("Ukončené overenie stále čaká");
                    LS.set("ctl_wq",[{d:"2000-01-01",b:{...body,t:946684800000}}]);
                    await flushWq();
                    if(LS.get("ctl_wq",[]).length||!$("firstWaveResult").textContent.includes("vypršal"))
                        throw Error("Vypršaná fronta nemá konečný stav");
                }finally{apiPost=realPost;LS.set("ctl_wq",[]);}
            }""")
            print("✓ spoločný rám aj stavy odloženého mávnutia")
            pg.evaluate("""async () => {
                setView("col");
                delete COL.albums;
                const t=Date.now();
                COL.cx.legacy={t,al:"RYR",dc:"it",oc:"AT",dest:"Rím",call:"RYR12"};
                const albums=collectionAlbums();
                const duplicate=rememberAlbumCatch({al:"RUK",dc:"IT"},albums,true);
                const fresh=rememberAlbumCatch({t,al:"WMT",dc:"FR",oc:"AT",dest:"Paríž",call:"WMT123"},albums,true);
                rememberAlbumCatch({al:"UNKNOWN",dc:""},albums,true);
                delete COL.cx.legacy;
                if (duplicate.length||fresh.length!==2||Object.keys(albums.airlines).length!==2||
                    !albums.destinations.IT||!albums.destinations.FR||albums.destinations.AT)
                    throw Error("Pas alebo alias aerolinky ráta objav dvakrát");
                hangarTabSet("spec");
                $("c-types").querySelector('[data-m="sets"]').click();
                if ($("c-types").querySelector('[data-alb="al"],[data-alb="ct"],.journalMapCard'))
                    throw Error("Denník sa duplikuje v zbierke");
                journalWaveReward(fresh);
                if ($("waveJournalResult").hidden||!$("waveJournalResult").textContent.includes("2 nové objavy"))
                    throw Error("Na mávnutí chýba vstup do Denníka");
                $("waveJournalResult").click();
                await journalAssets.world.pending;
                const host=$("journalAlbum");
                const map=host.querySelector(".journalMapStage svg");
                if (S.view!=="journal"||!map?.querySelector('[data-journal-entry="FR"].fresh .journalPulse')||
                    !map.querySelector('[data-journal-entry="IT"]')||map.querySelector('[data-journal-entry="AT"]')||
                    !host.textContent.includes("Taliansko")||!host.textContent.includes("Francúzsko")||
                    !$("passSheet").open||albums.destinations.FR.fresh)
                    throw Error("Mapa, jednorazové odhalenie alebo historické pečiatky vyzerajú nesprávne");
                host.querySelector('[data-journal-map="europe"]').click();
                if (!(host.querySelector(".journalMapStage svg").viewBox.baseVal.width<500))
                    throw Error("Mapa sa nepriblížila na Európu");
                const stamp=host.querySelector('button[data-journal-entry="FR"]');
                stamp.click();
                if (!$("journalDetail").open||$("passSheet").open||$("journalDetailTitle").textContent!=="Francúzsko"||
                    !$("journalDetailBody").textContent.includes("WMT123"))
                    throw Error("Pečiatka stratila detail prvého letu alebo nechala dve okná otvorené");
                const detailClosed=new Promise(resolve=>$("journalDetail").addEventListener("close",resolve,{once:true}));
                $("journalDetail").close();
                await detailClosed;
                if (!$("passSheet").open||document.activeElement!==stamp||
                    !(host.querySelector(".journalMapStage svg").viewBox.baseVal.width<500))
                    throw Error("Návrat z pečiatky stratil pas, fokus alebo priblíženie mapy");
                $("passSheet").close();
                // aerolinky sa zbierajú ďalej, ale album je v Hangári (Denník = chronológia)
                setView("col");
                await journalAssets.brands.pending;
                const air=$("airlineAlbum");
                if (air.querySelector('.journalBrand.owned[data-journal-entry="RYR"] .journalMonogram')?.textContent!=="RYR"||
                    air.querySelector('.journalBrand.fresh[data-journal-entry="WZZ"] .journalMonogram')?.textContent!=="WZZ"||
                    air.querySelector(".journalBrand img")||!air.textContent.includes("Wizz Air"))
                    throw Error("Album neukázal typografické značky a nové odhalenia");
                air.querySelector('button[data-journal-entry="RYR"]').click();
                if (!$("journalDetailBody").textContent.includes("Waterford")||
                    !$("journalDetailBody").querySelector(".journalSource"))
                    throw Error("Kartička aerolinky nemá zaujímavosť");
                $("journalDetail").close();
                air.querySelector('[data-journal-filter="all"]').click();
                for(const code of ["MSC","MNE","AXE","TVS","PGT","KMM","UZB"]){
                    if(air.querySelector('[data-journal-entry="'+code+'"] .journalMonogram')?.textContent!==code)
                        throw Error("V katalógu chýba značka dopravcu "+code);
                }
                for(const code of ["JAL","LOT","KMM","UZB"]){
                    air.querySelector('button[data-journal-entry="'+code+'"]').click();
                    if(!$("journalDetailBody").querySelector(".journalFact")||!$("journalDetailBody").querySelector(".journalSource"))
                        throw Error("V katalógu chýba zaujímavosť alebo zdroj dopravcu "+code);
                    $("journalDetail").close();
                }
                if (air.querySelector(".journalAirlines").getBoundingClientRect().right>document.documentElement.clientWidth)
                    throw Error("Album preteká mimo obrazovku");
                journalFilter="mine";
                setView("col");
                hangarTabSet("cards");
            }""")
            for width in (320, 1440):
                pg.set_viewport_size({"width": width, "height": 900})
                pg.evaluate("""(width) => {
                    setView("journal");
                    const page=$("v-journal").getBoundingClientRect();
                    if(page.left<12||page.right>width-12)throw Error("Denník preteká pri "+width+" px");
                    openPassSheet();
                    const sheet=$("passSheet").getBoundingClientRect();
                    const map=$("journalAlbum").querySelector(".journalMapStage").getBoundingClientRect();
                    if(map.height>431||map.right>sheet.right||sheet.right>width||sheet.left<0)
                        throw Error("Mapa pasu preteká pri "+width+" px");
                    $("passSheet").close();
                    setView("col");
                    renderAirlineAlbum();
                    const cards=$("airlineAlbum").querySelectorAll(".journalBrand");
                    if(cards.length<2||cards[0].getBoundingClientRect().top!==cards[1].getBoundingClientRect().top)
                        throw Error("Dve logá sa nezmestia vedľa seba pri "+width+" px");
                }""", width)
            pg.set_viewport_size({"width": 390, "height": 844})
            pg.emulate_media(reduced_motion="reduce")
            pg.evaluate("""() => {
                const before=$("fx").children.length;
                setView("now");confetti(90);
                if($("fx").children.length!==before)throw Error("Obmedzenie pohybu nezastavilo konfety");
            }""")
            pg.evaluate("""async () => {
                const aircraft={hex:"aa123b",call:"QFA123",el:25,type:"B789"};
                let complete;
                S.meta.set(aircraft.hex,{call:aircraft.call,pending:new Promise(resolve=>{complete=resolve;})});
                waveBatchStart(aircraft.hex);
                SOC.waveHex=aircraft.hex;
                tryCatch(aircraft);
                waveBatchEnd();
                S.meta.set(aircraft.hex,{call:aircraft.call,route:{callsign_icao:aircraft.call,
                  origin:{country_iso_name:"AT"},destination:{country_iso_name:"AU",municipality:"Sydney",iata_code:"SYD"}}});
                complete();
                await new Promise(resolve=>setTimeout(resolve,0));
                if (COL.cx[aircraft.hex].dc!=="AU"||!COL.albums.destinations.AU)
                    throw Error("Neskorá trasa nedoplnila pas");
                setView("journal");
                openPassSheet();
                const glow=$("journalAlbum").querySelector('[data-journal-entry="AU"].fresh .journalPulse');
                if(!glow||getComputedStyle(glow).animationName!=="none")
                    throw Error("Mapa nerešpektuje obmedzenie pohybu");
                $("passSheet").close();
                if(!$("logFeed").querySelector('[data-log="aa123b:0"]'))
                    throw Error("Stretnutie chýba v prúde Denníka");
                if(catchAirline({call:"SAF123"},{callsign_icao:"SAF123",airline:{icao:"SAF",name:"Test Airways"}}).an!=="Test Airways"||
                    catchAirline({call:"SAF123"},{callsign_icao:"SAF124",airline:{icao:"SAF",name:"Test Airways"}}).an)
                    throw Error("Katalóg nerozlišuje overený ICAO kód a cudziu trasu");
                setView("col");
            }""")
            pg.emulate_media(reduced_motion="no-preference")
            print("✓ mapa, logá, prvý úlovok, oneskorená trasa a obmedzenie pohybu")
            pg.evaluate("""() => {
                const aircraft={hex:"abc149",type:"ZZZZ",el:28};
                S.meta.set(aircraft.hex,{ac:{mode_s:"abc148",icao_type:"M600"}});
                if(planeType(aircraft)||planeType({...aircraft,priv:true})||normalizeType("UNKN"))
                    throw Error("Typ sa nesmie doplniť z iného lietadla alebo z náhradného kódu");
                waveBatchStart(aircraft.hex);
                tryCatch({...aircraft,type:""});
                WB.result="Overený úlovok";
                waveBatchEnd();
                if (!$("firstWaveResult").textContent.includes("typ lietadla sa nepodarilo určiť"))
                    throw Error("Chýba vysvetlenie neznámeho typu");
                const n=COL.n,pts=COL.pts;
                waveBatchStart(aircraft.hex);
                toast("Test odmeny","Test popisu");
                toast("Test odmeny","Test popisu");
                toast("Test pokroku","<b>bez HTML</b>");
                WB.result="Overené stretnutie";
                waveBatchEnd();
                if ($("waveRewardDetails").hidden||$("waveRewardList").children.length!==2
                    ||!$("waveRewardList").textContent.includes("Test popisu")
                    ||$("waveRewardList").querySelector("b"))
                    throw Error("Odmeny po mávnutí chýbajú, sú duplicitné alebo vkladajú HTML");
                waveBatchStart(aircraft.hex);
                waveBatchEnd();
                if (!$("waveRewardDetails").hidden||$("waveRewardList").children.length)
                    throw Error("Staré odmeny zostali pri ďalšom mávnutí");
                S.meta.set(aircraft.hex,{ac:{mode_s:"ABC149",icao_type:" m600 "}});
                const type=planeType(aircraft);
                if(type!=="M600"||planeType({...aircraft,priv:true})||planeType({...aircraft,type:"at45"})!=="AT43")
                    throw Error("Chybné poradie zdrojov typu");
                waveBatchStart(aircraft.hex);
                tryCatch({...aircraft,type});
                tryCatch({...aircraft,type});
                waveBatchEnd();
                if(COL.cx[aircraft.hex].ty!==type||COL.types[type].name!=="Piper M500/M600"
                    ||COL.types[type].n!==1||COL.n!==n||COL.pts!==pts)
                    throw Error("Doplnenie typu zmenilo počet úlovkov alebo body");
            }""")
            print("✓ dohľadanie typu podľa transpondéra a doplnenie zaznamenaného úlovku")
            pg.evaluate("""() => {
                const [glider]=normReadsb({ac:[{hex:"abc150",t:"GLID",lat:48.15,lon:17.11,alt_baro:2000}]});
                for(const [mode_s,type] of [["abc151","L-13 BLANIK"],["abc150","L-23 Super Blanik"]]){
                    S.meta.set(glider.hex,{ac:{mode_s,icao_type:"GLID",type}});
                    if(planeType(glider)) throw Error("Iný vetroň dostal kartičku Blaníka");
                }
                S.meta.set(glider.hex,{ac:{mode_s:glider.hex,icao_type:"GLID",type:"L-13 BLANIK"}});
                if(planeType(glider)!=="BL13"||planeType({...glider,priv:true})||planeType({...glider,type:"L13S"})!=="L13S")
                    throw Error("Modely vetroňov sa zamenili alebo unikli súkromné údaje");
                for(const code of ["Z43","BL13","L13S","C140","D328","M600"]){
                    openLocked(code);
                    if(!$("cardBig").querySelector(".lockSil svg")||!$("cardBig").textContent.includes(CAT[code].fact))
                        throw Error("Chýba karta Atlasu "+code);
                    $("cardClose").click();
                }
                const extras=cardExtras("BL13",{n:1});
                if(!extras.includes(CAT.BL13.fact)||extras.includes("Dolet")||CAT.B3XM.year!==2021)
                    throw Error("Nesprávne údaje v kartičke");
            }""")
            print("✓ aeroklubové karty a rozlíšenie vetroňov")
            src = pg.evaluate("S.src||''")
            if "Čo to letí" not in src:
                errs.append("lietadlá neprišli z vlastného servera: " + src)
            ok = pg.evaluate("""async () => {
                await document.fonts.load("16px Inter");
                return document.fonts.check("16px Inter");
            }""")
            if not ok:
                errs.append("písmo Inter sa nenačítalo z appky")
            # Prezývka sa ukladá samostatne, ešte pred prvým mávnutím.
            nick_ctx = b.new_context(viewport={"width": 390, "height": 844}, is_mobile=True,
                                     geolocation={"latitude": 48.15, "longitude": 17.11}, permissions=["geolocation"])
            nick_ctx.route(lambda url: url.startswith(("http://", "https://")), stub)
            profile = {"name": "Spotter", "managed": False, "kid": False}
            nick_ctx.route("**/api/hello", lambda route: route.fulfill(json={
                "tok": "test-nick-token", "pid": "test-profile", "fk": "test-key", "epoch": 0, "nickname": profile
            }, headers={"access-control-allow-origin": "*"}))
            def save_nickname(route):
                body = json.loads(route.request.post_data)
                assert body["tok"] == "test-nick-token"
                profile.update(name=body["nick"], managed=True)
                route.fulfill(json={"ok": True, "nick": profile["name"]}, headers={"access-control-allow-origin": "*"})
            nick_ctx.route("**/api/nick", save_nickname)
            nick_page = nick_ctx.new_page()
            nick_page.on("pageerror", lambda e: errs.append("PAGEERROR prezývka " + str(e)))
            nick_page.add_init_script("localStorage.setItem('ctl_onb','1')")
            nick_page.goto("http://localhost:8799/index.html")
            nickname_dialog = nick_page.locator("#nickDialog")
            nickname_dialog.wait_for(state="visible")
            nick_page.locator("#nickLater").click()
            assert not nickname_dialog.is_visible()
            nick_page.evaluate("() => lsFlush()")
            nick_page.reload()
            nick_page.wait_for_function("() => SOC.authVerified")
            nick_page.wait_for_timeout(1700)
            assert not nickname_dialog.is_visible()
            nick_page.evaluate("() => { LS.set('ctl_nick_prompt',0); scheduleNicknamePrompt(); }")
            nickname_dialog.wait_for(state="visible")
            nick_page.locator("#nick").fill("  sPoTtEr  ")
            nick_page.locator("#nickSave").click()
            assert "inú prezývku" in nick_page.locator("#nickStatus").inner_text()
            nick_page.locator("#nick").fill("Vetronár")
            nick_page.locator("#nickSave").click()
            nickname_dialog.wait_for(state="hidden")
            assert nick_page.evaluate("() => LS.get('ctl_nick','')") == "Vetronár"
            nick_page.evaluate("() => { LS.set('ctl_nick',''); lsFlush(); }")
            nick_page.reload()
            nick_page.wait_for_function("() => LS.get('ctl_nick','') === 'Vetronár'")
            assert not nickname_dialog.is_visible()
            nick_page.evaluate("() => { setView('col'); settingsOpen(); }")
            nick_page.locator("#nickEdit").click()
            assert nick_page.locator("#nick").input_value() == "Vetronár"
            nick_page.locator("#nickLater").click()
            profile.update(name="", managed=False, kid=True)
            nick_page.evaluate("() => { LS.set('ctl_kid',true); lsFlush(); }")
            nick_page.reload()
            nick_page.wait_for_function("() => SOC.profileNickname?.kid")
            assert not nickname_dialog.is_visible()
            assert nick_page.locator("#nickSettings").is_hidden()
            nick_ctx.close()
            print("✓ výzva pre Spotter, uloženie a zmena prezývky, obnovenie zo servera a detský režim")
            # Nový prehliadač najprv načíta pozvánku bez registrácie a potom obnoví ten istý účet.
            account_ctx = b.new_context(viewport={"width": 390, "height": 844}, is_mobile=True,
                                        user_agent="Mozilla/5.0 (iPhone) AppleWebKit/605.1.15 Mobile WhatsApp/2.25.2")
            account_ctx.route(lambda url: url.startswith(("http://", "https://")), stub)
            account_ctx.route("**/api/account/status", lambda route: route.fulfill(json={"rollout": "public"},
                              headers={"access-control-allow-origin": "*"}))
            old_id = "v2existingaccountfixture1234"
            old_tok = "original-account-token"
            starts, restores, hellos = [], [], []
            snapshot = {"ctl_col": {"hex": {}, "types": {"A320": {"n": 1}}, "pts": 60, "mi": 21, "n": 1, "ach": {}},
                        "ctl_log": [{"type": "A320"}], "ctl_nick": "Vetronár"}
            def account_start(route):
                starts.append(json.loads(route.request.post_data))
                route.fulfill(json={"challenge": "mock-challenge"}, headers={"access-control-allow-origin": "*"})
            def account_finish(route):
                restores.append(json.loads(route.request.post_data))
                route.fulfill(json={"id": old_id, "tok": old_tok, "pid": "original-profile", "fk": "test-key",
                                    "epoch": 0, "rev": 2, "backup": snapshot},
                              headers={"access-control-allow-origin": "*"})
            def account_hello(route):
                hellos.append(json.loads(route.request.post_data))
                route.fulfill(json={"tok": old_tok, "pid": "original-profile", "fk": "test-key", "epoch": 0,
                                    "nickname": {"name": "Vetronár", "kid": False, "managed": True}},
                              headers={"access-control-allow-origin": "*"})
            account_ctx.route("**/api/account/start", account_start)
            account_ctx.route("**/api/account/finish", account_finish)
            account_ctx.route("**/api/hello", account_hello)
            account_page = account_ctx.new_page()
            account_page.on("pageerror", lambda e: errs.append("PAGEERROR konto " + str(e)))
            account_page.goto("http://localhost:8799/index.html?r=ABCDEFGHIJKLMNOP")
            account_page.locator("#accountOnboarding").wait_for(state="visible")
            account_page.wait_for_function("() => accountNeedsChoice()")
            assert not hellos
            account_page.locator("#accountOnboarding").click(force=True)
            account_page.locator("#accountEmail").fill("pilot@example.com")
            account_page.locator("#accountContinue").click()
            account_page.locator("#accountCode").fill("12345678")
            with account_page.expect_navigation():
                account_page.locator("#accountContinue").click()
            account_page.wait_for_function("() => SOC.authVerified && COL.pts === 60 && COL.mi === 21")
            assert account_page.evaluate("() => LS.get('ctl_log',[])[0].type") == "A320"
            assert account_page.evaluate("() => LS.get('ctl_ref','')") == "ABCDEFGHIJKLMNOP"
            assert account_page.evaluate("() => LS.get('ctl_cid','')") == old_id
            assert starts == [{"mode": "login", "email": "pilot@example.com"}]
            assert restores == [{"mode": "login", "challenge": "mock-challenge", "code": "12345678"}]
            assert hellos and all(hello["id"] == old_id for hello in hellos)
            print("✓ vstup z WhatsAppu nevytvorí nový účet a obnoví pôvodnú zbierku i pozvánku")
            account_ctx.close()
            atlas_ctx = b.new_context(viewport={"width": 390, "height": 844}, is_mobile=True,
                                      geolocation={"latitude": 48.15, "longitude": 17.11}, permissions=["geolocation"])
            atlas_ctx.route(lambda url: url.startswith(("http://", "https://")), stub)
            rank = {"sc": 40, "rank": 24, "n": 8, "gap": 3}
            def serve_atlas(route):
                data = json.loads(route.request.post_data or "{}")
                assert data.get("k", "") == ""
                route.fulfill(json={"top": [{"nick": "Vetronár", "rank": 1, "sc": 500}],
                                    "me": rank, "nearby": [
                                        {"nick": "Súper", "rank": rank["rank"] - 1, "sc": rank["sc"] + rank["gap"]},
                                        {**rank, "me": True}
                                    ]}, headers={"access-control-allow-origin": "*"})
            atlas_ctx.route("**/api/atlasy", serve_atlas)
            atlas_page = atlas_ctx.new_page()
            atlas_page.on("pageerror", lambda e: errs.append("PAGEERROR Atlas SR " + str(e)))
            atlas_page.add_init_script("localStorage.setItem('ctl_onb','1')")
            atlas_page.goto("http://localhost:8799/index.html")
            atlas_page.evaluate("() => setView('col')")
            atlas_page.locator("#goAtlas").click()
            atlas_page.locator("#atlasRankDialog").wait_for(state="visible")
            assert "24." in atlas_page.locator("#atlasNearby").inner_text()
            assert "Vetronár" in atlas_page.locator("#atlasPodium").inner_text()
            assert "4 atlasové body" in atlas_page.locator("#atlasMineText").inner_text()
            assert "nerátajú" in atlas_page.locator(".atlasExplain").inner_text()
            atlas_page.locator(".atlasExplain [data-score-help]").click()
            atlas_page.locator("#scoreHelp").wait_for(state="visible")
            atlas_page.locator("#scoreHelpClose").click()
            atlas_page.locator("#atlasRankClose").click()
            rank.update(sc=48, rank=22, n=9, gap=5)
            atlas_page.evaluate("() => markVerifiedWave({ver:1,atlasPoints:8,type:'A320'})")
            atlas_page.wait_for_function("() => $('atlasWaveText').textContent.includes('24. → 22.')")
            atlas_page.evaluate("() => setView('col')")
            atlas_page.locator("#goAtlas").click()
            assert "22." in atlas_page.locator("#atlasMineText").inner_text()
            atlas_ctx.close()
            print("✓ Atlas SR z Lovu aj Zbierky, najbližší súper a okamžitý posun po overenom type")
            brand_ctx = b.new_context(viewport={"width": 320, "height": 660}, is_mobile=True,
                                       geolocation={"latitude": 48.15, "longitude": 17.11}, permissions=["geolocation"])
            brand_ctx.route(lambda url: url.startswith(("http://", "https://")), stub)
            brand_page = brand_ctx.new_page()
            brand_page.on("pageerror", lambda e: errs.append("PAGEERROR značka " + str(e)))
            brand_page.goto("http://localhost:8799/index.html")
            brand_page.locator("#onbTitle").wait_for(state="visible")
            assert brand_page.locator("#onbTitle").inner_text() == "Pozri hore."
            assert brand_page.locator("#go").inner_text() == "Čo letí nado mnou?"
            brand_page.evaluate("localStorage.setItem('ctl_onb','1')")
            brand_page.reload()
            brand_page.evaluate("""() => {
                LS.set("ctl_nick","Vetronár");
                LS.set("ctl_kid",false);
                COL.types.A320={n:1,ver:1,name:"Airbus A320",first:Date.now()};
                COL.n=1;
                setView("col");
            }""")
            brand_page.locator("#profileProgress > summary").click()
            assert brand_page.locator("#spotterIdentityName").inner_text() == "Vetronár"
            assert brand_page.locator("#spotterTypes").inner_text() == "1"
            brand_page.locator("#spotterOpen").click()
            assert brand_page.locator("#spotterPreviewName").inner_text() == "Moja obloha"
            brand_page.locator("#spotterShareName").check()
            assert brand_page.locator("#spotterPreviewName").inner_text() == "Vetronár"
            brand_page.locator("#spotterClose").click()
            brand_page.locator("#spotterOpen").click()
            assert brand_page.locator("#spotterPreviewName").inner_text() == "Moja obloha"
            brand_page.evaluate("""() => {
                window.testedSpotterCard = null;
                shareBlob=async (blob,name,text)=>{
                    const image=await createImageBitmap(blob);
                    window.testedSpotterCard={name,text,width:image.width,height:image.height};
                    image.close();
                };
            }""")
            brand_page.locator("#spotterShare").click()
            brand_page.wait_for_function("() => testedSpotterCard")
            export = brand_page.evaluate("() => testedSpotterCard")
            assert export["name"] == "moja-obloha.png" and export["width"] == 1080 and export["height"] == 1350
            assert "Vetronár" not in export["text"] and "Pozri hore." in export["text"]
            brand_page.evaluate("""() => { LS.set("ctl_kid",true); kidApply(); }""")
            assert brand_page.locator("#spotterOpen").is_hidden()
            assert brand_page.locator("#spotterIdentityName").inner_text() == "Môj profil"
            brand_ctx.close()
            print("✓ značka pri vstupe, profilová kartička, predvolené súkromie, PNG a detský režim")
            home_regressions(b, errs)
            kid_onboarding_regressions(b)
            collection_regressions(b, errs)
            account_erasure_regression(b, stub, errs)
            player_journey_regression(b, stub, errs)
            journal_journey_regression(b, stub, errs)
            journal_v188(b, stub, errs)
            radar_v180_regression(b, stub, errs)
            league_dialog_regression(b, stub, errs)
            hangar_mobile_regression(b, stub, errs)
            hangar_jewel(b, stub, errs)
            return_moments_regression(b, stub, errs)
            reveals_pending(b, stub, errs)
            first_day_regression(b, stub, errs)
            short_sky_window_regression(b, stub, errs)
            wave_feedback_regression(b, stub, errs)
            radar_canvas_ux_regression(b, stub, errs)
            radar_second_audit(b, stub, errs)
            screen_polish_regression(b, stub, errs)
            return_card_regression(b, stub, errs)
            form_hunt_regression(b, stub, errs)
            edition_archive_regression(b, stub, errs)
            background_regressions(b, errs)
            b.close()
    finally:
        srv.terminate()
    if errs:
        print("\n".join(errs[:20]))
        sys.exit(1)
    print("✓ appka sa spustí a záložky fungujú bez chyby")

main()
