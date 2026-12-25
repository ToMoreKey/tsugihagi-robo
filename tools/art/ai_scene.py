"""画像生成AI（Gemini）で作った背景、街の建物、アイコンを、ゲーム用にする。
使い方：python3 tools/art/ai_scene.py（全部）／ python3 tools/art/ai_scene.py 21 22 week gacha（名前を書いたものだけ）
tools/art/ai_src/ の bg_番号.jpg → assets/bg/、bg_town.jpg と town_建物.jpg → assets/town/、npc_施設 → assets/npc/、title_ → assets/title/、icon.jpg → assets/icons/。art.json の2つ目の値 1 は「地面までふくむ1枚の絵」のしるし。
"""
import json, sys
from pathlib import Path
import cv2
import numpy as np
from PIL import Image, ImageEnhance, ImageFilter
from ai_key import Mk, key, raw_of, solid

ROOT = Path(__file__).resolve().parents[2]
SRC = Path(__file__).resolve().parent / 'ai_src'

# ロボが見分けやすいように、細かい所の明暗を弱める（SOFT）。白っぽいロボが溶けこむ所は、少し暗くする（DARK）
# 第4便の絵は、ロボの立つ所が落ち着いた色で描いてあるので、弱めの調整だけにする
SOFT, DARK = .07, {7: .93, 8: .95, 9: .9, 14: .95, 22: 1.12}
WIDE = 1840   # 背景の横はば
def tone(im, n):
    if im.width > WIDE: im = im.resize((WIDE, round(im.height * WIDE / im.width)), Image.LANCZOS)
    im = Image.blend(im, im.filter(ImageFilter.GaussianBlur(26)), SOFT); return ImageEnhance.Brightness(im).enhance(DARK[n]) if n in DARK else im

# 街の建物：1枚に3段階。W＝いちばん大きい段階の横幅（街の1区画は136）。CUT＝消す所（絵の煙はゲームの中で出すので消す。空き地は、十字に見えないように立て札の上を消す）
TOWN = dict(craft=128, scrap=130, mill=128, shop=122, lab=130, gate=104, gacha=126)
CUT = dict(craft=[(640, 190, 820, 299), (1130, 50, 1290, 134)], mill=[(660, 110, 800, 204), (1184, 80, 1300, 156), (1100, 80, 1184, 197)], lot=[(630, 135, 715, 221)])
def town(art, K=4):
    for name, W in [*TOWN.items(), ('lot', 112)]:
        if ONLY and name not in ONLY: continue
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
        if ONLY and f.stem[4:] not in ONLY: continue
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

