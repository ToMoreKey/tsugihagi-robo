#!/usr/bin/env python3
"""必殺の全画面の絵（Geminiの絵）を、ゲーム用に変換する:  python3 tools/art/make_cut.py 絵のフォルダ
フォルダには cut_00.png（ブリキ）のように「cut_系列2けた」の名前で置く。1400×1400（元が小さければ、その大きさ）の正方形に切りぬき、assets/cut/ と assets/art.json に入れる"""
import json, re, sys
from pathlib import Path
from PIL import Image, ImageOps
R = Path(__file__).resolve().parents[2]
W, H = 1400, 1400


def main():
    out, tab = R / 'assets/cut', R / 'assets/art.json'
    out.mkdir(exist_ok=True); art = json.loads(tab.read_text(encoding='utf-8'))
    for f in sorted(Path(sys.argv[1]).iterdir()):
        m = re.fullmatch(r'cut_(\d\d)\.(png|jpe?g|webp)', f.name, re.I)
        if not m: continue
        n = int(m[1]); im = ImageOps.exif_transpose(Image.open(f)).convert('RGB'); k = min(W, *im.size); im = ImageOps.fit(im, (k, k), Image.LANCZOS); im.save(out / f'cut_{n}.webp', quality=82, method=6)
        art[f'cut_{n}'] = [f'assets/cut/cut_{n}.webp', 0, 0, k, k]; print(f.name, '->', f'cut_{n}.webp', (out / f'cut_{n}.webp').stat().st_size // 1024, 'KB')
    tab.write_text(json.dumps(art, ensure_ascii=False, indent=1), encoding='utf-8', newline='\n')


if __name__ == '__main__':
    main()
