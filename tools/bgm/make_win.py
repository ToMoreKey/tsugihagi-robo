#!/usr/bin/env python3
"""Geminiで作った曲（J01〜J05のMP3）から、ボスに勝ったときの短い曲を切り出す。numpy と ffmpeg が要る（作るときだけ。ゲームは使わない）。

使い方: python3 tools/bgm/make_win.py MP3のフォルダ   → assets/bgm/win1.ogg〜win5.ogg（章の番号）
切り出す場所は、聴き比べて決めた（2026-12-28。5章とも出だし・最初の盛り上がりの案A）"""
import sys
from pathlib import Path
import numpy as np
from make_bgm import ROOT, SR, ff, load, loud

# 章: (最初の音の頭（秒）, 余韻に入るところ（秒）, 消えるまで（秒）)
CUTS = {1: (.29, 6.0, .7), 2: (3.53, 7.5, .9), 3: (.03, 5.4, 1.0), 4: (7.26, 12.0, .9), 5: (1.50, 6.8, 1.2)}
LUFS = -16

if __name__ == '__main__':
    for ch, (on, end, tail) in CUTS.items():
        x = load(Path(sys.argv[1]) / f'J0{ch}.mp3'); a = max(0, int((on - .03) * SR)); n, m = int(tail * SR), int(.012 * SR); y = x[a:int(end * SR) + n].copy()
        y[-n:] *= (np.cos(np.linspace(0, np.pi, n)) * .5 + .5)[:, None] ** 1.3; y[:m] *= np.linspace(0, 1, m)[:, None]
        y *= 10 ** ((LUFS - loud(y)) / 20); y *= min(1, .94 / np.abs(y).max()); out = ROOT / 'assets/bgm' / f'win{ch}.ogg'
        ff('-f', 'f32le', '-ar', SR, '-ac', 2, '-i', '-', '-c:a', 'libopus', '-b:a', '96k', '-vbr', 'on', '-map_metadata', '-1', out, data=y.astype(np.float32).tobytes()); print(out.name, f'{len(y) / SR:.2f}秒', out.stat().st_size // 1024, 'KB')
