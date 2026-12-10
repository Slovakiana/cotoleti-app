"""The featured card and reveal use synthetic collections only."""
def hangar_jewel(browser,stub,errors,base="http://localhost:8799"):
    for width,scale in [(390,1),(320,2)]:
        c=browser.new_context(viewport={'width':width,'height':844},is_mobile=True,has_touch=True,service_workers='block',reduced_motion='reduce')
        c.route(lambda u:u.startswith(('http://','https://')),stub)
        p=c.new_page();p.set_default_timeout(10000);p.on('pageerror',lambda e:errors.append(str(e)))
        p.add_init_script("""Object.entries({ctl_onb:1,ctl_manual:true,ctl_pos:{lat:48.15,lon:17.11,alt:0},ctl_pushAsked:true,ctl_data:"simple"}).forEach(([k,v])=>localStorage.setItem(k,JSON.stringify(v)))""")
        try:
            p.goto(base+'/index.html');p.wait_for_function("() => window.__ctlBooted && !$('onb').offsetHeight")
            p.locator('nav [data-v=col]').tap()
            p.evaluate("""x=>{document.documentElement.style.setProperty('--fs',x);
              const t=Date.now();COL.types={A320:{n:1,first:t-2000},A388:{n:1,first:t-1000,shiny:t,ver:1}};renderCol();}""",scale)
            feat=p.locator('[data-h-action=featured]')
            assert feat.get_attribute('data-type')=='A388'
            assert feat.locator('svg').is_visible()
            assert p.evaluate("() => $('hangarSpotlight').compareDocumentPosition($('compRow')) & Node.DOCUMENT_POSITION_FOLLOWING")
            feat.tap();p.locator('#cardBig h2').wait_for()
            assert 'Leskl' in p.locator('.hangarCardProof').inner_text()
            p.keyboard.press('Escape')
            p.locator('[data-h-action=vault]').tap()
            assert p.locator('#hangarVaultTitle').evaluate('e=>e===document.activeElement')
            p.evaluate("""() => {COL.show=['A320'];COL.showManual=true;COL.types.B748={n:1,first:Date.now()+1000,shiny:Date.now()+1000};renderCol()}""")
            assert feat.get_attribute('data-type')=='A320'
            assert p.locator('[data-h-action=latest]').get_attribute('data-type')=='B748'
            p.locator('nav [data-v=now]').tap()
            p.evaluate("""() => {WB={hex:"qa",caught:{type:"A388",name:"Airbus A380",newType:false},special:"Lesklá kartička",jewel:"shiny",items:[]};waveBatchEnd()}""")
            assert p.locator('#cardM').is_hidden()
            p.locator('#waveJewel').tap()
            p.locator('#cardBig h2').wait_for()
            assert p.locator('#cardCollection').is_visible()
            p.keyboard.press('Escape')
            p.wait_for_function("() => document.activeElement?.id==='waveJewel'")
            assert p.evaluate("document.documentElement.scrollWidth===innerWidth")
            print(f'✓ Hangár {width}px/{scale}×: veľká karta, priame Klenoty, zachované pripnutie, lesk bez automatického okna')
        finally:c.close()
