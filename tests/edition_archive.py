"""Hangár: získaná edícia zostáva dostupná, zmeškaná je čestne archivovaná."""


def edition_archive_regression(browser, stub, errors, base_url="http://localhost:8799"):
    ctx = browser.new_context(viewport={"width": 320, "height": 844}, is_mobile=True,
                              has_touch=True, service_workers="block", reduced_motion="reduce")
    ctx.route(lambda url: url.startswith(("http://", "https://")), stub)
    ctx.add_init_script("""(() => {
      for (const [k,v] of Object.entries({ctl_onb:1,ctl_manual:true,ctl_pushAsked:true,ctl_pos:{lat:48.15,lon:17.11,alt:0}}))
        localStorage.setItem(k, JSON.stringify(v));
    })()""")
    page = ctx.new_page()
    page.on("pageerror", lambda e: errors.append("PAGEERROR Edície " + str(e)))
    try:
        page.goto(base_url + "/index.html")
        page.wait_for_function("() => window.__ctlBooted && !$('onb').offsetHeight")
        page.evaluate("""() => {
          Date.now=()=>Date.parse("2026-12-10T12:00:00Z");
          COL.ed={advent2026:{n:"Prvá adventná nedeľa 2026",no:5,ty:"A320"}};
        }""")
        page.locator('nav [data-v="col"]').tap()
        page.locator('#albumModes summary').tap()
        page.locator('[data-htab="spec"]').tap()
        page.locator('button[data-m="ed"]').tap()
        section = page.locator("#c-types")
        assert "Získané edície: 1 ·" in section.inner_text()
        assert "1/17" not in section.inner_text()
        assert section.locator('[data-open-edition="advent2026"]').is_visible()
        assert section.locator('[data-open-edition="lucia2026"]').is_visible()
        archive = section.locator(".editionArchive")
        archived = archive.locator('[data-open-edition="mikulas2026"]')
        assert archived.is_hidden()
        archive.locator("summary").tap()
        assert "už sa nedajú získať" in archive.inner_text()
        assert archived.is_visible()
        archived.tap()
        detail = page.locator("#editionDetail")
        assert detail.is_visible()
        assert "sa skončila a už sa nedá získať" in detail.inner_text()
        detail.locator('button').first.tap()
        page.evaluate("renderCards()")
        assert archive.evaluate("(d)=>d.open")
        assert section.locator('[data-open-edition="advent2026"]').count() == 1
        assert section.locator('[data-open-edition="mikulas2026"]').count() == 1
    finally:
        ctx.close()
    print("✓ Edície: získaná kartička, plánované obdobie a samostatný archív bez dvojitého zobrazenia")
