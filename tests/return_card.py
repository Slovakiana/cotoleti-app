"""Prvé mávnutie a návrat sa na úzkom displeji neprekrývajú."""

def return_card_regression(browser, stub, errors, base="http://localhost:8799"):
    for width, height, big in [(320, 690, False), (390, 844, False), (320, 690, True), (390, 844, True)]:
        ctx = browser.new_context(viewport={"width": width, "height": height}, is_mobile=True, has_touch=True,
                                  geolocation={"latitude": 48.15, "longitude": 17.11}, permissions=["geolocation"])
        ctx.add_init_script("localStorage.setItem('ctl_onb','1');localStorage.setItem('ctl_big','" + ("true" if big else "false") + "')")
        ctx.route("**/*", stub)
        page = ctx.new_page()
        page.on("pageerror", lambda e: errors.append("PAGEERROR návrat " + str(e)))
        try:
            page.goto(base + "/index.html")
            page.wait_for_function("() => S.loaded && document.body.dataset.moment==='nad' && !$('b-wave').disabled")
            page.evaluate("""() => {
                window.returnTestDay=(age,caught,fromDay)=> {
                    const today=new Date(dayKey()+"T12:00:00Z");
                    LS.set("ctl_first",+today-age*86400000);
                    LS.set("ctl_onb",1);LS.set("ctl_tomorrowSeen",fromDay||"");COL.n=caught;
                    // základný panel bez osobného tipu (tip má vlastný test nižšie)
                    window.seenMissing=()=>[];LS.set("ctl_tomorrowPick",null);
                    setView("now");tomorrowShow();
                };
                returnTestDay(0,0);
            }""")
            assert page.locator("#tomorrowCard").count() == 0
            page.evaluate("""() => {
                const hint=$("firstWaveHint"),wave=$("b-wave");
                hint.scrollIntoView({block:"center"});
                const h=hint.getBoundingClientRect(),w=wave.getBoundingClientRect();
                const at=document.elementFromPoint(h.left+h.width/2,h.top+h.height/2);
                if(h.height===0||h.bottom>w.top+1||!hint.contains(at))
                    throw Error("Navigácia alebo Mávni prekrývajú návod");
                wave.scrollIntoView({block:"center"});
                const b=wave.getBoundingClientRect(),hit=document.elementFromPoint(b.left+b.width/2,b.top+b.height/2);
                if(!wave.contains(hit))throw Error("Mávni nesmie byť pod navigáciou po odrolovaní");
            }""")
            page.evaluate("returnTestDay(0,1)")
            card = page.locator("#tomorrowCard")
            assert "Zajtra: 2× míle" in card.inner_text()
            assert page.locator("#waveDock > #tomorrowCard").count() == 1
            assert card.locator("[data-tomorrow-push]").count() == 0
            closed_today = page.evaluate("dayKey()")
            page.evaluate("(old) => returnTestDay(1,0,old)", page.evaluate("""() => new Date(
                Date.parse(dayKey()+"T12:00:00Z")-86400000).toISOString().slice(0,10)"""))
            assert "Dnes: 2× míle" in card.inner_text()
            assert page.evaluate("playDay()") == 2
            assert page.evaluate("""() => {
                const card=$("tomorrowCard");card.scrollIntoView({block:"center"});const r=card.getBoundingClientRect();
                const n=document.querySelector("nav").getBoundingClientRect();
                const at=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);
                return r.height<=80&&r.bottom<=n.top&&card.contains(at)&&document.documentElement.scrollWidth===innerWidth;
            }"""), f"Príliš veľký panel alebo prekrytie na {width}px (väčšie písmo: {big})"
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
            page.evaluate("""() => {
                const now=Date.now();LS.set("ctl_seenT",{B77W:now-60000});
                window.seenMissing=()=>["B77W"];LS.set("ctl_tomorrowSeen","");
                LS.set("ctl_first",now-3600000);COL.n=1;setView("now");tomorrowShow();
            }""")
            assert "môže letieť" in card.inner_text() and "kartičku ešte nemáš" in card.inner_text()
            assert page.evaluate("document.documentElement.scrollWidth===innerWidth")
            print(f"✓ návod a dnešný bonus sú bez prekrytia pri {width}px (väčšie písmo: {big}); radar, zatvorenie a platnosť karty")
        finally:
            ctx.close()
