#!/usr/bin/env python3
"""効果音を作る。numpy と ffmpeg が要る（作るときだけ。ゲームは使わない）。録音や外部の音源は使わず、すべて計算で作る。

使い方: python3 tools/se/make_se.py   → assets/se.ogg（全部を1本につないだもの）と assets/se.json（音の名前: [[はじまり（秒）, 長さ（秒）], …]）
  1つの音を、ぶつかる瞬間・低い重み・材質の響き・破片・まわりの響きに分けて作り、重ねる。よく鳴る音は、少しずつちがうものを何種類か作る
"""
import json, subprocess
from pathlib import Path
import numpy as np
ROOT = Path(__file__).resolve().parent.parent.parent
SR, KBPS = 48000, 64
# 材質: 響きの数, 低い端, 高い端, 余韻（400Hzでの秒）, 高い音ほど短くなる強さ, 高い音の弱まり, 当たりのかたさ（秒。短いほどかたい）, 低い重みの高さ, ざらつき[低い端, 高い端, 秒, 強さ], 響きの強さ
MAT = {
    'iron': (34, 240, 9000, .20, .55, .42, .0004, 150, (900, 7000, .035, .5), .95),
    'ice': (24, 1300, 12000, .42, .62, .22, .00015, 165, (3500, 14000, .05, .75), .7),
    'wood': (11, 170, 2100, .042, .5, .75, .0011, 190, (300, 2600, .03, .55), 1.3),
    'stone': (18, 330, 3600, .024, .45, .5, .0007, 105, (180, 2600, .075, 1.0), .9),
    'cloth': (0, 0, 0, 0, 0, 0, .003, 118, (130, 1500, .085, 1.5), 0),
}
# 音の種類ごとの大きさ（いちばん大きい0.1秒の、耳に近い重み付けの実効値。dB）。ゲームでは 25_audio.js の SE_AMP で、合成の音とつり合う大きさに下げる
LEVEL = {'hit': -21, 'big': -13, 'brk': -13.5, 'just': -15, 'grab': -17, 'ready': -22, 'tap': -31, 'miss': -26, 'guard': -18.5, 'chain': -27, 'stomp': -19, 'wake': -18, 'rage': -16, 'dash': -28, 'shot': -20, 'beam': -22,
         'zap': -24, 'grind': -24, 'warn': -21, 'equip': -15.5, 'up': -18, 'lose': -18, 'cut': -11.5, 'sew': -15, 'drop': -18, 'crank': -25, 'roll': -21, 'pop': -15, 'login': -18, 'leg': -31, 'ground': -33, 'cry': -21}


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


def ice(r, heavy):
    """氷：少ない数の澄んだ響き。にごらないよう、高さは3つに決め、細かい破片は小さく足すだけにする"""
    x = np.zeros(int((1.2 if heavy else .7) * SR)); p = r.uniform(.97, 1.03) * (.6 if heavy else 1); L = 1.7 if heavy else 1
    put(x, rough(r, 5000, 16000, .0018, .02, .0001), 0, .4); put(x, body(*((190, 48, .04, .18, .8, 2.6) if heavy else (270, 95, .016, .05, .3, 2))), 0, .75 if heavy else .5)
    t = T(.95 if heavy else .55)
    for f, g, d in ((1760, 1, .085), (4857, .42, .045), (9504, .16, .022)): put(x, (np.sin(2 * np.pi * f * p * t) + .35 * np.sin(2 * np.pi * f * p * 1.004 * t)) * np.exp(-t / (d * L)) * np.minimum(1, t / .0004), .0004, g * .34)
    if heavy: put(x, rough(r, 300, 2200, .06, .4), .001, .3)
    for u in np.sort(r.random(12 if heavy else 4)): at = .02 + (.45 if heavy else .14) * u ** 1.4; t2 = T(.12); f = r.uniform(4200, 9500); put(x, np.sin(2 * np.pi * f * t2) * np.exp(-t2 / r.uniform(.008, .02)), at, .1 * (1 - u * .6))
    return room(r, x, .55, .16 if heavy else .09, 9000)


# ---- そのほかの音
def click(r, mat, pitch=3., long=.18, g=.35):
    x = np.zeros(int(.16 * SR)); put(x, ring(r, mat, .15, pitch, long), 0, 1); put(x, rough(r, 2200, 12000, .0013, .012, .0001), 0, g); return x


