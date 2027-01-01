"""大型アップデートの画面テスト:  python3 tools/test_update2.py [画像の保存先] [--only 名前]
土台・新しいロボ・ガチャ・5章・音・塗装などを、項目ごとに確かめる。テスト版の形でビルドして使う"""
import json, sys, shutil, subprocess, tempfile, datetime, traceback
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
    def __init__(s, b, save=None, tall=False, open=None, extra=None, date=None, calm=False):
        s.c = b.new_context(viewport={'width': 390, 'height': 844} if tall else {'width': 844, 'height': 390}, device_scale_factor=1.5, has_touch=True, is_mobile=True, reduced_motion='reduce' if calm else 'no-preference')
        s.p = p = s.c.new_page(); s.errs = []; p.on('pageerror', lambda e: s.errs.append(str(e) + (e.stack or '')[:500]))
        if save: save = {'drill': {'at': 0, 'ok': {}, 'end': 'old', 'said': 1}, **save}   # 練習場のお知らせは、もう見た
        if date: p.clock.install(time=date)
        elif save and open: save = {**CLR, **save, **({'goldGot': {**CLR['goldGot'], 'st': 20}} if 'goldGot' not in save else {})}   # 贈り物の画面を出さない
        s.fast = bool(date); p.goto(PAGE.as_uri()); p.evaluate('()=>localStorage.clear()')
        for k, v in {**({KEY: json.dumps(save)} if save else {}), **({'tsugihagi-dev-open': json.dumps({k: k in (open or ()) for k in ('gacha', 'week', 'moon')})}), **(extra or {})}.items(): p.evaluate('([k,v])=>localStorage.setItem(k,v)', [k, v])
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
    g = Game(b, robo(3, cleared=20)); assert g.ev("['gacha','week','moon'].some(k=>OPEN[k])") is False; assert g.ev('bookAll') == 1050 and g.ev('serOn.length') == 30; g.home()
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
        assert g.ev('JSON.stringify(wishPlan())') == '["armL"]' and g.ev('S.opt.wish') == 0; g.ev('S.opt.wish=true;S.opt.auto=true'); g.p.wait_for_function("()=>window.__ev('B.turns>0||B.state===\"win\"')"); assert g.ev("B.target.p") == 'armL'; g.close()


@test
def auto_all(b):
    """AUTOの狙い：どうたい優先・4か所→どうたい・ほしい部位。戦いの途中でも変えられる"""
    s = robo(3, t=5, cleared=5); s['kills']['1'] = 9
    for w, h in ((360, 640), (390, 844), (667, 375), (844, 390)):
        g = Game(b, s, tall=h > w); g.p.set_viewport_size({'width': w, 'height': h}); g.home(); g.ev("startBattle(1,true)"); g.wait(1800); assert g.ev('autoPlan().length') == 0
        g.ev('openPause()') if g.ev("typeof openPause") == 'function' else g.tap('#pause', 300); g.p.locator('button', has_text='オプション').locator('visible=true').first.tap(); g.wait(200); g.p.locator('#wish-2').scroll_into_view_if_needed(); g.tap('#wish-2', 150); g.shot(f'aa_{w}')
        assert g.saved()['opt']['wish'] == 2 and '4' not in g.p.inner_text('#wish-0') and 'あたま' in g.p.inner_text('.popt') and g.ev("[...document.querySelectorAll('[id^=wish-]')].every(e=>e.scrollWidth<=e.clientWidth+1&&e.offsetHeight>=36&&(()=>{const r=document.createRange();r.selectNodeContents(e);return r.getClientRects().length===1})())")
        assert g.ev('autoPlan().join()') == 'head,armR,armL,legs'; g.ev("V.plan='legs'"); assert g.ev('autoPlan()[0]') == 'legs'; g.ev("V.plan='body'"); assert g.ev('autoPlan().length') == 0; g.ev("V.plan=''"); g.close()
    g = Game(b, {**s, 'opt': {'auto': True, 'speed': 2, 'wish': 2}}, tall=True); g.home(); g.ev("startBattle(1,true);B.foes[0].max.body=B.foes[0].hp.body=99999"); g.p.wait_for_function("()=>window.__ev('B.broken().length===4&&B.target.p===\"body\"')", timeout=90000); g.close()


@test
def base_art(b):
    """まだ読めていない絵は、必要になったときに先に読む。全部の絵がそろう"""
    g = Game(b, robo(3, cleared=2)); g.home(); assert g.ev("artTier('head_03')") == 0 and g.ev("artTier('bg_3')") == 0 and g.ev("artTier('bg_1')") == 1 and g.ev("artTier('bg_18')") == 2
    g.wait(4000); assert g.ev("Object.keys(ART).every(k=>/^cut_/.test(k)||IMG[k])")
    # 必殺の絵は、いまの相手と自分の分だけ。ほかのステージに入ると、そのボスの分を読む
    has = "Object.keys(ART).filter(k=>/^cut_/.test(k)&&Reflect.has(IMG,k)).join()"; assert g.ev(has) == 'cut_3', g.ev(has)
    g.ev("startBattle(1,true)"); g.wait(1200); assert g.ev(has).split(',') in (['cut_1', 'cut_3'], ['cut_3', 'cut_1']), g.ev(has); g.close()


ALL = ('gacha', 'week', 'moon')


@test
def robot_borrow(b):
    """24体は、絵がないあいだ、いまのロボの絵に色を付けて出す。名前は重ならない"""
    g = Game(b, robo(35, cleared=20), open=ALL); g.home(); g.wait(2500); assert g.ev('bookAll') == 1890 and g.ev('serOn.length') == 54 and g.ev('SERIES.length') == 54 and g.ev('ROBO5.length') == 24
    assert g.ev("new Set(Object.values(PARTS).map(p=>p.name)).size") == 270; assert g.ev("Object.keys(BORROW).every(n=>SLOTS.every(s=>IMG[s+'_0'+n]))"); g.shot('w2_home')
    g.ev("(()=>{const cv=document.createElement('canvas');cv.width=1500;cv.height=1000;const c=cv.getContext('2d');c.fillStyle='#c9b48a';c.fillRect(0,0,1500,1000);for(let i=0;i<24;i++)drawRobot(c,70+i%8*185,310+Math.floor(i/8)*325,1.5*fitS(serAll(30+i)),serAll(30+i),{t:0});cv.id='sheet';cv.style.cssText='position:fixed;left:0;top:0;width:844px;height:390px;object-fit:contain;z-index:99';document.body.append(cv)})()"); g.shot('w2_sheet'); g.close()


@test
def robot_battle(b):
    """新しい遊び方の、たまり具合が戦闘中に出る。どの組み合わせでも絵と計算が止まらない"""
    for n in range(30, 54):
        g = Game(b, robo(n, cleared=20), open=ALL, tall=n % 2 == 1); g.home(); g.ev("startBattle(3,true);S.opt.speed=1"); g.p.wait_for_function("()=>window.__ev('B&&B.state===\"command\"&&V.hold<=0&&V.walk<=0')", timeout=15000)
        for a in ('armR', 'armL', 'armR'):
            g.ev(f"doCommand('{a}')"); g.p.wait_for_function("()=>window.__ev('!B||B.state===\"win\"||B.state===\"lose\"||(B.state===\"command\"&&V.hold<=0)')", timeout=20000)
        g.wait(150)
        if n in (35, 36, 38, 43, 45, 50): g.shot(f'w2_bt_{n}')
        g.close()


@test
def robot_garage(b):
    for tall in (False, True):
        g = Game(b, robo([34, 38, 49, 52, 44], t=3, cleared=20), open=ALL, tall=tall); g.home(); g.tap('#togarage', 500); g.shot('w2_gar_' + ('tall' if tall else 'wide')); g.tap('#slots [data-s=body]', 200); g.tap('#more'); g.shot('w2_part_' + ('tall' if tall else 'wide')); g.close()
    g = Game(b, robo(3, cleared=20)); g.home(); t = g.ev("JSON.stringify(NOTE.find(n=>n.id==='arts').more())"); assert '低重力弾' not in t and '星くず' in t; g.close()


CLR = {'goldGot': {'hut': 1, 'st': 20, 'book': 0, 'tower': 0}, 'daily': {'last': '2099-01-01', 'n': 3, 'day': '2099-01-01', 'goals': [{'k': 'boss', 'v': 1}, {'k': 'tune', 'v': 0}, {'k': 'tower', 'v': 5}], 're': '', 'week': ''}}   # 贈り物も目標も、もう済んでいるセーブ


@test
def gacha_gift(b):
    """先まで遊んでいる人に、1回だけ金のネジをまとめて渡す。ログインボーナスは、進んだ日だけ"""
    for tall in (False, True):
        g = Game(b, robo(3, cleared=12), tall=tall, open=ALL, date=datetime.datetime(2026, 3, 1, 9)); g.home(); assert g.p.is_visible('#gift-ok'); assert g.saved()['gold'] == 30 + 36 + 2; g.shot('w3_gift_' + ('tall' if tall else 'wide')); g.tap('#gift-ok'); assert not g.p.is_visible('#modal') and g.p.is_visible('#daily'); g.shot('w3_home_' + ('tall' if tall else 'wide'))
        g.ev('openHome()'); assert not g.p.is_visible('#modal'); g.p.clock.set_system_time(datetime.datetime(2026, 2, 27, 9)); g.ev('openHome()'); assert not g.p.is_visible('#modal') and g.saved()['gold'] == 68
        g.p.clock.set_system_time(datetime.datetime(2026, 3, 12, 9)); g.ev('openHome()'); assert 'おかえり' in g.p.inner_text('#mbox') and g.saved()['gold'] == 70; g.tap('#gift-ok'); g.tap('#daily'); g.shot('w3_daily_' + ('tall' if tall else 'wide')); assert g.p.locator('.goals>div').count() == 3; g.p.locator('.goals .re').first.tap(); g.wait(60); assert g.p.locator('.goals .re').count() == 0; g.close()


@test
def gacha_play(b):
    """まわす：結果は演出の前に保存。とばせる。付けられる。途中で閉じても残る"""
    for tall in (False, True):
        n = 'tall' if tall else 'wide'; s = {**robo(3), 'cleared': 20, **CLR, 'gold': 100, 'gacha': {'box': 'cook', 'plan': {'cook': 28}, 'miss': 9, 'big': 0}}; g = Game(b, s, tall=tall, open=ALL); g.home(); g.wait(1200); g.tap('#totown', 700); g.shot(f'w3_town_{n}'); g.tap('.lot[data-k=gacha]', 900); g.shot(f'w3_hut_{n}')
        assert g.p.evaluate("(()=>{const p=document.querySelector('#gpanel');return p.scrollHeight<=p.clientHeight+1&&[...p.querySelectorAll('button')].every(b=>b.scrollWidth<=b.clientWidth+1)})()"), 'はみ出し'
        g.tap('#g-odds'); assert '30.2%' in g.p.inner_text('#mbox') and '8.3%' in g.p.inner_text('#mbox'); g.shot(f'w3_odds_{n}'); g.ev('closeModal()'); g.p.tap('#g-one'); q = g.saved(); assert q['gold'] == 97 and len(q['items']) == 6 and q['gacha']['plan']['cook'] == 29 and q['gacha']['miss'] == 0
        g.wait(500); g.shot(f'w3_p0_{n}'); g.wait(900); g.shot(f'w3_p1_{n}'); g.p.wait_for_selector('#g-equip', timeout=9000); g.wait(400); g.shot(f'w3_p3_{n}'); g.tap('#g-equip', 700); g.shot(f'w3_p4_{n}'); u = q['items'][-1]['u']; assert u in g.saved()['equip'].values(); g.p.locator('#gshow button', has_text='もどる').tap(); g.wait(200)
        g.p.tap('#g-ten'); assert g.saved()['gold'] == 67 and len(g.saved()['items']) == 16; g.wait(1600); g.shot(f'w3_ten_{n}'); g.p.wait_for_function("()=>window.__ev('GS.play&&GS.play.ph>=2')")
        for _ in range(40):
            if g.p.is_visible('#g-done'): break
            g.p.tap('#g-next') if g.p.is_visible('#g-next') else g.p.tap('#gacv', position={'x': 20, 'y': 200}); g.wait(80)
        g.shot(f'w3_sum_{n}'); assert g.p.locator('.gsum>div').count() == 10; g.tap('#g-done', 200); g.tap('#g-plan'); g.shot(f'w3_trade_{n}'); g.p.locator('.trade button').nth(2).tap(); g.p.locator('.trade button').nth(2).tap(); g.p.wait_for_selector('#g-equip'); assert g.saved()['gacha']['plan']['cook'] == 9; g.p.tap('#g-next'); g.wait(200)
        g.tap('.gtabs [data-k=junk]', 300); g.shot(f'w3_junk_{n}'); g.p.tap('#g-ten'); g.p.reload(); g.p.wait_for_timeout(500); assert len(g.saved()['items']) == 27 and g.saved()['gacha']['junk'] == 10; g.close()


@test
def gacha_ride(b):
    """ためし乗り。終わっても、装備もネジも記録も変わらない"""
    s = {**robo(3), 'cleared': 20, **CLR, 'gold': 5}; g = Game(b, s, open=ALL); g.home(); g.ev("openHut('gold')"); g.wait(500); g.p.locator('.gthree button').nth(1).tap(); g.wait(500); g.shot('w3_robo'); g.tap('#g-ride', 2600); g.shot('w3_ride'); assert g.ev('seriesOf().body') == 36 and g.ev("PARTS[B.robo.armR.it.p].series") == 36; before = g.saved()
    g.ev("B.foes[0].hp.body=1;S.opt.auto=true"); g.p.wait_for_selector('#resbox h2', timeout=30000); g.shot('w3_ride_end'); q = g.saved(); assert all(q[k] == before[k] for k in ('items', 'equip', 'screws', 'kills', 'gold', 'xp')); g.p.locator('#resbox button', has_text='ガチャ小屋へ').tap(); g.wait(200); assert g.ev('seriesOf().body') == 3; g.close()


@test
def face(b):
    """表情：まばたき（止まった絵では目を開けておく）、攻撃を受けたときの痛がる顔、ガードでは変えない"""
    for tall in (True, False):
        g = Game(b, {**robo(35, cleared=25), **CLR, 'rl': 60}, tall=tall, open=ALL); g.home(); ns = g.ev("Object.keys(ART).filter(k=>/^face_/.test(k)).map(k=>+k.slice(5))")
        assert sorted(ns) == [n for n in range(54) if not 24 <= n <= 29]; assert not g.ev("[0,1,1.2].some(t=>Object.keys(PAL).some(n=>blinks(+n,t)))") and g.ev("[3,9,20,21,22,23,35,53].every(n=>{let k=0;for(let t=0;t<38;t+=.05)k+=blinks(n,t);return k>=20&&k<=40})")
        g.ev("enter({stage:3,direct:true,def:areaDef({st:3,hard:false,a:areasOf(3)})});V.walk=0;S.opt.auto=false"); g.wait(3500); [g.wait(300) for _ in range(20) if not g.ev("[35,3].every(n=>IMG['head_0'+n]&&IMG['face_0'+n])")]
        assert g.ev("faceId('head_035',1)") == 'head_035_f1' and g.ev("faceId('head_024',1)") == 'head_024'
        assert g.ev("[0,1].every(k=>[35,3].every(n=>{const v=IMG[faceId('head_0'+n,k)],h=IMG['head_0'+n];return v instanceof HTMLCanvasElement&&v.width===h.width&&v.height===h.height}))")
        g.ev("hurtFx({p:'body',d:30,guard:true},'punch')"); assert not (g.ev("V.me.ow||0") > 0); g.ev("V.stop=0;hurtFx({p:'body',d:30},'punch');hitFx({i:0,p:'body',d:30,aff:1},false,'punch')"); assert g.ev("V.me.ow") > 0 and g.ev("V.foes[0].ow") > 0; g.wait(120); g.shot(f'face_{tall}'); g.wait(1500); assert g.ev("V.me.ow<=0&&V.foes[0].ow<=0"); g.close()


