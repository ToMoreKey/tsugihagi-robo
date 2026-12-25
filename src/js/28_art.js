// イラスト素材。ビルド時に assets/art.json の中身が入る。無いものは 30_robot.js のコードの絵で描く
//   パーツとザコ: { 'armR_01': [ファイル, x, y, 幅, 高さ] }（関節を原点とした位置）、背景: { 'bg_1': [ファイル] }
//   コマ絵は続けて [コマ数, 周期, 進め方, おまけのコマ]。進め方は t=いつも w=歩くとき pp=行って戻る r=ちらつき
const ART = {};
const ART_BUSY = new Set(), ART_WAIT = new Map(); const ALIAS = {}; let artQ = [], artLive = false, artRedraw = null, artT = 0;
// まだ読めていない絵を使おうとしたら、順番を待たずに読む（want）
const IMG = new Proxy({}, { get: (o, k) => { let v = o[k]; if (!v && ALIAS[k]) { const [id, col] = ALIAS[k]; if (IMG[id]) v = o[k] = tinted(id, col); return v; } if (!v && artLive && ART[k]) want(k); return v; } });
// 読む順番：0=いまの装備・次の相手・ホームの絵、1=クリアしたステージまでと街、2=残り
function artTier(id) {
  if (id.startsWith('title_')) return id.endsWith(tall ? 'tall' : 'wide') ? 0 : 2;
  if (id.startsWith('lulu_')) return id.slice(0, -1) === luluId('') ? 0 : 2;
  const on = S.trip && S.trip.a ? S.trip.st : Math.min(LAST_STAGE, S.cleared + 1), q = +id.replace(/^spin_[a-zA-Z]+/, '').split('_')[1], n = q, at = /^(bg|mob)/.test(id) ? q : stOfSer(q), first = S.start == null;
  if (Number.isNaN(n)) return id === 'bld_mill_2' || id === 'bld_gate_2' ? 0 : /^(npc|bld|bg_town)/.test(id) ? 1 : 2;
  if (SLOTS.some(s => { const m = PARTS[worn(s).p].series; return m === n || (BORROW[m] && BORROW[m][0] === n); }) && !/^(bg|mob)/.test(id)) return 0; if (at === on || (first && isFig(n))) return 0;
  return at >= 1 && at <= S.cleared + 1 && at <= LAST_STAGE ? 1 : 2;
}
function loadArt(done) {
  const a = [[], [], []]; for (const id in ART) if (!ALIAS[id]) a[artTier(id)].push(id); artRedraw = done;
  loadSome(a[0], () => { artLive = true; done(); artQ = [...a[1], ...a[2]]; for (let i = 0; i < 4; i++) artNext(); });
}
// 残りの絵は、4枚ずつ静かに読む。急ぎの絵（want）はこの列を待たない
function artNext() { while (artQ.length) { const id = artQ.shift(); if (Reflect.has(IMG, id) || ART_BUSY.has(id)) continue; fetchArt(id, artNext); return; } }
function want(id) { if (!ART_BUSY.has(id)) fetchArt(id, () => { clearTimeout(artT); artT = setTimeout(artRedraw, 60); }); }
// 読めたら fn を呼ぶ。小さな絵（パーツの札など）だけを描き直すときに使う
function onArt(id, fn) { if (ALIAS[id]) id = ALIAS[id][0]; if (!ART[id]) return; const a = ART_WAIT.get(id); if (a) a.push(fn); else ART_WAIT.set(id, [fn]); }
function fetchArt(id, end) {
  const im = new Image(); ART_BUSY.add(id); im.onload = () => { IMG[id] = im; ART_BUSY.delete(id); const a = ART_WAIT.get(id); ART_WAIT.delete(id); if (a) for (const f of a) f(); end(); };
  im.onerror = () => { setTimeout(() => ART_BUSY.delete(id), 8000); end(); }; im.src = ART[id][0];   // 読めなかった絵は、少しあとに必要になったとき、もう1度読む
}
function loadSome(ids, done) {
  let left = ids.length; if (!left) return done(); const end = () => { if (--left === 0) done(); };
  for (const id of ids) if (ART_BUSY.has(id)) { onArt(id, end); } else fetchArt(id, end);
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