def whoosh(r, path, sec, peak=.4, q=.5):
    """風を切る音。path の高さをなぞって、ざらつきが動く"""
    n = int(sec * SR); u = np.linspace(0, 1, n); f = np.interp(u, np.linspace(0, 1, len(path)), np.log(path)); cs = np.linspace(min(np.log(path)) - .1, max(np.log(path)) + .1, 12); w = (cs[1] - cs[0]) * .9; x = np.zeros(n)
    for c in cs: x += band(r.standard_normal(n), np.exp(c) * (1 - q * .4), np.exp(c) * (1 + q * .4)) / np.exp(c / 2) * np.exp(-((f - c) / w) ** 2)
    env = np.where(u < peak, np.sin(u / peak * np.pi / 2) ** 2, np.cos((u - peak) / (1 - peak) * np.pi / 2) ** 2); x *= env; return x / (np.abs(x).max() + 1e-9)


def saw(f, soft=3000):
    """f=高さの動き（1サンプルごと）。角を丸めたのこぎり波"""
    ph = np.cumsum(f) / SR; x = 2 * (ph % 1) - 1; return band(x, 40, soft)


def curve(sec, *pts):
    n = int(sec * SR); return np.exp(np.interp(np.linspace(0, 1, n), np.linspace(0, 1, len(pts)), np.log(pts)))


def tune(notes, dec=.2, sec=.9, bright=1.):
    """やわらかい鐘でひく短い節。notes=[(高さ, 時刻, 強さ), …]"""
    x = np.zeros(int((max(n[1] for n in notes) + sec + .1) * SR))
    for f, at, g in notes: put(x, bell(f, dec, sec, .0015), at, g); put(x, np.sin(2 * np.pi * f / 2 * T(sec)) * np.exp(-T(sec) / (dec * 1.2)), at, g * .3 / bright)
    return x


def clunk(r, pitch=1., g=1.):
    x = np.zeros(int(.55 * SR)); put(x, body(255 * pitch, 95 * pitch, .015, .055, .3, 2.6), 0, .75 * g); put(x, ring(r, 'iron', .5, 1.1 * pitch, .55), 0, .55 * g); put(x, rough(r, 1500, 13000, .003, .04, .0001), 0, .5 * g); return x


def mix(sec, *parts):
    x = np.zeros(int(sec * SR))
    for q in parts: put(x, *q)
    return x


def s_miss(r): return room(r, mix(.3, (whoosh(r, (700, 2600, 900), .2, .38, .7), 0, 1), (whoosh(r, (3500, 7000, 3000), .12, .5), .02, .2)), .2, .04)
def s_dash(r): return room(r, mix(.35, (whoosh(r, (500, 1800, 700), .22, .25, .8), 0, 1), (body(170, 70, .02, .05, .2), 0, .5), (click(r, 'iron', 2.2, .12), .005, .2)), .3, .05)
def s_guard(r): return room(r, mix(1., (rough(r, 1500, 11000, .003, .04, .0001), 0, .5), (body(235, 78, .028, .11, .5, 2.8), 0, .75), (ring(r, 'iron', .8, .95, 1.15), 0, .7), (rough(r, 500, 3000, .03, .3), 0, .3), (bell(640, .16, .7), .001, .22)), .7, .12)
def s_chain(r): return room(r, mix(.5, *[(click(r, 'iron', r.uniform(2.8, 4.2), .3), i * .036 + r.uniform(0, .01), r.uniform(.5, 1)) for i in range(5)]), .4, .05)
def s_stomp(r): return room(r, mix(.8, (body(150, 40, .035, .13, .6, 3), 0, 1), (rough(r, 90, 900, .07, .4), 0, .55), (ring(r, 'iron', .3, .6, .5), 0, .25), (bits(r, 'stone', 9, .3, .4, 1.4), .03, 1)), .6, .1, 2400)


def s_wake(r):
    f = curve(.75, 82, 98, 196, 220); u = np.linspace(0, 1, len(f)); hum = saw(f, 900) * (.75 + .25 * np.sin(2 * np.pi * np.cumsum(f / 6) / SR)) * np.sin(u * np.pi) ** .7
    return room(r, mix(1.5, (hum, 0, .55), (np.sin(2 * np.pi * np.cumsum(f * 2) / SR) * np.sin(u * np.pi), 0, .3), (click(r, 'iron', 2.4, .3), .02, .3), (click(r, 'iron', 2.9, .3), .3, .3), (bell(784, .26, .8, .003), .42, .32), (bell(1175, .22, .7, .003), .5, .22)), .5, .14)


