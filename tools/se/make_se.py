#!/usr/bin/env python3
"""効果音を作る。numpy と ffmpeg が要る（作るときだけ。ゲームは使わない）。録音や外部の音源は使わず、すべて計算で作る。

使い方: python3 tools/se/make_se.py   → assets/se.ogg（全部を1本につないだもの）と assets/se.json（音の名前: [[はじまり（秒）, 長さ（秒）], …]）
  1つの音を、ぶつかる瞬間・低い重み・材質の響き・破片・まわりの響きに分けて作り、重ねる。よく鳴る音は、少しずつちがうものを何種類か作る
"""
import json, subprocess
from pathlib import Path
import numpy as np
ROOT = Path(__file__).resolve().parent.parent.parent
SR, KBPS = 48000, 80
# 材質: 響きの数, 低い端, 高い端, 余韻（400Hzでの秒）, 高い音ほど短くなる強さ, 高い音の弱まり, 当たりのかたさ（秒。短いほどかたい）, 低い重みの高さ, ざらつき[低い端, 高い端, 秒, 強さ], 響きの強さ
MAT = {
    'iron': (34, 240, 9000, .20, .55, .42, .0004, 150, (900, 7000, .035, .5), .95),
    'ice': (24, 1300, 12000, .42, .62, .22, .00015, 165, (3500, 14000, .05, .75), .7),
    'wood': (11, 170, 2100, .042, .5, .75, .0011, 190, (300, 2600, .03, .55), 1.3),
    'stone': (18, 330, 3600, .024, .45, .5, .0007, 105, (180, 2600, .075, 1.0), .9),
    'cloth': (0, 0, 0, 0, 0, 0, .003, 118, (130, 1500, .085, 1.5), 0),
}
# 音の種類ごとの大きさ（いちばん大きい0.1秒の、耳に近い重み付けの実効値。dB）。ゲームでは 25_audio.js の SE_AMP で、合成の音とつり合う大きさに下げる
LEVEL = {'hit': -21, 'big': -13, 'brk': -13.5, 'just': -15, 'grab': -17}


def T(sec): return np.arange(int(sec * SR)) / SR


def band(x, lo, hi, k=2):
    """lo〜hi の高さだけを通す（なだらかに切る）"""
    n = len(x) + SR // 4; f = np.fft.rfftfreq(n, 1 / SR); f[0] = 1e-3   # うしろに余白を足し、終わりの音が頭へ、頭の音が終わりへ回りこまないようにする
    s = 1j * f; hp = (s / (s + lo)) ** k; lp = (hi / (s + hi)) ** k   # 過去の音だけで決まる形にして、ぶつかる前に音がにじまないようにする
    return np.fft.irfft(np.fft.rfft(x, n) * hp * lp, n)[:len(x)]


def put(a, b, at=0., g=1.):
    i = int(at * SR); n = min(len(a) - i, len(b))
    if n > 0: e = min(n, len(b) // 4); w = np.ones(n); w[-e:] = np.cos(np.linspace(0, np.pi / 2, e)) ** 2; a[i:i + n] += b[:n] * g * w   # 終わりは、なめらかに消す


def rough(r, lo, hi, dec, sec, atk=.0005):
    t = T(sec); x = band(r.standard_normal(len(t)), lo, hi) * np.exp(-t / dec) * np.minimum(1, t / atk); return x / (np.abs(x).max() + 1e-9)


def body(f0, f1, fall, dec, sec, drive=2.2):
    """低い重み。高さが落ちていく音をゆがませ、小さなスピーカーでも聞こえる倍音を足す"""
    t = T(sec); f = f1 + (f0 - f1) * np.exp(-t / fall); x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / dec) * np.minimum(1, t / .0012); return np.tanh(x * drive) / np.tanh(drive)


def ring(r, mat, sec, pitch=1., long=1.):
    """材質の響き。割り切れない高さの音を、高いものほど早く消えるように重ねる"""
    n, lo, hi, dec, dk, am, soft, *_ = MAT[mat]; t = T(sec); x = np.zeros(len(t))
    if not n: return x
    fs = lo * (hi / lo) ** ((np.arange(n) + r.uniform(-.42, .42, n)) / (n - 1)) * pitch
    for f in fs:
        if not 40 < f < 17000: continue
        d = dec * long * (400 / f) ** dk * r.uniform(.7, 1.4); a = (lo / f) ** am * r.uniform(.45, 1) / (1 + (f * soft * 2.2) ** 2)
        x += a * np.exp(-t / d) * (np.sin(2 * np.pi * f * t + r.uniform(0, 6.28)) + .5 * np.sin(2 * np.pi * f * r.uniform(1.002, 1.006) * t))
    x *= np.minimum(1, t / max(soft * .6, .0001)); return x / (np.abs(x).max() + 1e-9)


