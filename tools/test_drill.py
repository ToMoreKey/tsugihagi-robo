"""はじめての人のための案内のテスト（練習場・開いたときの案内・ノート・負けたときのひとこと）:  python3 tools/test_drill.py [画像の保存先] [--only 名前]
画面を実際に押して進める。待ち時間は、計算だけを先に進めて短くする"""
import json, random
import test_update2 as T
from test_update2 import test, Game, item, robo, CLR, SLOTS
T.PAGE = T.R / '_test_drill.html'; T.TESTS.clear()
SEEN = {'meet1': 1, 'meet2': 1, 'hello': 1, 'more': 1, 'more2': 1}
# 画面の中だけで使う道具。fast=次に押せるときまで進める bub=吹き出しのしらべ card=札のしらべ
JS = """window.__t={
 fast(n=3000){let i=0;while(i++<n&&B&&!(DR&&DR.card)&&!(B.state==='command'&&V.hold<=0&&V.walk<=0)&&screen==='battle')tick(1/30);return i},
 box(e){const r=e.getBoundingClientRect();return [r.left,r.top,r.right,r.bottom]},
 hit(a,b){return Math.min(a[2],b[2])-Math.max(a[0],b[0])>3&&Math.min(a[3],b[3])-Math.max(a[1],b[1])>3},
 bub(){const g=$('guide');if(g.hidden)return null;const b=__t.box(g),q=__t.box($('game')),r=document.createRange();r.selectNodeContents(g.firstChild);const tops=new Set([...r.getClientRects()].map(x=>Math.round(x.top/4)));const hl=[...document.querySelectorAll('.hl')].filter(e=>e.offsetParent!==null);
  return {text:g.firstChild.textContent,lines:tops.size,hl:hl.length,over:hl.filter(e=>__t.hit(b,__t.box(e))).map(e=>e.id||e.className),out:b[0]<q[0]-1||b[1]<q[1]-1||b[2]>q[2]+1||b[3]>q[3]+1,cut:g.scrollWidth>g.clientWidth+1||g.scrollHeight>g.clientHeight+1}},
 card(){const c=document.querySelector('.dc'),q=__t.box($('game')),b=__t.box(c);return {text:c.innerText,out:b[0]<q[0]-1||b[1]<q[1]-1||b[2]>q[2]+1||b[3]>q[3]+1,cut:c.scrollHeight>c.clientHeight+1||c.scrollWidth>c.clientWidth+1,wide:[...c.querySelectorAll('*')].filter(e=>e.scrollWidth>e.clientWidth+1&&getComputedStyle(e).display!=='inline'&&e.tagName!=='CANVAS').map(e=>e.className||e.tagName)}}}"""


def new(b, tall=False, at=1, **k):
    """姿を選んだあと、練習場の at 課から始まるセーブ"""
    g = Game(b, {**robo(22), 'seen': {}, 'talk': dict(SEEN), 'rl': 1, 'screws': 0, 'story': {}, 'drill': {'at': at, 'ok': {}, 'end': '', 'said': 1}, **CLR, **k}, tall=tall); g.ev(JS); g.home(); return g


def bubble(g, tag=''):
    q = g.ev('__t.bub()'); assert q and q['lines'] <= 2 and not q['over'] and not q['out'] and not q['cut'], (tag, q); assert all(len(x) <= 22 for x in q['text'].split('\n')), (tag, q['text']); return q


def fit(g, tag=''): q = g.ev('__t.card()'); assert not q['out'] and not q['cut'] and not q['wide'], (tag, q); return q


COURSE = (1, 3, 4, 7)   # はじめての人が通る課。残りは、ノートから入る


def lesson(g, n, stop=None, card=None, tag='', runs=False):
    """n 課を、光っている所を押して終わりまで進める。stop・card は、止まるたび・札が出るたびに呼ぶ"""
    assert g.ev('DR&&DR.n') == n, (n, g.ev('DR&&DR.n')); k = 0
    def moving(i):   # 時間が動いているあいだの文
        if runs and g.p.is_visible('#guide'): g.wait(40); bubble(g, (n, i, 'run')); g.shot(f'{tag}{n}_{i:02d}r')
    if runs: g.ev('for(let i=0;i<55;i++)tick(1/30)'); g.wait(40); assert g.p.is_visible('#guide') or n == 8, n; moving(0)
    for _ in range(60):
        g.ev('__t.fast()'); g.wait(30)
        if g.p.is_visible('#dcard'):
            k += 1; g.wait(80); fit(g, (n, k)); g.shot(f'{tag}{n}_{k:02d}c')
            if card: card()
            for q in ('#dr-swap', '#dr-equip', '#dr-try'):
                if g.p.is_visible(q): g.tap(q, 60); break
            else: return
            continue
        if g.ev("B.state!=='command'||V.hold>0"): continue
        if g.p.is_visible('#guide'):
            k += 1; bubble(g, (n, k)); g.shot(f'{tag}{n}_{k:02d}')
            if stop: stop()
            if not g.ev("DR&&!DR.card&&B.state==='command'&&V.hold<=0"): continue
            h = [e for e in g.p.locator('#battle .hl').all() if e.is_visible()]; assert h, (n, '光る所がない', g.ev('__t.bub()')); h[0].tap(); moving(k)
        else:   # 卒業試験。大技の直前だけガード
            if stop: stop()
            if g.ev('!B||!!DR.card'): continue   # 連打の間に、決着していた
            f = g.ev('[B.foes[0].big,B.foes[0].left]'); a = 'guard' if f[0] and f[1] < 1.6 else 'body' if g.p.is_enabled('#a-body') else 'head' if g.p.is_enabled('#a-head') else 'armL' if f[0] and f[1] < 4 else 'armR'
            if g.ev("B.state==='command'&&V.hold<=0&&!DR.card"): g.p.tap('#a-' + a)
    raise AssertionError(f'{n}課が終わらない')


