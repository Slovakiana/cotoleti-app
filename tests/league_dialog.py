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
    competition_reflow_regression(browser, stub, errors, base)


def _competition_controls_fit(page, dialog, selectors):
    """Prvok musí byť celý vo viditeľnej ploche dialógu, nie len v DOM."""
    result = page.evaluate("""({dialog, selectors}) => {
        const d=document.querySelector(dialog), box=d.getBoundingClientRect();
        const controls=[...d.querySelectorAll(selectors)].filter(el=>el.getClientRects().length);
        const invalid=controls.flatMap(el=>{
            const b=el.getBoundingClientRect();
            const style=getComputedStyle(el);
            const left=Math.max(0,box.left+d.clientLeft);
            const right=Math.min(innerWidth,box.left+d.clientLeft+d.clientWidth);
            return b.left<left-.5 || b.right>right+.5 || b.width<43.5 || b.height<43.5 ||
                el.scrollWidth>el.clientWidth+1 || style.visibility!=="visible"
                ? [{text:el.textContent,left:b.left,right:b.right,width:b.width,height:b.height}] : [];
        });
        return {count:controls.length,invalid};
    }""", {"dialog": dialog, "selectors": selectors})
    assert result["count"] and not result["invalid"], (dialog, result)


def competition_reflow_regression(browser, stub, errors, base="http://localhost:8799"):
    for width in (320, 390):
        ctx = browser.new_context(viewport={"width": width, "height": 844}, is_mobile=True, has_touch=True,
                                  service_workers="block")
        ctx.add_init_script("""(() => {
            localStorage.setItem("ctl_onb","1");
            localStorage.setItem("ctl_manual","true");
            localStorage.setItem("ctl_pos",JSON.stringify({lat:48.15,lon:17.11,alt:0}));
        })()""")
        ctx.route(lambda url: url.startswith(("http://", "https://")), stub)
        ctx.route("**/api/atlasy", lambda route: route.fulfill(json={"top": [], "me": None},
                  headers={"Access-Control-Allow-Origin": "*"}))
        page = ctx.new_page()
        page.set_default_timeout(10000)
        page.on("pageerror", lambda e: errors.append("PAGEERROR Súťaže " + str(e)))
        try:
            page.goto(base + "/index.html")
            page.locator('nav [data-v="col"]').tap()
            for scale in (1, 1.35, 2):
                page.evaluate("(scale) => document.documentElement.style.setProperty('--fs',scale)", scale)
                page.locator("#goLeague").tap()
                page.locator("#leagueDialog[open] #lgTabs").wait_for(state="visible")
                _competition_controls_fit(page, "#leagueDialog", "#lgTabs button,#leagueClose")
                page.locator("#lgTabs [data-t=k]").tap()
                cities = page.locator("#lgSub [data-view=m][data-sub='0']")
                cities.tap()
                assert cities.get_attribute("aria-pressed") == "true", (width, scale)
                _competition_controls_fit(page, "#leagueDialog", "#lgTabs button,#lgSub button,#leagueClose")
                friends = page.locator("#lgTabs [data-t=f]")
                friends.focus()
                page.keyboard.press("Enter")
                assert friends.get_attribute("aria-pressed") == "true", (width, scale)
                assert page.evaluate("document.activeElement?.dataset.t === 'f'")
                page.locator("#leagueClose").tap()
                page.locator("#leagueDialog").wait_for(state="hidden")

                page.locator("#goAtlas").tap()
                page.locator("#atlasRankDialog[open]").wait_for()
                _competition_controls_fit(page, "#atlasRankDialog", "#atlasRankClose,#atlasScope button")
                page.wait_for_function("""() => {
                    const h=$('atlasRankTitle').getBoundingClientRect();
                    const b=$('atlasRankClose').getBoundingClientRect();
                    return h.right<=b.left && $('atlasRankTitle').scrollWidth<=$('atlasRankTitle').clientWidth+1;
                }""")
                page.locator("#atlasRankClose").tap()
                page.locator("#atlasRankDialog").wait_for(state="hidden")

            # Reload as an existing child profile, rather than racing an app storage sync.
            ctx.add_init_script("localStorage.setItem('ctl_kid','true')")
            page.reload()
            page.wait_for_function("() => KID() && document.body.classList.contains('kid')")
            page.locator('nav [data-v="col"]').tap()
            page.locator("#goLeague").tap()
            page.locator("#leagueDialog[open]").wait_for()
            for key in ("d", "f"):
                assert page.locator(f"#lgTabs [data-t={key}]").is_hidden()
            _competition_controls_fit(page, "#leagueDialog", "#lgTabs button,#leagueClose")
            assert page.locator("#lgTabs [data-t=k]").get_attribute("aria-pressed") == "true"
            print(f"✓ Liga a Atlas: ovládače bez orezania pri {width} px a 100/135/200 % písme, s klávesnicou aj detským režimom")
        finally:
            ctx.close()
