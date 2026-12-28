"""Regresie Oblohy v180 na syntetických letoch. Nič sa neposiela do produkcie."""

import re
from time import time

TEST_BASE = "http://localhost:8799"
NEAR = "f0aa01"
OTHER = "f0aa02"

# Používame v179 auditovanú geometriu (7,4° približne 3,74 km); identifikátory
# a letové čísla sú testovacie. Callbacky a UI ostávajú z aplikácie.
SET_RADAR = """async scene => {
  await radarRequest?.promise.catch(()=>{});
  clearTimeout(radarTimer);
  const now=Date.now(),pos={lat:48.15,lon:17.11,alt:0};
  S.pos=pos;
  S.skyPosition=radarPositionKey(pos);
  S.manual=scene==="city";
  S.gpsErr=null;
  S.gpsValid=!S.manual;
  gpsSampleTime=now;
  S.nextTry=now+60000;
  S.nextPoll=now+60000;
  S.pick=null;
  S.top=null;
  S.list=[];
  S.failN=scene==="error"?2:0;
  S.missN=0;
  S.loaded=true;
  S.lastKnown=scene==="stale";
  S.rawT=scene==="error"?0:now-(scene==="stale"?64000:2000);
  S.liveMax=45000;
  Object.defineProperty(navigator,"onLine",{get:()=>scene!=="offline",configurable:true});
  const all=normReadsb({ac:[
    {hex:"f0aa01",flight:"QA1234 ",t:"A320",lat:48.184,lon:17.11,alt_baro:1600,gs:250,track:100},
    {hex:"f0aa02",flight:"QA2244 ",t:"B738",lat:48.245,lon:17.27,alt_baro:22000,gs:240,track:180}
  ]}).map(a=>({...a,positionAt:now-2000}));
  S.raw=["empty","error"].includes(scene)?[]:["near","offline"].includes(scene)?all.slice(0,1):all;
  S.farRaw=[];
  S.pick=S.raw.some(a=>a.hex==="f0aa01")?"f0aa01":null;
  err("");
  $("posBtns").style.display="none";
  setView("now");
  tick(true);
}"""


def _context(browser, stub, errors, width, big):
    context = browser.new_context(
        viewport={"width": width, "height": 844}, is_mobile=True, has_touch=True,
        reduced_motion="reduce", service_workers="block", locale="sk-SK",
    )
    # WebKit rozširuje globálny route aj na lokálne blob: zdroje, preto
    # podvrhujeme iba HTTP(S); vlastné lokálne assety obslúži existujúce stub().
    context.route(lambda url: url.startswith(("http://", "https://")), stub)
    context.add_init_script("""(() => {
        localStorage.setItem("ctl_big","SIZE");
        localStorage.setItem("ctl_pushAsked","true");
        window.qaGpsCalls=0;
        navigator.geolocation.getCurrentPosition=(_ok,fail)=>{
          window.qaGpsCalls++;
          fail({code:1,message:"QA denied"});
        };
        navigator.geolocation.watchPosition=()=>{window.qaGpsCalls++;return 1};
        if(navigator.permissions){
          const query=navigator.permissions.query.bind(navigator.permissions);
          navigator.permissions.query=u=>u.name==="geolocation"?Promise.resolve({state:"prompt"}):query(u);
        }
    })()""".replace("SIZE", "true" if big else "false"))
    metrics = {"planes": 0, "plane_status": 200, "waves": 0, "offline": False}

    def radar(route):
        metrics["planes"] += 1
        status = metrics["plane_status"]
        headers = {"access-control-allow-origin": "*", "access-control-expose-headers": "Retry-After"}
        if status != 200:
            headers["retry-after"] = "21"
        route.fulfill(status=status, headers=headers,
                      json=({"ac": [], "now": int(time()*1000), "src": "sky"} if status == 200 else {}))

    def wave(route):
        metrics["waves"] += 1
        if metrics["offline"]:
            return route.abort("internetdisconnected")
        route.fulfill(json={"ok": True, "ver": 1, "type": "A320"},
                      headers={"access-control-allow-origin": "*"})

    context.route("**/api/planes?*", radar)
    context.route("**/api/wave", wave)
    page = context.new_page()
    page.set_default_timeout(10000)
    page.on("pageerror", lambda e: errors.append(f"PAGEERROR radar {width}px veľké={big}: {e}"))
    return context, page, metrics


