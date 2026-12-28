"""The featured card and reveal use synthetic collections only."""
def hangar_jewel(browser,stub,errors,base="http://localhost:8799"):
    for width,scale in [(390,1),(320,2)]:
        c=browser.new_context(viewport={'width':width,'height':844},is_mobile=True,has_touch=True,service_workers='block',reduced_motion='reduce',user_agent='Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1')
        telemetry=[]
        def record(route):
            if route.request.method=="POST" and route.request.url.endswith("/api/ev"):
                body=route.request.post_data_json
                if body.get("step","").startswith("u:hangar_"):
                    telemetry.append(body)
            return stub(route)
        c.route(lambda u:u.startswith(('http://','https://')),record)
        p=c.new_page();p.set_default_timeout(10000);p.on('pageerror',lambda e:errors.append(str(e)))
        p.add_init_script("""Object.defineProperty(navigator,"webdriver",{get:()=>false});
        Object.entries({ctl_onb:1,ctl_manual:true,ctl_pos:{lat:48.15,lon:17.11,alt:0},ctl_pushAsked:true,ctl_data:"simple"}).forEach(([k,v])=>localStorage.setItem(k,JSON.stringify(v)))""")
        try:
            p.goto(base+'/index.html');p.wait_for_function("() => window.__ctlBooted && !$('onb').offsetHeight")
            p.locator('nav [data-v=col]').tap()
            p.wait_for_function("() => LS.get('ctl_use',{}).s?.hangar_first_empty")
            assert not p.evaluate("!!LS.get('ctl_use',{}).s?.hangar_first_owned")
            p.evaluate("""x=>{document.documentElement.style.setProperty('--fs',x);
              const t=Date.now();COL.types={A320:{n:1,first:t-2000},A388:{n:1,first:t-1000,shiny:t,ver:1}};renderCol();}""",scale)
            feat=p.locator('#showcase [data-sk]').first
            assert feat.get_attribute('data-sk')=='A388'
            assert feat.locator('svg').is_visible()
            assert p.evaluate("() => $('hangarSpotlight').compareDocumentPosition($('compRow')) & Node.DOCUMENT_POSITION_FOLLOWING")
            feat.tap();p.locator('#cardBig h2').wait_for()
            assert 'Leskl' in p.locator('.hangarCardProof').inner_text()
            p.keyboard.press('Escape')
            p.locator('#c-types .mini[data-k=A320]').tap()
            p.locator('#cardBig h2').wait_for()
            p.locator('#cardBig .cardDetails summary').tap()
            p.locator('#cardBig [data-pin]').tap()
            p.wait_for_function("() => JSON.parse(localStorage.getItem('ctl_col')||'{}').show?.includes('A320')")
            p.keyboard.press('Escape')
            p.locator('#c-types [data-m=vault]').tap()
            assert p.locator('#hangarVaultTitle').is_visible()
            p.locator('#c-types .mini[data-k=A388]').tap()
            p.locator('#cardBig h2').wait_for()
            p.keyboard.press('Escape')
            p.evaluate("""() => {COL.show=['A320'];COL.showManual=true;COL.types.B748={n:1,first:Date.now()+1000,shiny:Date.now()+1000};renderCol()}""")
            assert feat.get_attribute('data-sk')=='A320'
            assert p.locator('#hangarSpotlight [data-h-action=featured]').count()==0  # v244: kartička je len raz, vo Vitríne
            p.locator('nav [data-v=now]').tap()
            p.evaluate("""() => {WB={hex:"qa",caught:{type:"A388",name:"Airbus A380",newType:false},special:"Lesklá kartička",jewel:"shiny",items:[]};waveBatchEnd()}""")
            assert p.locator('#cardM').is_hidden()
            p.locator('#waveJewel').tap()
            p.locator('#cardBig h2').wait_for()
            assert p.locator('#cardCollection').is_visible()
            p.locator("#cardBig .holoWrap svg").scroll_into_view_if_needed()
            p.wait_for_function("() => COL.pendingReveals['shiny:A388']?.seen")
            p.keyboard.press('Escape')
            p.wait_for_function("() => document.activeElement?.id==='waveFeedbackToggle'")
            assert p.evaluate("document.documentElement.scrollWidth===innerWidth")
            expected={"u:hangar_first_empty","u:hangar_album_seen","u:hangar_album_detail",
                      "u:hangar_feature_seen","u:hangar_feature_detail","u:hangar_vault_entry_seen",
                      "u:hangar_vault_open","u:hangar_vault_cards_seen","u:hangar_vault_detail",
                      "u:hangar_reveal_offer","u:hangar_reveal_art","u:hangar_pin_seen","u:hangar_pin_saved"}
            # Fetch from the last trusted action is asynchronous; use a Playwright wait that pumps route callbacks.
            for _ in range(20):
                if len(telemetry)>=len(expected):break
                p.wait_for_timeout(50)
            assert all(set(body)=={"step"} for body in telemetry),telemetry
            assert len(telemetry)==len(expected) and {body["step"] for body in telemetry}==expected,telemetry
            print(f'✓ Hangár {width}px/{scale}×: Vitrína, jedny Klenoty, zachované pripnutie, lesk bez automatického okna')
        finally:c.close()