def bits(r, mat, n, sec, g=1., pitch=2.):
    """飛び散って落ちる破片。はじめに多く、だんだんまばらで小さくなる"""
    out = np.zeros(int((sec + .3) * SR)); lo, hi = MAT[mat][8][:2]
    for u in np.sort(r.random(n)):
        at = sec * u ** 1.5; a = g * (1 - at / sec * .75) * r.uniform(.25, 1); q = pitch * r.uniform(.7, 1.7)
        if mat != 'cloth': put(out, ring(r, mat, .2, q, .45), at, a * .55)
        put(out, rough(r, lo * 1.2, hi, r.uniform(.003, .012), .06), at, a * .5)
    return out


def room(r, x, wet, dec=.09, dark=3500):
    """まわりの壁からのはね返り"""
    n = int(dec * 6 * SR); ir = np.zeros(n); t = np.arange(n) / SR
    for d, a in zip((.007, .013, .019, .027, .037), (.5, .42, .34, .26, .2)): ir[int(d * r.uniform(.9, 1.1) * SR)] += a * r.choice((-1, 1))
    ir += r.standard_normal(n) * np.exp(-t / dec) * np.clip((t - .012) / .02, 0, 1) * .035; m = len(x) + n; w = np.fft.irfft(np.fft.rfft(x, m) * np.fft.rfft(ir, m), m)
    out = np.zeros(m); out[:len(x)] = x; return out + band(w, 160, dark, 1) * wet


def hit(r, mat):
    m = MAT[mat]; x = np.zeros(int(.6 * SR)); p = r.uniform(.94, 1.07)
    put(x, rough(r, 2500, 15000, .0016, .02, .0001), 0, .5 if mat != 'cloth' else .08); put(x, body(m[7] * 1.9 * p, m[7] * .62 * p, .018, .055, .3), 0, .8 if mat in ('wood', 'cloth') else .42)
    put(x, rough(r, *m[8][:3], .4), .0005, .42 * m[8][3]); put(x, ring(r, mat, .55, p), .0004, .55 * m[9]); put(x, bits(r, mat, 3, .13, .22), .02)
    if mat == 'cloth': put(x, rough(r, 250, 2200, .03, .2, .006), .045, .3)
    return room(r, x, .5, .05)


def big(r, mat):
    m = MAT[mat]; x = np.zeros(int(1.15 * SR)); p = r.uniform(.95, 1.05)
    put(x, rough(r, 2000, 15000, .003, .04, .0001), 0, .7 if mat != 'cloth' else .2); put(x, body(210 * p, 46 * p, .045, .2, .9, 3), 0, .7); put(x, body(150 * p, 58 * p, .03, .11, .5, 2.6), .052, .5)
    crunch = np.tanh(rough(r, 180, 2600, .085, .6) * 4); put(x, crunch, .001, .5); put(x, rough(r, *m[8][:2], m[8][2] * 2.2, .6), .001, .3 * m[8][3])
    put(x, ring(r, mat, 1.1, p * .72, 1.7), .0005, .6 * m[9]); put(x, bits(r, mat, 9, .42, .3, 1.7), .035); return room(r, x, .8, .13, 2800)


def brk(r, mat):
    m = MAT[mat]; x = np.zeros(int(1.5 * SR)); p = r.uniform(.95, 1.06)
    for at, g in ((0, .85), (r.uniform(.012, .02), .55), (r.uniform(.03, .045), .7)): put(x, rough(r, 1800, 15000, .0022, .03, .0001), at, g if mat != 'cloth' else g * .35)   # ばきっと割れる
    t = T(.34); tear = band(r.standard_normal(len(t)), 500 if mat in ('iron', 'cloth', 'wood') else 900, 5200) * np.exp(-t / .085) * (.45 + .55 * np.abs(np.sin(2 * np.pi * np.cumsum(95 - 150 * t) / SR))); put(x, np.tanh(tear / np.abs(tear).max() * 2.5), .004, .5)   # 引きちぎれる
    put(x, body(230 * p, 55 * p, .035, .14, .7, 2.8), 0, .55); put(x, ring(r, mat, .9, p * .9, 1.2), .001, .62 * m[9]); put(x, rough(r, *m[8][:3], .4), .001, .35 * m[8][3])
    put(x, bits(r, mat, 24, .85, .42, 1.8), .05)
    for at, g in ((r.uniform(.3, .36), .34), (r.uniform(.5, .58), .2)): put(x, ring(r, mat, .5, p * r.uniform(1.05, 1.35), .7), at, g * m[9]); put(x, body(240, 110, .015, .035, .15), at, g)   # はずれた部品が落ちて、はねる
    return room(r, x, .7, .11)


