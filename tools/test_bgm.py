"""音楽と、先に作った効果音のテスト:  python3 tools/test_bgm.py
公開と同じ形のサイトを手元のサーバーに置き、音声ファイルの曲を確かめる（つなぎ目、切りかえ、読めないとき、おそいとき、電波なし）"""
import functools, http.server, json, shutil, sys, tempfile, threading, time
from pathlib import Path
from playwright.sync_api import sync_playwright
sys.path.insert(0, str(Path(__file__).resolve().parent))
import build
from test_update2 import CLR, robo
R = Path(__file__).resolve().parent.parent
slow, broken, asked = {}, set(), []


class Site(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass

    def do_GET(self):
        n = self.path.split('?')[0].rsplit('/', 1)[-1]
        if n.endswith('.ogg'):
            asked.append(n[:-4]); time.sleep(slow.get(n[:-4], 0))
            if n[:-4] in broken: self.send_error(503); return
        try: super().do_GET()
        except (BrokenPipeError, ConnectionResetError): pass


with tempfile.TemporaryDirectory() as t, sync_playwright() as pw:
    site = Path(t) / 'g'; site.mkdir(); shutil.copytree(R / 'assets', site / 'assets'); h = build.build('dev'); end = h.rindex('</script>'); i = h.rindex('}', 0, end)
    (site / 'index.html').write_text(h[:i] + '\nwindow.__ev=s=>eval(s);\n' + h[i:], encoding='utf-8'); build.pwa(site, 'dev')
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Site, directory=str(site))); threading.Thread(target=srv.serve_forever, daemon=True).start(); base = f'http://127.0.0.1:{srv.server_port}/'
    exe = shutil.which('google-chrome'); b = pw.chromium.launch(executable_path=exe) if exe else pw.chromium.launch(); errs = []
    save = {**robo([4, 9, 3, 15, 27], cleared=20), **CLR, 'rl': 99, 'drill': {'at': 0, 'ok': {}, 'end': 'old', 'said': 1}, 'opt': {'bgm': True, 'se': False}, 'goldGot': {**CLR['goldGot'], 'st': 20}}

    def page(c):
        p = c.new_page(); p.on('pageerror', lambda e: errs.append(str(e))); p.goto(base); p.evaluate("s=>{localStorage.setItem('tsugihagi-dev-v1',s);localStorage.setItem('tsugihagi-dev-open','{\"gacha\":true}')}", json.dumps(save)); p.reload(); p.wait_for_timeout(500); p.click('#t-go'); return p

    ev = lambda p, js: p.evaluate('s=>window.__ev(s)', js)

    def until(p, js, ms=8000):
        try: p.wait_for_function('s=>window.__ev(s)', arg=js, timeout=ms)
        except Exception: raise AssertionError((js, ev(p, "[screen,BGM.want,BGM.now,!!BGM.src,BGM.step,BGM.wait,BGM.fade,Object.keys(BGM.dec),Object.keys(BGM.raw),BGM.bad,AC.state]"), asked[-5:], errs)) from None

    c = b.new_context(viewport={'width': 844, 'height': 390}); p = page(c)
    until(p, "BGM.now==='garage'&&!!BGM.src"); assert ev(p, 'BGM.step') == 0, '合成の曲が先に鳴った'

    # 全部の曲が読めて、つなぎ目で音がとぎれず、段差もない（ゲームと同じ鳴らし方で、つなぎ目の前後2秒ずつを書き出す）
    for n in ev(p, 'Object.keys(BGMF)'):
        r = p.evaluate("""async n=>{const [f,a,b]=window.__ev('BGMF')[n],c=new OfflineAudioContext(1,48000*4,48000),d=await c.decodeAudioData(await (await fetch(f,{cache:'no-store'})).arrayBuffer()),s=c.createBufferSource();s.buffer=d;s.loop=true;s.loopStart=a;s.loopEnd=b;s.connect(c.destination);s.start(0,b-2);
          const x=(await c.startRendering()).getChannelData(0),S=48000,v=[];for(let k=0;k<16;k++){let e=0;for(let i=0;i<S/4;i++)e+=x[k*S/4+i]**2;v.push(10*Math.log10(e/(S/4)+1e-12))}
          let m=0,q=[];for(let i=S*1.9|0;i<S*2.1;i++){const g=Math.abs(x[i]-x[i-1]);if(Math.abs(i-2*S)<4)m=Math.max(m,g);else q.push(g)}q.sort((a,b)=>a-b);return {len:d.duration,a,b,v,jump:m/q[q.length*.998|0]}}""", n)
        assert r['len'] > r['b'] + .05 and r['b'] - r['a'] > 30, (n, r); assert min(r['v'][4:12]) > -45, (n, 'とぎれる', r['v']); assert r['jump'] < 2, (n, '段差', r['jump'])
    print('つなぎ目 OK', len(ev(p, 'Object.keys(BGMF)')), '曲')

    # 画面ごとの曲。もどると続きから鳴る。ボスの曲は、道中で先に取っておく
    p.wait_for_timeout(1500); ev(p, 'openTown()'); until(p, "BGM.now==='town'&&!!BGM.src"); at = ev(p, 'BGM.pos.garage'); assert at > 1; ev(p, 'openHome()'); until(p, "BGM.now==='garage'&&!!BGM.src"); assert ev(p, 'BGM.at') >= at
    ev(p, 'openHut()'); until(p, "BGM.now==='gacha'&&!!BGM.src"); ev(p, 'openTitle()'); until(p, "BGM.now==='title'&&!!BGM.src")
    go = lambda st, a: ev(p, f"lastRun={{stage:{st},direct:{'false' if a == 0 else 'true'}}};enter({{stage:{st},direct:lastRun.direct,def:areaDef({{st:{st},hard:false,route:'gate',a:{a}}})}})")
    go(1, 0); until(p, "BGM.now==='s1'&&!!BGM.src"); p.wait_for_timeout(400); assert ev(p, '!!BGM.raw.boss'); go(1, 'areasOf(1)'); until(p, "BGM.now==='boss'&&!!BGM.src")
    # ボスが弱ると速くなる。行動を選んでいるあいだも、曲はこもらない
    ev(p, 'B.foes[0].hp.body=B.foes[0].max.body*.1'); p.wait_for_timeout(2500); assert 1.06 < ev(p, 'BGM.src.playbackRate.value') <= 1.081; until(p, "B.state==='command'&&V.hold<=0"); p.wait_for_timeout(700); assert ev(p, 'B.state') == 'command' and ev(p, 'BGM.low.frequency.value') > 15000
    # つなぎ目をこえても、いまの位置を正しく数える
    ev(p, "BGM.src.stop();BGM.pos.garage=BGMF.garage[2]-1;openHome()"); until(p, "BGM.now==='garage'&&!!BGM.src"); p.wait_for_timeout(1800); x = ev(p, '[BGM.at,...BGMF.garage.slice(1)]'); assert x[1] <= x[0] < x[1] + 3, x
    assert ev(p, 'Object.keys(BGM.dec).length') <= 3, ev(p, 'Object.keys(BGM.dec)')
    # 効果音：先に作った音が読めていて、材質ごとに鳴る。同じ音は続かない。どの音も無音でなく、となりの音が混ざらない
    until(p, '!!SB.smp'); ev(p, 'S.opt.se=4'); picks = []
    for _ in range(12): ev(p, "SB.last={};SE.hit('iron')"); picks.append(ev(p, 'SB.pick.hit_iron')); p.wait_for_timeout(30)
    assert all(a != b for a, b in zip(picks, picks[1:])) and len(set(picks)) > 2, picks
    ev(p, 'SB.max=9999'); ev(p, "for(const m of ['iron','ice','wood','stone','cloth','?'])for(const k of ['hit','big','brk']){SB.last={};SE[k](m)}SE.just();SB.last={};SE.grab()")
    for q in ("for(const k of Object.keys(SE)){if(!['special','win','cry','roll','pop','step','hit','big','brk'].includes(k)){SB.last={};SE[k]()}}", "for(const n of [1,10])SE.roll(n);for(const c of 'sbg')SE.pop(c)", "for(const l of ['foot','tread','hover','boat'])for(const a of ['平地','水辺','悪路','空中'])for(const c of [false,true]){SB.last={};SB.n=0;SE.step(l,a,c)}", "for(const n in CRY)for(const m of [0,'joy','pinch']){SB.last={};SB.n=0;cry(n,m)}"): ev(p, 'SB.n=0;' + q)
    assert set(ev(p, 'Object.keys(SB.pick)')) == set(ev(p, 'Object.keys(SEF.at)')), set(ev(p, 'Object.keys(SEF.at)')) ^ set(ev(p, 'Object.keys(SB.pick)')); p.wait_for_timeout(2600); ev(p, 'SB.max=40;SB.n=0;SB.vp=SB.vg=1')
    r = p.evaluate("()=>{const E=window.__ev,b=E('SB.smp'),x=b.getChannelData(0),R=b.sampleRate,pk=(s,e)=>{let m=0;for(let i=s*R|0;i<e*R;i++)m=Math.max(m,Math.abs(x[i]));return m};return Object.entries(E('SEF.at')).flatMap(([k,a])=>a.map(([s,l])=>[k,pk(s,s+l),pk(s+l+.01,s+l+.04),s+l<=b.duration]))}")
    assert all(a > .03 and z < .01 and inside for _, a, z, inside in r), r; p.wait_for_function("()=>window.__ev('SB.n')===0", timeout=6000); 
    # 必殺の専用音：絵がある系列は全部あり、鳴って、となりの音が混ざらない。ない系列は鳴らさず、前の音に任せる
    assert sorted(ev(p, "Object.keys(ART).filter(k=>/^cut_/.test(k)).map(k=>k.slice(4))")) == sorted(ev(p, 'Object.keys(SEF.cut)'))
    q = p.evaluate("async()=>{const r=[];for(const f of Object.values(window.__ev('SEF.cut'))){const c=new OfflineAudioContext(2,48000,48000),b=await c.decodeAudioData(await (await fetch(f)).arrayBuffer()),x=b.getChannelData(0);let m=0;for(const v of x)m=Math.max(m,Math.abs(v));r.push([m,b.numberOfChannels,b.duration])}return r}"); assert all(a > .4 and n == 2 and 1 < l < 2 for a, n, l in q), q
    # 使う分だけ読み、4本までしか残さない。読めていない音と、無い系列は、前の音に任せる
    assert ev(p, '[SE.special(999),SE.special(2)].join()') == 'false,false'; until(p, '!!SB.cut[2]'); ev(p, '[1,3,4,5,0].forEach(n=>cutLoad(n))'); until(p, '!!SB.cut[0]&&!!SB.cut[5]'); assert ev(p, '!SB.cut[2]&&Object.keys(SB.cut).length===4&&SB.cutQ.length===4'), ev(p, 'SB.cutQ.join()')
    ev(p, 'SB.n=0'); assert ev(p, 'SE.special(0)') is True and ev(p, 'SB.n') == 1; p.wait_for_function("()=>window.__ev('SB.n')===0", timeout=6000); ev(p, 'S.opt.se=0'); print('効果音 OK', len(r), '個')
    # ボスに勝ったときの曲：章ごとに読めて、鳴るあいだ音楽が休み、終わるともどる。先へ進むと止まる。ザコ戦では鳴らない
    ev(p, 'S.opt.se=4'); assert ev(p, 'Object.keys(WINF).join()') == '1,2,3,4,5'
    for ch, st in ((1, 1), (2, 6), (3, 11), (4, 16), (5, 21)):
        assert ev(p, f'chapterOf({st})') == ch; go(st, 1); until(p, f"B.isBoss&&!!WT.buf[{ch}]"); assert 4.5 < ev(p, f'WT.buf[{ch}].duration') < 7.5
        assert p.evaluate("ch=>{const b=window.__ev('WT.buf['+ch+']'),x=b.getChannelData(0),n=x.length,m=a=>a.reduce((q,v)=>Math.max(q,Math.abs(v)),0);return m(x.slice(0,b.sampleRate*.3|0))>.08&&m(x.slice(-200))<.01}", ch), ch
    ev(p, "B.state='win';SE.win(5,true)"); assert ev(p, '!!WT.src'); ev(p, 'finish(true)'); assert ev(p, 'screen') == 'result'; p.wait_for_timeout(1500); assert ev(p, 'BGM.now===null&&!!WT.src'); until(p, "!WT.src&&BGM.now==='garage'&&!!BGM.src", 9000)
    go(1, 1); until(p, '!!WT.buf[1]'); ev(p, "B.state='win';SE.win(1,true)"); p.wait_for_timeout(300); ev(p, 'openHome()'); until(p, "!WT.src&&BGM.now==='garage'&&!!BGM.src", 3000)
    ev(p, 'SE.win(1)'); assert not ev(p, 'WT.src'); ev(p, 'S.opt.se=0;SE.win(1,true)'); assert not ev(p, 'WT.src'); print('勝利の曲 OK')
    # 環境音：全部が読めて、つなぎ目で段差がない。場所に合った音が鳴り、街と戦いの外では止まる。切にすると止まる。ボスの前は、音楽だけが休む
    ks = ev(p, 'Object.keys(AMBF)'); assert len(ks) == 20 and set(ev(p, 'Object.values(AMB_OF)')) <= set(ks) and all(ev(p, f"!!AMB_OF['{x}']") for x in [*range(1, 26), *(f'c{i}' for i in range(24, 30)), 'week', 'drill'])
    for n in ks:
        r = p.evaluate("""async n=>{const c=new OfflineAudioContext(1,48000*2,48000),d=await c.decodeAudioData(await (await fetch(window.__ev('AMBF')[n],{cache:'no-store'})).arrayBuffer()),s=c.createBufferSource(),L=window.__ev('AMB_SEC');s.buffer=d;s.loop=true;s.loopStart=.05;s.loopEnd=.05+L;s.connect(c.destination);s.start(0,.05+L-1);const x=(await c.startRendering()).getChannelData(0),S=48000;let m=0,e=0,q=[];for(let i=S*.9|0;i<S*1.1;i++){const g=Math.abs(x[i]-x[i-1]);if(Math.abs(i-S)<4)m=Math.max(m,g);else q.push(g)}for(const v of x)e+=v*v;q.sort((a,b)=>a-b);return {len:d.duration,jump:m/q[q.length*.998|0],db:10*Math.log10(e/x.length+1e-12)}}""", n)
        assert r['len'] > 20.1 and r['jump'] < 2.5 and -45 < r['db'] < -14, (n, r)
    ev(p, 'S.opt.bgm=4;S.opt.amb=4;S.kills[2]=9;1'); go(2, 0); until(p, "AMB.now==='sea'&&BGM.now==='s2'"); go(2, 1); assert ev(p, 'B.isBoss'); until(p, 'BGM.now===null', 1200); assert ev(p, "AMB.now") == 'sea'; until(p, "BGM.now==='boss'", 4000); ev(p, 'openTown()'); until(p, "AMB.now==='town'"); ev(p, 'openHome()'); until(p, 'AMB.now===null'); ev(p, 'openTown()'); until(p, "AMB.now==='town'"); ev(p, 'S.opt.amb=0'); until(p, 'AMB.now===null'); ev(p, 'openHome()'); print('環境音 OK', len(ks), '個')
    # いそいで行き来しても、2曲いっしょに鳴らない・消えたままにならない
    for f in ('openTown()', 'openHome()', 'openTown()', 'openTitle()', 'openHome()'): ev(p, f); p.wait_for_timeout(130)
    until(p, "BGM.now==='garage'&&!!BGM.src&&!BGM.fade"); p.wait_for_timeout(500); assert ev(p, 'BGM.bus.gain.value') > .45
    ev(p, 'S.opt.bgm=0'); until(p, '!BGM.src&&BGM.now===null'); ev(p, 'S.opt.bgm=4'); until(p, "!!BGM.src&&BGM.now==='garage'")
    # 音声ファイルのない曲は、合成で鳴る
    ev(p, 'delete BGMF.s8'); go(8, 0); until(p, "BGM.now==='s8'&&!BGM.src&&BGM.step>4"); print('切りかえ OK')

    # 電波なしでも、一度流れた曲は鳴る。流れていない曲は、合成で鳴る
    keep = p.evaluate("caches.open('tsugihagi-dev-bgm').then(c=>c.keys()).then(a=>a.map(r=>r.url.split('/').pop().split('.')[0]))"); assert {'garage', 'town'} <= set(keep), keep
    p.close(); c.set_offline(True); q = c.new_page(); q.on('pageerror', lambda e: errs.append(str(e))); q.goto(base); q.wait_for_timeout(500); q.click('#t-go'); until(q, "BGM.now==='garage'&&!!BGM.src"); q.close(); c.close(); print('電波なし OK')

    # 読めないときは合成で鳴り、おそいときは、合成で鳴らしておいて、そろったら入れかわる
    c = b.new_context(viewport={'width': 844, 'height': 390}, service_workers='block'); broken.update(('garage', 'se')); slow['town'] = 4.5; p = page(c); until(p, "BGM.now==='garage'&&!BGM.src&&BGM.step>4")
    ev(p, 'openTown()'); until(p, "BGM.now==='town'&&!BGM.src&&BGM.step>4"); until(p, "BGM.now==='town'&&!!BGM.src"); p.wait_for_timeout(700); assert ev(p, 'BGM.bus.gain.value') > .45; assert not ev(p, 'SB.smp'); ev(p, 'S.opt.se=4'); ev(p, "SB.last={};SE.hit('ice')"); assert ev(p, 'SB.n') > 3; print('読めないとき・おそいとき OK')
    assert not errs, errs; b.close(); srv.shutdown(); print('RESULT: OK')
