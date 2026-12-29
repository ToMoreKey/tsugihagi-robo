"""画像生成AI（Gemini）で作った、戦闘の小物・弾の2枚目・街の広場の飾りを、ゲーム用にする。
使い方：python3 tools/art/ai_props.py [確認用の画像の書き出し先]
1つずつ切り出して、正方形のますに置く。c＝まん中、b＝下の中央（地面に置く物）。art.json は [ファイル, 横の数, 縦の数]
"""
import json, sys
from pathlib import Path
import cv2
import numpy as np
from PIL import Image
from ai_key import Mk, key, raw_of, solid

ROOT = Path(__file__).resolve().parents[2]; SRC = Path(__file__).resolve().parent / 'ai_src'
SHEET = {'props': (3, 2, 190, 'cccccc'), 'shots2': (4, 3, 112, 'c' * 12), 'deco': (3, 2, 250, 'bbbbbb')}   # 横・縦・1ますの大きさ・置き方
SPIN = [[(20, 146), (140, 146), (140, 182), (20, 182)], [(150, 116), (256, 116), (256, 146), (150, 146)], [(282, 146), (400, 146), (400, 180), (282, 180)], [(140, 190), (262, 190), (262, 220), (140, 220)]]   # 回る羽。緑がすけている


def magenta(a, lamp):   # 赤むらさきの背景を抜く。lamp＝ちょうちんの光のにじみを消す所（光は、ゲームで描く）
    k = np.minimum(a[..., 0], a[..., 2]) - a[..., 1]; al = 1 - np.clip((k - 40) / 150, 0, 1); m = np.maximum(al, .02)[..., None]; f = np.clip((a - np.float32([255, 0, 255]) * (1 - m)) / m, 0, 255)
    cap = np.maximum(f[..., 1:2] * 1.05, np.minimum(f[..., 0:1], f[..., 2:3]) - 30); edge = al < .999; f[..., 0] = np.where(edge & (f[..., 2] > f[..., 1]), np.minimum(f[..., 0], np.maximum(cap[..., 0], f[..., 1])), f[..., 0]); f[..., 2] = np.where(edge, np.minimum(f[..., 2], np.maximum(f[..., 1], 0) * 1.05), f[..., 2])
    return np.dstack([f, al * 255 * lamp])


def fit(c, s, mode):   # 切り出した絵を、ますに合わせて置く
    im = Image.fromarray(c.astype(np.uint8)); x0, y0, x1, y1 = im.getchannel('A').point(lambda v: 255 if v > 60 else 0).getbbox(); q = np.array(im.crop((x0, y0, x1, y1))).astype(np.float32); u = (s - 6) / max(q.shape[:2]); a = q[..., 3:4] / 255
    q = cv2.resize(np.dstack([q[..., :3] * a, q[..., 3]]), (max(1, round(q.shape[1] * u)), max(1, round(q.shape[0] * u))), interpolation=cv2.INTER_AREA); al = q[..., 3:4] / 255; q = np.dstack([np.where(al > .004, q[..., :3] / np.maximum(al, .004), 0), q[..., 3]]).clip(0, 255).astype(np.uint8)
    o = np.zeros((s, s, 4), np.uint8); X, Y = (s - q.shape[1]) // 2, s - 3 - q.shape[0] if mode == 'b' else (s - q.shape[0]) // 2; o[Y:Y + q.shape[0], X:X + q.shape[1]] = q; return o


def main():
    p = ROOT / 'assets/art.json'; art = json.loads(p.read_text(encoding='utf-8')); view = []
    for name, (nx, ny, s, modes) in SHEET.items():
        f = SRC / f'fx_{name}.jpg'; a, bg = raw_of(f); h, w = a.shape[:2]
        if name == 'deco':
            zone = Mk((w, h), [(622, 60), (780, 60), (780, 260), (622, 260)]); keep = Mk((w, h), [(622, 60), (780, 60), (780, 96), (704, 96), (706, 120), (674, 120), (668, 104), (650, 100), (628, 160), (622, 160)]); yy, xx = np.mgrid[:h, :w]
            keep = np.maximum(keep, (((xx - 690) / 37.5) ** 2 + ((yy - 160) / 34) ** 2 < 1)); keep = np.maximum(keep, (abs(xx - 690) < 18) & (yy > 116) & (yy < 201)); c = magenta(a, np.where(zone > .5, keep, 1))
        else: c = solid(a, bg, key(f), SPIN if name == 'props' else [])
        if name == 'deco': q = c[h // 2:, :w // 3]; wet = q[..., 2] > q[..., 1]; q[..., 0] = np.where(wet, np.minimum(q[..., 0], q[..., 1]), q[..., 0])   # 噴水の水に残った、むらさきを消す
        n, l, st, ce = cv2.connectedComponentsWithStats(cv2.dilate((c[..., 3] > 60).astype(np.uint8), np.ones((9, 9), np.uint8))); sheet = np.zeros((s * ny, s * nx, 4), np.uint8)
        for i, m in enumerate(modes):
            x, y = i % nx, i // nx; own = [j for j in range(1, n) if st[j, 4] > 200 and x * w / nx <= ce[j][0] < (x + 1) * w / nx and y * h / ny <= ce[j][1] < (y + 1) * h / ny]; o = c.copy(); o[~np.isin(l, own)] = 0; sheet[y * s:(y + 1) * s, x * s:(x + 1) * s] = fit(o, s, m)
        o = f'assets/fx/{name}.webp'; Image.fromarray(sheet).save(ROOT / o, quality=86, alpha_quality=85, method=6); art['fx_' + name] = [o, nx, ny]; view.append(Image.fromarray(sheet)); print(name, sheet.shape, (ROOT / o).stat().st_size // 1024, 'KB')
    p.write_text(json.dumps(art, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
    if len(sys.argv) > 1:
        W = Image.new('RGB', (780, sum(v.height + 8 for v in view)), '#4a6a8a'); y = 0
        for v in view: W.paste(v, (0, y), v); y += v.height + 8
        W.save(sys.argv[1])


main()
