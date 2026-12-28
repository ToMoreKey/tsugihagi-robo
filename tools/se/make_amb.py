#!/usr/bin/env python3
"""場所ごとの環境音を作る。numpy と ffmpeg が要る（作るときだけ。ゲームは使わない）。録音や外部の音源は使わず、すべて計算で作る。
どれも、終わりと始まりがつながる輪にする（雑音は周期のある波だけで作り、はみ出した余韻は頭へ回す）。
使い方: python3 tools/se/make_amb.py [名前…]   → assets/amb/*.ogg（build.py が一覧にする）"""
import subprocess, sys
from pathlib import Path
import numpy as np
ROOT = Path(__file__).resolve().parent.parent.parent; OUT = ROOT / 'assets/amb'
SR, SEC = 48000, 20; N = SR * SEC; T = np.arange(N) / SR; F = np.fft.rfftfreq(N, 1 / SR); LUFS = -26.
rng = np.random.default_rng(7)


def noise(shape, wide=.6):
    """周期 SEC 秒の雑音。shape(F)＝高さごとの強さ。左右は少しちがう音にする"""
    def one(): return np.fft.irfft(shape(F) * np.exp(2j * np.pi * rng.random(len(F))), N)
    m = one(); L, R = one(), one(); x = np.stack([m * (1 - wide) + L * wide, m * (1 - wide) + R * wide], 1); return x / x.std()


band = lambda lo, hi, s=1.: lambda f: np.where(f > 5, 1 / (1 + (lo / np.maximum(f, 1)) ** 4) / (1 + (f / hi) ** 4) * np.maximum(f, 20.) ** -s, 0)
peak = lambda c, w: lambda f: np.exp(-(np.log2(np.maximum(f, 1) / c) / w) ** 2)


def slow(n=4, lo=0., hi=1., p=1.):
    """ゆっくりゆれる強さ（lo〜hi）。n は、1周の中の速い波の数"""
    y = sum(np.sin(2 * np.pi * k * T / SEC + rng.random() * 7) / (1 + .3 * k) for k in range(1, n + 1)); y = (y - y.min()) / (y.max() - y.min()); return (lo + (hi - lo) * y ** p)[:, None]


def pan(x, p): return np.stack([x * np.cos((p + 1) * np.pi / 4), x * np.sin((p + 1) * np.pi / 4)], 1)


def put(y, x, at):
    i = (int(at * SR) + np.arange(len(x))) % N; np.add.at(y, i, x)


def tones(fs, dec, sec, amp=None):
    t = np.arange(int(sec * SR)) / SR; return sum((1 if amp is None else amp[i]) * np.sin(2 * np.pi * f * t) * np.exp(-t / dec / (1 + .5 * i)) for i, f in enumerate(fs)) * np.minimum(1, t / .004)


def sweep(f, a):
    """高さ f(t)・強さ a(t) の音"""
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * a


def hall(y, sec=1.6, mix=.4, dark=3000):
    """ひびき。輪のままたたみこむ"""
    n = int(sec * 3 * SR); t = np.arange(n) / SR; out = np.zeros_like(y)
    for c in (0, 1):
        h = rng.standard_normal(n) * np.exp(-t / sec * 3); H = np.fft.rfft(np.r_[h, np.zeros(N - n)] if n < N else h[:N]) / (1 + (F / dark) ** 2); out[:, c] = np.fft.irfft(np.fft.rfft(y[:, c]) * H, N)
    return y + out / (out.std() + 1e-9) * (y.std() + 1e-9) * mix


def wind(c=420, gust=(.25, 1.), w=.9, n=5): return noise(peak(c, w)) * slow(n, *gust, 1.4) + .5 * noise(peak(c * 1.9, .5)) * slow(n + 3, 0, .8, 2.2) + .5 * noise(band(40, 180, .6)) * slow(3, .5, 1)
def drip(f): t = np.arange(int(.16 * SR)) / SR; return sweep(f * (1 + 1.1 * t / .16), np.exp(-t / .028) * np.minimum(1, t / .002))
def drips(n, lo=700, hi=1900): 
    y = np.zeros((N, 2))
    for _ in range(n): put(y, pan(drip(rng.uniform(lo, hi)) * rng.uniform(.25, 1), rng.uniform(-.8, .8)), rng.uniform(0, SEC))
    return y