def s_rage(r):
    n = int(.75 * SR); u = np.linspace(0, 1, n); f = curve(.75, 70, 98, 88, 52); am = .55 + .45 * np.sin(2 * np.pi * np.cumsum(np.linspace(34, 20, n)) / SR); g = np.tanh(saw(f, 1500) * am * 4) * np.minimum(1, u / .06) * (1 - u) ** .7
    return room(r, mix(1.1, (g, 0, .7), (whoosh(r, (900, 2600, 1300), .7, .15, 1.2), .02, .4), (body(130, 40, .05, .2, .8, 3), 0, .7), (ring(r, 'iron', .7, .55, 1), 0, .22)), .7, .14, 2600)


def s_shot(r): return room(r, mix(.7, (rough(r, 1500, 15000, .004, .05, .0001), 0, .9), (body(290, 58, .022, .075, .4, 3.2), 0, .85), (np.tanh(rough(r, 250, 3500, .04, .3) * 3), .001, .5), (ring(r, 'iron', .3, 1.7, .4), .004, .18), (whoosh(r, (1800, 900, 400), .3, .08, 1), .02, .25)), .7, .1)


def s_beam(r):
    f = curve(.34, 1900, 900, 520); u = np.linspace(0, 1, len(f)); e = np.minimum(1, u / .03) * (1 - u) ** 1.2; x = (saw(f, 6000) + saw(f * 1.012, 6000) + .6 * np.sin(2 * np.pi * np.cumsum(f * 1.5) / SR)) * (.7 + .3 * np.sin(2 * np.pi * 62 * u * .34)) * e
    return room(r, mix(.7, (x / 2.2, 0, .55), (np.sin(2 * np.pi * np.cumsum(curve(.34, 230, 105)) / SR) * e, 0, .5), (whoosh(r, (6000, 3000, 1500), .3, .1, 1), 0, .3), (rough(r, 4000, 15000, .003, .03, .0001), 0, .3)), .6, .12, 7000)


def s_zap(r):
    x = np.zeros(int(.5 * SR)); t = T(.3); buzz = np.sign(np.sin(2 * np.pi * 100 * t)) * r.standard_normal(len(t)); put(x, band(buzz, 1400, 9000) * np.exp(-t / .09), 0, .22)
    for at in np.sort(r.random(16)) * .24: put(x, rough(r, r.uniform(1200, 4000), 15000, r.uniform(.0008, .005), .03, .0001), at, r.uniform(.25, 1) * (1 - at * 2.4))
    put(x, band(np.sign(np.sin(2 * np.pi * 120 * t)), 100, 1800) * np.exp(-t / .1), 0, .16); return room(r, x, .5, .07, 8000)


def s_grind(r):
    n = int(.3 * SR); u = np.linspace(0, 1, n); e = np.minimum(1, u / .08) * np.minimum(1, (1 - u) / .25); f = curve(.3, 120, 175, 160); teeth = .5 + .5 * np.sign(np.sin(2 * np.pi * np.cumsum(np.full(n, 46.)) / SR))
    return room(r, mix(.55, (np.tanh(saw(f, 2600) * 3) * e * (.6 + .4 * teeth), 0, .45), (band(r.standard_normal(n), 1800, 8000) * e * teeth, 0, .16), (ring(r, 'iron', .3, 1.4, .8), .01, .3), (bits(r, 'iron', 7, .25, .35, 3), .03, 1)), .45, .06)


def s_warn(r):
    def horn(at, sec=.15): t = T(sec); e = np.minimum(1, t / .008) * np.minimum(1, (sec - t) / .03); return ((saw(np.full(len(t), 330.), 2600) + .7 * saw(np.full(len(t), 415.3), 2600)) * e, at, .4)
    return room(r, mix(.75, horn(0), horn(.21), (np.sin(2 * np.pi * 82 * T(.5)) * np.exp(-T(.5) / .22), 0, .35)), .5, .1)


def s_equip(r): return room(r, mix(.9, *[(click(r, 'iron', 2.4 + i * .3, .2), i * .045, .35 + i * .06) for i in range(3)], (clunk(r), .15, 1.), (bell(784, .16, .5, .002), .16, .1)), .5, .09)
def s_lose(r):
    f = curve(.9, 196, 150, 74); u = np.linspace(0, 1, len(f)); return room(r, mix(1.7, (tune([(329.6, 0, .5), (277.2, .22, .5), (220, .44, .6)], .3, 1.), 0, 1), (saw(f, 700) * (1 - u) ** 1.2 * np.minimum(1, u / .1), .1, .28), (clunk(r, .7, .5), .95, .5)), .6, .16)
