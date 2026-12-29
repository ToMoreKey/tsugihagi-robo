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
def item(u, p, q='plain', t=0, f=0, n=None, **k): return {'u': u, 'p': p, 'q': q, 't': t, 'f': f, 'n': n or {}, **k}


def robo(series, t=0, n=None, **k):
    """1つのシリーズでそろえたセーブ"""
    its = [item(i + 1, f'{s}_0{series}', t=t, n=(n or {}).get(s)) for i, s in enumerate(SLOTS)]
    return {'v': 3, 'screws': 0, 'nid': 99, 'items': its, 'equip': {s: i + 1 for i, s in enumerate(SLOTS)}, 'book': {}, 'seen': {'all': 1}, 'talk': {'all': 1}, 'kills': {}, 'picked': {}, 'cleared': 0, 'rl': 1, 'xp': 0, **k}


SLOTS = ('head', 'armR', 'armL', 'body', 'legs')

with sync_playwright() as pw:
    exe = shutil.which('google-chrome')
    b = pw.chromium.launch(executable_path=exe) if exe else pw.chromium.launch()
    c = b.new_context(viewport={'width': 844, 'height': 390}, device_scale_factor=1.5, has_touch=True, is_mobile=True)
    p = c.new_page(); errs = []; p.on('pageerror', lambda e: errs.append(str(e) + (e.stack or '')[:600]))
    p.on('request', lambda r: None if r.url.startswith(('file:', 'data:', 'blob:')) else errs.append('外部通信 ' + r.url))
    shot = lambda n: out and p.screenshot(path=str(out / f'{n}.png'))
    get = lambda: json.loads(p.evaluate(f"localStorage.getItem('{KEY}')"))

    CLR = {'goldGot': {'hut': 1, 'st': 99, 'book': 99, 'tower': 999}, 'daily': {'last': '2099-01-01', 'n': 3, 'day': '2099-01-01', 'goals': [], 're': '', 'week': '2099-01-01'}, 'drill': {'at': 0, 'ok': {}, 'end': 'old', 'said': 1}}   # 贈り物の画面と、練習場のお知らせを出さない

    def put(s):
        for k, v in CLR.items(): s.setdefault(k, v)
        for _ in range(4):  # テスト用ブラウザでは、まれに保存が反映される前に読み込みが終わる
            p.evaluate('s=>localStorage.setItem("%s",s)' % KEY, json.dumps(s)); p.reload(); p.wait_for_timeout(300); p.tap('#t-go'); p.wait_for_timeout(60)
            if p.evaluate(f"localStorage.getItem('{KEY}')"): return

    def slot(i):
        """ガレージに入って、部位を選ぶ"""
        if p.is_visible('#home'): p.tap('#togarage')
        p.tap(f'#slots button:nth-child({i})')

    def skip():
        """ルルの会話が出ていれば、とばす"""
        if p.is_visible('#talk'): p.wait_for_timeout(60); small(); p.tap('#tkskip'); p.wait_for_timeout(150)

    def small():
        """ルルは、映っているどのロボよりも小さい"""
        a = [int(x) for x in p.get_attribute('#talk', 'data-size').split(',')]; assert all(a[0] < x * .75 for x in a[1:]), a

    def nodrill():
        """姿を選ぶと、練習場が始まる。全部とばして、ホームへ（練習場の中身は tools/test_drill.py で見る）"""
        p.wait_for_selector('#skip', timeout=5000); assert get()['drill']['at'] == 1; p.tap('#skip'); p.wait_for_timeout(60); p.tap('#skip-all'); p.wait_for_timeout(150); assert p.is_visible('#home') and get()['drill']['end'] == 'skip'

    talk = lambda: p.is_visible('#talk') and p.get_attribute('#talk', 'data-id')

    def quit():
        p.tap('#quit'); p.wait_for_timeout(60); assert p.is_visible('#battle') and p.is_visible('#quit-go'); p.tap('#quit-go'); p.wait_for_timeout(200)

    def menu(tab):
        """ホームからメニューを開く"""
        if p.is_visible('#garage'): p.tap('#gback')
        if p.is_visible('#home'): p.tap('#cfg')
        p.tap(f'[data-tab={tab}]')

    def pick(stage):
        """章のタブを押してから、ステージを選ぶ"""
        ch = min(4, (stage + 4) // 5)
        if p.is_visible('#chaps'): p.tap(f'#chaps button:nth-child({ch})')
        p.tap(f'#stlist button[data-st="{stage}"]')

    def go(stage, direct=False):
        if p.is_visible('#garage'): p.tap('#gback')
        if stage > 1: assert get()['cleared'] >= stage - 1, ('セーブが読めていない', get())
        p.tap('#go'); pick(stage); p.tap(f'#stlist button[data-st="{stage}"]'); p.tap(f'.card[data-st="{stage}"] .btns button:' + ('last-child' if direct else 'first-child'))

    def fight(tag):
        """手で操作して、3つのエリアとボスを戦う。ボス戦に入ったら、みぎうでを狙う"""
        n = boss = area = 0; guides = []; st = int(tag[1:]); areas = 2 if st == 1 else 3 if st < 6 else 4 if st < 16 else 5
        if tag != 's1': p.tap('#spd')
        while n < 420:
            if p.is_visible('#talk'): shot(tag + '_talk'); skip(); continue
            if p.is_visible('#result'):
                w = p.locator('.way')
                if not w.count(): break
                area += 1; p.wait_for_timeout(200); shot(f'{tag}_area{area}'); t = get()['trip']; assert t['a'] == area and w.count() == (2 if area < areas else 1), (t, w.count()); w.nth(area % w.count()).tap(); p.wait_for_timeout(250); continue
            try: p.wait_for_selector('#stop:not([hidden]),#guide:not([hidden])', timeout=6000)
            except Exception: continue
            if p.locator('.tg').count() == 5 and not boss:
                boss = 1; p.tap('.tg[data-p=armR]') if tag != 's1' else None; p.wait_for_timeout(1700); shot(tag + '_boss')
            if n == 0: assert p.evaluate("document.getElementById('wave').getBoundingClientRect().bottom<=document.getElementById('land').getBoundingClientRect().top+1"), '左上の表示が重なっている'
            g = p.locator('#guide:not([hidden])')
            if g.count() and p.locator('#battle .hl').count():  # 案内が出ているときは、光っているものを押す
                t = g.inner_text().replace('\n', ' '); guides.append(t[:14]); shot(f'guide{len(guides)}'); p.locator('#battle .hl').first.tap(); n += 1; p.wait_for_timeout(260); continue
            for k in ('#a-body', '#a-head', '#a-armR', '#a-armL', '#a-guard'):
                if p.is_enabled(k): p.tap(k); break
            n += 1; p.wait_for_timeout(260)
            if n == 1: shot(tag + '_mob')
            if boss and n % 9 == 0: shot(tag + '_act')
        p.wait_for_timeout(300); shot(tag + '_result'); assert p.is_visible('#result'), tag + ' 結果画面に届かない'
        if guides: print(tag, '案内', guides)
        print(tag, 'エリア', area, '手数', n, '|', p.inner_text('#resbox h2'))

    def auto():
        """AUTOで最後まで。道はいつも先頭を選ぶ"""
        for _ in range(8):
            p.wait_for_selector('#result:not([hidden])', timeout=120000); p.wait_for_timeout(200)
            if not p.locator('.way').count(): return
            p.locator('.way').first.tap(); p.wait_for_selector('#battle:not([hidden])')

    def fits(root, sel):
        """つぶれ・はみ出し・重なりがないか"""
        for w, h in SIZES:
            p.set_viewport_size({'width': w, 'height': h}); p.wait_for_timeout(110); shot(f'{root}_{w}x{h}')
            bad = p.evaluate('''([root,sel])=>{const g=document.getElementById(root).getBoundingClientRect(),list=document.getElementById('plist'),bay=0;return [...document.querySelectorAll(sel)].filter(e=>{if(!e.offsetParent||e.closest('svg')||e.tagName==='CANVAS')return false;const r=e.getBoundingClientRect(),inList=(list.contains(e)&&e!==list)||(e.closest('.mbody')&&!e.matches('.mbody')),roll=e===list;return (!inList&&r.bottom>g.bottom+1)||r.right>g.right+1||e.scrollWidth>e.clientWidth+1||(!inList&&!roll&&!e.matches('#stlist button,#splist button,.back')&&e.scrollHeight>e.clientHeight+2)||(e.tagName==='BUTTON'&&r.width<30)}).map(e=>e.id||e.textContent)}''', [root, sel])
            assert not bad, (root, w, h, bad)
        p.set_viewport_size({'width': 844, 'height': 390}); p.wait_for_timeout(150)

    p.on('console', lambda m: errs.append('console ' + m.text) if m.type in ('error', 'warning') and 'willReadFrequently' not in m.text else None)
    p.goto((R / 'index.html').as_uri()); p.wait_for_timeout(300); assert p.is_visible('#title') and p.inner_text('#t-go') == 'はじめる'; p.tap('#t-go'); p.wait_for_timeout(60)
    # ルルとの出会い。1回目のタップで1行を出しきり、2回目で次の行へ。最後まで読むと、姿を選ぶ画面
    assert p.is_visible('#talk') and p.inner_text('#tk-name') == 'ルル'; fits('talk', '#talk *'); n = 0
    while p.is_visible('#talk'):
        assert talk() == 'meet1' and p.get_attribute('#talk', 'data-i') == str(n) and n < 9
        if not p.is_visible('#tk-next'): p.tap('#tkbox')
        assert p.is_visible('#tk-next') and p.get_attribute('#talk', 'data-i') == str(n); n += 1; p.tap('#tkbox')
    assert n >= 3
    # はじめの姿を選ぶ。選ぶまでは進めず、保存もされない
    assert p.is_visible('#start') and p.is_disabled('#startgo') and p.evaluate(f"localStorage.getItem('{KEY}')") is None; fits('start', '#start *'); p.locator('.pickme').nth(1).tap(); p.wait_for_timeout(100); p.tap('#startgo'); p.wait_for_timeout(200); assert p.is_visible('#talk'); skip(); s = get(); assert s['talk'] == {'meet1': 1, 'meet2': 1, 'hello': 1, 'more': 1, 'more2': 1}, s['talk']; assert s['start'] == 21 and [x['p'] for x in s['items']] == [x + '_021' for x in SLOTS] and sorted(s['book']) == sorted(x + '_021' for x in SLOTS), s
    nodrill()
    # はじめから：ステージ2は閉じている。案内の「出撃」が光る
    assert '出撃' in p.inner_text('#guide'); shot('guide0')
    p.tap('#go'); p.wait_for_timeout(150); shot('stage_first'); assert p.locator('#stlist button:disabled').count() == 4; p.tap('#back')
    go(1); p.wait_for_selector('#stop:not([hidden]),#guide:not([hidden])', timeout=9000)
    a = p.inner_text('#mine'); p.wait_for_timeout(1500); assert a == p.inner_text('#mine'), '停止中に時間が進んだ'
    for _ in range(6):  # 初めての1勝まで（まれに負ける）
        fight('s1')
        if get()['cleared']: break
        p.locator('#resbox .btns button', has_text='はじめから').tap()
    s = get(); assert s['talk'].get('z1') == 1; assert s['screws'] > 0 and s['cleared'] == 1 and all(s['seen'].get(k) for k in ('arm', 'target', 'light', 'aim', 'big')), s['seen']
    p.tap('#resbox .btns .main'); p.wait_for_timeout(300); shot('guide_equip'); assert '付け替える' in p.inner_text('#guide'); p.tap('#equip'); p.wait_for_timeout(400); assert '変わりました' in p.inner_text('#guide'); shot('guide_equip2'); p.tap('#gback'); p.wait_for_timeout(300); assert get()['seen'].get('equip') and not p.is_visible('#guide') or '街' in p.inner_text('#guide'); shot('guide_home')
    # ルルからの、おためしガチャ。限定パーツを1個もらって、ホームにもどる
    assert p.is_visible('#trial-go'); fits('modal', '#mbox *'); shot('trial'); n = len(get()['items']); p.tap('#trial-go'); p.wait_for_selector('#g-next', timeout=9000); p.wait_for_timeout(300); fits('gacha', '#gshow *'); shot('trial_got'); assert len(get()['items']) == n + 1 and get()['gacha']['free'] == 1; p.tap('#g-next'); p.wait_for_timeout(300); assert p.is_visible('#home') and not p.is_visible('#modal')
    # 設定・遊び方・セーブの書き出しと読み込み
    for tab in ('book', 'help', 'set', 'save', 'app'): menu(tab); p.wait_for_timeout(80); fits('menu', '#menu button,#menu p,#menu h2,#menu h3,#mpane'); shot(f'menu_{tab}')
    menu('set'); p.tap('#vol-bgm-0'); assert get()['opt']['bgm'] == 0; p.tap('#vol-bgm-4'); menu('save'); code = p.input_value('#save-out'); keep = get()
    p.fill('#save-in', code[:-9]); p.tap('#save-go'); assert '切れている' in p.inner_text('.msg'); p.fill('#save-in', 'こんにちは'); p.tap('#save-go'); assert 'ではない' in p.inner_text('.msg'); assert get() == keep
    menu('set'); p.tap('#reset'); p.tap('#reset'); p.wait_for_timeout(200); assert get()['cleared'] == 0 and get()['start'] is None and p.is_visible('#talk'); p.reload(); p.wait_for_timeout(400); p.tap('#t-go'); p.wait_for_timeout(60); skip(); assert p.is_visible('#start'); p.locator('.pickme').last.tap(); p.tap('#startgo'); p.wait_for_timeout(100); skip(); nodrill(); assert get()['start'] == 23 and p.is_visible('#home') and p.is_disabled('#totown') and p.is_disabled('#tower')
    menu('save'); p.fill('#save-in', code[:40] + '\n ' + code[40:]); p.tap('#save-go'); p.wait_for_timeout(100); shot('import'); p.tap('#save-go'); p.wait_for_timeout(200); assert p.is_visible('#home')
    a = get(); assert all(a[k] == keep[k] for k in ('start', 'items', 'equip', 'kills', 'screws', 'book', 'cleared')), (a, keep)
    # 古いセーブ（v1・v2）の引き継ぎ
    old = {'v': 1, 'scrap': 2, 'kills': 11, 'picked': 1, 'best': 3, 'tut': True, 'equip': {'head': 'head_00', 'armR': 'armR_01', 'armL': 'armL_01', 'body': 'body_01', 'legs': 'legs_00'},
           'parts': {**{x + '_00': {'t': 0, 'fill': 0, 'stock': 0} for x in SLOTS}, 'armR_01': {'t': 3, 'fill': 2, 'stock': 1}, 'armL_01': {'t': 1, 'fill': 0, 'stock': 0}, 'body_01': {'t': 1, 'fill': 0, 'stock': 0}}, 'opt': {'level': 3, 'direct': True, 'se': True}}
    put(old); assert talk() == 'hello'; skip(); p.wait_for_selector('#modal:not([hidden])'); shot('news'); p.tap('.close'); s = get(); wear = {k: next(x for x in s['items'] if x['u'] == u) for k, u in s['equip'].items()}
    assert (s['v'], s['cleared'], s['screws'], len(s['items'])) == (3, 1, 30, 9) and (wear['armR']['p'], wear['armR']['t'], wear['armR']['f']) == ('armR_01', 3, 2), s
    p.tap('#go'); p.wait_for_timeout(150); assert p.locator('.card[data-st="2"] .btns button').count() == 1; p.tap('#stlist button[data-st="1"]'); assert p.locator('.card[data-st="1"] .btns button').count() == 2; p.tap('#back')
    v2 = {'v': 2, 'screws': 100, 'lv': 3, 'cleared': 2, 'kills': {'1': 11, '2': 10}, 'picked': {'1': 1}, 'equip': old['equip'], 'parts': {**old['parts'], 'armR_01': {'t': 2, 'fill': 1, 'stock': 6}}}
    put(v2); assert talk() == 'hello'; skip(); p.wait_for_selector('#modal:not([hidden])'); p.tap('.close'); s = get(); assert s['screws'] == 100 + 60 + 87 + 126 and sum(x['p'] == 'armR_01' for x in s['items']) == 7, s
    p.reload(); p.wait_for_timeout(400); p.tap('#t-go'); p.wait_for_timeout(60); assert '生まれ変わ' in p.inner_text('#mbox') and get()['rl'] == 8, get()['rl']; shot('reborn'); p.tap('.close'); p.reload(); p.wait_for_timeout(400); p.tap('#t-go'); p.wait_for_timeout(60); assert not p.is_visible('#modal') and json.loads(p.evaluate(f"localStorage.getItem('{KEY}-old')"))['lv'] == 3
    # 調整：1回目は確認だけ、2回目で決まる。3回伸ばすと呼び名が変わる
    pc = lambda u: p.tap(f'#plist .pc[data-u="{u}"]')
    its = [*robo(0)['items'], item(11, 'armR_01', t=1), item(12, 'armR_01', 'hasty', w=1), item(13, 'armR_01', 'hasty', w=1), item(14, 'armR_01', 'neat', n={'aim': 2}), item(15, 'armR_01', 'wild', l=1), item(16, 'armR_01', 'moody'), item(17, 'armR_02', 'tough')]
    base = {**robo(0), 'screws': 500, 'items': its, 'cleared': 2, 'kills': {'1': 11, '2': 10}, 'picked': {'1': 1}}; one = lambda u: next(x for x in get()['items'] if x['u'] == u)
    put(base); slot(2); pc(11); p.tap('#tune'); p.tap('.tunes [data-k=power]'); assert get()['screws'] == 500
    p.tap('.tunes [data-k=power]'); assert get()['screws'] == 480 and one(11)['n'] == {'power': 1}
    for _ in range(2): p.tap('.tunes [data-k=power]'); p.tap('.tunes [data-k=power]')
    shot('tune'); p.tap('.close'); assert '剛力のドリルアーム' in p.inner_text('#detail') and one(12)['n'] == {}
    # 重ねる：装備中・鍵は出ない。育てたものは、もう一度押すまで使わない
    pc(12); p.tap('#equip'); pc(11); p.tap('#stack'); p.wait_for_timeout(100); assert p.locator('.grid button').count() == 3, p.inner_text('.grid')
    p.tap('#pick-raw'); assert p.locator('.grid [aria-pressed=true]').count() == 2; p.tap('.grid [data-u="14"]'); shot('fuse'); p.tap('#pick-go'); assert len(get()['items']) == 12; p.tap('.grid [data-u="14"]'); p.tap('#pick-go'); p.wait_for_timeout(100)
    x = one(11); assert (x['t'], x['f'], x['n']) == (2, 0, {'power': 3}) and len(get()['items']) == 10, x
    # 鍵・整理・図鑑・並べ替え
    pc(14); p.tap('#lock'); assert one(14)['l'] == 1; p.tap('#tidy'); assert p.locator('.grid button').count() == 3; p.tap('.grid [data-u="17"]'); k = get()['screws']; shot('tidy'); p.tap('#pick-go'); assert get()['screws'] == k + 12
    [p.tap('#sort') for _ in range(3)]; p.tap('#gback'); shot('home'); fits('home', '#home button,#home p,#home b,#home small,#home h1'); p.tap('#book'); p.locator('.zk button').first.tap(); assert 'みぎうで' in p.inner_text('#mbox') and p.locator('.bk span').count() >= 9; shot('book_part'); p.tap('.close'); p.locator('.chips button').last.tap(); shot('book_boss'); p.tap('#mback'); p.tap('#togarage')
    # ごほうび・付け替え
    p.tap('#pick'); p.wait_for_timeout(200); shot('pick'); p.tap('.picks button:nth-child(2)'); p.wait_for_timeout(200); shot('garage_hook')
    s = get(); u = s['items'][-1]['u']; assert s['picked']['2'] == 1 and s['items'][-1]['p'] == 'armR_02'; p.tap('#equip'); p.wait_for_timeout(250); assert get()['equip']['armR'] == u
    # ガレージの全部位・全サイズ（たくさん持ち、ごほうびも出ている状態）
    its = [item(i * 6 + j + 1, f'{x}_0{j}', 'careful' if x == 'body' else 'tough', t=4 if j else 0, n={'hp': 4}, w=1) for i, x in enumerate(SLOTS) for j in range(6)]; its += [item(100 + i, f'{x}_0{j}', 'hasty') for i, (x, j) in enumerate((x, j) for x in SLOTS for j in range(1, 6) for _ in range(4))]
    full = {**base, 'nid': 999, 'screws': 123456, 'picked': {}, 'items': its, 'equip': {x: i * 6 + 6 for i, x in enumerate(SLOTS)}}; put(full)
    for i in range(1, 6):
        slot(i); p.wait_for_timeout(60)
        for n in (range(1, 7) if i in (1, 4) else (3, 6)): pc((i - 1) * 6 + n); fits('garage', '#garage button,#garage button b,#garage button small,#detail,#detail *,#plist,#load,#load *,#screws,#setfx,#setfx *,#slots b,#slots em')
        shot(f'slot{i}')
    for w, h in SIZES:  # 工房の窓
        p.set_viewport_size({'width': w, 'height': h}); p.wait_for_timeout(100)
        for sel in ('#tune', '#stack', '#tidy'):
            p.tap(sel); p.wait_for_timeout(80); r = p.evaluate("(()=>{const a=document.querySelector('#mbox').getBoundingClientRect(),g=document.querySelector('#game').getBoundingClientRect();return a.top>=g.top&&a.bottom<=g.bottom&&[...document.querySelectorAll('#mbox em,.tunes small')].every(e=>e.scrollWidth<=e.clientWidth+1||!e.clientWidth)&&[...document.querySelectorAll('.tunes button')].every(e=>e.scrollWidth<=e.clientWidth+1)})()"); shot(f'win{sel[1:]}_{w}'); assert r, ('窓がはみ出している', sel, w, h); p.tap('.close')
    p.set_viewport_size({'width': 844, 'height': 390}); p.wait_for_timeout(120)
    p.tap('#more'); assert '次の★まで' in p.inner_text('#mbox') and 'クセ' in p.inner_text('#mbox'); shot('more'); p.tap('.close')
    # エリアの途中でガレージに戻り、閉じても、続きから進める。やめても、同じエリアからやり直せる
    put(robo(1, 1, cleared=1, rl=20, kills={'1': 1}, opt={'auto': True, 'speed': 2})); go(1); p.wait_for_selector('.way', timeout=60000); p.wait_for_timeout(200); fits('result', '#resbox,#resbox button,#resbox p,#resbox small'); t = get()['trip']; assert t['a'] == 1 and len(t['opts']) == 2, t
    p.locator('#resbox .btns button', has_text='ガレージ').tap(); shot('garage_trip'); assert '続き' in p.inner_text('#gback'); p.tap('#gback'); assert p.locator('.way').count() == 2; p.reload(); p.wait_for_timeout(400); p.tap('#t-go'); p.wait_for_timeout(60); shot('home_trip'); p.tap('#go'); p.wait_for_timeout(150); shot('trip_card'); assert '続きから（エリア2）' in p.inner_text('.card[data-st="1"]'); fits('stage', '#stage button,.card,.card h3,.card p,.card dd'); p.locator('.card[data-st="1"] .btns button', has_text='続きから').tap(); assert get()['trip'] == t
    p.locator('.way').first.tap(); p.wait_for_selector('#battle:not([hidden])'); p.wait_for_timeout(700); shot('area2'); quit(); assert p.is_visible('#home') and get()['trip']['a'] == 1
    # ステージ選択：全ステージ・全サイズ
    put({**full, 'cleared': 20, 'rl': 30, 'kills': {str(i): 12 for i in range(1, 21)}}); p.tap('#go')
    for i in range(1, 21): pick(i); fits('stage', '#stage button,.card,.card h3,.card p,.card dd'); shot(f'stage{i}')
    p.tap('#back')
    # 2〜4章のシリーズをそろえたガレージ
    for n in range(7, 21): put(robo(n, 5, {'armR': {'power': 10}, 'armL': {'crit': 10}, 'legs': {'spd': 5}}, cleared=20, rl=80, screws=99999)); slot(n % 5 + 1); fits('garage', '#garage button,#garage button b,#garage button small,#detail,#detail *,#plist,#load,#load *,#screws,#setfx,#setfx *,#slots b,#slots em'); shot(f'garage_s{n}')
    # ステージ2〜6と、各章の途中と最後を、手で操作して戦う
    for st in (2, 3, 4, 5, 6, 10, 12, 15, 17, 20):
        put(robo(st - 1, 1 if st < 7 else 5, {'armR': {'power': 5}, 'armL': {'wait': 3, 'aim': 2}, 'body': {'hp': 3, 'def': 2}, 'head': {'cool': 5}, 'legs': {'spd': 3, 'eva': 2}}, cleared=st - 1, rl=min(99, 36 if st < 7 else 30 + st * 5), kills={str(i): 1 for i in range(1, st)})); shot(f'garage_s{st}'); go(st); fight(f's{st}')
        for _ in range(4):
            if get()['cleared'] == st: break
            p.locator('#resbox .btns button', has_text='ステージの最初から').first.tap(); p.wait_for_timeout(200); fight(f's{st}')
        assert get()['cleared'] == st, get()
        if st % 5: continue
        p.tap('#resbox .btns .main'); p.wait_for_timeout(6000); shot(f'end{st}_1'); p.wait_for_timeout(9000); shot(f'end{st}_2'); p.wait_for_selector('#endstat:not([hidden])', timeout=60000); p.wait_for_timeout(300); shot(f'end{st}_3'); p.tap('#endback'); assert get()['story'][str(st // 5)] == 1
    # のこりのステージのボスは、直行・AUTOで
    for st in (7, 8, 9, 11, 13, 14, 16, 18, 19):
        put(robo(st, 5, {'armR': {'power': 10}, 'armL': {'power': 10}, 'body': {'hp': 10}, 'legs': {'hp': 10}}, cleared=st, rl=99, kills={str(st): 3}, opt={'auto': True, 'speed': 2})); go(st, True); p.wait_for_timeout(3800); shot(f'boss{st}'); p.wait_for_selector('#result:not([hidden])', timeout=120000); print('直行', st, '|', p.inner_text('#resbox h2'))
    full = {**get(), 'cleared': 5, 'kills': {'1': 5, '2': 5}}; put(full)
    # AUTO・×2・ボス直行
    put({**get(), 'picked': {'1': 9, '2': 9}, 'opt': {}}); go(2, True); p.tap('#auto'); p.tap('#spd'); p.wait_for_selector('#result:not([hidden])', timeout=90000); print('AUTO |', p.inner_text('#resbox h2'))
    # ハード：全クリア後だけ選べる。改が落ち、ふつうのパーツを重ねられる。撃破数は別に数える
    strong = lambda **k: {**robo(5, 5, {x: {'hp': 10} if x in ('body', 'head') else {'power': 10} if x[:3] == 'arm' else {'spd': 10} for x in SLOTS}, cleared=5, rl=50, kills={'1': 3}, opt={'auto': True, 'speed': 2}), **k}
    put(robo(20, 5, cleared=20, rl=99, tower=100, kills={'20': 3}, opt={'auto': True, 'speed': 2})); p.tap('#go'); p.tap('#chaps button:nth-child(4)'); p.tap('#stlist button[data-st="20"]'); p.tap('#hard'); shot('hard20'); p.tap('.card .btns button'); p.wait_for_selector('.way', timeout=90000); shot('hard20_area'); p.locator('#resbox .btns button', has_text='ホーム').tap(); p.tap('#tower'); shot('tower_mid'); p.tap('#tower-mid'); p.wait_for_selector('.helps button', timeout=120000); assert get()['run']['from'] == 12 and get()['run']['b'] == 13, get()['run']; p.tap('#tower-home')
    put(robo(0, cleared=4)); assert p.is_disabled('#tower'); p.tap('#go'); assert not p.is_visible('#hard')
    put(strong()); p.tap('#go'); pick(1); p.tap('#hard')
    for i in range(1, 6): p.tap(f'#stlist button[data-st="{i}"]'); fits('stage', '#stage button,.card,.card h3,.card p,.card dd'); shot(f'hard{i}')
    for st in (1, 2):
        p.tap(f'#stlist button[data-st="{st}"]'); assert p.locator('.card .btns button').count() == 1; p.tap('.card .btns button'); auto(); p.wait_for_timeout(200); shot(f'hard_result{st}')
        s = get(); x = s['items'][-1]; assert s['kills'] == {'1': 3, **{f'h{i}': 1 for i in range(1, st + 1)}} and x['k'] == 1 and x['q'] != x['r'] and s['kai'][x['p']] == 1, x; assert '改' in p.inner_text('#resbox h2'); print('ハード |', p.inner_text('#resbox h2')); p.locator('#resbox .btns button', has_text='ガレージへ').tap(); p.tap('#gback'); p.tap('#go')
    p.tap('#back')
    s = strong(); s['items'] += [item(21, 'armR_01', 'moody', k=1, r='wild'), item(22, 'armR_01', 'neat'), item(23, 'armR_01', 'neat'), item(24, 'armR_01', 'sharp', k=1, r='tough')]; put(s); slot(2); fits('garage', '#garage button,#garage button b,#garage button small,#detail,#detail *,#load *'); p.tap('.pc[data-u="22"]'); p.tap('#stack'); assert p.locator('.grid button').count() == 1; p.tap('.close')
    p.tap('.pc[data-u="21"]'); shot('kai'); p.tap('#stack'); assert p.locator('.grid button').count() == 3; p.tap('#pick-raw'); p.tap('#pick-go'); p.wait_for_timeout(100); s = get(); x = next(i for i in s['items'] if i['u'] == 21); assert (x['t'], x['f'], x['k'], x['r']) == (1, 1, 1, 'wild') and any(i['u'] == 24 for i in s['items'])
    menu('save'); code = p.input_value('#save-out'); p.fill('#save-in', code); p.tap('#save-go'); p.tap('#save-go'); p.wait_for_timeout(200); assert sum(1 for i in get()['items'] if i.get('k') and i.get('r')) == 2
    # 街：ステージ1をクリアするまで出ない。これまでの分の資材をもらい、建てて、使う
    put(robo(0)); assert p.is_disabled('#totown')
    put(robo(5, 5, cleared=5, rl=50, screws=9000, kills={'1': 12, '2': 11, '3': 10, '4': 10, '5': 6, 'h1': 1}, picked={str(i): 1 for i in range(1, 5)})); assert get().get('mats') is None or get()['mats']['1'] == 28
    p.tap('#totown'); assert '28' not in p.inner_text('#tname') and '102' in p.inner_text('#mbox'), p.inner_text('#mbox'); p.tap('.close'); shot('town0'); fits('town', '#town button,#town h2,#town p,#town b,#town small,#town span')
    for k in ('craft', 'scrap', 'mill', 'shop', 'lab', 'gate'):
        p.tap(f'.lot[data-k={k}]'); assert p.is_enabled('#build'), k; p.tap('#build'); p.wait_for_timeout(60)
    s = get(); assert s['town'] == {k: 1 for k in ('craft', 'scrap', 'mill', 'shop', 'lab', 'gate')} and s['screws'] == 9000 - 360 and s['mats'] == {'1': 26, '2': 20, '3': 18, '4': 18, '5': 8}, s['mats']; shot('town1')
    # 施設の人：はじめは自己紹介、押すと別の話、買うとお礼。あいさつは1回だけ
    npc = lambda: p.inner_text('#npc'); p.tap('.lot[data-k=lab]'); assert 'クセノよ' in npc().replace('\u200b', '') and get()['npc'] == {'lab': 1}, npc(); a = p.get_attribute('#npc', 'data-s'); p.tap('#npc'); assert p.get_attribute('#npc', 'data-s') != a; p.tap('.close'); p.tap('.lot[data-k=lab]'); assert 'クセノよ' not in npc(); p.tap('.close')
    p.tap('.lot[data-k=shop]'); assert p.locator('.goods button').count() == 2; n = len(s['items']); p.tap('.goods button:nth-child(1)'); assert len(get()['items']) == n; p.tap('.goods button:nth-child(1)'); assert len(get()['items']) == n + 1 and p.is_disabled('.goods button:nth-child(1)') and 'まいど' in npc(); p.tap('.close')
    town = {**get(), 'town': {k: 5 for k in s['town']}, 'mats': {str(i): 99 for i in range(1, 6)}, 'millAt': 1000, 'opt': {'auto': True, 'speed': 2}, 'shop': None}; put(town); p.tap('#totown'); p.wait_for_timeout(300); shot('town5'); fits('town', '#town button,#town h2,#town p,#town b,#town small,#town span'); assert '大工業都市' in p.inner_text('#tname')
    big = {**get(), 'cleared': 20, 'town': {k: 8 for k in s['town']}, 'kills': {**{str(i): 15 for i in range(1, 21)}, **{f'h{i}': 1 for i in range(1, 21)}}}; big['mats'] = {str(i): 99 for i in range(1, 9)}; put(big); p.tap('#totown'); p.wait_for_timeout(300); shot('town8'); fits('town', '#town button,#town h2,#town p,#town b,#town small,#town span'); assert 'ロボの都' in p.inner_text('#tname') and '住民 80' in p.inner_text('#tname'), p.inner_text('#tname'); put(town); p.tap('#totown')
    for w, h in SIZES:
        p.set_viewport_size({'width': w, 'height': h}); p.wait_for_timeout(100)
        for k in ('shop', 'mill', 'craft', 'scrap', 'lab', 'gate'):
            p.tap(f'.lot[data-k={k}]'); p.wait_for_timeout(60); r = p.evaluate("(()=>{const a=document.querySelector('#mbox').getBoundingClientRect(),g=document.querySelector('#game').getBoundingClientRect();return a.top>=g.top&&a.bottom<=g.bottom&&[...document.querySelectorAll('.goods b,.goods small')].every(e=>e.scrollWidth<=e.parentNode.clientWidth)})()"); assert r, ('街の窓', k, w, h); p.tap('.close')
    p.set_viewport_size({'width': 844, 'height': 390}); p.wait_for_timeout(100); k = get()['screws']; p.tap('.lot[data-k=mill]'); p.tap('#mill-take'); p.wait_for_timeout(60); assert get()['screws'] == k + 110 * 8 and p.is_disabled('#mill-take') and 'できたて' in npc(), get()['screws'] - k; p.tap('.close')
    p.tap('#fromtown'); menu('save'); code = p.input_value('#save-out'); a = get(); p.fill('#save-in', code); p.tap('#save-go'); p.tap('#save-go'); p.wait_for_timeout(200); assert all(get()[k] == a[k] for k in ('town', 'mats', 'screws'))
    # クセ研究所：候補が出たら選べる。選んだほうが残る
    for i in range(9):
        if p.is_visible('#garage'): p.tap('#gback')
        p.tap('#go'); pick(1); p.locator('.card .btns button').last.tap(); p.wait_for_selector('#result:not([hidden])', timeout=60000); p.wait_for_timeout(150)
        if p.locator('.qpick').count(): break
        p.locator('#resbox .btns button', has_text='ガレージへ').tap()
    assert p.locator('.qpick button').count() == 2; fits('result', '#resbox,#resbox button,#resbox p,#resbox small'); shot('lab'); want = p.inner_text('.qpick button:last-child b'); was = {i['u']: i['q'] for i in get()['items']}; p.tap('.qpick button:last-child'); x = [i for i in get()['items'] if i['q'] != was[i['u']]][-1]; assert x['q'] in get()['book'][x['p']]; p.locator('#resbox .btns button', has_text='ガレージへ').tap(); slot(SLOTS.index(x["p"][:-3]) + 1); p.tap(f'.pc[data-u="{x["u"]}"]'); assert want in p.inner_text('#detail').replace('\u2060', ''); print('研究所 |', want)
    # 塔の案内所：候補が増え、選び直せる。資材も持ち帰る
    p.tap('#gback'); p.tap('#tower'); p.tap('.go2'); p.wait_for_selector('.helps button', timeout=120000); p.wait_for_timeout(150); assert p.locator('.helps button').count() >= 3; fits('result', '#resbox,#resbox button,#resbox p,#resbox small'); shot('tower_many'); m = get()['mats']; [p.tap('#tower-re') for _ in range(3)]; assert p.locator('#tower-re').count() == 0; p.tap('#tower-home'); assert sum(get()['mats'].values()) == sum(m.values()) + 3
    # はてなしの塔：ボスのあとに助けを選び、閉じても続きから遊べる。持って帰ると全部、途中でやめると半分
    put(strong()); p.tap('#tower'); shot('tower'); p.tap('.go2')
    p.wait_for_selector('.helps button', timeout=120000); p.wait_for_timeout(200); shot('tower_help'); assert p.is_disabled('#tower-go') and p.locator('.helps button').count() == 3; fits('result', '#resbox,#resbox button,#resbox p')
    hp = get()['run']['hp']; p.reload(); p.wait_for_timeout(400); p.tap('#t-go'); p.wait_for_timeout(60); assert 'つづき' in p.inner_text('#tower'); p.tap('#tower'); assert get()['run']['hp'] == hp; p.locator('.helps button').last.tap(); shot('tower_rest'); fits('result', '#resbox,#resbox button,#resbox p'); p.tap('#tower-go')
    p.wait_for_selector('.helps button', timeout=120000); s = get(); n = len(s['items']); assert s['run']['b'] == 2 and s['tower'] == 10; p.tap('#tower-home'); p.wait_for_timeout(200); shot('tower_home'); a = get(); assert a['run'] is None and a['screws'] == s['run']['screws'] and len(a['items']) == n + 1 and a['items'][-1]['k'] == 1, a['screws']
    p.tap('#resbox .btns .main'); p.wait_for_selector('#battle:not([hidden])'); p.wait_for_timeout(500); quit(); shot('tower_end'); assert p.is_visible('#result') and get()['run'] is None and get()['tower'] == 10
    # 負けたとき：道のりが消えて、ステージの最初から。もらった物は残る
    put(robo(6, cleared=5, rl=3, kills={'5': 1}, opt={'auto': True, 'speed': 2})); go(6); auto(); shot('lose'); print('Lv3でS6 |', p.inner_text('#resbox').replace('\n', ' ')[:90])
    assert get()['trip'] is None and get()['cleared'] == 5; fits('result', '#resbox,#resbox button,#resbox p'); p.locator('#resbox .btns button', has_text='ステージの最初から').tap(); p.wait_for_selector('#battle:not([hidden])'); t = get()['trip']; assert t['st'] == 6 and t['a'] == 0 and all(v == 1 for v in t['hp'].values()) and t['sp'] == 0, t
    # 装備セット：空を押すと写しができ、付け替えはそのセットだけに残る。ほかの画面でも切り替えられ、入っているパーツは守られる
    base2 = {**robo(1, 1, cleared=2, rl=12, kills={'1': 4}), 'items': [*robo(1, 1)['items'], item(21, 'armR_02'), item(22, 'armR_01')], 'nid': 30}; put(base2); p.tap('#go'); assert not p.is_visible('#card .sets'); p.tap('#back')
    slot(2); p.tap('[data-set="1"]'); p.wait_for_function("()=>document.querySelector('#toast').textContent.includes('セット2')", timeout=9000); p.tap('#plist .pc[data-u="21"]'); p.tap('#equip'); assert get()['equip']['armR'] == 21; p.tap('[data-set="0"]'); s = get(); assert s['equip']['armR'] == 2 and s['sets'][1]['armR'] == 21 and s['set'] == 0, s['sets']
    p.tap('#tidy'); assert p.locator('.grid button').count() == 1; p.tap('.close'); fits('garage', '#garage button,#garage button b,#garage button small,#detail,#detail *,#plist,#gsets *'); p.tap('#gback'); p.tap('#go'); fits('stage', '#card,#card *'); p.tap('#card [data-set="1"]'); assert get()['equip']['armR'] == 21 and p.is_visible('#card'); p.tap('#back')
    menu('save'); code = p.input_value('#save-out'); p.fill('#save-in', code); p.tap('#save-go'); p.tap('#save-go'); p.wait_for_timeout(200); s2 = get(); pid = lambda s, u: next(x['p'] for x in s['items'] if x['u'] == u); assert s2['set'] == 1 and pid(s2, s2['equip']['armR']) == 'armR_02' and pid(s2, s2['sets'][0]['armR']) == 'armR_01'
    slot(2); p.tap('[data-set="1"]'); p.fill('#set-name', ' 対スイショウ用だよ'); assert get()['names'][1] == '対スイショウ'; shot('set'); fits('garage', '#mbox,#mbox *'); p.tap('.close'); assert p.inner_text('[data-set="1"]').replace('\n', '') == '対スイショウ'; fits('garage', '#gsets *')
    menu('save'); code = p.input_value('#save-out'); p.fill('#save-in', code); p.tap('#save-go'); p.tap('#save-go'); p.wait_for_timeout(200); assert get()['names'][1] == '対スイショウ'; p.tap('#go'); fits('stage', '#card .sets *'); p.tap('#back')
    slot(2); p.tap('[data-set="1"]'); p.locator('.nameset button').first.tap(); assert get()['names'][1] == 'ボス用' and p.input_value('#set-name') == 'ボス用'; p.tap('#set-clear'); s = get(); assert s['names'] == [''] * 5 and s['set'] == 0 and s['sets'] == [None] * 5 and pid(s, s['equip']['armR']) == 'armR_01'; p.tap('#gback')
    # ライバル：1章のあとに現れる。倒すとそのパーツが落ち、途中のステージは消えない。姿を選べる前のセーブはブリキ始まりになる
    put(robo(0, cleared=4)); assert p.is_disabled('#torival')
    trip = {'st': 6, 'hard': False, 'a': 1, 'route': None, 'opts': ['near', 'nest'], 'hp': {x: 1 for x in SLOTS}, 'sp': 0}
    strong2 = lambda **k: robo(5, 5, {x: {'hp': 10} if x in ('body', 'head') else {'power': 10} if x[:3] == 'arm' else {'spd': 10} for x in SLOTS}, cleared=20, rl=99, opt={'auto': True, 'speed': 2}, **k)
    # スペシャル：タブで「ライバル」「コラボ」を切り替えて、相手を選ぶ
    sp = lambda tab, n: (p.tap('#torival'), p.tap(f'#sptabs [data-tab="{tab}"]'), p.tap(f'#splist [data-n="{n}"]'))
    won = lambda: (p.tap('#spcard .main'), p.wait_for_selector('#resbox .btns', timeout=120000), p.wait_for_timeout(200))
    spfit = lambda: fits('special', '#sptabs *,#spnote,#splist *,#spcard *')
    put(strong2(trip=trip, kills={'5': 1, 's21': 9})); sp('rival', 21); assert p.locator('#splist button').count() == 4; spfit(); shot('rival'); won(); shot('rival_win'); s = get()
    assert s['kills']['s21'] == 10 and s['items'][-1]['p'].endswith('_021') and s['trip'] == trip and s['cleared'] == 20, s['kills']; fits('result', '#resbox,#resbox button,#resbox p,#resbox small'); p.locator('#resbox .btns button', has_text='ごほうび').tap(); shot('rival_pick'); p.locator('.picks button').last.tap(); assert get()['items'][-1]['p'] == 'legs_021' and get()['picked']['s21'] == 1
    put(strong2(start=22)); p.tap('#torival'); p.tap('#sptabs [data-tab="rival"]'); assert p.locator('#splist b').all_inner_texts() == ['ムカシブリキ', 'レイニーナ', 'トーダイン', 'ツバメール']
    for n in (21, 22, 23): put(strong2(start=0)); sp('rival', n); won(); assert get()['items'][-1]['p'].endswith(f'_0{n}')
    put(strong2(start=22)); sp('rival', 0); won(); assert get()['items'][-1]['p'].split('_0')[1] == '0'
    # コラボ：ザコ → 中ボス → 本人。勝つと本人のパーツが1個。10回ごとに好きなパーツを選べる
    put(robo(0, cleared=5)); p.tap('#torival'); p.tap('#sptabs [data-tab="collab"]'); assert p.locator('#splist button:not([disabled])').count() == 6; spfit(); shot('collab')
    for n in range(24, 30):
        put(strong2(trip=trip, kills={'5': 1, f'c{n}': 9})); sp('collab', n); spfit(); won(); s = get()
        assert s['kills'][f'c{n}'] == 10 and s['items'][-1]['p'].endswith(f'_0{n}') and s['trip'] == trip and s['cleared'] == 20, s['kills']; fits('result', '#resbox,#resbox button,#resbox p,#resbox small')
    shot('collab_win'); p.locator('#resbox .btns button', has_text='ごほうび').tap(); shot('collab_pick'); p.locator('.picks button').last.tap(); assert get()['items'][-1]['p'] == 'legs_029' and get()['picked']['c29'] == 1
    put({**robo(29, cleared=8), 'kills': {'c29': 3}}); shot('collab_home'); menu('save'); code = p.input_value('#save-out'); p.fill('#save-in', code); p.tap('#save-go'); p.tap('#save-go'); p.wait_for_timeout(200); s = get(); assert s['kills']['c29'] == 3 and any(x['p'] == 'armR_029' for x in s['items'])
    menu('book'); shot('collab_book')
    put(robo(0, 2)); slot(1); assert '★★' in p.inner_text('#detail'); p.tap('#gback')
    # ルル：前からのセーブには1回だけあいさつ。ステージ前・ボスのあと・章の終わり・はじめての場所。見たものは二度出ない
    old = robo(5, 5, cleared=4, rl=99); old['talk'] = {}; put(old); assert talk() == 'hello'; skip(); assert p.is_visible('#home'); p.reload(); p.wait_for_timeout(300); p.tap('#t-go'); p.wait_for_timeout(80); assert p.is_visible('#home')
    p.tap('#hcv', position={'x': 230, 'y': 150}); p.wait_for_timeout(500); p.tap('#hlulu'); a = p.inner_text('#hsay'); assert '次は' in a and 'さん' in a, a; seen = {a}
    for _ in range(6): p.tap('#hlulu'); seen.add(p.inner_text('#hsay'))
    assert len(seen) >= 2; fits('home', '#home button,#hsay')
    p.set_viewport_size({'width': 844, 'height': 390}); p.wait_for_timeout(300); p.tap('#hlulu'); p.wait_for_timeout(600)
    r = p.evaluate("(()=>{const a=document.querySelector('#hlulu').getBoundingClientRect(),b=document.querySelector('#hsay').getBoundingClientRect(),g=document.querySelector('#goal').getBoundingClientRect();return b.left>=a.right-2&&b.bottom<=a.bottom+20&&b.right<=g.left})()"); assert r, 'ルルのセリフが真横にない'
    go(5); p.wait_for_timeout(100); assert p.is_visible('#battle') and not p.is_visible('#talk'); quit()   # 会話は、ボスのエリアに入るとき（test_update2.py の boss_talk）
    old = {**strong(cleared=4, rl=99), 'talk': {'hello': 1, 'a5': 1}}; put(old); assert talk() == 'more'; skip(); go(5)
    for _ in range(9):
        p.wait_for_selector('#talk:not([hidden]),#result:not([hidden])', timeout=120000); p.wait_for_timeout(200)
        if talk(): break
        p.locator('.way').first.tap(); p.wait_for_selector('#battle:not([hidden])')
    assert talk() == 'z5'; shot('talk_z5'); skip(); assert p.is_visible('#result'); p.tap('#resbox .btns .main'); p.wait_for_selector('#endstat:not([hidden])', timeout=60000); p.tap('#endback'); assert talk() == 'c1'; skip(); assert p.is_visible('#home')
    for t, scr in (('#totown', 'town'), ('#tower', 'tower'), ('#torival', 'special')):
        p.tap(t); p.wait_for_timeout(100); assert talk() == scr, scr; skip(); shot('first_' + scr); assert get()['talk'][scr] == 1; [p.tap(x) for x in ('.close', '#fromtown', '#rback') if p.is_visible(x)]; p.wait_for_timeout(80)
    # お話の見直しと、見た目の変更。書き出しにも、見たお話が入る
    p.tap('#go'); p.tap('#chaps button:nth-child(1)'); p.tap('#again'); n = p.locator('.tales:not(.memo) button').count(); assert n == 7, n; p.locator('.tales button').nth(1).tap(); skip(); assert p.is_visible('#stage'); p.tap('#back')
    # ボスの思い出：ふつうとハードを合わせて10回で開く。聞く前は印が付き、聞いたら消える。全部の会話が、縦でも横でも箱に収まる
    m = robo(5, 5, cleared=20, rl=99, kills={'1': 6, 'h1': 4, '2': 9}); m['talk'] = {'hello': 1, 'more': 1}; m['story'] = {str(i): 1 for i in range(1, 5)}; put(m); assert talk() == 'more2'; skip(); m['talk']['more2'] = 1; p.tap('#go'); p.tap('#chaps button:nth-child(1)'); assert p.locator('#again .dot').count() == 1; p.tap('#again'); assert p.is_enabled('#memo-1') and p.is_disabled('#memo-2') and 'あと1回' in p.inner_text('#memo-2'); fits('modal', '#mbox button'); shot('memo')
    p.tap('#memo-1'); assert talk() == 'o1' and get()['talk']['o1'] == 1; skip(); assert p.is_visible('#memo-1') and p.locator('#memo-1 .dot').count() == 0; p.tap('.close'); p.tap('#back')
    # ライバル：はじめての勝負の前と、はじめて勝ったあと。はじめに選んだ姿なら、ひとこと増える。2回目は出ない
    v = {**strong2(start=22), 'talk': {'hello': 1, 'more': 1, 'more2': 1, 'special': 1}}; put(v); p.tap('#torival'); p.tap('#sptabs [data-tab="rival"]'); p.tap('#splist [data-n="22"]'); p.tap('#spcard .main'); assert talk() == 'r22a' and p.inner_text('#tk-name') == 'ルル' and 'はじめの姿' in p.get_attribute('#tkbox', 'aria-label'); skip(); p.wait_for_selector('#talk:not([hidden])', timeout=120000); assert talk() == 'r22z' and p.inner_text('#tk-name') == 'ツバメール'; skip(); assert p.is_visible('#result'); p.locator('#resbox .btns button', has_text='もう一度').tap(); p.wait_for_timeout(100); assert p.is_visible('#battle'); quit()
    # コラボ：同じく1回だけ話す。6人に勝つと手紙が届く。スペシャルの「お話」で見直せる
    v['kills'] = {f'c{i}': 1 for i in range(24, 29)}; put(v); p.tap('#torival'); p.tap('#sptabs [data-tab="collab"]'); p.tap('#sptale'); assert p.is_disabled('#letter') and 'あと1人' in p.inner_text('#letter'); p.tap('.close'); p.tap('#splist [data-n="29"]'); p.tap('#spcard .main'); assert talk() == 'g29a'; skip(); p.wait_for_selector('#talk:not([hidden])', timeout=120000); assert talk() == 'g29z' and p.inner_text('#tk-name') == 'リオ'; skip(); assert p.is_visible('#result') and '手紙' in p.inner_text('#resbox'); fits('result', '#resbox,#resbox button,#resbox p,#resbox small'); shot('letter'); p.locator('#resbox .btns button', has_text='ガレージ').tap(); p.tap('#gback'); [p.tap(x) for x in ('#rback',) if p.is_visible(x)]
    p.tap('#torival'); assert p.locator('#sptale .dot').count() == 1; p.tap('#sptale'); assert p.locator('.duel button').count() == 6; fits('modal', '#mbox button'); p.tap('#letter'); assert talk() == 'letter'; skip(); assert p.locator('#letter .dot').count() == 0; p.tap('.close'); assert p.locator('#sptale .dot').count() == 0; p.tap('#rback')
    # それからの町：ハードのボスに勝った数で開く
    m['kills'] = {f'h{i}': 1 for i in range(1, 6)}; put(m); p.tap('#go'); p.tap('#chaps button:nth-child(4)'); p.tap('#again'); assert [p.is_enabled(f'#after-{i}') for i in (1, 2, 3)] == [True, True, False] and 'あと1体' in p.inner_text('#after-3'); fits('modal', '#mbox button'); p.tap('#after-1'); assert talk() == 'e1'; skip(); assert p.locator('#after-1 .dot').count() == 0 and p.locator('#after-2 .dot').count() == 1; p.tap('.close'); p.tap('#back')
    m['kills'] = {**{str(i): 10 for i in range(1, 21)}, **{f'h{i}': 1 for i in range(1, 21)}, **{f's{i}': 10 for i in (0, 21, 22, 23)}, **{f'c{i}': 10 for i in range(24, 30)}}; big = "(()=>{const a=document.querySelector('#tk-text');return a.scrollHeight<=a.clientHeight+2})()"
    for w, h in ((667, 375), (390, 664)):
        p.set_viewport_size({'width': w, 'height': h}); put(m); p.tap('#go')
        def read(again):
            """開いている一覧の話を、上から全部読む"""
            n = p.locator('.tales button').count()
            for i in range(n):
                if '終わり' in (x := p.locator('.tales button').nth(i).inner_text()) or 'エンディング' in x: continue
                p.locator('.tales button').nth(i).tap(); p.wait_for_timeout(60); k = 0
                while p.is_visible('#talk') and k < 60:
                    k += 1; assert p.evaluate(big), ('文がはみ出す', w, talk(), p.inner_text('#tk-text')); small()
                    if not p.is_visible('#tk-next'): p.tap('#tkbox')
                    if p.is_visible('#tkbox'): p.tap('#tkbox')
                p.wait_for_timeout(30)
                if not p.is_visible('#modal'): p.tap(again)
            print('お話', w, again, n); p.tap('.close')
        for ch in range(1, 5): p.tap(f'#chaps button:nth-child({ch})'); p.tap('#again'); read('#again')
        p.tap('#back'); p.tap('#torival'); skip()
        for tab in ('rival', 'collab'): p.tap(f'#sptabs [data-tab="{tab}"]'); fits('special', '#special .bar>*'); p.tap('#sptale'); read('#sptale')
        p.tap('#rback')
    p.set_viewport_size({'width': 844, 'height': 390}); put(old); skip()
    menu('set'); p.tap('#lulu-3'); assert get()['opt']['lulu'] == 3; p.wait_for_timeout(300); a = p.get_attribute('#lulu-3 img', 'src'); p.tap('#mback'); assert p.get_attribute('#hlulu img', 'src') == a
    menu('save'); code = p.input_value('#save-out'); put(robo(1, cleared=1)); menu('save'); p.fill('#save-in', code); p.tap('#save-go'); p.tap('#save-go'); p.wait_for_timeout(200); assert get()['talk'].get('a5') == 1 and get()['talk'].get('all') is None, get()['talk']
    # 縦画面：どの画面もはみ出さず、続きから遊べる。横に持ち替えると、いつでも横画面になる
    LAND = SIZES; SIZES = ((390, 600), (390, 664), (360, 640), (390, 844), (430, 932), (768, 1024)); view = lambda w, h: (p.set_viewport_size({'width': w, 'height': h}), p.wait_for_timeout(250)); isTall = lambda: p.evaluate("document.querySelector('#game').classList.contains('tall')")
    view(390, 664); put(robo(0, 2)); assert isTall(); fits('home', '#home *'); view(390, 664); slot(2); fits('garage', '#garage>div,#slots *,#side,#side button,#gsets *,#mid,.set.top *,#plist'); view(390, 664); p.tap('#gback')
    put({**strong2(trip=trip), 'sets': [None, {x: i + 1 for i, x in enumerate(SLOTS)}, None, None, None]}); p.tap('#go'); fits('stage', '#stage .bar>*,#chaps *,#stlist *,#card,#card *'); view(390, 664); p.tap('#back'); sp('collab', 25); spfit(); view(390, 664); p.tap('#sptabs [data-tab="rival"]'); spfit(); view(390, 664); p.tap('#rback')
    p.tap('#totown'); p.tap('.close') if p.is_visible('.close') else 0; fits('town', '#town button,#town h2,#town p,#town b,#town small,#town span'); view(390, 664); p.tap('.lot[data-k=gate]'); fits('town', '#mbox,#mbox *'); view(390, 664); p.tap('.close'); p.tap('#fromtown')
    for tab in ('book', 'help', 'set', 'save', 'app'): menu(tab); fits('menu', '#mtabs *,#mpane'); view(390, 664)
    put({**strong2(), 'opt': {'auto': False, 'speed': 1}}); sp('collab', 28); p.tap('#spcard .main'); p.wait_for_selector('#stop:not([hidden])', timeout=20000); fits('battle', '#battle button,#mine,#mine *,#wave,#land,#stop span'); view(390, 664); hit = p.evaluate("[...document.querySelectorAll('.act')].map(b=>b.getBoundingClientRect()).every((a,i,l)=>l.every((b,j)=>i<=j||Math.hypot(a.x+a.width/2-b.x-b.width/2,a.y+a.height/2-b.y-b.height/2)>=(a.width+b.width)/2-1))"); assert hit, '縦の行動ボタンが重なっている'
    p.tap('#a-armR'); p.wait_for_timeout(300); view(844, 390); assert not isTall() and p.is_visible('#battle'); p.wait_for_selector('#stop:not([hidden])', timeout=20000); view(390, 664); assert isTall(); p.tap('#a-armL'); shot('tall_battle')
    for tab, n in (('rival', 22), ('collab', 26)): put(strong2(kills={'5': 1, f'{"s" if n < 24 else "c"}{n}': 9})); sp(tab, n); won(); fits('result', '#resbox,#resbox button,#resbox p,#resbox small'); view(390, 664); p.locator('#resbox .btns button', has_text='ごほうび').tap(); fits('result', '#resbox,#resbox *'); view(390, 664); p.locator('.picks button').last.tap()
    # 分かれ道：2枚のカードから選ぶ。1つだけの道やボスの手前でも、はみ出さない
    for a, o, r in ((1, ['near', 'nest'], None), (3, ['mist', 'duel'], None), (2, ['vault', 'yard'], None), (4, None, 'boss')):
        view(844, 390); put(strong2(trip={**trip, 'st': 12, 'a': a, 'opts': o, 'route': r})); p.tap('#go'); p.locator('#card .btns .main').first.tap(); assert p.locator('.way').count() == (2 if o else 1) and ('どちら' in p.inner_text('.ask')) == bool(o)
        for S2 in (LAND, SIZES): KEEP, SIZES = SIZES, S2; fits('result', '#resbox,#resbox button,#resbox p,#resbox small'); SIZES = KEEP
        shot(f'way_{a}'); view(390, 664); shot(f'way_tall_{a}')
    # 画面を回して見せているときも、指でスクロールできる。なぞっただけでは選ばれない
    t = b.new_context(viewport={'width': 844, 'height': 390}, has_touch=True, is_mobile=True); q = t.new_page(); q.goto((R / 'index.html').as_uri()); m = {**strong2(), **CLR}; m['items'] += [item(100 + i, f'armR_0{i}') for i in range(30)]; m['opt'] = {'view': 'tall'}
    q.evaluate('s=>localStorage.setItem("%s",s)' % KEY, json.dumps(m)); q.reload(); q.wait_for_timeout(500); q.tap('#t-go'); q.tap('#togarage'); q.tap('#slots button:nth-child(2)'); q.wait_for_timeout(100); r = q.evaluate("(()=>{const l=document.querySelector('#plist');l.scrollTop=0;const r=l.getBoundingClientRect();return [r.x+r.width*.6,r.y+r.height/2]})()"); cdp = t.new_cdp_session(q); sel = q.get_attribute('.pc.sel', 'data-u')
    cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': r[0], 'y': r[1]}]}); [(cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [{'x': r[0] - i * 8, 'y': r[1]}]}), q.wait_for_timeout(16)) for i in range(1, 12)]; cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []}); q.wait_for_timeout(400)
    assert q.evaluate("document.querySelector('#plist').scrollTop") > 60 and q.get_attribute('.pc.sel', 'data-u') == sel, '回した画面でスクロールできない'; t.close()
    # タイトルとオプション：向きを「縦」「横」に決めると、持ち方が変わってもそのまま。設定は残る
    for w, h in (*LAND, *SIZES): view(w, h); p.evaluate("document.querySelector('#cfg').click()"); p.locator('#mpane button', has_text='タイトルへ').tap(); assert p.is_visible('#title') and 'つづき' in p.inner_text('#t-go'); p.tap('#t-opt'); p.wait_for_timeout(120); assert p.evaluate("[...document.querySelectorAll('#tbox *,#mbox *')].every(e=>e.scrollWidth<=e.clientWidth+1&&(b=>b.left>=-1&&b.right<=innerWidth+1&&b.bottom<=innerHeight+1)(e.getBoundingClientRect()))"), ('オプション', w, h); shot(f'option_{w}x{h}'); p.tap('.close'); shot(f'title_{w}x{h}'); p.tap('#t-go')
    view(390, 664); menu('set'); p.locator('#mpane button', has_text='タイトルへ').tap(); p.tap('#t-opt'); p.tap('#view-wide'); assert not isTall() and get()['opt']['view'] == 'wide'; shot('rot'); p.tap('#view-tall'); view(844, 390); assert isTall(); p.reload(); p.wait_for_timeout(400); assert isTall() and get()['opt']['view'] == 'tall'; p.tap('#t-opt'); p.tap('#view-auto'); assert not isTall(); p.tap('.close'); p.tap('#t-go'); assert p.is_visible('#home'); SIZES = LAND
    assert not errs, errs; print('RESULT: OK'); b.close()
