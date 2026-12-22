// イラスト素材。ビルド時に assets/art.json の中身が入る。無いものは 30_robot.js のコードの絵で描く
//   パーツとザコ: { 'armR_01': [ファイル, x, y, 幅, 高さ] }（関節を原点とした位置）、背景: { 'bg_1': [ファイル] }
//   コマ絵は続けて [コマ数, 周期, 進め方, おまけのコマ]。進め方は t=いつも w=歩くとき pp=行って戻る r=ちらつき
const ART = {};
const IMG = {};
function loadArt(done) {
  const ids = Object.keys(ART); let left = ids.length; if (!left) return;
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
function drawArt(c, id, t = 0, w = 0) {
  const im = IMG[id]; if (!im) return false; const a = ART[id], f = artFrame(a, t, w);
  if (f < 0) c.drawImage(im, a[1], a[2], a[3], a[4]); else { const fw = im.width / (a[5] + a[8]); c.drawImage(im, f * fw, 0, fw, im.height, a[1], a[2], a[3], a[4]); }
  return true;
}
// 背景。左右反転した絵を交互に並べて、継ぎ目なくスクロールさせる
function drawBgArt(c, id, scroll) {
  const im = IMG[id]; if (!im) return false; const h = 344, w = h * im.width / im.height, o = scroll * .3, k = Math.floor(o / w);
  for (let i = 0; i * w < W + w; i++) { const x = i * w - (o - k * w); c.save(); if ((i + k) % 2) { c.translate(x + w + .5, -10); c.scale(-1, 1); } else c.translate(x, -10); c.drawImage(im, 0, 0, w + .5, h); c.restore(); }
  return true;
}
