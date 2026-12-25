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


def lesson(g, n, stop=None, card=None, tag=''):
    """n 課を、光っている所を押して終わりまで進める。stop・card は、止まるたび・札が出るたびに呼ぶ"""
    assert g.ev('DR&&DR.n') == n, (n, g.ev('DR&&DR.n')); k = 0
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
            h = [e for e in g.p.locator('#battle .hl').all() if e.is_visible()]; assert h, (n, '光る所がない', g.ev('__t.bub()')); h[0].tap()
        else:   # 卒業試験。大技の直前だけガード
            if stop: stop()
            f = g.ev('[B.foes[0].big,B.foes[0].left]'); a = 'guard' if f[0] and f[1] < 1.6 else 'body' if g.p.is_enabled('#a-body') else 'head' if g.p.is_enabled('#a-head') else 'armL' if f[0] and f[1] < 4 else 'armR'
            if g.ev("B.state==='command'&&V.hold<=0&&!DR.card"): g.p.tap('#a-' + a)
    raise AssertionError(f'{n}課が終わらない')


@test
def drill_all(b):
    """8課を、縦と横で最後まで。文は2行まで、押す所を隠さない、札がはみ出さない。終わるとステージ1へ"""
    for tall in (False, True):
        g = new(b, tall); t = 't' if tall else 'w'
        for n in range(1, 9):
            lesson(g, n, tag=t); assert g.saved()['drill']['ok'].get(str(n)) == 1
            g.tap('#dr-next' if n < 8 else '#dr-go', 200)
        s = g.saved(); assert s['drill']['end'] == 'done' and g.ev('screen') == 'stage' and '出撃' in bubble(g)['text']; g.shot(f'{t}9_stage'); assert g.p.locator('#card .btns .main.hl').count() == 1; g.close()


@test
def drill_keep(b):
    """練習場の前と後で、本編のセーブは変わらない（進み具合と、見た案内だけが変わる）"""
    g = new(b, at=1, screws=777, kills={'1': 2}, cleared=1, xp=13); g.ev('save()'); a = g.saved()
    for n in range(1, 9): lesson(g, n); g.tap('#dr-next' if n < 8 else '#dr-go', 150)
    z = g.saved(); assert {k for k in z if z[k] != a.get(k)} <= {'drill', 'seen'}, {k: (a.get(k), z[k]) for k in z if z[k] != a.get(k)}
    assert g.ev("ride===null&&DR===null&&worn('armR').p") == 'armR_022'; d = g.ev('importSave(exportSave()).save'); assert d['drill']['end'] == 'done' and len(d['drill']['ok']) == 8 and d['seen'].get('big') == 1; g.close()


@test
def drill_stop(b):
    """とちゅうで閉じたら、その課の最初から。タイトルに、どこまで進んだかを出す"""
    g = new(b)
    for n in range(1, 9):
        g.ev(f'openDrill({n})'); g.ev('__t.fast()'); g.wait(40)
        if n < 8: h = [e for e in g.p.locator('#battle .hl').all() if e.is_visible()]; h[0].tap(); g.wait(60)   # 1つ押したところで閉じる
        assert g.saved()['drill']['at'] == n; g.reload(); g.ev(JS); assert f'{n}/8' in g.p.inner_text('#t-note'); g.home(); assert g.ev('[DR.n,DR.i,DR.log.length]') == [n, -1, 0]
    lesson(g, 8); g.tap('#dr-go'); g.reload(); g.home(); assert g.ev('screen') == 'home'; g.close()


@test
def drill_skip(b):
    """1課だけとばす、全部とばす。とばした課の案内は、本編で出る"""
    for tall in (False, True):
        g = new(b, tall); lesson(g, 1); g.tap('#dr-next', 100)
        for n in range(2, 8):
            g.ev('__t.fast()'); g.tap('#skip', 80); assert g.p.is_visible('#skip-one'); g.shot(f"{'t' if tall else 'w'}_skip"); g.tap('#skip-no'); assert g.ev('DR.n') == n; g.tap('#skip', 60); g.tap('#skip-one', 100); assert g.ev('DR.n') == n + 1
        g.tap('#skip', 60); g.tap('#skip-one', 200); s = g.saved(); assert s['drill']['end'] == 'skip' and s['drill']['ok'] == {'1': 1} and s['seen'] == {'arm': 1} and g.ev('screen') == 'home', s; assert '出撃' in g.p.inner_text('#guide'); g.close()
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
    for n in range(1, 9): lesson(g, n, stop=turn, card=flip); g.tap('#dr-next' if n < 8 else '#dr-go', 150)
    assert g.ev('screen') == 'stage'; g.close()


@test
def drill_mash(b):
    """ちがう所を連打しても止まらない。2回まちがえるか、8秒たつと、指の印が出る"""
    rnd = random.Random(7)
    for tall in (False, True):
        g = new(b, tall); w, h = (390, 844) if tall else (844, 390)
        def mash():
            for _ in range(7): g.p.touchscreen.tap(rnd.uniform(4, w - 4), rnd.uniform(4, h - 4))
            for q in 'jfkl ': g.p.keyboard.press('Space' if q == ' ' else q)
            g.wait(30)
            if g.p.is_visible('#skip-no'): g.tap('#skip-no', 40)
        for n in range(1, 9): lesson(g, n, stop=mash); assert g.ev('!DR.les.free||DR.log.length>0'); g.tap('#dr-next' if n < 8 else '#dr-go', 150)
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
    for n in range(1, 9): lesson(g, n); assert g.ev('figLive.length') == 0; g.tap('#dr-next' if n < 8 else '#dr-go', 120)
    g.close()


if __name__ == '__main__': T.main()
