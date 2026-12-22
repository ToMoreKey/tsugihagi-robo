// 効果音（WebAudioで合成。音声ファイルは使わない）
let AC = null;
function audioOn() { if (!AC) try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { /* 無音 */ } if (AC && AC.state === 'suspended') AC.resume().catch(() => {}); }
function tone(f, to, len, type = 'square', vol = .06, at = 0) { if (!AC || !S.opt.se) return; const t = AC.currentTime + at, o = AC.createOscillator(), g = AC.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + len); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + len); o.connect(g).connect(AC.destination); o.start(t); o.stop(t + len); }
function noise(len, freq, vol = .16) { if (!AC || !S.opt.se) return; const n = AC.sampleRate * len | 0, b = AC.createBuffer(1, n, AC.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2; const s = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain(); s.buffer = b; f.type = 'lowpass'; f.frequency.value = freq; g.gain.value = vol; s.connect(f).connect(g).connect(AC.destination); s.start(); }
const SE = {
  ready() { tone(660, 660, .07, 'triangle', .09); tone(990, 990, .12, 'triangle', .09, .07); }, tap() { tone(420, 520, .05, 'triangle', .07); },
  hit() { noise(.14, 1800); tone(180, 70, .12); }, big() { noise(.4, 900, .3); tone(110, 35, .4, 'sawtooth', .12); }, miss() { tone(500, 260, .1, 'sine', .05); },
  guard() { tone(900, 700, .12, 'triangle', .1); }, brk() { noise(.35, 3000, .28); tone(320, 50, .35, 'sawtooth', .1); tone(1200, 300, .2, 'square', .04, .05); },
  dash() { noise(.12, 2600, .07); }, shot() { noise(.08, 5000, .16); tone(300, 90, .1, 'square', .06); }, beam() { tone(1500, 500, .2, 'sawtooth', .05); tone(760, 1500, .16, 'triangle', .06); }, zap() { for (let i = 0; i < 4; i++) tone(900 + Math.random() * 1400, 200, .05, 'sawtooth', .05, i * .035); }, grind() { for (let i = 0; i < 5; i++) tone(150 + i % 2 * 50, 130, .045, 'sawtooth', .06, i * .035); },
  warn() { tone(330, 330, .12, 'square', .05); tone(330, 330, .12, 'square', .05, .2); }, equip() { noise(.08, 4000); tone(240, 160, .1, 'square', .07, .03); },
  up() { [523, 659, 784, 1047].forEach((f, i) => tone(f, f, .14, 'triangle', .09, i * .07)); }, win() { [523, 523, 784, 1047].forEach((f, i) => tone(f, f, .2, 'square', .05, i * .12)); }, lose() { [330, 277, 220].forEach((f, i) => tone(f, f * .9, .3, 'triangle', .09, i * .2)); },
};