@test
def pause_opt(b):
    """一時停止のオプション：開いている間は時間が止まったまま。音・向き・見やすさを変えられ、閉じると一時停止にもどる"""
    for w, h in ((360, 640), (390, 844), (667, 375), (844, 390)):
        g = Game(b, {**robo(3, cleared=12), **CLR, 'rl': 45}, tall=h > w, open=ALL); g.p.set_viewport_size({'width': w, 'height': h}); g.wait(300); g.home(); g.ev("startBattle(4,true)"); g.wait(2500); g.tap('#quit', 200); g.shot(f'pause_{w}'); t = g.ev('B.time')
        fit = "(()=>{const f=$('game').getBoundingClientRect(),b=document.querySelector('.mbody');return b.scrollWidth<=b.clientWidth+1&&[...document.querySelectorAll('#mbox>button,#mbox .opts button')].filter(e=>!e.closest('.popt')).every(e=>{const r=e.getBoundingClientRect();return r.bottom<=f.bottom+1&&r.right<=f.right+1})})()"
        assert g.ev(fit), (w, '一時停止'); g.tap('#pause-opt', 200); g.shot(f'pause_opt_{w}'); assert g.ev(fit), (w, 'オプション'); g.tap('#vol-bgm-2', 100); g.tap('#opt-vib', 100); o = g.saved()['opt']; assert o['bgm'] == 2 and o['vib'] is False
        g.ev("$('view-" + ('wide' if h > w else 'tall') + "').click()"); g.wait(500); g.shot(f'pause_turn_{w}'); assert g.ev("[B.time,$('modal').hidden,screen]") == [t, False, 'battle']; g.ev("$('view-auto').click()"); g.wait(400)
        g.tap('#popt-back', 200); assert g.p.is_visible('#quit-go') and g.ev('B.time') == t; g.tap('#pause-opt', 200); g.ev("document.querySelector('#mbox .close').click()"); g.wait(200); assert g.p.is_visible('#quit-go'); g.ev("closeModal()"); g.wait(200); assert g.ev("$('modal').hidden&&screen==='battle'"); g.close()


@test
def requirk(b):
    """クセのつけ直し：くわしくと調整から開ける。候補は閉じても残る。いまのまま・このクセにするが効く。セーブと書き出しで消えない"""
    for w, h in ((360, 640), (390, 844), (667, 375), (844, 390)):
        g = Game(b, {**robo(3, cleared=12), **CLR, 'rl': 45, 'screws': 180}, tall=h > w, open=ALL); g.p.set_viewport_size({'width': w, 'height': h}); g.wait(300); g.home(); g.ev("openGarage('armR')"); g.wait(500)
        g.ev("openPart(itemOf(S,gSel))"); g.wait(200); g.shot(f'rq_part_{w}'); g.ev("$('requirk').click()"); g.wait(200); g.shot(f'rq_0_{w}'); q0 = g.ev("itemOf(S,gSel).q")
        g.ev("$('rq-go').click()"); g.wait(200); g.shot(f'rq_1_{w}'); j = g.ev("itemOf(S,gSel).j.q"); assert j != q0 and g.saved()['screws'] == 130 and g.ev("itemOf(S,gSel).q") == q0
        assert g.ev("(()=>{const b=document.querySelector('.mbody');return b.scrollWidth<=b.clientWidth+1&&[...b.querySelectorAll('.opts button,#rq-go')].every(e=>e.scrollWidth<=e.clientWidth+1)})()"), w
        g.ev('closeModal()'); g.wait(200); g.ev("openTune(itemOf(S,gSel))"); g.wait(200); g.shot(f'rq_tune_{w}'); assert '候補あり' in g.p.inner_text('#requirk'); g.ev("$('requirk').click()"); g.ev("$('rq-yes').click()"); g.wait(150); assert g.ev("itemOf(S,gSel).q") == j and not g.p.locator('#rq-yes').count()
        g.ev("$('rq-go').click()"); k = g.ev("itemOf(S,gSel).j.q"); assert k != j; g.ev("$('rq-no').click()"); assert g.ev("itemOf(S,gSel).q") == j and g.saved()['screws'] == 65; g.ev("S.screws=3;openQuirk(itemOf(S,gSel))"); assert g.p.is_disabled('#rq-go') and 'たりない' in g.p.inner_text('#modal')
        c = g.ev("rerollCost(S,itemOf(S,gSel))"); code = g.ev('exportSave()'); g.ev("closeModal()"); g.ev(f"S=importSave('{code}').save;save()"); assert g.ev("(()=>{const x=itemOf(S,S.equip.armR);return [x.q,x.z,rerollCost(S,x)]})()") == [j, 2, c]; g.close()


@test
def road(b):
    """通しの得：出撃の画面でくらべられる。金のザコ・クセのもと・通しのごほうび（選ぶまで残る）・クセを選ぶ。直行とセーブの書き出しも"""
    K = "S.kills={1:9,2:9,3:9,8:4};S.picked={};S.cleared=12"
    for w, h in ((360, 640), (390, 844), (667, 375), (844, 390)):
        g = Game(b, {**CLR, **robo(3, cleared=12), 'rl': 45, 'screws': 900}, tall=h > w, open=ALL); g.p.set_viewport_size({'width': w, 'height': h}); g.wait(300); g.home(); g.ev(K); fit = lambda q: g.ev(f"(()=>{{const e=document.querySelector('{q}');return e.scrollWidth<=e.clientWidth+1&&e.scrollHeight<=e.clientHeight+1}})()")
        g.ev('openStages(8)'); g.wait(300); g.shot(f'rd_stage_{w}'); t = g.p.inner_text('#card .roads'); assert ('出撃だけ：宝箱・クセのもと・金のザコ' in t) == (h > w) and '46' in t and '230〜' in t, t
        assert g.ev("(()=>{const r=q=>document.querySelector(q).getBoundingClientRect(),a=r('#card .roads'),b=r('#card .btns'),c=r('#card .own');return a.bottom<=b.top+1&&a.top>=c.bottom-1&&b.bottom<=r('#card').bottom})()"), w; assert fit('#card .roads'), w
        g.p.click('#card .roads'); g.wait(150); g.shot(f'rd_info_{w}'); assert '通しのごほうび' in g.p.inner_text('#modal'); g.ev('closeModal()')
        g.ev('openStages(7)'); assert not g.p.locator('#card .roads').count()
        # 金のザコ：ネジと、3エリアごとにクセのもと
        g.ev("startBattle(8,false)"); assert g.ev('S.trip.g') is not None; g.ev("S.trip.g=0;S.moP=2;startArea();V.walk=0;V.hold=0"); g.wait(500); g.shot(f'rd_gold_{w}'); assert g.ev("B.foes.map(f=>!!f.gold).join()") == 'false,true' and '金の' in g.p.inner_text('#battle'); assert g.ev("B.foes[1].max.body===B.def.mob2.hp||B.foes[1].max.body===B.def.mob.hp")
        n = g.ev('S.screws'); g.ev("B.state='win';finish(true)"); g.wait(300); g.shot(f'rd_area_{w}'); t = g.p.inner_text('#resbox'); assert '金のザコ：ネジ ＋92' in t and 'クセのもと ＋1' in t and 'クセのもと 1個（次まで あと3エリア）' in t, t
        assert g.ev('S.screws') == n + round(115 * .25) + 92 and g.ev("[S.mo,S.moP,'g' in S.trip].join()") == '1,0,false'
        # ボス：壊した部位から1つ選ぶ。ホームへもどっても残る
        g.ev("S.trip.a=areasOf(8);S.trip.route='boss';startArea();V.walk=0;B.foes[0].hp.armR=0;B.foes[0].hp.head=0;B.foes[0].hp.body=0;B.state='win';finish(true)"); g.wait(600); g.ev("stealEnd()"); g.wait(300); g.shot(f'rd_win_{w}'); assert g.saved()['road']['p'] == ['head_08', 'armR_08'], g.saved().get('road'); assert 'あと2個もらう' in g.p.inner_text('#resbox') and g.ev("[...document.querySelectorAll('#resbox .btns button')].every(e=>e.scrollWidth<=e.clientWidth+1)")
        code = g.ev('exportSave()'); g.ev(f"S=importSave('{code}').save;save();openHome()"); g.wait(200); g.shot(f'rd_pick_{w}'); assert g.p.locator('#roadpick button').count() == 2 and g.ev('S.mo') == 1
        m = g.ev("S.items.length"); g.ev("document.querySelectorAll('#roadpick button')[1].click()"); g.wait(200); g.shot(f'rd_got_{w}'); assert g.ev("S.items.length") == m + 2 and g.ev("S.items.slice(-2).map(x=>x.p).join()") == 'armR_08,armR_08' and 'road' not in g.saved(); g.ev("$('res-home').click()"); g.wait(200); assert not g.p.locator('#roadpick').is_visible()
        # 直行では、どれもない
        g.ev("S.trip=null;startBattle(8,true);V.walk=0;B.foes[0].hp.body=0;B.state='win';finish(true)"); g.wait(300); assert 'road' not in g.saved() and g.ev('S.moP') == 0
        # クセのもとで、クセを選ぶ
        g.ev("S.mo=3;openGarage('armR');openQuirk(itemOf(S,gSel))"); g.wait(200); assert not g.p.locator('#rq-list button').count() and 'いま3個' in g.p.inner_text('#modal'); g.ev("closeModal();S.mo=5;openQuirk(itemOf(S,gSel))"); g.wait(200); g.shot(f'rd_wish0_{w}')
        q = g.ev("document.querySelector('#rq-list button').dataset.q"); g.ev("document.querySelector('#rq-list button').click()"); g.wait(150); g.ev("document.querySelector('.rq-wish').scrollIntoView({block:'center'})"); g.shot(f'rd_wish1_{w}'); assert fit('.rq-wish') and g.ev("(()=>{const b=document.querySelector('.mbody');return b.scrollWidth<=b.clientWidth+1})()"), w
        g.ev("document.querySelector('.rq-wish').click()"); assert g.ev('[itemOf(S,gSel).q,S.mo].join()') == q + ',1' and q in g.ev("S.book[itemOf(S,gSel).p]"); g.ev("S.screws=900;S.mo=9;$('rq-go').click()"); assert not g.p.locator('#rq-list button').count() and '先に' in g.p.inner_text('#modal'); g.close()
    # 改：2つのうち、どちらと入れかえるかを選ぶ
    g = Game(b, {**CLR, **robo(3, cleared=12), 'rl': 45}, open=ALL); g.home(); g.ev("S.mo=8;{const x=itemOf(S,S.equip.armR);x.k=1;x.q='tough';x.r='light'};openGarage('armR');openQuirk(itemOf(S,S.equip.armR));document.querySelector('#rq-list [data-q=neat]').click()"); g.wait(150); g.shot('rd_kai'); assert g.p.locator('.rq-wish').count() == 2; g.ev("document.querySelectorAll('.rq-wish')[1].click()"); assert g.ev("(()=>{const x=itemOf(S,S.equip.armR);return [x.q,x.r,S.mo].join()})()") == 'tough,neat,4'; g.close()


@test
def untune(b):
    """強化：★5は15回まで。上限でも窓が開き、2回押すとやり直せる。ほかを押すと取り消し。小さい画面でもはみ出さない"""
    for w, h in ((360, 640), (390, 844), (667, 375), (844, 390)):
        sv = {**robo(3, t=5, cleared=20), **CLR, 'rl': 80, 'screws': 9000}; sv['items'][1]['n'] = {'power': 10, 'wait': 4}; it = "itemOf(S,S.equip.armR)"
        g = Game(b, sv, tall=h > w, open=ALL); g.p.set_viewport_size({'width': w, 'height': h}); g.wait(300); g.home(); g.ev("openGarage('armR')"); g.wait(600); assert g.ev(f"[PARTS[{it}.p].slot,tuneLv({it}),tuneMax({it})]") == ['armR', 14, 15]; g.p.click('#tune'); g.wait(200); g.shot(f'un_0_{w}')
        g.ev("(()=>{const b=document.querySelector('.tunes [data-k=hit]');b.click();document.querySelector('.tunes [data-k=hit]').click()})()"); g.wait(150); assert g.ev(f"tuneLv({it})") == 15 and '上限' in g.p.inner_text('#modal'); g.ev('closeModal()'); g.wait(300); assert g.p.inner_text('#tune') == '強化済'; g.p.click('#tune'); g.wait(150)
        n = g.saved()['screws']; k = g.ev(f"tuneBack(S,{it})"); g.ev("$('untune').click()"); assert g.ev(f"tuneLv({it})") == 15 and g.p.locator('#untune.danger').count(); g.ev("$('untune').scrollIntoView()"); g.shot(f'un_1_{w}'); assert g.ev("(()=>{const b=document.querySelector('.mbody'),e=$('untune');return b.scrollWidth<=b.clientWidth+1&&e.scrollWidth<=e.clientWidth+1})()"), w
        g.ev("$('untune').click()"); g.wait(150); assert g.ev(f"tuneLv({it})") == 0 and g.saved()['screws'] == n + k and not g.p.locator('#untune').count(); g.shot(f'un_2_{w}'); g.close()


@test
def master(b):
    """熟練：使った分だけ伸びる・結果とガレージで見える・練習場とためし乗りでは伸びず効かない・書き出しで消えない・小さい画面でもはみ出さない"""
    ms = {'格闘': 470, '射撃': 28, 'ビーム': 0, '必殺': 2240, 'スキル': 100, 'ガード': 200}; go = "lastRun={stage:7,direct:true,hard:false};enter({stage:7,direct:true,def:{...STAGES[7],waves:[]}});V.walk=0;1"
    for w, h in ((360, 640), (390, 844), (667, 375), (844, 390)):
        g = Game(b, {**robo(3, cleared=12), **CLR, 'rl': 45, 'ms': ms}, tall=h > w, open=ALL); g.p.set_viewport_size({'width': w, 'height': h}); g.wait(300); g.home(); g.ev('openGarage()'); g.wait(600); g.shot(f'ms_gar_{w}')
        r = g.ev("(()=>{const a=$('tomaster').getBoundingClientRect(),q=[...document.querySelectorAll('#bay .setbar button,#gsets button,#tolook,#tostack,#gback')].map(e=>e.getBoundingClientRect()).filter(e=>e.width);return [a.width,q.filter(e=>a.left<e.right&&a.right>e.left&&a.top<e.bottom&&a.bottom>e.top).length]})()"); assert r[0] > 30 and r[1] == 0, (w, r)
        g.p.click('#tomaster'); g.wait(300); assert g.ev("document.querySelectorAll('.mslist>div').length") == 6; g.shot(f'ms_list_{w}'); assert g.ev("(()=>{const b=document.querySelector('.mbody');return b.scrollWidth<=b.clientWidth+1})()"); g.ev('closeModal()')
        for win in (True, False):
            g.ev(go); g.wait(700); g.ev(f"B.use={{格闘:30,射撃:4,必殺:12,スキル:4,ガード:6}};{'B.foes[0].hp.body=0;' if win else ''}B.state='{'win' if win else 'lose'}';finish({'true' if win else 'false'})"); g.wait(6500 if win else 900); g.shot(f'ms_{"win" if win else "lose"}_{w}')
            q = g.ev("(()=>{const r=document.querySelector('.msrow'),a=r.getBoundingClientRect(),o=$('resbox').getBoundingClientRect(),z=[...document.querySelectorAll('#resbox .btns button')].pop().getBoundingClientRect(),f=$('game').getBoundingClientRect();return [r.querySelectorAll('em').length,a.right<=o.right+1,z.bottom<=f.bottom+1||$('resbox').scrollHeight>$('resbox').clientHeight,[...r.querySelectorAll('b')].every(e=>e.scrollWidth<=e.parentNode.clientWidth+1)]})()"); assert q == [5, True, True, True], (w, win, q)
            # 塔の結果のせまい幅に、6つ並んでLv10でも、重ならない
            z = g.ev("(()=>{const r=document.querySelector('.msrow');while(r.querySelectorAll('em').length<6)r.append(r.querySelector('em').cloneNode(true));['格闘','射撃','ビーム','必殺','スキル','ガード'].forEach((k,i)=>r.querySelectorAll('b')[i].textContent=k+'10！');r.style.width='205px';return [...r.querySelectorAll('b')].map(e=>e.scrollWidth-e.parentNode.clientWidth)})()"); assert len(z) == 6 and max(z) <= 1, (w, z)
            if win: assert g.saved()['ms'] == {'格闘': 482, '射撃': 32, 'ビーム': 0, '必殺': 2250, 'スキル': 104, 'ガード': 206}, g.saved()['ms']; assert g.saved()['ach'].get('u3') or g.ev("achCheck(S),S.ach.u3") == 1
        g.close()
    g = Game(b, {**robo(3, cleared=25), **CLR, 'rl': 90}, open=ALL); g.home(); assert g.ev("MASTER.kinds.every(k=>msLv(S.ms[k])===6)") and g.ev("ROBO.ms===S.ms")
    a = g.ev("JSON.stringify(S.ms)"); g.ev("startRide(35)"); g.wait(900); assert g.ev("ROBO.ms===null"); g.ev("B.use={格闘:9};B.state='win';finish(true)"); g.wait(500); assert g.ev("JSON.stringify(S.ms)") == a; g.ev("openHome()"); g.wait(300); assert g.ev("ROBO.ms===S.ms"); g.close()


