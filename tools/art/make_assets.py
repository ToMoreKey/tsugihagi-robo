#!/usr/bin/env python3
"""イラストの原本を、ゲーム用の素材（assets/）にする。numpy / opencv-python / pillow が必要。

  python3 tools/art/make_assets.py [元画像のフォルダ]

フォルダを省くと、art_src/（画像生成AIや手描きの絵）を優先し、無いものは paint.py が描いた絵を使う。

背景色を抜き、余白を切り、いまのコードの絵と同じ位置・大きさに合わせて assets/art.json に書く。
そろっていない絵はコードの絵のまま動くので、できた分から少しずつ入れられる。
"""
import json, sys
from pathlib import Path
import cv2, numpy as np
from PIL import Image
ROOT = Path(__file__).resolve().parents[2]
JOBS = {j['name']: j for j in json.loads((ROOT / 'tools/art_kit/jobs.json').read_text(encoding='utf-8'))}
# 自動で合わせた位置が気になるときの手直し：名前 → (横のずれ, 縦のずれ, 倍率)。単位はゲーム内の座標
ADJUST = {}


def cut(path, chroma):
    a = np.array(Image.open(path).convert('RGB')).astype(np.float32); r, g, b = a[..., 0], a[..., 1], a[..., 2]
    key = g - np.maximum(r, b) if chroma == '#00ff00' else np.minimum(r, b) - g
    alpha = np.clip((150 - key) / 90, 0, 1)                       # 背景に近いほど透明
    solid = (alpha > .5).astype(np.uint8); n, lab, st, _ = cv2.connectedComponentsWithStats(solid)
    big = st[1:, cv2.CC_STAT_AREA].max() if n > 1 else 0          # 小さなゴミを消す（離れた部品は残す）
    keep = np.isin(lab, [i for i in range(1, n) if st[i, cv2.CC_STAT_AREA] > big * .002]).astype(np.uint8)
    alpha *= cv2.dilate(keep, np.ones((5, 5), np.uint8))
    # ふちに残った背景色をおさえる
    near = cv2.dilate((alpha < .98).astype(np.uint8), np.ones((5, 5), np.uint8)) > 0
    if chroma == '#00ff00': a[..., 1] = np.where(near, np.minimum(g, np.maximum(r, b) * 1.02), g)
    else:
        lim = g * 1.15 + 12; a[..., 0] = np.where(near & (key > 20), np.minimum(r, lim), r); a[..., 2] = np.where(near & (key > 20), np.minimum(b, lim), b)
    ys, xs = np.where(alpha > .4); x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
    return Image.fromarray(np.dstack([a, alpha * 255]).clip(0, 255).astype(np.uint8), 'RGBA').crop((x0, y0, x1, y1))


def main():
    srcs = [Path(sys.argv[1])] if len(sys.argv) > 1 else [ROOT / 'art_src', ROOT / 'tools/art_kit/painted']; table = {}
    for name, j in JOBS.items():
        f = next((q for src in srcs for e in ('.png', '.jpg', '.jpeg', '.webp') if (q := src / (name + e)).exists()), None)
        if not f or j['kind'] == 'style': continue
        out = Path('assets') / {'part': 'parts', 'mob': 'mobs', 'bg': 'bg'}[j['kind']] / f'{name}.webp'; (ROOT / out).parent.mkdir(parents=True, exist_ok=True)
        if j['kind'] == 'bg':
            im = Image.open(f).convert('RGB'); im = im.resize((round(im.width * 720 / im.height), 720), Image.LANCZOS); im.save(ROOT / out, quality=82, method=6); table[name] = [out.as_posix()]; continue
        im = cut(f, j['chroma']); bx = j['box']; bw, bh = bx[2] - bx[0], bx[3] - bx[1]; dx, dy, k = ADJUST.get(name, (0, 0, 1))
        s = (bw * bh / (im.width * im.height)) ** .5 * k; w, h = im.width * s, im.height * s
        ratio = (im.width / im.height) / (bw / bh)
        if not .8 < ratio < 1.25: print(f'注意 {name}: 下絵と縦横の比がちがう（{ratio:.2f}倍）')
        im.thumbnail((512, 512), Image.LANCZOS); im.save(ROOT / out, quality=88, method=6)
        table[name] = [out.as_posix()] + [round(v, 2) for v in ((bx[0] + bx[2]) / 2 - w / 2 + dx, (bx[1] + bx[3]) / 2 - h / 2 + dy, w, h)]
    (ROOT / 'assets').mkdir(exist_ok=True); (ROOT / 'assets/art.json').write_text(json.dumps(table, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
    size = sum((ROOT / v[0]).stat().st_size for v in table.values()); print(f'{len(table)}/{len(JOBS) - 1} 枚を組み込み、合計 {size / 1024:.0f} KB。次は python3 tools/build.py'); rest = [n for n in JOBS if n not in table and JOBS[n]['kind'] != 'style']
    if rest: print('まだの絵:', ' '.join(rest))


if __name__ == '__main__':
    main()
