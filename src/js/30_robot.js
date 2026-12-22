// 5パーツの組み立てと描画（試作用の仮グラフィック）。右向きが基準。原点は胴体の中心、足元は y=GROUND
const GROUND = 72, INK = '#1a1d24';
const PAL = [
  { a: '#5fb0dc', d: '#2f6f9e', l: '#b5e2f5', m: '#d3dbe0', eye: '#fff3b0' },
  { a: '#f28c28', d: '#a94f12', l: '#ffc774', m: '#9aa3ab', eye: '#ff5a3c' },
];
const JOINT = { head: [6, -32], armR: [-25, -14], armL: [31, -16], body: [0, 0], legs: [0, 28] };
const ZONE = { head: [6, -54], armR: [-22, 8], armL: [44, -4], body: [3, 0], legs: [0, 54] };
function rr(c, x, y, w, h, r, f, s = INK, lw = 3) { c.beginPath(); c.roundRect(x, y, w, h, r); c.fillStyle = f; c.fill(); if (s) { c.strokeStyle = s; c.lineWidth = lw; c.stroke(); } }
function cc(c, x, y, r, f, s = INK, lw = 3) { c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = f; c.fill(); if (s) { c.strokeStyle = s; c.lineWidth = lw; c.stroke(); } }
function pg(c, pts, f, s = INK, lw = 3) { c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.closePath(); c.fillStyle = f; c.fill(); if (s) { c.strokeStyle = s; c.lineWidth = lw; c.lineJoin = 'round'; c.stroke(); } }
const bolt = (c, x, y) => cc(c, x, y, 2.2, '#eef2f4', INK, 1.2);
const DRAW = {
  head: [(c, p) => {
    c.strokeStyle = INK; c.lineWidth = 3; c.beginPath(); c.moveTo(-6, -36); c.lineTo(-10, -48); c.stroke(); cc(c, -10, -50, 4.5, '#ff6b57');
    rr(c, -8, -8, 16, 10, 3, p.m); rr(c, -23, -38, 46, 32, 11, p.a); rr(c, -19, -35, 26, 6, 3, p.l, null);
    rr(c, -8, -28, 30, 14, 7, '#22303c'); cc(c, 3, -21, 3.6, p.eye, null); cc(c, 14, -21, 3.6, p.eye, null); bolt(c, -17, -20);
  }, (c, p) => {
    rr(c, -9, -8, 18, 10, 3, p.m); pg(c, [[-24, -8], [-26, -28], [-14, -40], [16, -40], [26, -26], [24, -8]], p.a);
    pg(c, [[-13, -36], [14, -36], [18, -31], [-18, -31]], p.l, null); rr(c, -4, -26, 29, 9, 3, '#22262c'); rr(c, 8, -24, 14, 5, 2, p.eye, null);
    rr(c, -8, -53, 18, 14, 4, p.m); c.beginPath(); c.arc(11, -46, 7, -1.57, 1.57); c.fillStyle = '#fff3b0'; c.fill(); c.strokeStyle = INK; c.lineWidth = 2.5; c.stroke(); bolt(c, -18, -16);
  }],
  body: [(c, p) => {
    rr(c, -31, -32, 62, 62, 15, p.a); rr(c, -25, -28, 38, 8, 4, p.l, null); rr(c, -31, 14, 62, 16, 7, p.d);
    cc(c, 6, -2, 13, p.m); c.strokeStyle = INK; c.lineWidth = 2.5; c.beginPath(); c.moveTo(6, -2); c.lineTo(13, -9); c.stroke(); cc(c, 6, -2, 2.5, '#ff6b57', null); bolt(c, -22, -10); bolt(c, -22, 6);
  }, (c, p) => {
    pg(c, [[-34, -34], [36, -34], [40, -4], [28, 30], [-28, 30], [-38, -4]], p.a); pg(c, [[-29, -30], [31, -30], [33, -22], [-31, -22]], p.l, null);
    c.save(); c.beginPath(); c.rect(-30, 14, 60, 12); c.clip(); rr(c, -30, 14, 60, 12, 2, '#ffd34d', null); for (let i = -34; i < 34; i += 14) pg(c, [[i, 26], [i + 7, 26], [i + 15, 14], [i + 8, 14]], '#2a2320', null); c.restore();
    cc(c, 5, -5, 13, '#3a2a22'); cc(c, 5, -5, 8, '#ff6a3a', null); cc(c, 3, -8, 3, '#ffe0a8', null); bolt(c, -27, -14); bolt(c, 30, -14);
  }],
  armR: [(c, p) => { rr(c, -7, 0, 14, 26, 6, p.m); rr(c, -9, 14, 22, 15, 6, p.d); cc(c, 17, 28, 12, p.l); c.strokeStyle = INK; c.lineWidth = 2; c.beginPath(); c.moveTo(17, 23); c.lineTo(27, 23); c.moveTo(17, 29); c.lineTo(28, 29); c.stroke(); cc(c, 0, 0, 12, p.a); bolt(c, 0, 0); },
    (c, p, t) => { rr(c, -8, 0, 16, 26, 5, p.m); rr(c, -11, 12, 28, 24, 6, p.d); pg(c, [[17, 9], [58, 24], [17, 39]], '#c8d0d6');
      c.save(); c.beginPath(); c.moveTo(17, 9); c.lineTo(58, 24); c.lineTo(17, 39); c.clip(); c.strokeStyle = '#6d7880'; c.lineWidth = 3.5; const o = (t * 26) % 11; for (let i = -1; i < 5; i++) { c.beginPath(); c.moveTo(16 + i * 11 + o, 42); c.lineTo(25 + i * 11 + o, 6); c.stroke(); } c.restore(); cc(c, 0, 0, 14, p.a); bolt(c, 0, 0); }],
  armL: [(c, p) => { rr(c, -6, 0, 12, 20, 5, p.m); rr(c, -7, 10, 26, 17, 6, p.a); rr(c, 18, 13, 20, 11, 3, p.m); rr(c, 35, 10, 7, 17, 3, p.d); cc(c, 0, 0, 10, p.d); bolt(c, 0, 0); },
    (c, p) => { rr(c, -7, 0, 14, 22, 5, p.m); rr(c, -7, 11, 24, 14, 5, p.d); pg(c, [[14, 4], [38, 2], [46, 14], [40, 32], [16, 32]], p.a); pg(c, [[40, 32], [47, 36], [49, 28], [44, 22]], p.m, INK, 2); pg(c, [[46, 14], [54, 14], [51, 6], [42, 6]], p.m, INK, 2); cc(c, 0, 0, 12, p.d); bolt(c, 0, 0); }],
  legs: [(c, p, t, w) => { for (const [x, k] of [[13, 1], [-15, -1]]) { const s = Math.sin(w * 7) * 9 * k * (w ? 1 : 0), u = w ? Math.max(0, Math.cos(w * 7) * k) * 6 : 0; rr(c, x - 6 + s * .4, 0, 13, 24, 5, p.m); rr(c, x - 11 + s, 22 - u, 27, 20, 8, p.d); rr(c, x - 7 + s, 24 - u, 12, 5, 2.5, p.a, null); } },
    (c, p, t, w) => { rr(c, -13, -2, 26, 14, 4, p.m); rr(c, -45, 9, 92, 33, 16, '#33383f'); for (let i = 0; i < 4; i++) { const x = -29 + i * 20; cc(c, x, 26, 9, p.a, INK, 2.5); c.strokeStyle = INK; c.lineWidth = 2; c.beginPath(); const q = w * 6; c.moveTo(x - 6 * Math.cos(q), 26 - 6 * Math.sin(q)); c.lineTo(x + 6 * Math.cos(q), 26 + 6 * Math.sin(q)); c.stroke(); } c.fillStyle = '#5a626b'; for (let i = 0; i < 9; i++) c.fillRect(-36 + i * 10 - ((w * 40) % 10), 10, 4, 4); }],
};
function drawPart(c, slot, series, t = 0, w = 0) { DRAW[slot][series](c, PAL[series], t, w); }
// st: { gone:{slot:bool}, flash, lunge:{slot,k}, walk, t, gold:{slot} }
function drawRobot(c, x, y, scale, ser, st = {}, flip = false) {
  const t = st.t || 0, w = st.walk || 0, bob = w ? Math.abs(Math.sin(w * 7)) * 3 : Math.sin(t * 2.4) * 1.3, g = st.gone || {}, lg = st.lunge || {};
  c.save(); c.translate(x, y); c.scale(flip ? -scale : scale, scale); c.translate((lg.k || 0) * 26 - (st.recoil || 0) * 12, -GROUND);
  c.fillStyle = 'rgba(0,0,0,.28)'; c.beginPath(); c.ellipse(2, GROUND, 52, 8, 0, 0, 7); c.fill();
  for (const s of ['armL', 'legs', 'body', 'head', 'armR']) {
    const [jx, jy] = JOINT[s]; c.save(); c.translate(jx, jy + (s === 'legs' ? 0 : bob));
    if (g[s]) { cc(c, 0, 0, 7, '#4a4f57'); c.restore(); continue; }
    if (s === 'armR' || s === 'armL') { const k = lg.slot === s ? lg.k : 0; c.rotate(.22 - .55 * k + (w ? Math.sin(w * 7) * .12 * (s === 'armR' ? 1 : -1) : 0)); if (k) c.translate(k * 14, 0); }
    if (s === 'head' && lg.slot === 'head') c.rotate(lg.k * .35);
    if (st.flash === s) c.filter = 'brightness(2.2) saturate(.3)';
    drawPart(c, s, ser[s], t, w); c.filter = 'none';
    if (st.gold && st.gold[s]) { c.strokeStyle = '#ffdf6b'; c.lineWidth = 2; c.setLineDash([5, 3]); c.beginPath(); c.arc(0, 0, 13, 0, 7); c.stroke(); c.setLineDash([]); }
    c.restore();
  }
  c.restore();
}
function drawMob(c, x, y, k, st = {}) {
  const b = Math.sin((st.t || 0) * 5) * 2; c.save(); c.translate(x - (st.lunge || 0) * 30 + (st.recoil || 0) * 10, y + b * .3); c.scale(-k, k);
  c.fillStyle = 'rgba(0,0,0,.28)'; c.beginPath(); c.ellipse(0, 0, 30, 6, 0, 0, 7); c.fill(); if (st.flash) c.filter = 'brightness(2.2)';
  cc(c, -13, -8, 8, '#555d66'); cc(c, 13, -8, 8, '#555d66'); rr(c, -25, -52 + b, 50, 40, 8, '#8f7d6a'); rr(c, -19, -47 + b, 30, 6, 3, '#b8a68f', null);
  rr(c, -2, -40 + b, 26, 14, 5, '#22262c'); cc(c, 8, -33 + b, 3.5, '#ff5a3c', null); cc(c, 18, -33 + b, 3.5, '#ff5a3c', null); pg(c, [[-20, -52 + b], [-12, -66 + b], [-4, -52 + b]], '#6d7880'); bolt(c, -17, -22 + b); c.restore();
}
function partIcon(cv, id, size = 64) {
  const p = PARTS[id], c = fitCanvas(cv, size, size), o = { head: [32, 50, .82], body: [31, 33, .78], armR: [20, 17, .82], armL: [18, 21, .86], legs: [32, 17, .62] }[p.slot], k = size / 64;
  c.translate(o[0] * k, o[1] * k); c.scale(o[2] * k, o[2] * k); drawPart(c, p.slot, p.series);
}
function fitCanvas(cv, w, h) { const d = Math.min(3, (window.devicePixelRatio || 1) * 1.25); cv.width = w * d; cv.height = h * d; cv.style.width = w + 'px'; cv.style.height = h + 'px'; const c = cv.getContext('2d'); c.scale(d, d); return c; }