@test
def gacha_raid(b):
    """塔の乱入：勝つと設計図3枚。負けても、ごほうびと記録は減らない"""
    run = {'b': 4, 'from': 0, 'top': 20, 'st': 8, 'hp': {s: 1 for s in SLOTS}, 'sp': 0, 'up': {'atk': 1, 'cut': 1, 'spd': 1}, 'screws': 1000, 'mats': {'2': 5}, 'raid': 46}
    for win in (True, False):
        s = {**robo(3, t=5), 'cleared': 20, **CLR, 'rl': 90, 'tower': 20, 'run': run}; g = Game(b, s, open=ALL); g.home(); g.ev('startTower()'); g.wait(300); g.ev("B.wave=B.def.waves.length;B.spawn();newFoes()"); g.wait(2200); assert g.ev('B.def.boss.name') == 'キャノーラ' and g.ev('foeSer()') == 46; g.shot('w3_raid') if win else None
        if win: g.ev("B.foes[0].hp.body=1;S.opt.auto=true"); g.p.wait_for_selector('#tower-go', timeout=30000); assert g.saved()['gacha']['plan']['sail'] == 3 and '設計図' in g.p.inner_text('#resbox'); g.shot('w3_raid_win')
        else: g.ev("for(const s of SLOTS)B.hp[s]=s==='body'?.01:0;B.sure=0;S.opt.auto=true;B.evade=()=>0;B.foes[0].left=.1;B.left=9"); g.p.wait_for_selector('#resbox h2', timeout=30000); assert g.saved()['screws'] == 9000 + 1000 and '減らない' in g.p.inner_text('#resbox') and g.saved()['tower'] == 24, (g.saved()['screws'], g.saved()['tower'])
        g.close()


@test
def gacha_save(b):
    """書き出しと読みこみで、金のネジ・設計図・目標が残る。オフの版で読んでも、限定パーツは消えない"""
    s = {**robo([3, 35, 3, 36, 3]), 'cleared': 20, **CLR, 'gold': 41, 'gacha': {'box': 'sail', 'plan': {'sail': 7}, 'miss': 4, 'big': 22, 'junk': 3, 'junkDay': '2099-01-01'}}; g = Game(b, s, open=ALL); t = g.ev('exportSave()'); g.close(); g = Game(b, robo(1, cleared=2)); g.ev(f"S=importSave('{t}').save;save()"); q = g.saved(); assert q['gold'] == 41 and q['gacha']['big'] == 22 and q['gacha']['plan'] == {'sail': 7} and q['daily']['n'] == 3 and q['goldGot']['st'] == 20 and len(q['away']) == 2
    assert g.ev('hutOpen(S)') is False; g.home(); assert not g.p.is_visible('#daily'); g.ev('openTown()'); assert g.p.locator('.lot[data-k=gacha]').count() == 0; t2 = g.ev('exportSave()'); g.close(); g = Game(b, robo(1), open=ALL); g.ev(f"S=importSave('{t2}').save;save()"); assert sorted(x['p'] for x in g.saved()['items'] if '35' in x['p'] or '36' in x['p']) == ['armR_035', 'body_036']; g.close()


@test
def title_look(b):
    """タイトル。景色・ロボ・手前の飾り・ロゴが読めて、横でも縦でも出る。小さい画面でも、ロゴとボタンが重ならない"""
    for tall in (False, True):
        for name, s in (('new', None), ('go', {**robo(3, cleared=12), 'town': {'mill': 2, 'scrap': 2}})):
            g = Game(b, s, tall=tall); v = 'tall' if tall else 'wide'; g.p.wait_for_function(f"()=>['bg','front','logo'].every(k=>window.__ev('!!IMG.title_'+k+'_{v}'))"); g.wait(1500); g.shot(f't_{name}_{v}')
            for w, h in ((360, 640), (412, 915)) if tall else ((667, 375), (915, 412)):
                g.p.set_viewport_size({'width': w, 'height': h}); g.wait(700); g.shot(f't_{name}_{w}'); assert g.p.is_visible('#t-go')
            g.close()


def win_boss(g, sel='#resbox h2'):
    g.ev("B.foes[0].hp.body=Math.min(B.foes[0].hp.body,1);S.opt.auto=true"); g.p.wait_for_selector('#talk:not([hidden]),#result:not([hidden]) ' + sel, timeout=40000)


@test
def moon_stage(b):
    """5章：エンディングのあとに開く。21〜25のどのボスからも、そのボスのパーツが落ちる。会話・思い出・5章の終わりまで通る"""
    for tall in (False, True):
        n = 'tall' if tall else 'wide'; s = {**robo(20, t=5, cleared=20), 'rl': 99, 'talk': {'hello': 1, 'more': 1, 'more2': 1}, 'story': {str(i): 1 for i in range(1, 5)}, **CLR}; g = Game(b, s, tall=tall, open=ALL); g.home(); g.shot(f'w4_home_{n}'); g.tap('#go'); g.shot(f'w4_stage_{n}'); assert g.p.locator('#stlist button').count() == 5 and g.ev('stSel') == 21
        for st in range(21, 26):
            g.ev(f"startBattle({st})"); g.wait(200); assert not g.p.is_visible('#talk'); g.ev(f"S.trip.a=areasOf({st});startArea()"); g.p.wait_for_selector('#talk:not([hidden])');   # 会話は、ボスのエリアに入るとき
            g.wait(900); g.shot(f'w4_talk{st}_{n}'); assert g.p.locator('#talk').get_attribute('data-id') == f'a{st}'; g.p.evaluate("document.querySelector('#tkskip').click()"); g.wait(500); g.shot(f'w4_area{st}_{n}') if st in (21, 24) else None
            g.ev(f"S.kills[{st}]=S.kills[{st}]||0;enter({{stage:{st},direct:false,def:areaDef({{st:{st},hard:false,a:areasOf({st})}})}});lastRun={{stage:{st},direct:false,hard:false}}"); g.wait(2300); g.shot(f'w4_boss{st}_{n}'); assert g.ev('foeSer()') == st + 9
            win_boss(g) if st < 25 else None
            if st == 25:
                g.ev("V.hold=0;B.foes[0].hp.body=B.foes[0].max.body*.505;S.opt.auto=true;S.opt.speed=1"); g.p.wait_for_function("()=>window.__ev('B.foes[0].two')", timeout=30000); g.wait(1100); g.shot(f'w4_two_{n}'); assert g.ev('B.foes[0].d.big') == '終わらない曲' and g.ev('BGM.want') == 'moon2'; win_boss(g)
            g.wait(200); q = g.saved(); assert q['items'][-1]['p'].endswith(f'_0{st + 9}') and q['cleared'] == st and q['kills'][str(st)] == 1
            if g.p.is_visible('#talk'): assert g.p.locator('#talk').get_attribute('data-id') == f'z{st}'; g.wait(700); g.shot(f'w4_z{st}_{n}') if st in (22, 25) else None; g.p.evaluate("document.querySelector('#tkskip').click()"); g.wait(300)
            if st in (21, 25): g.shot(f'w4_win{st}_{n}')
        g.p.locator('#resbox button', has_text='5章のお話へ').tap(); g.wait(6000); g.shot(f'w4_end_{n}'); assert g.saved()['story'].get('5') == 1; g.ev("openHome()"); g.ev("S.kills[25]=10;S.talk={all:1};openStories(5)"); g.wait(200); g.shot(f'w4_story_{n}'); g.p.locator('#memo-25').tap(); g.wait(600); assert g.p.inner_text('#tk-name') == 'ツキノオルゴ'
        g.ev("openMenu('book')"); g.ev("bkSlot='boss';openMenu('book')"); assert 'ツキミローバ' in g.p.inner_text('#mpane'); g.ev("startBattle(25,false,true)"); g.wait(300); assert g.ev('B.def.boss.core') > 0; g.close()


@test
def moon_closed(b):
    """5章を閉じた版で開いても、進み具合・撃破数・パーツが消えない"""
    s = {**robo([33, 20, 34, 20, 20]), **CLR, 'cleared': 24, 'rl': 110, 'kills': {'20': 3, '24': 2, 'w47': 1, 'h21': 1}, 'story': {'4': 1, '5': 1}, 'run': {'b': 1, 'from': 0, 'top': 24, 'st': 23, 'hp': {x: 1 for x in SLOTS}, 'sp': 0, 'up': {'atk': 1, 'cut': 1, 'spd': 1}, 'screws': 10}}
    g = Game(b, s); g.home(); assert g.ev('S.cleared') == 20 and g.ev('S.moonAt') == 24; g.ev('startTower()'); g.ev('save()'); t = g.ev('exportSave()'); g.close()
    for src in (t,):
        g = Game(b, robo(1)); g.ev(f"S=importSave('{src}').save;save()"); assert g.ev('S.cleared') == 20 and g.ev('S.kills[24]') == 2; t2 = g.ev('exportSave()'); g.close()
        g = Game(b, robo(1), open=ALL); g.ev(f"S=importSave('{t2}').save;save()"); q = g.saved(); assert q['cleared'] == 24 and q['kills']['w47'] == 1 and q['rl'] == 110 and any(x['p'] == 'head_033' for x in q['items']), q['cleared']; g.close()


@test
def week_robo(b):
    """曜日のロボ：端末の曜日で相手が変わる。その日はじめて勝つと金のネジ2個。勝った相手とは、いつでも戦える"""
    for tall in (False, True):
        n = 'tall' if tall else 'wide'; s = {**robo(20, t=5, cleared=12), 'rl': 99, **CLR, 'gold': 0, 'daily': {**CLR['daily'], 'goals': [{'k': 'week', 'v': 0}, {'k': 'tune', 'v': 0}, {'k': 'tower', 'v': 0}]}}
        g = Game(b, s, tall=tall, open=ALL); g.p.clock.install(time=datetime.datetime(2026, 3, 2, 9)); g.fast = True; g.home(); g.ev("openSpecial('week')"); g.wait(300); g.shot(f'w4_week_{n}'); assert g.p.locator('#splist button:not([disabled])').count() == 1 and 'プレスマン' in g.p.inner_text('#spcard')
        assert g.p.evaluate("[...document.querySelectorAll('#splist b,#spnote,#spcard p')].every(e=>e.scrollWidth<=e.clientWidth+1)"), 'はみ出し'
        g.tap('#spcard .btns button', 2600); g.shot(f'w4_weekb_{n}'); assert g.ev('foeSer()') == 47; g.ev("B.foes[0].hp.body=1;S.opt.auto=true")
        for _ in range(60):
            g.wait(500)
            if g.p.is_visible('#resbox h2'): break
        g.wait(300); g.shot(f'w4_weekwin_{n}'); q = g.saved(); assert q['gold'] == 3 and q['kills']['w47'] == 1 and q['items'][-1]['p'].endswith('_047') and 'k' not in q['items'][-1], (q['gold'], q['kills'])
        g.p.clock.set_system_time(datetime.datetime(2026, 3, 3, 9)); g.ev("openSpecial('week')"); g.wait(200); assert g.p.locator('#splist button:not([disabled])').count() == 2 and g.p.get_attribute('#spcard', 'data-n') in ('47', '48'); g.close()


@test
def sound(b):
    """音：全部の効果音と鳴き声が止まらずに鳴り、鳴り終えたら部品が残らない。同時に鳴る数に上限がある。前からの入切を引きつぐ。行動を選ぶ間も曲はこもらず、画面を隠すと止まる"""
    s = {**robo([4, 9, 3, 15, 27], cleared=20), **CLR, 'rl': 99, 'opt': {'bgm': True, 'se': True}}; g = Game(b, s, open=ALL); g.home(); assert g.ev("volOf('bgm')") == 4 and g.ev("volOf('se')") == 4; g.wait(300); assert g.ev('AC.state') == 'running'
    g.p.evaluate("()=>{const E=window.__ev;window.__max=0;for(const k of E('Object.keys(SE)'))for(const m of ['iron','ice','wood','stone','cloth'])E(`SE['${k}'](${JSON.stringify(k==='cry'?5:k==='roll'?10:m)})`);window.__max=E('SB.n')}"); assert 0 < g.p.evaluate('window.__max') <= 60, g.p.evaluate('window.__max')
    g.wait(2600); assert g.ev('SB.n') == 0, g.ev('SB.n'); assert g.ev("Object.keys(CRY).length") == 54
    for n in range(54): g.ev(f'SB.last={{}};cry({n})')
    for m in ('atk', 'hurt', 'pinch', 'joy'): g.ev(f"SB.last={{}};cry(5,'{m}')")
    for c in range(1, 6): g.ev(f'SE.win({c})')
    assert set(g.ev("[...new Set(Object.keys(PARTS).filter(k=>PARTS[k].slot==='legs').map(k=>legSound(PARTS[k].series)))]")) == {'foot', 'tread', 'hover', 'boat'}
    for l in ('foot', 'tread', 'hover', 'boat'):
        for a in ('平地', '水辺', '悪路', '空中'): g.ev(f"SB.last={{}};SE.step('{l}','{a}',true)")
    g.wait(2400); assert g.ev('SB.n') == 0
    assert g.p.evaluate("()=>{const E=window.__ev,b=E('SONGS');return Object.values(b).every(s=>s.lead.length===8&&s.lead.every(x=>x.length===8&&/^[0-9a-e.-]+$/.test(x))&&s.chords.length===8)}")
    for st, song in ((3, 'boss'), (8, 'boss2'), (12, 'boss3'), (18, 'boss4'), (20, 'final'), (22, 'boss5')):
        g.ev(f"enter({{stage:{st},direct:true,def:areaDef({{st:{st},hard:false,a:areasOf({st})}})}})"); g.wait(120); assert g.ev('BGM.want') == song, (st, g.ev('BGM.want'))
    g.p.wait_for_function("()=>window.__ev('B.state===\"command\"&&V.hold<=0')"); g.wait(700); assert g.ev('BGM.low.frequency.value') > 8000 and g.ev('BGM.hot') == 0; g.ev('B.foes[0].hp.body=B.foes[0].max.body*.4'); g.wait(300); assert g.ev('BGM.hot') == 1; g.ev('B.foes[0].hp.body=B.foes[0].max.body*.2'); g.wait(300); assert g.ev('BGM.hot') == 2; g.ev('B.foes[0].hp.body=B.foes[0].max.body*.1'); g.wait(300); assert g.ev('BGM.hot') == 3
    g.ev("Object.defineProperty(document,'hidden',{value:true,configurable:true});document.dispatchEvent(new Event('visibilitychange'))"); g.wait(300); assert g.ev('AC.state') == 'suspended'; g.ev('SE.hit()'); g.ev("Object.defineProperty(document,'hidden',{value:false,configurable:true});document.dispatchEvent(new Event('visibilitychange'))"); g.wait(300); assert g.ev('AC.state') == 'running'
    g.close()
    for tall in (False, True):
        g = Game(b, {**s, 'opt': {'bgm': False, 'se': True}}, tall=tall, open=ALL); assert g.ev("volOf('bgm')") == 0; n = 'tall' if tall else 'wide'; g.tap('#t-opt'); g.shot('w5_opt_' + n); assert g.p.evaluate("(()=>{const b=document.querySelector('#mbox').getBoundingClientRect(),q=document.querySelector('#game').getBoundingClientRect();return b.bottom<=q.bottom&&[...document.querySelectorAll('.vol button')].every(e=>e.offsetWidth>=36)})()")
        g.tap('#vol-se-2'); assert g.saved()['opt']['se'] == 2; g.close()