# ガチャの機械・カプセル・持ち物。1枚に何個も並んでいるものを、左上から順に切り出す。art.json は [ファイル, 幅, 高さ]（高さ100を基準にした大きさ）
GACHA = dict(machine=(['junk', 'gold'], 560), capsule=(['wheel_j', 'wheel_g', 'cap_s', 'cap_b', 'cap_g', 'top_s', 'low_s', 'top_b', 'low_b', 'top_g', 'low_g', 'pop'], 200), items=(['screw', 'gold', 'bag', 'chest', 'plan_band', 'plan_cook', 'plan_shop', 'plan_sail'], 150))
def gacha(art):
    (ROOT / 'assets/gacha').mkdir(exist_ok=True)
    for sheet, (names, H) in GACHA.items():
        f = SRC / f'gacha_{sheet}.jpg'; a, bg = raw_of(f); c = solid(a, bg, key(f), []); h, w = a.shape[:2]; k, l, st, ce = cv2.connectedComponentsWithStats(cv2.dilate((c[..., 3] > 40).astype(np.uint8), np.ones((5, 5), np.uint8)))
        cols, rows = dict(machine=(2, 1), capsule=(4, 3), items=(4, 2))[sheet]; unit = None
        for i, name in enumerate(names):
            x0, y0 = w // cols * (i % cols), h // rows * (i // cols); own = [j for j in range(1, k) if st[j, 4] > 30 and x0 <= ce[j][0] < x0 + w // cols and y0 <= ce[j][1] < y0 + h // rows]; o = c.copy(); o[~np.isin(l, own)] = 0; im = Image.fromarray(o); b = im.getchannel('A').point(lambda v: 255 if v > 24 else 0).getbbox()
            u = H / (h if sheet == 'machine' else 300); im = im.crop(b); g = f'assets/gacha/{sheet[:3]}_{name}.webp'; im.resize((round(im.width * u), round(im.height * u)), Image.LANCZOS).save(ROOT / g, quality=88, method=6); art[f'gc_{name if sheet != "machine" else "box_" + name}'] = [g, round(im.width / 3, 1), round(im.height / 3, 1)]; print(name, b, (ROOT / g).stat().st_size // 1024, 'KB')

# タイトル画面。景色（1枚絵）、手前の飾り（下のふちにそろえて切る）、ロゴ（文字の外側で切る）。横用と縦用がある
def title(art):
    (ROOT / 'assets/title').mkdir(exist_ok=True)
    for v, size in (('wide', (1760, 755)), ('tall', (1000, 1778))):
        o = f'assets/title/bg_{v}.webp'; Image.open(SRC / f'title_bg_{v}.jpg').convert('RGB').resize(size, Image.LANCZOS).save(ROOT / o, quality=82, method=6); art[f'title_bg_{v}'] = [o]
        for part, w in (('front', size[0]), ('logo', 1200 if v == 'wide' else 900)):
            f = SRC / f'title_{part}_{v}.jpg'; a, bg = raw_of(f); im = Image.fromarray(solid(a, bg, key(f), [])); b = Image.fromarray((np.array(im)[..., 3] > 60).astype(np.uint8) * 255).getbbox()
            if part == 'front': b = (0, b[1], im.width, im.height)   # 左右と下は、絵のふちまで使う
            im = im.crop(b); o = f'assets/title/{part}_{v}.webp'; im.resize((w, round(im.height * w / im.width)), Image.LANCZOS).save(ROOT / o, quality=84, method=6); art[f'title_{part}_{v}'] = [o]
        print('title', v, [(ROOT / f'assets/title/{q}_{v}.webp').stat().st_size // 1024 for q in ('bg', 'front', 'logo')], 'KB')

# 戦闘のいちばん手前を流れる飾り。front_ch章.jpg は横2×縦5。1段が1ステージぶん。art.json は [ファイル, 幅, 高さ]（1ステージの2つで共通の縮尺）
def front(art):
    (ROOT / 'assets/front').mkdir(exist_ok=True); total = 0
    for f in sorted(SRC.glob('front_ch*.jpg')):
        ch = int(f.stem[8:]); a, bg = raw_of(f); c = solid(a, bg, key(f), []); h, w = a.shape[:2]; k, l, cs, ce = cv2.connectedComponentsWithStats(cv2.dilate((c[..., 3] > 60).astype(np.uint8), np.ones((9, 9), np.uint8)))
        for i in range(10):   # ますから少しはみ出した絵もあるので、かたまりの中心で、どのますのものかを決める
            x, y = w // 2 * (i % 2), h // 5 * (i // 2); own = [j for j in range(1, k) if cs[j, 4] > 400 and x <= ce[j][0] < x + w // 2 and y <= ce[j][1] < y + h // 5]; o = c.copy(); o[~np.isin(l, own)] = 0; g = i // 2 + ch * 5 - 4
            if g in (5, 6, 7, 9, 10): r_, g_, b_ = [o[..., q].astype(int) for q in range(3)]; o[(g_ > r_ * .92) & (g_ > b_ * 1.18) & (g_ > 45)] = 0; o[..., 1] = np.minimum(o[..., 1], np.maximum(o[..., 0], o[..., 2]).astype(int) + 4).astype(np.uint8)   # 草木のない絵は、光のまわりに残った背景の緑を消す
            im = Image.fromarray(o); im = im.crop(Image.fromarray((np.array(im)[..., 3] > 70).astype(np.uint8) * 255).getbbox()); u = 440 / (w // 2); st = ch * 5 - 4 + i // 2
            q = ImageEnhance.Brightness(im.convert('RGB')).enhance(.8); q.putalpha(im.getchannel('A')); o = f'assets/front/{st}_{i % 2}.webp'; q.resize((round(im.width * u), round(im.height * u)), Image.LANCZOS).save(ROOT / o, quality=80, method=6); art[f'front_{st}_{i % 2}'] = [o, round(im.width * u / 2.3, 1), round(im.height * u / 2.3, 1)]; total += (ROOT / o).stat().st_size
    print('手前の飾り', total // 1024, 'KB')

# タイトルのボタンと名札。3段を、上から go・opt・note の順に切り出す（CSSの border-image で、まん中だけのばす）
def ui(art):
    f = SRC / 'title_ui.jpg'; a, bg = raw_of(f); c = solid(a, bg, key(f), []); k, l, st, ce = cv2.connectedComponentsWithStats((c[..., 3] > 60).astype(np.uint8)); big = sorted([j for j in range(1, k) if st[j, 4] > 9000], key=lambda j: st[j, 1])[:3]
    for name, j in zip(('go', 'opt', 'note'), big):
        x, y, w, h = st[j][:4]; im = Image.fromarray(c[y:y + h, x:x + w]); im = im.resize((round(w * 120 / h), 120), Image.LANCZOS); o = f'assets/title/ui_{name}.webp'; im.save(ROOT / o, quality=84, method=6); art[f'title_ui_{name}'] = [o]; print('title_ui', name, im.size, (ROOT / o).stat().st_size // 1024, 'KB')

def icon():   # アプリのアイコン。mask は、丸く切り抜かれても顔が欠けないように、まわりを広く残す
    im = Image.open(SRC / 'icon.jpg').convert('RGB')
    for box, jobs in (((112, 95, 912, 895), ((512, ''), (192, ''), (180, ''))), ((0, 0, 1024, 1024), ((512, '-mask'),))):
        for s, tail in jobs: im.crop(box).resize((s, s), Image.LANCZOS).quantize(255).save(ROOT / f'assets/icons/icon-{s}{tail}.png')

if __name__ == '__main__':
    ONLY = set(sys.argv[1:]); p = ROOT / 'assets/art.json'; art = json.loads(p.read_text(encoding='utf-8')); total = 0
    for f in sorted(SRC.glob('bg_*.jpg')):
        n = f.stem[3:]
        if ONLY and n not in ONLY and n.lstrip('0') not in ONLY: continue
        n = int(n) if n.isdigit() else n; o = 'assets/town/bg.webp' if n == 'town' else f'assets/bg/bg_{n}.webp'; tone(Image.open(f).convert('RGB'), n).save(ROOT / o, quality=80, method=6); art[f'bg_{n}'] = [o, 1]; total += (ROOT / o).stat().st_size // 1024
    print('背景の合計', total, 'KB'); town(art); npc(art)
    if not ONLY or 'gacha' in ONLY: gacha(art)
    if not ONLY or 'title' in ONLY: title(art); ui(art)
    if not ONLY or 'front' in ONLY: front(art)
    if not ONLY: icon()
    p.write_text(json.dumps(art, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
