"""攻撃するときに、相手のほう（画面の右）を見る顔の絵を作る。
使い方：python3 tools/art/ai_look.py（ai_robots.py で「あたま」を作り直したあとに動かす。そのあと python3 tools/build.py）
assets/parts/head_番号.webp から look_番号.webp を作り、assets/art.json に加える。ゲームでは drawPart が、攻撃中だけ差し替える。
1. 瞳（iris）を白目の上で右へずらす  2. 顔のまん中を右へ少し寄せる（ゆがみは端で0になる）  3. 変わった所だけを元の絵に重ねる
"""
import json, sys
from pathlib import Path
import cv2
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
# eyes＝両目の中心、r と eye＝目のまわりごと動かす範囲と量（機械の目）、face＝(顔の広さ, 寄せる量)、iris＝瞳の [中心x, y, 半径x, y, まつ毛の下の端]。単位は画像の画素
FACES = {
    0: dict(eyes=[(104.2, 155.9), (175.2, 153.7)], r=(17, 17), eye=5, face=(1.0, 5)),
    3: dict(eyes=[(69.1, 113.9), (101.7, 117.4)], r=(9, 11), eye=0, face=(1.25, 4.0), iris=[(69, 113, 5.6, 7, 106), (102, 117.5, 5.1, 7.4, 111)]),
    4: dict(eyes=[(155.0, 186.0)], r=(52, 48), eye=9, face=(0, 0)),
    5: dict(eyes=[(72.8, 92.5), (113.2, 91.5)], r=(12, 10), eye=0, face=(1.0, 4.0), iris=[(76, 92.6, 5.8, 6.6, 86.7), (111, 95.6, 5, 5.7, 89.7)]),
    9: dict(eyes=[(61.5, 110.0), (98.5, 114.0)], r=(9, 11), eye=0, face=(1.2, 4.0), iris=[(61.7, 109.5, 5.8, 6.8, 104), (94.6, 115.2, 5.7, 6.1, 109.5)]),
    12: dict(eyes=[(143.0, 114.5), (178.9, 117.9)], r=(9, 11), eye=0, face=(1.2, 4.0), iris=[(143.5, 114.5, 6, 5.8, 110), (176.3, 119.4, 5.4, 5.7, 114)]),
    14: dict(eyes=[(68.8, 112.8), (100.1, 114.4)], r=(9, 8), eye=0, face=(1.25, 4.0), iris=[(66, 111.8, 5.3, 5, 107.5), (99, 115.8, 4.7, 4.4, 112)]),
    16: dict(eyes=[(82.0, 124.9), (114.2, 127.1)], r=(9, 11), eye=0, face=(1.2, 4.0), iris=[(82.3, 124.7, 5.9, 7.3, 118), (115.2, 130, 5.1, 7.1, 123)]),
    18: dict(eyes=[(74.6, 114.5), (109.3, 116.7)], r=(9, 7), eye=0, face=(1.1, 3.6), iris=[(76, 115, 3.8, 3.5, 111.8), (108.2, 115, 3.9, 3.4, 111.5)]),
    20: dict(eyes=[(69.8, 120.4), (112.7, 119.9)], r=(14, 14), eye=3, face=(1.0, 5)),
    21: dict(eyes=[(194.9, 121.4), (229.3, 126.1)], r=(9, 10), eye=0, face=(1.25, 3.6), iris=[(194.5, 121.3, 5.8, 6.8, 115.7), (227, 127.2, 5.7, 6.4, 121.3)]),
    22: dict(eyes=[(68.3, 96.6), (98.1, 100.1)], r=(9, 11), eye=0, face=(1.25, 4.0), iris=[(66.3, 96.5, 5.9, 6.7, 91), (99, 101.5, 5.3, 6.7, 95.5)]),
    23: dict(eyes=[(99.0, 128.2), (129.3, 129.8)], r=(8, 7), eye=0, face=(1.2, 3.6), iris=[(98.8, 127.9, 4.4, 3.7, 125), (127.2, 129.6, 3.9, 3.4, 126.7)]),
    # 30番台からの24体のうち、顔が人の形のもの
    30: dict(eyes=[(58.6, 136.3), (91.3, 140)], r=(9, 9), eye=0, face=(1.2, 4), iris=[(58.6, 136.3, 5.9, 8, 128.8), (91.3, 140, 4.9, 7.4, 133.2)]),
    32: dict(eyes=[(162.5, 101.2), (196.3, 105.9)], r=(9, 9), eye=0, face=(1.2, 4), iris=[(162.5, 101.2, 5.6, 6.2, 96.5), (196.3, 105.9, 5.3, 6, 101)]),
    34: dict(eyes=[(61.5, 76.8), (95, 81.3)], r=(9, 9), eye=0, face=(1.2, 4), iris=[(61.5, 76.8, 5.5, 3.3, 75), (95, 81.3, 5, 2.8, 80)]),
    35: dict(eyes=[(83, 103), (116, 107.8)], r=(9, 9), eye=0, face=(1.2, 4), iris=[(83, 103, 5.8, 6.2, 99), (116, 107.8, 5.3, 5.8, 104)]),
    37: dict(eyes=[(51.5, 100), (85, 104.1)], r=(9, 9), eye=0, face=(1.2, 4), iris=[(51.5, 100, 4.6, 4.8, 97), (85, 104.1, 4.2, 3.9, 101.2)]),
    39: dict(eyes=[(63.8, 99.1), (95.7, 103.8)], r=(9, 9), eye=0, face=(1.2, 4), iris=[(63.8, 99.1, 5.4, 6.5, 94), (95.7, 103.8, 4.5, 6.7, 99)]),
    42: dict(eyes=[(83.8, 88.5), (115.7, 93.8)], r=(9, 9), eye=0, face=(1.2, 4), iris=[(83.8, 88.5, 5.6, 5.8, 84), (115.7, 93.8, 4.2, 5.9, 89.5)]),
    46: dict(eyes=[(192.8, 119.1), (224.7, 124.4)], r=(9, 9), eye=0, face=(1.2, 4), iris=[(192.8, 119.1, 4.8, 5.8, 115), (224.7, 124.4, 4.2, 5, 120.6)]),
    47: dict(eyes=[(56, 80), (83.3, 81)], r=(9, 9), eye=0, face=(1.2, 3), iris=[(56, 80, 3.6, 2.6, 79), (83.3, 81, 3.6, 2.4, 80)]),
    48: dict(eyes=[(73.5, 111.6), (105.7, 116.7)], r=(9, 9), eye=0, face=(1.2, 4), iris=[(73.5, 111.6, 5.8, 6.2, 107), (105.7, 116.7, 4.7, 6, 112.5)]),
    53: dict(eyes=[(122.3, 89.2), (154.9, 94.4)], r=(9, 9), eye=0, face=(1.2, 4), iris=[(122.3, 89.2, 5.2, 6, 85), (154.9, 94.4, 4.4, 5.5, 90.6)]),
    33: dict(eyes=[(64.8, 134.4), (97.6, 134.4)], r=(12, 10), eye=0, face=(1.0, 4.5)),
    36: dict(eyes=[(92.8, 96.0), (128.8, 98.4)], r=(10, 9), eye=0, face=(1.0, 5)),
    43: dict(eyes=[(76.0, 96.0), (115.2, 96.0)], r=(14, 16), eye=5, face=(1.0, 3)),
    50: dict(eyes=[(94.4, 84.0), (130.4, 84.0)], r=(12, 9), eye=0, face=(1.0, 5)),
    40: dict(eyes=[(70.6, 129.3), (102, 130)], r=(9, 9), eye=0, face=(1.2, 4)),
}


