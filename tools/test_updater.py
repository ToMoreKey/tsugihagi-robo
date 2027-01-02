"""アプリの自動更新（android/ の Updater.java）のテスト:  python3 tools/test_updater.py
この中だけのサーバーから、本物の Updater に取らせる。端末は使わない（画面とのつなぎは実機で確かめる）"""
import functools, hashlib, http.server, shutil, subprocess, tempfile, threading
from pathlib import Path
R = Path(__file__).resolve().parent.parent
RUN = '''package io.github.tomorekey.tsugihagirobo;
import java.io.*;
public class Run {
  static String all(InputStream in) throws IOException { ByteArrayOutputStream o = new ByteArrayOutputStream(); int b; while ((b = in.read()) >= 0) o.write(b); in.close(); return o.toString("UTF-8"); }
  public static void main(final String[] a) throws Exception {
    Updater u = new Updater(new File(a[0]), new Updater.Apk() { public InputStream open(String n) throws IOException { return new FileInputStream(new File(a[1], n)); } }, a[2]);
    StringBuilder s = new StringBuilder();
    for (String c : a[3].split(",")) {
      if (c.equals("pick")) s.append(u.pick()); else if (c.equals("ok")) u.ok(); else if (c.equals("clean")) u.clean(); else if (c.equals("check")) s.append(u.check());
      else try { s.append(all(u.open(c))); } catch (IOException e) { s.append("none"); }
      s.append("|");
    }
    System.out.print(s);
  }
}'''


class Web(http.server.SimpleHTTPRequestHandler):
    got = []; moved = False

    def log_message(self, *a): pass

    def do_GET(self):
        Web.got.append(self.path.split('?')[0][1:])
        if Web.moved: self.send_response(302); self.send_header('Location', '/x'); self.end_headers(); return
        super().do_GET()


def put(d, at, files, shell=1, ver=None):
    shutil.rmtree(d, ignore_errors=True); rows = [f'at {at}', f'ver {ver or at}', f'shell {shell}']
    for n, t in files.items(): f = d / n; f.parent.mkdir(parents=True, exist_ok=True); f.write_text(t, encoding='utf-8'); b = t.encode(); rows.append(f'file {hashlib.sha256(b).hexdigest()} {len(b)} {n}')
    (d / 'app.txt').write_text('\n'.join(rows) + '\n', encoding='utf-8')


with tempfile.TemporaryDirectory() as t:
    t = Path(t); apk, site, dat = t / 'apk', t / 'site', t / 'dat'; site.mkdir(); (t / 'Run.java').write_text(RUN, encoding='utf-8')
    subprocess.run(['javac', '-encoding', 'UTF-8', '-d', str(t / 'cls'), str(t / 'Run.java'), str(R / 'android/src/io/github/tomorekey/tsugihagirobo/Updater.java')], check=True, stderr=subprocess.DEVNULL)
    s = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Web, directory=str(site))); threading.Thread(target=s.serve_forever, daemon=True).start(); url = f'http://127.0.0.1:{s.server_port}/'

    def go(cmds, want, to=url):
        Web.got.clear(); r = subprocess.run(['java', '-cp', str(t / 'cls'), 'io.github.tomorekey.tsugihagirobo.Run', str(dat), str(apk), to, cmds], capture_output=True, text=True); assert r.returncode == 0, r.stderr; got = r.stdout.split('|')[:-1]
        want = want.split('|'); assert got == want, (cmds, got, want); return list(Web.got)
    blobs = lambda: len(list((dat / 'files').iterdir()))
    put(apk, 100, {'index.html': 'A', 'a/x.webp': 'x', 'a/y.webp': 'y'})
    # 同じ版・つながらない・行き先なし：APKの中身のまま
    put(site, 100, {'index.html': 'Z'}); go('clean,pick,index.html,ok,check,index.html', '|100|A||0|A'); go('pick,check', '100|3', 'http://127.0.0.1:9/'); assert go('check', '0', '') == []
    # 新しい版：変わったファイルだけを取る。いまのページは前の版のまま、次に読みこむと替わる。起動し直しても残る
    put(site, 200, {'index.html': 'B', 'a/x.webp': 'x', 'a/z.webp': 'z'}); assert go('pick,check,index.html,a/z.webp,pick,index.html,a/x.webp,a/y.webp,a/z.webp,ok', '100|1|A|none|200|B|x|none|z|') == ['app.txt', 'a/z.webp', 'index.html']
    assert blobs() == 2; assert go('pick,index.html,ok,check', '200|B||0') == ['app.txt']
    # とちゅうで足りない・中身がちがう・大きさがちがう・一覧がこわれている・ほかへ飛ばされる：いまの版のまま。続きは次に取る
    put(site, 300, {'index.html': 'C', 'a/n.webp': 'nn', 'a/m.webp': 'mm'}); (site / 'a/n.webp').write_text('XX'); go('pick,check,pick,index.html,ok', '200|3|200|B|'); (site / 'a/n.webp').write_text('nnn'); go('check', '3'); (site / 'a/n.webp').unlink(); go('check', '3')
    (site / 'a/n.webp').write_text('nn'); good = (site / 'app.txt').read_text()
    for bad in ('', 'x', good.replace('a/n.webp', '../n.webp'), good.replace('a/n.webp', '/n.webp'), good.replace(' 2 a/n', ' -2 a/n'), good.replace('index.html', 'indez.html'), good + 'zip 1\n', '<html>'): (site / 'app.txt').write_text(bad); go('check,pick,ok', '3|200|')
    (site / 'app.txt').write_text(good); Web.moved = True; go('check', '3'); Web.moved = False; got = go('check,pick,index.html,ok,clean', '1|300|C||'); assert 'a/m.webp' not in got and 'a/n.webp' in got; assert blobs() == 3
    # とちゅうで閉じても、起動のときに取りかけを消さない。続きだけを取る。1つだめでも、ほかは取っておく
    put(site, 350, {'index.html': 'C2', 'a/b.webp': 'bb', 'a/c.webp': 'cc', 'a/d.webp': 'dd'}); (site / 'a/b.webp').unlink(); go('check,pick,ok', '3|300|'); go('clean,pick,ok', '|300|'); (site / 'a/b.webp').write_text('bb'); assert go('clean,check,pick,index.html,ok,clean', '|1|350|C2||') == ['app.txt', 'a/b.webp']; assert blobs() == 4
    # 外側が古い：取らない
    put(site, 400, {'index.html': 'D'}, shell=2); assert go('check,pick,ok', '2|350|') == ['app.txt']
    # 起動しきれない版：2回続いたら、APKの中身にもどし、同じ版は取り直さない。もっと新しい版は取る
    put(site, 500, {'index.html': 'E'}); go('check', '1'); go('pick', '500'); go('pick', '500'); go('pick,index.html,ok,check', '100|A||0'); put(site, 600, {'index.html': 'F'}); go('check,pick,ok', '1|600|')
    # 取ったファイルが消えたとき・APKのほうが新しくなったとき：APKの中身を使い、古いファイルを消す
    for f in (dat / 'files').iterdir(): f.unlink()
    go('pick,index.html,check,pick,index.html,ok', '100|A|1|600|F|'); put(apk, 700, {'index.html': 'G'}); go('clean,pick,index.html,check', '|700|G|0'); assert blobs() == 0
    s.shutdown()
print('RESULT: OK')
