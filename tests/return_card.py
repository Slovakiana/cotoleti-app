"""Karta návratu používa existujúci bonus a neposiela žiadne upozornenie."""

def return_card_regression(browser, stub, errors, base="http://localhost:8799"):
    ctx = browser.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True,
                              geolocation={"latitude": 48.15, "longitude": 17.11}, permissions=["geolocation"])
    ctx.add_init_script("localStorage.setItem('ctl_onb','1')")
    ctx.route("**/*", stub)
    page = ctx.new_page()
    page.on("pageerror", lambda e: errors.append("PAGEERROR návrat " + str(e)))
    try:
        page.goto(base + "/index.html")
        page.evaluate("""() => {
            window.returnTestDay=(age,caught,fromDay)=> {
                const today=new Date(dayKey()+"T12:00:00Z");
                LS.set("ctl_first",+today-age*86400000);
                LS.set("ctl_onb",1);LS.set("ctl_tomorrowSeen",fromDay||"");COL.n=caught;
                setView("now");tomorrowShow();
            };
            returnTestDay(0,0);
        }""")
        assert page.locator("#tomorrowCard").count() == 0
        page.evaluate("returnTestDay(0,1)")
        card = page.locator("#tomorrowCard")
        assert "Zajtra: dvojnásobné míle" in card.inner_text()
        assert page.locator("#hero .acts + #tomorrowCard").count() == 1
        assert card.locator("[data-tomorrow-push]").count() == 0
        closed_today = page.evaluate("dayKey()")
        page.evaluate("(old) => returnTestDay(1,0,old)", page.evaluate("""() => new Date(
            Date.parse(dayKey()+"T12:00:00Z")-86400000).toISOString().slice(0,10)"""))
        assert "Dnes získavaš 2× míle" in card.inner_text()
        assert page.evaluate("playDay()") == 2

        # The control moves to the existing radar; it does not wave automatically.
        page.evaluate("""() => {
            S.pos=null;$("b-wave").disabled=true;
            $("b-wave").addEventListener("click",()=>window.automaticWave=true);
        }""")
        card.get_by_role("button", name="Späť na radar").tap()
        assert page.evaluate("document.activeElement.id") == "stage"
        assert not page.evaluate("!!window.automaticWave")
        card.get_by_role("button", name="Zavrieť tip na návrat").tap()
        assert card.count() == 0
        assert page.evaluate('LS.get("ctl_tomorrowSeen","")') == closed_today
        page.evaluate("tomorrowShow()")
        assert card.count() == 0
        page.evaluate("returnTestDay(2,1)")
        assert card.count() == 0
        print("✓ prvý a druhý deň: existujúci bonus, návrat na radar, zatvorenie a platnosť karty")
    finally:
        ctx.close()
