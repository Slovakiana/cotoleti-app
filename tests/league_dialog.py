"""Liga musí fungovať aj v malej komunite a bez predtým načítaného radaru."""

def league_dialog_regression(browser, stub, errors, base="http://localhost:8799"):
    ctx = browser.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True,
                              geolocation={"latitude": 48.15, "longitude": 17.11}, permissions=["geolocation"])
    ctx.add_init_script("localStorage.setItem('ctl_onb','1')")
    ctx.route("**/*", stub)
    page = ctx.new_page()
    page.on("pageerror", lambda e: errors.append("PAGEERROR Liga " + str(e)))
    try:
        page.goto(base + "/index.html")
        page.evaluate("""() => {
            window.leagueHits = 0;
            const prev = useMark;
            useMark = key => { if(key==="league")window.leagueHits++; else prev(key); };
            const oldPost=apiPost;
            window.leagueFail=true;
            apiPost=(path,payload)=>path==="/api/division"
              ? Promise.resolve(new Response(JSON.stringify(leagueFail?{}:{div:0}),{status:leagueFail?503:200}))
              : oldPost(path,payload);
            SOC.pulseLoading=true;
            SOC.dv=null;
            SOC.data=null;
            document.body.classList.add("fewPlayers");
            setView("col");
        }""")
        page.locator("#goLeague").tap()
        page.locator("#leagueDialog[open] #lgTabs").wait_for(state="visible")
        page.get_by_text("Rebríček sa nepodarilo načítať.").wait_for(state="visible")
        assert page.evaluate("leagueHits") == 0
        # A periodic response with no activity cannot hide the active modal.
        page.evaluate("() => {SOC.data={players7:3,kraje:[],allTime:0};socRender()}")
        assert page.locator("#leagueDialog #krajeCard").is_visible()
        assert page.locator("#leagueDialog #lgTabs").is_visible()
        page.evaluate("leagueFail=false")
        page.locator("#leagueDialog #lgRetry").tap()
        page.get_by_text("Tento týždeň ešte nemáš overené mávnutie.").wait_for(state="visible")
        assert page.evaluate("leagueHits") == 1
        page.locator("#leagueDialog button[data-t='k']").tap()
        page.get_by_text("Dnes ešte nikto nemával.").wait_for(state="visible")
        assert page.evaluate("leagueHits") == 1
        page.locator("#leagueClose").tap()
        page.locator("#community #krajeCard").wait_for(state="attached")
        assert page.locator("#community #krajeCard").is_hidden()
        page.locator("#goLeague").tap()
        page.get_by_text("Tento týždeň ešte nemáš overené mávnutie.").wait_for(state="visible")
        assert page.evaluate("leagueHits") == 2
        print("✓ Liga na mobile: malá komunita, chyba a opakovanie, prázdna divízia, zatvorenie a opätovné otvorenie")
    finally:
        ctx.close()
