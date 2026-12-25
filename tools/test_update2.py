"""大型アップデートの画面テスト:  python3 tools/test_update2.py [画像の保存先] [--only 名前]
土台・新しいロボ・ガチャ・5章・音・塗装などを、項目ごとに確かめる。テスト版の形でビルドして使う"""
import json, sys, shutil, subprocess, tempfile, datetime
from pathlib import Path
from playwright.sync_api import sync_playwright
R = Path(__file__).resolve().parent.parent
only = sys.argv[sys.argv.index('--only') + 1] if '--only' in sys.argv else ''
args = [a for a in sys.argv[1:] if a not in ('--only', only)]; out = Path(args[0]) if args else None
KEY, SLOTS = 'tsugihagi-dev-v1', ('head', 'armR', 'armL', 'body', 'legs')
PAGE = R / '_test_update2.html'; TESTS = []


def test(f): TESTS.append(f); return f


def item(u, p, q='plain', t=0, f=0, n=None, **k): return {'u': u, 'p': p, 'q': q, 't': t, 'f': f, 'n': n or {}, **k}


def robo(series, t=0, **k):
    ser = series if isinstance(series, (list, tuple)) else [series] * 5
    return {'v': 3, 'screws': 9000, 'nid': 999, 'items': [item(i + 1, f'{s}_0{n}', t=t) for i, (s, n) in enumerate(zip(SLOTS, ser))], 'equip': {s: i + 1 for i, s in enumerate(SLOTS)}, 'book': {}, 'kai': {},
            'seen': {'all': 1}, 'talk': {'all': 1}, 'kills': {str(i): 4 for i in range(1, k.get('cleared', 0) + 1)}, 'picked': {}, 'cleared': 0, 'rl': 60, 'xp': 0, 'start': 0, 'story': {'1': 1, '2': 1, '3': 1, '4': 1}, **k}


class Game:
    """1つの画面。ev でゲームの中の値を読む"""
    def __init__(s, b, save=None, tall=False, open=None, extra=None, date=None):
        s.c = b.new_context(viewport={'width': 390, 'height': 844} if tall else {'width': 844, 'height': 390}, device_scale_factor=1.5, has_touch=True, is_mobile=True)
        s.p = p = s.c.new_page(); s.errs = []; p.on('pageerror', lambda e: s.errs.append(str(e) + (e.stack or '')[:500]))
        if date: p.clock.install(time=date)
        s.fast = bool(date); p.goto(PAGE.as_uri()); p.evaluate('()=>localStorage.clear()')
        for k, v in {**({KEY: json.dumps(save)} if save else {}), **({'tsugihagi-dev-open': json.dumps({k: True for k in open})} if open else {}), **(extra or {})}.items(): p.evaluate('([k,v])=>localStorage.setItem(k,v)', [k, v])
        for _ in range(4):  # テスト用ブラウザでは、まれに保存が反映される前に読み込みが終わる
            s.reload()
            if not save or not s.ev('fresh'): break

    def reload(s): s.p.reload(); s.wait(500)
    def wait(s, ms): s.p.clock.run_for(ms) if s.fast else s.p.wait_for_timeout(ms)
    def ev(s, js): return s.p.evaluate('s=>window.__ev(s)', js)
    def home(s): s.p.tap('#t-go'); s.wait(250)
    def tap(s, q, ms=120): s.p.tap(q); s.wait(ms)
    def shot(s, n):
        if out: s.p.screenshot(path=str(out / f'{n}.png'))
    def saved(s): return json.loads(s.p.evaluate('k=>localStorage.getItem(k)', KEY))
    def close(s): s.c.close(); assert not s.errs, s.errs


@test
def base_open(b):
    """作りかけの機能は、オフのとき出ない。テスト版の設定で切り替わる"""
    g = Game(b, robo(3, cleared=20)); assert g.ev("Object.values(OPEN).some(v=>v)") is False; assert g.ev('bookAll') == 1050 and g.ev('serOn.length') == 30; g.home()
    g.ev("openMenu('set')"); g.shot('w1_set'); g.p.tap('#open-gacha'); g.p.wait_for_timeout(700); assert g.ev('OPEN.gacha') is True and g.ev('OPEN.moon') is False; g.close()


