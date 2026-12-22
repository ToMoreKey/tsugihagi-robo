#!/usr/bin/env python3
"""ホーム画面のアイコンを、ゲームのロボの絵から作る:  python3 tools/art/make_icon.py
先に python3 tools/build.py を実行しておく。playwright と Pillow が必要"""
import base64, io, json, re, shutil
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright
R = Path(__file__).resolve().parents[2]
OUT = R / 'assets/icons'
html = (R / 'index.html').read_text(encoding='utf-8')
# 絵を埋めこむ（ファイルのままだと、描いた結果を取り出せない）
for f in set(re.findall(r'assets/(?:parts|mobs|bg)/\w+\.webp\?v=\w+', html)):
    html = html.replace(f, 'data:image/webp;base64,' + base64.b64encode((R / f.split('?')[0]).read_bytes()).decode())
i = html.rindex('}\n</script>')
html = html[:i] + """
window.icon = (k, y) => { const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'), b = g.createRadialGradient(256, 210, 40, 256, 256, 380);
  b.addColorStop(0, '#ffc861'); b.addColorStop(1, '#e2701f'); g.fillStyle = b; g.fillRect(0, 0, 512, 512); g.save(); g.translate(256, 256); g.fillStyle = 'rgba(255,240,200,.28)'; for (let i = 0; i < 12; i++) { g.rotate(Math.PI / 6); g.beginPath(); g.moveTo(0, 0); g.lineTo(-34, -400); g.lineTo(34, -400); g.fill(); } g.restore();
  drawRobot(g, 250 - 14 * k, y, 3.1 * k, { head: 0, armR: 1, armL: 2, body: 3, legs: 4 }, { t: .6 }); return c.toDataURL('image/png'); };
""" + html[i:]
tmp = R / '.tmp_icon.html'
tmp.write_text(html, encoding='utf-8')
OUT.mkdir(parents=True, exist_ok=True)
try:
    with sync_playwright() as pw:
        exe = shutil.which('google-chrome')
        b = pw.chromium.launch(executable_path=exe) if exe else pw.chromium.launch()
        p = b.new_page(viewport={'width': 844, 'height': 390}); p.goto(tmp.as_uri()); p.wait_for_timeout(2500)
        for k, y, jobs in ((1.28, 690, ((512, ''), (192, ''), (180, ''))), (1, 616, ((512, '-mask'),))):
            im = Image.open(io.BytesIO(base64.b64decode(p.evaluate(f'icon({k},{y})').split(',')[1]))).convert('RGB')
            for s, tail in jobs:
                im.resize((s, s), Image.LANCZOS).quantize(200).save(OUT / f'icon-{s}{tail}.png')
        b.close()
finally:
    tmp.unlink()
print('icons:', sorted(f.name for f in OUT.iterdir()))
