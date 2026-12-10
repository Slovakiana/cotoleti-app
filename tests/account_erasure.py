"""Erasure UI on a mobile viewport, against fixture data only."""
import json

def account_erasure_regression(browser, stub, errors, base="http://localhost:8799"):
    target="v2aaaaaaaaaaaaaaaaaaaaaaaa"
    sibling="v2bbbbbbbbbbbbbbbbbbbbbbbb"
    token="only-target-fixture-token"
    requests=[]
    removed=False
    h={"access-control-allow-origin":"*"}
    ctx=browser.new_context(viewport={"width":390,"height":844},is_mobile=True,has_touch=True,
                            service_workers="block",permissions=["geolocation"],
                            geolocation={"latitude":48.15,"longitude":17.11})
    def hello(route):
        b=json.loads(route.request.post_data or "{}")
        if b.get("id")==target and removed:
            route.fulfill(status=401,headers=h,json={"error":"moved"})
        else:
            route.fulfill(headers=h,json={"tok":token,"pid":"fixture-public01","fk":"test-key","epoch":7})
    def forget(route):
        nonlocal removed
        requests.append(json.loads(route.request.post_data or "{}"))
        assert requests[-1]=={"id":target,"tok":token}
        if not removed:
            removed=True
            route.abort("failed") # server already committed, first response lost
        else:
            route.fulfill(headers=h,json={"ok":True})
    ctx.route("**/*",stub)
    ctx.route("**/api/hello",hello)
    ctx.route("**/api/forget",forget)
    ctx.route("**/api/account/status",lambda r:r.fulfill(headers=h,json={"rollout":"off"}))
    p=ctx.new_page()
    p.on("pageerror",lambda e:errors.append("PAGEERROR zmazanie účtu "+str(e)))
    def show_settings():
        p.evaluate("setView('col');$('settings').open=true")
        p.locator("#b-forget").click()
        p.locator("#forgetDialog").wait_for(state="visible")
    try:
        p.goto(base+"/index.html")
        p.evaluate("""([id,sib,tok])=>{
          const fixture={ctl_cid:id,ctl_tok:tok,ctl_tok0:tok,ctl_reset_epoch:7,
            ctl_onb:1,ctl_night:'auto',ctl_kid:false,ctl_kpin:'fixture-pin',
            ctl_col:{hex:{},types:{A320:{n:1}},n:1,ach:{}},
            'ctl_pA:ctl_cid':id,'ctl_pA:ctl_col':{n:1},
            'ctl_pB:ctl_cid':sib,'ctl_pB:ctl_col':{n:42},
            ctl_profs:{cur:'A',n:{A:'Vymazať',B:'Zachovať'}}};
          for(const [k,v] of Object.entries(fixture))localStorage.setItem(k,JSON.stringify(v))
        }""",[target,sibling,token])
        p.reload()
        p.wait_for_function("SOC.cid==='v2aaaaaaaaaaaaaaaaaaaaaaaa'")
        show_settings()
        assert p.locator("#forgetConfirm").is_disabled()
        p.locator("#forgetText").fill("ZMAZAT")
        assert p.locator("#forgetConfirm").is_disabled()
        p.locator("#forgetCancel").click()
        assert not requests
        show_settings()
        p.locator("#forgetText").fill("Zmazať")
        p.locator("#forgetConfirm").click()
        p.wait_for_function("()=>$('forgetStatus').textContent.includes('Výmaz sa nepodarilo potvrdiť')")
        assert p.evaluate("JSON.parse(localStorage.getItem('ctl_col')).n") == 1
        assert p.evaluate("JSON.parse(localStorage.getItem('ctl_forget_intents'))[SOC.cid]") == "pending"
        p.reload()
        p.wait_for_function("() => SOC.moved")
        show_settings()
        assert "ešte nie je dokončený" in p.locator("#forgetStatus").inner_text()
        p.locator("#forgetText").fill("ZMAZAŤ")
        p.locator("#forgetConfirm").click()
        p.wait_for_function("()=>$('forgetStatus').textContent.includes('Účet je odstránený')")
        assert requests==[{"id":target,"tok":token}]*2
        assert p.evaluate("localStorage.getItem('ctl_pA:ctl_col')") is None
        assert p.evaluate("JSON.parse(localStorage.getItem('ctl_pB:ctl_col')).n") == 42
        assert p.evaluate("JSON.parse(localStorage.getItem('ctl_pB:ctl_cid'))") == sibling
        assert p.evaluate("JSON.parse(localStorage.getItem('ctl_profs')).n.B") == "Zachovať"
        assert p.evaluate("localStorage.getItem('ctl_reset_epoch')") == "7"
        assert p.evaluate("JSON.parse(localStorage.getItem('ctl_kpin'))") == "fixture-pin"
        assert p.evaluate("JSON.parse(localStorage.getItem('ctl_night'))") == "auto"
        assert p.evaluate("localStorage.getItem('ctl_forget_intents')") is None
        print("✓ Nastavenia → zmazanie účtu: potvrdenie, stratená odpoveď, reload, presná identita, neporušený rodinný profil")
    finally:
        ctx.close()
