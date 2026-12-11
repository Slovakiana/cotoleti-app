"""Odhalenia na skutočných obrazovkách, s testovacou zbierkou a bez produkcie."""

def reveals_pending(browser, stub, errors, base="http://localhost:8799"):
    ctx=browser.new_context(viewport={"width":390,"height":844},is_mobile=True,has_touch=True,
                            service_workers="block",reduced_motion="reduce")
    ctx.route(lambda u:u.startswith(("http://","https://")),stub)
    p=ctx.new_page()
    p.on("pageerror",lambda e:errors.append(str(e)))
    p.add_init_script("""Object.entries({ctl_onb:1,ctl_manual:true,ctl_pos:{lat:48.15,lon:17.11,alt:0},ctl_pushAsked:true,ctl_data:"simple"}).forEach(([k,v])=>localStorage.setItem(k,JSON.stringify(v)))""")
    try:
        p.goto(base+"/index.html")
        p.wait_for_function("() => window.__ctlBooted && !$('onb').offsetHeight")
        p.evaluate("""() => {
          COL.types.B738={n:1,first:Date.now()};
          waveBatchStart("aaaa01");
          WB.caught={type:"B738",name:"Boeing 737",newType:true};
          waveBatchEnd();
        }""")
        p.locator("#cardBig .holoWrap svg").wait_for()
        p.wait_for_function("() => COL.pendingReveals['first:B738']?.seen")
        p.keyboard.press("Escape")
        p.evaluate("""() => {
          waveBatchStart("aaaa02");
          WB.caught={type:"B738",name:"Boeing 737",newType:false};
          waveBatchEnd();
        }""")
        assert p.locator("#cardM").is_hidden()
        assert p.locator("#waveReveals").is_hidden()

        p.locator('nav [data-v=journal]').tap()
        p.evaluate("""() => {
          const t=Date.now();COL.types.A388={n:1,first:t-1,shiny:t};
          waveBatchStart("aaaa03");WB.caught={type:"A388",name:"Airbus A380",newType:false};
          WB.special="Lesklá kartička";WB.jewel="shiny";waveBatchEnd();
          // Neúspešný prvý zápis nesmie odmenu zobrať z frontu.
          const prev=Storage.prototype.setItem;
          Storage.prototype.setItem=function(k,v){if(k==="ctl_col")throw Error("QA quota");return prev.call(this,k,v)};
          try{if(lsFlush())throw Error("QA save should fail");if(!revealPending().some(([id])=>id==="shiny:A388"))throw Error("QA reward lost");}
          finally{Storage.prototype.setItem=prev}
          if(!lsFlush())throw Error("QA retry failed");
        }""")
        assert p.locator("#cardM").is_hidden()
        p.reload()
        p.wait_for_function("() => window.__ctlBooted && !$('onb').offsetHeight")
        p.locator("#waveReveals button[data-kind=shiny]").wait_for()
        with p.expect_event("domcontentloaded"):
            p.evaluate("""() => {
              localStorage.setItem("ctl_pB:ctl_col",JSON.stringify({hex:{},types:{},pts:0,n:0,ach:{}}));
              profSwitch("B");
            }""")
        p.wait_for_function("() => window.__ctlBooted && profState().cur==='B'")
        assert p.locator("#waveReveals").is_hidden()
        with p.expect_event("domcontentloaded"):
            p.evaluate('() => {profSwitch("A")}')
        p.wait_for_function("() => window.__ctlBooted && profState().cur==='A'")
        p.locator('nav [data-v=col]').tap()
        p.locator("#hangarReveals button[data-kind=shiny]").wait_for()
        p.locator("#hangarReveals button[data-kind=shiny]").tap()
        p.locator("#cardBig .holoWrap svg").wait_for()
        p.wait_for_function("() => COL.pendingReveals['shiny:A388']?.seen")
        p.keyboard.press("Escape")
        assert p.locator("#hangarReveals").is_hidden()
        p.locator('nav [data-v=now]').tap()
        assert p.locator("#waveReveals").is_hidden()
        p.wait_for_function("() => JSON.parse(localStorage.getItem('ctl_col')||'{}').pendingReveals?.['shiny:A388']?.seen")
        p.reload()
        p.wait_for_function("() => window.__ctlBooted")
        assert p.locator("#waveReveals").is_hidden()
        p.evaluate("""() => {
          COL.types.B744={n:1,first:Date.now()};
          const edition=EDS.find(e=>e[0]!=="santa2026");
          edAdd("B744",{id:edition[0],n:edition[2],no:7});
          window.qaEdition=edition[0];
          waveBatchStart("aaaa04");
          WB.caught={type:"B744",name:"Boeing 747-400",newType:true};
          WB.jewel="edition";WB.editionId=edition[0];WB.special=edition[2];waveBatchEnd();
        }""")
        p.locator("#cardBig .holoWrap svg").wait_for()
        p.wait_for_function("() => COL.pendingReveals['first:B744']?.seen")
        assert p.locator("#editionDetail").is_hidden()
        p.keyboard.press("Escape")
        p.locator("#waveReveals button[data-kind=edition]").tap()
        p.locator("#editionDetail").wait_for()
        p.wait_for_function("() => COL.pendingReveals['edition:'+window.qaEdition]?.seen")
        assert "7" in p.locator("#editionDetailFace .editionCaption").inner_text()
        print("✓ Trvalé odhalenie: prvý typ raz, bežné opakovanie, profily, lesk po reloade, edícia iba na dotyk")
    finally:ctx.close()
