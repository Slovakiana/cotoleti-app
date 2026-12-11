"""One disclosure chevron and independently loaded Hangár illustrations."""
import re

def screen_polish_regression(browser, stub, errors, base="http://localhost:8799"):
    ctx = browser.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True,
                              service_workers="block", reduced_motion="reduce")
    ctx.route(lambda url: url.startswith(("http://", "https://")), stub)
    page = ctx.new_page()
    page.on("pageerror", lambda e: errors.append(f"PAGEERROR šípky a profily: {e}"))
    try:
        page.goto(base + "/index.html")
        page.wait_for_function("() => document.activeElement === $('onbTitle')")
        page.locator("#noGps").tap()
        page.locator('#cities [data-c="Bratislava"]').tap()
        page.wait_for_function("() => S.manual && S.loaded && !$('onb').offsetHeight")
        for selector in ("#dailyBox", "#more", "#skyTools"):
            summary = page.locator(selector + " > summary")
            assert summary.is_visible(), selector
            before = summary.evaluate("""el => {
              const c=getComputedStyle(el,"::after");
              return [c.content,c.transform,c.borderRightWidth];
            }""")
            assert before[0] == '""' and before[2] == "2px", (selector, before)
            # Prevent hit-testing sticky controls during a long-page scroll.
            summary.focus()
            summary.press("Enter")
            page.wait_for_function("(s) => document.querySelector(s).open", arg=selector)
            page.wait_for_function("""([s,m]) =>
                getComputedStyle(document.querySelector(s+" > summary"),"::after").transform !== m
            """, arg=[selector, before[1]])
            summary.press("Enter")
            page.wait_for_function("(s) => !document.querySelector(s).open", arg=selector)
        page.evaluate("""() => {
            const types=["H25B","C25C","CL60","LJ45"];
            COL.types=Object.fromEntries(types.map((k,i)=>[k,{n:1,ver:1,first:Date.now()+i}]));
        }""")
        page.locator('nav [data-v="col"]').tap()
        urls = []
        for code in ("H25B", "C25C", "CL60", "LJ45"):
            image = page.locator(f'#c-types [data-k="{code}"] .hArt img')
            image.scroll_into_view_if_needed()
            page.wait_for_function("(img) => img.complete && img.naturalWidth > 0", arg=image.element_handle())
            url = image.get_attribute("src")
            extension = "svg" if code in ("H25B", "C25C") else "webp"
            assert re.search(rf"/{code.lower()}\.{extension}\?v=\d+$", url), url
            urls.append(url)
        assert len(set(urls)) == 4, urls
        print("✓ Obloha: jedna otočná šípka; Hangár: štyri odlišné, načítané kresby")
    finally:
        ctx.close()