@test
def port_fit(b):
    """相手のカード：ステージ25体・ライバル・コラボ・曜日の全員が、動いても頭の上まで枠に入り、ふだんの姿勢で武器の先まで入る。背の高い縦画面では大きく出て、中身がはみ出さない"""
    ok = "(q=>{const b=PORT_BOX[%s],e=q.s*fitS(q.ser,q.max);return {l:q.x+b[1]*e,r:q.x+b[2]*e,t:q.y+b[5]*e,w:q.w,e,h:-b[5]*e}})(%s)"
    fit = """id=>{const c=document.querySelector(id),R=e=>e.getBoundingClientRect(),q=R(c),z=[...c.querySelectorAll('button,p,h3,dl div,.own')].filter(e=>e.offsetWidth);const col=c.querySelector('.col'),k=q.width/c.offsetWidth;return z.every(e=>{const r=R(e);return r.left>=q.left-1&&r.right<=q.right+1&&r.top>=q.top-1&&r.bottom<=q.bottom+1&&e.scrollWidth<=e.clientWidth+1})&&(!col||[...col.children].every((e,i,a)=>!i||R(e).top>=R(a[i-1]).bottom-1))}"""
    for w, h in ((390, 844), (390, 740), (360, 640), (844, 390), (667, 375)):
        tall = h > w; s = {**robo([3, 20, 37, 36, 21], cleared=25), **CLR, 'rl': 99, 'goldGot': {**CLR['goldGot'], 'st': 25}, 'kills': {**{str(i): 1 for i in range(1, 26)}, **{f'w{n}': 1 for n in range(47, 54)}}}
        g = Game(b, s, tall=tall, open=ALL); g.p.set_viewport_size({'width': w, 'height': h}); g.wait(250); g.home(); n = g.ev('Object.keys(STAGES).length'); assert n == 25 and g.ev("[...Object.keys(STAGES).map(i=>bossSer(+i)),...FIG,...GUEST,...WEEK_LIST].every(n=>PORT_BOX[n]&&PORT_BOX[n].length===6)")
        assert g.ev("Object.keys(STAGES).every(i=>INTRO[i])&&[...FIG,...WEEK_LIST].every(n=>INTRO_SP[n])")
        for hard, sets in (('false', 0), ('true', 0), ('false', 1)):
            if sets: g.ev("S.sets[1]=JSON.parse(JSON.stringify(S.equip));S.sets[2]=S.sets[1];1"); assert g.ev('setsHas()')
            for i in range(1, n + 1):
                g.ev(f'stHard={hard};openStages({i})'); q = g.ev(ok % ('bossSer(stSel)', 'port')); assert q['l'] >= 0 and q['r'] <= q['w'] and q['t'] >= 2, (w, h, hard, sets, i, q); assert g.p.evaluate(fit, '#card'), (w, h, hard, sets, i)
                if tall and h >= 720: assert g.p.locator('#card.hero .say').count() == 1 and q['h'] > (190 if h > 800 else 130), (i, q)
                if sets and i in (3, 9): g.wait(250); g.shot(f'fit_{w}_{i}')
        for tab, ids in (('rival', '[...FIG]'), ('collab', '[...GUEST]'), ('week', '[...WEEK_LIST]')):
            for i in g.ev(ids):
                g.ev(f"spSel.{tab}={i};openSpecial('{tab}')")
                if g.ev(f'!spOpen(S,{i})'): continue
                q = g.ev(ok % (i, 'figs[0]')); assert q['l'] >= 0 and q['r'] <= q['w'] and q['t'] >= 2, (w, h, tab, i, q); assert g.p.evaluate(fit, '#spcard'), (w, h, tab, i)
        g.close()

@test
def toast_place(b):
    """お知らせの帯：ボタンや文字に重ならない所に出る。戦闘と会話のあいだは待ち、実績などは窓が閉じるまで待つ"""
    over = "()=>{const R=e=>e.getBoundingClientRect(),t=R(document.querySelector('#toast')),v=e=>e.offsetWidth&&!e.closest('[hidden]'),m=document.querySelector('#modal').hidden?document.querySelector('.scr:not([hidden])'):document.querySelector('#mbox');return [...m.querySelectorAll('button:not(.lot,.hot),h1,h2,h3')].filter(v).filter(e=>{const q=R(e);const w=Math.min(q.right,t.right)-Math.max(q.left,t.left),h=Math.min(q.bottom,t.bottom)-Math.max(q.top,t.top);return w>3&&h>3&&w*h>q.width*q.height*.2}).map(e=>e.id||e.innerText)}"
    for w, h in ((390, 844), (360, 640), (844, 390), (667, 375)):
        tall = h > w; g = Game(b, {**robo([3, 20, 37, 36, 21], cleared=22), **CLR, 'rl': 70, 'gold': 100}, tall=tall, open=ALL); g.p.set_viewport_size({'width': w, 'height': h}); g.wait(250); g.home(); g.ev("achNews=()=>{};S.town=Object.fromEntries(Object.keys(TOWN).map(k=>[k,4]));toastQ.length=0;1"); show = "toastQ.length=0;toast('実績を10こ達成！　称号が選べる',true)"
        for k, js in (('home', 'openHome()'), ('stage', 'openStages(3)'), ('garage', 'openGarage()'), ('special', "openSpecial('rival')"), ('town', 'openTown()'), ('gacha', "openHut('gold')")):
            g.ev(js + ";$('modal').hidden=true;1"); g.wait(150); g.ev(show); g.wait(90); assert g.p.is_visible('#toast'), (k, w); a = g.p.evaluate(over); assert not a, (k, w, h, a); g.shot(f'toast_{k}_{w}')
        g.ev("openHome();openLook();" + show); g.wait(100); assert not g.p.is_visible('#toast'); g.p.locator('#mbox .close').tap(); g.wait(600); assert g.p.is_visible('#toast'); g.ev(show + ";lastRun={stage:3,direct:true,hard:false};enter({stage:3,direct:true,def:areaDef({st:3,hard:false,a:areasOf(3)})})"); g.wait(500); assert not g.p.is_visible('#toast'); g.close()

@test
def aim_row(b):
    """縦画面の戦闘：狙う札（ボスの部位・ザコ）は、帯（行動順のゲージ）のすぐ上に横1列。帯にも、ほかのボタンにも重ならず、すべて押せる。横画面は下の中央。塔でザコのあとにボスが来ても並ぶ"""
    go = "lastRun={stage:%d,direct:true,hard:false};enter({stage:%d,direct:true,def:areaDef({st:%d,hard:false,a:areasOf(%d)})});V.walk=0;V.intro=0;V.hold=0;S.opt.auto=false;refresh();"
    look = """()=>{const G=document.querySelector('#game').getBoundingClientRect(),k=G.width/document.querySelector('#game').offsetWidth,R=e=>{const r=e.getBoundingClientRect();return [(r.left-G.left)/k,(r.top-G.top)/k,(r.right-G.left)/k,(r.bottom-G.top)/k]},t=[...document.querySelectorAll('.tg')],
      hit=t.map(e=>{const r=e.getBoundingClientRect();return [[.08,.1],[.92,.1],[.5,.5],[.08,.9],[.92,.9]].every(([x,y])=>{const q=document.elementFromPoint(r.x+r.width*x,r.y+r.height*y);return q&&e.contains(q)})}),c=document.querySelector('.cap');return {t:t.map(R),em:[...document.querySelectorAll('.tg em')].map(R),hit,cap:c&&R(c),top:[...document.querySelectorAll('#top button')].filter(e=>e.offsetWidth).map(R)}}"""
    for w, h in ((390, 844), (412, 915), (360, 640), (390, 600)):
        g = Game(b, {**robo([3, 20, 37, 36, 21], cleared=25), **CLR, 'rl': 99}, tall=True, open=ALL); g.p.set_viewport_size({'width': w, 'height': h}); g.wait(300); g.home()
        for st in range(1, 26):
            g.ev(go % ((st,) * 4)); q = g.p.evaluate(look); by = g.ev('BAND.y'); assert len(q['t']) == 5 and all(q['hit']), (w, h, st, q['hit'])
            for i, (l, t, r, d) in enumerate(q['t']):
                edge = by - 23 - (r - 195) * .038; assert l >= 4 and r <= 386 and d - t >= 41 and edge - 12 < d < edge - 3, (w, h, st, i, d, edge); assert i == 0 or l >= q['t'][i - 1][2] + 3
            assert q['cap'][3] <= min(e[1] for e in q['em'][:2] or [[0, 999]]) + 1 and q['cap'][0] >= 0, (w, h, st, q['cap'], q['em']); hy = g.ev("zone(0,'head')[1]"); assert hy > (74 if h > 640 else 56), (w, h, st, hy)
            if st in (1, 14, 21): g.wait(120); g.shot(f'aim_{w}x{h}_{st}')
        g.ev(go % ((1,) * 4))
        for n in SLOTS: g.p.locator(f'.tg[data-p={n}]').tap(); assert g.ev('B.target.p') == n
        # ザコも同じ並び（1〜3体と中ボス）。札は、それぞれの敵の下。押すと狙いが変わる
        for n, mids in ((1, 0), (2, 0), (3, 0), (1, 1)):
            g.ev("lastRun={stage:3,direct:false,hard:false};enter({stage:3,def:{...STAGES[3],waves:[%d],mid:%d?{...STAGES[3].mob,...MID,name:'親分'+STAGES[3].mob.name,hp:900,atk:9}:null}});V.walk=0;V.intro=0;V.hold=0;refresh()" % (n, mids)); q = g.p.evaluate(look); by = g.ev('BAND.y'); assert len(q['t']) == n and all(q['hit']), (w, h, n, mids, q)
            for i, (l, t, r, d) in enumerate(q['t']): edge = by - 23 - (r - 195) * .038; assert l >= 4 and r <= 388 and edge - 12 < d < edge - 3 and l - 1 <= g.ev(f'foePos({i})[0]') <= r and g.ev(f'foePos({i})[1]') < t + 4 and (i == 0 or l >= q['t'][i - 1][2] + 3), (w, h, n, i, q['t'])
            for i in range(n): g.p.locator(f'.tg[data-i="{i}"]').tap(); assert g.ev('B.target.e') == i
            k = g.ev('foePos(0)[2]/TFLOOR.k'); assert abs(k - (1.62 if mids else 1)) < .01, k   # 中ボスは大きい
            g.wait(120); g.shot(f'aim_mob_{w}x{h}_{n}{mids}')
        # ザコのあとのボス（塔と同じ流れ）。札は帯の上にならぶ
        a = g.ev("(()=>{lastRun={stage:3,direct:false,hard:false};enter({stage:3,def:{...STAGES[3],waves:[1]}});V.walk=0;const f0=TFLOOR.foe;B.wave=0;B.nextWave();V.walk=1.3;newFoes();refresh();V.walk=0;return [f0,TFLOOR.foe,B.isBoss]})()"); assert a[2] and a[0] == a[1], a
        q = g.p.evaluate(look); assert len(q['t']) == 5 and all(q['hit']); g.close()
    # 横画面：下の中央に横1列。ガードと攻撃ボタンに重ならない
    for w, h in ((844, 390), (667, 375), (932, 430)):
        g = Game(b, {**robo([3, 20, 37, 36, 21], cleared=25), **CLR, 'rl': 99}, open=ALL); g.p.set_viewport_size({'width': w, 'height': h}); g.wait(300); g.home(); acts = "[...document.querySelectorAll('#bar .act')].map(e=>[e.offsetLeft,e.offsetTop,e.offsetLeft+e.offsetWidth,e.offsetTop+e.offsetHeight])"
        for k in (*range(1, 26), 'm1', 'm2', 'm3'):
            mob = isinstance(k, str); g.ev(go % ((k,) * 4) if not mob else "lastRun={stage:3,direct:false,hard:false};enter({stage:3,def:{...STAGES[3],waves:[%s],mid:null}});V.walk=0;V.intro=0;V.hold=0;refresh()" % k[1]); q = g.p.evaluate(look); assert len(q['t']) == (int(k[1]) if mob else 5) and all(q['hit']), (w, h, k, q['hit'])
            for i, (l, t, r, d) in enumerate(q['t']): assert l >= 108 and r <= g.ev('W') - 202 and abs(t - 326) < 1 and d < 372 and r - l >= 70 and (i == 0 or l >= q['t'][i - 1][2] + 3), (w, h, k, q['t'])
            for i in range(len(q['t'])): g.p.locator('.tg').nth(i).tap(); assert g.ev('B.target.e' if mob else 'SLOTS.indexOf(B.target.p)') == i
            if k in (1, 14, 'm2'): g.wait(120); g.shot(f'aim_{w}x{h}_{k}')
        g.close()

@test
def quality9(b):
    """遊びの記録・組み合わせの発見・章の最後のボス・この装備でもう一度・必殺の全画面の絵"""
    for tall in (True, False):
        g = Game(b, {**robo([2, 2, 2, 2, 2], cleared=22), **CLR, 'rl': 70}, tall=tall, open=ALL); g.home(); g.ev("addItem(S,'armL_06','plain',{t:0});save();1"); g.tap('#togarage', 700); assert not g.p.is_visible('#modal')
        g.ev("S.equip.armL=S.items.find(x=>x.p==='armL_06').u;drawGarage()"); g.wait(700); assert '港の働き者' in g.p.inner_text('#combo-name') and g.saved()['mem']['combo'] == {'0': 1}; g.shot(f"combo_{'t' if tall else 'w'}"); g.p.locator('#mbox .close').tap(); g.ev('drawGarage()'); g.wait(700); assert not g.p.is_visible('#modal')
        g.ev("openMenu('book')"); g.wait(200); assert '1/20' in g.p.inner_text('#combos'); g.tap('#combos', 300); assert g.p.locator('.cbs>div').count() == 20 and g.p.locator('.cbs .ok').count() == 1; assert g.p.evaluate("[...document.querySelectorAll('.cbs>div')].every(e=>e.scrollWidth<=e.clientWidth+1)"); g.shot(f"combos_{'t' if tall else 'w'}"); g.p.locator('#mbox .close').tap()
        assert g.ev("COMBOS.every(c=>c[1].length===5&&c[1].every((n,i)=>PARTS[SLOTS[i]+'_0'+n]&&n>0&&n<=20))&&new Set(COMBOS.map(c=>c[1].join())).size===20&&new Set(COMBOS.map(c=>c[0])).size===20"); assert g.ev("Object.keys(importSave(exportSave()).save.mem.combo).join()") == '0'
        # 章の最後のボス：最初に壊した部位だけが効く。ほかのボス・ライバルでは起きない
        go = "lastRun={stage:%d,direct:true,hard:false};enter({stage:%d,direct:true,def:areaDef({st:%d,hard:false,a:areasOf(%d)})});V.walk=0;V.intro=0;V.hold=0;S.opt.auto=false;"
        for part in ('head', 'armR', 'armL', 'legs'):
            r = g.ev(go % (5, 5, 5, 5) + "(()=>{const e={t:'act',hits:[{i:0,p:'%s',d:9,broke:true}]};B.foes[0].hp.%s=0;B.ev=[];B.after(e);const a=B.ev.filter(x=>x.t==='turn').length;B.foes[0].hp.legs=0;B.after({hits:[{p:'legs',broke:true}]});return [a,B.turned,B.ev.filter(x=>x.t==='turn').length]})()" % (part, part)); assert r == [1, part, 1], r
        assert g.ev(go % (6, 6, 6, 6) + "B.ev=[];B.foes[0].hp.head=0;B.after({hits:[{p:'head',broke:true}]});B.ev.length") == 0
        g.ev(go % (5, 5, 5, 5) + "B.foes[0].hp.armR=1;B.setTarget(0,'armR');B.left=0;B.state='command';B.sure=9;refresh()"); g.wait(150); g.ev("doCommand('armR')"); g.p.wait_for_function("()=>window.__ev('!!V.two')", timeout=9000); g.wait(350); assert g.ev('V.two.title') == '片腕の本気'; g.shot(f"turn_{'t' if tall else 'w'}")
        # 負けたあと、すすめられたパーツを付けて、その場で同じ戦いへ
        g.ev("S.adv='';addItem(S,'armL_04','plain',{t:3});addItem(S,'armR_01','plain',{t:3});1"); g.ev(go % (16, 16, 16, 16) + "S.kills[16]=9;B.foes[0].d={...B.foes[0].d,armor:B.robo.armR.part.type==='格闘'?'重装':'軽装'};V.cnt.R=9;S.rl=99;finish(false)"); g.wait(400); g.shot(f"try_{'t' if tall else 'w'}")
        if g.p.locator('#adv-try').count(): q = g.p.inner_text('#adv-try'); assert g.p.evaluate("[...document.querySelectorAll('.advice *')].every(e=>e.scrollWidth<=e.clientWidth+1)"); g.tap('#adv-try', 500); assert g.ev('screen') == 'battle' and any(x in q for x in g.ev('SLOTS.map(s=>PARTS[worn(s).p].name)'))
        else: raise AssertionError('adv-try')
        # 記録：時間と勝ち負けがたまり、文字で出せる
        g.ev('diaryTouch=performance.now()'); g.wait(600); d = g.ev('DY.d'); assert d['all'] > 0 and sum(x['lose'] for x in d['st'].values()) == 1; g.ev("openMenu('set')"); g.wait(200); g.p.locator('#diary-open').tap(); g.wait(200); x = g.p.input_value('#diary-text'); assert '遊びの記録' in x and 'Lv' in x; g.shot(f"diary_{'t' if tall else 'w'}"); g.p.locator('#mbox .close').tap()
        # 絵が出るのは、絵のある系列で、あたまとどうたいをそろえたときだけ
        g.ev("IMG.cut_2;1"); g.wait(800); assert g.ev("[cutArt(2,true),cutArt(1,true),cutArt(6,true)].map(x=>!!x).join()") == 'true,false,false'
        # 専用の絵が出るときは専用の音だけ。出ないとき・鳴らせないときは、共通の音にもどる
        g.ev(go % (2, 2, 2, 2)); g.wait(300); chk = "(()=>{const o=[SE.special,SE.cut],r=[];SE.special=n=>{r.push(n);return %s};SE.cut=()=>r.push('cut');cutIn(21,'x',false);SE.special=o[0];SE.cut=o[1];V.cut=null;return r})()"
        g.ev("IMG.cut_21=new Image();1"); g.ev("B.def.mix=0;B.def.rage=0"); assert g.ev(chk % 'true') == [21] and g.ev(chk % 'false') == [21, 'cut']; assert g.ev("(()=>{B.def.mix=1;const r=" + chk % 'true' + ";B.def.mix=0;return r})()") == ['cut']
        assert not g.errs, g.errs; g.close()
    import build as bld; assert "id=\"devBadge\"" not in bld.build('prod')

