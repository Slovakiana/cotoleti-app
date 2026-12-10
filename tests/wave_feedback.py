"""Tri reálne stlačenia ovládača na syntetickej oblohe, bez produkcie."""
from time import time

def wave_feedback_regression(browser, stub, errors, base="http://localhost:8799"):
    for width, font_scale in [(390, 1), (320, 2)]:
        _wave_feedback_mobile(browser, stub, errors, base, width, font_scale)

def _wave_feedback_mobile(browser, stub, errors, base, width, font_scale):
    ctx = browser.new_context(viewport={"width": width, "height": 844}, is_mobile=True, has_touch=True,
                              geolocation={"latitude": 48.15, "longitude": 17.11}, permissions=["geolocation"],
                              service_workers="block", reduced_motion="reduce")
    waves, reminders = [], []
    ids = ["f0fe01", "f0fe02", "f0fe03"]
    types = ["A320", "B738", "A388"]
    ctx.route(lambda url: url.startswith(("http://", "https://")), stub)
    ctx.add_init_script('localStorage.setItem("ctl_pushAsked","true");')
    planes = [dict(hex=h, t=t, flight="TST12"+str(i), lat=48.2, lon=17.12+i*.007,
                   gs=390, track=20, alt_baro=24000) for i,(h,t) in enumerate(zip(ids,types))]
    headers = {"access-control-allow-origin": "*"}
    ctx.route("**/api/planes?*", lambda r:r.fulfill(headers=headers,json={"ac":planes,"now":int(time()*1000),"src":"sky"}))
    def wave(r):
        post=r.request.post_data_json
        waves.append(post["hex"])
        r.fulfill(headers=headers,json={"ok":True,"ver":1,"type":post["type"],"golden":"no:league"})
    def reminder(r):
        reminders.append(r.request.post_data_json)
        r.fulfill(headers=headers,json={"ok":True})
    ctx.route("**/api/wave",wave)
    ctx.route("**/api/remind",reminder)
    page=ctx.new_page()
    page.on("pageerror",lambda e: errors.append("PAGEERROR odozva mávnutia: "+str(e)))
    try:
        page.goto(base+"/index.html")
        page.locator("#go").tap()
        page.wait_for_function("() => SOC.authVerified && S.loaded && S.list.length === 3 && gpsFresh() && !$('onb').offsetHeight")
        page.evaluate("""() => {
          // Simulované počasie a dohľadané trasy nesmú založiť ďalšie hlásenie.
          PUSH.on=true;
          catchRoute=()=>({destination:{municipality:"Nitra",latitude:48.31,longitude:18.08,iso_country:"SK"}});
          const r=$("firstWaveResult");window.qaWaveResult=[];
          new MutationObserver(()=>{if(r.textContent)window.qaWaveResult.push(r.textContent)})
            .observe(r,{childList:true});
        }""")
        page.evaluate('scale => document.documentElement.style.setProperty("--fs",scale)',font_scale)
        for h in ids:
            page.locator("#radarListBtn").tap()
            page.locator(f'#nearSheet .row[data-hex="{h}"]').tap()
            page.wait_for_function("h => S.top?.hex===h && !$('nearSheet').open", arg=h)
            page.locator("#b-wave").tap()
            page.wait_for_function("() => !SOC.inflight && !$('waveResultCard').hidden")
            assert "Overené stretnutie" in page.locator("#firstWaveResult").text_content()
            # v184: MutationObserver zapol position:fixed a zakryl radar. Kontroluj skutočný výsledok CSS.
            assert page.locator(".waveFeedback").evaluate("(el) => getComputedStyle(el).position") == "static"
            fb=page.locator("#waveFeedback")
            assert fb.is_visible() and fb.get_attribute("open") is None
            assert page.locator("#waveResultCard").is_hidden()
            assert page.locator("#firstWaveResult").is_hidden()
            assert page.locator("#waveNotice").get_attribute("class").endswith("sr-only")
            assert page.locator("#b-wave").inner_text().startswith("✓ Zamávané")
            panel=fb.bounding_box()
            button=page.locator("#b-wave").bounding_box()
            assert panel and button and panel["y"]>=button["y"]+button["height"], (panel,button)
            # Neskorá odmena z pasu nesmie znova vysunúť výsledok.
            page.evaluate("() => {journalWaveReward([{which:'ct',code:'SK'}],true)}")
            assert fb.get_attribute("open") is None
            assert page.locator("#cardM").is_hidden()
            assert page.locator("#postcardM").is_hidden()
            assert "Do zlatej posádky" in page.locator("#waveRewardList").text_content()
        page.wait_for_function("() => (COL.posts||[]).length === 3")
        assert waves == ids, waves
        assert reminders == [], reminders
        changes=page.evaluate("qaWaveResult")
        assert sum("Overené stretnutie" in s for s in changes)==3,changes
        assert len(changes)==6,changes  # tri krátke priebehy + tri jediné výsledky
        page.locator("#waveFeedbackToggle").tap()
        assert page.locator("#firstWaveResult").is_visible()
        page.locator("#waveResultCard").tap()
        page.locator("#cardM.on").wait_for()
        page.keyboard.press("Escape")
        page.locator("#cardM.on").wait_for(state="hidden")
        assert page.evaluate("document.activeElement.id")== "waveResultCard"
        page.evaluate("() => {for(const p of COL.posts)p.at=Date.now()-1;}")
        page.locator('nav [data-v="journal"]').tap()
        cards=page.locator("#journalPostcards [data-postcard]")
        assert cards.count()==3
        assert page.locator("#postcardM").is_hidden()
        cards.first.tap()
        assert "Nitra" in page.locator("#postcardBody").inner_text()
        page.keyboard.press("Escape")
        assert cards.first.evaluate("(e) => e===document.activeElement")
        assert page.evaluate("COL.postN") == 3
        assert page.evaluate("Object.keys(COL.cx).length") == 3
        print(f"✓ {width}px/{font_scale}×: tri mávnutia cez radar bez zatvárania okna, detaily len na požiadanie")
    finally:
        ctx.close()