@test
def drill_all(b):
    """はじめての4課と、ノートからの8課を、縦と横で最後まで。文は2行まで、押す所を隠さない、札がはみ出さない。4課を終えるとステージ1へ"""
    for tall in (False, True):
        g = new(b, tall); t = 't' if tall else 'w'
        for i, n in enumerate(COURSE):
            assert f'{i + 1}/4' in g.p.inner_text('#skip'); lesson(g, n, tag=t, runs=True); assert g.saved()['drill']['ok'].get(str(n)) == 1; assert ('旅に出る' in g.p.inner_text('#dr-next')) == (n == 7); g.tap('#dr-next', 200)
        s = g.saved(); assert s['drill']['end'] == 'done' and g.ev('screen') == 'stage' and '出撃' in bubble(g)['text']; g.shot(f'{t}9_stage'); assert g.p.locator('#card .btns .main.hl').count() == 1
        g.ev("openDrill(1,'note')")   # ノートからは、8課をつづけて練習できる
        for n in range(1, 9): lesson(g, n, tag=t + 'n', runs=True); g.tap('#dr-next' if n < 8 else '#dr-go', 200)
        assert g.ev('screen') == 'menu' and len(g.saved()['drill']['ok']) == 8; g.close()


@test
def drill_keep(b):
    """練習場の前と後で、本編のセーブは変わらない（進み具合と、見た案内だけが変わる）"""
    g = new(b, at=1, screws=777, kills={'1': 2}, cleared=1, xp=13); g.ev('save()'); a = g.saved()
    for n in COURSE: lesson(g, n); g.tap('#dr-next', 150)
    z = g.saved(); assert {k for k in z if z[k] != a.get(k)} <= {'drill', 'seen'}, {k: (a.get(k), z[k]) for k in z if z[k] != a.get(k)}
    assert g.ev("ride===null&&DR===null&&worn('armR').p") == 'armR_022'; d = g.ev('importSave(exportSave()).save'); assert d['drill']['end'] == 'done' and len(d['drill']['ok']) == 4 and d['seen'].get('big') == 1; g.close()


@test
def drill_stop(b):
    """とちゅうで閉じたら、その課の最初から。タイトルに、どこまで進んだかを出す。前の8課のとちゅうの人は、次の課へ"""
    g = new(b)
    for i, n in enumerate(COURSE):
        g.ev(f'openDrill({n})'); g.ev('__t.fast()'); g.wait(40); h = [e for e in g.p.locator('#battle .hl').all() if e.is_visible()]; h[0].tap(); g.wait(60)   # 1つ押したところで閉じる
        assert g.saved()['drill']['at'] == n; g.reload(); g.ev(JS); assert f'{i + 1}/4' in g.p.inner_text('#t-note'); g.home(); assert g.ev('[DR.n,DR.i,DR.log.length]') == [n, -1, 0]
    lesson(g, 7); g.tap('#dr-next'); g.reload(); g.home(); assert g.ev('screen') == 'home'; g.close()
    for old, now in ((2, 3), (5, 7), (6, 7)): g = new(b, at=old); assert g.ev('DR.n') == now; g.close()
    g = new(b, at=8); assert g.ev('screen') == 'home' and g.ev('S.drill.end') == 'done'; g.close()


@test
def drill_skip(b):
    """1課だけとばす、全部とばす。とばした課の案内は、本編で出る"""
    for tall in (False, True):
        g = new(b, tall); lesson(g, 1); g.tap('#dr-next', 100)
        for n, to in ((3, 4), (4, 7), (7, 0)):
            g.ev('__t.fast()'); g.tap('#skip', 80); assert g.p.is_visible('#skip-one'); g.shot(f"{'t' if tall else 'w'}_skip"); g.tap('#skip-no'); assert g.ev('DR.n') == n; g.tap('#skip', 60); g.tap('#skip-one', 200); assert not to or g.ev('DR.n') == to
        s = g.saved(); assert s['drill']['end'] == 'skip' and s['drill']['ok'] == {'1': 1} and s['seen'] == {'arm': 1} and g.ev('screen') == 'home', s; assert '出撃' in g.p.inner_text('#guide'); g.close()
    # 札が出ているあいだも、とばせる
    g = new(b, True, at=7); g.p.wait_for_function("()=>window.__ev('DR&&DR.n===7')")
    for _ in range(12):
        g.ev('__t.fast()'); g.wait(40)
        if g.p.is_visible('#dr-swap'): break
        h = [e for e in g.p.locator('#battle .hl').all() if e.is_visible()]; h[0].tap()
    g.tap('#dr-swap', 60); g.tap('#dr-skip', 60); assert g.p.is_visible('#skip-one'); g.tap('#skip-no', 60); assert g.p.is_visible('#dr-equip'); g.tap('#dr-skip', 60); g.tap('#skip-one', 100); assert g.ev('screen') == 'home' and g.ev('ride===null'); g.close()
    g = new(b); g.wait(200); g.tap('#skip', 60); g.tap('#skip-all', 200); assert g.ev('screen') == 'home' and g.saved()['drill']['end'] == 'skip' and g.ev('ride===null'); g.reload(); g.home(); assert g.ev('screen') == 'home'
    # とばした人には、いままでの戦闘の案内が出る
    g.ev("S.opt.speed=2;S.talk.a1=1;startBattle(1)"); g.p.wait_for_function("()=>window.__ev('B&&B.state===\"command\"&&V.hold<=0&&V.walk<=0')", timeout=15000); g.wait(80); assert 'みぎうで' in g.p.inner_text('#guide'); g.close()


@test
def drill_turn(b):
    """どの場面で画面を回しても、文・光・札が消えず、そのまま進める"""
    g = new(b); size = [{'width': 390, 'height': 844}, {'width': 844, 'height': 390}]; k = [0]
    def turn():
        a = g.ev('__t.bub()'); g.p.set_viewport_size(size[k[0] % 2]); k[0] += 1; g.wait(180); assert g.ev('tall') == bool(k[0] % 2); z = g.ev('__t.bub()'); assert (a is None) == (z is None) and (a is None or a['hl'] == z['hl']), (a, z)
        if z: bubble(g, 'turn')
    def flip(): t = g.p.inner_text('.dc h2'); g.p.set_viewport_size(size[k[0] % 2]); k[0] += 1; g.wait(220); assert g.p.inner_text('.dc h2') == t; fit(g, 'turn')
    for n in COURSE: lesson(g, n, stop=turn, card=flip); g.tap('#dr-next', 150)
    assert g.ev('screen') == 'stage'; g.close()