@test
def base_backup(b):
    """日付のちがう控えが3つまで残り、選んで戻せる。いっぱいのときは古い控えから減らす"""
    g = Game(b, robo(3, cleared=3), date=datetime.datetime(2026, 3, 1, 9))
    keys = lambda: g.ev("backups().map(x=>x.day)"); assert keys() == ['2026-03-01'], keys()
    for d in range(2, 6):
        g.p.clock.set_system_time(datetime.datetime(2026, 3, d, 9)); g.ev(f'S.screws={d * 100};save()'); g.reload()
    assert keys() == ['2026-03-05', '2026-03-04', '2026-03-03'], keys()
    g.home(); g.ev("openMenu('save')"); g.wait(100); g.shot('w1_save'); assert g.p.locator('.bak').count() == 3; g.p.locator('.bak').nth(2).tap(); g.wait(80); g.shot('w1_save_ask'); g.tap('#bak-go'); assert g.ev('S.screws') == 300 and g.saved()['screws'] == 300
    # 保存領域がいっぱい
    g.ev("(()=>{let n=1<<20;for(let i=0;n>8;){try{localStorage.setItem('fill'+i,'x'.repeat(n));i++}catch(e){n>>=1}}})()"); g.ev("S.names[0]='あ'.repeat(700);S.screws=777;save()"); assert g.saved()['screws'] == 777 and len(keys()) < 3, keys(); g.close()


@test
def base_expask(b):
    """書き出しのおすすめは、7日たったら1日1回だけ"""
    g = Game(b, robo(3, cleared=3), date=datetime.datetime(2026, 3, 1, 9)); g.home(); assert not g.p.is_visible('#modal')
    g.p.clock.set_system_time(datetime.datetime(2026, 3, 7, 9)); g.ev('openHome()'); assert not g.p.is_visible('#modal'); g.p.clock.set_system_time(datetime.datetime(2026, 3, 8, 10)); g.ev('openHome()'); assert g.p.is_visible('#exp-go'); g.shot('w1_expask')
    g.ev('closeModal();openHome()'); assert not g.p.is_visible('#modal'); g.p.clock.set_system_time(datetime.datetime(2026, 3, 9, 10)); g.ev('openHome()'); g.tap('#exp-go'); g.tap('#save-copy'); g.ev('openHome()'); assert not g.p.is_visible('#modal'); g.close()


@test
def base_stow(b):
    """閉じている機能のパーツは消さずによけ、開くと戻る"""
    if not Game_has(b, 'armR_035'): return
    s = robo(3, cleared=6); s['items'].append(item(50, 'armR_035', t=2)); s['equip']['armR'] = 50; g = Game(b, s); assert g.ev("S.items.some(x=>x.p==='armR_035')") is False and g.ev('S.away.length') == 1 and g.ev("worn('armR').p") == 'armR_03'
    g.home(); t = g.ev('exportSave()'); g.ev(f"importSave('{t}').save.away.length") == 1; g.p.evaluate("()=>localStorage.setItem('tsugihagi-dev-open','{\"gacha\":true}')"); g.ev('save()'); g.reload(); assert g.ev("S.items.filter(x=>x.p==='armR_035'&&x.t===2).length") == 1 and g.ev('S.away.length') == 0; g.close()


def Game_has(b, pid): g = Game(b); r = g.ev(f"!!PARTS['{pid}']"); g.close(); return r


