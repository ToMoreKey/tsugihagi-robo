#!/usr/bin/env python3
"""Geminiで作った曲（MP3）を、ゲームでくり返せる軽い音声（Opus）にする。numpy と ffmpeg が要る（作るときだけ。ゲームは使わない）。

使い方: python3 tools/bgm/make_bgm.py <MP3のフォルダ> [番号 …]
  <フォルダ>/M01.mp3 など → assets/bgm/曲名.ogg と assets/bgm.json（曲名: [ファイル, くり返しの頭（秒）, くり返しの終わり（秒）]）
  元のMP3は大きいので、リポジトリには入れない

くり返し方は2つ（TRACKS の3つめ）。4つめは、はじめに飛ばす小節の数（とても静かな出だしを短くする）
  (a, b) … 似た所どうし（a秒とb秒）をつなぐ。b まで来たら a にもどる。細かいずれは、音の立ち上がりで合わせる
  数     … 最後まで演奏し、余韻を重ねながら、この番号の小節（0から）にもどる。静かな出だしは1回目だけにする
"""
import json, subprocess, sys
from pathlib import Path
import numpy as np
ROOT = Path(__file__).resolve().parent.parent.parent
SR, LUFS, KBPS = 48000, -17.0, 64
# 番号: (ゲームの中の曲名, 速さBPM, くり返し, 飛ばす小節)
TRACKS = {
    'M01': ('garage', 92, 4, 2), 'M02': ('title', 110, 2, 0), 'M03': ('town', 104, (12.88, 49.80), 0), 'M04': ('gacha', 136, (13.19, 55.54), 0),
    'M05': ('boss', 150, (8.03, 59.23), 0), 'M06': ('boss2', 140, 0, 0), 'M07': ('boss3', 137, 4, 2), 'M08': ('boss4', 160, 0, 0), 'M09': ('boss5', 144, (15.78, 49.12), 0),
    'M10': ('last', 160, (2.65, 62.64), 0), 'M11': ('final', 172, 4, 0), 'M12': ('moon1', 136, (9.61, 51.97), 0), 'M13': ('moon2', 150, 0, 0), 'M14': ('end', 80, 4, 0),
    'S01': ('s1', 126, 0, 0), 'S02': ('s2', 110, 0, 0), 'S03': ('s3', 130, 4, 0), 'S04': ('s4', 136, 4, 0), 'S06': ('s6', 105, 0, 0),
    'S05': ('s5', 135.9, (18.99, 50.77), 0), 'S08': ('s8', 105, 4, 2), 'S07': ('s7', 104, 4, 2), 'S09': ('s9', 120, 8, 2), 'S10': ('s10', 100, (8.79, 47.18), 0), 'S11': ('s11', 144, 1, 0), 'S12': ('s12', 110, (2.53, 50.53), 0),
    'S13': ('s13', 130, (19.12, 56.04), 0), 'S14': ('s14', 124, 0, 0), 'S15': ('s15', 105, 0, 0), 'S16': ('s16', 120, 1, 0), 'S17': ('s17', 150, (9.72, 60.92), 0),
    'S18': ('s18', 122, (5.54, 52.77), 0), 'S19': ('s19', 130, 1, 0), 'S20': ('s20', 120, 4, 2), 'S21': ('s21', 104, 0, 0), 'S22': ('s22', 137.1, (6.08, 48.10), 0),
    'S23': ('s23', 104, 0, 0), 'S24': ('s24', 135.6, 2, 2), 'S25': ('s25', 92, 0, 0),
}
CUT = {'M10': 73.3}   # ここから先は使わない（秒）。M10は、1分13秒からあとが無音


def ff(*a, data=None):
    return subprocess.run(['ffmpeg', '-v', 'error', '-y', *map(str, a)], input=data, capture_output=True, check=True).stdout


def load(p):
    return np.frombuffer(ff('-i', p, '-ac', 2, '-ar', SR, '-f', 'f32le', '-'), np.float32).reshape(-1, 2).copy()


HOP = 96   # 2ミリ秒


def onset(x):
    """音の立ち上がりの強さ（2ミリ秒ごと）"""
    m = np.pad(x.mean(1), 512); n = (len(m) - 1024) // HOP; w = np.hanning(1024); out = np.empty((n, 513), np.float32)
    for i in range(0, n, 2000):
        k = np.arange(i, min(i + 2000, n)); out[k] = np.log1p(np.abs(np.fft.rfft(m[k[:, None] * HOP + np.arange(1024)] * w, axis=1)) * 20)
    o = np.zeros(n); o[3:] = np.maximum(out[3:] - out[:-3], 0).sum(1); return o


def grid(o, bpm):
    """速さを細かく決め直し、拍の位置を返す"""
    best = (-1,)
    for b in np.arange(bpm * .985, bpm * 1.015, .02):
        T = 60 / b * SR / HOP; n = int(len(o) / T) - 1; k = np.arange(n) * T
        s = sum(o[(np.add.outer(np.arange(0, T, 2), k) + d).astype(int).clip(0, len(o) - 1)] for d in (-2, 0, 2)).mean(1); i = int(s.argmax())
        if s[i] > best[0]: best = (s[i], b, i * 2 * HOP / SR)
    return best[1], best[2]