def s_cut(r):
    f = curve(.34, 130, 240, 660); u = np.linspace(0, 1, len(f)); return room(r, mix(1.7, (whoosh(r, (500, 1500, 5200), .35, .9, 1), 0, .55), (saw(f, 2600) * u ** 1.6, 0, .4), (rough(r, 2000, 15000, .004, .05, .0001), .342, .9), (body(230, 44, .045, .2, .9, 3), .342, .95), (np.tanh(rough(r, 200, 3000, .09, .5) * 3), .343, .4), (ring(r, 'iron', .9, .8, 1.3), .343, .35), (bell(740, .3, 1., .001), .344, .28), (bell(1480, .22, .8, .001), .35, .14)), .8, .18, 5000)
def s_sew(r):
    x = np.zeros(int(1.7 * SR))
    for i in range(3): put(x, whoosh(r, (1800 + i * 400, 4200 + i * 700, 2600), .1, .6, .6), .26 + i * .11, .4); put(x, bell(880 * 2 ** (i * 2 / 12), .06, .25, .001), .335 + i * .11, .13); put(x, click(r, 'wood', 3, .5), .335 + i * .11, .16)
    put(x, clunk(r, 1.05), .68, .95); put(x, bell(784, .28, .9, .002), .69, .22); put(x, bell(1175, .24, .8, .002), .7, .14); return room(r, x, .55, .12)
def s_drop(r): return room(r, mix(1.4, (clunk(r, .85), 0, 1), (clunk(r, 1.25, .4), .1, .6), (tune([(880, 0, .4), (1174.7, .06, .4), (1568, .12, .5)], .2, .8), .16, .6)), .55, .11, 6000)
def s_crank(r):
    x = np.zeros(int(1. * SR))
    for i in range(9): put(x, click(r, 'iron', 1.9 + (i % 3) * .3 + i * .02, .22), i * .085, .7 + .3 * (i % 3 == 0)); put(x, body(170 + i * 5, 110, .01, .018, .08), i * .085, .4)
    return room(r, x, .4, .06)
def s_roll(r, n):
    x = np.zeros(int((n * .11 + .3) * SR))
    for i in range(n): at = i * .07 * (1 + i * .04); put(x, ring(r, 'wood', .16, 1.7 - i * .05 + r.uniform(-.12, .12), 1.1), at, .8 * (1 - i / n * .5)); put(x, rough(r, 900, 5000, .004, .03), at, .3 * (1 - i / n * .5))
    return room(r, x, .5, .06)
def s_pop(r, c):
    seq = {'s': ((659.3, 784), .2), 'b': ((659.3, 880, 1108.7, 1318.5), .25), 'g': ((523.3, 659.3, 784, 1046.5, 1318.5, 1568), .38)}[c]; x = np.zeros(int((2.4 if c == 'g' else 1.5) * SR))
    put(x, rough(r, 1200, 15000, .0035, .04, .0001), 0, .8); put(x, ring(r, 'wood', .2, 2.4, 1), 0, .5); put(x, body(300, 120, .012, .045, .2), 0, .6); put(x, tune([(f, i * .065, .45) for i, f in enumerate(seq[0])], seq[1], 1.2), .08, .75)
    if c == 'g':
        put(x, body(120, 42, .06, .25, 1., 3), .07, .5)
        for u in np.sort(r.random(26)): put(x, bell(r.choice((2093, 2637, 3136, 4186, 5274)), .05, .3, .001), .3 + 1.1 * u, .09 * (1 - u * .7))
    return room(r, x, .7, .2 if c == 'g' else .12, 8000)
