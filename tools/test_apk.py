"""Android用のアプリのテスト:  python3 tools/test_apk.py できた.apk
APKの中のページを、アプリと同じ住所・通信なしでブラウザに読ませる。アプリの機能（TGApp）は、まねたものを使う。Java の側は実機で確かめる"""
import hashlib, json, shutil, subprocess, sys, zipfile
from playwright.sync_api import sync_playwright
from test_update2 import robo, CLR
z = zipfile.ZipFile(sys.argv[1]); names = set(z.namelist()); HOST = 'https://tsugihagi.invalid'
types = {'html': 'text/html', 'webp': 'image/webp', 'png': 'image/png', 'ogg': 'audio/ogg'}
info = subprocess.run(['aapt', 'dump', 'badging', sys.argv[1]], capture_output=True, text=True).stdout
lst = z.read('assets/www/app.txt').decode().splitlines(); dev = '.tsugihagirobo.test' in info
# 通信の許可と、取りに行く所は、TEST版だけ。一覧は、中のファイルとぴったり同じ
assert ('INTERNET' in info) == dev == ('assets/update.txt' in names) and int(lst[0][3:]) > 1e9 and lst[2] == 'shell 1'
assert {n for n in names if n.startswith('assets/www/')} == {'assets/www/app.txt'} | {'assets/www/' + x.split(' ', 3)[3] for x in lst[3:]}
for x in lst[3:]: _, h, n, f = x.split(' ', 3); q = z.read('assets/www/' + f); assert len(q) == int(n) and hashlib.sha256(q).hexdigest() == h, f
assert 'io.github.tomorekey.tsugihagirobo' in info and "sdkVersion:'26'" in info
assert z.getinfo('resources.arsc').compress_type == 0 and not [n for n in names if n.endswith(('.keystore', '.jks', '.pem'))]
MOCK = "window.__n=[];window.TGApp={version:()=>'0.0',copy:t=>__n.push(['copy',t]),view:v=>__n.push(['view',v]),photo:(b,s)=>{__n.push(['photo',b.slice(0,8),s]);return 'ok'}};"
with sync_playwright() as pw:
    e = shutil.which('google-chrome'); b = pw.chromium.launch(executable_path=e, args=['--autoplay-policy=no-user-gesture-required'])
    for tall in (True, False):
        c = b.new_context(viewport={'width': 390, 'height': 844} if tall else {'width': 844, 'height': 390}, has_touch=True, is_mobile=True); lost, errs, got = [], [], set()

        def serve(r):
            u = r.request.url.split('?')[0].split('#')[0]
            if not u.startswith('http'): r.continue_(); return
            p = 'assets/www/' + (u[len(HOST) + 1:] or 'index.html') if u.startswith(HOST) else ''
            if p in names: got.add(p); r.fulfill(status=200, body=z.read(p), content_type=types[p.rsplit('.', 1)[1]])
            else: lost.append(u); r.fulfill(status=404, body='')
        c.route('**/*', serve); c.add_init_script(MOCK.replace("'0.0'", "'0.9'")); p = c.new_page(); p.on('pageerror', lambda x: errs.append(str(x)))
        # はじめて：触らなくても曲が流れる
        p.goto(HOST + '/'); p.wait_for_timeout(5000); assert any('/bgm/' in g for g in got), ('曲が流れない', len(got)); assert p.is_visible('#title')
        # 自動更新：進み具合と失敗の理由を帯に出す。そろったら、タイトルでも読み込み直す
        if dev:
            for a, t in (("3,98,''", '更新 3/98'), ("-1,0,'http 404 a.webp'", '更新できず：http 404 a.webp'), ("98,98,''", '準備ができました')): p.evaluate(f'window.appLoad({a})'); assert t in p.inner_text('#devBadge'), t
            p.evaluate('window.__x=1'); p.evaluate('window.appNews(true)'); p.wait_for_timeout(3000); assert p.evaluate('window.__x===undefined') and p.is_visible('#title') and '更新' not in p.inner_text('#devBadge')
        s = {**robo([3, 20, 37, 36, 21], cleared=22), **CLR, 'rl': 70, 'drill': {'at': 0, 'ok': {}, 'end': 'old', 'said': 1}}
        for k in ('tsugihagi-v1', 'tsugihagi-dev-v1'): p.evaluate('([k,v])=>localStorage.setItem(k,v)', [k, json.dumps(s)])
        back = lambda: p.evaluate('window.appBack()'); p.reload(); p.wait_for_timeout(1500); assert back() is False; p.tap('#t-go'); p.wait_for_timeout(400); assert p.is_visible('#home') and back() is False
        for go, scr in (('#togarage', 'garage'), ('#totown', 'town'), ('#go', 'stage'), ('#cfg', 'menu'), ('#torival', 'special')):
            p.tap(go); p.wait_for_timeout(500); assert p.is_visible('#' + scr), scr
            for _ in range(3):
                if p.is_visible('#home') and not p.is_visible('#modal'): break
                assert back() is True; p.wait_for_timeout(400)
            assert p.is_visible('#home'), ('もどれない', scr)
        # 戦闘中は、やめるかを聞く窓。もう1度で戦いにもどる
        p.tap('#go'); p.wait_for_timeout(400); p.locator('#card .main').first.tap(); p.wait_for_selector('#battle:not([hidden])', timeout=9000); p.wait_for_timeout(500); back(); p.wait_for_timeout(200); assert p.is_visible('#modal'); back(); p.wait_for_timeout(200); assert p.is_visible('#battle') and not p.is_visible('#modal')
        # コピー・アプリの説明・画面の向き
        p.reload(); p.wait_for_timeout(1500); p.tap('#t-opt'); p.wait_for_timeout(200); p.tap('#view-tall' if tall else '#view-wide'); assert ['view', 'tall' if tall else 'wide'] in p.evaluate('__n'); p.tap('#mbox .close'); p.tap('#t-go'); p.wait_for_timeout(300)
        p.tap('#cfg'); p.wait_for_timeout(200); p.locator('#mtabs button', has_text='アプリ').tap(); p.wait_for_timeout(200); assert '0.9' in p.inner_text('#mpane'); p.locator('#mtabs button', has_text='セーブ').tap(); p.locator('#mpane button', has_text='コピー').tap(); p.wait_for_timeout(200); assert any(x[0] == 'copy' and len(x[1]) > 50 for x in p.evaluate('__n')); back(); p.wait_for_timeout(300)
        # 自動更新の知らせ：ホームでは読み込み直し、ほかの画面では、ホームにもどるまで待つ。セーブは残る
        old = p.evaluate("[...Array(localStorage.length).keys()].map(i=>localStorage.key(i)).filter(k=>/^tsugihagi-(dev-)?v1$/.test(k)).map(k=>JSON.parse(localStorage[k]).cleared).join()")
        p.evaluate('window.__same=1;appNews(false)'); p.wait_for_timeout(200); assert p.evaluate('window.__same') == 1; p.tap('#togarage'); p.wait_for_timeout(300); p.evaluate('appNews(true)'); p.wait_for_timeout(500); assert p.evaluate('window.__same') == 1 and p.is_visible('#garage')
        back(); p.wait_for_function('()=>!window.__same', timeout=6000); p.wait_for_timeout(1500); assert p.is_visible('#home'); assert old == p.evaluate("[...Array(localStorage.length).keys()].map(i=>localStorage.key(i)).filter(k=>/^tsugihagi-(dev-)?v1$/.test(k)).map(k=>JSON.parse(localStorage[k]).cleared).join()")
        p.evaluate('window.__same=1;appNews(true)'); p.wait_for_function('()=>!window.__same', timeout=6000); p.wait_for_timeout(1500); assert p.is_visible('#home')
        # 写真
        p.tap('#togarage'); p.wait_for_timeout(300); p.tap('#tolook'); p.wait_for_timeout(300); p.locator('.lktabs button', has_text='撮影').tap(); p.wait_for_timeout(600)
        for q, send in (('#photo-save', False), ('#photo-share', True)): p.tap(q); p.wait_for_timeout(900); assert p.evaluate('__n.filter(x=>x[0]==="photo").pop()') == ['photo', 'iVBORw0K', send]
        lost = [u for u in lost if not u.endswith(('/favicon.ico', 'manifest.webmanifest'))]; assert not lost and not errs, (lost[:5], errs[:3]); print('tall' if tall else 'wide', len(got), 'files'); c.close()
    b.close()
print('RESULT: OK')
