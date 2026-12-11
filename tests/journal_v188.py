"""Three journal packs, synthetic history and no production writes."""

def journal_v188(browser, stub, errors, base="http://localhost:8799"):
    for width,height,scale in [(390,844,1),(320,568,2)]:
        c=browser.new_context(viewport={"width":width,"height":height},is_mobile=True,has_touch=True,
                              service_workers="block",reduced_motion="reduce")
        c.route(lambda url:url.startswith(("http://","https://")),stub)
        failure=[True]
        def world(route):
            if failure[0]:route.fulfill(status=503,content_type="application/json",body="{}")
            else:route.continue_()
        c.route("**/lib/journal-world.json*",world)
        p=c.new_page();p.set_default_timeout(10000);p.on("pageerror",lambda e: errors.append(str(e)))
        p.add_init_script("""Object.entries({ctl_onb:1,ctl_manual:true,ctl_pos:{lat:48.15,lon:17.11,alt:0},ctl_pushAsked:true,ctl_data:"simple"}).forEach(([k,v])=>localStorage.setItem(k,JSON.stringify(v)))""")
        try:
            p.goto(base+"/index.html")
            p.wait_for_function("() => window.__ctlBooted && !$('onb').offsetHeight")
            p.locator('nav [data-v=journal]').tap()
            p.evaluate("""scale=>{document.documentElement.style.setProperty('--fs',scale);
              const t=Date.now()-3*3600e3;COL.cx={};COL.types={A320:{n:2,first:t}};
              for(let i=0;i<9;i++)COL.cx['g'+i]={t:t-i*60000,ty:i===8?'B738':'A320',town:'Košice',reg:i===8?'OM-QA001':'',dest:'Praha'};
              for(let i=0;i<9;i++)COL.cx['s'+i]={t:t-(i+1)*864e5,ty:'A320',town:'Senec'};
              renderJournal();}""",scale)
            # Click the actual handler, independently of offscreen containment estimates.
            p.locator("#logMore").evaluate("e=>e.click()")
            p.wait_for_function("document.querySelectorAll('.logTrip').length>3")
            row=p.locator('[data-log="g8:0"]')
            p.locator("[data-unfold]").first.tap()
            n=p.locator(".logTrip").count()
            assert n>3 and row.is_visible()
            row.focus()
            p.evaluate("renderJournal()")
            assert row.evaluate("e=> e===document.activeElement")
            p.locator('nav [data-v=now]').tap();p.locator('nav [data-v=journal]').tap()
            assert p.locator(".logTrip").count()==n and row.is_visible()
            p.locator("#logFilterToggle").tap()
            p.locator('[data-lsel=town]').select_option('Košice')
            assert p.locator('[data-lf=all]').get_attribute('aria-pressed')=='false'
            p.locator("#logFilterToggle").tap()
            assert p.locator("#logActive").get_by_text("Miesto: Košice",exact=False).is_visible()
            p.locator("#logSearch").fill("omqa001")
            p.wait_for_function("""()=>$('logCount').textContent.startsWith('1 z 18')""")
            assert p.locator("#logSearch").evaluate("e=>e===document.activeElement")
            p.locator("[data-open-trip]").tap()
            assert "Filter zobrazuje 1 z 9" in p.locator("#logTripSheet").inner_text()
            p.locator("[data-trip-share]:not([data-trip-scope])").tap()
            p.locator("#logShareSheet img").wait_for()
            assert "9 stretnutí" in p.locator("#logShareSheet img").get_attribute("alt")
            p.keyboard.press("Escape")
            p.locator('[data-trip-scope=filtered]').tap()
            p.locator("#logShareSheet img").wait_for()
            alt=p.locator("#logShareSheet img").get_attribute("alt")
            assert "1 stretnutie" in alt and all(s not in alt for s in ("OM-QA001","Košice","Praha"))
            p.keyboard.press("Escape")
            p.wait_for_function("document.activeElement?.dataset.tripScope==='filtered'")
            p.locator("#logTripSheet [data-log-top-close]").tap()
            p.locator("#logDiscover").tap()
            p.locator('[data-journal-retry=world]').wait_for()
            failure[0]=False
            p.locator('[data-journal-retry=world]').tap()
            p.locator("#journalAlbum svg").wait_for()
            assert p.locator("[data-journal-map=world]").evaluate("e=>e===document.activeElement")
            top=p.locator("#passSheet [data-log-top-close]")
            assert top.evaluate("""e=>{e.scrollIntoView({block:'center'});const r=e.getBoundingClientRect();
              return r.width>=44&&r.height>=44&&e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))}""")
            top.tap()
            p.locator("#logSearchClear").tap()
            p.locator('[data-active-clear=town]').tap()
            p.locator("#logSearch").fill("kosice")
            p.wait_for_function("""()=>$('logCount').textContent.startsWith('9 z 18')""")
            # Fixed boundary for Bratislava winter time, independent of host timezone.
            a=1796856720000; z=a+19*60000
            out=p.evaluate("""([a,z])=>{logFilter=logDefault();logResetPresentation();
              COL.cx={m1:{t:a,town:'Senec',ty:'A320'},m2:{t:z,town:'Senec',ty:'B738'}};
              renderJournal();return [JournalModel.spansDays(a,z),document.querySelector('.logTripHead').textContent,
                  JournalShare.model(logState.complete[0]).day]}""",[a,z])
            assert out[0] and "9. 12. 2026" in out[1] and "10. 12. 2026" in out[1],out
            assert " – " in out[2],out
            assert p.evaluate("document.documentElement.scrollWidth===innerWidth")
            print(f"✓ Denník v188 {width}px/{scale}×: návrat, filtre, dva rozsahy PNG, fokus po retry, miestne dni")
        finally:c.close()