@test
def result_home(b):
    """結果の画面：勝っても負けても「ホームへ」で戻れる。ボタンの文字がはみ出さず、画面に収まる"""
    fin = "lastRun={stage:%d,direct:%s,hard:false};S.talk.all=1;enter({stage:%d,direct:true,def:areaDef({st:%d,hard:false,a:areasOf(%d)})});rollDrops=()=>['armR_02','head_02'];openSteal=()=>false;S.kills[%d]=%d;S.cleared=%d;B.foes[0].hp.body=9;finish(%s)"
    fit = "()=>{const G=document.querySelector('#game').getBoundingClientRect();return [...document.querySelectorAll('#resbox .btns button')].every(e=>{const r=e.getBoundingClientRect(),q=document.createRange();q.selectNodeContents(e);const t=q.getBoundingClientRect();return t.left>=r.left+4&&t.right<=r.right-4&&r.bottom<=G.bottom+1&&r.right<=G.right+1})}"
    for w, h in ((360, 640), (390, 844), (390, 600), (667, 375), (844, 390)):
        g = Game(b, {**robo([3, 20, 37, 36, 21], cleared=22), **CLR, 'rl': 70}, tall=h > w, open=ALL); g.p.set_viewport_size({'width': w, 'height': h}); g.wait(250); g.home()
        for st, direct, kills, cleared, win, n in ((2, 'true', 3, 22, 'true', 3), (7, 'false', 0, 6, 'true', 4), (20, 'false', 0, 19, 'true', 4), (2, 'true', 9, 22, 'true', 3), (7, 'false', 0, 6, 'false', 3)):
            g.ev(fin % (st, direct, st, st, st, st, kills, cleared, win)); g.wait(150); assert g.p.locator('#resbox .btns button').count() >= n and g.p.evaluate(fit), (w, h, st, win, g.p.inner_text('#resbox .btns')); g.shot(f'res_{w}x{h}_{st}{win[0]}'); g.tap('#res-home', 200); assert g.ev('screen') == 'home' and g.p.is_visible('#togarage')
            if g.p.is_visible('#modal'): g.ev('closeModal()')
        g.close()

@test
def hold(b):
    """ガレージの長押し：くわしくの窓が開き、選んでいるパーツは変わらない。短く押すと選ぶだけ。動かしたら開かない。窓からそのまま付け替えられる"""
    fit = "()=>{const m=document.querySelector('#mbox').getBoundingClientRect(),G=document.querySelector('#game').getBoundingClientRect();return m.top>=G.top-1&&m.bottom<=G.bottom+1&&m.right<=G.right+1&&[...document.querySelectorAll('#mbox .stats div,#mbox .ptop,#mbox .ptop p,#mbox .mbody')].every(e=>e.scrollWidth<=e.clientWidth+1)}"
    for w, h in ((360, 640), (390, 844), (667, 375), (844, 390)):
        g = Game(b, {**robo([3, 20, 37, 36, 21], cleared=22), **CLR, 'rl': 70}, tall=h > w, open=ALL); p = g.p; p.set_viewport_size({'width': w, 'height': h}); g.wait(250); g.home()
        g.ev("for(let r=0;r<4;r++)for(const n of ['04','05','06','07','012','03'])addItem(S,'armR_'+n,'plain',{t:r});save();openGarage('armR')"); g.wait(500); mid = lambda q, i=0: (lambda r: (r['x'] + r['width'] / 2, r['y'] + r['height'] / 2))(p.locator(q).nth(i).bounding_box())
        if p.is_visible('#modal'): g.ev('closeModal()')
        assert p.locator('.grp.hold').count() == 1 and p.evaluate("['#plist','.grp.hold'].every(q=>{const e=document.querySelector(q);return e.scrollWidth<=e.clientWidth+1})"), (w, h); g.shot(f'hold_list_{w}'); sel = g.ev('gSel'); i = 9; p.evaluate("i=>document.querySelectorAll('.pc')[i].scrollIntoView({block:'center'})", i); g.wait(150); top = g.ev("$('plist').scrollTop"); assert top > 40
        u = int(p.locator('.pc').nth(i).get_attribute('data-u')); m = mid('.pc', i)
        p.mouse.move(*m); p.mouse.down(); assert p.locator('.held').count() == 1; g.wait(600); assert p.is_visible('#modal'); p.mouse.up(); g.wait(150); assert p.is_visible('#modal') and p.locator('.held').count() == 0 and g.ev('gSel') == sel
        assert p.evaluate(fit), (w, h); assert '系をそろえると（付けると' in p.inner_text('#mbox') and p.locator('#mbox .stats :is(.up,.down)').count() and p.locator('#mbox .stats small').count(); g.shot(f'hold_part_{w}'); g.ev("document.querySelector('#mbox .mbody').scrollTop=9999"); g.shot(f'hold_part2_{w}')
        p.locator('#mbox .close').click(); g.wait(200); assert not p.is_visible('#modal') and abs(g.ev("$('plist').scrollTop") - top) <= 24 and g.ev('gSel') == sel and p.locator('.grp.hold').count() == 0 and g.saved()['seen']['hold'] == 1
        # 動かしたら開かない。短く押すと、選ぶだけ
        p.evaluate("i=>document.querySelectorAll('.pc')[i].scrollIntoView({block:'center'})", i); g.wait(100); m = mid('.pc', i); p.mouse.move(*m); p.mouse.down(); p.mouse.move(m[0], m[1] + 14); g.wait(600); assert not p.is_visible('#modal'); p.mouse.up(); g.wait(100)
        g.ev('gSel=%d;drawGarage()' % sel); g.wait(100); j = p.evaluate("u=>{const e=[...document.querySelectorAll('.pc')].findIndex(e=>+e.dataset.u===u);document.querySelectorAll('.pc')[e].scrollIntoView({block:'center'});return e}", u); g.wait(150); p.mouse.click(*mid('.pc', j)); g.wait(150); assert g.ev('gSel') == u and not p.is_visible('#modal')
        # 指のスクロール中に、開かない
        c = p.context.new_cdp_session(p); m = mid('.pc', g.ev("[...document.querySelectorAll('.pc')].findIndex(e=>+e.dataset.u===gSel)")); pt = lambda y: [{'x': m[0], 'y': m[1] + y}]; c.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': pt(0)})
        for y in range(0, -60, -6): c.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': pt(y)}); g.wait(30)
        g.wait(400); assert not p.is_visible('#modal'); c.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []}); g.wait(300)
        # 指で長押し → 付け替える
        g.ev('gSel=%d;drawGarage()' % sel); g.wait(100); p.evaluate("u=>[...document.querySelectorAll('.pc')].find(e=>+e.dataset.u===u).scrollIntoView({block:'center'})", u); g.wait(150); m = mid(f'.pc[data-u="{u}"]'); c.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': pt(0)}); g.wait(600); assert p.is_visible('#modal'); c.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []}); g.wait(200); assert p.is_visible('#modal')
        g.tap('#part-wear', 300); assert not p.is_visible('#modal') and g.saved()['equip']['armR'] == u and g.ev('gSel') == u; g.wait(900)
        if p.is_visible('#modal'): g.ev('closeModal()')
        # 部位の長押し：付けているものが開き、付け替えは押せない
        m = mid('#slots button', 0); p.mouse.move(*m); p.mouse.down(); g.wait(600); p.mouse.up(); g.wait(150); assert p.is_visible('#modal') and p.is_disabled('#part-wear') and 'いま付けている' in p.inner_text('#mbox') and g.ev('gSlot') == 'armR'; g.shot(f'hold_slot_{w}'); assert p.evaluate(fit); g.close()

@test
def hut_early(b):
    """おためしガチャと、ステージ2で開く小屋。閉じたら次のホームでもう一度。小屋がある人・1章を終えた人には出ない"""
    free = {**robo(22, cleared=1), 'goldGot': None, 'daily': None, 'rl': 2, 'drill': {'at': 0, 'ok': {}, 'end': 'skip', 'said': 1}}
    for tall in (False, True):
        g = Game(b, free, tall=tall, open=ALL); p = g.p; g.home(); assert p.is_visible('#trial-go'), g.ev("[screen,freeDue(S),S.refund,S.reborn,S.cleared,JSON.stringify(S.goldGot),$('modal').innerText.slice(0,80)]"); p.locator('#mbox .close').click(); g.wait(200); assert not p.is_visible('#modal') and not p.is_visible('#daily') and 'free' not in (g.saved().get('gacha') or {})
        g.ev('openHome()'); g.wait(200); g.tap('#trial-go', 300); g.p.mouse.click(200, 200); p.wait_for_selector('#g-equip', timeout=9000); g.tap('#g-equip', 500); q = g.saved(); u = max(x['u'] for x in q['items']); assert u in q['equip'].values() and q['gold'] == 0; g.shot(f'hut_equip_{tall}'); p.locator('#gshow .btns button').first.click(); g.wait(300); assert g.ev('screen') == 'home' and not p.is_visible('#modal')
        g.p.reload(); g.wait(600); g.home(); assert not p.is_visible('#modal')   # 読み込み直しても、2回は出ない
        # 街の小屋は、まだ空き地
        g.ev('openTown()'); g.wait(200); assert 'ステージ2で' in p.inner_text('.lot[data-k=gacha]').replace('\u200b', ''); g.shot(f'hut_town_{tall}')
        # ステージ2をクリア：結果で知らせ、ホームでお祝いの金のネジ。10回まわせる
        g.ev("lastRun={stage:2,direct:true,hard:false};enter({stage:2,direct:true,def:areaDef({st:2,hard:false,a:areasOf(2)})})"); g.wait(300); g.ev("B.foes[0].hp.body=0;B.state='win';finish(true)"); g.wait(300); t2 = p.inner_text('#resbox').replace('\u200b', ''); assert 'ガチャ小屋' in t2, (g.ev('[screen,S.cleared]'), t2); g.shot(f'hut_res_{tall}'); g.ev('openHome()'); g.wait(300); assert p.is_visible('#gift-hut') and g.saved()['gold'] >= 36 and p.is_visible('#daily'); g.shot(f'hut_gift_{tall}')
        assert not {x['k'] for x in g.saved()['daily']['goals']} & {'tower', 'week'} and len(g.saved()['daily']['goals']) == 3; g.tap('#gift-hut', 400); assert g.ev('screen') == 'gacha' and p.is_enabled('#g-ten'); g.shot(f'hut_open_{tall}'); g.close()
    for more in ({**CLR, 'cleared': 3}, {'cleared': 5}): g = Game(b, {**free, **more}, open=ALL); g.home(); assert not g.p.is_visible('#trial-go'); g.close()

@test
def tell(b):
    """大技の予告：ボスごとの動きと輪が出て、止まらない。当たる0.7秒前からは、ガードのボタンが「ぴったり！」になり、押すとぴったりガードになる。強さと時間は変わらない"""
    for tall in (True, False):
        g = Game(b, {**robo([3, 20, 37, 36, 21], cleared=25), **CLR, 'rl': 99}, tall=tall, open=ALL); g.home(); assert set(g.ev("[...Object.keys(STAGES).map(i=>bossSer(+i)),...FIG,...GUEST,...WEEK_LIST].map(n=>TELL[n])")) == {'dash', 'drop', 'beam', 'storm', 'quake', 'clock'}
        go = "lastRun={stage:%d,direct:true,hard:false};enter({stage:%d,direct:true,def:areaDef({st:%d,hard:false,a:areasOf(%d)})});V.walk=0;V.intro=0;V.hold=0;S.opt.auto=false;"
        for st in (1, 2, 3, 4, 15, 18): g.ev(go % ((st,) * 4) + "B.foes[0].big=true;B.foes[0].left=1.6;B.left=9"); g.wait(450); assert g.ev('tellK(B.foes[0])>.4') and g.ev("getComputedStyle($('a-guard')).display") != 'none'; g.shot(f'tell_{tall}_{st}')
        g.ev(go % ((3,) * 4) + "B.foes[0].big=true;B.foes[0].left=.5;B.left=0;B.state='command';V.cnt.just=0;refresh()"); assert 'ぴったり' in g.p.inner_text('#a-guard') and g.p.locator('#a-guard.just').count() == 1; g.shot(f'tell_just_{tall}'); g.ev("doCommand('guard')"); g.p.wait_for_function("()=>window.__ev('V.cnt.just')===1", timeout=8000)
        g.ev(go % ((3,) * 4) + "B.foes[0].big=true;B.foes[0].left=2.4;B.left=0;B.state='command';refresh()"); assert g.ev("Math.round(100-100*B.guardK())+'%'") in g.p.inner_text('#a-guard') and not g.p.locator('#a-guard.just').count(); g.close()

@test
def perf(b):
    """速さ：重いと絵の細かさが段階的に下がり、軽いときは下がらない。傷の絵は前もって作る。コマ数はTEST版だけに出る"""
    import build as bld; assert 'id="devBadge"' in bld.build('dev') and 'id="devBadge"' not in bld.build('prod')
    g = Game(b, {**robo([3, 20, 37, 36, 21], cleared=25), **CLR, 'rl': 99}, tall=True, open=ALL); g.home(); g.wait(1500); assert 'コマ' in g.p.inner_text('#devBadge'); g.ev("window.__f=requestAnimationFrame;lastRun={stage:3,direct:true,hard:false};enter({stage:3,direct:true,def:areaDef({st:3,hard:false,a:areasOf(3)})})"); g.wait(1800); assert g.ev("[...TINTED.keys()].some(k=>k.includes('~1'))")
    g.ev("FINE.k=1;FINE.a=[];FINE.low=0;for(let i=0;i<300;i++)fineTick(1/60);1"); assert g.ev('FINE.k') == 1; w = g.ev("$('cv').width"); g.ev("FINE.a=[];for(let i=0;i<121;i++)fineTick(1/30);1"); assert .8 < g.ev('FINE.k') < .84 and g.ev("$('cv').width") < w; g.ev("for(let i=0;i<2000;i++)fineTick(1/30);1"); assert abs(g.ev('FINE.k') - .55) < .01; g.ev("openMenu('set')"); assert '場面ごとの速さ' in g.p.inner_text('#mpane') and g.p.locator('#vol-amb-4').count() == 1; g.close()

