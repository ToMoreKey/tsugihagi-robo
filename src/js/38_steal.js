// うばう演出と、付け替えの演出。どちらも金の糸で見せる。もらえる物が決まって、保存したあとに出すだけで、結果は変えない
// ---- うばう：ボスのいた所から、もらったパーツを糸でたぐり寄せて、つかむ。押すと、すぐ終わる
let ST = null;   // { got:もらったパーツ, t, cv, c, n:何個目までつかんだか }
const STEAL = { lead: .3, gap: .3, pull: .42, end: .5 };
function openSteal(got) {
  stealEnd();   // 前の演出が残っていたら、先に片づける
  if (CALM || !got.length) return false; const cv = el('canvas'), k = brisk() < 1 ? 1.7 : 1; cv.id = 'steal'; ST = { got: got.map(o => o.it), t: 0, k, cv, c: fitCanvas(cv, W, H), n: 0, st: scn(), its: wornAll(), ser: seriesOf(), bits: [] }; cv.style.width = cv.style.height = '100%'; cv.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); stealEnd(); }); $('result').append(cv); return true;
}
function stealEnd() { if (!ST) return; ST.cv.remove(); ST = null; }
function stealTick(dt) {
  if (!ST) return; const q = ST, { c, got } = q, t = q.t += dt * q.k, n = got.length, all = STEAL.lead + STEAL.gap * (n - 1) + STEAL.pull; if (!q.cv.isConnected || t > all + STEAL.end) { stealEnd(); return; }
  const fl = tall ? H * .8 : H * .86, mk = (tall ? 1.7 : 1.45) * fitS(q.ser, 176), mx = tall ? W * .32 : W * .3, my = fl, hx = mx + 34 * mk, hy = my - 96 * mk, bx = tall ? W * .72 : W * .76, by = tall ? H * .36 : H * .5, im = IMG['bg_' + q.st]; c.clearRect(0, 0, W, H); c.save(); c.globalAlpha = Math.min(1, (all + STEAL.end - t) / .22);
  if (im) { const h = Math.max(H, W * im.height / im.width), w = h * im.width / im.height; c.drawImage(im, (W - w) / 2, H - h, w, h); } c.fillStyle = 'rgba(12,16,26,.62)'; c.fillRect(0, 0, W, H); glow(c, bx, by, 150, '255,170,80', .3); glow(c, mx, my - 80 * mk, 170, '255,220,130', .22);
  for (let i = 0; i < 8; i++) { const a = (t * .5 + i / 8) % 1; cc(c, bx + Math.sin(i * 5) * 46, by + 40 - a * 120, 12 + a * 26, `rgba(70,72,80,${.4 * (1 - a)})`, null); }
  let pull = 0; got.forEach((it, i) => {
    const s = t - i * STEAL.gap, p = PARTS[it.p]; if (i === 0 && t < STEAL.lead || s < 0) { /* まだ届いていない */ }
    const th = Math.max(0, Math.min(1, s / (STEAL.lead * .8))), u = Math.max(0, Math.min(1, (s - STEAL.lead) / STEAL.pull)), e = u * u * (3 - 2 * u), side = i - (n - 1) / 2, x0 = bx + side * 46, y0 = by + (i % 2) * 34, x1 = hx + 14 + side * (tall ? 44 : 60), y1 = hy - 46 - (i % 2) * 24, x = x0 + (x1 - x0) * e, y = y0 + (y1 - y0) * e - Math.sin(e * 3.14) * 70, w = 1 + Math.sin(Math.max(0, Math.min(1, (u - .8) / .2)) * 3.14) * .3; if (u > 0 && u < 1) pull = Math.max(pull, Math.sin(u * 3.14));
    if (th > 0 && u < 1) goldThread(c, hx, hy, hx + (x - hx) * th, hy + (y - hy) * th, t * 3, 1);
    c.save(); c.translate(x, y); c.rotate(u < 1 ? (1 - e) * 2.4 + Math.sin(t * 9 + i) * .08 : 0); c.scale(w * 1.25, w * 1.25); if (u >= 1) glow(c, 0, 0, 58, it.k ? '230,150,255' : '255,220,120', .45); const a = boxOf(p.id); if (a) c.translate(-(a[1] + a[3] / 2), -(a[2] + a[4] / 2)); drawPart(c, p.slot, p.series, 0, 0, tintOf(it)); c.restore();
    if (u >= 1 && q.n <= i) { q.n = i + 1; SE.grab(); buzz(25); for (let j = 0; j < 14; j++) q.bits.push([x, y, j * .449 + i, 60 + j % 4 * 26, t]); }
  });
  for (const [x, y, a, v, t0] of q.bits) { const k = (t - t0) / .5; if (k < 1) star(c, x + Math.cos(a) * v * (1 - (1 - k) ** 2), y + Math.sin(a) * v * (1 - (1 - k) ** 2), 13 * (1 - k), SHINE.gold, a); }
  drawRobot(c, mx, my, mk, q.ser, { t, shine: shinesOf(q.its), tint: tintsOf(q.its), kai: kaiSet(q.its), pose: { rot: t > all ? { armR: -1.5, armL: -1.9 } : { armR: -.75 + pull * .8, armL: -.95 + pull * .9 }, lean: t > all ? 0 : .08 - pull * .24, y: t > all ? -Math.abs(Math.sin((t - all) * 9)) * 12 : 0, sq: 4 } });
  if (t > all) { const k = Math.min(1, (t - all) / .14); c.textAlign = 'center'; c.lineJoin = 'round'; c.font = `900 ${Math.round((tall ? 34 : 38) * (1.5 - .5 * k))}px ${FONT}`; c.lineWidth = 9; c.strokeStyle = INK; const s = n > 1 ? `${n}個 うばった！` : 'うばった！', y = tall ? H * .2 : 62; c.strokeText(s, W / 2, y); c.fillStyle = '#ffcf4a'; c.fillText(s, W / 2, y); }
  c.restore();
}
// ---- 付け替え：新しいパーツが飛んできて、金の糸で関節にぬいつけられる。k は0〜1（約0.9秒）。操作のじゃまはしない
const SEW = { sec: .95, fly: .32, end: .74 };
function sewPut(c, k, slot) {
  if (k < SEW.fly) { const u = 1 - ease(k / SEW.fly), d = slot === 'legs' ? [0, 60] : slot === 'head' ? [0, -56] : slot === 'body' ? [54, -20] : [70, -26]; c.translate(d[0] * u, d[1] * u); c.rotate(u * .7); c.globalAlpha *= 1 - u * .5; } else if (k > SEW.end) { const z = 1 + Math.sin((k - SEW.end) / (1 - SEW.end) * 3.14) * .2; c.scale(z, z); }
}
// ぬい目と、動く針。c は関節が原点
function sewFx(c, k, slot) {
  if (k < SEW.fly * .7) return; const u = Math.min(1, (k - SEW.fly * .7) / (SEW.end - SEW.fly * .7)), R = slot === 'body' ? 24 : slot === 'legs' ? 20 : 13, n = 12, al = k > SEW.end ? Math.max(0, 1 - (k - SEW.end) / (1 - SEW.end)) : 1, at = (i, o) => { const a = -1.6 + i / n * 6.2832, r = R + o; return [Math.cos(a) * r, Math.sin(a) * r * .8]; }; c.save(); c.globalAlpha *= al; c.lineCap = 'round';
  for (const [w, col] of [[4.6, 'rgba(70,40,10,.75)'], [2.4, '#ffd34d']]) { c.strokeStyle = col; c.lineWidth = w; for (let i = 0; i < n * u; i++) { const [x, y] = at(i, -4), [a, b] = at(i + .5, 5); c.beginPath(); c.moveTo(x, y); c.lineTo(a, b); c.stroke(); } }
  if (u < 1) { const o = Math.sin(u * n * 3.14) * 7, [x, y] = at(u * n, o), [a, b] = at(u * n - .9, -o); c.strokeStyle = '#ffd34d'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(-90, 70); c.quadraticCurveTo(-30, 46, a, b); c.stroke(); c.strokeStyle = '#eef4f8'; c.lineWidth = 2.6; c.beginPath(); c.moveTo(a, b); c.lineTo(x + (x - a) * .5, y + (y - b) * .5); c.stroke(); star(c, x, y, 9, SHINE.gold, u * 9); }
  else for (let i = 0; i < 7; i++) { const a = i * .9, q = 1 - al; star(c, Math.cos(a) * (R + q * 34), Math.sin(a) * (R + q * 28), 12 * al, i % 2 ? SHINE.gold : SHINE.white, a); } c.restore();
}
// ---- 性能の棒。手持ちの同じ部位で、いちばん良い値を満タンとする。いまの物との差を、緑か赤で見せる
function statBar(k, va, vb, best, less, cmp) {
  const f = v => Math.max(.04, Math.min(1, less ? best / Math.max(.01, v) : v / Math.max(.01, best))) * 100, a = f(va), b = f(vb), e = el('i', 'sb'), u = el('u'), s = el('s'); e.dataset.k = k; u.style.width = Math.min(a, cmp ? b : a) + '%'; s.style.left = Math.min(a, b) + '%'; s.style.width = (cmp ? Math.abs(a - b) : 0) + '%'; s.className = b > a ? 'up' : 'down'; e.append(u, s); return e;
}
