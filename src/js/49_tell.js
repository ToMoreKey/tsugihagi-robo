// 大技の予告。力をためている間、ボスの技に合った動きと光を出し、当たる時を輪で見せる。見た目だけで、強さと待ち時間は変えない
//   dash=突進 drop=上から降ってくる beam=光をためる storm=まわりに渦 quake=地面が割れる
const TELL = { 0: 'dash', 1: 'dash', 2: 'drop', 3: 'storm', 4: 'beam', 5: 'drop', 6: 'storm', 7: 'drop', 8: 'quake', 9: 'drop', 10: 'beam', 11: 'dash', 12: 'storm', 13: 'quake', 14: 'beam', 15: 'quake', 16: 'storm', 17: 'drop', 18: 'clock', 19: 'beam', 20: 'beam', 21: 'storm', 22: 'dash', 23: 'beam', 24: 'beam', 25: 'dash', 26: 'beam', 27: 'dash', 28: 'dash', 29: 'drop', 30: 'drop', 31: 'storm', 32: 'beam', 33: 'drop', 34: 'storm', 47: 'dash', 48: 'drop', 49: 'storm', 50: 'drop', 51: 'storm', 52: 'dash', 53: 'beam' };
const tellSer = f => f.boss ? foeSer() : { 格闘: 1, 射撃: 5, ビーム: 4 }[f.d.type], tellOf = f => TELL[tellSer(f)] || { 格闘: 'dash', 射撃: 'drop', ビーム: 'beam' }[f.d.type];
// たまり具合（0〜1）。大技をためていなければ 0
const tellK = f => f.big && f.hp.body > 0 && V.walk <= 0 && !(V.intro > 0 && f.boss) ? Math.max(.02, Math.min(1, 1 - f.left / (f.again ? 1.9 : f.d.bigCharge || 4))) : 0;
// いまガードすると「ぴったりガード」になるか（当たるまで0.7秒を切っている）
const justNow = () => !!B && !DR && B.foes.some(f => f.big && f.hp.body > 0 && f.left <= justSec());
function tellPose(p, f, v, t) {
  const u = tellK(f); if (!u || v.act || (v.dodge && t - v.dodge < DODGE)) return p; const q = { ...(p || {}) }, m = tellOf(f), s = CALM ? 0 : Math.sin(t * (26 + 20 * u)) * u;
  q.x = (q.x || 0) + s * 1.6 + (m === 'dash' ? 16 * u : 0); q.lean = (q.lean || 0) + (m === 'dash' ? .11 * u : m === 'quake' ? -.05 * u : 0); q.y = (q.y || 0) + (m === 'beam' || m === 'storm' ? -5 * u : m === 'dash' ? 0 : -9 * Math.max(0, u - .4)); return q;
}
const arrowAt = (c, x, y, s) => { c.beginPath(); c.moveTo(x + s * .55, y - s * .5); c.lineTo(x - s * .35, y); c.lineTo(x + s * .55, y + s * .5); c.lineTo(x + s * .2, y); c.fill(); };
// ボスのうしろ（front=false）と手前（front=true）
function tellDraw(c, f, x, y, k, t, front) {
  const u = tellK(f); if (!u) return; const rgb = elOf(tellSer(f))[0], m = tellOf(f), cy = y - 92 * k, n = S.opt.light || CALM ? 5 : 12, tt = CALM ? 0 : t;
  if (!front) {
    glow(c, x, cy, (110 + 60 * u) * k, '255,64,36', .16 + .3 * u + (CALM ? 0 : .07 * Math.sin(t * 12)));
    if (m === 'clock') { c.save(); c.translate(x, cy - 6); c.globalAlpha *= .25 + .5 * u; c.strokeStyle = `rgb(${rgb})`; c.lineWidth = 5; c.beginPath(); c.arc(0, 0, 112 * k, 0, 7); c.stroke(); for (let i = 0; i < 12; i++) { c.save(); c.rotate(i * .5236); c.fillStyle = `rgb(${rgb})`; c.fillRect(-2.5, -106 * k, 5, i % 3 ? 9 : 17); c.restore(); } for (const [a, l, w] of [[u * 6.283, 88, 5], [u * 25, 60, 7]]) { c.save(); c.rotate(a); c.fillRect(-w / 2, -l * k, w, l * k); c.restore(); } c.restore(); }
    if (m === 'quake') { c.save(); c.lineJoin = 'round'; for (const [w, col] of [[9, `rgba(${rgb},${.3 + .4 * u})`], [3.5, 'rgba(30,14,8,.9)']]) { c.strokeStyle = col; c.lineWidth = w; for (let j = 0; j < 5; j++) { c.beginPath(); c.moveTo(x + (j - 2) * 12, y + 2); const L = (60 + nHash(j, 3) * 90) * u, d = j < 3 ? -1 : 1; for (let i = 1; i <= 5; i++) c.lineTo(x + (j - 2) * 12 + d * L * i / 5, y + 2 + (nHash(j, i) - .5) * 15 + i * 1.6); c.stroke(); } } c.restore(); }
  }
  if (m === 'storm') for (let i = 0; i < n + 4; i++) { const a = i / (n + 4) * 6.283 + tt * (2.4 + 5 * u), z = Math.sin(a); if ((z > 0) !== front) continue; const r = (104 - 22 * u) * k, h = (i % 4) / 3; c.globalAlpha = (.35 + .6 * u) * (.75 + .25 * z); star(c, x + Math.cos(a) * r, cy + 34 * k - h * 104 * k + z * 16 * k, (6 + 6 * u) * (1 + .25 * z), `rgb(${rgb})`, a); c.globalAlpha = 1; }
  if (!front) return;
  if (m === 'beam') { for (let i = 0; i < n; i++) { const q = CALM ? nHash(i, 2) : (nHash(i, 2) + t * (.8 + u)) % 1, a = nHash(i, 1) * 6.283, r = (1 - q) * 120 * k; cc(c, x - 26 * k + Math.cos(a) * r, cy + Math.sin(a) * r, 1.5 + 3.5 * q, `rgba(${rgb},${.85 * q})`, null); } const r = (12 + 34 * u) * k * (CALM ? 1 : 1 + .07 * Math.sin(t * 22)); glow(c, x - 26 * k, cy, r * 2.1, rgb, .75); cc(c, x - 26 * k, cy, r * .45, 'rgba(255,255,255,.92)', null); }
  if (m === 'quake' && !CALM) for (let i = 0; i < n; i++) { const q = (nHash(i, 4) + t * .7) % 1, s = 4 + nHash(i, 5) * 7; c.save(); c.globalAlpha = u * (1 - q); c.translate(x + (nHash(i, 6) - .5) * 220 * k, y - q * 70 * k); c.rotate(i + t * 3); c.fillStyle = i % 3 ? '#6d5a4a' : `rgb(${rgb})`; c.fillRect(-s / 2, -s / 2, s, s); c.restore(); }
  if (m === 'dash' && !CALM) for (let i = 0; i < 7; i++) { const q = (nHash(i, 7) + t * 1.7) % 1; cc(c, x + 44 * k + q * 74, y - 4 - q * 22 - nHash(i, 8) * 8, 5 + q * 11, `rgba(214,196,166,${.55 * u * (1 - q)})`, null); }
  if (m === 'drop' && !CALM) for (let i = 0; i < n; i++) { const q = (nHash(i, 9) + t * 1.1) % 1; c.fillStyle = `rgba(${rgb},${.8 * u * (1 - q)})`; c.fillRect(x + (nHash(i, 3) - .5) * 130 * k, cy - q * 150 * k, 3, 20 * u + 6); }
}
// 自分のまわり：どこに来るか（影・矢じるし・ねらいの印）と、当たる時を知らせる輪
function tellMe(c, t) {
  const f = B.foes.filter(q => tellK(q)).sort((a, b) => a.left - b.left)[0]; if (!f) return; const u = tellK(f), rgb = elOf(tellSer(f))[0], m = tellOf(f), [mx, my, mk] = MEPOS, cy = my - 82 * mk, tt = CALM ? 0 : t;
  if (m === 'dash') { const x1 = mx + 62, x0 = tall ? Math.min(W - 20, mx + 220) : foePos(0)[0] - 92; for (let i = 0; i < 4; i++) { const q = (i / 4 + tt * .9) % 1; c.fillStyle = `rgba(255,96,60,${(.25 + .6 * u) * Math.sin(3.14 * Math.min(1, q + .12))})`; arrowAt(c, x0 + (x1 - x0) * q, my + 5, 22); } }
  else if (m === 'drop' || m === 'quake') { c.fillStyle = m === 'drop' ? `rgba(10,6,14,${.16 + .36 * u})` : `rgba(${rgb},${.12 + .3 * u})`; c.beginPath(); c.ellipse(mx, my + 3, 34 + 48 * u, 8 + 9 * u, 0, 0, 7); c.fill(); c.strokeStyle = `rgba(255,96,60,${.4 + .5 * u})`; c.lineWidth = 3; c.setLineDash([12, 8]); c.lineDashOffset = -tt * 40; c.stroke(); c.setLineDash([]); c.lineDashOffset = 0; }
  else { c.save(); c.translate(mx + 4, cy); c.rotate(tt * 1.2); c.strokeStyle = `rgba(${rgb},${.35 + .55 * u})`; c.lineWidth = 4; for (let i = 0; i < 4; i++) { c.beginPath(); c.arc(0, 0, 74 - 14 * u, i * 1.571 + .2, i * 1.571 + .95); c.stroke(); } c.restore(); }
  if (f.left > 2.2 || B.guard) return; const hot = f.left <= justSec(), r0 = 94 * mk; c.strokeStyle = `rgba(255,243,176,${hot ? .95 : .45})`; c.lineWidth = hot ? 5 : 3; c.beginPath(); c.arc(mx + 8, cy, r0, 0, 7); c.stroke();
  c.strokeStyle = hot ? '#ffcf4a' : 'rgba(255,90,60,.9)'; c.lineWidth = hot ? 7 : 5; c.beginPath(); c.arc(mx + 8, cy, r0 + 92 * Math.max(0, f.left) / 2.2, 0, 7); c.stroke();
}
