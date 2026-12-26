// 育てたパーツの見た目。体の色は変えず、★は「キラキラの量と大きさ・つや・金のふち」、調整は「キラキラの色」で見せる
//   段階（shineLv）：0=なし 1=★1〜2 2=★3〜4 3=★5　部位ごとに決まる。絵そのもの（つやとふち）は 28_art.js の tinted に「@段階」で渡す
const shineLv = t => t >= 5 ? 3 : t >= TRAIT_AT ? 2 : t >= 1 ? 1 : 0;
// キラキラの中身 { lv:段階, col:調整の色（なければ空）}。何もなければ null
const shineOf = it => { const k = titleOf(it), lv = shineLv(it.t); return lv || k ? { lv, col: k ? STAT[k].col : '' } : null; };
// 数・大きさ・ひと回りの秒・光っている割合。段階ごと。戦闘中（few）は、敵や数字が見づらくならないように、へらす
const SHINE = { n: [1, 1, 2, 3], few: [1, 1, 1, 2], r: [8, 12, 15, 18], sec: [3.4, 2.8, 2.3, 1.9], on: [.24, .3, .38, .44], gold: '#ffcf4a', white: '#f2fbff' };
// つやと、★5の細い金のふち。顔が白くとばないように、あたまはうすく
function polish(g, im, id, lv) {
  const w = im.width, h = im.height, a = ART[id], u = a ? w / (a[5] ? a[5] + (a[8] || 0) : 1) / a[3] : 1, gem = /^(head|hair|look)/.test(id), sub = () => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; return cv.getContext('2d'); };
  g.globalCompositeOperation = 'soft-light'; g.globalAlpha = gem ? .18 : [0, .25, .45, .5][lv]; g.drawImage(im, 0, 0); g.globalAlpha = 1;
  if (lv >= 3) {
    const m = sub(), e = sub(), q = e.createLinearGradient(0, 0, 0, h); m.drawImage(im, 0, 0); m.globalCompositeOperation = 'destination-in'; for (let i = 0; i < 12; i++) m.drawImage(im, Math.cos(i * .5236) * u * .8, Math.sin(i * .5236) * u * .8);
    q.addColorStop(0, '#ffe98a'); q.addColorStop(.5, SHINE.gold); q.addColorStop(1, '#c07c14'); e.fillStyle = q; e.fillRect(0, 0, w, h); e.globalCompositeOperation = 'destination-in'; e.drawImage(im, 0, 0); e.globalCompositeOperation = 'destination-out'; e.drawImage(m.canvas, 0, 0); g.globalCompositeOperation = 'source-over'; g.drawImage(e.canvas, 0, 0);
  }
  g.globalCompositeOperation = 'destination-in'; g.drawImage(im, 0, 0); g.globalCompositeOperation = 'source-over';
}
// 星の形の光。色ごとに1回だけ作って、使い回す
const STARS = new Map();
function starOf(col) {
  let cv = STARS.get(col); if (cv) return cv; cv = document.createElement('canvas'); cv.width = cv.height = 96; const c = cv.getContext('2d'), q = c.createRadialGradient(48, 48, 0, 48, 48, 30), n = parseInt(col.slice(1), 16), rgb = [n >> 16, n >> 8 & 255, n & 255].map(v => Math.round(v + (255 - v) * .22)).join();
  q.addColorStop(0, `rgba(${rgb},.95)`); q.addColorStop(.4, `rgba(${rgb},.4)`); q.addColorStop(1, `rgba(${rgb},0)`); c.fillStyle = q; c.fillRect(0, 0, 96, 96); c.translate(48, 48);
  for (const [k, f] of [[1, `rgb(${rgb})`], [.62, '#fff']]) { c.fillStyle = f; c.beginPath(); for (let i = 0; i < 8; i++) { const r = (i % 2 ? 6 : i % 4 ? 34 : 47) * k, t = i * Math.PI / 4; c.lineTo(Math.sin(t) * r, -Math.cos(t) * r); } c.fill(); } STARS.set(col, cv); return cv;
}
function star(c, x, y, r, col, a = 0) { if (r < .4) return; c.save(); c.translate(x, y); c.rotate(a); c.drawImage(starOf(col), -r, -r, r * 2, r * 2); c.restore(); }
// 光らせる場所。絵の中の、明るい所と、ふちから選ぶ。顔（29_face.js のだ円）はよける
const SHINE_AT = new Map();
function shineAt(id) {
  let o = SHINE_AT.get(id); if (o) return o; const a = ART[id], im = IMG[id]; if (!a || !im) return []; const w = Math.max(8, Math.round(a[3])), h = Math.max(8, Math.round(a[4])), n = +id.split('_')[1], f = /^head/.test(id) && FACE[n], bad = (x, y) => f && ((x - f[0]) / (f[2] + 4)) ** 2 + ((y - f[1]) / (f[3] + 4)) ** 2 < 1, all = []; o = [];
  const add = (v, x, y) => { const u = a[1] + x / w * a[3], z = a[2] + y / h * a[4]; if (!bad(u, z)) all.push([v, u, z]); };
  try {
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const c = cv.getContext('2d', { willReadFrequently: true }), fw = im.width / (a[5] ? a[5] + (a[8] || 0) : 1); c.drawImage(im, 0, 0, fw, im.height, 0, 0, w, h); const d = c.getImageData(0, 0, w, h).data, al = (x, y) => x < 0 || y < 0 || x >= w || y >= h ? 0 : d[(y * w + x) * 4 + 3];
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { if (al(x, y) < 200) continue; const i = (y * w + x) * 4, l = d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11, e = al(x + 3, y) < 40 || al(x - 3, y) < 40 || al(x, y - 3) < 40; if (e || l > 120) add(l * .4 + (x * 73 + y * 151) % 97 * 1.4 + (e ? 70 : 0), x, y); }
  } catch (e) { for (let i = 0; i < 24; i++) { const r = Math.sqrt((i + .5) / 24) * .34; add(i * 7 % 24, w * (.5 + Math.cos(i * 2.4) * r), h * (.5 + Math.sin(i * 2.4) * r)); } }   // 絵の中身を読めないとき（ファイルを直接開いたとき）
  all.sort((p, q) => q[0] - p[0]); for (const [, x, y] of all) { if (o.every(p => Math.hypot(p[0] - x, p[1] - y) > 13)) o.push([x, y]); if (o.length > 6) break; } SHINE_AT.set(id, o); return o;
}
// 1つの部位のキラキラ。c は、その部位の関節が原点。seed で、部位ごとに時刻をずらす
function shineDots(c, id, q, t, seed = 0) {
  const P = shineAt(id); if (!P.length) return; const L = q.lv, n = (q.few ? SHINE.few : SHINE.n)[L];
  for (let i = 0; i < n; i++) {
    const v = t / SHINE.sec[L] + i / n + seed * .37 + i * .13, ph = v - Math.floor(v), on = SHINE.on[L]; if (ph > on) continue; const k = Math.sin(ph / on * Math.PI), j = Math.floor(v) + i * 3 + seed, [x, y] = P[(j * 5 % P.length + P.length) % P.length], plain = j % 3 === 0;
    star(c, x, y, k * SHINE.r[L] * (.75 + Math.abs(j) % 3 * .16) * (q.few ? .8 : 1), plain ? SHINE.white : q.col || (L > 2 ? SHINE.gold : SHINE.white), k * .3);
  }
}
// ★5のまわりを舞う、金の粒。c はロボの座標、x,y は部位のまん中
function shineDust(c, x, y, q, t, seed) { const n = q.few ? 1 : 2; for (let i = 0; i < n; i++) { const v = t / 3.1 + i / n + seed * .21, ph = v - Math.floor(v), s = seed * 2.4 + i * 3.1 + Math.floor(v) * 1.7; star(c, x + Math.sin(s) * 34 + Math.sin(ph * 6.3 + s) * 3, y + 16 - ph * 46, Math.sin(ph * Math.PI) * (5 + i * 2), SHINE.gold); } }
// ★3からは、つやの光のすじが、ときどき走る。うごく脚と、こま送りの絵には出さない
let bandCv = null;
function shineBand(c, id, q, t, seed) {
  const a = ART[id], im = IMG[id], v = t / 3.4 + seed * .06, u = (v - Math.floor(v)) / .2; if (q.lv < 2 || q.few || !a || !im || a[5] || u >= 1) return; const k = 2, w = Math.ceil(a[3] * k), h = Math.ceil(a[4] * k); bandCv = bandCv || document.createElement('canvas'); bandCv.width = w; bandCv.height = h;
  const g = bandCv.getContext('2d'), s = Math.max(16, (w + h) * .13), X = -s * 2 + u * (w + h * .4 + s * 3), f = g.createLinearGradient(X, 0, X + s, s * .4); f.addColorStop(0, 'rgba(255,255,255,0)'); f.addColorStop(.5, q.lv > 2 ? 'rgba(255,240,180,.75)' : 'rgba(255,255,255,.62)'); f.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = f; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'destination-in'; g.drawImage(im, 0, 0, w, h); c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha *= .75; c.drawImage(bandCv, a[1], a[2], a[3], a[4]); c.restore();
}
// ---- ★が増えたとき。前と後を並べて、キラキラをはじけさせる。押すじゃまをしない
let starT = null;
function starUp(it, from) {
  const d = $('starup'), z = tall ? 116 : 104, old = el('canvas'), now = el('canvas'), fx = el('canvas', 'fx'), row = el('div', 'su'), after = { ...it }, before = { ...it, t: from }, col = shineOf(after).col, w = 340, h = 230, n = it.t; d.innerHTML = '';
  for (const cv of [old, now]) cv.keep = true; partIcon(old, it.p, Math.round(z * .72), tintOf(before)); partIcon(now, it.p, z, tintOf(after)); row.append(old, el('i', '', '→'), now); d.append(fx, el('b', '', `★${n}になった！`), row, el('p', '', n >= 5 ? '金色に育ちました！' : from < TRAIT_AT && n >= TRAIT_AT ? '特性が付きました！' : `性能が、${Math.round((n - from) * TOTSU_UP * 100)}%上がりました！`)); d.className = 's' + shineLv(n); d.hidden = false; clearTimeout(starT); starT = setTimeout(() => { d.hidden = true; d.innerHTML = ''; }, 2400); TIP.wait = 2.5;
  if (CALM) return; const q = { cv: fx, c: fitCanvas(fx, w, h), w, h, t: 0, draw: (c, t) => { for (let i = 0; i < 26; i++) { const a = i * 2.4, v = Math.min(1, t * 1.7), r = (1 - (1 - v) ** 3) * (62 + i % 5 * 17), k = Math.max(0, Math.sin(Math.min(1, t / (1.1 + i % 4 * .3)) * Math.PI)); star(c, w * .62 + Math.cos(a) * r * 1.1, h * .5 + Math.sin(a) * r * .8, k * (9 + i % 3 * 6), i % 3 ? n >= 5 ? SHINE.gold : col || SHINE.white : SHINE.white, t); } } }; figLive.push(q);
}