def _fit_actions(page):
    boxes = page.evaluate("""() => Object.fromEntries(
      ["b-wave","b-ar","b-reactions"].map(id=>{
        const el=$(id),r=el.getBoundingClientRect();
        // Oddeľujeme šírku dokumentu a viditeľný obsah: práve v179 bol
        // Nájdi odrezaný predkom s overflow, ale scrollWidth ostal korektný.
        const clip=[el.closest(".waveDock"),el.closest("#hero")].filter(Boolean).map(e=>{
          const x=e.getBoundingClientRect(),c=getComputedStyle(e);
          return c.overflowX==="visible"?[0,innerWidth]:[x.left,x.right];
        });
        const c=getComputedStyle(el);
        const radii=[c.borderTopLeftRadius,c.borderTopRightRadius,
                     c.borderBottomRightRadius,c.borderBottomLeftRadius];
        return [id,{x:r.left,right:r.right,top:r.top,bottom:r.bottom,
                    w:r.width,h:r.height,vp:innerWidth,clip,hidden:el.hidden,radii}];
      }))""")
    for name in ("b-wave", "b-ar"):
        assert not boxes[name]["hidden"] and boxes[name]["h"] > 0, boxes
    for name, result in boxes.items():
        if result["hidden"] or not result["h"]:
            continue
        assert len(set(result["radii"])) == 1 and result["radii"][0] != "0px", (name, boxes)
        assert result["w"] >= 43.5 and result["h"] >= 43.5, (name, boxes)
        assert result["x"] >= -0.5 and result["right"] <= result["vp"]+0.5, (name, boxes)
        for left, right in result["clip"]:
            assert result["x"] >= left-0.5 and result["right"] <= right+0.5, (name, boxes)

    wave, camera, reactions = (boxes[k] for k in ("b-wave", "b-ar", "b-reactions"))
    assert wave["bottom"] + 6 <= camera["top"], boxes
    if not reactions["hidden"] and reactions["h"]:
        assert camera["right"] + 6 <= reactions["x"], boxes
        assert abs(camera["top"] - reactions["top"]) <= 0.5, boxes
        assert wave["radii"] == camera["radii"] == reactions["radii"], boxes


def _select_city_without_gps(page):
    page.goto(TEST_BASE + "/index.html")
    page.wait_for_function("() => document.activeElement === $('onbTitle')")
    page.locator("#noGps").tap()
    assert page.locator("#noGps").get_attribute("aria-expanded") == "true"
    page.locator('#cities [data-c="Bratislava"]').tap()
    page.wait_for_function("() => S.manual && S.loaded && !$('onb').offsetHeight")
    assert page.evaluate("window.qaGpsCalls") == 0
    assert page.locator("#radarState").inner_text() == "Naživo"
    assert page.locator("#radarPlaceMode").inner_text() == "Mesto"
    assert "GPS" in page.locator("#firstWaveHint").inner_text()


def _gps_denied_can_use_city(browser, stub, errors):
    context, page, _ = _context(browser, stub, errors, 390, False)
    try:
        page.goto(TEST_BASE + "/index.html")
        page.wait_for_function("() => document.activeElement === $('onbTitle')")
        page.locator("#go").tap()
        page.locator("#locYes").tap()
        page.wait_for_function("() => S.gpsErr?.code === 1 && !$('onb').offsetHeight")
        assert page.evaluate("window.qaGpsCalls") == 1
        opener = page.locator("#heroCities [data-c='Bratislava']")
        if not opener.is_visible():
            page.locator("#statusPill").tap()
            opener = page.locator("#placeCities [data-c='Bratislava']")
        opener.tap()
        page.wait_for_function("() => S.manual && S.loaded")
        assert page.evaluate("window.qaGpsCalls") == 1
    finally:
        context.close()