@test
def swipe(b):
    """ステージ選択を左右になぞる：となりへ移る、章をまたぐ、開いていない所と短い動きではもどる、ボタンを押したことにならない"""
    for cleared, tall, calm in ((7, True, False), (7, False, False), (2, True, True)):
        s = {**robo([3, 20, 37, 36, 21], cleared=cleared), **CLR, 'rl': 30, 'goldGot': {**CLR['goldGot'], 'st': cleared}}; g = Game(b, s, tall=tall, open=ALL, calm=calm); g.home(); cdp = g.c.new_cdp_session(g.p); W, H = (390, 844) if tall else (844, 390)
        def touch(x0, x1, y0=.55, y1=None, hold=0, up=True, step=8, ms=14):
            pt = lambda k: [{'x': W * (x0 + (x1 - x0) * k), 'y': H * (y0 + ((y0 if y1 is None else y1) - y0) * k)}]; cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': pt(0)})
            for i in range(1, step + 1): cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': pt(i / step)}); g.wait(ms)
            g.wait(hold)
            if up: cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []}); g.wait(500)
        still = lambda: g.ev("screen==='stage'&&!$('card').style.transform&&!$('card').style.opacity&&$('stpeek').hidden&&$('modal').hidden"); at = lambda: g.ev('stSel')
        top = cleared + 1; g.ev(f'openStages({top})'); g.wait(200); assert at() == top
        touch(.8, .2, hold=120, up=False); assert g.p.inner_text('#stpeek').endswith(f'{top}クリアで開く'); g.shot(f'w8_lock_{W}'); cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []}); g.wait(500); assert at() == top and still(), '開いていない所へ移った'
        touch(.2, .8); assert at() == top - 1 and still(), (at(), g.ev("[$('card').style.transform,$('stpeek').hidden,screen]"))
        touch(.6, .45, hold=0, up=False); touch_name = g.p.inner_text('#stpeek'); g.shot(f'w8_drag_{W}'); cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []}); g.wait(500); assert g.ev(f'STAGES[{top}].name') in touch_name; g.ev(f'openStages({top - 1})')
        touch(.5, .45, hold=150); assert at() == top - 1 and still(), '少しの動きで移った'
        touch(.5, .53, .3, .7); assert at() == top - 1 and still(), '縦になぞって移った'
        r = g.p.eval_on_selector('#card .btns .main', 'e=>{const r=e.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]}'); x = r[0] / W; touch(x, x + .4 if x < .5 else x - .4, r[1] / H, hold=0); assert g.ev('screen') == 'stage' and at() == (top - 2 if x < .5 else top) and still(), ('出撃の上から', at(), g.ev('screen'))
        g.ev('openStages(1)'); touch(.2, .8); assert at() == 1 and still(), '1より前へ移った'
        if cleared > 5:
            g.ev('openStages(5)'); touch(.8, .2); assert at() == 6 and g.ev('stCh') == 2 and still(), '章をまたげない'; touch(.2, .8); assert at() == 5 and g.ev('stCh') == 1
            for _ in range(3): touch(.8, .3, step=3, ms=5)
            assert at() == 8 and still(), at()
            g.p.mouse.move(W * .3, H * .5); g.p.mouse.down(); g.p.mouse.move(W * .5, H * .5, steps=4); g.p.mouse.move(W * .75, H * .5, steps=4); g.p.mouse.up(); g.wait(500); assert at() == 7 and still(), 'マウス'
            g.ev('stSel=3;stHard=true;openStages(3)'); touch(.8, .2); assert at() == 4 and g.ev('stHard'), 'ハードのまま移る'
        g.ev('openStages(1)'); g.wait(100); g.tap('#stlist button[data-st="2"]'); assert at() == 2; g.p.locator('#rec').tap(); g.wait(200); assert g.p.is_visible('#modal'); touch(.8, .2); assert at() == 2; g.close()
    # 画面を回して見せているとき
    g = Game(b, {**robo([3, 20, 37, 36, 21], cleared=7), **CLR, 'rl': 30, 'goldGot': {**CLR['goldGot'], 'st': 7}}, tall=False, open=ALL); g.p.set_viewport_size({'width': 390, 'height': 844}); g.wait(300); g.ev("S.opt.view='wide';layout()"); g.home(); g.ev('openStages(4)'); g.wait(200); sp = g.ev('spin'); assert sp, '回っていない'
    cdp = g.c.new_cdp_session(g.p); ys = (650, 250) if sp > 0 else (250, 650); cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': 200, 'y': ys[0]}]})
    for i in range(1, 9): cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [{'x': 200, 'y': ys[0] + (ys[1] - ys[0]) * i / 8}]}); g.wait(12)
    cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []}); g.wait(500); assert g.ev('stSel') == 5, ('回転', g.ev('stSel'))
    g.close()


@test
def credits(b):
    """クレジット：タイトルと設定から開ける。絵と音楽をGeminiで作ったことが書いてあり、どの大きさの画面でもはみ出さない"""
    import build as bld; assert bld.CONTACT in bld.build('dev') and (bld.CONTACT in bld.build('prod')) == ('prod' in bld.CONTACT_IN)
    s = {**robo([3, 20, 37, 36, 21], cleared=20), **CLR, 'rl': 70}
    fit = "(()=>{const q=document.querySelector('#game').getBoundingClientRect(),b=document.querySelector('#mbox').getBoundingClientRect(),m=document.querySelector('.mbody');return b.top>=q.top-1&&b.bottom<=q.bottom+1&&m.scrollWidth<=m.clientWidth+1})()"
    for tall in (False, True):
        n = 'tall' if tall else 'wide'; g = Game(b, s, tall=tall, open=ALL); g.wait(900); g.shot('w7_title_' + n)
        for w, h in ((360, 640), (390, 844), (320, 568)) if tall else ((568, 320), (667, 375), (844, 390)):
            g.p.set_viewport_size({'width': w, 'height': h}); g.wait(350)
            assert g.p.evaluate("(()=>{const q=document.querySelector('#game').getBoundingClientRect(),a=['t-go','t-opt','t-credit'].map(i=>document.getElementById(i)),r=a.map(e=>e.getBoundingClientRect());return a.every(e=>e.scrollWidth<=e.clientWidth+1)&&r.every(x=>x.left>=q.left&&x.right<=q.right&&x.bottom<=q.bottom)&&r[1].right<=r[2].left&&r[0].bottom<=r[1].top})()"), (w, h)
            g.tap('#t-credit'); t = g.p.inner_text('#mbox'); assert t.count('Google Gemini') == 2 and '© 2026 ToMoreKey' in t and 'Claude' in t, t; assert g.p.evaluate(fit), (w, h); m = g.p.locator('#mbox .mail'); m.scroll_into_view_if_needed(); q = m.bounding_box(); assert m.get_attribute('href') == 'mailto:tomorekey1111@gmail.com' and m.inner_text() == 'tomorekey1111@gmail.com' and q['height'] >= 32 and q['x'] >= 0 and q['x'] + q['width'] <= w, (w, h, q); g.shot(f'w7_credit_{w}'); g.tap('#mbox .close'); assert not g.p.is_visible('#modal')
        g.home(); g.tap('#cfg'); g.ev("menuTab='set'") if g.ev("typeof menuTab!=='undefined'") else None; g.p.locator('#mtabs button', has_text='設定').tap(); g.p.locator('#mpane button', has_text='クレジット').tap(); g.wait(200); assert '音楽生成AI' in g.p.inner_text('#mbox'); g.tap('#mbox .close'); g.p.locator('#mpane button', has_text='クレジット').scroll_into_view_if_needed(); g.shot('w7_set_' + n); g.close()


@test
def extra_look(b):
    """見た目：塗装・名前・撮影・組み合わせの文字。保存に残り、書き出しと読みこみでも残る"""
    fit = "(()=>{const b=document.querySelector('#mbox').getBoundingClientRect(),q=document.querySelector('#game').getBoundingClientRect(),m=document.querySelector('.mbody');return b.bottom<=q.bottom+1&&b.right<=q.right+1&&m.scrollWidth<=m.clientWidth+1&&[...m.querySelectorAll('button')].filter(e=>e.offsetParent&&!e.closest('.pick1')).every(e=>e.scrollWidth<=e.clientWidth+1)})()"
    for tall in (False, True):
        n = 'tall' if tall else 'wide'; s = {**robo([3, 20, 37, 36, 21], cleared=20), **CLR, 'rl': 70, 'screws': 1000, 'ach': {}}; g = Game(b, s, tall=tall, open=ALL); g.home(); g.tap('#togarage', 500); g.shot('w6_gar_' + n); g.tap('#tolook', 200)
        for sl, i, f in (('body', 0, 0), ('legs', 5, 1), ('armR', 6, 2), ('head', 8, 0)): g.tap(f'.lkslots [data-s={sl}]'); g.tap(f'.pal [data-i="{i}"]'); g.tap(f'.fin [data-g="{f}"]'); g.tap('#paint-go')
        g.wait(300); g.shot('w6_paint_' + n); assert g.p.evaluate(fit), ('塗装', g.p.evaluate("[...document.querySelectorAll('.mbody button')].filter(e=>e.scrollWidth>e.clientWidth+1).map(e=>e.textContent)")); q = g.saved(); assert q['screws'] == 400 and sorted(x.get('c', '') for x in q['items'])[-4:] == ['00', '51', '62', '80'], [x.get('c') for x in q['items']]
        g.tap('.lkslots [data-s=legs]'); g.tap('#paint-off'); assert g.saved()['screws'] == 400 and sum('c' in x for x in g.saved()['items']) == 3
        g.tap('.lktabs [data-t=name]'); g.p.fill('#robo-name', 'ポンコツ<b>1号くんだよ'); g.tap('#name-go'); assert g.saved()['name'] == 'ポンコツb1号くんだ', g.saved()['name']; g.shot('w6_name_' + n)
        g.tap('.lktabs [data-t=photo]', 600); g.shot('w6_photo_' + n); assert g.p.evaluate(fit), '撮影'; g.p.locator('.pick1 [data-k=guts]').tap(); g.p.locator('.pick1 [data-k="17"]').tap(); g.wait(500); g.shot('w6_photo2_' + n)
        g.tap('.lktabs [data-t=share]'); t = g.p.input_value('#share-out'); assert t.startswith('TGHG1.'); g.p.fill('#share-in', t[:-3]); g.tap('#share-go'); assert '読めない' in g.p.inner_text('#modal'); g.p.fill('#share-in', t); g.shot('w6_share_' + n); assert g.p.evaluate(fit), '文字'; before = g.saved(); g.tap('#share-go', 2600); g.shot('w6_shade_' + n); assert g.ev('B.def.boss.name') == 'ポンコツb1号くんだの影'
        g.ev("B.foes[0].hp.body=1;S.opt.auto=true"); g.p.wait_for_selector('#resbox h2', timeout=30000); g.shot('w6_shadewin_' + n); q = g.saved(); assert all(q[k] == before[k] for k in ('items', 'screws', 'kills', 'xp')) and q['cnt']['shade'] == 1
        code = g.ev('exportSave()'); g.ev('openHome()'); g.wait(400); g.shot('w6_home_' + n); g.close(); g = Game(b, robo(1), open=ALL); g.ev(f"S=importSave('{code}').save;save()"); z = g.saved(); assert z['name'] == 'ポンコツb1号くんだ' and sorted(x['c'] for x in z['items'] if 'c' in x) == ['00', '62', '80'] and z['cnt']['shade'] == 1 and z['ach'].get('c20') == 1; g.close()


@test
def extra_reqs(b):
    """依頼：いつでも3件。勝つと進み、ごほうびがその場で入る。実績と称号が選べる"""
    for tall in (False, True):
        n = 'tall' if tall else 'wide'; s = {**robo([3, 1, 4, 1, 1], t=5, cleared=20), **CLR, 'rl': 99, 'kills': {'1': 9}, 'mats': {}}; g = Game(b, s, tall=tall, open=ALL); g.home(); g.wait(1200); g.shot('w6_ach0_' + n); g.ev('openTown()'); g.wait(300); g.shot('w6_town_' + n); g.tap('#toreq', 500); g.shot('w6_req_' + n); assert g.p.locator('.reqs>div').count() == 3; g.ev('closeModal()')
        g.ev("startBattle(1,true)"); g.wait(1800); win_boss(g); g.wait(200); q = g.saved(); assert q['reqs']['done'] == {'0': 1} or '0' in q['reqs']['done'], q['reqs']; g.shot('w6_reqwin_' + n)
        g.ev("openMenu('ach')"); g.wait(200); g.shot('w6_ach_' + n); assert g.p.locator('.achs button').count() == 61; g.tap('.achs [data-k=c20]'); assert g.saved()['title'] == 'c20'; assert g.p.evaluate("[...document.querySelectorAll('.achs button,#mtabs button')].every(e=>e.scrollWidth<=e.clientWidth+1)"); g.ev('openHome()'); g.wait(300); g.shot('w6_title_' + n); assert '金の糸の友だち' in g.p.inner_text('#htitle')
        t = g.ev('exportSave()'); g.ev(f"S=importSave('{t}').save;save()"); assert g.saved()['title'] == 'c20' and '0' in g.saved()['reqs']['done']; g.close()


@test
def fx_art(b):
    """エフェクトの絵：起動では読まず、使う所で全種類が描ける。絵がなくても動く。戦闘の数値と長さは変わらない"""
    for tall in (False, True):
        n = 'tall' if tall else 'wide'; g = Game(b, {**robo(5, cleared=25), **CLR, 'rl': 99, 'mats': {}}, tall=tall, open=ALL); assert g.ev("Object.keys(ART).filter(k=>k.startsWith('fx_')).length") == 18 and g.ev("Object.keys(ART).filter(k=>k.startsWith('fx_')).every(k=>artTier(k)===1)")
        g.ev("enter({stage:21,direct:true,def:areaDef({st:21,hard:false,a:areasOf(21)})})"); g.p.wait_for_timeout(1500); g.wait(3500); assert g.ev("Object.keys(ART).filter(k=>k.startsWith('fx_')).every(k=>IMG[k])"), '読めていない'
        # 54系列すべての当たり・弾・光線・斬撃と、全部の動きの知らせを描く
        for s in range(54): g.ev(f"FX.slash(300,200,60,{s});impact(420,200,{s});shotBody(ctx,{s},1);beamFx(ctx,100,200,400,200,8,beamRgb({s}),1);bits(400,200,6,{s});for(const p of V.parts.slice(-6))drawBit(ctx,p);for(const q of V.fx){{q.t=q.dur*.5;ctx.save();q.draw(ctx,.5);ctx.restore()}}V.fx=[];V.parts=[]")
        for i in range(8): g.ev(f"FX.boom(400,200,60);artAura({i},300,300,90,.5);shell(ctx,300,200,60,90,'120,200,255',{i})"); g.wait(60)
        assert g.ev("Object.keys(PARTS).filter(k=>KIND[k]==='shot'&&!SHOT_ART[PARTS[k].series]).length") == 0, '丸い玉のままの弾がある'
        g.ev("B.drones=[{t:9,k:0,i:0,p:'body',pow:0,aff:1},{t:9,k:1,i:0,p:'body',pow:0,aff:1}];B.wall=1;B.smoke=3;B.foes[0].mirT=3;B.foes[0].coldT=3;1"); g.wait(400); assert g.ev("artDrone(ctx,50,50,35,0)&&artDrone(ctx,50,50,10,0)&&artGull(ctx,50,50,9,true)&&artBall(ctx)&&artDeco(ctx,3,50,50,20)&&artFog(ctx,9,9,9,.1,'90,90,90')&&artChill(ctx,9,9,9,.1)"); g.shot('fx_props_' + n)
        g.wait(1500); g.ev("B.sure=9;B.sp=B.spNeed;doCommand('body')"); g.wait(250); g.shot('fx_cut_' + n); g.wait(1500); g.shot('fx_' + n); g.close()
        g = Game(b, {**robo(9, cleared=25), **CLR, 'rl': 99, 'mats': {}}, tall=tall, open=ALL); g.ev("Object.keys(ART).filter(k=>k.startsWith('fx_')).forEach(k=>delete ART[k])"); g.ev("enter({stage:3,direct:true,def:areaDef({st:3,hard:false,a:areasOf(3)})})"); g.wait(4500); g.ev("B.drones=[{t:9,k:0,i:0,p:'body',pow:0,aff:1}];B.wall=1;B.smoke=3;B.sure=9;doCommand('armR')"); g.wait(2500); g.close()


