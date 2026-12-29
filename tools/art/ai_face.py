"""表情（目を閉じる・痛がる）。画像生成AI（Gemini）の表情シートから、目・まゆ・口だけを切り出して、頭の絵に重ねる絵を作る。
使い方：python3 tools/art/ai_face.py [確認用の画像の書き出し先]
シートは横3（今の顔・目を閉じる・痛がる）×縦2。頭の絵に位置を合わせ、変わった所だけを残す。art.json の face_系列 は [ファイル, x, y, 幅, 高さ]（1こま分）。こまは横に2つ
"""
import json, sys
from pathlib import Path
import cv2
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]; SRC = Path(__file__).resolve().parent / 'ai_src'
# シート: (系列, 頭の絵の中で、見本に使った四角 x, y, 大きさ)
SHEET = {'x01': [(21, 118, 70, 150), (22, 0, 45, 140)], 'x02': [(23, 0, 48, 154), (3, 0, 32, 152)], 'x03': [(20, 0, 36, 151), (35, 0, 26, 149)]}
K = 4   # 位置合わせをする細かさ


def cells(a):   # 白い線で区切られたマスを、行ごとに3つずつ
    w = (a.min(axis=2) > 236); cs = np.where(w.mean(axis=0) < .9)[0]; rs = np.where(w.mean(axis=1) < .9)[0]; run = lambda v: [(g[0], g[-1] + 1) for g in np.split(v, np.where(np.diff(v) > 1)[0] + 1) if len(g) > 100]; X, Y = run(cs), run(rs); assert len(X) == 3 and len(Y) == 2, (X, Y)
    return [[a[y0 + 3:y1 - 3, x0 + 3:x1 - 3] for x0, x1 in X] for y0, y1 in Y]


def fit(img, ref, mask):   # img を ref に重ねる変形（位置・大きさ・わずかな傾き）
    g = lambda q: cv2.GaussianBlur(cv2.cvtColor(q.astype(np.uint8), cv2.COLOR_RGB2GRAY), (0, 0), 1.5).astype(np.float32); m = np.float32([[1, 0, 0], [0, 1, 0]])
    cc, m = cv2.findTransformECC(g(ref), g(img), m, cv2.MOTION_AFFINE, (cv2.TERM_CRITERIA_EPS | cv2.TERM_CRITERIA_COUNT, 400, 1e-6), mask, 5); return cv2.warpAffine(img, m, (ref.shape[1], ref.shape[0]), flags=cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP, borderMode=cv2.BORDER_REPLICATE), cc, m


def filled(m):   # 形の中の穴（背景と近い色で、すけてしまった目など）をうめる
    n, l, st, _ = cv2.connectedComponentsWithStats((~m).astype(np.uint8), connectivity=4); edge = set(np.unique(np.concatenate([l[0], l[-1], l[:, 0], l[:, -1]]))); return (m | ~np.isin(l, list(edge | {0})) & ~m).astype(np.uint8)


def main():
    p = ROOT / 'assets/art.json'; art = json.loads(p.read_text(encoding='utf-8')); view = []
    for name, rows in SHEET.items():
        a = np.array(Image.open(SRC / f'face_{name}.jpg').convert('RGB'))
        for (n, x, y, s), row in zip(rows, cells(a)):
            head = Image.open(ROOT / f'assets/parts/head_0{n}.webp').convert('RGBA'); H = np.array(head).astype(np.float32); hh, hw = H.shape[:2]; pad = np.zeros((max(hh, y + s), max(hw, x + s), 4), np.float32); pad[:hh, :hw] = H; q = pad[y:y + s, x:x + s]
            al = q[..., 3:4] / 255; ref = cv2.resize((q[..., :3] * al + np.float32([52, 146, 62]) * (1 - al)), (s * K, s * K), interpolation=cv2.INTER_CUBIC).clip(0, 255); inn = cv2.erode(cv2.resize(filled(q[..., 3] > 200), (s * K, s * K), interpolation=cv2.INTER_NEAREST), np.ones((9, 9), np.uint8))
            c = [cv2.resize(v, (s * K, s * K), interpolation=cv2.INTER_AREA if v.shape[0] > s * K else cv2.INTER_CUBIC).astype(np.float32).clip(0, 255) for v in row]; base, c0, m0 = fit(c[0], ref, inn); out, info = [], [round(c0, 3)]
            for v in c[1:]:
                near, c1, m1 = fit(v, c[0], np.ones(inn.shape, np.uint8)); v = cv2.warpAffine(near, m0, (s * K, s * K), flags=cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP, borderMode=cv2.BORDER_REPLICATE); info.append(round(c1, 3))
                d = cv2.GaussianBlur(np.abs(v - base).max(axis=2), (0, 0), 3); hot = ((d > 20) & (inn > 0)).astype(np.uint8); k, l, st, _ = cv2.connectedComponentsWithStats(cv2.morphologyEx(hot, cv2.MORPH_CLOSE, np.ones((15, 15), np.uint8))); keep = np.isin(l, [i for i in range(1, k) if st[i, 4] > .0035 * inn.size]).astype(np.uint8)
                wide = cv2.dilate(keep, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (25, 25))) * inn; soft = cv2.GaussianBlur(cv2.erode(wide, np.ones((9, 9), np.uint8)).astype(np.float32), (0, 0), 3)
                same = ((np.abs(v - base).max(axis=2) < 12) & (inn > 0)).astype(np.float32); lo = cv2.GaussianBlur((ref - v) * same[..., None], (0, 0), 14) / np.maximum(cv2.GaussianBlur(same, (0, 0), 14), .05)[..., None]; v = (v + lo.clip(-30, 30)).clip(0, 255)   # 肌の色を、今の頭の絵にそろえる
                rgba = np.dstack([v * soft[..., None], soft * 255]); o = cv2.resize(rgba, (s, s), interpolation=cv2.INTER_AREA); t = o[..., 3:4] / 255; o[..., :3] = np.where(t > .01, o[..., :3] / np.maximum(t, .01), 0); out.append(o.clip(0, 255))
            box = np.maximum(out[0][..., 3], out[1][..., 3]) > 3; ys, xs = np.where(box); x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1; f = np.hstack([o[y0:y1, x0:x1] for o in out]).astype(np.uint8); fn = f'assets/parts/face_0{n}.webp'; Image.fromarray(f).save(ROOT / fn, quality=90, alpha_quality=90, method=6)
            A = art[f'head_0{n}']; u, w = A[3] / hw, A[4] / hh; art[f'face_0{n}'] = [fn, *[round(float(z), 2) for z in (A[1] + (x + x0) * u, A[2] + (y + y0) * w, (x1 - x0) * u, (y1 - y0) * w)]]; print(n, info, f.shape, (ROOT / fn).stat().st_size, 'B')
            for i in (None, 0, 1):
                z = Image.new('RGBA', (pad.shape[1], pad.shape[0]), (138, 170, 170, 255)); z.alpha_composite(Image.fromarray(pad.astype(np.uint8)));
                if i is not None: z.alpha_composite(Image.fromarray(out[i].astype(np.uint8)), (x, y))
                view.append(z.crop((x, y, x + s, y + s)).resize((330, 330), Image.LANCZOS))
    p.write_text(json.dumps(art, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
    if len(sys.argv) > 1:
        o = Image.new('RGB', (1980, 990))
        for i, v in enumerate(view): o.paste(v, (i % 6 * 330, i // 6 * 330))
        o.save(sys.argv[1])


main()
