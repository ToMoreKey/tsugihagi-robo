// イラスト素材。ビルド時に assets/art.json の中身が入る。無いものは 30_robot.js のコードの絵で描く
//   パーツとザコ: { 'armR_01': [ファイル, x, y, 幅, 高さ] }（関節を原点とした位置）、背景: { 'bg_1': [ファイル] }
//   コマ絵は続けて [コマ数, 周期, 進め方, おまけのコマ]。進め方は t=いつも w=歩くとき pp=行って戻る r=ちらつき
const ART = {};
const IMG = {};
function loadArt(done) {
  // すぐ使う絵（クリアしたステージの次まで）を先に読み、残りはそのあとに読む
  const far = id => { if (id.startsWith('lulu_')) return id.slice(0, -1) !== luluId('');  const n = +id.replace(/^spin_[a-zA-Z]+/, '').split('_')[1]; return Number.isNaN(n) || (n > S.cleared + 1 && n <= LAST_STAGE) || (n > 23 && !SLOTS.some(s => PARTS[worn(s).p].series === n)); }, all = Object.keys(ART), first = all.filter(id => !far(id)); loadSome(first, () => { done(); loadSome(all.filter(far), done); });
}
function loadSome(ids, done) {
  let left = ids.length; if (!left) return done();
  for (const id of ids) { const im = new Image(), end = () => { if (--left === 0) done(); }; im.onload = () => { IMG[id] = im; end(); }; im.onerror = end; im.src = ART[id][0]; }
}
function artFrame(a, t, w) {
  const [, , , , , n, period, mode, extra] = a; if (!n) return -1;
  if (extra && mode === 'w' && !w) return n;                                  // 止まっているときの足
  if (extra && mode !== 'w' && (t + 1.3) % 3.6 < .13) return n;               // まばたき
  if (n === 1) return 0; const u = ((mode === 'w' ? w : t) / period % 1 + 1) % 1;
  if (mode === 'pp') return Math.round((u < .5 ? u * 2 : 2 - u * 2) * (n - 1));
  if (mode === 'r') return Math.floor(Math.abs(Math.sin(Math.floor(t * 14) * 12.9898) * 43758.5) % 1 * n);
  return Math.floor(u * n);
}
// 育てたパーツの塗り替え。陰影を残して色を変えた絵を作り、使い回す。顔が見えるように、あたまはうすく塗る
const TINTED = new Map();
function tinted(id, col) {
  const key = id + col; let cv = TINTED.get(key); if (cv) return cv; const im = IMG[id]; cv = document.createElement('canvas'); cv.width = im.width; cv.height = im.height; const g = cv.getContext('2d');
  g.drawImage(im, 0, 0); g.globalCompositeOperation = 'color'; g.globalAlpha = /^(head|hair|look)/.test(id) ? .3 : .55; g.fillStyle = col; g.fillRect(0, 0, cv.width, cv.height); g.globalAlpha = 1; g.globalCompositeOperation = 'destination-in'; g.drawImage(im, 0, 0);
  if (TINTED.size > 36) TINTED.delete(TINTED.keys().next().value); TINTED.set(key, cv); return cv;
}
function drawArt(c, id, t = 0, w = 0, col = null) {
  let im = IMG[id]; if (!im) return false; if (col) im = tinted(id, col); const a = ART[id], f = artFrame(a, t, w);
  if (f < 0) c.drawImage(im, a[1], a[2], a[3], a[4]); else { const fw = im.width / (a[5] + a[8]); c.drawImage(im, f * fw, 0, fw, im.height, a[1], a[2], a[3], a[4]); }
  return true;
}
// 背景。左右反転した絵を交互に並べて、継ぎ目なくスクロールさせる
// 地面までふくむ1枚の背景（art.json の2つ目が 1）。地面の所だけ縦にのばして、画面の下まで届かせる。左右の反転を交互に並べる
const BGF = { h: 450, y: -78, cut: .83, low: 430 };
function drawBgFull(c, id, scroll) {
  const im = IMG[id], { h, y, cut, low } = BGF, w = h * im.width / im.height, o = scroll * .5, k = Math.floor(o / w), sy = Math.round(im.height * cut), dy = y + h * cut;
  for (let i = 0; i * w < W + w; i++) { const x = i * w - (o - k * w); c.save(); if ((i + k) % 2) { c.translate(x + w + .5, 0); c.scale(-1, 1); } else c.translate(x, 0); c.drawImage(im, 0, sy, im.width, im.height - sy, 0, dy - .5, w + 1, low - dy); c.drawImage(im, 0, im.height - 5, im.width, 3, 0, low - 1, w + 1, 400); c.drawImage(im, 0, 0, im.width, sy, 0, y, w + 1, dy - y); c.restore(); }
}
function drawBgArt(c, id, scroll) {
  const im = IMG[id]; if (!im) return false; const h = 344, w = h * im.width / im.height, o = scroll * .3, k = Math.floor(o / w);
  for (let i = 0; i * w < W + w; i++) { const x = i * w - (o - k * w); c.save(); if ((i + k) % 2) { c.translate(x + w + .5, -10); c.scale(-1, 1); } else c.translate(x, -10); c.drawImage(im, 0, 0, w + .5, h); c.restore(); }
  return true;
}