def gaze(im, irises, f=.62):
    """瞳だけを、半径の f 倍だけ右へ。あとの所は白目で埋め、まつ毛は動かさない"""
    U = 4; h, w = im.shape[:2]; b = np.clip(cv2.resize(im, (w * U, h * U), interpolation=cv2.INTER_CUBIC), 0, 255); yy, xx = np.mgrid[:h * U, :w * U].astype(np.float32); xx = (xx + .5) / U - .5; yy = (yy + .5) / U - .5; o = b.copy()
    soft = lambda v, s=.55: np.clip(.5 - v / s * .5, 0, 1)
    for cx, cy, rx, ry, top in irises:
        cx -= .5; cy -= .5; top -= .5; s = rx * f; rad = lambda c, e=0: (np.sqrt(((xx - c) / (rx + e)) ** 2 + ((yy - cy) / (ry + e)) ** 2) - 1) * min(rx, ry)
        old, new, below = soft(rad(cx, .35)), soft(rad(cx + s)), np.clip((yy - top) / .8 + .2, 0, 1); lash = np.clip((92 - b[..., :3].max(-1)) / 26, 0, 1) * (1 - soft(rad(cx, -.2)))
        edge = soft(np.abs(rad(cx)) - .35, .6) * (xx < cx) * (yy > cy - ry * .3); white = np.array([240, 243, 250.]) * np.clip(.74 + (yy - top) * .09, .74, 1)[..., None] * (1 - .28 * edge[..., None])
        m = (old * below)[..., None]; o[..., :3] = o[..., :3] * (1 - m) + white * m
        moved = cv2.warpAffine(b, np.float32([[1, 0, s * U], [0, 1, 0]]), (w * U, h * U), flags=cv2.INTER_LINEAR); m = (new * below * (1 - lash))[..., None]; o[..., :3] = o[..., :3] * (1 - m) + moved[..., :3] * m
    return cv2.resize(o, (w, h), interpolation=cv2.INTER_AREA)


