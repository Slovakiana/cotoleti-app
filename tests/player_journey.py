"""Kľúčové trasy pred vydaním redizajnu: vlastné dáta, na produkciu nejde žiadna požiadavka."""

import os


def player_journey_regression(browser, stub, errors, base="http://localhost:8799"):
    for width, height, big in [(320, 690, True), (390, 844, False)]:
        ctx = browser.new_context(viewport={"width": width, "height": height}, is_mobile=True, has_touch=True,
                                  device_scale_factor=2, service_workers="block")
        ctx.add_init_script("""(() => {
            localStorage.setItem("ctl_big", "SIZE");
            window.positionCalls=0;
            navigator.geolocation.getCurrentPosition=()=>window.positionCalls++;
        })()""".replace("SIZE", "true" if big else "false"))
        ctx.route("**/*", stub)
        atlas = {"fail": True}
        def atlas_fixture(route):
            route.fulfill(status=503 if atlas["fail"] else 200, json={} if atlas["fail"] else {"top": [], "me": None},
                          headers={"Access-Control-Allow-Origin":"*"})
        ctx.route("**/api/atlasy", atlas_fixture)
        page = ctx.new_page()
        page.on("pageerror", lambda e: errors.append("PAGEERROR cesta hráča " + str(e)))

        def nav(view):
            page.locator(f'nav [data-v="{view}"]').tap()
            page.locator("#v-" + view + ".on").wait_for(state="visible")

        def vertical_fit(sel):
            try:
                page.wait_for_function("""(sel) => {
                  const el=document.querySelector(sel);
                  const r=el?.getBoundingClientRect();
                  const nav=document.querySelector("nav").getBoundingClientRect();
                  return r?.height > 0 && r.top >= 0 && r.bottom <= nav.top &&
                    document.documentElement.scrollWidth===innerWidth;
                }""",arg=sel,timeout=5000)
            except Exception:
                print(page.evaluate("""(sel) => ({
                    sel, w:innerWidth, scroll:document.documentElement.scrollWidth,
                    rect:document.querySelector(sel)?.getBoundingClientRect().toJSON(),
                    nav:document.querySelector("nav").getBoundingClientRect().toJSON()
                })""",sel))
                save_scene("debug")
                raise


        def save_scene(name):
            if os.environ.get("JOURNEY_SCREENSHOT_DIR"):
                page.screenshot(path=os.path.join(os.environ["JOURNEY_SCREENSHOT_DIR"],name+"-"+str(width)+".png"),
                                animations="disabled")

        try:
            page.goto(base + "/index.html")
            page.wait_for_function("() => document.activeElement === $('onbTitle')")
            save_scene("1-vstup")
            page.locator("#noGps").tap()
            assert page.locator("#noGps").get_attribute("aria-expanded") == "true"
            page.locator('#cities [data-c="Bratislava"]').tap()
            page.wait_for_function("() => S.manual && S.loaded && !$('onb').offsetHeight")
            assert page.evaluate("window.positionCalls") == 0
            assert page.locator("#radarState").inner_text() == "Naživo"
            assert page.locator("#radarPlaceMode").inner_text() == "Mesto"
            assert "GPS" in page.locator("#firstWaveHint").inner_text()
            save_scene("2-bez-gps")

            nav("journal")
            assert page.locator("#logFeed [data-log-go]").is_visible()
            assert page.evaluate("() => $('logFeed').compareDocumentPosition($('logPass')) & Node.DOCUMENT_POSITION_FOLLOWING")
            save_scene("3-prazdny-dennik")
            page.locator("#logFeed [data-log-go]").tap()
            page.locator("#v-now.on").wait_for()
            page.locator("#skyTools summary").tap()
            assert page.locator("#b-shazam").is_visible()
            assert page.locator("#b-sound").is_visible()

            nav("col")
            vertical_fit('#hangarSpotlight [data-h-action=sky]')
            assert page.evaluate("() => $('hangarSpotlight').compareDocumentPosition($('compRow')) & Node.DOCUMENT_POSITION_FOLLOWING")
            assert not page.locator("#showcase").is_visible()
            save_scene("4-prazdny-hangar")
            page.locator("#goLeague").tap()
            page.locator("#leagueDialog[open] #lgTabs").wait_for(state="visible")
            page.locator("#leagueClose").tap()

            page.locator("#goAtlas").tap()
            page.locator("#atlasRankRetry").wait_for(state="visible")
            atlas["fail"] = False
            page.locator("#atlasRankRetry").tap()
            page.get_by_text("Prvý overený typ otvorí rebríček Slovenska.").wait_for(state="visible")
            assert page.locator("#atlasRankRetry").is_hidden()
            page.locator("#atlasRankClose").tap()

            page.evaluate("""() => {
              const today=Date.now();
              COL.types={A320:{n:2,first:today,ver:1},B738:{n:1,first:today-100,ver:1}};
              renderCol();
              window.scrollTo(0,0);
            }""")
            page.locator("#c-types .mini[data-k='A320']").wait_for(state="visible")
            page.locator("#c-types .mini[data-k='A320']").evaluate("e=>e.scrollIntoView({block:'center'})")
            vertical_fit("#c-types .mini[data-k='A320']")
            save_scene("5-album")
            page.locator("#c-types .mini[data-k='A320']").tap()
            page.locator("#cardM.on").wait_for(state="visible")
            page.keyboard.press("Escape")
            page.locator("#cardM.on").wait_for(state="hidden")

            page.locator("#profileProgress summary").tap()
            assert page.locator("#spotterIdentityName").is_visible()
            page.locator("#profileProgress summary").tap()
            # výzvy sú na Oblohe v „Dnes na oblohe“, stav vidno aj v zbalenom riadku
            nav("now")
            assert page.locator("#dailyBox").is_visible()
            if not page.evaluate("$('dailyBox').open"):
                page.locator("#dailyBox > summary").tap()
            page.locator("#v-now.on #dailyBox[open]").wait_for(state="visible")
            nav("col")
            page.locator("#b-gear").tap()
            assert page.locator("#b-backup").is_visible()
            assert page.locator("#b-prof").is_visible()
            page.locator("#settingsClose").tap()
            assert page.locator("#settings").is_hidden()
            assert page.evaluate("window.positionCalls") == 0
            print(f"✓ cesta hráča: {width}px, väčšie písmo={big}, ručné mesto, Denník, album, Liga, Atlas/retry, podujatia, záloha")
        finally:
            ctx.close()