def s_login(r): return room(r, tune([(784, 0, .5), (987.8, .09, .5), (1174.7, .18, .5), (1568, .27, .6)], .3, 1.2), .6, .15, 8000)
def s_up(r): return room(r, mix(1.3, (tune([(523.3, 0, .5), (659.3, .07, .5), (784, .14, .5), (1046.5, .21, .65)], .22, .9), 0, 1), (whoosh(r, (1500, 6000), .3, .8, 1), 0, .08)), .55, .12, 7000)
def s_ready(r): return room(r, tune([(659.3, 0, .5), (987.8, .07, .6)], .15, .6), .4, .08, 7000)
def s_tap(r): return room(r, mix(.14, (click(r, 'wood', 2.6, .7, .2), 0, .8), (click(r, 'iron', 3.4, .07, .15), 0, .3)), .25, .03)
# 歩く音は、脚の音と地面の音を別に作り、ゲームの中で重ねる
def s_foot(r): return room(r, mix(.35, (body(165, 72, .016, .045, .25, 2.4), 0, .8), (ring(r, 'iron', .2, 1.2, .25), 0, .32), (rough(r, 700, 5000, .004, .03), 0, .3), (click(r, 'iron', 2.6, .15), .045, .14)), .35, .05)
def s_tread(r): return room(r, mix(.35, *[(click(r, 'iron', 1.5 + (i % 2) * .5 + r.uniform(-.1, .1), .25), i * .042, .6) for i in range(4)], (body(100, 66, .03, .07, .25), 0, .5), (saw(curve(.2, 62, 70), 500) * np.hanning(int(.2 * SR)), 0, .35)), .35, .05)
def s_hover(r): u = np.hanning(int(.26 * SR)); return room(r, mix(.4, (np.sin(2 * np.pi * np.cumsum(curve(.26, 128, 165, 150)) / SR) * u, 0, .6), (np.sin(2 * np.pi * np.cumsum(curve(.26, 256, 332, 300)) / SR) * u, 0, .25), (whoosh(r, (500, 1100, 700), .26, .5, 1), 0, .4)), .3, .05)
def g_water(r):
    x = np.zeros(int(.4 * SR)); put(x, whoosh(r, (900, 2200, 1200), .16, .2, 1), 0, .7)
    for u in r.random(5): f = r.uniform(500, 1300); n = int(.05 * SR); put(x, np.sin(2 * np.pi * np.cumsum(np.linspace(f, f * 1.7, n)) / SR) * np.hanning(n), .02 + u * .13, r.uniform(.15, .4))
    return room(r, x, .3, .05)
def g_cold(r): return room(r, mix(.3, *[(rough(r, 2200, 12000, r.uniform(.003, .009), .04), at, r.uniform(.3, 1)) for at in np.sort(r.random(10)) * .1]), .2, .03)   # きゅっと雪をふむ
def g_rough(r): return room(r, bits(r, 'stone', 7, .13, 1, 1.6), .3, .04)
def g_flat(r): return room(r, mix(.2, (rough(r, 250, 2400, .022, .12, .002), 0, 1), (rough(r, 1500, 6000, .006, .05), .02, .25)), .25, .04)


