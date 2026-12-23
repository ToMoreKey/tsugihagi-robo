#!/usr/bin/env python3
"""コラボ（鐘鳴りのダンジョン）の絵を、ゲーム用の素材にする。numpy / opencv-python / pillow が必要。

  python3 tools/art/make_collab.py

元の絵は tools/art/collab_src/（同じ作者の「鐘鳴りのダンジョン」の素材）。
  人物：192px のドット絵を5つのパーツに切り分け、4倍にしてふちをなめらかにする。武器は攻撃の絵から取り出して持たせる
  敵・背景：大きさと向きをそろえるだけ
できた絵は assets/parts, assets/mobs, assets/bg に置き、位置を assets/art.json に書く。つなぎ目の位置は src/js/34_collab.js の CJ を画面に出すので、変えたら写す。
"""
import json
from pathlib import Path
import cv2, numpy as np
from PIL import Image, ImageDraw
ROOT = Path(__file__).resolve().parents[2]; SRC = Path(__file__).parent / 'collab_src'
N = ['ruby', 'stella', 'silia', 'chloe', 'dain', 'rio']; S, U, PAD, K = 192, 4, 42, .86   # 絵の大きさ、拡大、余白、1ドットのゲーム内の大きさ
OUT = np.array([27, 16, 44, 255]); Y, X = np.mgrid[:S, :S]; TILT = 12.6                       # 腕は、下げたときに .22 ラジアン回して描かれるので、先に逆へ回しておく
# (中心の軸, 首, 足のつけ根の高さ, 右肩, 左肩)
AN = [(95.5, (95, 116), 167, (74, 124), (117, 124)), (93, (94, 112), 167, (68, 116), (118, 116)), (97, (98, 108), 172, (76, 130), (120, 130)), (94, (95, 108), 151, (77, 124), (111, 124)), (95, (98, 90), 149, (58, 78), (126, 78)), (92, (92, 107), 151, (66, 123), (112, 121))]
FOOT = 184
# まばたき：目の中心（左・右）と大きさ、はだの色
EYE = [((81, 93), (112, 93), 9, 9), ((74, 86), (111, 86), 11, 9), ((82, 81), (121, 81), 11, 9), ((80, 84), (118, 84), 11, 9), ((89, 60), (111, 60), 9, 4), ((74, 85), (110, 85), 10, 9)]


def load(name):
    a = np.array(Image.open(SRC / (name + '.webp')).convert('RGBA')).copy(); a[a[..., 3] < 128] = 0; a[..., 3] = (a[..., 3] >= 128) * 255; return a


def poly(*ps):
    im = Image.new('L', (S, S)); d = ImageDraw.Draw(im)
    for p in ps: d.polygon(p, fill=1)
    return np.array(im) > 0


def dil(m, k): return cv2.dilate(m.astype(np.uint8), np.ones((2 * k + 1,) * 2)) > 0


def cut(a, m, top=0, edge=True):
    """m だけを残す。切り口の top より下に、輪郭線を引く"""
    al = a[..., 3] > 0; o = np.where((m & al)[..., None], a, 0).astype(np.uint8)
    if edge: o[m & al & dil(al & ~m, 1) & (Y >= top)] = OUT
    k, l, st, _ = cv2.connectedComponentsWithStats((o[..., 3] > 0).astype(np.uint8), connectivity=8)
    for j in range(1, k):
        if st[j, 4] < 60: o[l == j] = 0
    return o


def flip(p, c):
    q = np.zeros_like(p)
    for x in range(S):
        t = int(2 * c - x)
        if 0 <= t < S: q[:, t] = p[:, x]
    return q


