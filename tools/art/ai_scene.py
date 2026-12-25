"""画像生成AI（Gemini）で作った背景、街の建物、アイコンを、ゲーム用にする。
使い方：python3 tools/art/ai_scene.py
tools/art/ai_src/ の bg_番号.jpg → assets/bg/、bg_town.jpg と town_建物.jpg → assets/town/、npc_施設 → assets/npc/、icon.jpg → assets/icons/。art.json の2つ目の値 1 は「地面までふくむ1枚の絵」のしるし。
"""
import json
from pathlib import Path
import cv2
import numpy as np
from PIL import Image, ImageEnhance, ImageFilter
from ai_key import Mk, key, raw_of, solid

ROOT = Path(__file__).resolve().parents[2]
SRC = Path(__file__).resolve().parent / 'ai_src'

# ロボが見分けやすいように、細かい所の明暗を弱める（SOFT）。白っぽいロボが溶けこむ所は、少し暗くする（DARK）
SOFT, DARK = .24, {7: .9, 8: .92, 9: .8, 14: .92}
def tone(im, n): im = Image.blend(im, im.filter(ImageFilter.GaussianBlur(26)), SOFT); return ImageEnhance.Brightness(im).enhance(DARK[n]) if n in DARK else im

# 街の建物：1枚に3段階。W＝いちばん大きい段階の横幅（街の1区画は136）。CUT＝消す所（絵の煙はゲームの中で出すので消す。空き地は、十字に見えないように立て札の上を消す）
TOWN = dict(craft=128, scrap=130, mill=128, shop=122, lab=130, gate=104)
CUT = dict(craft=[(640, 190, 820, 299), (1130, 50, 1290, 134)], mill=[(660, 110, 800, 204), (1184, 80, 1300, 156), (1100, 80, 1184, 197)], lot=[(630, 135, 715, 221)])
def town(art, K=4):
    for name, W in [*TOWN.items(), ('lot', 112)]:
        f = SRC / f'town_{name}.jpg'; a, bg = raw_of(f); c = solid(a, bg, key(f), []) if name in ('lab', 'lot') else key(f); size = (a.shape[1], a.shape[0])
        if name in CUT: m = Mk(size, *[[(x0, y0), (x1, y0), (x1, y1), (x0, y1)] for x0, y0, x1, y1 in CUT[name]]); c[..., 3] = (c[..., 3] * (1 - m)).astype(np.uint8)
        n = 1 if name == 'lot' else 3; k, l, st, _ = cv2.connectedComponentsWithStats(cv2.dilate((c[..., 3] > 40).astype(np.uint8), np.ones((9, 9), np.uint8))); big = sorted(sorted(range(1, k), key=lambda i: -st[i, 4])[:n], key=lambda i: st[i, 0]); own = {i: [i] for i in big}
        for i in range(1, k):   # はなれた磁石や立て札は、いちばん近い建物に付ける
            if i not in own and st[i, 4] > 60: cx = st[i, 0] + st[i, 2] / 2; own[min(big, key=lambda b: max(st[b, 0] - cx, cx - st[b, 0] - st[b, 2], 0))].append(i)
        out = []
        for i in big: o = c.copy(); o[~np.isin(l, own[i])] = 0; im = Image.fromarray(o); out.append((im, im.getchannel('A').point(lambda v: 255 if v > 24 else 0).getbbox()))
        u = W / (out[-1][1][2] - out[-1][1][0]); base = max(b[3] for _, b in out)
        for j, (im, b) in enumerate(out, 1):
            w, h = (b[2] - b[0]) * u, (b[3] - b[1]) * u; o = f'assets/town/{name}_{j}.webp'; im.crop(b).resize((round(w * K), round(h * K)), Image.LANCZOS).save(ROOT / o, quality=88, method=6)
            art[f'bld_{name}_{j}'] = [o, round(-w / 2, 2), round(2 - h, 2), round(w, 2), round(h, 2)]; print(name, j, round(w), round(h), (b[0], b[1], b[2], b[3]), round(u, 4), (ROOT / o).stat().st_size // 1024, 'KB')

# 施設の人：1枚に3つの姿（ふつう・うれしい・考えごと）。3枚とも同じ大きさの枠に、足もとをそろえて入れる。art.json の2つ目の値は「枠の高さ ÷ ふつうの姿の背」
def npc(art, H=400):
    (ROOT / 'assets/npc').mkdir(exist_ok=True)
    for f in sorted(SRC.glob('npc_*.*')):
        c = key(f); k, l, st, _ = cv2.connectedComponentsWithStats(cv2.dilate((c[..., 3] > 40).astype(np.uint8), np.ones((7, 7), np.uint8))); big = sorted(sorted(range(1, k), key=lambda i: -st[i, 4])[:3], key=lambda i: st[i, 0]); own = {i: [i] for i in big}
        for i in range(1, k):
            if i not in own and st[i, 4] > 90: cx = st[i, 0] + st[i, 2] / 2; own[min(big, key=lambda b: abs(st[b, 0] + st[b, 2] / 2 - cx))].append(i)
        got = []
        for i in big:
            o = c.copy(); o[~np.isin(l, own[i])] = 0; m = o[..., 3] > 24; ys, xs = np.where(m); y0, y1 = ys.min(), ys.max() + 1; foot = xs[ys > y1 - (y1 - y0) * .12]; got.append((Image.fromarray(o), float(np.median(foot)), xs.min(), xs.max() + 1, y0, y1))
        half = max(max(x - a0, b0 - x) for _, x, a0, b0, _, _ in got) + 3; top = max(y1 - y0 for *_, y0, y1 in got) + 3; u = H / top; name = f.stem[4:]
        for face, (im, x, _, _, _, y1) in zip('njs', got):
            o = f'assets/npc/{name}_{face}.webp'; im.crop((round(x - half), round(y1 - top), round(x + half), round(y1))).resize((round(half * 2 * u), H), Image.LANCZOS).save(ROOT / o, quality=88, method=6); art[f'npc_{name}_{face}'] = [o, round(top / (got[0][5] - got[0][4]), 3)]
        print(name, [round(g[5] - g[4]) for g in got], art[f'npc_{name}_n'][1], sum((ROOT / art[f'npc_{name}_{q}'][0]).stat().st_size for q in 'njs') // 1024, 'KB')

def icon():   # アプリのアイコン。mask は、丸く切り抜かれても顔が欠けないように、まわりを広く残す
    im = Image.open(SRC / 'icon.jpg').convert('RGB')
    for box, jobs in (((112, 95, 912, 895), ((512, ''), (192, ''), (180, ''))), ((0, 0, 1024, 1024), ((512, '-mask'),))):
        for s, tail in jobs: im.crop(box).resize((s, s), Image.LANCZOS).quantize(255).save(ROOT / f'assets/icons/icon-{s}{tail}.png')

if __name__ == '__main__':
    p = ROOT / 'assets/art.json'; art = json.loads(p.read_text(encoding='utf-8')); total = 0
    for f in sorted(SRC.glob('bg_*.jpg')):
        n = f.stem[3:]; n = int(n) if n.isdigit() else n; o = 'assets/town/bg.webp' if n == 'town' else f'assets/bg/bg_{n}.webp'; tone(Image.open(f).convert('RGB'), n).save(ROOT / o, quality=86, method=6); art[f'bg_{n}'] = [o, 1]; total += (ROOT / o).stat().st_size // 1024
    print('背景の合計', total, 'KB'); town(art); npc(art); icon()
    p.write_text(json.dumps(art, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
