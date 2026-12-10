"""Syntetická krátka príležitosť a overená dvojica bez produkčnej siete."""

def short_sky_window_regression(browser, stub, errors, base="http://localhost:8799"):
    for width, scale in [(320, 2), (390, 1)]:
        ctx = browser.new_context(viewport={"width": width, "height": 844}, is_mobile=True, has_touch=True,
                                  service_workers="block", reduced_motion="reduce")
        ctx.route(lambda url: url.startswith(("http://", "https://")), stub)
        page = ctx.new_page()
        page.on("pageerror", lambda e: errors.append(f"PAGEERROR Krátke okno {width}px: {e}"))
        try:
            page.goto(base + "/index.html")
            page.wait_for_function("() => document.activeElement === $('onbTitle')")
            page.locator("#noGps").tap()
            page.locator('#cities [data-c="Bratislava"]').tap()
            page.wait_for_function("() => S.manual && S.loaded && !$('onb').offsetHeight")
            page.evaluate("""async scale => {
              await radarRequest?.promise.catch(()=>{});
              clearTimeout(radarTimer);
              document.documentElement.style.setProperty("--fs",scale);
              const now=Date.now(),pos={lat:48.15,lon:17.11,alt:0};
              Object.assign(S,{pos,skyPosition:radarPositionKey(pos),manual:false,gpsValid:true,gpsErr:null,
                nextTry:now+60000,nextPoll:now+60000,pick:null,top:null,failN:0,missN:0,loaded:true,
                lastKnown:false,rawT:now,liveMax:45000,blend:null,farRaw:[],
                raw:normReadsb({ac:[{hex:"d10001",flight:"TST121",t:"A320",lat:47.77,lon:17.11,
                  alt_baro:20000,gs:420,track:0}]}).map(a=>({...a,positionAt:now}))});
              gpsSampleTime=now;tick(true);
            }""", scale)
            hint = page.locator("#firstWaveHint")
            cta = page.get_by_role("button", name="Zobraziť lietadlo")
            assert "O chvíľu nad tebou: Airbus A320" in hint.inner_text()
            assert "pozri na juh" in hint.inner_text()
            assert page.locator("#b-wave").is_hidden()
            assert page.locator("#b-ar").is_hidden()
            rect = cta.bounding_box()
            assert rect and rect["height"] >= 44 and rect["x"] >= 0 and rect["x"] + rect["width"] <= width + 1, rect
            assert not page.locator("#skyTools").evaluate("(el) => el.open")
            cta.focus()
            page.keyboard.press("Enter")
            assert page.evaluate("S.pick") == "d10001"
            assert page.evaluate("document.activeElement.id") == "h-look"
            assert cta.count() == 0
            page.evaluate("""() => {
              S.raw[0].lat=48.02;S.raw[0].positionAt=Date.now();tick(true)
            }""")
            assert page.locator("#b-wave").is_visible()
            assert page.locator("#b-ar").is_visible()
            assert "orientačný" not in hint.inner_text()
            page.evaluate("""() => {
              S.raw[0].lat=47.77;S.raw[0].positionAt=Date.now();
              S.gpsValid=false;S.manual=true;tick(true)
            }""")
            assert "Na mávnutie treba GPS" in hint.inner_text()
            page.evaluate("""() => {
              S.manual=false;S.gpsValid=true;
              S.rawT=Date.now()-65000;S.raw[0].positionAt=S.rawT;tick(true);
            }""")
            assert "Posledná známa obloha" in hint.inner_text()
            assert page.locator("#b-soon").is_hidden()

            page.evaluate("""() => {
              COL.types.A320={n:1,ver:1,first:Date.now()-60000};
              SOC.data={...SOC.data,relay:[{type:"A320",k:"TT",other:"BA",t:Date.now()-1000,
                hex:"NEZOBRAZIT",call:"NEZOBRAZIT",name:"NEZOBRAZIT"}]};
              setView("col");renderCards();
            }""")
            page.locator('#c-types [data-k="A320"]').first.tap()
            proof = page.locator(".relayProof")
            assert proof.is_visible(), page.locator("#cardBig").inner_text()
            assert "Jeden prelet. Dva kraje." in proof.inner_text()
            assert "Bratislavský kraj · Trnavský kraj" in proof.inner_text()
            assert "NEZOBRAZIT" not in proof.inner_text()
            assert proof.evaluate("(el) => el.scrollWidth <= el.clientWidth + 1")
            print(f"✓ krátke okno, klávesový výber, GPS, staré dáta a štafeta ({width}px, písmo {scale}×)")
        finally:
            ctx.close()