def parts(i):
    a = load(N[i]); al = a[..., 3] > 0; r, g, b = [a[..., k].astype(int) for k in range(3)]; d = {}
    if i == 0:
        arm = poly([(80, 117), (72, 128), (62, 141), (56, 144), (56, 162), (74, 162), (80, 140)]); pink = dil((r > 150) & (r - g > 40) & (b > 90), 1)
        H = (Y < 117) | (((X < 79) | (X > 112)) & (Y < 141) & pink); a2 = a.copy(); a2[pink & (Y >= 115) & (Y < 142) & (X > 104) & al] = a[150, 95]   # 服にかかる髪は、服の色でぬる
        d = dict(head=cut(a, H), armR=cut(a, arm & ~(H & (Y < 141))), body=cut(a2, poly([(80, 117), (112, 117), (118, 140), (121, 167), (69, 167), (73, 140)]) & (Y < 167)), legs=cut(a, Y >= 166))
    elif i == 1:
        hair = (r > 150) & (g > 100) & (b < 150) & (r - b > 70) & ((X < 72) | (X > 112)); H = (Y < 112) | (dil(hair, 2) & (Y < 124) & (X < 58)) | (hair & (Y < 120))
        arm = poly([(55, 112), (72, 110), (74, 122), (72, 138), (66, 146), (66, 160), (50, 160), (50, 138), (55, 124)]); d = dict(head=cut(a, H), armR=cut(a, arm & ~H), body=cut(a, poly([(74, 112), (112, 112), (113, 140), (122, 168), (60, 168), (74, 138)]) & (Y < 167), 122), legs=cut(a, Y >= 166))
    elif i == 2:
        arm = poly([(66, 126), (82, 130), (77, 142), (74, 158), (60, 158), (61, 136)]); L = poly([(118, 130), (132, 126), (136, 136), (135, 158), (121, 158), (118, 142)])
        H = (Y < 108) | ((X <= 62) & (Y < 150)) | ((X < 70) & (Y < 126)) | ((X >= 133) & (Y < 150)) | ((X > 127) & (Y < 122)); G = Y >= 171
        H |= (Y < 126) & ~poly([(80, 107), (116, 107), (121, 113), (123, 121), (122, 127), (71, 127), (70, 121), (77, 115)])   # 肩にかかる髪は、服ではなく頭のほうへ
        d = dict(head=cut(a, H, edge=False), armR=cut(a, arm & ~H), body=cut(a, ~(H | arm | L | G) & ~((Y < 131) & ((X < 70) | (X > 123))), 133), legs=cut(a, G))
    elif i == 3:
        arm = poly([(70, 120), (81, 122), (78, 140), (74, 158), (57, 158), (58, 142)]); H = (Y < 108) | ((Y < 117) & ((X < 71) | (X > 117))); G = (Y >= 150) & (X > 71) & (X < 118) & ~dil((X <= 76) & (Y >= 150) & (r > 90) & (r - b > 30), 2)
        L = poly([(188 - x, y) for x, y in [(70, 120), (81, 122), (78, 140), (74, 158), (57, 158), (58, 142)]]); d = dict(head=cut(a, H, edge=False), armR=cut(a, arm & ~H), body=cut(a, ~(H | arm | L | G), 112), legs=cut(a, G))
    elif i == 4:
        H = ((Y < 61) & (X > 56) & (X < 133)) | poly([(60, 59), (61, 66), (66, 69), (69, 75), (72, 82), (76, 86), (84, 87), (90, 90), (108, 90), (113, 87), (119, 86), (121, 70), (121, 59)])   # かぶとの後ろは、肩当ての手前まで
        R = poly([(30, 62), (62, 64), (73, 80), (74, 100), (64, 108), (62, 134), (98, 136), (95, 180), (60, 180), (62, 154), (8, 152), (8, 124), (32, 130)]) & ~H; R &= ~((X >= 60) & (Y >= 176)); L = poly([(122, 64), (192, 64), (192, 192), (130, 192), (126, 130), (122, 110)]) & ~H
        # ハンマーに隠れた左足は、右足をうつして描き足す
        fb = a.copy(); fb[134:186, 56:95] = a[134:186, 2 * 95 - np.arange(56, 95)]; fb[(np.abs(X - 95) > 32) & (Y >= 134)] = 0; a2 = a.copy(); a2[134:] = np.where((X[134:] < 95)[..., None], fb[134:], a[134:])
        B = ~H & (Y < 150) & ~L & ((X >= 62) | (Y < 134)) & ~(R & (Y < 134)) & (Y >= 85) & ~((Y < 106) & (X < 75)) & ~((Y < 98) & (X > 120)); d = dict(head=cut(a, H), armR=cut(a, R, edge=False), armL=cut(a, L, edge=False), body=cut(a2, B), legs=cut(a2, (Y >= 148) & (X < 130) & (X > 60), edge=False))
    else:
        R = poly([(58, 121), (72, 120), (73, 138), (69, 158), (55, 158), (57, 138)]); L = poly([(107, 116), (118, 118), (121, 128), (150, 90), (162, 90), (160, 132), (132, 160), (104, 176), (100, 164), (114, 152), (108, 136)])
        qv = (X < 62) & (Y >= 94) & ~((X > 50) & (Y < 96)); H = ((Y < 107) & ~qv & ~((X > 123) & (Y > 90))) | ((X > 114) & (X < 123) & (Y < 119) & (r > 100) & (g < 150)); gr = (g > r) & (g > b)
        R &= ~H & ~gr; L &= ~H & ~((X < 109) & (Y < 150)) & ~(gr & (X < 116)); G = (Y >= 150) & (X > 70) & (X < 113) & ~gr; d = dict(head=cut(a, H), armR=cut(a, R), armL=cut(a, L), body=cut(a, ~(H | R | L | G) & ~((X > 116) & (Y > 100)), 116), legs=cut(a, G))
    if 'armL' not in d: d['armL'] = flip(d['armR'], AN[i][0])
    return d