def turn(im, eyes, r, eye, face):
    """顔のまん中を右へ寄せる"""
    U = 3; h, w = im.shape[:2]; p = im.copy(); p[..., :3] *= p[..., 3:] / 255; b = cv2.resize(p, (w * U, h * U), interpolation=cv2.INTER_CUBIC); yy, xx = np.mgrid[:h * U, :w * U].astype(np.float32); xx /= U; yy /= U; dx = np.zeros_like(xx); near = lambda x, y: 0
    if face[0]:
        d = np.hypot(eyes[1][0] - eyes[0][0], eyes[1][1] - eyes[0][1]) * face[0]; cx = (eyes[0][0] + eyes[1][0]) / 2; cy = (eyes[0][1] + eyes[1][1]) / 2 + d / face[0] * .32; near = lambda x, y: np.clip(1 - ((x - cx) / (d * 1.12)) ** 2 - ((y - cy) / d) ** 2, 0, 1) ** 1.4; dx += face[1] * near(xx, yy)
    if eye:
        for x, y in eyes: dx += eye * np.clip(1 - ((xx - x - face[1] * near(x, y)) / r[0]) ** 2 - ((yy - y) / r[1]) ** 2, 0, 1) ** .9
    o = cv2.resize(cv2.remap(b, (xx - dx) * U, yy * U, cv2.INTER_CUBIC, borderMode=cv2.BORDER_CONSTANT), (w, h), interpolation=cv2.INTER_AREA); a = np.clip(o[..., 3:], 0, 255); o[..., :3] = np.where(a > 1, o[..., :3] * 255 / np.maximum(a, 1), 0); o[..., 3:] = a; return np.clip(o, 0, 255)


if __name__ == '__main__':
    J = ROOT / 'assets/art.json'; art = json.loads(J.read_text(encoding='utf-8')); total = 0
    only = {int(v) for v in sys.argv[1:]}   # 番号を書くと、そのロボだけ
    for n, q in FACES.items():
        if only and n not in only: continue
        a = np.array(Image.open(ROOT / art[f'head_0{n}'][0]).convert('RGBA')).astype(np.float32); b = turn(np.clip(gaze(a, q['iris']), 0, 255) if 'iris' in q else a, q['eyes'], q['r'], q['eye'], q['face'])
        m = cv2.GaussianBlur(cv2.dilate((np.abs(a - b).max(-1) > 14).astype(np.float32), np.ones((5, 5))), (0, 0), 1.5)[..., None]; f = f'assets/parts/look_0{n}.webp'
        Image.fromarray(np.clip(a * (1 - m) + b * m, 0, 255).astype(np.uint8)).save(ROOT / f, quality=90, method=6); art[f'look_0{n}'] = [f] + art[f'head_0{n}'][1:]; total += (ROOT / f).stat().st_size
    J.write_text(json.dumps(art, ensure_ascii=False, indent=1) + '\n', encoding='utf-8'); print(len(FACES), '枚', total // 1024, 'KB')
