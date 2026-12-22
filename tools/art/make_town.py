#!/usr/bin/env python3
"""街の絵（assets/town/）を作る:  python3 tools/art/make_town.py → python3 tools/build.py
src/js/32_town_art.js の下絵に、paint.py と同じやり方で描き込む。playwright・numpy・opencv-python・Pillow が必要"""
import base64, io, json, shutil, sys, zlib
from pathlib import Path
import numpy as np
from PIL import Image
from playwright.sync_api import sync_playwright
R = Path(__file__).resolve().parents[2]
sys.path[:0] = [str(R / 'tools'), str(R / 'tools/art')]
from make_assets import cut
from paint import background, paint
OUT, KEY, S = R / 'assets/town', '#ff00ff', 1024
JS = '''([id, look, bg, S]) => { const k = 6, o = document.createElement('canvas'); o.width = o.height = S; const g = o.getContext('2d'); g.fillStyle = bg; g.fillRect(0, 0, S, S); g.translate(S / 2, S - 40); g.scale(k, k); TOWN_ART[id](g, look); return o.toDataURL('image/png').split(',')[1]; }'''
BG = '''() => { const o = document.createElement('canvas'), k = 768 / 390; o.width = 1840; o.height = 768; const g = o.getContext('2d'); g.scale(k, k); townBg(g); return o.toDataURL('image/png').split(',')[1]; }'''


def main():
    src = '\n'.join((R / f'src/js/{n}.js').read_text(encoding='utf-8') for n in ('10_data', '30_robot', '32_town_art')) + '\nwindow.TOWN_ART = TOWN_ART;'
    OUT.mkdir(parents=True, exist_ok=True); table = {}
    with sync_playwright() as pw:
        exe = shutil.which('google-chrome'); b = pw.chromium.launch(executable_path=exe) if exe else pw.chromium.launch(); p = b.new_page()
        p.set_content('<body></body>'); p.add_script_tag(content=src); load = lambda r: np.array(Image.open(io.BytesIO(base64.b64decode(r))).convert('RGB'))
        for id in ('craft', 'scrap', 'mill', 'shop', 'lab', 'gate', 'lot'):
            for look in (1,) if id == 'lot' else (1, 2, 3):
                name = f'bld_{id}_{look}'; art = paint(load(p.evaluate(JS, [id, look, KEY, S])), KEY, zlib.crc32(name.encode())); tmp = io.BytesIO(); Image.fromarray(art).save(tmp, 'PNG')
                im = cut(tmp, KEY, False); x0, y0, x1, y1 = im.getbbox(); im = im.crop((x0, y0, x1, y1)); f = OUT / f'{id}_{look}.webp'; small = im.copy(); small.thumbnail((360, 360), Image.LANCZOS); small.save(f, quality=84, method=6)
                table[name] = [f.relative_to(R).as_posix()] + [round(v, 2) for v in ((x0 - S / 2) / 6, (y0 - (S - 40)) / 6, (x1 - x0) / 6, (y1 - y0) / 6)]
        im = Image.fromarray(background(load(p.evaluate(BG)), 77)); im.resize((round(im.width * 640 / im.height), 640), Image.LANCZOS).save(OUT / 'bg.webp', quality=80, method=6); table['bg_town'] = ['assets/town/bg.webp']; b.close()
    f = R / 'assets/art.json'; old = {k: v for k, v in json.loads(f.read_text(encoding='utf-8')).items() if not k.startswith('bld_') and k != 'bg_town'}; f.write_text(json.dumps({**old, **table}, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
    print(len(table), '枚', sum((R / v[0]).stat().st_size for v in table.values()) // 1024, 'KB')


if __name__ == '__main__':
    main()
