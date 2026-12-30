// 効果音。SEF にある音は、先に作っておいた音（tools/se/make_se.py）、ない音と、まだ読みこめていない音は、WebAudioで合成する
//   1つの音を、低い打撃・材質の響き・破片に分けて重ねる。出口に音割れ止め（コンプレッサー）を置き、同時に鳴らす数に上限を付ける
let AC = null;
const SEF = {};   // tools/build.py が assets/se.json の中身を入れる。file=音を1本につないだファイル、at=音の名前: [[はじまり, 長さ], …]
const SB = { bus: null, out: null, buf: null, n: 0, max: 40, vp: 1, vg: 1, last: {}, pick: {}, smp: undefined, cut: {}, cutQ: [] };   // n=いま鳴っている音の数、vp・vg=続けて鳴らすときの高さと強さのゆらぎ
// 音量は0〜5。前からの入切（true・false）は、4と0として読む。4が前と同じ大きさ
const VOL = [0, .25, .5, .75, 1, 1.35], volOf = k => { const v = S.opt[k]; return v === true ? 4 : v === false || v == null ? 0 : Math.max(0, Math.min(5, v | 0)); };
function audioOn() { if (!AC) try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { /* 無音 */ } if (AC && AC.state === 'suspended' && !document.hidden) AC.resume().catch(() => {}); seLoad(); }
// 音楽と効果音の共通の出口
function soundOut() {
  if (SB.out) return SB.out; const q = AC.createDynamicsCompressor(), pre = SB.out = AC.createGain(); pre.gain.value = .78; pre.connect(q);   // コンプレッサーは全体を少し持ち上げるので、入口で下げておく
  q.threshold.value = -14; q.knee.value = 10; q.ratio.value = 8; q.attack.value = .003; q.release.value = .16; q.connect(AC.destination);
  SB.bus = AC.createGain(); SB.bus.connect(pre); const n = AC.sampleRate | 0; SB.buf = AC.createBuffer(1, n, AC.sampleRate); const d = SB.buf.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; return pre;
}
// 先に作っておいた音。はじめて音を出せるようになったときに、1回だけ読む
// 必殺の専用音は、ロボごとのファイル。その戦いで使う分だけ読み、新しい CUT_KEEP 本だけを残す
const CUT_KEEP = 4;
function cutLoad(ser) {
  const f = SEF.cut && SEF.cut[ser]; if (!f || ser in SB.cut || !AC || !OPEN.se || location.protocol === 'file:') return; SB.cut[ser] = null; const q = SB.cutQ; q.push(ser); if (q.length > CUT_KEEP) delete SB.cut[q.shift()];
  const drop = () => { if (!SB.cut[ser]) { delete SB.cut[ser]; const i = q.indexOf(ser); if (i >= 0) q.splice(i, 1); } };
  fetch(f).then(r => { if (!r.ok) throw r.status; return r.arrayBuffer(); }).then(b => AC.decodeAudioData(b)).then(b => { if (ser in SB.cut) SB.cut[ser] = b; }).catch(() => setTimeout(drop, 30000));
}
function seLoad() { if (SB.smp !== undefined || !AC || !OPEN.se || !SEF.file || location.protocol === 'file:') return; SB.smp = null; fetch(SEF.file).then(r => { if (!r.ok) throw r.status; return r.arrayBuffer(); }).then(b => AC.decodeAudioData(b)).then(b => { SB.smp = b; }).catch(() => { setTimeout(() => { SB.smp = undefined; }, 30000); }); }
// 鳴らせたら true。何種類かある音は、前とちがうものを選ぶ
const SE_AMP = .36;
function sample(k, vol = 1) {
  const a = SEF.at && SEF.at[k]; if (!OPEN.se || !SB.smp || !a) return false; if (!seOn()) return true;
  soundOut(); SB.bus.gain.value = VOL[volOf('se')]; let i = Math.floor(Math.random() * a.length); if (a.length > 1 && i === SB.pick[k]) i = (i + 1) % a.length; SB.pick[k] = i;
  const s = AC.createBufferSource(), g = AC.createGain(); s.buffer = SB.smp; s.playbackRate.value = SB.vp; g.gain.value = SE_AMP * vol * SB.vg; s.connect(g).connect(SB.bus); SB.n++; s.onended = () => { SB.n--; g.disconnect(); }; s.start(AC.currentTime, ...a[i]); return true;
}
const seOn = () => AC && AC.state === 'running' && volOf('se') > 0 && SB.n < SB.max;
function seNode(src, last, len, vol, at, atk = 0) {
  soundOut(); SB.bus.gain.value = VOL[volOf('se')]; const t = AC.currentTime + at, g = AC.createGain(), v = Math.max(.0002, vol * SB.vg); if (atk) { g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + atk); } else g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + len);
  last.connect(g).connect(SB.bus); SB.n++; src.onended = () => { SB.n--; g.disconnect(); }; return t;
}
// 音程のある音
function tone(f, to, len, type = 'square', vol = .06, at = 0, atk = 0) { if (!seOn()) return; const o = AC.createOscillator(), t = seNode(o, o, len, vol, at, atk); o.type = type; o.frequency.setValueAtTime(f * SB.vp, t); if (to !== f) o.frequency.exponentialRampToValueAtTime(Math.max(20, to * SB.vp), t + len); o.start(t); o.stop(t + len); }
// ざらざらした音。kind は通す高さ（lowpass・bandpass・highpass）
function noise(len, freq, vol = .16, at = 0, kind = 'lowpass', q = .8) { if (!seOn()) return; soundOut(); const s = AC.createBufferSource(), f = AC.createBiquadFilter(); s.buffer = SB.buf; s.connect(f); f.type = kind; f.frequency.value = freq * SB.vp; f.Q.value = q; const t = seNode(s, f, len, vol, at); s.start(t, Math.random() * Math.max(0, .95 - len), len + .02); }
// 金属の余韻：きれいに割り切れない高さの音を重ねる
function chime(f, len, vol, at = 0, set = [1, 2.76, 5.4]) { set.forEach((r, i) => tone(f * r, f * r * .995, len / (1 + i * .7), 'sine', vol / (1 + i * .8), at)); }
const thump = (f, len, vol, at = 0) => tone(f, f * .36, len, 'sine', vol, at);
// 飛び散る破片
function shards(n, freq, vol, spread = .3) { for (let i = 0; i < n; i++) noise(.025 + Math.random() * .03, freq * (.7 + Math.random() * .8), vol * (1 - i / n * .6), .03 + Math.random() * spread, 'bandpass', 5); }
// ---- 材質。当たったパーツの系列で、響きを変える
const MAT_SE = {
  iron: { f: 130, n: [.08, 2600], ring: [410, .26, .05], bits: 3400 }, ice: { f: 150, n: [.07, 7000], ring: [1760, .34, .035], bits: 6800 }, wood: { f: 190, n: [.05, 1300], ring: [330, .07, .09], bits: 1500 },
  stone: { f: 92, n: [.16, 800], ring: null, bits: 1000 }, cloth: { f: 110, n: [.12, 1000], ring: null, bits: 2200 },
};
const MAT_BY = { ice: [7, 8, 9, 14, 32], wood: [3, 12, 16, 20, 29, 37, 50], stone: [11, 13, 15, 38], cloth: [17, 21, 24, 25, 26, 27, 40, 47, 53] }, matOf = n => Object.keys(MAT_BY).find(k => MAT_BY[k].includes(+n)) || 'iron';
// 続けて鳴らすとき、機械のくり返しに聞こえないよう、高さと強さを少し変える
function vary(k, fn, w = .1) { if (!AC) return; const t = AC.currentTime, gap = t - (SB.last[k] ?? -9); if (gap < .02) return; SB.last[k] = t; SB.vp = 1 + (Math.random() - .5) * w; SB.vg = gap < .16 ? .6 : .88 + Math.random() * .2; fn(); SB.vp = SB.vg = 1; }
const SE = {
  ready() { if (sample('ready')) return; tone(660, 660, .07, 'triangle', .09); tone(990, 990, .12, 'triangle', .09, .07); }, tap() { if (sample('tap')) return; tone(420, 520, .05, 'triangle', .07); },
  hit(mat = 'iron', big) { vary('hit', () => { if (sample('hit_' + (MAT_SE[mat] ? mat : 'iron'))) return; const m = MAT_SE[mat] || MAT_SE.iron; thump(m.f, .15, .3); noise(m.n[0], m.n[1], .2); if (m.ring) chime(m.ring[0], m.ring[1], m.ring[2]); if (big) shards(3, m.bits, .08, .12); }); },
  big(mat = 'iron') { vary('big', () => { if (sample('big_' + (MAT_SE[mat] ? mat : 'iron'))) return; const m = MAT_SE[mat] || MAT_SE.iron; thump(78, .55, .5); tone(110, 32, .42, 'sawtooth', .08); noise(.42, 800, .32); noise(.05, 6000, .16, 0, 'highpass'); chime(m.ring ? m.ring[0] * .55 : 150, .55, .05, .02); shards(6, m.bits, .09, .32); }); },
  miss() { vary('miss', () => { if (sample('miss')) return; noise(.16, 1500, .12, 0, 'bandpass', 1.4); tone(620, 300, .13, 'sine', .035); }); },
  guard() { vary('guard', () => { if (sample('guard')) return; thump(150, .16, .28); chime(640, .5, .075, 0, [1, 1.51, 2.9, 4.2]); noise(.05, 5000, .1, 0, 'highpass'); }); },
  just() { if (sample('just')) return; thump(190, .2, .34); noise(.04, 7500, .16, 0, 'highpass'); chime(1180, .9, .075, 0, [1, 1.5, 2.01, 3.02]); tone(1568, 2349, .2, 'triangle', .06, .05); },   // ぴったりガード
  chain() { vary('chain', () => { if (sample('chain')) return; for (let i = 0; i < 3; i++) noise(.025, 3800, .12, i * .05, 'bandpass', 6); chime(520, .12, .03); }); }, stomp() { vary('stomp', () => { if (sample('stomp')) return; thump(84, .32, .46); noise(.2, 700, .2); }); },
  wake() { if (sample('wake')) return; tone(196, 392, .7, 'sine', .07, 0, .3); chime(784, .9, .04, .35); }, rage() { if (sample('rage')) return; tone(92, 58, .55, 'sawtooth', .07); noise(.5, 900, .16, .04, 'bandpass', 1.4); thump(70, .5, .4); },
  brk(mat = 'iron') { vary('brk', () => { if (sample('brk_' + (MAT_SE[mat] ? mat : 'iron'))) return; const m = MAT_SE[mat] || MAT_SE.iron; noise(.05, 7000, .3, 0, 'highpass'); thump(105, .4, .46); noise(.34, m.n[1] * .8, .26, .02); tone(360, 52, .32, 'sawtooth', .06); if (m.ring) { chime(m.ring[0] * 1.5, .5, .05, .04); chime(m.ring[0] * .9, .6, .04, .15); } shards(9, m.bits, .13, .5); }); },
  dash() { vary('dash', () => sample('dash') || noise(.14, 1900, .1, 0, 'bandpass', .9)); }, shot() { vary('shot', () => { if (sample('shot')) return; noise(.05, 5200, .2); thump(170, .12, .26); noise(.18, 1100, .07, .03); }); }, beam() { vary('beam', () => { if (sample('beam')) return; tone(1500, 460, .24, 'sawtooth', .04); tone(760, 1560, .18, 'triangle', .06); tone(190, 120, .24, 'sine', .12); }); },
  zap() { vary('zap', () => { if (sample('zap')) return; for (let i = 0; i < 4; i++) tone(900 + Math.random() * 1400, 200, .05, 'sawtooth', .045, i * .035); noise(.16, 5200, .08, 0, 'highpass'); }); }, grind() { vary('grind', () => { if (sample('grind')) return; for (let i = 0; i < 5; i++) { tone(150 + i % 2 * 50, 130, .045, 'sawtooth', .05, i * .035); noise(.03, 3600, .07, i * .035, 'bandpass', 2); } }); },
  warn() { if (sample('warn')) return; tone(330, 330, .12, 'square', .05); tone(330, 330, .12, 'square', .05, .2); tone(82, 82, .34, 'sine', .14); },
  // 装着：ラチェットが回って、がちっとはまる
  equip() { if (sample('equip')) return; for (let i = 0; i < 3; i++) noise(.02, 3600, .13, i * .045, 'bandpass', 4); thump(170, .14, .3, .15); chime(520, .3, .05, .15); noise(.05, 3000, .14, .15); },
  up() { if (sample('up')) return; [523, 659, 784, 1047].forEach((f, i) => { tone(f, f, .16, 'triangle', .085, i * .07); tone(f * 2, f * 2, .1, 'sine', .025, i * .07); }); }, win(ch, boss) { if (boss && winPlay(ch)) return; fanfare(FANFARE[ch] || FANFARE[1]); },
  // ボスの前ぶれ：静かになったところへ、低い音がだんだん大きくなる
  omen(sec = 1.5) { tone(49, 61, sec, 'triangle', .2, 0, sec * .82); tone(73.4, 92, sec, 'sine', .11, 0, sec * .85); thump(62, .7, .42, sec - .06); },
  lose() { if (sample('lose')) return; [330, 277, 220].forEach((f, i) => tone(f, f * .9, .3, 'triangle', .09, i * .2)); },
  // 必殺の全画面の絵の専用音（tools/se/make_special.py。系列ごと）。鳴らせたら true
  special(ser) {
    const b = SB.cut[ser]; if (!OPEN.se || !b) { cutLoad(ser); return false; } if (!seOn()) return true;
    soundOut(); SB.bus.gain.value = VOL[volOf('se')]; const s = AC.createBufferSource(), g = AC.createGain(); s.buffer = b; g.gain.value = SE_AMP; s.connect(g).connect(SB.bus); SB.n++; s.onended = () => { SB.n--; g.disconnect(); }; s.start(AC.currentTime); return true;
  },
  // 必殺：息を吸うように高くなって、はじける
  cut() { if (sample('cut')) return; noise(.36, 1800, .1, 0, 'bandpass', 1.2); tone(140, 620, .34, 'sawtooth', .045, 0, .2); thump(96, .4, .4, .34); chime(740, .6, .05, .34); },
  grab() { vary('grab', () => { if (sample('grab')) return; noise(.03, 4200, .18, 0, 'bandpass', 3); thump(180, .13, .34); chime(988, .4, .06, .02); tone(1318, 1318, .14, 'triangle', .06, .05); }); },   // うばってつかむ
  // ぬいつける：糸がすべる音が3回、最後にきゅっと締まる
  sew() { if (sample('sew')) return; for (let i = 0; i < 3; i++) { noise(.07, 2600 + i * 700, .07, .28 + i * .11, 'bandpass', 5); tone(880 + i * 170, 1180 + i * 170, .06, 'triangle', .035, .29 + i * .11); } thump(170, .14, .3, .68); chime(784, .4, .06, .69); noise(.04, 3200, .12, .68); },
  drop() { if (sample('drop')) return; thump(120, .2, .34); noise(.08, 2400, .16); chime(460, .3, .05); [880, 1175, 1568].forEach((f, i) => tone(f, f, .16, 'sine', .05, .16 + i * .06)); },
  // ガチャ：ハンドル（ラチェット）、転がるカプセル、割れる音（s=銀 b=青 g=金）、ログインボーナス
  crank() { if (sample('crank')) return; for (let i = 0; i < 9; i++) { noise(.025, 2300 + i % 3 * 500, .15, i * .085, 'bandpass', 4); tone(150 + i * 6, 120, .04, 'square', .03, i * .085); } }, roll(n = 1) { for (let i = 0; i < Math.min(12, 5 + n); i++) { const t = i * .07 * (1 + i * .04); thump(260 - i * 9 + Math.random() * 40, .06, .16 - i * .008, t); noise(.03, 1900, .07, t, 'bandpass', 3); } },
  pop(c = 's') { if (sample('pop_' + c)) return; noise(.05, 5200, .24, 0, 'highpass'); thump(210, .12, .3); const a = { s: [659, 784], b: [659, 880, 1109, 1319], g: [523, 659, 784, 1047, 1319, 1568] }[c] || [659]; a.forEach((f, i) => { tone(f, f, .22 + (c === 'g' ? .2 : 0), 'triangle', .07, .08 + i * .065); if (c !== 's') chime(f * 2, .4, .018, .08 + i * .065, [1, 2.76]); }); if (c === 'g') { thump(65, .7, .36, .06); shards(10, 7600, .05, .8); } },
  login() { [784, 988, 1175, 1568].forEach((f, i) => chime(f, .5, .05, i * .09, [1, 2.01, 3.9])); },
  cry(n, mood) { cry(n, mood); },
  // 歩く音。leg＝脚の種類（foot 足・tread 車輪やキャタピラ・hover 浮く・boat 船）、land＝地形、cold＝雪や氷の上
  step(leg = 'foot', land = '平地', cold = false) { vary('step', () => {
    // 脚の音に、地面の音を重ねる。平地は、足だけに付ける
    if (sample(leg === 'boat' ? 'ground_water' : 'leg_' + leg)) { const g = leg === 'boat' ? '' : land === '水辺' ? 'water' : cold ? 'cold' : land === '悪路' ? 'rough' : land === '平地' && leg === 'foot' ? 'flat' : ''; if (g) sample('ground_' + g); return; }
    if (leg === 'hover') { tone(120, 150, .22, 'sine', .05, 0, .08); noise(.2, 900, .03, 0, 'bandpass', 1.5); } else if (leg === 'tread') { for (let i = 0; i < 3; i++) noise(.03, 1500 + i % 2 * 700, .07, i * .06, 'bandpass', 4); thump(74, .16, .1); } else if (leg !== 'boat') thump(land === '空中' ? 150 : 104, .09, .17);
    if (land === '水辺' || leg === 'boat') { noise(.13, 1300, .08, .01, 'bandpass', 1.1); tone(420, 700, .06, 'sine', .025, .05); } else if (cold) { noise(.09, 5200, .055, .01, 'highpass'); noise(.05, 2400, .06, .03, 'bandpass', 3); } else if (land === '悪路') shards(2, 1700, .05, .06); else if (land === '平地' && leg === 'foot') noise(.04, 900, .06);
  }, .16); },
};
// ---- 勝ったときの短い曲。章ごとに、節と音色が変わる。[長さの単位（秒）, 音色, [音（半音。C4から）, 長さ]…]
const FANFARE = {
  1: [.12, 'square', [12, 1], [12, 1], [19, 1], [24, 3]],                                        // 明るいラッパ
  2: [.13, 'triangle', [9, 1], [12, 1], [16, 1], [14, 1], [21, 4]],                                // 氷の国。鐘のように
  3: [.11, 'sawtooth', [7, 1], [10, 1], [14, 2], [12, 1], [19, 4]],                                // 地の底。力強く
  4: [.12, 'square', [5, 1], [9, 1], [12, 1], [17, 1], [16, 1], [21, 1], [24, 4]],                    // 空へ。長くのぼる
  5: [.15, 'triangle', [16, 1], [23, 1], [21, 1], [19, 1], [28, 4]],                               // 月。オルゴール
};
function fanfare([u, wave, ...a]) { let t = 0; const v = wave === 'triangle' ? .095 : wave === 'sawtooth' ? .04 : .045; a.forEach(([n, l], i) => { const f = 261.6 * 2 ** (n / 12), len = u * l * (i === a.length - 1 ? 1.5 : 1.15); tone(f, f, len, wave, v, t); tone(f / 2, f / 2, len, 'triangle', .07, t); if (i === a.length - 1) { tone(f * .749, f * .749, len, 'triangle', .05, t); chime(f * 2, .8, .025, t, [1, 2.01]); thump(80, .3, .25, t); } t += u * l; }); }
// ---- ロボの短い鳴き声。あたまの系列ごとに [型, 高さ]。h=汽笛 b=鐘 c=電子音 g=うなり w=口笛 r=歯車 p=ぽこん
const CRY = { 0: 'c5', 1: 'g3', 2: 'h4', 3: 'g4', 4: 'c4', 5: 'h5', 6: 'g2', 7: 'h3', 8: 'g3', 9: 'b8', 10: 'c7', 11: 'h5', 12: 'p5', 13: 'g2', 14: 'b9', 15: 'g1', 16: 'w5', 17: 'h7', 18: 'b4', 19: 'b6', 20: 'c5', 21: 'w6', 22: 'w8', 23: 'h2', 24: 'b7', 25: 'b5', 26: 'b6', 27: 'w7', 28: 'g2', 29: 'w7', 30: 'c8', 31: 'p3', 32: 'w8', 33: 'b3', 34: 'b8', 35: 'b7', 36: 'p2', 37: 'w4', 38: 'g3', 39: 'r6', 40: 'h7', 41: 'p6', 42: 'b8', 43: 'c6', 44: 'h1', 45: 'w8', 46: 'h3', 47: 'h4', 48: 'c6', 49: 'p5', 50: 'r4', 51: 'p3', 52: 'g1', 53: 'w6' };
// 気分：atk＝攻撃（短い気合い） hurt＝いたい pinch＝ピンチ joy＝勝った。何もなければ、ふつうの鳴き声
const MOOD = { atk: [1.18, .55], hurt: [.8, .7], pinch: [.66, .8], joy: [1.3, .8] };
function cry(n, mood) {
  const c = CRY[n]; if (!c) return; const f = 130 * 2 ** (c[1] / 4), k = c[0];
  const m = MOOD[mood]; vary('cry', () => { if (m) { SB.vp *= m[0]; SB.vg *= m[1]; }
    const base = c[1] > 5 ? 7 : 3, vp = SB.vp; SB.vp *= 2 ** ((c[1] - base) / 4); const done = sample(`cry_${k}${base}`); SB.vp = vp;   // 高さは、近いほうの音を速めたり遅くしたりして合わせる
    if (done) { /* 先に作った声で鳴らした */ } else if (k === 'h') for (const [r, at] of [[1, 0], [1.26, .02]]) { tone(f * r, f * r * 1.02, .34, 'sawtooth', .028, at, .05); tone(f * r, f * r, .34, 'triangle', .06, at, .05); }
    else if (k === 'b') { chime(f * 2, .6, .08); chime(f * 3, .5, .045, .12); } else if (k === 'c') [1, 1.5, 1.25].forEach((r, i) => tone(f * 2 * r, f * 2.2 * r, .07, 'square', .035, i * .085));
    else if (k === 'g') { tone(f * .8, f * .5, .36, 'sawtooth', .07, 0, .06); tone(f * .81, f * .52, .36, 'square', .03, 0, .06); noise(.3, f * 4, .07); } else if (k === 'w') { tone(f * 3, f * 4.4, .14, 'sine', .07, 0, .02); tone(f * 4, f * 3, .16, 'sine', .06, .16, .02); }
    else if (k === 'r') for (let i = 0; i < 5; i++) { tone(f * 2, f * 1.8, .03, 'square', .035, i * .05); noise(.02, 3000, .08, i * .05, 'bandpass', 4); } else { tone(f * 1.2, f * 3, .09, 'sine', .13); tone(f * 1.6, f * 3.6, .08, 'sine', .09, .13); }
    if (mood === 'joy') { tone(f * 3, f * 3, .09, 'triangle', .05, .3); tone(f * 4, f * 4, .16, 'triangle', .05, .4); } else if (mood === 'pinch') tone(f * 2, f * 1.2, .3, 'triangle', .06, .24);
  }, .04);
}
