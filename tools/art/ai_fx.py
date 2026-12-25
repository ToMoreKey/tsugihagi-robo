"""画像生成AI（Gemini）で作ったエフェクトの絵を、ゲーム用にする。
使い方：python3 tools/art/ai_fx.py [確認用の画像の書き出し先]
黒い背景の絵は、明るさから透明度を作る（ゲームでは加算で重ねる）。けむりと水は白いままにして、ゲームで色を付ける。
コマの位置のずれは、ここでそろえる。c＝まん中、b＝下の中央、t＝上の中央、-＝動かさない。art.json は [ファイル, 横の数, 縦の数]
"""
import json, sys
from pathlib import Path
import cv2
import numpy as np
from PIL import Image
from ai_key import key, raw_of, solid

ROOT = Path(__file__).resolve().parents[2]; SRC = Path(__file__).resolve().parent / 'ai_src'; OUT = ROOT / 'assets/fx'
CELL = 232   # 1ますの大きさ
SHEET = dict(boom='ccccc---', smoke='ccccc---', fire='bbbbbbbb', slash='cccccccc', hit='cccccccc', wave='ccccccbb', elec='tttbcccc', ice='bbbcbbbc', wind='bbbbcccc', liquid='bbb-cccc', magic='ccccbcbc')
step = lambda v, a, b: np.clip((v - a) / (b - a), 0, 1)


def alpha(a, soft):   # 黒 → 透明。soft＝けむりと水（白い所は不透明にして、灰色の陰を残す）
    v = a.max(2)
    if soft: al = step(v, 6, soft); rgb = np.repeat(np.clip(.42 + v / 255 * .66, 0, 1)[..., None], 3, 2) * 255   # うすれていくコマが、黒いしみに見えないようにする
    else: al = step(v, 9, 250); rgb = np.where(v[..., None] > 1, a / np.maximum(v[..., None], 1) * 255, 0)
    return np.dstack([rgb, al * 255])


