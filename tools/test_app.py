"""ホーム画面への追加とオフライン対応のテスト:  python3 tools/test_app.py
公開と同じ形のサイトを一時フォルダに作り、手元のサーバーで確かめる"""
import functools, http.server, json, shutil, subprocess, sys, tempfile, threading, time
from pathlib import Path
from playwright.sync_api import sync_playwright
sys.path.insert(0, str(Path(__file__).resolve().parent))
from test_update2 import robo
R = Path(__file__).resolve().parent.parent


class Quiet(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.webmanifest': 'application/manifest+json', '.webp': 'image/webp'}

    def log_message(self, *a): pass


def make(src, out): subprocess.check_call([sys.executable, str(R / 'tools/make_site.py'), '--main', str(src), '--dev', str(src), '--out', str(out)], stdout=subprocess.DEVNULL)


with tempfile.TemporaryDirectory() as t, sync_playwright() as pw:
    root, src = Path(t) / 'www', Path(t) / 'src'; site = root / 'tsugihagi-robo'; root.mkdir()
    shutil.copytree(R, src, ignore=shutil.ignore_patterns('.git', 'art_src', '.tmp_*')); make(src, site)
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(root))); threading.Thread(target=srv.serve_forever, daemon=True).start()
    base = f'http://127.0.0.1:{srv.server_port}/tsugihagi-robo/'
    exe = shutil.which('google-chrome'); b = pw.chromium.launch(executable_path=exe) if exe else pw.chromium.launch(); c = b.new_context(viewport={'width': 844, 'height': 390}); errs = []
    ready = "navigator.serviceWorker.ready.then(r=>new Promise(o=>{const f=()=>r.active&&r.active.state==='activated'?o(r.scope):setTimeout(f,50);f()}))"
    art = "new Promise(o=>{const l=performance.getEntriesByType('resource').filter(e=>e.name.includes('.webp'));o(l.length)})"

    # 練習場は終わったことにして、ホームから始める
    seed = "for(const k of ['tsugihagi-v1','tsugihagi-dev-v1'])if(!localStorage.getItem(k))localStorage.setItem(k,JSON.stringify(%s))" % json.dumps({**robo(3, cleared=0), 'rl': 1, 'drill': {'at': 0, 'ok': {}, 'end': 'old', 'said': 1}}); c.add_init_script(seed)

    def load(url):
        p = c.new_page(); p.on('pageerror', lambda e: errs.append(str(e))); p.on('response', lambda r: errs.append(f'{r.status} {r.url}') if r.status >= 400 else None); p.goto(url); p.wait_for_timeout(900); p.click('#t-go'); p.wait_for_timeout(100)
        if p.is_visible('#talk'): p.click('#tkskip')
        if p.is_visible('#start'): p.locator('.pickme').first.click(); p.click('#startgo'); p.click('#tkskip'); p.wait_for_timeout(100)
        return p

    p = load(base); assert p.evaluate(ready) == base; q = load(base + 'dev/'); assert q.evaluate(ready) == base + 'dev/'
    ids = set()
    for x, name in ((p, 'ツギハギロボ！'), (q, 'ツギハギロボ！（TEST）')):  # アプリの設定ファイル
        cdp = c.new_cdp_session(x); m = cdp.send('Page.getAppManifest'); assert not m['errors'] and json.loads(m['data'])['name'] == name, m
        e = cdp.send('Page.getInstallabilityErrors')['installabilityErrors']; e = [i for i in e if i['errorId'] != 'in-incognito']; assert not e, e
        ids.add(cdp.send('Page.getAppId')['appId'])
        for i in json.loads(m['data'])['icons']: assert (site / i['src']).exists()
    assert ids == {base, base + 'dev/'}, ('本番とテスト版が同じアプリになっている', ids)
    ver = "caches.keys().then(a=>a.filter(k=>!k.endsWith('-bgm')))"   # 流れた曲の入れものは、版が変わっても残す
    keys = p.evaluate(ver); assert len(keys) == 2, keys; print('とっておいた版', keys)
    # 電波なしで、最初から開ける。絵も出る。本番とテスト版が混ざらない
    p.close(); q.close(); c.set_offline(True); srv.shutdown(); srv.server_close(); port = srv.server_port
    for url, test in ((base, False), (base + 'dev/', True), (base + '?v=9', False)):
        x = load(url); assert x.is_visible('#go') and (x.locator('#devBadge').count() == 1) == test, url; assert x.evaluate(art) >= 40; x.click('#go'); x.wait_for_timeout(200); assert x.is_visible('#card'); x.close()
    # 新しい版を出すと、つぎに開いたときに切り替わり、古い版は消える
    f = src / 'src/index.template.html'; f.write_text(f.read_text(encoding='utf-8').replace('>ステージ</h2>', '>あたらしいはん</h2>'), encoding='utf-8'); subprocess.check_call([sys.executable, str(src / 'tools/build.py')], stdout=subprocess.DEVNULL); make(src, site)
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', port), functools.partial(Quiet, directory=str(root))); threading.Thread(target=srv.serve_forever, daemon=True).start(); c.set_offline(False)
    x = load(base); assert 'あたらしいはん' in x.content(); 
    for _ in range(4):   # 前の版の通信が残っていると、新しい版は「待ち」になる。閉じて開き直せば切り替わる
        [x.wait_for_timeout(500) for _ in range(30) if set(x.evaluate(ver)) == set(keys) or len(x.evaluate(ver)) != 2]
        if len(x.evaluate(ver)) == 2 and set(x.evaluate(ver)) != set(keys): break
        x.close(); time.sleep(2); x = load(base)
    now = x.evaluate(ver); assert len(now) == 2 and len(set(now) & set(keys)) == 1, (keys, now)
    # 「全ステージを開く」は、テスト版だけに出る
    x.click('#cfg'); assert x.locator('#test-open').count() == 0; x.click('#mback'); y = load(base + 'dev/'); y.click('#cfg'); y.click('#test-open'); y.wait_for_timeout(300); [(y.locator('#modal button:visible').last.click(), y.wait_for_timeout(300)) for _ in range(6) if y.is_visible('#modal')]; assert y.is_enabled('#tower'); y.click('#go'); assert y.locator('#stlist button:disabled').count() == 0; y.click('#chaps button:nth-child(3)'); assert y.is_visible('#hard'); y.close()
    # 案内の窓
    x.click('#cfg'); x.click('[data-tab=app]'); assert 'ホーム画面' in x.inner_text('#mpane')
    ic = b.new_context(viewport={'width': 667, 'height': 375}, user_agent='Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Safari/604.1'); ic.add_init_script(seed); ios = ic.new_page(); ios.goto(base); ios.wait_for_timeout(500); ios.click('#t-go'); ios.click('#cfg'); ios.click('[data-tab=app]'); assert '書き出' in ios.inner_text('#mpane'); ios.screenshot(path=sys.argv[1] + '/ios.png') if len(sys.argv) > 1 else None
    assert not errs, errs; print('RESULT: OK'); b.close()
