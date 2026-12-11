"""One form goal, courtesy of the ordinary Hangár and Obloha UI. Flights are synthetic."""
from playwright.sync_api import expect


def form_hunt_regression(browser, stub, errors, base="http://localhost:8799"):
    ctx = browser.new_context(viewport={"width":390,"height":844}, is_mobile=True, has_touch=True,
                              geolocation={"latitude":48.15,"longitude":17.11}, permissions=["geolocation"],
                              service_workers="block", reduced_motion="reduce")
    waves = []
    def route_handler(route):
        if route.request.url.endswith("/api/wave"):
            waves.append(route.request.post_data_json)
        stub(route)
    ctx.route("**/*",route_handler)
    p=ctx.new_page()
    p.set_default_timeout(12000)
    p.on("pageerror",lambda e: errors.append(str(e)))
    p.add_init_script("""
        Object.entries({ctl_onb:1,ctl_manual:false,ctl_pos:{lat:48.15,lon:17.11,alt:0},ctl_pushAsked:true,ctl_data:"simple"})
        .forEach(([k,v])=>localStorage.setItem(k,JSON.stringify(v)));
    """)
    try:
        p.goto(base+"/index.html")
        p.wait_for_function("() => window.__ctlBooted && !$('onb').offsetHeight && S.loaded && gpsFresh() && S.list.some(a=>a.type==='B738'&&a.el>=20)")
        p.evaluate("""() => {
            const t=Date.now()-200000;
            COL.types.B738={n:1,ver:1,first:t,fp:{t}};
            COL.types.A320={n:1,ver:1,first:t,fp:{t},forms:{n:t,g:t}};
            LS.set("ctl_col",COL); LS.set("ctl_collectorHunt","A388"); lsFlush();
            SPACE.sunAlt=()=>-20;
        }""")
        p.locator('nav [data-v=col]').tap()
        p.locator("#c-types [data-k=B738]").tap()
        p.locator('#cardBig [data-hunt-form-pick=g]').tap()
        assert p.evaluate("collectorHuntModel().form")=="g"
        p.locator('#cardBig [data-hunt-form-pick=n]').tap()
        assert p.evaluate("LS.get('ctl_collectorHunt','')")=="B738:n"
        p.keyboard.press("Escape")
        expect(p.locator("[data-h-action=goal]")).to_contain_text("forma chýba")
        p.locator('nav [data-v=now]').tap()
        expect(p.locator('#huntHome')).to_have_attribute("data-state","near")
        p.evaluate("""() => {S.pick='49d3c1';tick(false)}""")
        assert p.evaluate("S.pick")=="49d3c1"
        assert p.locator("#huntHomeGo").inner_text()=="🎯 Detail cieľa"
        p.locator("#huntHomeGo").tap()
        expect(p.locator("#cardBig h2")).to_contain_text("737")
        assert p.evaluate("S.pick")=="49d3c1"
        p.keyboard.press("Escape")
        p.evaluate("""() => {S.pick=null;tick(false)}""")
        p.locator("#huntHomeGo").tap()
        assert p.evaluate("S.pick")=="4ca123" and not waves
        # Simulate the end of the night while the request is in flight.
        p.evaluate("""() => {const old=apiPost;apiPost=async(...args)=>{
          if(args[0]==="/api/wave")SPACE.sunAlt=()=>0;
          return old(...args);
        }}""")
        p.locator("#b-wave").tap()
        p.wait_for_function("() => collectorHuntModel().done")
        expect(p.locator('#huntHome')).to_have_attribute("data-state","done")
        assert p.evaluate("hasCardForm(COL.types.B738,'n') && !hasCardForm(COL.types.B738,'g')")
        assert len(waves)==1 and "formSun" not in waves[0],waves
        p.locator('nav [data-v=col]').tap()
        expect(p.locator("[data-h-action=goal]")).to_contain_text("Forma získaná")
        p.evaluate("""() => {atlasMode='sets';hangarTabSet('spec')}""")
        p.locator('[data-alb=form]').tap()
        expect(p.locator('[data-set-id=sky_night] .sp')).to_contain_text("2/2")
        expect(p.locator('[data-set-id=sky_gold] .sp')).to_contain_text("1/2")
        expect(p.locator('[data-set-id=sky_twilight] .sp')).to_contain_text("1/1")
        print("✓ Lov formy 390 px: jeden cieľ, ručný výber, podmienky v čase mávnutia a pokrok sád")
    finally:
        ctx.close()
