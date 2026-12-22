#!/usr/bin/env python3
"""生成画像の確認:  python tools/check_image.py <ジョブ名>   （名前を省くと output/ の全部）
下絵と形・位置が合っているか、背景がきれいな単色かを調べる。"""
import json, sys
from pathlib import Path
import cv2, numpy as np
from PIL import Image
KIT = Path(__file__).resolve().parent.parent


def load(path, size=None):
    im = Image.open(path).convert('RGB')
    return np.array(im.resize(size, Image.LANCZOS) if size else im)


def subject(a, chroma):
    """背景色（緑かマゼンタ）でないところ"""
    r, g, b = [a[..., i].astype(int) for i in range(3)]
    key = g - np.maximum(r, b) if chroma == '#00ff00' else np.minimum(r, b) - g
    return key < 70


def check(j):
    p = next((q for q in (KIT / j['output'], (KIT / j['output']).with_suffix('.jpg'), (KIT / j['output']).with_suffix('.webp')) if q.exists()), None)
    if not p:
        return None
    im = Image.open(p); w, h = im.size; ng = []
    want = 16 / 9 if j['aspect'] == '16:9' else 1
    if abs(w / h / want - 1) > .05: ng.append(f'縦横比がちがう（{w}x{h}）')
    if min(w, h) < 700: ng.append(f'小さすぎる（{w}x{h}）')
    if j['kind'] != 'bg':
        a, g = load(p, (512, 512)), load(KIT / j['base_image'], (512, 512)); m, t = subject(a, j['chroma']), subject(g, j['chroma'])
        rim = np.concatenate([m[:6].ravel(), m[-6:].ravel(), m[:, :6].ravel(), m[:, -6:].ravel()]).mean()
        if rim > .02: ng.append('背景が指定の単色でないか、絵が画面の端で切れている')
        else:
            iou = (m & t).sum() / max(1, (m | t).sum())
            if iou < .62: ng.append(f'下絵と形か位置がずれている（一致 {iou:.0%}）')
    return ng


jobs = json.loads((KIT / 'jobs.json').read_text(encoding='utf-8')); names = sys.argv[1:]; bad = 0
for j in jobs:
    if names and j['name'] not in names: continue
    r = check(j)
    if r is None:
        if names: print(j['name'], 'NG 画像がない'); bad += 1
        continue
    print(j['name'], 'OK' if not r else 'NG ' + '／'.join(r)); bad += bool(r)
sys.exit(1 if bad else 0)