@test
def loot(b):
    """複数ドロップ：1〜5個の結果画面が、どの大きさでも収まる。切り替え、クセ選び、保存"""
    fit = "(()=>{const q=document.querySelector('#game').getBoundingClientRect(),r=document.querySelector('#resbox');return r.scrollHeight<=r.clientHeight+1&&[...r.querySelectorAll('.prize *,.gain *')].every(e=>{const b=e.getBoundingClientRect();return b.left>=q.left-1&&b.right<=q.right+1&&b.top>=q.top-1&&b.bottom<=q.bottom+1&&e.scrollWidth<=e.clientWidth+1||e.tagName==='CANVAS'||e.closest('.loot')&&b.right<=q.right+1&&b.bottom<=q.bottom+1||!b.width||getComputedStyle(e).display==='inline'})})()"
    for w, h in ((844, 390), (667, 375), (740, 360), (390, 844), (360, 640), (390, 600)):
        for n, hard in ((1, 0), (3, 1), (5, 0)):
            g = Game(b, {**robo(4, cleared=8), **CLR, 'rl': 60, 'kills': {'8': 9, 'h3': 4}, 'book': {}, 'kai': {}, 'mats': {}}, tall=h > w, open=ALL); g.p.set_viewport_size({'width': w, 'height': h}); g.p.wait_for_timeout(200); st = 3 if hard else 8
            g.ev(f"rollDrops=(b,s)=>SLOTS.slice(0,{n}).map(x=>x+'_0'+s);labAlt=(s,it)=>PARTS[it.p].slot==='head'?{{q:'plain',...(it.k?{{r:'plain'}}:{{}})}}:null;lastRun={{stage:{st},direct:true,hard:!!{hard}}};enter({{stage:{st},direct:true,def:areaDef({{st:{st},hard:!!{hard},a:areasOf({st})}})}})"); g.wait(1500)
            c0 = len(g.saved()['items']); g.ev("finish(true)"); g.wait(400); g.ev("document.querySelector('#talk')&&!document.querySelector('#talk').hidden&&document.querySelector('#talk-skip')?.click()"); g.wait(300); g.shot(f'loot_{w}x{h}_{n}'); q = g.saved(); assert len(q['items']) == c0 + n and g.p.locator('.loot button').count() == (n if n > 1 else 0) and g.p.evaluate(fit), (w, h, n, g.p.evaluate("[resbox.scrollHeight,resbox.clientHeight]"))
            for i in range(n if n > 1 else 0):
                x = g.p.locator('.loot button').nth(i); x.tap(); g.wait(60); assert x.get_attribute('aria-pressed') == 'true' and x.get_attribute('aria-label') == g.p.inner_text('.prize h2') and g.p.evaluate(fit), (w, h, n, i)
            if n > 1: g.p.locator('.loot button', has_text='').nth(0).tap(); g.p.locator('.qpick button').nth(1).tap(); u = [x for x in g.saved()['items'][c0:] if x['p'].startswith('head')][0]; assert u['q'] == 'plain'
            g.close()


@test
def loot_rate(b):
    """落ちる確率の表示：4か所を全部壊すと、戦闘中のボタンがどうたいも60%、3か所なら27%になる"""
    for tall in (False, True):
        g = Game(b, {**robo([4, 9, 3, 15, 27], cleared=20), **CLR, 'rl': 99}, tall=tall, open=ALL); g.home(); g.ev("lastRun={stage:3,direct:true,hard:false};enter({stage:3,direct:true,def:areaDef({st:3,hard:false,a:areasOf(3)})})"); g.p.wait_for_function("()=>window.__ev('B.state===\"command\"&&V.hold<=0&&rateShown()')", timeout=30000)
        see = lambda: g.p.evaluate("()=>[...document.querySelectorAll('#game button')].filter(e=>e.offsetWidth&&/^(どうたい|あたま|みぎうで|ひだりうで|きゃくぶ)/.test(e.innerText)).map(e=>e.innerText.replace(/\\s+/g,' '))")
        for q, want in ((['head', 'armR', 'armL'], '27%'), (['head', 'armR', 'armL', 'legs'], '60%')):
            for k in q: g.ev(f"B.foes[0].hp['{k}']=0")
            g.ev('refresh()')
            g.wait(500); t = [x for x in see() if x.startswith('どうたい') and '%' in x]; assert any(want in x.split() or want in x for x in t), (tall, want, see())
        g.shot(f'loot_rate_{tall}'); g.close()

@test
def feel(b):
    """手ごたえ：止める・とどめのスロー・傷・ぴったりガード。計算の結果は変えない"""
    for tall, calm in ((False, False), (True, False), (True, True)):
        g = Game(b, {**robo(22, t=5), **CLR, 'cleared': 6, 'rl': 60, 'seen': {'all': 1}, 'talk': {'all': 1}, 'kills': {'2': 9}}, tall=tall, calm=calm); g.home(); g.ev("startBattle(2,true)"); g.p.wait_for_function("()=>window.__ev('B&&B.state===\"command\"&&V.hold<=0&&V.walk<=0')", timeout=20000)
        assert g.ev("[woundLv(1),woundLv(.6),woundLv(.3),woundLv(0),wounded('@3',.5),wounded(null,.1),wounded(null,.9)]") == [0, 1, 2, 0, '@3~1^2', '~2^2', '^2']
        g.ev("for(const s of SLOTS){B.hp[s]=B.max[s]*.5;B.foes[0].hp[s]=B.foes[0].max[s]*.2}"); g.wait(250); g.shot(f'feel_{tall}_{calm}')
        q = g.ev("""(()=>{const e=t=>{V.gAt=B.time-t;return isJust({t:'foe',big:true,guard:true})};return [e(.3),e(.69),e(.8),isJust({big:false,guard:true}),isJust({big:true,guard:false})]})()"""); assert q == [True, True, False, False, False], q
        g.ev("V.txt=[];hurtFx({t:'foe',i:0,big:true,guard:true,just:true,p:'body',d:42},'tackle')"); assert g.ev("V.txt.some(x=>x.s==='ぴったり！')") and bool(g.ev("V.frz>0")) == (not calm)
        g.wait(500); n = g.ev("performance.now()"); g.ev("B.foes[0].hp.body=1;B.target={e:0,p:'body'};B.rng=()=>.5;V.hold=0;doCommand('armR')"); g.p.wait_for_selector('#result:not([hidden])', timeout=9000); m = g.ev("performance.now()") - n; assert m < 7500 and g.saved()['kills'].get('2') == 10, (round(m), g.saved()['kills'], g.p.inner_text('#resbox')[:80], calm, tall); g.close()


@test
def show(b):
    """ボスの登場・怒り・必殺の背景。登場しても、始まるまでの長さは変わらない。「動きをへらす」では出さない"""
    for tall, calm in ((False, False), (True, True)):
        g = Game(b, {**robo(22, t=3), **CLR, 'cleared': 25, 'rl': 90, 'seen': {'all': 1}, 'talk': {'all': 1}, 'kills': {str(i): 9 for i in range(1, 26)}}, tall=tall, calm=calm, open=ALL); g.home()
        for st in range(1, 26):
            g.ev(f"startBattle({st},true)"); assert bool(g.ev('entryNow()')) == (not calm), st
            q = g.ev("(()=>{let t=0;while(V.walk>0&&t<200){tick(1/30);render();t++}return [t/30,entryNow()]})()"); assert 1 < q[0] < 1.5 and q[1] is None, (st, q)
        assert not g.ev('!!V.rage'); g.ev("B.foes[0].hp.body=B.foes[0].max.body*.29;rageCheck()"); assert g.ev('!!V.rage'); g.wait(400)
        for s in range(0, 54): g.ev(f"ultOn({s},1);V.ult&&(V.ult.at-=.5);render()")
        assert bool(g.ev('!!V.ult')) == (not calm); g.close()


@test
def ease(b):
    """装備のおすすめ・ふり返り・見やすさと操作の設定"""
    for tall in (False, True):
        r = robo(1, t=1); r['items'] += [item(30 + i, p, t=2) for i, p in enumerate(['armR_03', 'armR_04', 'armL_04', 'armL_05', 'legs_02', 'body_04', 'head_05'])]
        g = Game(b, {**r, **CLR, 'cleared': 6, 'rl': 9, 'seen': {'all': 1}, 'talk': {'all': 1}, 'kills': {'4': 3}}, tall=tall); p = g.p; g.home(); a = g.ev('S.equip'); q = g.ev("(()=>{const s=JSON.stringify(S),r=recommend(4,false),t=recommend(4,false);return [JSON.stringify(S)===s,r.best>=r.from,SLOTS.map(k=>r.its[k].u).join()===SLOTS.map(k=>t.its[k].u).join(),SLOTS.every(k=>PARTS[r.its[k].p].slot===k)]})()"); assert q == [True] * 4, q
        g.ev('openStages(4)'); g.wait(100); g.tap('#rec', 50); p.wait_for_selector('#rec-go', timeout=20000); g.shot(f'rec_{tall}'); g.tap('#rec-go', 80); assert g.saved()['equip'] != a; g.tap('#rec-un', 80); assert g.saved()['equip'] == a; p.tap('.close')
        # 設定：4つとも、押すと残る。片手は縦画面だけ
        g.ev("openMenu('set')")
        for k in ('big', 'cvd', 'light'): p.locator('#ease-' + k).tap(); assert g.saved()['opt'][k] is True
        assert g.ev("['bigt','cvd'].every(c=>$('game').classList.contains(c))") and g.ev("hpCol(.1)!=='#ff5a3c'")
        for h in ('r', 'l', 'n'):
            p.locator('#hand-' + h).tap(); g.ev("startBattle(4,true)"); g.wait(120); c = g.ev("(()=>{const o=ACTS.map(a=>{const e=$('a-'+a);return [e.offsetLeft+e.offsetWidth/2,e.offsetTop+e.offsetHeight/2,e.offsetWidth/2]});let bad=0;for(let i=0;i<5;i++)for(let j=0;j<i;j++)if(Math.hypot(o[i][0]-o[j][0],o[i][1]-o[j][1])<o[i][2]+o[j][2]-3)bad++;return [bad,Math.min(...o.map(q=>q[0]-q[2])),Math.max(...o.map(q=>q[0]+q[2])),W]})()"); assert c[0] == 0 and c[1] >= 0 and c[2] <= c[3], (h, c)
            if tall and h != 'n': assert (c[1] > 120) if h == 'r' else (c[2] < 270), (h, c)
            g.shot(f'hand_{h}_{tall}'); g.ev("openMenu('set')")
        g.ev("S.opt.auto=true;S.opt.speed=2;startBattle(4,true)"); p.wait_for_selector('#result:not([hidden])', timeout=120000); p.wait_for_function("()=>!document.querySelector('#steal')"); g.tap('#look-back', 100); t = p.inner_text('#mbox'); assert '与えたダメージ' in t and 'みぎうで' in t; assert g.ev("$('mbox').scrollWidth<=$('mbox').clientWidth+1"); g.close()


@test
def steal(b):
    """うばう演出・ぬいつける演出・性能の棒。押すとすぐ終わり、結果は変わらない"""
    for tall, calm in ((False, False), (True, False), (True, True)):
        r = robo(22, t=3); r['items'][1]['t'] = 1; r['items'] += [item(30, 'armR_01'), item(31, 'armR_03', t=4)]
        g = Game(b, {**r, **CLR, 'cleared': 6, 'rl': 60, 'seen': {'all': 1}, 'talk': {'all': 1}, 'kills': {'2': 9}}, tall=tall, calm=calm); g.home(); p = g.p
        g.ev("openGarage('armR');gSel=30;drawGarage()"); g.wait(100); n = p.locator('#detail .stats div').count(); assert p.locator('#detail .sb').count() >= n - 2, (n, p.locator('#detail .sb').count()); assert p.locator('#detail .sb s.up').count() and p.locator('#detail .sb s.down').count()
        assert g.ev("$('detail').scrollHeight<=$('detail').clientHeight+1")
        q = g.ev("(()=>{const w=(...a)=>{const e=statBar('x',...a);return [parseFloat(e.children[0].style.width),parseFloat(e.children[1].style.width),e.children[1].className]};return [w(50,80,100,false,true),w(80,50,100,false,true),w(2,1,1,true,true),w(50,50,100,false,false)]})()"); assert q == [[50, 30, 'up'], [50, 30, 'down'], [50, 50, 'up'], [50, 0, 'down']], q
        g.tap('#equip', 60); assert g.ev("!!bot.sew") == (not calm) and g.ev("worn('armR').u") == 30; g.ev("gSlot='legs';gSel=S.equip.legs;drawGarage()"); g.wait(1300); assert g.ev("!bot.sew")
        g.ev("startBattle(2,true)"); g.wait(300); g.ev("rollDrops=()=>['armR_02','head_02','body_02'];B.state='win';V.hold=0;finish(true)"); a = g.saved(); assert len(a['items']) == 10
        if calm: assert not p.locator('#steal').count()
        else:
            assert p.locator('#steal').count() == 1; g.wait(500); g.shot(f'steal_{tall}'); p.locator('#steal').tap(); g.wait(60); assert not p.locator('#steal').count() and g.ev('screen') == 'result'
            g.ev("rollDrops=()=>['legs_02'];startBattle(2,true);B.state='win';finish(true)"); p.wait_for_function("()=>!document.querySelector('#steal')", timeout=5000)
        cut = lambda v: [{k: x[k] for k in x if k != 'm'} for x in v]; assert cut(g.saved()['items'][:10]) == cut(a['items']); g.close()   # m は、いっしょに倒した数


@test
def shine(b):
    """育てたパーツ：体は塗らず、★と調整はキラキラで見せる。★が増えると、前と後を見せる（操作のじゃまはしない）"""
    for tall, calm in ((False, False), (True, False), (True, True)):
        r = robo(22); its = r['items']; its[0]['t'] = 5; its[1]['n'] = {'power': 4}; its[2].update(t=3, n={'crit': 4}); its += [item(40, 'armR_01', t=2), item(41, 'armR_01'), item(42, 'armR_01'), item(43, 'armR_01'), item(44, 'armR_01'), item(45, 'armR_025', t=5)]
        g = Game(b, {**r, **CLR, 'cleared': 6, 'rl': 30, 'screws': 900}, tall=tall, calm=calm); g.home()
        assert g.ev("[tintOf(worn('head')),tintOf(worn('armR')),tintOf(worn('armL')),tintOf(worn('body'))]") == ['@3', None, '@2', None]
        q = g.ev("shinesOf(wornAll())"); assert q['armR'] == {'lv': 0, 'col': '#e2402a', 'few': False} and q['head']['lv'] == 3 and q['armL'] == {'lv': 2, 'col': '#8a3fd1', 'few': False} and q['body'] is None, q
        assert g.ev("tintOf(itemOf(S,45))") is None and g.ev("shineOf(itemOf(S,45)).lv") == 3 and g.ev("tintOf(worn('head'),'#fff|1|0')") == '#fff|1|0@3'
        # 顔の上では光らせない
        bad = g.ev("Object.keys(PARTS).filter(k=>PARTS[k].slot==='head'&&IMG[k]&&FACE[PARTS[k].series]).filter(k=>{const f=FACE[PARTS[k].series];return shineAt(k).some(([x,y])=>((x-f[0])/f[2])**2+((y-f[1])/f[3])**2<1)})"); assert not bad, bad
        n = g.ev("(()=>{let n=0;const o=star;star=(...a)=>{n++;o(...a)};const c=document.createElement('canvas').getContext('2d');for(let i=0;i<60;i++)drawRobot(c,100,200,1,seriesOf(),{t:i*.1,shine:shinesOf(wornAll()),tint:tintsOf(wornAll())});star=o;return n})()"); assert (n == 0) if calm else (n > 60), (calm, n)
        g.ev("openGarage('armR');gSel=40;drawGarage()"); g.wait(150); assert g.p.locator('.pc.s3').count() == 1; g.tap('#stack', 150)
        for x in g.p.locator('#mbox .grid button').all(): x.tap()
        g.tap('#pick-go', 200); assert '★3になった' in g.p.inner_text('#starup') and '特性' in g.p.inner_text('#starup'); g.shot(f'starup_{tall}_{calm}'); assert not g.p.is_visible('#modal') and g.p.locator('.pc.s2').count() == 1
        g.tap('#equip', 100); assert g.ev("worn('armR').u") == 40; g.p.wait_for_selector('#starup', state='hidden', timeout=5000); g.close()