def bird(kind):
    y = []
    for k in range(rng.integers(2, 6) if kind else rng.integers(1, 3)):
        d = rng.uniform(.05, .11) if kind else rng.uniform(.16, .3); t = np.arange(int(d * SR)) / SR; u = t / d; f0 = (rng.uniform(3300, 4300) if kind else 2500) * (1 + (rng.uniform(-.2, .28) * u if kind else .12 * np.sin(u * 9))); y += [sweep(f0, np.sin(np.pi * u) ** 1.5), np.zeros(int(rng.uniform(.03, .09) * SR))]
    return np.concatenate(y)
def birds(n):
    y = np.zeros((N, 2)); at = np.sort((np.arange(n) + rng.uniform(.1, .8, n)) * SEC / n)
    for a in at: put(y, pan(bird(rng.random() < .65) * rng.uniform(.3, 1), rng.uniform(-.9, .9)), a)
    return hall(y, .7, .7, 4500)
def swell(n, up=1.6, down=3.4):
    """よせては返す波の強さ"""
    y = np.zeros(N)
    for k in range(n):
        a = k * SEC / n + rng.uniform(-.4, .4); m = int((up + down) * 1.6 * SR); t = np.arange(m) / SR; e = np.where(t < up, (t / up) ** 2.2, np.exp(-(t - up) / down * 2.6)); i = (int(a * SR) + np.arange(m)) % N; np.maximum.at(y, i, e * rng.uniform(.7, 1))
    return y[:, None]
def clank(f=700, dec=.35): return tones([f, f * 1.51, f * 2.76, f * 4.1], dec, 1.4, [1, .7, .5, .3])