@test
def drill_mash(b):
    """ちがう所を連打しても止まらない。2回まちがえるか、8秒たつと、指の印が出る"""
    rnd = random.Random(7)
    for tall in (False, True):
        g = new(b, tall); w, h = (390, 844) if tall else (844, 390)
        def mash():
            for _ in range(7):
                if not g.p.is_visible('#skip-no'): g.p.touchscreen.tap(rnd.uniform(4, w - 4), rnd.uniform(4, h - 4))   # 「とばす」の確認が出たら、そこで止める
            for q in 'jfkl ': g.p.keyboard.press('Space' if q == ' ' else q)
            g.wait(30)
            if g.p.is_visible('#skip-no'): g.tap('#skip-no', 40)
        for n in COURSE: lesson(g, n, stop=mash); assert g.ev('!DR.les.free||DR.log.length>0'); g.tap('#dr-next', 150)
        g.close()
    g = new(b); g.ev('__t.fast()'); g.wait(60); assert not g.p.is_visible('#hand')
    for _ in range(2): g.p.locator('#a-guard').tap(force=True); g.wait(60)
    g.wait(60); assert g.p.is_visible('#hand'); g.shot('w_hand'); x = g.ev("[__t.box($('hand')),__t.box($('a-armR'))]"); assert x[1][0] < x[0][0] + 20 < x[1][2] and x[1][1] < x[0][1] + 6 < x[1][3], x
    g.ev("DR.key='';refresh()"); g.wait(50); assert not g.p.is_visible('#hand'); g.ev('CO.t=7.9'); g.wait(300); assert g.p.is_visible('#hand'); g.p.tap('#a-armR'); g.wait(60); assert not g.p.is_visible('#hand'); g.close()


@test
def drill_old(b):
    """前から遊んでいる人には、自動で始めず、お知らせを1回だけ。ノートからのやり直しは、進み具合を変えない"""
    g = Game(b, {**robo(3, cleared=5), **CLR, 'drill': None}); assert g.ev('S.drill.end') == 'old'; g.home(); g.wait(80); assert g.p.is_visible('#dr-visit') and g.ev('screen') == 'home'; g.shot('w_old'); g.ev('closeModal();openHome()'); assert not g.p.is_visible('#modal'); g.reload(); g.home(); assert not g.p.is_visible('#modal') and g.ev('screen') == 'home'; g.close()
    g = Game(b, {**robo(3, cleared=5), **CLR, 'drill': None}); g.ev(JS); g.home(); g.wait(80); g.tap('#dr-visit', 100); a = g.saved(); lesson(g, 1); g.tap('#dr-again', 100); assert g.ev('screen') == 'menu' and g.ev("$('mpane').dataset.tab") == 'help' and g.ev('ride===null'); z = g.saved(); assert z['drill'] == {'at': 0, 'ok': {'1': 1}, 'end': 'old', 'said': 1} and all(a[k] == z[k] for k in a if k != 'drill')
    g.ev("openDrill(4,'note')"); g.wait(80); g.tap('#skip', 60); assert not g.p.is_visible('#skip-one'); g.tap('#skip-note', 100); assert g.ev('screen') == 'menu'; g.close()


@test
def drill_calm(b):
    """「動きをへらす」でも、最後まで進める。指の印と光は、動かずに出る"""
    g = Game(b, {**robo(22), 'seen': {}, 'talk': dict(SEEN), 'rl': 1, 'screws': 0, 'story': {}, 'drill': {'at': 1, 'ok': {}, 'end': '', 'said': 1}, **CLR}, calm=True); g.ev(JS); g.home(); assert g.ev('CALM') is True; g.ev('__t.fast()'); g.ev('CO.t=9'); g.wait(120)
    assert g.p.is_visible('#hand') and g.ev("getComputedStyle($('hand')).animationName") == 'none' and g.ev("getComputedStyle($('a-armR')).animationName") == 'none' and g.ev("getComputedStyle($('a-armR')).outlineStyle") == 'solid'
    for n in COURSE: lesson(g, n); assert g.ev('figLive.length') == 0; g.tap('#dr-next', 120)
    g.close()


@test
def drill_sizes(b):
    """ほかの大きさの画面でも、文と札が収まり、押す所を隠さない"""
    for w, h in ((667, 375), (740, 360), (932, 430), (844, 600), (360, 640), (412, 732), (390, 601)):
        g = new(b, h > w); g.p.set_viewport_size({'width': w, 'height': h}); g.wait(250)
        for n in COURSE: lesson(g, n, tag=f'z{w}_', runs=True); g.tap('#dr-next', 120)
        bubble(g, (w, h)); g.close()


# ---- 開いたときの案内（22_tips.js）
TIPS = ('start', 'way', 'equip', 'town', 'hut', 'rival', 'daily', 'tower', 'moon', 'reqs', 'road', 'hard', 'auto', 'tune', 'fuse', 'quirk', 'load', 'land', 'set', 'setsee', 'sets', 'look')
FIGHT = ('arm', 'target', 'light', 'skill', 'aim', 'aff', 'big', 'guard', 'sp')
MATS = {str(i): 30 for i in range(1, 10)}
SKIP = {'at': 0, 'ok': {}, 'end': 'skip', 'said': 1}


