"""Regresie druhého UX auditu Oblohy na izolovanej testovacej oblohe."""
from radar_journey_v180 import _context, SET_RADAR

def radar_second_audit(browser, stub, errors, base="http://localhost:8799"):
    ctx,page,_ = _context(browser,stub,errors,320,False)
    try:
        page.goto(base+"/index.html")
        page.locator("#noGps").tap()
        page.locator('#cities [data-c=Bratislava]').tap()
        page.wait_for_function("() => S.manual && S.loaded && !$('onb').offsetHeight")
        page.evaluate("document.documentElement.style.setProperty('--fs',2)")

        page.evaluate(SET_RADAR,"empty")
        page.locator("#radarListBtn").tap()
        assert page.locator("#list .nearEmpty").is_visible()
        page.evaluate(SET_RADAR,"near")
        row=page.locator('#list .row[data-hex=f0aa01]')
        row.wait_for()
        assert page.locator("#nearLiveCount").inner_text()=="1 nad obzorom"
        assert not page.locator("#list .nearEmpty").count()
        row.focus()
        page.evaluate("window.qaRow=document.activeElement")
        page.evaluate(SET_RADAR,"live")
        assert page.locator("#list .row").count()==2
        assert row.evaluate("e=> e===window.qaRow && e===document.activeElement")
        page.evaluate(SET_RADAR,"empty")
        assert row.get_attribute("aria-disabled")=="true"
        assert page.locator("#nearLiveCount").inner_text()=="0 nad obzorom"
        page.keyboard.press("Escape")
        page.wait_for_function("document.activeElement.id==='radarListBtn'")

        page.evaluate(SET_RADAR,"live")
        page.evaluate("""() => {S.pick='f0aa02';tick(true);
          SOC.lowWatch={hex:'f0aa01',t:Date.now()};tick(true);}""")
        assert page.evaluate("S.top.hex")=="f0aa02"
        page.evaluate("""() => {S.pick='f0aa01';
          S.raw=S.raw.slice(0,1).map(a=>({...a,lat:48.31,alt:950,tr:0,spd:0}));tick(true)}""")
        assert page.locator("#waveLbl").inner_text()=="Mávni bez kartičky"
        page.evaluate(SET_RADAR,"offline")
        page.evaluate("tick(false)")
        assert page.locator("#waveLbl").inner_text()=="Uložiť mávnutie"

        page.evaluate(SET_RADAR,"near")
        page.locator("#b-reactions").tap()
        buttons=page.locator("#wavePick button")
        assert buttons.count()==7
        for button in buttons.all():
            assert button.evaluate("""e=>{e.scrollIntoView({block:'center'});
              const r=e.getBoundingClientRect(),t=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
              return r.width>=44&&r.height>=44&&r.left>=0&&r.right<=innerWidth&&e.contains(t)}""")
        page.keyboard.press("Escape")

        page.evaluate("""() => {showFirstWaveResult('QA výsledok lietadla','done');
          Object.defineProperty(navigator.permissions,'query',{value:async()=>({state:'denied'}),configurable:true});}""")
        page.evaluate(SET_RADAR,"city")
        page.locator("#firstWaveAction").tap()
        page.wait_for_function("() => $('radarGpsNotice').textContent.includes('GPS je vypnuté')")
        assert page.locator("#firstWaveResult").text_content()=="QA výsledok lietadla"
        assert not page.locator("#waveFeedback").get_attribute("open")
        print("✓ druhý audit: živé riadky a fokus, ručný cieľ, názov Mávni, 7 reakcií, GPS mimo výsledku")
    finally:
        ctx.close()
