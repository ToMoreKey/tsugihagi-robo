#!/usr/bin/env python3
"""ボタンと枠の絵を作る（作るときだけ使う。Pillow と numpy が要る）。タイトルの鉄板の絵（assets/title/ui_*.webp）から、ふちとまん中を切り出し、
どの大きさにも引きのばせる小さな板にする。色ちがいも、同じ板から作る。 使い方: python3 tools/art/make_ui.py → assets/ui/*.webp（build.py がページに埋めこむ）"""
from pathlib import Path
import colorsys
import numpy as np
from PIL import Image
ROOT = Path(__file__).resolve().parent.parent.parent
OUT = ROOT / 'assets/ui'; OUT.mkdir(exist_ok=True)
S = 26      # ふちとして使う幅（絵の中のドット）。CSS の border-image の切り分けと同じ


def plate(name, side, mid, w=132):
    """左右のはし（side ドット）と、ねじのないまん中（mid の範囲）を、なめらかにつなぐ"""
    a = np.asarray(Image.open(ROOT / f'assets/title/ui_{name}.webp').convert('RGBA')).astype(np.float32); W = a.shape[1]; m = np.asarray(Image.fromarray(a[:, mid[0]:mid[1]].astype(np.uint8)).resize((w, a.shape[0]), Image.LANCZOS)).astype(np.float32)
    o = m.copy(); t = np.clip((side - np.arange(w)) / 5 + .5, 0, 1)[None, :, None]; L = np.zeros_like(o); L[:, :w] = a[:, :w]; R = np.zeros_like(o); R[:, :w] = a[:, W - w:]
    o = o * (1 - t) + L * t; o = o * (1 - t[:, ::-1]) + R * t[:, ::-1]; return o


def tone(a, h=None, s=1., v=1., add=0., rim=None):
    """色あい・あざやかさ・明るさを変える。rim を渡すと、ふちだけをその色にする"""
    rgb, al = a[..., :3] / 255, a[..., 3:]; g = rgb @ np.array([.3, .59, .11], np.float32); mx = rgb.max(-1); mn = rgb.min(-1); sat = (mx - mn) / np.maximum(mx, 1e-3)
    if h is None: q = g[..., None] + (rgb - g[..., None]) * s
    else:
        c = np.array(colorsys.hsv_to_rgb(h, 1, 1), np.float32); k = np.clip(s, 0, 1); q = mx[..., None] * (1 - k + k * c)
    q = np.clip(q * v + add, 0, 1)
    if rim is not None:
        H, W = g.shape; y, x = np.mgrid[:H, :W]; d = np.minimum.reduce([y, H - 1 - y, x, W - 1 - x, (x + y - 17) * .707, (W - 1 - x + y - 17) * .707, (x + H - 1 - y - 17) * .707, (W - 1 - x + H - 1 - y - 17) * .707]).astype(np.float32)
        z = np.clip((13 - d) / 3, 0, 1)[..., None]; r = np.clip(g[..., None] * 1.55 * np.array(rim, np.float32) + .06, 0, 1); q = q * (1 - z) + r * z
    return np.concatenate([q * 255, al], -1)


def put(name, a): im = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)); f = OUT / f'{name}.webp'; im.save(f, quality=86, method=6); print(name, im.size, f.stat().st_size, 'B')


if __name__ == '__main__':
    st, rd, nv = plate('opt', 21, (150, 380)), plate('go', 21, (150, 380)), plate('note', 23, (120, 560))
    GOLD = (1.25, .95, .36)
    put('steel', tone(st, s=1.15, v=1.02, add=.02)); put('rim', tone(st, s=1.15, v=1.12, add=.02, rim=GOLD)); put('off', tone(st, s=.7, v=.62)); put('red', tone(rd, v=1.08, s=1.1)); put('gold', tone(rd, h=.125, s=.72, v=1.32, add=.04)); put('blue', tone(st, h=.565, s=.62, v=1.55, add=.03)); put('panel', tone(nv, s=.8, v=.78)); put('violet', tone(rd, h=.8, s=.55, v=.95))
