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


def cut(path, chroma, trim=True):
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
    im = Image.fromarray(np.dstack([a, alpha * 255]).clip(0, 255).astype(np.uint8), 'RGBA')
    if not trim: return im
    ys, xs = np.where(alpha > .4); return im.crop((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1))


def strip(folder, name, m, out):
    """コマ絵を横に並べた1枚にする。戻り値は art.json の1行：[ファイル, x, y, 幅, 高さ, コマ数, 周期, 進め方, まばたき]"""
    ims = [cut(folder / f'{name}_{i}.png', m['chroma'], False) for i in range(m['n'] + m['blink'])]; bb = [i.getbbox() for i in ims]
    x0, y0, x1, y1 = min(b[0] for b in bb) - 2, min(b[1] for b in bb) - 2, max(b[2] for b in bb) + 2, max(b[3] for b in bb) + 2; k = min(1, (260 if int(name.rsplit('_', 1)[1]) > 6 else 320) / max(x1 - x0, y1 - y0)); w, h = round((x1 - x0) * k), round((y1 - y0) * k)
    sheet = Image.new('RGBA', (w * len(ims), h))
    for i, im in enumerate(ims): sheet.paste(im.crop((x0, y0, x1, y1)).resize((w, h), Image.LANCZOS), (w * i, 0))
    sheet.save(ROOT / out, quality=84, method=6); ox, oy, s = m['view']
    return [out.as_posix()] + [round(v, 2) for v in ((x0 - ox) / s, (y0 - oy) / s, (x1 - x0) / s, (y1 - y0) / s)] + [m['n'], m['period'], m['mode'], int(m['blink'])]


def main():
    srcs = [Path(sys.argv[1])] if len(sys.argv) > 1 else [ROOT / 'art_src', ROOT / 'tools/art_kit/painted']; table = {}
    redrawn = {int(p.stem[1:]) for p in (Path(__file__).parent / 'robots').glob('r[0-9][0-9].py')} | {int(p.stem[5:]) for p in (Path(__file__).parent / 'ai_src').glob('robo_[0-9][0-9].jpg')}   # 描き直したロボは robots/make.py と ai_robots.py が作る
    for name, j in JOBS.items():
        if j['kind'] == 'part' and int(name.split('_')[1]) in redrawn: continue
        f = next((q for src in srcs for e in ('.png', '.jpg', '.jpeg', '.webp') if (q := src / (name + e)).exists()), None)
        if not f or j['kind'] == 'style': continue
        out = Path('assets') / {'part': 'parts', 'mob': 'mobs', 'bg': 'bg'}[j['kind']] / f'{name}.webp'; (ROOT / out).parent.mkdir(parents=True, exist_ok=True)
        if j['kind'] == 'bg':
            im = Image.open(f).convert('RGB'); im = im.resize((round(im.width * 720 / im.height), 720), Image.LANCZOS); im.save(ROOT / out, quality=82, method=6); table[name] = [out.as_posix()]; continue
        an = f.parent / 'anim/anim.json'; meta = json.loads(an.read_text(encoding='utf-8')) if an.exists() else {}
        if name in meta and (an.parent / f'{name}_0.png').exists(): table[name] = strip(an.parent, name, meta[name], out); continue
        im = cut(f, j['chroma']); bx = j['box']; bw, bh = bx[2] - bx[0], bx[3] - bx[1]; dx, dy, k = ADJUST.get(name, (0, 0, 1))
        s = (bw * bh / (im.width * im.height)) ** .5 * k; w, h = im.width * s, im.height * s
        ratio = (im.width / im.height) / (bw / bh)
        if not .8 < ratio < 1.25: print(f'注意 {name}: 下絵と縦横の比がちがう（{ratio:.2f}倍）')
        late = int(name.rsplit('_', 1)[1]) > 6; im.thumbnail((400, 400) if late else (512, 512), Image.LANCZOS); im.save(ROOT / out, quality=82 if late else 88, method=6)  # 2章からは枚数が多いので軽くする
        table[name] = [out.as_posix()] + [round(v, 2) for v in ((bx[0] + bx[2]) / 2 - w / 2 + dx, (bx[1] + bx[3]) / 2 - h / 2 + dy, w, h)]
    aj = ROOT / 'assets/art.json'; table.update({k: v for k, v in (json.loads(aj.read_text(encoding='utf-8')) if aj.exists() else {}).items() if k.startswith(('bld_', 'mob_', 'bg_', 'lulu_', 'spin_')) or k == 'bg_town' or k[-3:-2] == '0' and k[-2:].isdigit() and int(k[-2:]) > 23 or k.split('_')[0] in ('head', 'armR', 'armL', 'body', 'legs', 'back', 'hair') and int(k.split('_')[1]) in redrawn})  # 街の絵は make_town.py、コラボの絵は make_collab.py が作る
    (ROOT / 'assets').mkdir(exist_ok=True); (ROOT / 'assets/art.json').write_text(json.dumps(table, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
    size = sum((ROOT / v[0]).stat().st_size for v in table.values()); print(f'{len(table)}/{len(JOBS) - 1} 枚を組み込み、合計 {size / 1024:.0f} KB。次は python3 tools/build.py'); rest = [n for n in JOBS if n not in table and JOBS[n]['kind'] != 'style']
    if rest: print('まだの絵:', ' '.join(rest))


if __name__ == '__main__':
    main()