def loud(x):
    r = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-af', 'ebur128', '-f', 'null', '-'], input=x.astype(np.float32).tobytes(), capture_output=True).stderr.decode()
    return float(r.rsplit('I:', 1)[1].split()[0])


def make(k, src):
    name, bpm, loop, skip = TRACKS[k]; x = load(src / f'{k}.mp3')
    x = x[:int(CUT.get(k, 1e4) * SR)]
    amp = np.sqrt(np.convolve((x ** 2).mean(1), np.ones(2400) / 2400, 'same')); live = np.flatnonzero(amp > 10 ** (-52 / 20)); x = x[:live[-1]]; amp = amp[:live[-1]]
    head = max(0, int(live[0]) - 240); o = onset(x); bpm, ph = grid(o, bpm); beat = 60 / bpm; bar = beat * 4; F = SR / HOP
    if isinstance(loop, tuple):
        a, b = loop; i, w = int(a * F), int(2.5 * F); L0 = int((b - a) * F); u = o[max(0, i - w):i + w]; i0 = max(0, i - w)
        c = [np.corrcoef(u, o[i0 + L0 + d:i0 + L0 + d + len(u)])[0, 1] for d in range(-60, 61)]; L = L0 + int(np.argmax(c)) - 60; note = f'立ち上がりの一致 {max(c):.2f}'
        s = ph + round((a - ph) / beat) * beat - .012; ls, le = int(s * SR), int(s * SR) + L * HOP   # 拍の頭のすぐ前でつなぐ
        f = int(.05 * SR); t = np.linspace(0, 1, f)[:, None]; q = le - ls; y = x[:le].copy(); y[le - f:] = x[le - f:le] * np.cos(t * np.pi / 2) ** 2 + x[ls - f:ls] * np.sin(t * np.pi / 2) ** 2
        y = np.concatenate([y, x[ls:ls + 4800]])   # 終わりの先にも続きを足し、わずかなずれでも途切れないようにする
    else:
        # 最後の大きな音のあとの、小節の頭で、曲の頭にもどる
        med = np.median(amp); last = int(np.flatnonzero(amp > med * .45)[-1]) / SR; pk = np.flatnonzero(o > np.percentile(o, 97)) * HOP / SR; hit = pk[pk < last][-1]
        first = pk[0]; n = (hit - first) / beat; bars = int(n / 4 + .25) + 1   # 必ず小節の数がちょうどになるようにする
        if (bars * 4 - n) * beat < .8: bars += 1
        top = first - .012; ls, le = max(0, round((top + loop * bar) * SR)), round((top + bars * bar) * SR); q = le - ls; note = f'最後の音は{n:.1f}拍目、もどるまで{bars * 4 - n:.1f}拍、もどる先は{loop}小節目'
        if skip: head = round((top + skip * bar) * SR)
        y = np.zeros((le, 2), np.float32); m = min(le, len(x)); y[:m] = x[:m]; tail = x[le:]
        # もどる先の音楽に余韻を重ねたものを後ろに足し、2回目からは、そこへもどる
        keep = min(max(len(tail), int(bar * SR)), q // 2); z = x[ls:ls + keep + 4800].copy(); f = 480; z[:f] *= np.linspace(0, 1, f)[:, None]; z[:len(tail)] += tail[:len(z)]
        y = np.concatenate([y, z]); ls, le = ls + keep, le + keep
    y = y[head:].copy(); ls -= head; le -= head; y[:480] *= np.linspace(0, 1, 480)[:, None]
    y = y * 10 ** ((LUFS - loud(y[ls:le])) / 20); peak = float(np.abs(y).max())
    out = ROOT / 'assets/bgm' / f'{name}.ogg'; out.parent.mkdir(exist_ok=True)
    ff('-f', 'f32le', '-ar', SR, '-ac', 2, '-i', '-', '-c:a', 'libopus', '-b:a', f'{KBPS}k', '-vbr', 'on', '-map_metadata', '-1', out, data=y.astype(np.float32).tobytes())
    print(f'{k} {name:7} {out.stat().st_size // 1024:4}KB {bpm:6.2f}BPM くり返し {ls / SR:6.2f}〜{le / SR:6.2f}（{(le - ls) / SR:.1f}秒・{(le - ls) / SR / bar:.2f}小節） 山 {peak:.2f} {note}', flush=True)
    return name, [f'assets/bgm/{name}.ogg', round(ls / SR, 4), round(le / SR, 4)]


if __name__ == '__main__':
    src, only = Path(sys.argv[1]), sys.argv[2:]; js = ROOT / 'assets/bgm.json'; table = json.loads(js.read_text(encoding='utf-8')) if js.exists() else {}
    for k in only or [k for k in TRACKS if (src / f'{k}.mp3').exists()]:
        n, v = make(k, src); table[n] = v
    js.write_text(json.dumps(table, ensure_ascii=False, indent=1) + '\n', encoding='utf-8', newline='\n')
