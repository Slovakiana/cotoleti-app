"""Dobrovoľné pozorovanie bez push/poll a malý súhrn Hangára."""
from radar_journey_v180 import _context, _select_city_without_gps, SET_RADAR


def return_moments_regression(browser, stub, errors, base_url="http://localhost:8799"):
    # Pomocný onboarding z radarového testu používa rovnakú lokálnu stránku.
    for width in (320, 390):
        context, page, network = _context(browser, stub, errors, width, True)
        requests = []
        page.on("request", lambda r: requests.append(r.url) if "/api/" in r.url else None)
        try:
            if base_url == "http://localhost:8799":
                _select_city_without_gps(page)
            else:
                page.goto(base_url + "/index.html")
                page.wait_for_function("() => document.activeElement === $('onbTitle')")
                page.locator("#noGps").tap()
                page.locator('#cities [data-c="Bratislava"]').tap()
                page.wait_for_function("() => S.manual && S.loaded && !$('onb').offsetHeight")
            panel = page.locator("#shortObserve")
            action = page.locator("#shortObserveAction")
            countdown = page.locator("#shortObserveTime")
            status = page.locator("#shortObserveStatus")
            assert panel.is_hidden()  # V meste nejde o oblohu nad hráčom.
            page.evaluate(SET_RADAR, "empty")
            assert action.inner_text() == "Pozoruj 2 minúty"
            assert action.bounding_box()["height"] >= 44
            page.evaluate("""() => {
              let n=performance.now();
              Object.defineProperty(performance,"now",{configurable:true,value:()=>n});
              window.qaAdvanceObservation=(dt)=>{n+=dt;HOOKS.live.forEach(f=>f(S.top,false))};
            }""")
            prior = network["planes"]
            action.tap()
            assert countdown.inner_text() == "2:00"
            assert status.get_attribute("role") == "status"
            assert countdown.get_attribute("role") is None
            page.evaluate("qaAdvanceObservation(61000)")
            assert countdown.inner_text() == "0:59"
            page.evaluate("qaAdvanceObservation(59000)")
            assert countdown.is_hidden()
            assert "Dve minúty sú za tebou" in status.inner_text()
            assert network["planes"] == prior, network
            assert not [url for url in requests if any(p in url for p in ("/api/remind", "/api/sub", "/api/wave"))]
            assert page.evaluate("window.qaGpsCalls") == 0
            action.tap()
            action.tap()
            assert countdown.is_visible()
            # Nová výprava končí pri zmene záložky.
            page.locator('nav [data-v="col"]').tap()
            assert panel.is_hidden()
            week = page.locator("#hangarSkyWeek")
            assert week.is_hidden()  # prázdna zbierka aj radar, bez vnucovania cieľa
            page.evaluate("""() => {
              const t=Date.now();
              LOG=[{t:Math.floor(t/1000)}];
              COL.types={A320:{n:1,first:t},B738:{n:0,first:t},B789:{n:1,first:t-14*864e5}};
              renderHangarSkyWeek();
            }""")
            assert week.is_visible()
            assert "1 nový typ v zbierke" in week.inner_text()
            assert "1 zaznamenané pozorovanie" in week.inner_text()
            assert "Tento týždeň" in week.inner_text()
            page.evaluate("""() => {
              COL.types={B738:{n:0,first:Date.now()}};
              renderHangarSkyWeek();
            }""")
            assert "zbierke" not in week.inner_text()  # len pozorovanie, žiadna vymyslená odmena
            page.evaluate(SET_RADAR, "empty")
            assert "sa prerušilo" in status.inner_text()
            action.tap()
            action.tap()
            assert countdown.is_visible()
            page.evaluate("""() => {
              Object.defineProperty(document,"hidden",{configurable:true,get:()=>true});
              document.dispatchEvent(new Event("visibilitychange"));
            }""")
            assert panel.is_hidden()
            page.evaluate("""() => {
              delete document.hidden;
              document.dispatchEvent(new Event("visibilitychange"));
            }""")
            assert countdown.is_hidden()
            assert "sa prerušilo" in status.inner_text()
            action.tap()
            page.evaluate(SET_RADAR, "empty")
            action.tap()
            page.evaluate(SET_RADAR, "stale")
            assert "nemá použiteľné živé dáta" in status.inner_text()
            assert countdown.is_hidden()
        finally:
            context.close()
    print("✓ 2 minúty pozorovania bez ďalšieho radaru, GPS a push; týždenný súhrn Hangára")