def place(c, mode):   # 明るい所の範囲を測って、ますの決まった位置へ動かす
    m = cv2.GaussianBlur(c[..., 3], (0, 0), 2) > 60
    if mode == '-' or not m.any(): return c
    ys, xs = np.where(m); s = c.shape[0]; w = c[..., 3] * m; cx = (xs.min() + xs.max()) / 2 if mode != 't' else (w[:s // 3].sum(0) * np.arange(s)).sum() / max(1, w[:s // 3].sum()); dx = s / 2 - cx
    dy = s / 2 - (ys.min() + ys.max()) / 2 if mode == 'c' else s * .95 - ys.max() if mode == 'b' else s * .04 - ys.min()
    lim = s * .16; return cv2.warpAffine(c.astype(np.float32), np.float32([[1, 0, np.clip(dx, -lim, lim)], [0, 1, np.clip(dy, -lim, lim)]]), (s, s))


def premul_resize(c, size):   # 透明な所の色がにじまないように、色に透明度を掛けてから縮める
    a = c[..., 3:4] / 255; q = cv2.resize(np.dstack([c[..., :3] * a, c[..., 3]]).astype(np.float32), size, interpolation=cv2.INTER_AREA); al = q[..., 3:4] / 255; return np.dstack([np.where(al > .004, q[..., :3] / np.maximum(al, .004), 0), q[..., 3]]).clip(0, 255).astype(np.uint8)


def main():
    OUT.mkdir(exist_ok=True); p = ROOT / 'assets/art.json'; art = json.loads(p.read_text(encoding='utf-8')); total = 0; view = []
    def save(name, arr, cols, rows, q=80):
        nonlocal total; o = f'assets/fx/{name}.webp'; Image.fromarray(arr).save(ROOT / o, quality=q, alpha_quality=80, method=6); art['fx_' + name] = [o, cols, rows]; n = (ROOT / o).stat().st_size; total += n; view.append(Image.fromarray(arr)); print(name, arr.shape[1::-1], n // 1024, 'KB')
    for name, modes in SHEET.items():
        a = np.array(Image.open(SRC / f'fx_{name}.jpg')).astype(np.float32); h, w = a.shape[:2]; s = w // 4; c = alpha(a, dict(smoke=95, liquid=120).get(name)); sheet = np.zeros((CELL * 2, CELL * 4, 4), np.uint8)
        for i, m in enumerate(modes):
            x, y = i % 4, i // 4; q = c[y * h // 2:y * h // 2 + s, x * s:x * s + s]
            if name in ('fire', 'boom', 'ice', 'wind', 'magic', 'liquid') or m != '-': q = place(q, m)
            fade = np.minimum.outer(np.minimum(np.arange(s), np.arange(s)[::-1]), np.full(s, s)).clip(0, 10) / 10; q = q.copy(); q[..., 3] *= fade * fade.T   # ますの端でぷつんと切れないようにする
            sheet[y * CELL:(y + 1) * CELL, x * CELL:(x + 1) * CELL] = premul_resize(q, (CELL, CELL))
        save(name, sheet, 4, 2)
    for name in ('beam', 'cutin'):   # 横長の4段
        a = np.array(Image.open(SRC / f'fx_{name}.jpg')).astype(np.float32); c = alpha(a, None); h, w = c.shape[:2]; rows = []
        for i in range(4):
            q = c[i * h // 4:(i + 1) * h // 4].copy(); k = q.shape[0]; e = (np.minimum(np.arange(k), np.arange(k)[::-1]) / 10).clip(0, 1)
            if name == 'beam': r = (q[..., 3][:, w // 3:].sum(1) * np.arange(k)).sum() / q[..., 3][:, w // 3:].sum(); q = cv2.warpAffine(q, np.float32([[1, 0, 0], [0, 1, k / 2 - r]]), (w, k))
            q[..., 3] *= e[:, None]; rows.append(premul_resize(q, (1200, 168)))
        save(name, np.vstack(rows), 1, 4)
    for name, s in (('shots', 112), ('bits', 64)):   # 緑の背景の16個。1つずつ、ますのまん中に置く
        f = SRC / f'fx_{name}.jpg'; a, bg = raw_of(f); c = solid(a, bg, key(f), []); h, w = a.shape[:2]; sheet = np.zeros((s * 4, s * 4, 4), np.uint8); k, l, st, ce = cv2.connectedComponentsWithStats(cv2.dilate((c[..., 3] > 60).astype(np.uint8), np.ones((7, 7), np.uint8)))
        for i in range(16):
            x, y = i % 4, i // 4; own = [j for j in range(1, k) if st[j, 4] > 200 and x * w // 4 <= ce[j][0] < (x + 1) * w // 4 and y * h // 4 <= ce[j][1] < (y + 1) * h // 4]; o = c.copy(); o[~np.isin(l, own)] = 0; im = Image.fromarray(o); im = im.crop(im.getchannel('A').point(lambda v: 255 if v > 60 else 0).getbbox()); u = (s - 6) / max(im.size); q = premul_resize(np.array(im).astype(np.float32), (max(1, round(im.width * u)), max(1, round(im.height * u)))); X, Y = (s - q.shape[1]) // 2, (s - q.shape[0]) // 2; sheet[y * s + Y:y * s + Y + q.shape[0], x * s + X:x * s + X + q.shape[1]] = q
        save(name, sheet, 4, 4, 86)
    p.write_text(json.dumps(art, ensure_ascii=False, indent=1) + '\n', encoding='utf-8'); print('合計', total // 1024, 'KB')
    if len(sys.argv) > 1:
        W = Image.new('RGB', (1900, 2700), '#4a6a8a'); x = y = r = 0
        for im in view:
            if x + im.width > 1900: x = 0; y += r + 6; r = 0
            W.paste(im, (x, y), im); x += im.width + 6; r = max(r, im.height)
        W.save(sys.argv[1])


main()
