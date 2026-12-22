// イラスト素材。ビルド時に assets/art.json の中身が入る。無いものは 30_robot.js のコードの絵で描く
//   パーツとザコ: { 'armR_01': [ファイル, x, y, 幅, 高さ] }（関節を原点とした位置）、背景: { 'bg_1': [ファイル] }
const ART = {};
const IMG = {};
function loadArt(done) {
  const ids = Object.keys(ART); let left = ids.length; if (!left) return;
  for (const id of ids) { const im = new Image(), end = () => { if (--left === 0) done(); }; im.onload = () => { IMG[id] = im; end(); }; im.onerror = end; im.src = ART[id][0]; }
}
function drawArt(c, id) { const im = IMG[id]; if (!im) return false; const [, x, y, w, h] = ART[id]; c.drawImage(im, x, y, w, h); return true; }
// 背景。左右反転した絵を交互に並べて、継ぎ目なくスクロールさせる
function drawBgArt(c, id, scroll) {
  const im = IMG[id]; if (!im) return false; const h = 344, w = h * im.width / im.height, o = scroll * .3, k = Math.floor(o / w);
  for (let i = 0; i * w < W + w; i++) { const x = i * w - (o - k * w); c.save(); if ((i + k) % 2) { c.translate(x + w + .5, -10); c.scale(-1, 1); } else c.translate(x, -10); c.drawImage(im, 0, 0, w + .5, h); c.restore(); }
  return true;
}
