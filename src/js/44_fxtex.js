// エフェクトの素材。画像は使わず、起動後に小さなキャンバスへ作って使い回す
//   炎や煙はノイズ（乱れた濃淡）から作るコマ絵。光るものは「加算」で重ねて、描きこまれた絵になじませる
const FT = { made: false, jobs: [], tint: new Map() };
const nHash = (x, y) => { const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n); };
function vNoise(x, y) { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), a = nHash(i, j), b = nHash(i + 1, j), c = nHash(i, j + 1), d = nHash(i + 1, j + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; }
const fbm = (x, y) => vNoise(x, y) * .53 + vNoise(x * 2.1 + 7, y * 2.1 + 3) * .3 + vNoise(x * 4.3 + 1, y * 4.3 + 9) * .17;
const fxCv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const mix3 = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
function ramp(stops, v) { for (let i = 1; i < stops.length; i++) if (v <= stops[i][0]) { const [p, a] = stops[i - 1], [q, b] = stops[i]; return mix3(a, b, Math.max(0, (v - p) / (q - p))); } return stops[stops.length - 1][1]; }
const FIRE_RAMP = [[0, [44, 34, 36]], [.2, [86, 52, 44]], [.36, [168, 52, 26]], [.52, [236, 108, 28]], [.7, [255, 186, 60]], [.86, [255, 240, 170]], [1, [255, 255, 246]]];
// コマ絵を1枚の横長キャンバスに並べる。px(x, y, k) は [r, g, b, 透明度]
// 1コマずつ作れるように、仕事を FT.jobs へ積む
function flip(n, s, px) { const cv = fxCv(n * s, s), g = cv.getContext('2d'); for (let f = 0; f < n; f++) FT.jobs.push(() => { const d = g.createImageData(s, s); for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) { const q = px((x + .5) / s * 2 - 1, (y + .5) / s * 2 - 1, n > 1 ? f / (n - 1) : 0), o = (y * s + x) * 4; d.data[o] = q[0]; d.data[o + 1] = q[1]; d.data[o + 2] = q[2]; d.data[o + 3] = Math.max(0, Math.min(255, q[3] * 255)); } g.putImageData(d, f * s, 0); }); return { cv, n, s }; }
function prepFxTex() {
  if (FT.made) return; FT.made = true; const cl = v => v < 0 ? 0 : v > 1 ? 1 : v;
  // 爆発：白熱した芯 → 炎のかたまり → すすけた煙へくずれる
  FT.boom = flip(14, 104, (x, y, k) => { const r = Math.hypot(x, y), R = .34 + .62 * Math.pow(k, .42), n = fbm(x * 2.6 + 4, y * 2.6 + k * 2.4 + 8), m = fbm(x * 5 - 3, y * 5 + k * 3.4), den = (R - r) * 3.1 + (n - .5) * 2.5 - k * k * 1.7, heat = cl(1.16 - k * 1.22 - r * .62 + (m - .5) * 1.05 + (n - .5) * .5); const c = ramp(FIRE_RAMP, heat), a = cl(den * 2.6) * cl((1 - k) * 4.2) * cl((1 - r) * 7); return [...c, a]; });
  // 煙：左上から光が当たる、もこもこしたかたまり。色は使うときに付ける
  FT.puff = flip(9, 72, (x, y, k) => { const r = Math.hypot(x, y), n = fbm(x * 2.2 + 11, y * 2.2 + k * .9), n2 = fbm(x * 2.2 + 11.35, y * 2.2 + .35 + k * .9), den = (.8 - r) * 2 + (n - .5) * 1.9 - k * 1.25, li = cl(.66 + (n - n2) * 2.6 - (x + y) * .2), v = 120 + 135 * li; return [v, v, v, cl(den * 2.3) * (1 - k * .45) * cl((1 - r) * 6)]; });
  // 衝撃波：むらのある輪
  FT.ring = flip(1, 176, (x, y) => { const r = Math.hypot(x, y), a = Math.atan2(y, x), n = fbm(Math.cos(a) * 3 + 5, Math.sin(a) * 3 + 5), w = .05 + n * .1, d = (r - .86) / w; return [255, 255, 255, (d > 0 ? cl(1 - d * 1.6) : Math.exp(d * .9) * .9) * (.45 + n * .8) * cl((1 - r) * 14)]; });
  // 光：芯と、四方へのびる光条
  FT.flare = flip(1, 144, (x, y) => { const r = Math.hypot(x, y), sp = Math.exp(-Math.abs(y) * 34) * Math.pow(cl(1 - Math.abs(x)), 2) + Math.exp(-Math.abs(x) * 34) * Math.pow(cl(1 - Math.abs(y)), 3) * .7; return [255, 255, 255, cl(Math.pow(cl(1 - r), 3.4) * 1.25 + sp * .85)]; });
  // やわらかい光の玉
  FT.dot = flip(1, 48, (x, y) => [255, 255, 255, Math.pow(cl(1 - Math.hypot(x, y)), 2.2)]);
}
// タイトルを出しているあいだに、少しずつ作っておく。間に合わなければ、戦闘の最初に残りを作る
const makeFxTex = () => { prepFxTex(); while (FT.jobs.length) FT.jobs.shift()(); };
const warmFxTex = () => { prepFxTex(); if (FT.jobs.length) { FT.jobs.shift()(); setTimeout(warmFxTex, 40); } };
// 色を付けた写しを作る（白い素材に色を掛ける）
function tinted2(name, rgb) { const key = name + rgb; let q = FT.tint.get(key); if (q) return q; const o = FT[name], cv = fxCv(o.cv.width, o.cv.height), g = cv.getContext('2d'); g.drawImage(o.cv, 0, 0); g.globalCompositeOperation = 'multiply'; g.fillStyle = `rgb(${rgb})`; g.fillRect(0, 0, cv.width, cv.height); g.globalCompositeOperation = 'destination-in'; g.drawImage(o.cv, 0, 0); q = { cv, n: o.n, s: o.s }; if (FT.tint.size > 48) FT.tint.delete(FT.tint.keys().next().value); FT.tint.set(key, q); return q; }
// 素材を置く。k＝コマの進み 0〜1、r＝半径
function stampFx(c, q, x, y, r, k = 0, rot = 0, sx = 1, sy = 1) { const f = Math.min(q.n - 1, Math.floor(k * q.n)); c.save(); c.translate(x, y); if (rot) c.rotate(rot); if (sx !== 1 || sy !== 1) c.scale(sx, sy); c.drawImage(q.cv, f * q.s, 0, q.s, q.s, -r, -r, r * 2, r * 2); c.restore(); }
const add = (c, fn) => { const o = c.globalCompositeOperation; c.globalCompositeOperation = 'lighter'; fn(); c.globalCompositeOperation = o; };
const hexRgb = h => { const n = parseInt(h.slice(1).length === 3 ? h.slice(1).replace(/./g, '$&$&') : h.slice(1, 7), 16); return `${n >> 16},${n >> 8 & 255},${n & 255}`; };
// 陰影のある玉
function orbBody(c, r, col, ink = true) { const [a, b, d] = hexRgb(col).split(',').map(Number), g = c.createRadialGradient(-r * .35, -r * .4, r * .1, 0, 0, r), f = (k, w) => `rgb(${[a, b, d].map(v => Math.round(k > 0 ? v + (255 - v) * k : v * (1 + k)) + w).join()})`; g.addColorStop(0, f(.75, 0)); g.addColorStop(.45, f(.05, 0)); g.addColorStop(1, f(-.5, 0)); c.fillStyle = g; c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill(); if (ink) { c.strokeStyle = 'rgba(24,26,34,.85)'; c.lineWidth = Math.max(1, r * .13); c.stroke(); } }
// 枝分かれする稲妻
function boltPath(x0, y0, x1, y1, amp, seed) { const p = [[x0, y0]], n = 11, L = Math.hypot(x1 - x0, y1 - y0) || 1, nx = -(y1 - y0) / L, ny = (x1 - x0) / L; let d = 0; for (let i = 1; i < n; i++) { d = d * .45 + (nHash(i * 3.7, seed) - .5) * amp * 1.5; const q = i / n + (nHash(i, seed + 5) - .5) * .05, e = d * Math.min(1, Math.min(i, n - i) * .5); p.push([x0 + (x1 - x0) * q + nx * e, y0 + (y1 - y0) * q + ny * e]); } p.push([x1, y1]); return p; }
function drawBolt(c, x0, y0, x1, y1, amp, rgb, w, seed, br = 3) {
  const paths = [[boltPath(x0, y0, x1, y1, amp, seed), 1]], m = paths[0][0], L = Math.hypot(x1 - x0, y1 - y0), a0 = Math.atan2(y1 - y0, x1 - x0); for (let i = 0; i < br; i++) { const [px, py] = m[2 + Math.floor(nHash(i, seed + 9) * 7)], a = a0 + (nHash(i, seed + 2) - .5) * 1.9, l = L * (.12 + nHash(i, seed + 3) * .2); paths.push([boltPath(px, py, px + Math.cos(a) * l, py + Math.sin(a) * l, amp * .5, seed + i + 20), .45]); }
  add(c, () => { c.lineJoin = c.lineCap = 'round'; for (const [col, k] of [[`rgba(${rgb},.13)`, 5.4], [`rgba(${rgb},.3)`, 2.6], [`rgba(${rgb},.95)`, 1.15], ['rgba(255,255,255,.95)', .5]]) for (const [p, q] of paths) { c.strokeStyle = col; c.lineWidth = w * k * q; c.beginPath(); p.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.stroke(); } c.lineCap = 'butt'; });
}