def bell(f, dec, sec, atk=.0006):
    t = T(sec); x = sum(a * np.exp(-t / (dec * d)) * np.sin(2 * np.pi * f * k * t) for k, a, d in ((1, 1, 1), (1.0032, .6, .9), (2.004, .42, .6), (2.76, .3, .42), (4.07, .16, .28), (5.43, .1, .18), (8.9, .05, .09))); return x * np.minimum(1, t / atk) / 2


def just(r, _):
    """ぴったりガード：盾がはじく、すんだ鋼の音"""
    x = np.zeros(int(1.5 * SR)); p = r.uniform(.995, 1.005)
    put(x, rough(r, 3500, 16000, .0025, .03, .0001), 0, .75); put(x, body(300, 95, .02, .07, .4, 2.4), 0, .6); put(x, ring(r, 'iron', .6, 1.6, .55), .0004, .4)
    for f, at, g, d in ((1174.7, .0, .5, .34), (1760, .004, .4, .3), (2349.3, .055, .34, .42), (3520, .062, .13, .3)): put(x, bell(f * p, d, 1.4), at, g)
    put(x, rough(r, 6000, 15000, .09, .5, .03), .03, .07); return room(r, x, .85, .22, 7000)


def grab(r, _):
    """うばう：つめがかみ合い、がちっとつかんで、きらっと手に入る"""
    x = np.zeros(int(1.2 * SR))
    for i in range(3): put(x, ring(r, 'iron', .08, 2.6 + i * .25, .16), i * .034, .24 + i * .05); put(x, rough(r, 2500, 12000, .0014, .012, .0001), i * .034, .3)
    put(x, body(270, 105, .014, .05, .3, 2.6), .105, .8); put(x, ring(r, 'iron', .5, 1.15, .55), .105, .55); put(x, rough(r, 1500, 14000, .003, .04, .0001), .105, .55)
    for f, at, g in ((987.8, .15, .2), (1318.5, .2, .24), (1975.5, .255, .15)): put(x, bell(f, .2, .8, .002), at, g)
    return room(r, x, .6, .12, 6000)


def loud(x):
    """耳に近い重み付けをした、いちばん大きい0.1秒の実効値（dB）"""
    y = band(x, 260, 9000, 1) ** 2; w = int(.1 * SR); return 10 * np.log10(np.convolve(y, np.ones(w) / w, 'full').max() + 1e-12)


def finish(kind, x):
    x = band(x, 48, 17000, 2); x *= 10 ** ((LEVEL[kind] - loud(x)) / 20); x = np.where(np.abs(x) > .7, np.sign(x) * (.7 + .28 * np.tanh((np.abs(x) - .7) / .28)), x)   # とび出た所だけを丸める
    live = np.flatnonzero(np.abs(x) > .0012)[-1] + 1; x = x[:live]; n = min(len(x), int(.03 * SR)); x[-n:] *= np.linspace(1, 0, n); return x


def make():
    """名前: [波形, …]"""
    out = {}
    for i, (kind, fn, num) in enumerate((('hit', hit, 4), ('big', big, 2), ('brk', brk, 2))):
        for j, mat in enumerate(MAT): out[f'{kind}_{mat}'] = [finish(kind, fn(np.random.default_rng(1000 * i + 100 * j + v + 7), mat)) for v in range(num)]
    out['just'] = [finish('just', just(np.random.default_rng(5000 + v), 0)) for v in range(2)]; out['grab'] = [finish('grab', grab(np.random.default_rng(6000 + v), 0)) for v in range(2)]; return out


if __name__ == '__main__':
    pcm, table, at = [np.zeros(int(.05 * SR))], {}, .05
    for k, vs in make().items():
        table[k] = []
        for x in vs: table[k].append([round(at, 4), round(len(x) / SR, 4)]); gap = np.zeros(int(.05 * SR)); pcm += [x, gap]; at += (len(x) + len(gap)) / SR
        print(f'{k:10}', ' '.join(f'{len(x) / SR:.2f}秒 山{np.abs(x).max():.2f}' for x in vs))
    out = ROOT / 'assets/se.ogg'
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'libopus', '-b:a', f'{KBPS}k', '-map_metadata', '-1', str(out)], input=np.concatenate(pcm).astype(np.float32).tobytes(), check=True)
    (ROOT / 'assets/se.json').write_text(json.dumps({'file': 'assets/se.ogg', 'at': table}, ensure_ascii=False, indent=1) + '\n', encoding='utf-8', newline='\n'); print(f'{at:.1f}秒 {out.stat().st_size // 1024}KB')
