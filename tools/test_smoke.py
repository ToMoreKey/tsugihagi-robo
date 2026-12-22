"""画面を実際に操作する基本動作テスト:  python3 tools/test_smoke.py [画像の保存先]"""
import json, sys, shutil
from pathlib import Path
from playwright.sync_api import sync_playwright
R = Path(__file__).resolve().parent.parent
out = Path(sys.argv[1]) if len(sys.argv) > 1 else None
KEY = 'tsugihagi-v1'
def shot(p, n):
    if out: p.screenshot(path=str(out / f'{n}.png'))
with sync_playwright() as pw:
    exe = shutil.which('google-chrome')
    b = pw.chromium.launch(executable_path=exe) if exe else pw.chromium.launch()
    c = b.new_context(viewport={'width': 844, 'height': 390}, device_scale_factor=1.5, has_touch=True, is_mobile=True)
    p = c.new_page(); errs = []; p.on('pageerror', lambda e: errs.append(str(e)))
    p.on('request', lambda r: None if r.url.startswith(('file:', 'data:', 'blob:')) else errs.append('外部通信 ' + r.url))
    p.goto((R / 'index.html').as_uri()); p.wait_for_timeout(500); shot(p, 'garage0')
    p.tap('#go'); p.wait_for_selector('#stop:not([hidden])', timeout=9000); shot(p, 'mob')
    # 時間停止の確認：待っても敵の時間が進まない
    a = p.inner_text('#mine'); p.wait_for_timeout(1500); assert a == p.inner_text('#mine'), '停止中に時間が進んだ'
    n = boss = 0; hp = None
    while p.is_visible('#battle') and n < 90:
        try: p.wait_for_selector('#stop:not([hidden])', timeout=6000)
        except Exception: continue
        if p.locator('.tg').count() == 5 and not boss:
            boss = 1; p.tap('.tg[data-p=armR]'); p.wait_for_timeout(120); shot(p, 'boss')
        for k in ('#a-body', '#a-head', '#a-armR', '#a-armL', '#a-guard'):
            if p.is_enabled(k): p.tap(k); break
        n += 1; p.wait_for_timeout(260)
        if boss == 1 and n % 9 == 0: shot(p, 'boss_act')
    p.wait_for_timeout(300); shot(p, 'result'); assert boss and p.is_visible('#result'), 'ボス戦か結果画面に届かない'
    print('手数', n, '|', p.inner_text('#resbox h2'))
    # 重ねる・付け替える・ごほうび
    s = json.loads(p.evaluate(f"localStorage.getItem('{KEY}')")); s['kills'] = 10; s['picked'] = 0; s['parts']['armR_01'] = {'t': 0, 'fill': 0, 'stock': 4}; s['parts']['legs_01'] = {'t': 0, 'fill': 0, 'stock': 0}
    p.evaluate('s=>localStorage.setItem("%s",s)' % KEY, json.dumps(s)); p.reload(); p.wait_for_timeout(400)
    p.tap('#plist button:nth-child(2)'); p.wait_for_timeout(100); shot(p, 'garage1'); p.tap('#equip'); p.tap('#stack'); p.wait_for_timeout(300)
    p.tap('#pick'); p.wait_for_timeout(200); shot(p, 'pick'); p.tap('.picks button:nth-child(1)'); p.wait_for_timeout(200); shot(p, 'garage2')
    s = json.loads(p.evaluate(f"localStorage.getItem('{KEY}')")); q = s['parts']['armR_01']
    assert (q['t'], q['fill'], q['stock']) == (2, 1, 0), q; assert s['equip']['armR'] == 'armR_01' and s['picked'] == 1 and 'head_01' in s['parts']
    # AUTO と ボス直行
    p.tap('#direct'); p.tap('#go'); p.tap('#auto'); p.tap('#spd'); p.wait_for_selector('#result:not([hidden])', timeout=90000); print('AUTO |', p.inner_text('#resbox h2'))
    p.set_viewport_size({'width': 390, 'height': 844}); p.wait_for_timeout(200); shot(p, 'portrait'); p.tap('#rot'); p.wait_for_timeout(300); shot(p, 'rot')
    p.set_viewport_size({'width': 667, 'height': 331}); p.wait_for_timeout(300); shot(p, 'small')
    # どの画面比率でも、ガレージの文字やボタンがつぶれたり、はみ出したりしないか
    p.evaluate('S=>localStorage.setItem("%s",S)' % KEY, json.dumps({**s, 'picked': 0}))
    for w, h in ((667, 375), (740, 360), (844, 390), (932, 430), (844, 600)):
        p.set_viewport_size({'width': w, 'height': h}); p.reload(); p.wait_for_timeout(250); p.tap('#slots button:nth-child(2)'); shot(p, f'garage_{w}x{h}')
        bad = p.evaluate('''()=>{const g=document.querySelector('#garage').getBoundingClientRect();return [...document.querySelectorAll('#garage button,#detail,#kills')].filter(e=>{if(!e.offsetParent)return false;const r=e.getBoundingClientRect();return r.bottom>g.bottom+1||r.right>g.right+1||e.scrollWidth>e.clientWidth+1||r.width<30}).map(e=>e.id||e.textContent)}''')
        assert not bad, (w, h, bad)
    assert not errs, errs; print('RESULT: OK'); b.close()