def tipsave(only=(), cleared=5, **k):
    """only の案内だけが、まだ出ていないセーブ。はじめの姿は 22 で、ほかのパーツも少し持っている"""
    s = robo(22, cleared=cleared); s['items'] += [item(20, 'armR_01', 'hasty'), item(21, 'armR_01'), item(22, 'legs_01'), item(23, 'body_01')]; story = {str(i): 1 for i in range(1, cleared // 5 + 1)}
    return {**s, **CLR, 'start': 22, 'talk': {'all': 1}, 'seen': {x: 1 for x in TIPS + FIGHT if x not in only}, 'drill': SKIP, 'screws': 900, 'rl': 12, 'mats': dict(MATS), 'town': {}, 'story': story, 'gold': 12, 'opt': {'auto': False, 'speed': 1}, **k}


# 案内ごとの、セーブと、はじめに開く画面
HOW = {'start': (dict(cleared=0, items=None), ''), 'way': (dict(cleared=1, trip={'st': 2, 'hard': False, 'a': 1, 'route': None, 'opts': ['near', 'nest'], 'hp': {x: .8 for x in SLOTS}, 'sp': .2}), 'drawTrip()'), 'equip': (dict(cleared=1), ''), 'town': (dict(cleared=1), ''), 'moon': (dict(cleared=20), ''), 'reqs': (dict(cleared=6), ''),
       'road': (dict(kills={'5': 3}), 'openStages(5)'), 'hard': ({}, 'openStages(2)'), 'auto': ({}, 'startBattle(5)'), 'tune': ({}, 'openGarage()'), 'fuse': ({}, 'openGarage()'), 'quirk': ({}, 'openGarage()'), 'load': ({}, 'openGarage()'), 'land': ({}, 'openGarage()'), 'set': ({}, 'openGarage()'), 'setsee': (dict(cleared=6), 'openGarage()'), 'sets': (dict(cleared=6), 'openGarage()'), 'look': (dict(cleared=6), 'openGarage()')}


def tipgame(b, id, tall=False, **more):
    k, go = HOW.get(id, ({}, '')); k = {**k, **more}
    s = tipsave((id,), **{x: v for x, v in k.items() if x != 'items'})
    if 'items' in k: s['items'] = s['items'][:5]
    if id == 'setsee': s['seen'].pop('set')
    if id == 'set': s['seen'].pop('setsee'); s['equip'] = {**s['equip'], 'armR': 20, 'legs': 22}
    g = Game(b, s, tall=tall, open=('gacha', 'week', 'moon')); g.ev(JS); g.home()
    if go: g.ev(go); g.wait(60)
    return g


def walk(g, id, tag=''):
    """案内のとおりに押して、終わりまで。文は2行まで、押す所を隠さない。戻り値は、出た文"""
    out, taps = [], 0
    for _ in range(80):
        if g.ev(f"!TP&&!CO&&!!S.seen['{id}']"): break
        if g.p.is_visible('#talk'): g.tap('#tkskip', 150); continue
        if g.ev("!!(typeof GS!=='undefined'&&GS&&GS.play)"):
            for q in ('#g-next', '#g-done'):
                if g.p.is_visible(q): g.tap(q, 150); break
            else: g.p.touchscreen.tap(200, 200); g.wait(200)
            continue
        if not g.ev('!!(CO&&CO.tip)'): g.wait(120); continue
        g.wait(330); q = g.ev('__t.bub()')
        if not q: continue
        home = g.ev("tall&&screen==='home'"); assert not q['over'] and not q['out'] and not q['cut'] and q['lines'] <= (3 if home else 2), (id, q)
        if not out or out[-1] != q['text']: out.append(q['text']); g.shot(f"{tag}_{id}_{len(out)}")
        if g.ev('!!CO.tip.go'):
            if g.ev('screen') == 'battle': g.ev('CO.t=99'); g.wait(250)
            else: g.tap('#guide .gx', 200)
        else: [e for e in g.p.locator('.hl').all() if e.is_visible() and e.is_enabled()][0].tap(); taps += 1; g.wait(150)
    else: raise AssertionError((id, '終わらない', out, g.ev('screen')))
    assert taps <= 3 and len(out) >= 2, (id, taps, out); return out


@test
def tip_each(b):
    """22の案内を、1つずつ、縦と横で最後まで。押すのは3手まで"""
    for id in TIPS:
        for tall in (False, True):
            g = tipgame(b, id, tall); a = walk(g, id, 'tt' if tall else 'tw'); g.wait(200); assert not g.p.is_visible('#guide') and g.saved()['seen'].get(id) == 1; g.close()
        print(f'  {id:6}', ' → '.join(x.replace(chr(10), '') for x in a))


@test
def tip_queue(b):
    """条件がいくつも重なっても、1回のホームで出るのは1つだけ。残りは、次のホームで順に出る"""
    for cleared, tall in ((5, False), (20, True)):
        g = Game(b, tipsave(TIPS, cleared=cleared, kills={'1': 4}), tall=tall, open=('gacha', 'week', 'moon')); g.home(); order = []
        for n in range(30):
            got = []
            for go in ('', 'openGarage()', 'openStages(1)', 'openTown()', "openHut('gold')", 'openSpecial()', 'openGarage()'):
                if go: g.ev('guideHide();' + go)
                g.wait(200); q = g.ev('CO&&CO.tip?TP.t.id:null')
                if q and q not in got: got.append(q); g.tap('#guide .gx', 60); assert g.ev(f"!TP&&!!S.seen['{q}']")
            free = [x for x in got if x in ('equip', 'way')]; assert len(got) - len(free) <= 1, (n, got); order += got
            if not got: break
            g.ev('openHome()')
        need = {'equip', 'town', 'hut', 'rival', 'daily', 'tower', 'hard', 'tune', 'fuse', 'quirk', 'load', 'land'} | ({'moon', 'reqs', 'sets', 'look'} if cleared > 5 else set()); assert need <= set(order) and len(order) == len(set(order)), (need - set(order), order); print('  ', cleared, ' '.join(order)); g.close()
    # 押さずに2回通りすぎたら、もう出さない
    g = tipgame(b, 'town'); g.wait(200); assert g.ev('TP.t.id') == 'town'; g.ev('openHome()'); g.wait(200); assert g.ev('TP.t.id') == 'town'; g.ev('openHome()'); g.wait(300); assert g.ev('TP') is None and g.saved()['seen'].get('town') == 1; g.close()


@test
def tip_old(b):
    """前から遊んでいる人には、案内を出さない。お知らせは1回だけ。見直しを選んだ人には、1つずつ出る"""
    for cleared in (1, 5, 20):
        s = {**tipsave((), cleared=cleared), 'seen': {'start': 1, 'arm': 1}, 'drill': None}; g = Game(b, s, open=('gacha', 'week', 'moon')); assert g.ev('S.seen.all') == 1; g.home(); assert g.p.is_visible('#dr-visit'); g.ev('closeModal()')
        for go in ('openHome()', 'openGarage()', 'openStages(1)', 'openTown()', 'openHome()'): g.ev(go); g.wait(250); assert not g.p.is_visible('#guide') and not g.p.is_visible('#modal'), go
        g.ev("openMenu('set')"); g.p.locator('#mpane button', has_text='案内をもう一度見る').tap(); g.wait(300); assert g.p.is_visible('#guide'); g.close()
    # 練習場ができる前に始めて、まだ1回も勝っていない人には、いままでどおり案内を出す
    g = Game(b, {**tipsave((), cleared=0), 'kills': {}, 'seen': {}, 'drill': None}, open=('gacha', 'week', 'moon')); assert g.ev('[S.drill.end,S.seen.all]') == ['skip', None]; g.home(); g.ev('closeModal()'); g.wait(200); assert g.p.is_visible('#guide'); g.close()


def play(g, tag='', n=900):
    """本編の1戦を、案内があればそのとおりに、なければ AUTO と同じ手で進める"""
    for _ in range(n):
        g.ev('__t.fast(400)'); g.wait(25)
        if g.p.is_visible('#talk'): g.tap('#tkskip', 120); continue
        if g.ev('screen') != 'battle': return
        if g.ev("B.state!=='command'||V.hold>0"): continue
        if g.ev('!!CO&&!CO.tip'):
            q = bubble(g, tag); g.shot(f"{tag}_{q['text'][:4]}"); [e for e in g.p.locator('#battle .hl').all() if e.is_visible() and e.is_enabled()][0].tap(); g.wait(40)
        else: g.ev('doCommand(B.autoPick([]))')
    raise AssertionError('戦闘が終わらない')


@test
def first_run(b):
    """はじめから：タイトル → 姿えらび → 練習場 → ステージ1 → 付け替え → ステージ2の出撃まで、縦と横"""
    for tall in (False, True):
        t = 'ft' if tall else 'fw'; g = Game(b, tall=tall, open=('gacha', 'week', 'moon')); g.ev(JS); p = g.p; assert p.inner_text('#t-go') == 'はじめる'; g.home(); g.tap('#tkskip', 200); assert g.ev('screen') == 'start'; p.locator('.pickme').nth(1).tap(); g.wait(80); g.tap('#startgo', 200); g.tap('#tkskip', 250)
        for n in COURSE: lesson(g, n); g.tap('#dr-next', 150)
        assert g.ev('screen') == 'stage' and '出撃' in bubble(g)['text']; g.tap('#card .btns .main', 200); tips = []
        for _ in range(40):   # ステージ1。道の案内が1回だけ出る
            if p.is_visible('#talk'): g.tap('#tkskip', 150); continue
            if p.is_visible('.ways'):
                g.wait(250); q = g.ev('CO&&CO.tip?TP.t.id:null'); tips.append(q) if q else None
                if q: bubble(g, 'way'); g.shot(t + '_way')
                p.locator('.way').first.tap(); g.wait(200); continue
            if g.ev('screen') == 'battle': play(g, t); g.wait(150); continue
            if g.ev('S.cleared'): break
            p.locator('#resbox .btns button').first.tap(); g.wait(150)
        assert g.ev('S.cleared') == 1 and tips == ['way'], tips; assert not [k for k in g.saved()['seen'] if k == 'all']; g.shot(t + '_win'); p.locator('#resbox .btns .main').tap(); g.wait(300); assert g.ev('[screen,TP.t.id]') == ['garage', 'equip']; bubble(g, 'equip'); g.shot(t + '_equip'); g.tap('#equip', 300); assert '変わりました' in bubble(g, 'equip2')['text']; g.shot(t + '_equip2')
        g.tap('#gback', 300)
        if p.is_visible('#talk'): g.tap('#tkskip', 300)
        # ルルからの、おためしガチャ。限定パーツが1個だけもらえ、終わるとホームにもどる
        assert g.ev('screen') == 'home' and g.ev('!CO') and p.is_visible('#trial-go') and 'おくりもの' in p.inner_text('#mbox'); g.shot(t + '_trial'); n = len(g.saved()['items']); g.tap('#trial-go', 500); assert g.ev('screen') == 'gacha' and len(g.saved()['items']) == n + 1 and g.saved()['gacha']['free'] == 1; g.shot(t + '_trial_play'); p.wait_for_selector('#g-next', timeout=9000); g.wait(400); assert '限定' in p.inner_text('#gshow') and 'ステージ2をクリアすると' in p.inner_text('#gshow').replace('\u200b', ''); g.shot(t + '_trial_got'); g.tap('#g-next', 400)
        assert g.ev('screen') == 'home' and not p.is_visible('#trial-go') and not p.is_visible('#modal')
        assert g.ev('screen') == 'home' and g.ev('!CO||!!CO.tip'); q = g.ev('TP&&TP.t.id'); assert q in (None, 'town'); g.shot(t + '_home'); g.tap('#go', 250); g.tap('#card .btns .main', 300)
        if p.is_visible('#talk'): g.tap('#tkskip', 300)
        q = g.ev('[screen,B&&B.stage,TP&&TP.t.id,stSel]'); g.shot(t + '_end'); assert q[:2] == ['battle', 2], q; g.wait(300); g.shot(t + '_st2'); g.close()


@test
def skip_run(b):
    """練習場をとばした人には、本編の戦闘で案内が出る。文は2行まで、押す所を隠さない"""
    for tall in (False, True):
        t = 'st' if tall else 'sw'; g = Game(b, {**robo(22), 'seen': {'start': 1, 'way': 1}, 'talk': {'all': 1}, 'rl': 1, 'screws': 0, 'story': {}, 'drill': SKIP, **CLR}, tall=tall, open=('gacha', 'week', 'moon')); g.ev(JS); g.home(); p = g.p
        for _ in range(6):   # まれに負けるので、案内が出そろうまで
            g.ev('S.trip=null;startBattle(1)')
            for _ in range(30):
                g.wait(60)
                if p.is_visible('.ways'): p.locator('.way').first.tap(); continue
                if g.ev('screen') == 'battle': play(g, t); continue
                break
            seen = set(g.saved()['seen'])
            if {'arm', 'target', 'light', 'skill', 'aim', 'aff', 'big', 'guard'} <= seen: break
        print('  ', sorted(seen)); assert {'arm', 'target', 'light', 'skill', 'aim', 'aff', 'big', 'guard'} <= seen, seen; g.close()


# ---- 負けたときのひとこと（72_advice.js）
LOSE = "(st,boss,fn)=>{S.trip=null;lastRun={stage:st,direct:boss,hard:false,trip:!boss};if(!boss){S.trip=newTrip(st,false);enter({stage:st,def:areaDef(S.trip),keep:S.trip})}else enter({stage:st,direct:true,def:areaDef({st,hard:false,a:areasOf(st)})});B.load.k=1;B.land='○';fn();B.hp.body=0;B.state='lose';finish(false);const a=document.querySelector('.advice');return [a.dataset.id,a.innerText]}"
CAUSE = [('guard', 'V.cnt.bigNo=2', 5), ('aff', 'V.cnt.R=3;V.cnt.L=2', 5), ('load', 'B.load.k=.82', 5), ('land', "B.land='△'", 5), ('lv', 'S.rl=1', 5), ('aim', "V.cnt.at={'0armR':1,'0head':2,'0legs':1}", 5)]


@test
def advice_each(b):
    """原因ごとに、文とボタン。画面からはみ出さず、押すと直せる画面へ行く"""
    for w, h in ((844, 390), (667, 375), (390, 844), (360, 640)):
        for id, js, st in CAUSE + [('one', '', 3), ('tune', '', 5), ('again', 'S.screws=-9999', 5)]:
            s = tipsave((), cleared=5, rl=60, screws=9000); s['items'] += [item(30, 'armR_04'), item(31, 'legs_04'), item(32, 'armL_01')]; s['equip'] = {**s['equip'], **({'armR': 20, 'armL': 32} if id == 'aff' else {'legs': 31} if id == 'load' else {})}
            g = Game(b, s, tall=h > w, open=('gacha', 'week', 'moon')); g.p.set_viewport_size({'width': w, 'height': h}); g.ev(JS); g.home(); q = g.ev(f"({LOSE})({st},{'false' if id == 'one' else 'true'},()=>{{{js}}})"); g.wait(200); g.shot(f'adv_{id}_{w}'); assert q[0] == id, (id, q)
            bad = g.ev("(()=>{const q=__t.box($('game')),r=$('resbox'),a=document.querySelector('.advice');return [r.scrollHeight>r.clientHeight+1,[...r.querySelectorAll('*')].filter(e=>{const b=__t.box(e);return e.offsetParent&&(b[0]<q[0]-1||b[2]>q[2]+1||b[1]<q[1]-1||b[3]>q[3]+1||(e.scrollWidth>e.clientWidth+1&&getComputedStyle(e).display!=='inline'))}).map(e=>e.className||e.tagName)]})()"); assert bad == [False, []], (id, w, h, bad)
            assert not any(x in q[1] for x in ('下手', 'ミス', '悪い', 'せい', 'だめ')), q
            if g.p.locator('#adv-go').count():
                g.tap('#adv-go', 250); at = g.ev('screen'); assert at == {'guard': 'battle', 'aim': 'battle', 'lv': 'stage'}.get(id, 'garage'), (id, at)
                if id in ('guard', 'aim'): assert g.ev('DR&&DR.from') == 'note'
                if id in ('aff', 'land', 'load'): x = g.ev('itemOf(S,gSel).p'); assert x == {'aff': 'armR_04', 'land': 'legs_022', 'load': 'legs_01'}[id], (id, x)
            g.close()


@test
def advice_order(b):
    """上の原因から順に1つ。同じひとことは、続けて出さない"""
    g = Game(b, tipsave((), cleared=5, rl=1, screws=0), open=('gacha', 'week', 'moon')); g.home(); all_ = ';'.join(js for _, js, _ in CAUSE); got = [g.ev(f"({LOSE})(5,true,()=>{{{all_}}})")[0] for _ in range(4)]; assert got == ['guard', 'aff', 'guard', 'aff'] or got == ['guard', 'load', 'guard', 'load'], got
    got = [g.ev(f"({LOSE})(5,true,()=>{{S.rl=60;S.screws=-9999}})")[0] for _ in range(4)]; assert got == ['again', 'rest', 'again', 'rest'], got; assert g.saved()['adv'] == 'rest'; g.close()
    # ほんとうに戦って負けたとき、記録が数えられている
    g = Game(b, tipsave((), cleared=5, rl=1), open=('gacha', 'week', 'moon')); g.ev(JS); g.home(); g.ev("S.talk.all=1;lastRun={stage:5,direct:true,hard:false};enter({stage:5,direct:true,def:areaDef({st:5,hard:false,a:areasOf(5)})})")
    for _ in range(200):
        g.ev('__t.fast(500)'); g.wait(20)
        if g.ev('screen') != 'battle': break
        if g.ev("B.state==='command'&&V.hold<=0"): g.ev("doCommand(B.can('armR')?'armR':B.can('armL')?'armL':'guard')")
    assert g.ev('screen') == 'result' and g.p.locator('.advice').count() == 1; print('  ', g.p.inner_text('.advice').replace(chr(10), ' ')); g.close()


# ---- ルルのノート（24_note.js・82_note.js）
# 作り直す前の「遊び方」にあった話。1つも消えていないこと
KEEP = ('欲しい部位を狙って壊し、パーツをうばって', '3〜5つのエリア＋ボス', '全部で4章、20ステージ', '5章「月のうら側」', 'エリアの数と、道の種類がふえる', '同じ章のほかのザコもまざって', '閉じても続きから', 'ぬいもの係', '次のボスのヒントを話す', '「お話」で見直せる', '見た目は「設定」で', '威力と耐久に、同じだけ効く', '負けても、少し上がる', '基礎の強さは全部同じ',
        'コンボ：', 'ナパーム：', '逆境：', '赤い「大」', '途中では回復しない', '壊した部位は3倍', '50%で、もう1個ずつ', '4か所を全部壊して倒すと落ちやすい', '10回倒すごとに、好きなパーツを1個', '見つけたクセは図鑑に残る', '1・2・3・5・10個', '★3で特性', '7個分', 'クセは残した側', '上限は5＋★', '★5だけは15', '使ったネジの8割がもどる', '3回伸ばすと、呼び名が付いて', '「鍵」をかけると', '「分解」でネジに',
        'こえたぶんだけ動きが遅く', '力のある脚を選ぶ', '1.75倍', '「索敵」が足される', 'どうたい以外の部位への強さ', '必殺が早くたまる', '「改」パーツが落ちる', 'クセが2つ付き、わざや特徴が強い', '★を増やせる', '終わりのない塔', '助けを1つ選び', '途中の階からも', '6人のステージ', '強さは、クリアしたステージに合わせて', '1体ずつ現れる', 'はじめに選んだ姿も出る',
        '曜日ごとに、相手が変わる', '「きょうの相手」', '限定ロボのパーツ', 'お金で回すことはできない', '「確率」で見られる', '30枚で好きなパーツ', '1日10回まで', '塗装は、強さに関係しない', '「影」と1戦だけ', 'いつでも3件まで', '10件ごとに、塗装の色', '称号が選べる', '資材はステージごとに違い', 'ハードは2倍、塔でも', 'ロボの強さは変わらない', '住民として街に引っ越して',
        'いまの装備を写して始まる', '空にしたりできる', 'ライバルを選ぶ画面でも', '3つ、5つとそろえる', '◎ 速い ／ ○ ふつう ／ △ 遅い', '画像生成AI（Gemini）')
TXT = "(()=>{const f=x=>typeof x==='string'?x:Array.isArray(x)?x.map(f).join('\\n'):'';return noteList().map(n=>n.lines.join('\\n')+n.more().map(f).join('\\n')).join('\\n')})()"
WIDE = "(()=>{const q=__t.box($('game')),m=$('mbox'),b=__t.box(m);return [b[0]>=q[0]-1&&b[1]>=q[1]-1&&b[2]<=q[2]+1&&b[3]<=q[3]+1,[...m.querySelectorAll('*')].filter(e=>e.offsetParent&&!e.closest('.ntabs')&&e.scrollWidth>e.clientWidth+1&&getComputedStyle(e).display!=='inline').map(e=>e.className||e.tagName)]})()"


@test
def note_items(b):
    """全部の項目が開き、図1つと3行までの文。「くわしく」も開く。前の「遊び方」の話が残っている"""
    s = tipsave((), cleared=20, rl=60, book={f'{x}_0{n}': ['plain'] for x in SLOTS for n in range(0, 21)}); s['seen'] = {'all': 1}
    for tall in (False, True):
        g = Game(b, s, tall=tall, open=('gacha', 'week', 'moon')); g.ev(JS); g.home(); g.ev("openMenu('help')"); g.wait(120); t = g.ev(TXT); lost = [k for k in KEEP if k not in t.replace('上の「', '「')]; assert not lost, lost
        ids = g.ev('noteList().map(n=>n.id)'); assert len(ids) == len(set(ids)) >= 38
        for id in ids:
            g.ev(f"openNote('{id}')"); g.wait(50); n = g.ev("(()=>{const l=[...document.querySelectorAll('.nlines p')].map(p=>p.textContent.replace(/\\u200b/g,''));return [l.length,Math.max(...l.map(x=>x.length)),document.querySelectorAll('.nfig>*').length]})()"); assert 1 <= n[0] <= 3 and n[1] <= 22 and n[2] == 1, (id, n)
            q = g.ev(WIDE); assert q == [True, []], (id, q)
            if g.p.locator('#note-more').count(): g.p.locator('#note-more').tap(); g.wait(40); assert len(g.p.inner_text('.nmore')) > 10; q = g.ev(WIDE); assert q == [True, []], (id, 'more', q)
            g.ev('closeModal()')
        # 開いたまま回しても、そのまま読める
        g.ev("openNote('aff')"); g.p.set_viewport_size({'width': 844, 'height': 390} if tall else {'width': 390, 'height': 844}); g.wait(200); assert g.p.is_visible('.nlines') and g.ev(WIDE) == [True, []]; g.close()


@test
def note_find(b):
    """言葉で探せる。開いていない機能は、名前と開く条件だけ"""
    g = Game(b, {**tipsave((), cleared=0), 'kills': {}, 'seen': {'all': 1}}, tall=True, open=('gacha', 'week', 'moon')); g.ev(JS); g.home(); g.ev("openMenu('help')"); p = g.p
    names = lambda q: (p.fill('#note-q', q), g.wait(60), p.locator('.notes b').all_inner_texts())[2]
    a = names('ガード'); assert '大技とガード' in a and '4　大技とガード' in a, a; assert names('がーど') == a and names(' ｶﾞｰﾄﾞ ') == a; assert names('★ 材料')[0] == '★と、重ねる'; assert 'クセ' in names('せっかち') and '重さと、積載' in names('おそい'); assert names('ぬるぽ') == [] and '見つかりません' in p.inner_text('.ninfo'); g.shot('nt_none')
    assert names('ガチャ') == ['ガチャ小屋'] and 'ステージ2をクリアすると開く' in p.inner_text('.notes').replace('\u200b', '') and 'お金' not in p.inner_text('.notes'); assert 'ガチャ小屋' not in names('設計図'); p.locator('.notes button').first.tap() if p.locator('.notes button').count() else None; g.ev('closeModal()')
    p.fill('#note-q', ''); g.wait(50); g.tap('[data-c=deep]'); lock = p.locator('.notes .lock').all_inner_texts(); assert len(lock) >= 5 and all('開く' in x.replace('\u200b', '') for x in lock), lock; g.shot('nt_lock'); p.locator('.notes .lock').first.tap(); g.wait(60); assert not p.locator('.nlines').count() and '開く' in p.inner_text('#mbox'); g.ev('closeModal()')
    g.tap('[data-c=drill]'); assert p.locator('.notes .les').count() == 8; p.locator('.notes .les').nth(3).tap(); g.wait(100); assert g.ev('[DR.n,DR.from]') == [4, 'note']; g.tap('#skip', 60); g.tap('#skip-note', 100); assert g.ev('screen') == 'menu' and p.locator('.notes .les').count() == 8; g.close()


@test
def note_mark(b):
    """「？」から、その画面の項目が直接開く。閉じると元の画面のまま。戦闘中は時間が止まる"""
    for tall in (False, True):
        g = Game(b, {**tipsave((), cleared=5), 'seen': {'all': 1}}, tall=tall, open=('gacha', 'week', 'moon')); g.ev(JS); g.home(); p = g.p
        for go, k in (('openGarage()', 'garage'), ('openStages(5)', 'stage'), ('openTown()', 'town'), ("openHut('gold')", 'gacha'), ('S.talk.all=1;startBattle(3)', 'battle')):
            g.ev(go); g.wait(150); r = p.locator(f'#q-{k}').bounding_box(); assert r and r['width'] >= 24; g.tap(f'#q-{k}', 120); assert p.is_visible('.nlines') and p.inner_text('#mbox h2').replace('、', '') == g.ev(f"NOTE.find(n=>n.id===NOTE_AT.{k}[0]).name").replace('、', '')
            for i in range(p.locator('.ntabs button').count()): p.locator('.ntabs button').nth(i).tap(); g.wait(40); assert p.is_visible('.nlines') and g.ev(WIDE) == [True, []]
            if k == 'battle': a = g.ev('B.time'); g.wait(500); assert g.ev('B.time') == a and not p.locator('#note-drill').count()
            p.locator('#mbox .close').tap(); g.wait(80); assert g.ev('screen') == k and not p.is_visible('#modal')
        g.ev('openGarage()'); g.wait(100); g.tap('#setfx', 80); assert p.inner_text('#mbox h2') == 'シリーズ効果'; p.locator('#mbox .close').tap(); g.wait(80); g.tap('#load', 80); assert '積載' in p.inner_text('#mbox h2'); g.close()


@test
def lose_top(b):
    """負けたら、エリアでもボスでも、ステージの最初から（耐久は満タン）。もらった物は残る。直行の負けは、道のりを消さない"""
    for tall in (False, True):
        for a, hard in ((1, False), (4, False), (4, True)):
            g = Game(b, tipsave((), cleared=5, rl=60, screws=500), tall=tall); g.ev(JS); g.home(); g.ev(f"S.trip={{...newTrip(5,{str(hard).lower()}),a:{a},route:'gate',opts:null,hp:{{head:.2,armR:0,armL:.3,body:.1,legs:.4}},sp:.5}};startArea()")
            n = len(g.saved()['items']); g.ev("B.hp.body=0;B.state='lose';finish(false)"); g.wait(150); s = g.saved(); assert s['trip'] is None and s['screws'] >= 500 and len(s['items']) == n; assert g.p.locator('#resbox .btns button').all_inner_texts() [:2] == ['ステージの最初から', 'ガレージへ']; g.shot(f'lose_{a}_{tall}')
            g.reload(); g.home(); assert g.ev('S.trip') is None; g.ev(f"S.trip={{...newTrip(5,{str(hard).lower()}),a:{a},route:'gate'}};startArea();B.state='lose';finish(false)"); g.wait(100); g.p.locator('#resbox .btns button').first.tap(); g.wait(200)
            t = g.saved()['trip']; assert g.ev('screen') == 'battle' and t['st'] == 5 and t['a'] == 0 and t['hard'] == hard and all(v == 1 for v in t['hp'].values()) and t['sp'] == 0, t; g.close()
    g = Game(b, tipsave((), cleared=5, rl=60, kills={'3': 9})); g.home(); g.ev("S.trip={...newTrip(5,false),a:2,route:'near'};save();startBattle(3,true);B.state='lose';finish(false)"); g.wait(100); assert g.saved()['trip']['a'] == 2 and g.p.locator('#resbox .btns button').all_inner_texts() [:2] == ['もう一度', 'ガレージへ']; g.close()


@test
def body_wait(b):
    """どうたいのボタンに、使ったあとの秒数が出る。書いた秒数は、ほんとうの待ち時間と同じ。文字は丸の中に収まる"""
    for w, h in ((844, 390), (667, 375), (390, 844), (360, 640)):
        g = Game(b, tipsave((), cleared=5, rl=60), tall=h > w); g.p.set_viewport_size({'width': w, 'height': h}); g.ev(JS); g.home(); g.ev("startBattle(1);__t.fast()"); g.wait(100)
        q = g.ev("""(()=>{const out=[];for(const id of Object.keys(PARTS).filter(k=>PARTS[k].slot==='body'))for(const sp of [.45,1]){B.robo.body={...B.robo.body,part:PARTS[id]};delete B.st.body.wait;B.sp=B.spNeed*sp;refresh();const e=$('a-body'),t=[...e.querySelectorAll('span')].map(x=>x.textContent),r=e.getBoundingClientRect(),R=r.width/2,cx=r.left+R,cy=r.top+R;
          const bad=[...e.querySelectorAll('b,span')].some(x=>{const g=document.createRange();g.selectNodeContents(x);const k=g.getBoundingClientRect();return [[k.left,k.top],[k.right,k.top],[k.left,k.bottom],[k.right,k.bottom]].some(([a,c])=>Math.hypot(a-cx,c-cy)>R+2)});
          if(t[0]!==(sp<1?'必殺 45%':'必殺！')||t[1]!==(PARTS[id].wait/B.speed()).toFixed(1)+'秒'||bad)out.push([id,...t,e.querySelector('b').textContent,bad])}return out})()"""); g.wait(60); g.shot(f'body_{w}'); assert not q, (w, h, len(q), q[:6])
        g.close()
    # 使ったあとの待ち時間とくらべる（速さは、使う前のもの）。必殺技の待ちをへらす脚でも合う
    for legs in (None, "Object.keys(PARTS).find(k=>PARTS[k].pas==='sunset')"):
        g = Game(b, tipsave((), cleared=5, rl=60)); g.ev(JS); g.home()
        if legs: g.ev(f"addItem(S,{legs},'plain');S.equip.legs=S.items[S.items.length-1].u")
        g.ev("startBattle(1);__t.fast();B.sp=B.spNeed;refresh()"); assert g.ev("B.pas('legs','sunset')") == bool(legs); t = g.p.locator('#a-body span').nth(1).inner_text(); v = g.ev('B.speed()'); g.ev("doCommand('body')"); r = g.ev('B.wait') / v; assert abs(float(t[:-1]) - r) < .06, (t, r); g.close()


if __name__ == '__main__': T.main()
