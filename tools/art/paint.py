#!/usr/bin/env python3
"""下絵（tools/art_kit/refs/）に、陰影・つや・塗装のはげ・傷・発光を描き込んでイラスト風にする。画像生成AIは使わない。

  python3 tools/art/make_kit.py && python3 tools/art/paint.py [出力先（省略時 tools/art_kit/painted）] [--from 7]
--from は、その番号のシリーズから先だけを描く
"""
import json, sys, zlib
from pathlib import Path
import cv2, numpy as np
ROOT = Path(__file__).resolve().parents[2]; KIT = ROOT / 'tools/art_kit'
hexc = lambda h: np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], np.float32)
INK = hexc('#1a1d24')
GLOW = [hexc(c) for c in ('#fff3b0', '#ff5a3c', '#ff6a3a', '#ffe27a', '#59d3ff', '#ffcf4a', '#59e0ff', '#ff5f94', '#ffe6ef', '#dffaff', '#ff6b57', '#ff5f5f', '#ffb347', '#3c6fd1', '#fff6b8', '#7cf0c0', '#d8ff7a')]
METAL = [hexc(c) for c in ('#d3dbe0', '#9aa3ab', '#c3ccd2', '#bcc4b2', '#6b7584', '#a9b5cc', '#c8d0d6', '#d3dade', '#e8edf0', '#cfd6d0', '#8b949a', '#6d7880', '#c8d0d6', '#555d66')]
blur = lambda a, s: cv2.GaussianBlur(a, (0, 0), s)


def noise(rng, n, s): a = blur(rng.standard_normal((n, n)).astype(np.float32), s); return a / (a.std() + 1e-6)


