"""Denník: krátky priechod bez produkčnej telemetrie, pre Chromium aj WebKit."""
import os
from pathlib import Path


def journal_journey_regression(browser, stub, errors, base_url="http://localhost:8799"):
    for width in (320, 390):
        ctx = browser.new_context(viewport={"width": width, "height": 844}, is_mobile=True,
                                  has_touch=True, reduced_motion="reduce", service_workers="block")
        ctx.route(lambda url: url.startswith(("http://", "https://")), stub)
        map_fails = [True]

        def map_asset(route):
            if map_fails[0]:
                route.fulfill(status=503, content_type="application/json", body="{}")
            else:
                route.continue_()

        ctx.route("**/lib/journal-world.json*", map_asset)
        pg = ctx.new_page()
        pg.on("pageerror", lambda e: errors.append("PAGEERROR Denník " + str(e)))
        try:
            pg.add_init_script("""(() => {
                for (const [k,v] of Object.entries({ctl_onb:1,ctl_manual:true,ctl_pos:{lat:48.15,lon:17.11,alt:0},ctl_pushAsked:true,ctl_data:"simple"}))
                  localStorage.setItem(k,JSON.stringify(v));
            })()""")
            pg.goto(base_url + "/index.html")
            pg.wait_for_function("() => window.__ctlBooted && !$('onb').offsetHeight")
            pg.locator('nav [data-v="journal"]').click()
            assert pg.locator(".logEmpty h2").inner_text() in (
                "Tvoje prvé stretnutie je ešte pred tebou","Ešte nemáš uložené stretnutie")
            assert pg.locator("#logFilterToggle").is_hidden()
            assert pg.locator("#logDiscover").is_visible()
            # Syntetické súkromné údaje bez siete; druhé stretnutie nemá vlastnú trasu.
            pg.evaluate("""() => {
              const t=Date.now()-3*3600e3;
              COL.cx={j001:{t:t-864e5,ty:"A320",town:"Bratislava",reg:"EI-TEST",ap:"LHR",oa:"VIE",
                dlat:51.5,dlon:-0.5,dest:"Londýn",re:[{t,town:"Košice",alt:1200}]}};
              COL.types={A320:{name:"Airbus A320",first:t-864e5,n:1,ver:1}};
              renderJournal();
            }""")
            original = pg.locator('#logFeed [data-log="j001:0"]')
            assert "Prvý nový typ" in original.text_content()
            pg.evaluate("""() => {
              COL.types.A320.first-=2*864e5;
              COL.cx.j001.dest="Praha & okolí";
              renderJournal();
            }""")
            assert "Cieľ: Praha & okolí" in original.text_content()
            assert "Cieľ: Praha & okolí" in original.get_attribute("aria-label")
            assert original.locator("time[datetime]").count() == 1
            pg.evaluate("""() => {
              COL.types.A320.first=COL.cx.j001.t;
              COL.cx.j001.dest="Londýn";
              renderJournal();
            }""")
            assert pg.locator(".logRows").first.evaluate("""(row) => {
              const style=getComputedStyle(row);
              return style.backgroundImage==="none" && style.backgroundColor!=="rgba(0, 0, 0, 0)";
            }""")
            # Poslednú akciu musí byť možné odkryť a stlačiť aj pred pevnou lištou.
            pg.evaluate("() => window.scrollTo(0, document.scrollingElement.scrollHeight)")
            observations = pg.locator("#v-journal .logObs summary")
            assert observations.evaluate("""(summary) => {
              const r=summary.getBoundingClientRect(), bar=document.querySelector("nav").getBoundingClientRect();
              return r.bottom<=bar.top && summary.contains(document.elementFromPoint((r.left+r.right)/2, (r.top+r.bottom)/2));
            }""")
            observations.tap()
            assert observations.locator("..").get_attribute("open") is not None
            observations.tap()
            pg.locator("#logDiscover").click()
            pg.locator("[data-journal-retry='world']").wait_for(state="visible")
            pg.evaluate("document.documentElement.style.setProperty('--fs','2')")
            high = pg.locator('#logPass button[data-rec^="hi:"]')
            assert high.inner_text()=="1,2 km", high.inner_text()
            assert high.evaluate("""(high) => {
              const pass=high.closest(".logPass"), records=high.closest(".logRecords");
              if(pass.scrollWidth>pass.clientWidth+1 || records.scrollWidth>records.clientWidth+1) return false;
              return [...records.querySelectorAll("dt,dd,button")].every(e=>{
                const r=e.getBoundingClientRect(),range=document.createRange(), p=pass.getBoundingClientRect();
                range.selectNodeContents(e);
                return r.left>=p.left&&r.right<=p.right&&[...range.getClientRects()]
                  .every(t=>t.left>=r.left-1&&t.right<=r.right+1);
              });
            }""")
            pg.evaluate("document.documentElement.style.removeProperty('--fs')")
            map_fails[0] = False
            pg.locator("[data-journal-retry='world']").click()
            pg.locator("#journalAlbum svg").wait_for(state="visible")
            pg.locator('#logPass [data-pass="town"]').click()
            assert pg.locator('#logFilters [data-lsel="town"]').is_visible()
            pg.locator('#logFilters [data-lsel="town"]').select_option("Košice")
            assert "1 z 2" in pg.locator("#logCount").inner_text()
            pg.locator("[data-reset-log]").click()
            pg.locator("#logFilterToggle").click()  # close already open filter
            second = pg.locator('#logFeed [data-log^="j001:r:"]').first
            assert "Znova EI-TEST" in second.text_content(), second.text_content()
            second.click()
            assert pg.locator("#logSheet").is_visible()
            assert "Trasa nie je známa" in pg.locator("#logSheet").inner_text()
            assert "Londýn" not in pg.locator("#logSheet").inner_text()
            assert pg.evaluate("document.activeElement.id === 'logSheetTitle'")
            pg.locator("#logSheet [data-sheet-close]").click()
            pg.wait_for_function("() => document.activeElement?.dataset.log?.startsWith('j001:r:')")
            pg.locator('[data-open-trip]').first.click()
            pg.locator("#logTripSheet [data-trip-share]").click()
            try:
                pg.locator("#logShareSheet img").wait_for(state="visible", timeout=8000)
                pg.wait_for_function("() => document.querySelector('#logShareSheet img').naturalWidth > 0", timeout=8000)
            except Exception:
                print(pg.evaluate("""() => {
                  const d=document.getElementById('logShareSheet'), img=d?.querySelector('img');
                  return {open:d?.open, status:d?.querySelector('[role=status]')?.textContent,
                    hasSource:!!img?.getAttribute('src'), width:img?.naturalWidth, hidden:img?.hidden};
                }"""),errors)
                raise
            assert "Bez polohy" in pg.locator("#logShareSheet").inner_text()
            assert "Košice" not in pg.locator("#logShareSheet img").get_attribute("alt")
            assert pg.locator("#logShareSheet [data-log-save-file]").is_visible()
            pg.locator("#logShareSheet [data-log-share-close]").click()
            pg.wait_for_function("() => document.activeElement?.hasAttribute('data-trip-share')")
            pg.locator("#logTripSheet [data-sheet-close]").click()
            # Complete history, a folded result behind a restrictive filter, direct after-wave shortcut.
            pg.evaluate("""() => {
              const t=Date.now()-44*864e5; COL.cx={};
              for(let i=0;i<300;i++)COL.cx['old'+i]={t:t+i*90000,ty:"A320",reg:"EI-TEST",town:"Bratislava"};
              logFilter.f="re";renderJournal();journalWaveLink("old0:0");showFirstWaveResult("Overené stretnutie");setView("now");
            }""")
            pg.locator("#waveFeedbackToggle").click()
            pg.locator("#waveOpenLog").click()
            assert pg.locator("#logSheet").is_visible()
            assert pg.evaluate("() => $('logFeed').querySelector('[data-log=\"old0:0\"]') !== null")
            pg.locator("#logSheet [data-sheet-close]").click()
            assert pg.evaluate("() => document.documentElement.scrollWidth <= document.documentElement.clientWidth")
            pg.evaluate("() => {LS.set('ctl_kid',true);renderJournal();}")
            ctx.set_offline(True)
            pg.locator('nav [data-v="now"]').click()
            pg.locator('nav [data-v="journal"]').click()
            assert "300" in pg.locator("#logCount").inner_text()
            assert not pg.locator("#logFeed").get_by_text("Bratislava", exact=False).count()
            if os.environ.get("JOURNAL_SCREENSHOTS"):
                out = Path(os.environ["JOURNAL_SCREENSHOTS"])
                out.mkdir(parents=True, exist_ok=True)
                pg.screenshot(path=str(out / f"dennik-{width}.png"))
        finally:
            ctx.close()
    print("✓ Denník: prvý a 300 zápisov, ciele a výpravy, pas pri 200 % písme, priamy odkaz, filtre, mapa/retry, súkromný export a história offline na 320/390 px")
