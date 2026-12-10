"""Tri reálne stlačenia ovládača na syntetickej oblohe, bez produkcie."""
from time import time

def wave_feedback_regression(browser, stub, errors, base="http://localhost:8799"):
    ctx = browser.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True,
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
        for h in ids:
            page.evaluate("h => skySelect(h,false)",h)
            page.locator("#b-wave").tap()
            page.wait_for_function("() => !SOC.inflight && !$('waveResultCard').hidden")
            assert "Overené stretnutie" in page.locator("#firstWaveResult").inner_text()
            assert page.locator("#cardM").is_hidden()
            assert page.locator("#postcardM").is_hidden()
            assert "Do zlatej posádky" in page.locator("#waveRewardList").text_content()
        page.wait_for_function("() => (COL.posts||[]).length === 3")
        assert waves == ids, waves
        assert reminders == [], reminders
        changes=page.evaluate("qaWaveResult")
        assert sum("Overené stretnutie" in s for s in changes)==3,changes
        assert len(changes)==6,changes  # tri krátke priebehy + tri jediné výsledky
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
        print("✓ 3 lietadlá: 3 záznamy, 3 jednoduché výsledky, žiadne automatické okno ani push")
    finally:
        ctx.close()