def paint(img, chroma, seed):
    rng = np.random.default_rng(seed); n = img.shape[0]; a = img.astype(np.float32); r, g, b = a[..., 0], a[..., 1], a[..., 2]
    key = g - np.maximum(r, b) if chroma == '#00ff00' else np.minimum(r, b) - g; sil = (key < 128).astype(np.uint8)
    line = (np.abs(a - INK).sum(2) < 60) & (sil > 0)
    # --- 色の面ごとに、ふくらみ（高さ）を作る
    q = (img // 10).astype(np.int32); code = q[..., 0] * 10000 + q[..., 1] * 100 + q[..., 2]; H = np.zeros((n, n), np.float32); near = np.zeros((n, n), np.float32); base = a.copy(); glow = np.zeros((n, n), np.float32); metal = np.zeros((n, n), np.float32); known = line.copy()
    vals, cnt = np.unique(code[(sil > 0) & ~line], return_counts=True)
    for v in vals[cnt > 260]:
        m0 = ((code == v) & (sil > 0) & ~line).astype(np.uint8); k, lab, st, _ = cv2.connectedComponentsWithStats(m0, connectivity=4)
        for i in range(1, k):
            if st[i, 4] < 180: continue
            x, y, w, h = st[i, :4]; x0, y0, x1, y1 = max(0, x - 3), max(0, y - 3), min(n, x + w + 3), min(n, y + h + 3); m = (lab[y0:y1, x0:x1] == i).astype(np.uint8); d = cv2.distanceTransform(cv2.copyMakeBorder(m, 1, 1, 1, 1, cv2.BORDER_CONSTANT), cv2.DIST_L2, 5)[1:-1, 1:-1]
            R = min(d.max(), 74); t = np.clip(d / max(R, 1), 0, 1); hh = np.sqrt(1 - (1 - t) ** 2) * R * .85; M = m > 0; H[y0:y1, x0:x1][M] = hh[M]; near[y0:y1, x0:x1][M] = d[M]; known[y0:y1, x0:x1] |= M
            col = np.median(a[y0:y1, x0:x1][M], 0); base[y0:y1, x0:x1][M] = col
            if min(np.abs(col - c).sum() for c in GLOW) < 26 and st[i, 4] < n * n * .03: glow[y0:y1, x0:x1][M] = 1
            if min(np.abs(col - c).sum() for c in METAL) < 26: metal[y0:y1, x0:x1][M] = 1
    H = blur(H, 3.2); gy, gx = np.gradient(H); nz = 1 / np.sqrt(gx ** 2 + gy ** 2 + 1); nx, ny = -gx * nz, -gy * nz
    # 全体の大きな丸み
    D = cv2.distanceTransform(sil, cv2.DIST_L2, 5); T = np.clip(D / max(D.max() * .9, 1), 0, 1); G = blur(np.sqrt(1 - (1 - T) ** 2) * D.max() * .5, 14); Gy, Gx = np.gradient(G); nx2, ny2 = nx - Gx * .55, ny - Gy * .55; ln = np.sqrt(nx2 ** 2 + ny2 ** 2 + nz ** 2); nx2, ny2, nz2 = nx2 / ln, ny2 / ln, nz / ln
    L = np.array([-.48, -.66, .58]); diff = nx2 * L[0] + ny2 * L[1] + nz2 * L[2]; hv = L + [0, 0, 1]; hv = hv / np.linalg.norm(hv); sp = np.clip(nx2 * hv[0] + ny2 * hv[1] + nz2 * hv[2], 0, 1)
    # アニメ塗り：なめらかな陰影に、段のある影と光を重ねる
    step = lambda x, e, w: 1 / (1 + np.exp(-(x - e) / w)); shade = .77 + .34 * np.clip(diff, 0, 1) + .11 * step(diff, .36, .025) + .09 * step(diff, .78, .03) - .10
    grime = noise(rng, n, 34) * .5 + noise(rng, n, 9) * .3; yy = np.linspace(0, 1, n)[:, None]; shade = shade - np.clip(grime + yy * 1.3 - .7, 0, 2) * .035 + noise(rng, n, 1.4) * .007
    ao = np.clip(near / 15, 0, 1); shade *= .82 + .18 * ao
    f = np.where(glow > 0, 1.0, shade)[..., None]; cool = np.array([.93, .97, 1.10]); warm = np.array([1.04, 1.01, .94]); k = np.clip((shade - .78) / .34, 0, 1)[..., None]; out = base * f * (cool * (1 - k) + warm * k)
    # 金属：明るい帯のうつりこみ
    band = np.sin(nx2 * 5.2 - ny2 * 7.4) * .5 + .5; out += (metal * (band ** 3 * 52 - 16))[..., None]
    # 塗装のはげ：面のふちに、下の金属が見える
    chip = (noise(rng, n, 5) + noise(rng, n, 2) * .55 > 1.75) & (near > 1.5) & (near < 13) & (metal == 0) & (glow == 0) & (base.sum(2) > 190); c8 = blur(chip.astype(np.float32), .9)[..., None]; out = out * (1 - c8) + (np.array([186, 192, 198]) * np.clip(shade, .7, 1.1)[..., None]) * c8; edge = np.clip(blur(np.roll(chip, (-2, -2), (0, 1)).astype(np.float32), 1) - c8[..., 0], 0, 1); out *= (1 - .45 * edge)[..., None]
    # 細い傷
    sc = np.zeros((n, n), np.float32)
    for _ in range(22):
        x, y = rng.integers(n * .1, n * .9, 2); an = rng.normal(-.7, .5); ln_ = rng.uniform(12, 52); cv2.line(sc, (int(x), int(y)), (int(x + np.cos(an) * ln_), int(y + np.sin(an) * ln_)), float(rng.uniform(.3, .8)), 1, cv2.LINE_AA)
    out += (sc * (glow == 0) * (near > 5) * 34)[..., None]
    # つや
    spec = np.clip(sp, 0, 1) ** 46 * .62 + step(sp, .972, .006) * .30; out += (spec * (glow == 0) * np.clip(near / 9, 0, 1) * (175 + metal * 60))[..., None]
    # ふちの照り返し（右下に青い光）
    rim = np.clip(nx2 * .62 + ny2 * .62 - .30, 0, 1) * (near < 20) * (glow == 0); out += rim[..., None] * np.array([52, 92, 140])
    # 発光
    core = np.clip(near / 9, 0, 1) * glow; out = np.where(glow[..., None] > 0, base + (255 - base) * (core[..., None] ** 4) * .34, out)
    # 輪郭線：面の色を少しふくんだ濃紺
    amb = blur(np.where(known[..., None] & ~line[..., None], base, 90).astype(np.float32), 14); ink = INK * .86 + amb * .13; lm = blur(line.astype(np.float32), .8)[..., None]; out = out * (1 - lm) + ink * lm
    unk = (~known & (sil > 0)); un = blur(unk.astype(np.float32), .7)[..., None]; out = out * (1 - un) + (a * .92) * un  # 面と線の境目
    hal = blur(glow, 13) * 1.0 + blur(glow, 30) * .7; gc = blur(base * glow[..., None], 18) / (blur(glow, 18)[..., None] + 1e-3); out = out + (255 - np.clip(out, 0, 255)) * np.clip(hal, 0, 1)[..., None] * (gc / 255) * .30
    gray = out.mean(2, keepdims=True); out = np.where(glow[..., None] > 0, out, gray + (out - gray) * 1.13)  # 少しあざやかに
    out = np.where(sil[..., None] > 0, out, hexc(chroma)); s = cv2.dilate(sil, np.ones((3, 3), np.uint8)); return np.clip(out, 0, 255).astype(np.uint8)


def smooth_face(img, out, name):
    """人型の顔（白い面）だけは、傷やはげを出さず、なめらかにする"""
    if name not in ('head_021', 'head_022'): return out
    m = (np.abs(img.astype(int) - (243, 245, 251)).sum(2) < 14).astype(np.uint8); ys = np.nonzero(m)[0]
    if not len(ys): return out
    t = np.clip((np.arange(img.shape[0]) - ys.min()) / (np.ptp(ys) + 1), 0, 1)[:, None, None]; q = blur(cv2.erode(m, np.ones((3, 3), np.uint8)).astype(np.float32), 1.2)[..., None] * .88
    return np.clip(out * (1 - q) + img * (1 - .1 * t ** 2) * q, 0, 255).astype(np.uint8)


def background(img, seed):
    rng = np.random.default_rng(seed); h, w = img.shape[:2]; a = img.astype(np.float32); n = max(h, w); z = lambda s: noise(rng, n, s)[:h, :w]
    dx, dy = z(9) * 1.0, z(9) * 1.0; gx, gy = np.meshgrid(np.arange(w, dtype=np.float32), np.arange(h, dtype=np.float32)); a = cv2.remap(a, gx + dx, gy + dy, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)  # 筆のゆらぎ
    edge = np.clip(np.abs(cv2.Laplacian(blur(a.mean(2), 1.2), cv2.CV_32F)) / 6, 0, 1); flat = 1 - blur(edge, 3); y = np.linspace(0, 1, h)[:, None]
    cloud = blur(z(60) * .6 + z(26) * .3 + z(11) * .16, 1); a *= (1 + np.clip(cloud, -1.4, 1.8) * .055 * (1.25 - y) + z(3) * .012 + cv2.resize(rng.standard_normal((h // 2, w // 26)).astype(np.float32), (w, h), interpolation=cv2.INTER_CUBIC) * .012 * flat)[..., None]
    lum = blur(np.clip(a.mean(2) - 185, 0, 70), 34)[..., None]; a += lum * np.array([1.5, 1.25, .95]); haze = np.exp(-((y - .72) / .13) ** 2)[..., None] * .16; mean = a[int(h * .5):int(h * .72)].mean((0, 1)); a = a * (1 - haze) + (mean * .5 + 128) * haze
    vig = 1 - .16 * (np.abs(y - .45) * 1.6) ** 2; return np.clip(a * vig[..., None], 0, 255).astype(np.uint8)


def main():
    args = sys.argv[1:]; first = 0
    if '--from' in args: i = args.index('--from'); first = int(args[i + 1]); del args[i:i + 2]
    num = lambda name: int(name.rsplit('_', 1)[1])
    out = Path(args[0]) if args else KIT / 'painted'; out.mkdir(parents=True, exist_ok=True)
    for j in json.loads((KIT / 'jobs.json').read_text(encoding='utf-8')):
        if num(j['name']) < first: continue
        img = cv2.cvtColor(cv2.imread(str(KIT / j['base_image'].replace('bg_', 'wide_bg_'))), cv2.COLOR_BGR2RGB); seed = zlib.crc32(j['name'].encode()); r = background(img, seed) if j['kind'] == 'bg' else smooth_face(img, paint(img, j['chroma'], seed), j['name']); cv2.imwrite(str(out / (j['name'] + '.png')), cv2.cvtColor(r, cv2.COLOR_RGB2BGR))
    # コマ絵。傷や塗装のはげが動かないよう、同じ部品は全コマ同じ乱数で描く
    meta = json.loads((KIT / 'refs/anim/anim.json').read_text(encoding='utf-8')); (out / 'anim').mkdir(exist_ok=True)
    for name, m in meta.items():
        if num(name) < first: continue
        for i in range(m['n'] + m['blink']):
            img = cv2.cvtColor(cv2.imread(str(KIT / f'refs/anim/{name}_{i}.png')), cv2.COLOR_BGR2RGB); cv2.imwrite(str(out / f'anim/{name}_{i}.png'), cv2.cvtColor(smooth_face(img, paint(img, m['chroma'], zlib.crc32(name.encode())), name), cv2.COLOR_RGB2BGR))
    (out / 'anim/anim.json').write_text(json.dumps(meta), encoding='utf-8')
    print('OK', out)


if __name__ == '__main__':
    main()