@test
def life(b):
    """光と影・ザコの気持ち・ルルのひとこと・ホームの景色。「うごきを軽く」「動きをへらす」では、ひかえる"""
    for tall, calm in ((False, False), (True, False), (True, True)):
        g = Game(b, {**robo(22, t=3), **CLR, 'cleared': 12, 'rl': 60, 'seen': {'all': 1}, 'talk': {'all': 1}}, tall=tall, calm=calm); g.home()
        for h, part in ((8, 'day'), (17, 'evening'), (22, 'night')): assert g.ev(f'dayPart({h})') == part
        assert [g.ev(f'seasonOf({m})') for m in (0, 3, 7, 10, 11)] == ['snow', 'petal', 'mote', 'leaf', 'snow'] and g.ev("['day','evening','night'].includes($('hbg').dataset.part)"); assert g.ev('lightKey()') == 0
        g.tap('#hlulu', 200); assert len(g.p.inner_text('#hsay')) > 4   # ホームのルルは、押すと話す
        g.ev("startBattle(4,false)"); g.p.wait_for_function("()=>window.__ev('B&&B.state===\"command\"&&V.hold<=0&&V.walk<=0')", timeout=20000); assert g.ev("lightKey()>0&&lit(null).startsWith('^')"); g.ev("S.opt.light=true"); assert g.ev("lit('x')") == 'x'; g.ev("S.opt.light=false")
        g.ev("mobFell(0)"); assert g.ev("B.foes.length<2||mobMood(1,V.t)==='shock'"); assert g.ev("mobMood(0,V.t+2)") == 'angry'; g.ev("B.foes[0].hp.body=B.foes[0].max.body*.2"); assert g.ev("mobMood(0,V.t+2)") == 'scared'; assert (g.ev("moodPose('scared',1,0)") is None) == calm
        g.ev("V.lu={};V.luAt=-9;luluCall('broke')"); assert g.p.is_visible('#lusay') and '壊しました' in g.p.inner_text('#lusay'); g.wait(200); g.shot(f'life_{tall}_{calm}'); g.ev("$('lusay').hidden=true;luluCall('broke')"); assert not g.p.is_visible('#lusay')
        g.ev("luluCall('pinch')"); g.wait(400); q = g.ev("(()=>{const a=$('lusay').getBoundingClientRect(),r=$('game').getBoundingClientRect();return a.left>=r.left&&a.right<=r.right&&a.bottom<=r.bottom&&a.height<60})()"); assert q; g.close()


@test
def long(b):
    """見た目の変更・広場・挑戦・アルバム・思い出・街の反応・勝ち抜き戦。強さは変わらず、保存と書き出しで残る"""
    fit = "(()=>{const b=document.querySelector('#mbox').getBoundingClientRect(),q=document.querySelector('#game').getBoundingClientRect(),m=document.querySelector('.mbody');return b.bottom<=q.bottom+1&&b.right<=q.right+1&&m.scrollWidth<=m.clientWidth+1&&[...m.querySelectorAll('button')].filter(e=>e.offsetParent).every(e=>e.scrollWidth<=e.clientWidth+1)})()"
    for tall in (False, True):
        n = 'tall' if tall else 'wide'; bk = {f'{s}_0{i}': ['plain'] for s in SLOTS for i in (1, 2, 3, 5, 14)}
        g = Game(b, {**robo(3, t=4), **CLR, 'cleared': 12, 'rl': 99, 'name': 'ツギ', 'mats': {}, 'book': bk, 'kills': {str(i): 4 for i in range(2, 13)}, 'seen': {'all': 1}, 'talk': {'all': 1}, 'town': {'craft': 2, 'scrap': 2}}, tall=tall, open=ALL); p = g.p; g.home()
        st = g.ev("JSON.stringify(SLOTS.map(s=>statsOf(worn(s))))"); g.tap('#togarage', 400); g.tap('#tolook', 200); g.tap('.lktabs [data-t=skin]', 300)
        for s, i in (('head', 14), ('body', 5), ('legs', 1)): g.tap(f'.lkslots [data-s={s}]', 60); g.tap(f'.skins [data-id="{s}_0{i}"]', 60)
        g.wait(400); g.shot('l7_skin_' + n); assert p.evaluate(fit), '姿'; assert g.ev("SLOTS.map(s=>seriesOf()[s])") == [14 if s == 'head' else 5 if s == 'body' else 1 if s == 'legs' else 3 for s in SLOTS]; assert g.ev("JSON.stringify(SLOTS.map(s=>statsOf(worn(s))))") == st
        g.tap('.lktabs [data-t=park]', 200)
        for i in range(3): g.tap(f'.park [data-i="{i}"]', 80)
        g.wait(300); g.shot('l7_park_' + n); assert p.evaluate(fit), '広場'; assert len(g.saved()['mem']['park']) == 3
        g.ev("S.mem.chal=Object.fromEntries(Array.from({length:18},(_,i)=>[i+2,7]));closeModal();openTown()"); g.wait(900); g.shot('l7_town_' + n); assert g.ev("decoOn(S).length") == 6; g.ev("S.mem.chal={}")
        assert g.ev("wearSay(S,'lab').length") >= 1 and g.ev("wearSay(S,'mill').length") == 0
        g.ev("openStages(1)"); g.wait(200); g.shot('l7_st_' + n); assert p.evaluate("['rec','chal'].every(i=>{const e=document.getElementById(i);return e.scrollWidth<=e.clientWidth+1})"); g.tap('#chal', 200); g.shot('l7_chal_' + n); assert p.locator('.chals>div').count() == 3; g.ev('closeModal()')
        g.ev("lastRun={stage:13,direct:true,hard:false};enter({stage:13,direct:true,def:areaDef({st:13,hard:false,a:areasOf(13)})})"); g.wait(1800); win_boss(g); g.wait(200); q = g.saved(); g.shot('l7_win_' + n); assert q['mem']['chal'].get('13', 0) > 0 and q['mem']['album'] and sum(x.get('m', 0) for x in q['items']) == 5, q['mem']
        g.ev("openMenu('book')"); g.wait(200); g.shot('l7_book_' + n); g.tap('#album', 700); g.shot('l7_album_' + n); assert p.locator('.album figure').count() == 1; g.ev('closeModal()')
        g.ev("openGarage('head')"); g.wait(200); g.tap('#more', 200); assert 'いっしょに倒したボス' in p.inner_text('#mbox'); g.ev('closeModal()')
        # 勝ち抜き戦：2人。耐久を持ちこす。パーツやネジは動かない
        t = [g.ev(f"shareText({{rl:9,name:'{x}'}},wornAll())") for x in ('あお', 'きい')]; g.tap('#tolook', 200); g.tap('.lktabs [data-t=share]', 200)
        for x in t: p.fill('#share-in', x); g.tap('#pal-add', 60)
        g.ev("$('gaunt-go').scrollIntoView()"); g.shot('l7_pal_' + n); assert p.evaluate(fit), '登録'; a = g.saved(); assert len(a['mem']['pals']) == 2; g.tap('#gaunt-go', 2200); assert g.ev('B.def.boss.name') == 'あおの影'
        g.ev("B.foes[0].hp.body=1;B.hp.body=B.max.body*.5;S.opt.auto=true"); p.wait_for_selector('#resbox h2', timeout=30000); g.wait(200); g.shot('l7_g1_' + n); p.locator('#resbox .main').tap(); g.wait(2200); assert g.ev('B.def.boss.name') == 'きいの影' and g.ev('B.hp.body/B.max.body') < .62
        g.ev("B.foes[0].hp.body=1"); p.wait_for_selector('#resbox h2', timeout=30000); g.wait(200); g.shot('l7_g2_' + n); assert '全員に勝った' in p.inner_text('#resbox'); q = g.saved(); assert q['mem']['best'] == 2 and all(q[k] == a[k] for k in ('items', 'screws', 'kills', 'xp'))
        c = g.ev('exportSave()'); z = g.ev(f"JSON.stringify(importSave('{c}').save.mem)"); assert json.loads(z) == q['mem'], (z, q['mem']); g.close()


@test
def boss_talk(b):
    """ボスとの会話は、ステージの入口ではなく、ボスのエリアに入るときに1回だけ。負けてやり直しても、二度は出ない"""
    for tall in (False, True):
        g = Game(b, {**robo(3, t=4, cleared=4), 'rl': 40, 'talk': {'hello': 1, 'more': 1, 'more2': 1}, **CLR}, tall=tall); p = g.p; g.home(); assert abs(g.ev("hbot.x-(tall?W:W<840?W-394:W-436)/2")) < 1
        g.ev("startBattle(5)"); g.wait(300); assert g.ev('screen') == 'battle' and not p.is_visible('#talk')
        g.ev("S.trip.a=areasOf(5)-1;S.trip.route='near';startArea()"); g.wait(200); assert g.ev('screen') == 'battle' and not g.ev('B.isBoss')
        g.ev("S.trip.a=areasOf(5);startArea()"); g.wait(700); assert p.locator('#talk').get_attribute('data-id') == 'a5'; g.shot(f'bosstalk_{tall}'); p.evaluate("document.querySelector('#tkskip').click()"); g.wait(300); assert g.ev('screen') == 'battle' and g.ev('B.isBoss') and g.saved()['talk'].get('a5') == 1
        g.ev("startArea()"); g.wait(200); assert g.ev('screen') == 'battle' and not p.is_visible('#talk'); g.close()


@test
def stack(b):
    """自動で重ねる：設定は、はじめはOFF。ONなら、ボスでもガチャでも、その場で重なって保存される"""
    for tall in (False, True):
        r = robo(2, cleared=6); bk = {}; QA = "rollDrops=()=>['armR_02','head_02'];labAlt=()=>null;lastRun={stage:2,direct:true,hard:false};enter({stage:2,direct:true,def:areaDef({st:2,hard:false,a:areasOf(2)})});B.state='win';finish(true)"
        g = Game(b, {**r, **CLR, 'book': bk, 'mats': {}, 'gold': 40}, tall=tall, open=ALL); p = g.p; g.home(); g.ev("for(const s of SLOTS)S.book[s+'_02']=quirksOf(s).slice();save()"); assert not g.ev('S.opt.stack')
        g.ev(QA); g.wait(200); assert len(g.saved()['items']) == 7; g.ev("openMenu('set')"); p.locator('#stack-1').tap(); assert g.saved()['opt']['stack'] is True; g.ev("$('stack-1').scrollIntoView()"); g.shot(f'stack_set_{tall}')
        n = g.saved(); g.ev(QA); g.wait(200); q = g.saved(); assert len(q['items']) == 7 and sum(x['t'] for x in q['items']) + sum(x['f'] for x in q['items']) == 2, q['items']; p.wait_for_function("()=>!document.querySelector('#steal')"); t = p.inner_text('.prize'); assert '自動で重ねた' in t, t; g.shot(f'stack_win_{tall}')
        assert p.evaluate("(()=>{const r=document.querySelector('#resbox');return r.scrollHeight<=r.clientHeight+1&&[...r.querySelectorAll('.prize *')].every(e=>e.tagName==='CANVAS'||e.scrollWidth<=e.clientWidth+1||getComputedStyle(e).display==='inline')})()")
        g.ev("S.items=S.items.filter(x=>x.u<6);openHut('gold')"); g.wait(200); g.ev("(()=>{const r=[{rank:'normal',...gainPart(S,'legs_02')}];autoStack(r);save();play(r,'gold')})()"); p.wait_for_selector('#g-next', timeout=9000); g.wait(200); assert '自動で重ねた' in p.inner_text('#gshow') and not p.locator('#g-equip').count() and len(g.saved()['items']) == 5; g.shot(f'stack_g_{tall}'); g.close()

@test
def stack_part(b):
    """ガレージの自動重ね：全体とパーツごと。ボタンが何とも重ならず、窓がはみ出さない。印が出て、保存・書き出し・ボス戦に効く"""
    for w, h in ((390, 844), (360, 640), (390, 740), (844, 390), (667, 375)):
        tall = h > w; r = robo(2, cleared=6); r['items'].append(item(6, 'armR_02')); g = Game(b, {**r, **CLR, 'book': {}, 'mats': {}, 'gold': 40}, tall=tall, open=ALL); p = g.p; p.set_viewport_size({'width': w, 'height': h}); g.wait(200); g.home(); g.ev("for(const s of SLOTS)S.book[s+'_02']=quirksOf(s).slice();save();gSlot='armR';gSel=0;openGarage()"); g.wait(300)
        assert p.evaluate("(()=>{const R=e=>e.getBoundingClientRect(),t=R(document.querySelector('#tostack')),q=R(document.querySelector('#game'));return t.left>=q.left&&t.right<=q.right&&[...document.querySelectorAll('#tolook,#setfx,#gsets button,#slots,#load,#rl,#gback,#q-garage')].every(e=>{const a=R(e);return !a.width||a.right<=t.left+1||a.left>=t.right-1||a.bottom<=t.top+1||a.top>=t.bottom-1})})()"), ('重なり', w, h); g.shot(f'stk_btn_{w}')
        fit = "(()=>{const m=document.querySelector('#mbox'),q=document.querySelector('#game').getBoundingClientRect(),b=m.getBoundingClientRect();return b.top>=q.top-1&&b.bottom<=q.bottom+1&&[...m.querySelectorAll('button,p,h3')].every(e=>e.scrollWidth<=e.clientWidth+1)})()"
        p.locator('#tostack').tap(); assert p.evaluate(fit), (w, h); assert '重ねずに残す' in p.inner_text('#stk-now'); p.locator('#stack-1').tap(); assert 'その場で' in p.inner_text('#stk-now'); p.locator('#stk-off').tap(); assert '重ねずに残す' in p.inner_text('#stk-now'); g.shot(f'stk_win_{w}'); p.locator('#mbox .close').tap(); g.wait(200)
        s = g.saved(); assert s['opt']['stack'] is True and s['stk'] == {'armR_02': 0} and 'する' in p.text_content('#tostack') and p.locator('#plist .stk0').count() == 2; g.shot(f'stk_mark_{w}')
        QA = "rollDrops=()=>['armR_02','head_02'];labAlt=()=>null;lastRun={stage:2,direct:true,hard:false};enter({stage:2,direct:true,def:areaDef({st:2,hard:false,a:areasOf(2)})});B.state='win';finish(true)"
        g.ev(QA); g.wait(200); n = [x['p'] for x in g.saved()['items']]; assert n.count('armR_02') == 3 and n.count('head_02') == 1, n
        assert g.ev("importSave(exportSave()).save.stk") == {'armR_02': 0}; g.ev("S.stk={armR_02:1,zzz:1,head_02:5}"); assert g.ev("importSave(exportSave()).save.stk") == {'armR_02': 1}; g.ev("S.stk={armR_02:0};S.opt.stack=false;save();openGarage()"); g.wait(200)
        p.locator('#more').tap(); g.ev("$('stk-on').scrollIntoView()"); p.locator('#stk-on').tap(); assert p.evaluate(fit); g.shot(f'stk_more_{w}'); p.locator('#mbox .close').tap(); g.wait(150); g.ev(QA); g.wait(200); n = [x['p'] for x in g.saved()['items']]; assert n.count('armR_02') == 3 and n.count('head_02') == 2, n
        g.ev("S.stk={armR_02:0,head_02:1};openGarage();openStack()"); p.locator('#stk-clear').scroll_into_view_if_needed(); p.locator('#stk-clear').tap(); assert g.saved()['stk'] == {} and not p.locator('#stk-clear').count(); g.close()


def main():
    tmp = Path(tempfile.mkdtemp()) / 'i.html'; subprocess.run([sys.executable, str(R / 'tools/build.py'), str(tmp), '--variant', 'dev'], check=True, stdout=subprocess.DEVNULL)
    PAGE.write_text(tmp.read_text(encoding='utf-8').replace('const CALM = matchMedia', 'window.__ev=s=>eval(s);const CALM = matchMedia', 1), encoding='utf-8'); bad = 0
    if out: out.mkdir(parents=True, exist_ok=True)
    try:
        with sync_playwright() as pw:
            exe = shutil.which('google-chrome'); b = pw.chromium.launch(executable_path=exe) if exe else pw.chromium.launch()
            for f in TESTS:
                if only and only not in f.__name__: continue
                try: f(b); print('ok  ', f.__name__)
                except Exception as e: bad += 1; print('FAIL', f.__name__, 'L' + '・'.join(str(x.lineno) for x in traceback.extract_tb(e.__traceback__) if 'tools' in x.filename)[-30:], type(e).__name__, str(e)[:600])
            b.close()
    finally: PAGE.unlink(missing_ok=True)
    print('RESULT', 'NG' if bad else 'OK'); sys.exit(bool(bad))


if __name__ == '__main__': main()
