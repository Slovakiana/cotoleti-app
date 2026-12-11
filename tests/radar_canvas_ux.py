"""Regresia výberu, textových odznakov a predikcie na syntetickej oblohe."""
from radar_journey_v180 import _context, SET_RADAR

def radar_canvas_ux_regression(b, stub, errors, base="http://localhost:8799"):
  for width, scale in [(390,1),(320,2)]:
    ctx,p,_=_context(b,stub,errors,width,False)
    try:
      p.goto(base+'/index.html')
      p.locator('#noGps').tap();p.locator('#cities [data-c=Bratislava]').tap()
      p.wait_for_function("() => S.manual && S.loaded && !$('onb').offsetHeight")
      p.evaluate('scale => document.documentElement.style.setProperty("--fs",scale)',scale)
      p.evaluate(SET_RADAR,'fresh')
      p.locator('#radarListBtn').tap()
      assert p.locator('#nearSheet').is_visible()
      assert p.locator('#nearSheetTitle').evaluate('(e)=>e===document.activeElement')
      assert p.locator('#nearGroup0').count()==1
      near=p.locator('#nearSheet .row[data-hex=f0aa01]')
      assert 'V dosahu na mávnutie' in near.inner_text() # 7.4° inside 10 km qualifies.
      assert '+ ' in near.inner_text()
      assert near.evaluate("el => el.scrollWidth===el.clientWidth && el.getBoundingClientRect().height>=44")
      near.focus()
      p.evaluate("""() => {window.qaRow=document.activeElement;const first=S.list.find(a=>a.hex==='f0aa01');
        SOC.waved[dayKey()+first.hex]='👋';renderList(S.list.slice().reverse());
      }""")
      assert near.evaluate("(e) => e===window.qaRow && e===document.activeElement")
      assert 'Dnes zamávané' in near.inner_text()
      p.keyboard.press('Escape')
      assert p.locator('#radarListBtn').evaluate('(e)=>e===document.activeElement')
      p.evaluate("""() => {S.top=S.list[0]; const c=SKY.c, orig=c.fillText;window.qaLabels=[];
        c.fillText=function(t,x,y,...opt){
          // v198: minúty predpovede sú krúžky s číslom 1 a 2 (polomer 7 px, text v strede)
          if(t==='1'||t==='2')qaLabels.push({t,x:x-7,y,w:14,W:SKY.W,lo:SKY.fy0,hi:SKY.fy1});
          return orig.call(this,t,x,y,...opt);
        };
        const prev=skyAt;
        skyAt=(a,t)=>t>=30?{az:90,el:2}:prev(a,t);
        SKY.sm.clear();SKY.last=0;SKY.tapped=true;
      }""")
      p.wait_for_function("() => qaLabels.some(q=>q.t==='2')")
      assert p.evaluate("() => qaLabels.every(q=>q.x>=5&&q.x+q.w<=q.W-5&&q.y>=q.lo+5&&q.y<=q.hi-5)")
      p.evaluate(SET_RADAR,'empty')
      assert p.locator('#radarListBtn').is_visible()
      assert '(0)' in p.locator('#radarListBtn').inner_text()
      p.locator('#radarListBtn').tap()
      assert p.locator('#nearSheet .nearEmpty').is_visible()
      print('✓ ',width,scale,'stable list, 7.4° qualifies, keyboard focus, clamped prediction, empty list')
    finally:
      ctx.close()