def make(k):
    if k == 'wind': return wind(360, (.2, 1.))
    if k == 'mill':
        y = wind(520, (.35, 1.), .8); q = np.zeros((N, 2))
        for i in range(8): t = np.arange(int(.7 * SR)) / SR; put(q, pan(sweep(210 + 40 * np.sin(t * 5) + 25 * (i % 2), np.sin(np.pi * t / .7) ** 2) * (1 + .6 * np.sign(np.sin(2 * np.pi * 34 * t))) * .22, .4), i * 2.5 + .3)
        return y + q * .5
    if k == 'sea': return noise(band(80, 700, .7)) * (.25 + swell(4)) + .55 * noise(band(900, 5200, .5)) * (.08 + swell(4) ** 1.6)
    if k == 'forest': return .5 * noise(band(1800, 6500, .4)) * slow(6, .15, 1, 1.8) + .35 * wind(300) + 3.2 * birds(9)
    if k == 'rain':
        y = noise(band(900, 8000, .55)) * slow(4, .75, 1) + .5 * noise(band(60, 260, .8)); q = np.zeros((N, 2))
        for a, g in ((5.2, 1.), (14.1, .55)): m = int(4.5 * SR); t = np.arange(m) / SR; put(q, noise(band(28, 130, .5), .3)[:m] * ((1 - np.exp(-t / .12)) * np.exp(-t / 1.3) * (1 + .5 * np.sin(t * 11)))[:, None] * g, a)
        return y + 2.2 * q
    if k == 'base': return .7 * wind(700, (.2, .9), .7) + sum(.35 / i * np.sin(2 * np.pi * 60 * i * T)[:, None] for i in (1, 2, 3)) * slow(2, .7, 1) + .3 * noise(band(2500, 7000, .3)) * slow(9, 0, 1, 5)
    if k == 'under':
        y = noise(band(30, 190, .9)) * slow(4, .5, 1); q = np.zeros((N, 2))
        for _ in range(9):
            a, p = rng.uniform(0, SEC), rng.uniform(-.8, .8)
            for i in range(rng.integers(3, 9)): put(q, pan(drip(rng.uniform(300, 800)) * rng.uniform(.2, .7), p), a + i * rng.uniform(.05, .12))
        return y + 1.1 * hall(q, .8, .5, 1200)
    if k == 'ice':
        y = .8 * noise(band(70, 600, .8)) * (.3 + swell(3, 2., 4.)) + .25 * wind(900, (.1, 1.), .5); q = np.zeros((N, 2))
        for a in (3.1, 9.7, 15.9): t = np.arange(int(1.3 * SR)) / SR; put(q, pan(sweep(150 + 60 * np.sin(t * 7 + a) - 30 * t, np.sin(np.pi * t / 1.3) ** 2) * (1 + np.sin(2 * np.pi * 27 * t)) * .5, np.sin(a)), a)
        return y + hall(q, 1.2, .6, 1500)
    if k == 'blizzard': return noise(peak(520, .7)) * slow(5, .4, 1, 1.2) + .8 * noise(peak(980, .16)) * slow(7, 0, 1, 2.) + .45 * noise(band(2500, 9000, .4)) * slow(5, .3, 1) + .5 * noise(band(40, 160, .6))
    if k == 'cave': return .55 * noise(band(35, 220, 1.)) * slow(3, .5, 1) + 1.5 * hall(drips(11), 1.9, 1., 3500)
    if k == 'night':
        y = .7 * noise(peak(1300, .6)) * slow(4, .1, 1, 1.5) + .5 * wind(300, (.2, .8))
        for f in (440, 659.3, 987.8): y = y + .16 * np.sin(2 * np.pi * round(f * SEC) / SEC * T)[:, None] * slow(3, 0, 1, 2.5)
        return y
    if k == 'forge':
        y = noise(band(60, 950, .6)) * (.7 + .3 * slow(40, 0, 1)); q = np.zeros((N, 2))
        for _ in range(70): m = int(rng.uniform(.004, .02) * SR); put(q, pan(rng.standard_normal(m) * np.exp(-np.arange(m) / m * 4) * rng.uniform(.1, .8), rng.uniform(-.7, .7)), rng.uniform(0, SEC))
        for _ in range(12): put(q, pan(drip(rng.uniform(120, 260)) * 1.6, rng.uniform(-.6, .6)), rng.uniform(0, SEC))
        put(q, pan(clank(520, .4) * .3, .7), 7.4); put(q, pan(clank(430, .5) * .22, -.7), 16.2); return y + hall(q, 1.1, .5, 2600)
    if k == 'crystal':
        y = .3 * noise(peak(1800, .7)) * slow(5, .1, 1, 1.5) + .3 * noise(band(40, 200, .8)); q = np.zeros((N, 2)); S = [1046.5, 1174.7, 1318.5, 1568, 1760, 2093]
        for i in range(12): f = S[rng.integers(6)] * rng.choice([1, 1, 2]); put(q, pan(tones([f, f * 2.76], .9, 3., [1, .25]) * rng.uniform(.1, .5), rng.uniform(-.9, .9)), (i + rng.uniform(0, .8)) * SEC / 12)
        return y + hall(q, 2., .8, 6000)
    if k == 'sky': return noise(peak(620, .8)) * slow(4, .25, 1, 1.4) + .4 * noise(peak(1500, .4)) * slow(6, 0, 1, 2.) + .4 * noise(band(50, 200, .6))
    if k == 'clock':
        y = .35 * noise(band(40, 200, .9)); q = np.zeros((N, 2))
        for i in range(SEC): put(q, pan(tones([1500, 2350, 3900] if i % 2 else [1180, 1900, 3200], .018, .2, [1, .6, .4]) + tones([190 if i % 2 else 165], .05, .2) * .8, -.25 if i % 2 else .25), i + .5)
        for i in range(SEC * 4): put(q, pan(rng.standard_normal(240) * np.exp(-np.arange(240) / 50) * .05, .6), i / 4 + .11)
        return y + 1.2 * hall(q, 1.6, .55, 3000)
    if k == 'factory':
        y = sum(.4 / i * np.sin(2 * np.pi * 50 * i * T)[:, None] for i in (1, 2, 4)) * slow(3, .7, 1) + .55 * noise(band(80, 1100, .6)); q = np.zeros((N, 2)); m = int(.5 * SR); t = np.arange(m) / SR
        for i in range(10): put(q, pan(sweep(90 * np.exp(-t * 6) + 45, np.exp(-t / .09)) * 1.3 + rng.standard_normal(m) * np.exp(-t / .03) * .12, -.3), i * 2); put(q, pan(rng.standard_normal(m) * np.sin(np.pi * t / .5) ** 2 * .1, .6), i * 2 + 1.1)
        put(q, pan(clank(610, .3) * .25, .8), 5.3); put(q, pan(clank(480, .4) * .2, -.8), 13.7); return y + hall(q, 1.3, .5, 2500)
    if k == 'hum': return sum(a * np.sin(2 * np.pi * f * T)[:, None] for f, a in ((55, .5), (110, .3), (164.8, .15), (220.3, .08))) * slow(3, .6, 1) + .45 * noise(peak(900, .8)) * slow(4, .2, 1)
    if k == 'moon':
        y = sum(a * np.sin(2 * np.pi * round(f * SEC) / SEC * T)[:, None] * slow(3, .3, 1) for f, a in ((55, .6), (82.4, .4), (110, .2))) + .3 * noise(peak(2200, .6)) * slow(4, 0, 1, 2.); q = np.zeros((N, 2))
        for a, f in ((2.2, 1760), (6.8, 1318.5), (11.5, 2093), (16.4, 1568)): put(q, pan(tones([f, f * 2.01], 1.2, 3.5, [1, .2]) * .3, np.sin(a * 3)), a)
        return y + hall(q, 2.4, 1., 5000)
    if k == 'garden': return .5 * noise(band(700, 3600, .4)) * slow(14, .5, 1) + .9 * hall(drips(60, 500, 1500), .6, .4, 4000) + .25 * noise(band(50, 200, .8))
    if k == 'town': return .4 * wind(330, (.2, .8)) + 1.2 * birds(7) + .12 * noise(band(300, 1400, .6)) * slow(12, .4, 1)
    raise SystemExit(k)


