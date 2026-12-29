// 戦闘の手ごたえ。見た目と音だけで、強さ・行動順・待ち時間は変えない
// ---- 傷。耐久が減った部位の絵に、すす・ひび・欠けを重ねる。段階は 1＝残り60%以下、2＝30%以下。絵は 28_art.js の tinted に「~段階」で渡す
const WOUND = [.6, .3], woundLv = v => v <= 0 ? 0 : v <= WOUND[1] ? 2 : v <= WOUND[0] ? 1 : 0;
const wounded = (col, v) => { const n = woundLv(v); return lit(n ? (col || '') + '~' + n : col || null); };
// tint は、部位ごとの色（なければ null）。hp と max から、いまの傷を付けて返す
const woundTint = (tint, hp, max) => Object.fromEntries(SLOTS.map(s => [s, wounded(tint && tint[s], (hp[s] ?? 1) / (max[s] || 1))]));
const hurtOf = (hp, max) => Object.fromEntries(SLOTS.map(s => [s, woundLv((hp[s] ?? 1) / (max[s] || 1))]));
function wound(g, im, id, lv) {
  const w = im.width, h = im.height, a = ART[id], fr = a && a[5] ? a[5] + (a[8] || 0) : 1, fw = w / fr, mob = id.startsWith('mob'), u = (a ? fw / a[3] : 1) * (mob ? .55 : 1), n = +id.split('_')[1], f = /^head/.test(id) && FACE[n], seed = [...id].reduce((s, c) => (s * 31 + c.charCodeAt(0)) % 9973, 7), r = i => Math.abs(Math.sin(seed + i * 78.233) * 43758.5453) % 1, m = document.createElement('canvas'); m.width = w; m.height = h; const c = m.getContext('2d');
  for (let k = 0; k < fr; k++) {
    c.save(); c.beginPath(); c.rect(k * fw, 0, fw, h); c.clip(); c.translate(k * fw, 0);
    for (let i = 0; i < 5 + lv * 5; i++) { const x = r(i) * fw, y = r(i + 40) * h, q = u * (7 + r(i + 80) * 11), t = c.createRadialGradient(x, y, 0, x, y, q); t.addColorStop(0, `rgba(24,20,22,${.5 + lv * .16})`); t.addColorStop(.55, 'rgba(30,24,24,.34)'); t.addColorStop(1, 'rgba(30,24,24,0)'); c.fillStyle = t; c.fillRect(x - q, y - q, q * 2, q * 2); }
    c.lineCap = 'round'; c.lineJoin = 'round'; for (let i = 0; i < (mob ? lv + 1 : 2 + lv * 3); i++) {   // ひび。暗い線のわきに、明るい線を添えて、へこんで見せる
      const P = [[(.12 + r(i + 120) * .76) * fw, (.1 + r(i + 160) * .8) * h]]; let d = r(i + 200) * 6.3; for (let j = 0; j < 3 + lv; j++) { d += (r(i * 9 + j + 240) - .5) * 2; const q = P[P.length - 1], l = u * (4 + r(i * 7 + j + 300) * 6); P.push([q[0] + Math.cos(d) * l, q[1] + Math.sin(d) * l]); }
      for (const [col, lw, o] of [['rgba(255,240,220,.6)', .9, 1.2], ['rgba(20,16,20,.95)', 1.7, 0]]) { c.strokeStyle = col; c.lineWidth = u * lw; c.beginPath(); P.forEach(([x, y], j) => c[j ? 'lineTo' : 'moveTo'](x + o * u, y + o * u)); c.stroke(); }
    }
    if (f) { c.globalCompositeOperation = 'destination-out'; c.translate((f[0] - a[1]) * u, (f[1] - a[2]) * u); c.scale(f[2] * u, f[3] * u); const t = c.createRadialGradient(0, 0, 0, 0, 0, 1.15); t.addColorStop(0, '#000'); t.addColorStop(.85, '#000'); t.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = t; c.fillRect(-1.2, -1.2, 2.4, 2.4); }   // 顔は汚さない
    c.restore();
  }
  g.globalCompositeOperation = 'source-atop'; g.drawImage(m, 0, 0); g.globalCompositeOperation = 'source-over';
}
// ひどく傷ついた部位から、ときどき火花と煙。c は部位の関節が原点
function woundFx(c, t, k) {
  if (CALM) return; for (let i = 0; i < 2; i++) { const q = (t * .55 + i / 2 + k * .23) % 1; cc(c, 4 + Math.sin(k * 5 + i) * 7 - q * 9, 6 - q * 30, 2.5 + q * 7, `rgba(66,64,70,${.34 * (1 - q)})`, null); }
  const n = Math.floor(t * 9 + k * 3); if (nHash(n, k + 2) > .2) return; c.strokeStyle = '#ffe27a'; c.lineWidth = 1.8; c.beginPath(); for (let i = 0; i < 3; i++) { const a = nHash(n, i + 9) * 6.3, x = nHash(n, 4) * 14 - 7, y = nHash(n, 5) * 14; c.moveTo(x + Math.cos(a) * 3, y + Math.sin(a) * 3); c.lineTo(x + Math.cos(a) * 11, y + Math.sin(a) * 11); } c.stroke();
}
// ---- 止める・スロー。stop＝ほとんど止める秒、slow＝ゆっくりにする秒。AUTO と×2では短くする
const FEEL = { crit: .1, broke: .16, end: .24, slow: .62, slowK: .28, just: .7, zoom: .22 };
const brisk = () => isAuto() || S.opt.speed > 1 ? .5 : 1;
function freeze(sec) { if (CALM) return; V.frz = Math.max(V.frz || 0, sec * brisk()); V.frzW = .08; }   // 白い光が引いてから止める
// 時間の進み方を返す。dt は、×2 をかける前の秒
function feelTime(raw, dt) {
  if (CALM) return dt; if (V.frzW > 0) { V.frzW -= raw; return dt; } if (V.frz > 0) { V.frz -= raw; return dt * .02; } if (V.slowT > 0) { V.slowT -= raw; return dt * FEEL.slowK; } return dt;
}
// 強い一撃に、まわりから集まる線。0.2秒
function rays(x, y, col, r0 = 70, dur = .22) {
  if (CALM) return; const s = Math.random() * 99, far = Math.max(W, H); FX.add(dur, (c, k) => { c.globalAlpha = .75 * (1 - k); c.fillStyle = col; for (let i = 0; i < 26; i++) { const a = (i + nHash(i, 3 + s) * .8) / 26 * 6.2832, r = r0 * (1.1 + nHash(i, 5 + s) * .9) + k * 40, w = .012 + nHash(i, 7 + s) * .022; c.beginPath(); c.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r); c.lineTo(x + Math.cos(a - w) * far, y + Math.sin(a - w) * far); c.lineTo(x + Math.cos(a + w) * far, y + Math.sin(a + w) * far); c.fill(); } });
}
// ボスへのとどめ。止めてから、ゆっくり寄って見せる
function lastBlow(x, y) { if (CALM) return; freeze(FEEL.end); V.frzW = .17; V.slowT = FEEL.slow * brisk(); V.focus = { t: 0, dur: .17 + V.slowT + FEEL.end * brisk(), x, y }; rays(x, y, 'rgba(255,246,214,.9)', 90, .5); }
// とどめの寄り。0〜1で返す
const focusK = () => { const q = V.focus; if (!q) return 0; const k = q.t / q.dur; if (k >= 1.35) { V.focus = null; return 0; } return k < .25 ? ease(k / .25) : k < 1 ? 1 : 1 - ease((k - 1) / .35); };
function focusBars(c, k) { if (k <= 0) return; const h = (tall ? 58 : 30) * k; c.fillStyle = '#0b0f16'; c.fillRect(0, 0, W, h); c.fillRect(0, H - h, W, h); }
// ---- ぴったりガード。大技が当たる直前（0.7秒以内）にガードしたとき。音と光だけで、へらすダメージは同じ
const justSec = () => FEEL.just + (msMax('ガード') ? MASTER.just : 0);   // ぴったりガードの間。熟練Lv10で少し長い
const isJust = e => e.big && e.guard && V.gAt != null && B.time - V.gAt <= justSec();
function justFx() { luluCall('just'); const x = MEPOS[0] + 46, y = MEPOS[1] - 88 * MEPOS[2]; SE.just(); buzz([20, 30, 40]); freeze(.14); rays(x, y, 'rgba(180,232,255,.9)', 84); FX.ring(x, y, '#fff3b0', 150); FX.ring(x, y, '#aee4ff', 105, .07); FX.flash(x, y, 110, '190,232,255', .3); spark(x, y, 22, '#d8f3ff', 340); meLabel(135, 116, 'ぴったり！', '#ffe27a', 27); }