def epx(a):
    h, w = a.shape[:2]; p = np.pad(a, ((1, 1), (1, 1), (0, 0)), 'edge').astype(np.int16); C, T, D, L, R = p[1:-1, 1:-1], p[:-2, 1:-1], p[2:, 1:-1], p[1:-1, :-2], p[1:-1, 2:]
    e = lambda x, y: np.abs(x - y).sum(2) < 48; o = np.repeat(np.repeat(C, 2, 0), 2, 1)
    def s(y, x, A, B, V, W): m = e(A, B) & ~e(A, V) & ~e(B, W); o[y::2, x::2][m] = ((A + B) // 2)[m]
    s(0, 0, T, L, R, D); s(0, 1, T, R, L, D); s(1, 0, D, L, R, T); s(1, 1, D, R, L, T); return o.clip(0, 255).astype(np.uint8)


def big(a, soft=1.0):
    """4倍にして、ふちをなめらかにする。まわりに余白 PAD を付ける"""
    a = np.pad(a, ((PAD, PAD), (PAD, PAD), (0, 0))); b = epx(epx(a)).astype(np.float32); al = b[..., 3:] / 255; p = cv2.GaussianBlur(b[..., :3] * al, (0, 0), soft); q = cv2.GaussianBlur(al[..., 0], (0, 0), soft)[..., None]
    return Image.fromarray(np.dstack([np.where(q > .01, p / np.maximum(q, .01), 0), np.clip((q - .5) * 2 / soft + .5, 0, 1) * 255]).clip(0, 255).astype(np.uint8), 'RGBA')


def weapon(i, pts, axis, w):
    """攻撃の絵から武器を取り出す。axis の向きにならして、ふちのぎざぎざを消す"""
    a = load(N[i] + '_atk'); m = poly(pts) & (a[..., 3] > 0); k, lab = cv2.connectedComponents(m.astype(np.uint8))
    if k > 2: m = lab == 1 + int(np.argmax([(lab == j).sum() for j in range(1, k)]))
    im = big(cut(a, m)); (x0, y0), (x1, y1) = axis; ang = np.degrees(np.arctan2(y1 - y0, x1 - x0)); r = np.array(im.rotate(ang, center=((x0 + PAD) * U, (y0 + PAD) * U), resample=3)).astype(np.float32)
    al = r[..., 3:] / 255; k = (w, 3); p = cv2.blur(r[..., :3] * al, k); q = cv2.blur(al[..., 0], k)[..., None]   # 刃の向きにだけ、ならす
    return Image.fromarray(np.dstack([p / np.maximum(q, .01), np.clip((q - .5) * 3 + .5, 0, 1) * 255]).clip(0, 255).astype(np.uint8), 'RGBA')


def hold(arm, wp, src, dst, rot, sc=1):
    """wp（横向きの武器）の src を、手の位置 dst に合わせて、うでの後ろに置く"""
    z = lambda p: ((p[0] + PAD) * U, (p[1] + PAD) * U); s, d = z(src), z(dst); t = np.radians(-rot); c, n = np.cos(t) * sc, np.sin(t) * sc
    M = np.float32([[c, -n, d[0] - c * s[0] + n * s[1]], [n, c, d[1] - n * s[0] - c * s[1]]]); f = np.array(wp).astype(np.float32); al = f[..., 3:] / 255; p = cv2.warpAffine(np.dstack([f[..., :3] * al, al * 255]), M, wp.size, flags=cv2.INTER_AREA)
    q = p[..., 3:] / 255; im = Image.fromarray(np.dstack([p[..., :3] / np.maximum(q, .01), p[..., 3]]).clip(0, 255).astype(np.uint8), 'RGBA'); im.alpha_composite(arm); return im


def bell(arm):
    """シリアの鈴"""
    t = Image.new('RGBA', arm.size); d = ImageDraw.Draw(t); x, y = (67 + PAD) * U, (153 + PAD) * U; O = (27, 16, 44, 255); d.rectangle((x - 7, y - 6, x + 7, y + 26), fill=(150, 96, 46, 255), outline=O, width=5)
    for w, col in ((0, O), (5, (240, 185, 66, 255))): d.polygon([(x - 14 + w * .5, y + 24 + w), (x + 14 - w * .5, y + 24 + w), (x + 24 - w * .6, y + 56), (x + 34 - w * 1.6, y + 70 - w), (x - 34 + w * 1.6, y + 70 - w), (x - 24 + w * .6, y + 56)], fill=col)
    d.polygon([(x + 3, y + 31), (x + 10, y + 31), (x + 19, y + 57), (x + 25, y + 64), (x + 3, y + 64)], fill=(181, 122, 37, 255)); d.rectangle((x - 13, y + 34, x - 8, y + 54), fill=(255, 236, 170, 255)); d.ellipse((x - 9, y + 64, x + 9, y + 82), fill=(181, 122, 37, 255), outline=O, width=5); t.alpha_composite(arm); return t


def light(arm):
    """シリアの手の光"""
    x, y = (130 + PAD) * U, (160 + PAD) * U; yy, xx = np.mgrid[:arm.height, :arm.width]; al = np.clip(1 - np.hypot(xx - x, yy - y) / 62, 0, 1) ** 1.3 * 255; g = Image.fromarray(np.dstack([np.full_like(al, 255), np.full_like(al, 226), np.full_like(al, 130), al]).astype(np.uint8), 'RGBA'); d = ImageDraw.Draw(g); d.ellipse((x - 17, y - 17, x + 17, y + 17), fill=(255, 252, 230, 255))
    for a, b, z in ((40, -34, 11), (-34, 30, 8), (44, 26, 8)): d.polygon([(x + a, y + b - z), (x + a + z * .3, y + b - z * .3), (x + a + z, y + b), (x + a + z * .3, y + b + z * .3), (x + a, y + b + z), (x + a - z * .3, y + b + z * .3), (x + a - z, y + b), (x + a - z * .3, y + b - z * .3)], fill=(255, 214, 90, 255))
    g.alpha_composite(arm); return g


def blink(i, head):
    """目をとじた顔。目のまわりをはだの色でうめて、まつげの線を引く"""
    if i == 2: a = head.copy(); b = load('silia_atk'); m = (Y > 68) & (Y < 95) & (X > 70) & (X < 125); a[m & (head[..., 3] > 0)] = b[m & (head[..., 3] > 0)]; return a
    a = head.copy(); L, R, w, h = EYE[i]; sk = a[int(L[1] + h + 3), int((L[0] + R[0]) / 2)] if i != 4 else head[75, 86]
    face = X < 115 if i == 4 else X >= 0   # ダインは、かぶとのふちにかからないようにする
    for x, y in (L, R):
        m = face & (np.abs(X - x) <= w) & (np.abs(Y - y) <= h) & (a[..., 3] > 0); a[m] = sk; q = np.abs(Y - (y + h * .35 + 2 - ((X - x) / w) ** 2 * 3)) < (1.3 if i < 4 else 1.1); a[q & face & (np.abs(X - x) <= w - 1)] = OUT
    return a


def walk(p):
    """足ぶみの絵。左を上げる・両足・右を上げる・両足"""
    c = int((np.where(p[..., 3] > 0)[1].min() + np.where(p[..., 3] > 0)[1].max()) / 2) + 1; out = []
    for up in (0, None, 1, None):
        q = p.copy()
        if up is not None: h = (X < c) if up == 0 else (X >= c); m = np.where(h[..., None], p, 0); q = np.where(h[..., None], 0, p); s = np.roll(m, -4, 0); q = np.where(s[..., 3:] > 0, s, q); top = np.where(p[..., 3] > 0)[0].min(); q[:top] = 0
        out.append(q.astype(np.uint8))
    return out + [p]


def sheet(name, ims, an, extra):
    """余白を切り、横に並べて保存する。戻り値は art.json の1行"""
    bb = [i.getbbox() for i in ims]; x0, y0, x1, y1 = min(b[0] for b in bb) - 2, min(b[1] for b in bb) - 2, max(b[2] for b in bb) + 2, max(b[3] for b in bb) + 2; k = min(1, 380 / max(x1 - x0, y1 - y0)); w, h = round((x1 - x0) * k), round((y1 - y0) * k); o = Image.new('RGBA', (w * len(ims), h))
    for j, im in enumerate(ims): o.paste(im.crop((x0, y0, x1, y1)).resize((w, h), 3), (w * j, 0))
    f = f'assets/parts/{name}.webp'; o.save(ROOT / f, quality=88, method=6); ox, oy = (an[0] + PAD) * U, (an[1] + PAD) * U; return [f] + [round(v * K / U, 2) for v in (x0 - ox, y0 - oy, x1 - x0, y1 - y0)] + extra


def main():
    aj = ROOT / 'assets/art.json'; T = json.loads(aj.read_text(encoding='utf-8')); cj = {}
    for i in range(6):
        d = parts(i); n = 24 + i; ax, neck, hip, sr, sl = AN[i]; aR, aL = big(d['armR']), big(d['armL'])
        if i == 0: aR = hold(aR, weapon(0, [(141, 124), (140, 112), (156, 96), (166, 94), (166, 104), (148, 124)], ((144, 121), (161, 99)), 9), (144, 121), (66, 154), 32, 1.35)
        if i == 1: aR = hold(aR, weapon(1, [(117, 112), (125, 118), (170, 72), (180, 72), (180, 84), (135, 126), (142, 134), (136, 140), (112, 126)], ((123, 129), (174, 77)), 25), (123, 129), (57, 151), 12)
        if i == 2: aR, aL = bell(aR), light(aL)
        if i == 3: w = weapon(3, [(152, 95), (162, 92), (184, 124), (178, 128), (152, 104)], ((160, 97), (180, 124)), 25); aR = hold(aR, w, (160, 97), (66, 150), 8, 1.1); aL = hold(aL, w, (160, 97), (124, 150), -28, 1.1)
        rot = lambda im, p: im.rotate(TILT, center=((p[0] + PAD) * U, (p[1] + PAD) * U), resample=3)
        T[f'head_0{n}'] = sheet(f'head_0{n}', [big(d['head']), big(blink(i, d['head']))], neck, [1, 1, 't', 1]); T[f'body_0{n}'] = sheet(f'body_0{n}', [big(d['body'])], (ax, hip), []); T[f'armR_0{n}'] = sheet(f'armR_0{n}', [rot(aR, sr)], sr, []); T[f'armL_0{n}'] = sheet(f'armL_0{n}', [rot(aL, sl)], sl, [])
        T[f'legs_0{n}'] = sheet(f'legs_0{n}', [big(p) for p in walk(d['legs'])], (ax, hip), [4, .8976, 'w', 1])
        f = lambda p: [round((p[0] - ax) * K, 1), round((p[1] - hip) * K, 1)]; cj[n] = {'h': round((FOOT - hip) * K, 1), 'head': f(neck), 'armR': f(sr), 'armL': f(sl)}
    for n, k, ms in zip(range(24, 30), 'mglibd', (('star', 'comet'), ('sprite', 'hawk'), ('wax', 'choir'), ('familiar', 'raven'), ('imp', 'sala'), ('mushroom', 'moth'))):
        for t, m in zip('abc', (*ms, 'boss')):   # ザコは右向きで描く決まりなので、左右を返す
            im = Image.open(SRC / f'{k}_{m}.webp').convert('RGBA'); im = im.crop(im.getbbox()).transpose(Image.FLIP_LEFT_RIGHT); f = f'assets/mobs/mob_c{n}{t}.webp'; im.save(ROOT / f, quality=86, method=6); s = (62 if t == 'c' else 54) / max(im.width * .8, im.height); T[f'mob_c{n}{t}'] = [f] + [round(v, 2) for v in (-im.width * s / 2, -im.height * s + 2, im.width * s, im.height * s)]
        f = f'assets/bg/bg_c{n}.webp'; Image.open(SRC / f'scene_{k}.jpg').convert('RGB').save(ROOT / f, quality=78, method=6); T[f'bg_c{n}'] = [f]
    aj.write_text(json.dumps(T, ensure_ascii=False, indent=1) + '\n', encoding='utf-8'); print('CJ =', json.dumps(cj))


if __name__ == '__main__':
    main()