@test
def base_filter(b):
    """絞りこみ。1つの部位に300個あっても、選ぶたびに重くならない"""
    s = robo(3, cleared=20); qs = ['plain', 'hasty', 'heavy']; s['items'] += [item(100 + i, f'armR_0{i % 20 + 1}', q='plain', t=i % 6 if i % 6 < 5 else 0) for i in range(300)]
    for tall in (False, True):
        n = 'tall' if tall else 'wide'; g = Game(b, s, tall=tall); g.home(); g.tap('#togarage', 500); g.tap('#slots [data-s=armR]', 400); g.shot(f'w1_gar_{n}')
        ms = g.ev("(()=>{const t=performance.now();for(let i=0;i<5;i++){gSel=S.items[20+i].u;drawGarage()}return (performance.now()-t)/5})()"); assert ms < 120, ms
        g.tap('#filter'); g.shot(f'w1_fil_{n}'); g.tap('[data-k=type][data-v=射撃]'); g.tap('[data-k=t][data-v="2"]'); g.tap('#fil-go', 300); assert g.ev("filOn()") == 2 and g.ev("[...document.querySelectorAll('#plist .pc')].every(b=>{const x=itemOf(S,+b.dataset.u);return PARTS[x.p].type==='射撃'&&x.t===2})"); g.shot(f'w1_fil2_{n}')
        g.tap('#more'); g.p.locator('#fav').scroll_into_view_if_needed(); g.tap('#fav'); g.shot(f'w1_fav_{n}'); g.ev('closeModal()'); g.tap('#filter'); g.tap('#fil-clear'); g.tap('[data-k=fav]'); g.tap('#fil-go', 300); assert g.p.locator('#plist .pc').count() == 1; assert g.ev("importSave(exportSave()).save.items.filter(x=>x.h).length") == 1; g.close()


@test
def base_wish(b):
    """ほしい部位の印と、AUTOの狙い"""
    s = robo(3, t=5, cleared=5); s['items'] += [item(60, 'armR_01', t=5), item(61, 'body_01', t=2), item(62, 'legs_01'), item(63, 'head_01', t=1)]; s['kills']['1'] = 9
    for tall in (False, True):
        g = Game(b, s, tall=tall); g.home(); g.ev("startBattle(1,true)"); g.wait(1800); m = g.ev("[...document.querySelectorAll('.tg')].map(b=>b.querySelector('em')?b.querySelector('em').textContent:'')"); assert m == ['★1', '', '未', '★2', '★0'], m; g.shot('w1_wish_' + ('tall' if tall else 'wide'))
        assert g.ev('JSON.stringify(wishPlan())') == '["armL"]' and g.ev('S.opt.wish') is False; g.ev('S.opt.wish=true;S.opt.auto=true'); g.p.wait_for_function("()=>window.__ev('B.turns>0||B.state===\"win\"')"); assert g.ev("B.target.p") == 'armL'; g.close()


@test
def base_art(b):
    """まだ読めていない絵は、必要になったときに先に読む。全部の絵がそろう"""
    g = Game(b, robo(3, cleared=2)); g.home(); assert g.ev("artTier('head_03')") == 0 and g.ev("artTier('bg_3')") == 0 and g.ev("artTier('bg_1')") == 1 and g.ev("artTier('bg_18')") == 2
    g.wait(4000); assert g.ev("Object.keys(ART).every(k=>IMG[k])"); g.close()


if __name__ == '__main__':
    tmp = Path(tempfile.mkdtemp()) / 'i.html'; subprocess.run([sys.executable, str(R / 'tools/build.py'), str(tmp), '--variant', 'dev'], check=True, stdout=subprocess.DEVNULL)
    PAGE.write_text(tmp.read_text(encoding='utf-8').replace('const CALM = matchMedia', 'window.__ev=s=>eval(s);const CALM = matchMedia', 1), encoding='utf-8'); bad = 0
    if out: out.mkdir(parents=True, exist_ok=True)
    try:
        with sync_playwright() as pw:
            exe = shutil.which('google-chrome'); b = pw.chromium.launch(executable_path=exe) if exe else pw.chromium.launch()
            for f in TESTS:
                if only and only not in f.__name__: continue
                try: f(b); print('ok  ', f.__name__)
                except Exception as e: bad += 1; print('FAIL', f.__name__, type(e).__name__, str(e)[:600])
            b.close()
    finally: PAGE.unlink(missing_ok=True)
    print('RESULT', 'NG' if bad else 'OK'); sys.exit(bool(bad))
