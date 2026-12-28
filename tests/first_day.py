import json


def first_day_regression(browser, stub, errors, base_url="http://localhost:8799"):
    """v245: uvítanie pred stiahnutím appky, prvá kartička bez hádanky, pozvánka spojí kamarátov."""
    ctx = browser.new_context(viewport={"width": 390, "height": 740}, service_workers="block", locale="sk-SK",
                              geolocation={"latitude": 48.15, "longitude": 17.11}, permissions=["geolocation"])
    ctx.route("**/*", stub)
    held, sent = [], []
    ctx.route("**/js/moment.js*", lambda route: held.append(route))

    def friend(route):
        sent.append(json.loads(route.request.post_data))
        route.fulfill(status=200, content_type="application/json", headers={"access-control-allow-origin": "*"},
                      body=json.dumps({"ok": True, "n": "Vetroplach"}))

    ctx.route("**/api/friend", friend)
    page = ctx.new_page()
    page.on("pageerror", lambda e: errors.append("PAGEERROR Prvý deň " + str(e)))
    try:
        page.goto(f"{base_url}/index.html?r={'a' * 16}&k={'b' * 10}", wait_until="commit")
        page.locator("#go").wait_for(state="visible", timeout=5000)
        assert not page.evaluate("!!window.__ctlBooted")
        page.locator("#onbBig").check()
        page.locator("#go").click()
        assert page.evaluate("document.getElementById('go').getAttribute('aria-busy') === 'true' && !localStorage.getItem('ctl_onb')")
        page.wait_for_timeout(300)
        ctx.unroute("**/js/moment.js*")
        for route in held:
            route.continue_()
        page.wait_for_function("() => window.__ctlBooted && !$('onb').offsetHeight && LS.get('ctl_onb',0) && S.loaded", timeout=15000)
        assert page.evaluate("LS.get('ctl_big',false) && !document.querySelector('main').inert && !location.search")
        # prvé tri kartičky bez hádanky, od štvrtej príde
        assert page.evaluate("""() => {
            const box=document.createElement('div');COL.types={A320:{n:1,first:1}};
            const first=cardGuessScene(box,'A320','c',()=>{});
            for(const k of ['B738','A388','AT76'])COL.types[k]={n:1,first:1};
            return !first&&cardGuessScene(box,'AT76','c',()=>{});}""")
        page.evaluate("() => {COL.n=4;PID='c'.repeat(16);document.querySelectorAll('.modal.on').forEach(m=>closeModal(m))}")
        page.wait_for_function("() => {friendOffer();return $('friendM').classList.contains('on')}")
        page.locator("#friendYes").click()
        page.wait_for_function("() => !$('friendM').classList.contains('on') && !LS.get('ctl_refk',null)")
        assert sent[0]["pid"] == "a" * 16 and sent[0]["fk"] == "b" * 10
        # nezískaná kartička: tlačidlá sa neprekrývajú, jedno ťuknutie = cieľ aj sledovanie
        page.evaluate("() => {LS.set('ctl_pushHunt',true);openLocked('A35K')}")
        assert page.evaluate("""() => {const a=document.querySelector('.lockedActs [data-where]').getBoundingClientRect(),b=document.querySelector('[data-hunt-pick]').getBoundingClientRect();
            return a.right<=b.left||a.bottom<=b.top}""")
        page.locator("[data-hunt-pick]").click()
        assert page.evaluate("LS.get('ctl_watchT',[]).includes('A35K') && LS.get('ctl_collectorHunt','')==='A35K'")
        page.locator("[data-hunt-pick]").click()
        assert page.evaluate("!LS.get('ctl_watchT',[]).length && !LS.get('ctl_collectorHunt','')")
    finally:
        ctx.close()