def radar_v180_regression(browser, stub, errors):
    for width, big in [(320, False), (320, True), (390, False), (390, True)]:
        context, page, net = _context(browser, stub, errors, width, big)
        try:
            _select_city_without_gps(page)
            page.evaluate(SET_RADAR, "near")
            assert page.evaluate("""() => waveEl(S.top)&&S.top.el>=6&&S.top.el<9 &&
                S.top.dist<4000 && !$('b-wave').disabled""")
            page.wait_for_function("() => $('b-wave').getBoundingClientRect().height>0")
            warning = " ".join(page.locator(sel).inner_text().casefold() for sel in
                              ("#firstWaveHint", "#waveLbl", "#cardHint"))
            assert "dá sa zamávať" in warning and "počkaj" not in warning, warning
            canvas_label = page.locator("#sky").get_attribute("aria-label").casefold()
            assert "vyššie ako 10" not in canvas_label, canvas_label
            _fit_actions(page)

            # Na malom displeji overiť aj zväčšenie; po ňom vrátiť normálne nastavenie.
            if width == 320 and big:
                page.evaluate("document.documentElement.style.setProperty('--fs','2')")
                _fit_actions(page)
                page.evaluate("document.documentElement.style.removeProperty('--fs')")

            page.evaluate(SET_RADAR, "fresh")
            launch = page.locator("#radarListBtn")
            assert "lietadlá v okolí" in launch.inner_text().casefold()
            launch.tap()
            sheet = page.locator("#nearSheet")
            assert sheet.is_visible()
            row = page.locator(f'#nearSheet #list [data-hex="{OTHER}"]')
            row.focus()
            page.keyboard.press("Enter")
            sheet.wait_for(state="hidden")
            page.wait_for_function("(hex) => S.top?.hex===hex", arg=OTHER)
            page.wait_for_function("""() => {
                const el=document.activeElement, r=el?.getBoundingClientRect();
                return el && el!==document.body && !el.closest("#nearSheet") && r?.height>0 &&
                  (el.id==="radarListBtn"||el.id==="b-wave"||el.id==="h-call"||el.id==="stage");
            }""")

            page.evaluate(SET_RADAR, "near")
            # Rovnaký smer aj akcia sú v toku stránky; testujeme zásah, nie iba rozmer.
            page.locator("#compass").evaluate("(el) => el.scrollIntoView({block: 'center'})")
            assert page.locator("#compass").evaluate("""e => {
              const r=e.getBoundingClientRect();
              return e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))
                && getComputedStyle($("waveDock")).position==="static";
            }"""), "Klik na kompas nesmie chytiť Mávni ani kamera"
            assert "Dá sa zamávať" in page.locator("#firstWaveHint").inner_text()
            assert page.locator("#h-call").inner_text() not in ("QA1234","F0AA01")
            assert "Pozri" in page.locator("#h-look").inner_text()
            assert page.locator("#fabWave").count()==0
            # Otestovať ďalšie stavy iba raz. Všetky štyri rozloženia už
            # overili presah skutočných prvkov aj výber z prístupného zoznamu.
            if width == 390 and not big:
                page.evaluate(SET_RADAR, "near")
                # Odošle sa iba do route fixture a skutočný kód uloží zápis.
                page.evaluate("() => doWave('👋')")
                page.wait_for_function("(hex) => COL.cx?.[hex]?.t && !!COL.types.A320?.ver", arg=NEAR)
                page.locator("#cardM.on").wait_for(state="visible")
                page.keyboard.press("Escape")
                page.locator("#cardM.on").wait_for(state="hidden")
                assert page.evaluate("() => !$('waveOpenLog').hidden")
                assert page.locator("#waveOpenLog").is_hidden()
                page.locator("#waveFeedbackToggle").tap()
                page.locator("#waveOpenLog").tap()
                page.locator("#logSheet[open]").wait_for(state="visible")
                assert "Airbus" in page.locator("#logSheetTitle").inner_text()
                page.locator("#logSheet [data-log-top-close]").click()
                for scene in ("empty", "error", "stale", "offline", "city"):
                    page.evaluate(SET_RADAR, scene)
                    aria = page.locator("#sky").get_attribute("aria-label").casefold()
                    badge = page.locator("#radarState").inner_text().casefold()
                    if scene == "empty":
                        assert "naživo" in badge and "nedostup" not in aria, (aria, badge)
                        assert page.locator("#b-wave").is_hidden() or page.locator("#b-wave").is_disabled()
                    elif scene == "error":
                        assert "nedostup" in aria and "prázdno" not in aria, (aria, badge)
                        asked = net["planes"]
                        retry = page.locator("#firstWaveAction")
                        if retry.is_visible() and retry.is_enabled():
                            retry.tap()
                        assert net["planes"] == asked, "Obnova nesmie obísť čas čakania"
                        retrycopy = (retry.inner_text()+" "+page.locator("#firstWaveHint").inner_text()).casefold()
                        assert re.search(r"\b\d+\s*s\b|pokus|skúš|čak|znova", retrycopy), retrycopy
                        for status in (429, 503):
                            net["plane_status"] = status
                            page.evaluate("() => {S.nextTry=0; renderFirstWaveGuide(S.top);}")
                            retry.tap()
                            asked += 1
                            page.wait_for_function("() => !radarRequest && S.nextTry-Date.now()>16000")
                            assert net["planes"] == asked, f"Chýba jeden pokus obnovy po HTTP {status}"
                            assert retry.is_disabled(), "Po odpovedi Retry-After nesmie opakovať naslepo"
                        net["plane_status"] = 200
                    elif scene == "stale":
                        assert "posledn" in aria and "prázdno" not in aria, (aria, badge)
                        assert page.locator("#b-wave").is_hidden() or page.locator("#b-wave").is_disabled()
                    elif scene == "offline":
                        assert "internet" in aria or "offline" in aria, (aria, badge)
                        wave = page.locator("#b-wave")
                        if wave.is_visible() and wave.is_enabled():
                            posted = net["waves"]
                            net["offline"] = True
                            msg = page.locator("#firstWaveHint").inner_text().casefold()
                            assert "neskor" in msg or "neskôr" in msg or "odlo" in msg, msg
                            page.evaluate("(hex) => {delete SOC.waved[dayKey()+hex];LS.set('ctl_waved',SOC.waved);}", NEAR)
                            page.evaluate("() => doWave('👋')")
                            page.wait_for_function("""() => $('firstWaveResult').textContent.toLowerCase().includes("overen")
                                && LS.get("ctl_wq",[]).length > 0""")
                            assert net["waves"] == posted, "Offline mávnutie má čakať bez sieťového pokusu"
                            net["offline"] = False
                    else:
                        assert badge == "naživo" and page.locator("#radarPlaceMode").inner_text() == "Mesto" and "dá sa mu zamávať" not in aria, (aria, badge)
            print(f"✓ Radar v180: celé ovládače, blízka výnimka a výber klávesnicou ({width}px, veľké písmo={big})")
        finally:
            context.close()
    _gps_denied_can_use_city(browser, stub, errors)
    print("✓ Radar v180: výpadok a posledná snímka, offline, prvý zápis a mesto po zamietnutí GPS")
