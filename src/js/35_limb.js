// ひざの曲がる脚。1枚の脚の絵を「もも・すね・足」に分け、腰と足の位置から、ひざの角度を計算して描く（2本足のロボだけ）
//   [こし, ひざ, 足首] を、左に見える脚(a)と右に見える脚(b)の順に。r＝ひざの丸の大きさ、q＝足首の丸、f＝足の絵の左右の範囲（外側は、すねに付ける）、k＝ひざの丸を分けて指定、e＝すねに付ける足首の丸、t＝足首が開く角度の限度（すき間が出る脚だけ）
const LIMB = {
  0: { a: [[-10, 0], [-13.6, 22.8], [-25.6, 41.2]], b: [[8, 0], [12.6, 22], [5.4, 40.8]], r: 6, q: 4.4, t: .04, k: [[[-12.4, 22.4, 7.4], [-20.8, 22.8, 4.6]], [[14.6, 21, 6.9], [5.6, 23, 4.8]]], e: [[-25.6, 41.2, 4.2], [5.4, 40.8, 4.2]] }, 3: { a: [[-6, 0], [-12, 31], [-18, 65]], b: [[5.5, 0], [12, 31], [14, 65]], r: 6.4, q: 5.4 },
  5: { a: [[-6, 0], [-12, 31], [-19, 64]], b: [[5.5, 0], [12, 31], [14, 64]], r: 6.6, q: 6, f: [[-26.5, -4], [4.6, 40]] }, 6: { a: [[-8, 0], [-14, 23.5], [-19, 49]], b: [[7, 0], [13, 23.5], [11, 48]], r: 8, q: 7 },
  9: { a: [[-6, 0], [-12, 31.5], [-18, 65]], b: [[5.5, 0], [11.5, 31.5], [16, 65]], r: 6.4, q: 4.6 }, 12: { a: [[-6, 0], [-12, 31.5], [-18, 65]], b: [[5.5, 0], [11.5, 31.5], [15, 65]], r: 6.4, q: 5 },
  14: { a: [[-6, 0], [-12, 31], [-18, 64]], b: [[5.5, 0], [12, 31], [14, 64]], r: 6.4, q: 5 }, 15: { a: [[-11, 0], [-17, 24.5], [-22, 56]], b: [[8, 0], [14, 24.5], [14, 55]], r: 10.4, q: 10 },
  18: { a: [[-6, 0], [-11, 28], [-17, 58]], b: [[5, 0], [11, 28], [12, 58]], r: 6.6, q: 5 }, 20: { a: [[-5, 0], [-11, 27.5], [-15, 56]], b: [[5, 0], [10, 27.5], [12, 55]], r: 6.2, q: 5.6 },
  21: { a: [[-6, 0], [-12, 31.5], [-18, 65]], b: [[5.5, 0], [11.5, 31.5], [17, 65]], r: 6.4, q: 4.8 }, 22: { a: [[-6, 0], [-12, 31.5], [-18, 65]], b: [[5.5, 0], [11.5, 31.5], [17, 65]], r: 6.4, q: 4.8 },
  23: { a: [[-6, 0], [-12, 31], [-18, 65]], b: [[5.5, 0], [12, 31], [14, 64.5]], r: 7, q: 5.4 },
  36: { a: [[-9, 6], [-16, 27], [-20, 47]], b: [[9, 6], [12, 27], [13, 47]], r: 8, q: 7 }, 47: { a: [[-7, 3], [-12.5, 29.5], [-17, 63]], b: [[8, 3], [12, 29.5], [16, 63]], r: 7.4, q: 6.5 }, 50: { a: [[-10, 4], [-15, 24], [-18, 47]], b: [[10, 4], [16, 23], [13, 46]], r: 8, q: 7 },
};
for (const n of [32, 33, 34, 35, 37, 42, 43, 46, 48, 53]) LIMB[n] = { a: [[-6, 0], [-12, 31.5], [-19, 66]], b: [[5.5, 0], [11.5, 31.5], [16, 66]], r: 6.6, q: 5.2 };   // 30番台からの人型は、同じ骨組み
const hasLimb = n => !!LIMB[n] && !!IMG['legs_0' + n], LIMBS = new Map();
// 部品を切り出しておく。つなぎ目は丸くして、曲げてもすき間ができないようにする
function limbOf(n, col) {
  const id = 'legs_0' + n, key = id + (col || ''); let o = LIMBS.get(key); if (o) return o; const L = LIMB[n], A = ART[id], im = col ? tinted(id, col) : IMG[id], fr = A[5] ? A[5] + A[8] : 1, fw = im.width / fr, k = fw / A[3], src = (fr - 1) * fw; o = {};
  for (const s of ['a', 'b']) {
    const i = s === 'a' ? 0 : 1, [h, kn, an] = L[s], far = 300, dir = (p, q) => Math.atan2(q[1] - p[1], q[0] - p[0]), fx = L.f && L.f[i];
    // 点 p で軸に直角に切った、上側（up）か下側の半分
    const half = (c, p, a, up) => { const x = Math.cos(a), y = Math.sin(a), z = up ? -1 : 1, u = [-y, x]; c.moveTo(p[0] + u[0] * far * z, p[1] + u[1] * far * z); c.lineTo(p[0] - u[0] * far * z, p[1] - u[1] * far * z); c.lineTo(p[0] - u[0] * far * z + x * far * z, p[1] - u[1] * far * z + y * far * z); c.lineTo(p[0] + u[0] * far * z + x * far * z, p[1] + u[1] * far * z + y * far * z); c.closePath(); };
    const disc = (c, p, r) => { c.moveTo(p[0] + r, p[1]); c.arc(p[0], p[1], r, 0, 7); }, a1 = dir(h, kn), a2 = dir(kn, an);
    const end = A[2] + A[4], X0 = s === 'a' ? A[1] : -5, X1 = s === 'a' ? 0 : A[1] + A[3];   // 絵は、使う所だけの大きさにする（描くのを軽くするため）
    const cut = (box, clips) => { let [x0, y0, x1, y1] = box; x0 = Math.max(A[1], x0); y0 = Math.max(A[2], y0); x1 = Math.min(A[1] + A[3], x1); y1 = Math.min(end, y1); const cv = fxCv(Math.ceil((x1 - x0) * k), Math.ceil((y1 - y0) * k)), c = cv.getContext('2d'); cv.box = [x0, y0, cv.width / k, cv.height / k]; c.setTransform(k, 0, 0, k, -x0 * k, -y0 * k); c.beginPath(); const z = s === 'a' ? -far : far; c.moveTo(z, -far); c.lineTo(-.6, -far); c.lineTo(-.6, 34); c.lineTo(-4, 44); c.lineTo(-4, far); c.lineTo(z, far); c.closePath(); c.clip(); for (const f of clips) { c.beginPath(); f(c); c.clip(); } c.drawImage(im, src, 0, fw, im.height, A[1], A[2], A[3], A[4]); return cv; };
    const wide = c => { half(c, an, 1.571, false); disc(c, an, L.q); }, inX = c => c.rect(fx ? fx[0] : -far, -far, fx ? fx[1] - fx[0] : far * 2, far * 2);
    const low = [X0, kn[1] - L.r - 1, X1, fx ? end : an[1] + L.q + 2]; let shin = cut(low, [c => { half(c, kn, a2, false); disc(c, kn, L.r * .72); }, c => { half(c, an, 1.571, true); disc(c, L.e ? L.e[i] : an, L.e ? L.e[i][2] : L.q * .8); }]); if (fx) { const c2 = cut(low, [c => half(c, an, 1.571, false), c => { c.rect(-far, -far, far + fx[0], far * 2); c.rect(fx[1], -far, far, far * 2); }]); shin = merge2(shin, c2); }
    o[s] = { thigh: cut([X0, A[2], X1, kn[1] + L.r + 2], [c => { half(c, kn, a1, true); disc(c, kn, L.r * .72); }]), shin, foot: cut([X0, an[1] - L.q - 2, X1, end], [wide, inX]), knee: cut([(L.k ? Math.min(L.k[i][0][0], L.k[i][1][0]) : kn[0]) - 9, kn[1] - L.r - 5, (L.k ? Math.max(L.k[i][0][0], L.k[i][1][0]) : kn[0]) + 9 + L.r * .4, kn[1] + L.r + 5], [c => { for (const d of L.k ? L.k[i] : [[...kn, L.r]]) disc(c, d, d[2]); }]), l1: Math.hypot(kn[0] - h[0], kn[1] - h[1]), l2: Math.hypot(an[0] - kn[0], an[1] - kn[1]), a1, a2 };
  }
  if (LIMBS.size > 24) LIMBS.delete(LIMBS.keys().next().value); LIMBS.set(key, o); return o;
}
function merge2(a, b) { const cv = fxCv(a.width, a.height), c = cv.getContext('2d'); cv.box = a.box; c.drawImage(a, 0, 0); c.drawImage(b, 0, 0); return cv; }
// 足の置き方。q：sq＝腰を落とす深さ、w＝歩きの時刻、run＝走りの強さ0〜1、lean＝体の傾き、air＝空中0〜1、sx＝体の横ずれ（足を動かさない）、step＝{ a:[前へ, 上へ, つま先], b:[…] }
function limbPose(n, q) {
  const L = LIMB[n], out = {}, gy = L.a[2][1], tall = L.a[2][1] / 65, w = q.w;
  for (const [s, i] of [['a', 0], ['b', 1]]) {
    const [h, kn, an] = L[s], st = (q.step && q.step[s]) || [0, 0, 0]; let x = an[0] + st[0] * tall, y = an[1] - st[1] * tall, toe = st[2] || 0;
    if (w) { const p = w * 7 + i * 3.1416, S = (12 + 10 * q.run) * tall, U = (8 + 10 * q.run) * tall, u = Math.max(0, Math.cos(p)); x = h[0] * 1.1 + 1 + Math.sin(p) * S; y = an[1] - u * U; toe = -Math.sin(p) * (.3 + .35 * q.run) * (Math.sin(p) < 0 ? 1 : .55); }
    if (q.air) { x += (i ? 3 : -5) * q.air; y -= (i ? 11 : 6) * q.air * tall; toe += (i ? .1 : .4) * q.air; }
    x -= q.sx || 0; const g = q.g || [0, gy], cs = Math.cos(-q.lean), sn = Math.sin(-q.lean), f = 1 - (q.air || 0), px = x - g[0], py = y - g[1]; x += (px * cs - py * sn - px) * f; y += (px * sn + py * cs - py) * f;   // 体が傾いても、足は地面につけておく
    out[s] = { x, y, toe: toe - q.lean * f };
  } return out;
}
function drawLimbs(c, n, q, col) {
  const P = limbOf(n, col), L = LIMB[n], F = limbPose(n, q);
  for (const s of ['b', 'a']) {
    const p = P[s], [h0, kn, an] = L[s], h = [h0[0], h0[1] + q.sq], f = F[s], mx = (p.l1 + p.l2) * .9995; let dx = f.x - h[0], dy = f.y - h[1], d = Math.hypot(dx, dy); if (d > mx) { dx *= mx / d; dy *= mx / d; d = mx; } d = Math.max(d, Math.abs(p.l1 - p.l2) + 4);
    const th = Math.atan2(dy, dx) - Math.acos(Math.max(-1, Math.min(1, (p.l1 * p.l1 + d * d - p.l2 * p.l2) / (2 * p.l1 * d)))), k = [h[0] + Math.cos(th) * p.l1, h[1] + Math.sin(th) * p.l1], e = [h[0] + dx, h[1] + dy], sh = Math.atan2(e[1] - k[1], e[0] - k[0]), nz = v => v - Math.round(v / 6.28318) * 6.28318, r1 = nz(th - p.a1), r2 = nz(sh - p.a2);
    const put = (cv, from, to, r) => { c.save(); c.translate(to[0], to[1]); c.rotate(r); const b = cv.box; c.drawImage(cv, b[0] - from[0], b[1] - from[1], b[2], b[3]); c.restore(); };
    put(p.foot, an, e, L.t ? r2 + Math.min(L.t, f.toe - r2) : f.toe); put(p.shin, kn, k, r2); put(p.thigh, h0, h, r1); put(p.knee, kn, k, (r1 + r2) / 2);
  }
}