def s_cry(r, k, p):
    """ロボの声。k=型（h 汽笛・b 鐘・c 電子音・g うなり・w 口笛・r 歯車・p ぽこん）、p=高さ"""
    f = 130 * 2 ** (p / 4); x = np.zeros(int(1. * SR))
    if k == 'h':
        t = T(.42); e = np.minimum(1, t / .05) * np.minimum(1, (.42 - t) / .1); vib = 1 + .006 * np.sin(2 * np.pi * 6 * t); up = 1 - .06 * np.exp(-t / .03)
        for m, g in ((1, 1), (1.26, .8), (1.5, .5)): put(x, (np.sin(2 * np.pi * np.cumsum(f * m * vib * up) / SR) + .4 * saw(f * m * vib * up, 2200)) * e, .008 * m, .3 * g)
        put(x, whoosh(r, (2500, 5000, 3000), .42, .2, 1), 0, .22)
    elif k == 'b': put(x, bell(f * 2, .3, .9), 0, .7); put(x, bell(f * 3, .24, .8), .12, .45); put(x, click(r, 'iron', 3, .1), 0, .15)
    elif k == 'c':
        for i, m in enumerate((1, 1.5, 1.25)): n = int(.075 * SR); w = np.hanning(n) ** .4; c = np.cumsum(np.linspace(f * 2 * m, f * 2.15 * m, n)) / SR; put(x, np.sin(2 * np.pi * c + 1.6 * np.sin(4 * np.pi * c)) * w, i * .085, .6)
    elif k == 'g':
        c = curve(.42, f * .75, f * .85, f * .5); u = np.linspace(0, 1, len(c)); am = .6 + .4 * np.sin(2 * np.pi * 27 * u * .42); put(x, np.tanh((saw(c, 1600) + saw(c * 1.012, 1600)) * 2 * am) * np.minimum(1, u / .12) * (1 - u) ** .6, 0, .6); put(x, whoosh(r, (f * 3, f * 6, f * 3), .4, .3, 1), 0, .22)
    elif k == 'w':
        for a, b_, at, s_ in ((3, 4.4, 0, .15), (4, 3, .16, .17)): c = curve(s_, f * a, f * b_); t = np.arange(len(c)) / SR; w = np.hanning(len(c)) ** .5; put(x, (np.sin(2 * np.pi * np.cumsum(c * (1 + .008 * np.sin(2 * np.pi * 9 * t))) / SR) + .12 * band(r.standard_normal(len(c)), f * 3, f * 5)) * w, at, .6)
    elif k == 'r':
        for i in range(6): put(x, click(r, 'iron', f / 130 * (1 + i % 2 * .15), .22), i * .045, .6); put(x, bell(f * 2, .02, .06), i * .045, .25)
    else:
        for a, at, g in ((1.2, 0, .9), (1.6, .13, .65)): c = f * a * (1 + 1.5 * (1 - np.exp(-T(.12) / .03))); put(x, np.sin(2 * np.pi * np.cumsum(c) / SR) * np.exp(-T(.12) / .035) * np.minimum(1, T(.12) / .003), at, g); put(x, ring(r, 'wood', .1, 2.4 * a, .8), at, .2 * g)
    return room(r, x, .5, .09)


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
    for v in ('hit_ice', 'big_ice'): out[v] = [finish(v[:3], ice(np.random.default_rng(4000 + i), v[0] == 'b')) for i in range(len(out[v]))]
    out['just'] = [finish('just', just(np.random.default_rng(5000 + v), 0)) for v in range(2)]; out['grab'] = [finish('grab', grab(np.random.default_rng(6000 + v), 0)) for v in range(2)]
    more = [(k, k, globals()['s_' + k], n) for k, n in (('ready', 1), ('tap', 2), ('miss', 3), ('guard', 3), ('chain', 2), ('stomp', 3), ('wake', 1), ('rage', 1), ('dash', 3), ('shot', 3), ('beam', 3), ('zap', 3), ('grind', 2), ('warn', 1), ('equip', 1), ('up', 1), ('lose', 1), ('cut', 1), ('sew', 1), ('drop', 2), ('crank', 1), ('login', 1))]
    more += [('roll_a', 'roll', lambda r: s_roll(r, 6), 2), ('roll_b', 'roll', lambda r: s_roll(r, 12), 1)] + [(f'pop_{c}', 'pop', lambda r, c=c: s_pop(r, c), 1) for c in 'sbg']
    more += [(f'leg_{k}', 'leg', globals()['s_' + k], 3) for k in ('foot', 'tread', 'hover')] + [(f'ground_{k}', 'ground', globals()['g_' + k], 3) for k in ('water', 'cold', 'rough', 'flat')]
    more += [(f'cry_{k}{p}', 'cry', lambda r, k=k, p=p: s_cry(r, k, p), 1) for k in 'hbcgwrp' for p in (3, 7) if (k, p) != ('g', 7)]   # うなり声の高いほうは、使うロボがいない
    for i, (name, kind, fn, n) in enumerate(more): out[name] = [finish(kind, fn(np.random.default_rng(8000 + i * 10 + v))) for v in range(n)]
    return out


if __name__ == '__main__':
    pcm, table, at = [np.zeros(int(.05 * SR))], {}, .05
    for k, vs in make().items():
        table[k] = []
        for x in vs: table[k].append([round(at, 4), round(len(x) / SR, 4)]); gap = np.zeros(int(.05 * SR)); pcm += [x, gap]; at += (len(x) + len(gap)) / SR
        print(f'{k:10}', ' '.join(f'{len(x) / SR:.2f}秒 山{np.abs(x).max():.2f}' for x in vs))
    out = ROOT / 'assets/se.ogg'
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'libopus', '-b:a', f'{KBPS}k', '-map_metadata', '-1', str(out)], input=np.concatenate(pcm).astype(np.float32).tobytes(), check=True)
    (ROOT / 'assets/se.json').write_text(json.dumps({'file': 'assets/se.ogg', 'at': table}, ensure_ascii=False, indent=1) + '\n', encoding='utf-8', newline='\n'); print(f'{at:.1f}秒 {out.stat().st_size // 1024}KB')
