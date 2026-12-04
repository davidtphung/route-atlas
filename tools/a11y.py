"""Accessibility and layout check for Route Atlas.
axe-core (WCAG 2.0, 2.1, 2.2 A and AA tags) on every route, light and dark, at 1440 and 390 px, plus 360 px and 200% zoom (720 CSS px);
also horizontal overflow, small tap targets and console errors. Screenshots optional.
Usage: python3 tools/a11y.py URL /path/to/axe.min.js [shot_dir] [--quick]"""
import sys, json
from playwright.sync_api import sync_playwright
url, axe = sys.argv[1].rstrip('/') + '/', open(sys.argv[2]).read(); shots = sys.argv[3] if len(sys.argv) > 3 and not sys.argv[3].startswith('--') else None
quick = '--quick' in sys.argv
ROUTES = ['today', 'models', 'drops', 'providers', 'map', 'trends', 'opportunities', 'market/news', 'market/compute', 'market/pricing', 'market/betting', 'market/opensource', 'market/next', 'infra/capex', 'infra/datacenters', 'infra/sovereign', 'playbook', 'api', 'about']
RUN = "async()=>{const r=await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}});return r.violations.map(v=>({id:v.id,impact:v.impact,n:v.nodes.length,t:v.nodes.slice(0,2).map(x=>x.target.join(' ')+' :: '+(x.failureSummary||'').slice(0,140))}))}"
SMALL = "[...document.querySelectorAll('button,a.btn,select,input,nav a,summary')].filter(e=>e.offsetParent&&!e.closest('td,th,.by,p,li,figcaption')&&!e.classList.contains('skip')).filter(e=>{const r=e.getBoundingClientRect();return r.height<24||r.width<24}).map(e=>e.outerHTML.slice(0,90))"
total = {}; problems = []
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    confs = [('desktop', (1440, 900), False, 'light'), ('mobile', (390, 844), True, 'light'), ('desktop-dark', (1440, 900), False, 'dark'), ('w360', (360, 740), True, 'dark'), ('zoom200', (720, 450), False, 'light')]
    if quick: confs = confs[:2]
    for name, vp, mob, theme in confs:
        ctx = b.new_context(viewport={'width': vp[0], 'height': vp[1]}, is_mobile=mob, has_touch=mob, reduced_motion='reduce', device_scale_factor=2 if mob else 1)
        ctx.add_init_script(f"try{{localStorage.setItem('route-theme','{theme}')}}catch(e){{}}")
        pg = ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
        pg.goto(url + '#today'); pg.wait_for_function('window.__ready', timeout=60000)
        pg.wait_for_function('window.__live||window.__liveFailed', timeout=180000); pg.wait_for_timeout(400)
        print(name, 'status:', pg.inner_text('#stxt'))
        for rt in ROUTES:
            pg.evaluate(f"location.hash='#{rt}'"); pg.wait_for_timeout(450)
            if rt == 'drops': pg.wait_for_selector('#diffout .kpis', timeout=10000)
            if not pg.evaluate('!!window.axe'): pg.add_script_tag(content=axe)
            v = pg.evaluate(RUN)
            ov = pg.evaluate('document.documentElement.scrollWidth>window.innerWidth+1')
            sm = pg.evaluate(SMALL)
            for x in v: total.setdefault(x['id'], 0); total[x['id']] += x['n']; problems.append((name, rt, x))
            if ov: problems.append((name, rt, 'horizontal overflow'))
            if sm: problems.append((name, rt, 'small targets', sm[:3]))
            if shots and name in ('desktop', 'mobile') and rt in ('today', 'models', 'market/betting', 'infra/sovereign', 'trends', 'map'):
                pg.screenshot(path=f"{shots}/{name}-{rt.replace('/', '-')}.png", full_page=(rt == 'today'))
        # keyboard: open a model dialog with Enter and close with Escape
        pg.evaluate("location.hash='#models'"); pg.wait_for_timeout(300)
        pg.focus('#mt tbody .mname'); pg.keyboard.press('Enter'); pg.wait_for_timeout(200)
        opened = pg.evaluate("document.querySelector('#dlg').open"); pg.keyboard.press('Escape'); pg.wait_for_timeout(150)
        closed = not pg.evaluate("document.querySelector('#dlg').open")
        print(' ', 'dialog keyboard open/close', opened, closed, 'errors', errs[:3])
        if errs: problems.append((name, 'console', errs[:3]))
        ctx.close()
    b.close()
print('AXE TOTAL', total)
for x in problems[:40]: print(x)
print('PROBLEMS', len(problems))
