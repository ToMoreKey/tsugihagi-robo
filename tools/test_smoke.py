"""画面を実際に操作する基本動作テスト:  python3 tools/test_smoke.py [画像の保存先] [--quick]
--quick は画面サイズの確認を2種類だけにする"""
import json, sys, shutil
from pathlib import Path
from playwright.sync_api import sync_playwright
R = Path(__file__).resolve().parent.parent
QUICK = '--quick' in sys.argv; args = [a for a in sys.argv[1:] if a != '--quick']
out = Path(args[0]) if args else None
KEY = 'tsugihagi-v1'
SIZES = ((667, 375), (740, 360), (844, 390), (932, 430), (844, 600))[::3 if QUICK else 1]
SLOTS = ('head', 'armR', 'armL', 'body', 'legs')

with sync_playwright() as pw:
    exe = shutil.which('google-chrome')
    b = pw.chromium.launch(executable_path=exe) if exe else pw.chromium.launch()
    c = b.new_context(viewport={'width': 844, 'height': 390}, device_scale_factor=1.5, has_touch=True, is_mobile=True)
    p = c.new_page(); errs = []; p.on('pageerror', lambda e: errs.append(str(e)))
    p.on('request', lambda r: None if r.url.startswith(('file:', 'data:', 'blob:')) else errs.append('外部通信 ' + r.url))
    shot = lambda n: out and p.screenshot(path=str(out / f'{n}.png'))
    get = lambda: json.loads(p.evaluate(f"localStorage.getItem('{KEY}')"))

    def put(s):
        for _ in range(4):  # テスト用ブラウザでは、まれに保存が反映される前に読み込みが終わる
            p.evaluate('s=>localStorage.setItem("%s",s)' % KEY, json.dumps(s)); p.reload(); p.wait_for_timeout(300)
            if p.evaluate(f"localStorage.getItem('{KEY}')"): return

    def go(stage, direct=False):
        if stage > 1: assert get()['cleared'] >= stage - 1, ('セーブが読めていない', get())
        p.tap('#go'); p.tap(f'#stlist button[data-st="{stage}"]'); p.tap(f'.card[data-st="{stage}"] .btns button:' + ('last-child' if direct else 'first-child'))

    def fight(tag):
        """手で操作して最後まで戦う。ボス戦に入ったら、みぎうでを狙う"""
        n = boss = 0; guides = []
        if tag != 's1': p.tap('#spd')
        while p.is_visible('#battle') and n < 120:
            try: p.wait_for_selector('#stop:not([hidden]),#guide:not([hidden])', timeout=6000)
            except Exception: continue
            if p.locator('.tg').count() == 5 and not boss:
                boss = 1; p.tap('.tg[data-p=armR]') if tag != 's1' else None; p.wait_for_timeout(1700); shot(tag + '_boss')
            if n == 0: assert p.evaluate("document.getElementById('wave').getBoundingClientRect().bottom<=document.getElementById('land').getBoundingClientRect().top+1"), '左上の表示が重なっている'
            g = p.locator('#guide:not([hidden])')
            if g.count():  # 案内が出ているときは、光っているものを押す
                t = g.inner_text().replace('\n', ' '); guides.append(t[:14]); shot(f'guide{len(guides)}'); p.locator('#battle .hl').first.tap(); n += 1; p.wait_for_timeout(260); continue
            for k in ('#a-body', '#a-head', '#a-armR', '#a-armL', '#a-guard'):
                if p.is_enabled(k): p.tap(k); break
            n += 1; p.wait_for_timeout(260)
            if n == 1: shot(tag + '_mob')
            if boss and n % 9 == 0: shot(tag + '_act')
        p.wait_for_timeout(300); shot(tag + '_result'); assert p.is_visible('#result'), tag + ' 結果画面に届かない'
        if guides: print(tag, '案内', guides)
        print(tag, '手数', n, '|', p.inner_text('#resbox h2'))

    def fits(root, sel):
        """つぶれ・はみ出し・重なりがないか"""
        for w, h in SIZES:
            p.set_viewport_size({'width': w, 'height': h}); p.wait_for_timeout(110); shot(f'{root}_{w}x{h}')
            bad = p.evaluate('''([root,sel])=>{const g=document.getElementById(root).getBoundingClientRect(),list=document.getElementById('plist');return [...document.querySelectorAll(sel)].filter(e=>{if(!e.offsetParent)return false;const r=e.getBoundingClientRect(),inList=list.contains(e)&&e!==list;return (!inList&&r.bottom>g.bottom+1)||r.right>g.right+1||e.scrollWidth>e.clientWidth+1||(!inList&&e!==list&&e.scrollHeight>e.clientHeight+2)||(e.tagName==='BUTTON'&&r.width<30)}).map(e=>e.id||e.textContent)}''', [root, sel])
            assert not bad, (root, w, h, bad)
        p.set_viewport_size({'width': 844, 'height': 390}); p.wait_for_timeout(150)

    p.on('console', lambda m: errs.append('console ' + m.text) if m.type in ('error', 'warning') and 'willReadFrequently' not in m.text else None)
    p.goto((R / 'index.html').as_uri()); p.wait_for_timeout(300)
    # はじめから：ステージ2は閉じている。案内の「出撃」が光る
    assert '出撃' in p.inner_text('#guide'); shot('guide0')
    p.tap('#go'); p.wait_for_timeout(150); shot('stage_first'); assert p.locator('#stlist button:disabled').count() == 4; p.tap('#back')
    go(1); p.wait_for_selector('#stop:not([hidden]),#guide:not([hidden])', timeout=9000)
    a = p.inner_text('#mine'); p.wait_for_timeout(1500); assert a == p.inner_text('#mine'), '停止中に時間が進んだ'
    for _ in range(6):  # 初めての1勝まで（まれに負ける）
        fight('s1')
        if get()['cleared']: break
        p.tap('#resbox .btns .main')
    s = get(); assert s['screws'] > 0 and s['cleared'] == 1 and all(s['seen'].get(k) for k in ('arm', 'target', 'light', 'aim', 'big')), s['seen']
    p.tap('#resbox .btns .main'); p.wait_for_timeout(300); shot('guide_equip'); assert '付け替える' in p.inner_text('#guide'); p.tap('#equip'); p.wait_for_timeout(200); assert '凸' in p.inner_text('#guide'); shot('guide_again')
    # 設定・遊び方・セーブの書き出しと読み込み
    for w, h in SIZES:
        p.set_viewport_size({"width": w, "height": h}); p.wait_for_timeout(120)
        for sel in ("#help", "#cfg"):
            p.tap(sel); p.wait_for_timeout(80); r = p.evaluate("(()=>{const a=document.querySelector(\"#mbox\").getBoundingClientRect(),g=document.querySelector(\"#game\").getBoundingClientRect();return a.top>=g.top&&a.bottom<=g.bottom})()"); assert r, ("窓がはみ出している", sel, w, h); p.tap(".close")
    p.set_viewport_size({"width": 844, "height": 390}); p.wait_for_timeout(120)
    p.tap('#help'); p.wait_for_timeout(150); shot('help'); p.tap('.close'); p.tap('#cfg'); p.wait_for_timeout(150); shot('settings'); p.tap('#opt-bgm'); assert get()['opt']['bgm'] is False; p.tap('#opt-bgm')
    p.locator('.opts button', has_text='書き出し').tap(); p.wait_for_timeout(150); code = p.input_value('#save-out'); keep = get(); shot('backup')
    p.fill('#save-in', code[:-9]); p.tap('#save-go'); assert '切れている' in p.inner_text('.msg'); p.fill('#save-in', 'こんにちは'); p.tap('#save-go'); assert 'ではない' in p.inner_text('.msg'); assert get() == keep
    p.locator('.close').tap(); p.tap('#cfg'); p.tap('#reset'); p.tap('#reset'); p.wait_for_timeout(200); assert get()['cleared'] == 0
    p.tap('#cfg'); p.locator('.opts button', has_text='書き出し').tap(); p.fill('#save-in', code[:40] + '\n ' + code[40:]); p.tap('#save-go'); p.wait_for_timeout(100); shot('import'); p.tap('#save-go'); p.wait_for_timeout(200)
    a = get(); assert all(a[k] == keep[k] for k in ('parts', 'equip', 'kills', 'screws', 'lv', 'cleared')), (a, keep)
    # 古いセーブ（v1）の引き継ぎ
    old = {'v': 1, 'scrap': 2, 'kills': 11, 'picked': 1, 'best': 3, 'tut': True, 'equip': {'head': 'head_00', 'armR': 'armR_01', 'armL': 'armL_01', 'body': 'body_01', 'legs': 'legs_00'},
           'parts': {**{x + '_00': {'t': 0, 'fill': 0, 'stock': 0} for x in SLOTS}, 'armR_01': {'t': 3, 'fill': 2, 'stock': 1}, 'armL_01': {'t': 1, 'fill': 0, 'stock': 0}, 'body_01': {'t': 1, 'fill': 0, 'stock': 0}}, 'opt': {'level': 3, 'direct': True, 'se': True}}
    put(old); p.tap('#slots button:nth-child(2)'); p.tap('#go'); p.wait_for_timeout(150); shot('stage_open')
    assert p.locator('.card[data-st="2"] .btns button').count() == 1; p.tap('#stlist button[data-st="1"]'); assert p.locator('.card[data-st="1"] .btns button').count() == 2; p.tap('#back')
    # チューニング
    p.evaluate('S0=>0', 0); s = {'v': 2, 'screws': 500, 'lv': 0, 'kills': {'1': 11, '2': 10}, 'picked': {'1': 1}, 'cleared': 2, 'parts': old['parts'], 'equip': old['equip']}
    put(s); p.tap('#tune'); p.tap('#tune'); p.wait_for_timeout(250); s = get(); assert (s['lv'], s['screws']) == (2, 500 - 60 - 87), s; assert s['parts']['armR_01']['t'] == 3
    # 重ねる・ごほうび・付け替え
    p.tap('#slots button:nth-child(2)'); p.tap('#stack'); p.wait_for_timeout(200); q = get()['parts']['armR_01']; assert (q['t'], q['fill'], q['stock']) == (3, 3, 0), q
    p.tap('#pick'); p.wait_for_timeout(200); shot('pick'); p.tap('.picks button:nth-child(2)'); p.wait_for_timeout(200)
    s = get(); assert s['picked']['2'] == 1 and 'armR_02' in s['parts']; p.tap('#plist button:nth-child(3)'); p.wait_for_timeout(150); shot('garage_hook'); p.tap('#equip'); p.wait_for_timeout(250); assert get()['equip']['armR'] == 'armR_02'
    # ガレージの全部位・全サイズ（パーツをすべて持ち、ごほうびも出ている状態）
    full = {**get(), 'picked': {}, 'parts': {f'{x}_0{i}': {'t': 4 if i else 0, 'fill': 0, 'stock': 9 if i else 0} for x in SLOTS for i in range(6)}}; put(full)
    for i in range(1, 6):
        p.tap(f'#slots button:nth-child({i})'); p.wait_for_timeout(50); p.wait_for_timeout(50)
        for n in (range(1, 7) if i in (1, 4) else (3, 6)): p.tap(f'#plist button:nth-child({n})'); fits('garage', '#garage button,#garage button b,#garage button small,#detail,#plist,#setfx,#setfx *')
        shot(f'slot{i}')
    # ステージ選択：全ステージ・全サイズ
    put({**full, 'cleared': 5, 'kills': {str(i): 12 for i in range(1, 6)}}); p.tap('#go')
    for i in range(1, 6): p.tap(f'#stlist button[data-st="{i}"]'); fits('stage', '#stage button,.card,.card h3,.card p,.card dd'); shot(f'stage{i}')
    p.tap('#back')
    # ステージ2〜5を、そのステージのシリーズ1凸で手で操作して戦う
    for st in range(2, 6):
        full['equip'] = {x: f'{x}_0{st}' for x in SLOTS}; full['parts'] = {k: {'t': 1 if k[-1] != '0' else 0, 'fill': 0, 'stock': 0} for k in full['parts']}
        put({**full, 'lv': 14, 'cleared': st - 1, 'kills': {str(i): 1 for i in range(1, st)}, 'picked': {}}); shot(f'garage_s{st}'); go(st); fight(f's{st}')
    assert get()['cleared'] == 5, get(); p.tap('#resbox .btns .main'); p.wait_for_timeout(6000); shot('end1'); p.wait_for_timeout(9000); shot('end2'); p.wait_for_selector('#endstat:not([hidden])', timeout=30000); p.wait_for_timeout(300); shot('end3'); p.tap('#endback')
    full = {**get(), 'cleared': 5, 'kills': {'1': 5, '2': 5}}; put(full)
    # AUTO・×2・ボス直行
    put({**get(), 'picked': {'1': 9, '2': 9}}); go(2, True); p.tap('#auto'); p.tap('#spd'); p.wait_for_selector('#result:not([hidden])', timeout=90000); print('AUTO |', p.inner_text('#resbox h2'))
    # 負けたとき：初期装備で挑む
    put({'v': 2, 'cleared': 1, 'kills': {'1': 1}, 'opt': {'auto': True, 'speed': 2}}); go(2); p.wait_for_selector('#result:not([hidden])', timeout=120000); shot('lose'); print('初期装備でS2 |', p.inner_text('#resbox'). replace('\n', ' ')[:90])
    p.set_viewport_size({'width': 390, 'height': 844}); p.wait_for_timeout(200); p.tap('#rot'); p.wait_for_timeout(300); shot('rot')
    assert not errs, errs; print('RESULT: OK'); b.close()
