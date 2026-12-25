"""新しい版への自動の切り替えのテスト:  python3 tools/test_renew.py
公開と同じ形（Service Worker つき、10分の記憶つき）のサイトを手元で動かし、遊んでいる間に版を入れかえる"""
import functools, http.server, json, shutil, subprocess, sys, tempfile, threading
from pathlib import Path
from playwright.sync_api import sync_playwright
import test_update2 as T
from test_update2 import robo, CLR
R = Path(__file__).resolve().parent.parent
SITE = Path(tempfile.mkdtemp()) / 'site'


class H(http.server.SimpleHTTPRequestHandler):
    def end_headers(s): s.send_header('Cache-Control', 'max-age=600'); super().end_headers()
    def log_message(s, *a): pass


def put(ver):
    run = lambda *a: subprocess.run([sys.executable, str(R / 'tools/build.py'), *a], check=True, stdout=subprocess.DEVNULL)
    p = SITE / 'index.html'; run(str(p)); t = p.read_text(encoding='utf-8'); k = 'const CALM = matchMedia'; assert t.count(k) == 1
    p.write_text(t.replace(k, f"window.VER='{ver}';window.__ev=s=>eval(s);{k}"), encoding='utf-8'); run('--pwa', str(SITE))


SITE.mkdir(parents=True); shutil.copytree(R / 'assets', SITE / 'assets'); put('A')
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(H, directory=str(SITE))); threading.Thread(target=srv.serve_forever, daemon=True).start()
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=shutil.which('google-chrome')); c = b.new_context(viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True); p = c.new_page(); loads, errs = [], []
    p.on('domcontentloaded', lambda *_: loads.append(1)); p.on('pageerror', lambda e: errs.append(str(e))); ev = lambda s: p.evaluate('s=>window.__ev(s)', s); url = f'http://127.0.0.1:{srv.server_port}/'
    save = {**robo(3, cleared=5), **CLR, 'seen': {'all': 1}, 'talk': {'all': 1}, 'drill': {'at': 0, 'ok': {}, 'end': 'old', 'said': 1}, 'screws': 777}
    p.goto(url); p.evaluate("v=>localStorage.setItem('tsugihagi-v1',v)", json.dumps(save)); p.reload(); p.wait_for_function('()=>navigator.serviceWorker.controller', timeout=90000); p.wait_for_timeout(1500)
    ready = lambda v: p.wait_for_function("()=>window.__ev('NEWS.ready')", timeout=90000)
    look = lambda: ev('NEWS.at=0;newsLook()')
    # はじめて入れたときと、版が同じときは、読み込み直さない
    n = len(loads); p.tap('#t-go'); p.wait_for_timeout(300); look(); p.wait_for_timeout(1500); assert ev('screen') == 'home' and len(loads) == n and not ev('NEWS.ready'), (ev('screen'), len(loads), n)
    # 戦闘のとちゅうでは切り替えず、ホームにもどったら切り替わる。セーブは残る
    ev("startBattle(1)"); put('B'); look(); ready('B'); p.wait_for_timeout(800); assert p.evaluate('VER') == 'A' and ev('screen') == 'battle' and len(loads) == n
    ev('S.screws=888;openHome()'); p.wait_for_function("()=>window.VER==='B'&&window.__ev('screen')==='home'", timeout=30000); p.wait_for_timeout(500); assert ev('S.screws') == 888 and ev('S.trip&&S.trip.st') == 1 and '新しい版' in p.inner_text('#toast') and len(loads) == n + 1
    # くり返し読み込まない
    p.wait_for_timeout(2500); ev('openHome()'); p.wait_for_timeout(800); assert len(loads) == n + 1
    # ホームを開いたままアプリにもどったとき
    put('C'); ev('NEWS.at=0'); p.evaluate("document.dispatchEvent(new Event('visibilitychange'))"); p.wait_for_function("()=>window.VER==='C'&&window.__ev('screen')==='home'", timeout=90000); assert len(loads) == n + 2
    # 電波がないとき
    c.set_offline(True); ev('NEWS.at=0;openHome()'); p.wait_for_timeout(500); assert ev('screen') == 'home' and p.evaluate('VER') == 'C'
    p.reload(); p.wait_for_function("()=>window.VER==='C'"); assert ev('screen') == 'title'
    # はじめて遊ぶ人：タイトルにいる間に版が変わっても、はじめから始まる
    c.set_offline(False); p.evaluate('localStorage.clear()'); p.reload(); p.wait_for_timeout(1500); put('D'); look(); ready('D'); p.tap('#t-go'); p.wait_for_function("()=>window.VER==='D'", timeout=30000); assert ev('screen') == 'title'; p.tap('#t-go'); p.wait_for_timeout(300); assert ev('screen') != 'title'
    assert not errs, errs; b.close()
srv.shutdown(); shutil.rmtree(SITE.parent); print('RESULT: OK')