NAMES = ['wind', 'mill', 'sea', 'forest', 'rain', 'base', 'under', 'ice', 'blizzard', 'cave', 'night', 'forge', 'crystal', 'sky', 'clock', 'factory', 'hum', 'moon', 'garden', 'town']


def loud(x):
    r = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-af', 'ebur128', '-f', 'null', '-'], input=x.astype(np.float32).tobytes(), capture_output=True).stderr.decode(); return float(r.rsplit('I:', 1)[1].split()[0])


if __name__ == '__main__':
    OUT.mkdir(exist_ok=True)
    for k in sys.argv[1:] or NAMES:
        rng = np.random.default_rng(sum(map(ord, k)) * 31 + 7); y = make(k); y = y / y.std() * .05; y = np.tanh(y / .5) * .5; y *= 10 ** ((LUFS - loud(y)) / 20); pk = np.abs(y).max(); y *= min(1, .9 / pk)
        z = np.concatenate([y[-2400:], y, y[:4800]])   # 前後に続きを足して、つなぎ目がずれても途切れないようにする。くり返しは .05 秒から SEC 秒ぶん
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-c:a', 'libopus', '-b:a', '48k', '-vbr', 'on', '-map_metadata', '-1', str(OUT / f'{k}.ogg')], input=z.astype(np.float32).tobytes(), check=True); print(f'{k:9} 山 {pk:.2f}  {(OUT / (k + ".ogg")).stat().st_size // 1024}KB', flush=True)
