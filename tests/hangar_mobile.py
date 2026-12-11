"""Reálny Hangár s lokálnou zbierkou: formát počtov, album a veľký text."""

def hangar_mobile_regression(browser, stub, errors, base="http://localhost:8799"):
    for width, scale in [(320, 2), (390, 1)]:
        ctx = browser.new_context(viewport={"width": width, "height": 844}, is_mobile=True, has_touch=True,
                                  service_workers="block", reduced_motion="reduce")
        ctx.route(lambda url: url.startswith(("http://", "https://")), stub)
        page = ctx.new_page()
        page.on("pageerror", lambda e: errors.append(f"PAGEERROR Hangár {width}px: {e}"))
        try:
            page.goto(base + "/index.html")
            page.wait_for_function("() => document.activeElement === $('onbTitle')")
            page.locator("#noGps").tap()
            page.locator('#cities [data-c="Bratislava"]').tap()
            page.wait_for_function("() => S.manual && S.loaded && !$('onb').offsetHeight")
            page.evaluate("""scale => {
              document.documentElement.style.setProperty("--fs",scale);
              const series=CATALOG.map(x=>x[0]).filter(inSeries).slice(0,31);
              const other=Object.keys(TYPE_NAMES).filter(k=>!CAT[k]).slice(0,3);
              const keys=[...series,...other], today=Date.now();
              COL.types=Object.fromEntries(keys.map((k,i)=>[k,{n:1,first:today+i,ver:1}]));
              LS.set("ctl_skyLog",Object.fromEntries(series.slice(0,20).map(k=>[k,[gameDay(),2]])));
            }""", scale)
            page.locator('nav [data-v="col"]').tap()
            page.locator("#v-col.on").wait_for()
            root = page.locator("#c-types")
            assert "31 zo " in page.locator("#c-cardsN").inner_text().lower(), (page.locator("#c-cardsN").inner_text(), page.evaluate("Object.keys(COL.types)"))
            total = int(page.locator("#c-cardsN").inner_text().split()[-1])
            assert root.locator('[data-m=mine]').inner_text() == "Moje typy · 34"
            assert root.locator('[data-m=miss]').inner_text() == f"Chýbajú v sérii · {total - 31}"
            assert "mimo Série 1" in root.locator(".atlasCountNote").inner_text()
            assert root.locator("[data-all]").inner_text().startswith("Zobraziť všetky kartičky (34)")
            assert root.locator(".mini").count() == 6

            def check_bounds():
                report = page.evaluate("""() => {
                  const panel=$("atlasSection").getBoundingClientRect();
                  const nodes=[...document.querySelectorAll(
                    "#c-types button, #c-types .hMeta, #c-types .hName, #skyAlbum button, #skyAlbum summary")];
                  return nodes.filter(el=>{
                    const r=el.getBoundingClientRect();
                    return r.width>0 && (r.left<panel.left-.5 || r.right>panel.right+.5 || el.scrollWidth-el.clientWidth>1);
                  }).map(el=>[el.className,el.textContent,rsize(el)]);
                  function rsize(el){return [el.clientWidth,el.scrollWidth, el.getBoundingClientRect().right, panel.right]}
                }""")
                assert not report, report
            check_bounds()
            root.locator("[data-all]").tap()
            assert root.locator(".mini").count() == 34
            assert root.locator(".mini").nth(6).evaluate("(e) => document.activeElement === e")
            check_bounds()

            completed = page.locator("#skyAlbum .skyComplete")
            summary = completed.locator("summary")
            assert "Hotovo 20/20" in summary.inner_text()
            assert completed.locator(".skySlot").first.is_hidden()
            summary.tap()
            assert completed.locator(".skySlot").count() == 20
            check_bounds()
            completed.locator(".skySlot").first.focus()
            page.evaluate("skyAlbumRender()")
            assert completed.locator(".skySlot").first.evaluate("(e) => document.activeElement === e")
            summary.tap()
            assert completed.locator(".skySlot").first.is_hidden()

            page.evaluate("""() => {
              const k=skyAlbumTypes()[0];
              delete COL.types[k];
              skyAlbumRender();
            }""")
            assert page.locator("#skyAlbum .skyComplete").count() == 0
            assert page.locator("#skyAlbum .skyAlbumGrid .skySlot").first.is_visible()
            assert page.locator("#skyAlbum [role=progressbar]").get_attribute("aria-valuenow") == "19"
            check_bounds()
            print(f"✓ Hangár: zrozumiteľné počty, prístupné karty, zbalený hotový album ({width}px, písmo {scale}×)")
        finally:
            ctx.close()
