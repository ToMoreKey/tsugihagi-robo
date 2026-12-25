// 図と、動く見本。練習場の札（69_drill_ui.js）と、ルルのノート（82_note.js）で使う。数字は、すべてデータから入れる
// ---- 動く絵。見えているあいだだけ動かす。「動きをへらす」では、still の時刻の1枚を出す
let figLive = [];
function figCv(w, h, draw, still = 0) { const cv = el('canvas', 'figcv'), q = { cv, c: fitCanvas(cv, w, h), w, h, t: still, draw }; draw(q.c, still, w, h); if (!CALM) figLive.push(q); return cv; }
function figTick(dt) { if (!figLive.length) return; figLive = figLive.filter(q => q.cv.isConnected); for (const q of figLive) { if (q.cv.offsetParent === null) continue; q.t += dt; q.c.clearRect(0, 0, q.w, q.h); q.draw(q.c, q.t, q.w, q.h); } }
// 横棒で、数のちがいを見せる。rows = [[名前, 値, 値の文, 印]]。印は good・bad・''（色だけでなく、名前と数でも分かるようにする）
function figBars(rows, { cap = '' } = {}) {
  const g = el('div', 'fbars'), m = Math.max(...rows.map(r => r[1]), 1); for (const [name, v, text, cls = ''] of rows) { const i = el('i'), u = el('u'); u.style.width = Math.max(4, v / m * 100) + '%'; i.append(u); g.append(el('b', '', name), i, el('span', cls, text)); g.lastChild.previousSibling.className = cls; } if (cap) g.append(el('small', '', cap)); return g;
}
// 小さな札を横に並べる。a = [[上の字, 下の字, パーツの絵の番号]]
function figChips(a) { const g = el('div', 'fchips'); for (const [t, s, id] of a) { const d = el('div'); if (id) { const cv = el('canvas'); d.append(cv); partIcon(cv, id, 52); } d.append(el('b', '', t), el('span', '', brk(s))); g.append(d); } return g; }
// 行動順の線の、小さな見本。marks = [[秒, 'me' か 'foe' か 'big', 文字]]
function figLine(c, x, y, w, marks, secs = 5) {
  const X = s => x + Math.max(0, Math.min(1, s / secs)) * w; c.textAlign = 'center'; c.font = `900 11px ${FONT}`; c.fillStyle = '#c9d3da'; c.fillText('いま', x - 2, y - 15); c.strokeStyle = '#5b6670'; c.lineWidth = 4; c.lineCap = 'round'; c.beginPath(); c.moveTo(x, y); c.lineTo(x + w, y); c.stroke(); for (let i = 0; i <= secs; i++) { c.fillStyle = i ? '#5b6670' : '#ffcf4a'; c.fillRect(X(i) - 1.5, y - 7, 3, 14); }
  for (const [s, k, t] of marks) { cc(c, X(s), y, k === 'big' ? 14 : 11, { me: '#2f7fb8', foe: '#b5622a', big: '#e0301e' }[k], '#fff', 2); c.fillStyle = '#fff'; c.font = `900 11px ${FONT}`; c.fillText(t || { me: '自', foe: '敵', big: '大' }[k], X(s), y + 4); }
}
// 時間が止まるしくみ：線が進む → 止まる → 押す → また進む
const figFlow = (w = 330, h = 92) => figCv(w, h, (c, t) => {
  const p = t % 4.4, run = p < 2, s = run ? 3.4 * (1 - p / 2) : p < 3.5 ? 0 : 3.4 * ((p - 3.5) / .9), stop = !run && p < 3.5; figLine(c, 38, 34, w - 118, [[Math.max(0, s), 'me']]);
  c.font = `900 13px ${FONT}`; c.textAlign = 'center'; const label = stop ? '時間が止まる' : run ? 'ゲージがたまる' : '時間が動きだす'; rr(c, 14, h - 32, w - 108, 24, 12, stop ? '#ffcf4a' : '#30444f', null, 0); c.fillStyle = stop ? '#16212b' : '#fff3d6'; c.fillText(label, 14 + (w - 108) / 2, h - 15);
  const press = p > 2.7 && p < 3.2; cc(c, w - 40, 46, press ? 26 : 29, stop ? '#22333f' : '#1c2832', stop ? '#ffcf4a' : '#4a606c', 4); c.fillStyle = stop ? '#fff3d6' : '#7d8c96'; c.font = `900 10.5px ${FONT}`; c.fillText('みぎうで', w - 40, 50); if (stop && p > 2.35) figHand(c, w - 34 + (press ? 0 : 5), 54 + (press ? 0 : 8), .8);
}, 2.9);
// 指の印
function figHand(c, x, y, k = 1) { c.save(); c.translate(x, y); c.scale(k, k); c.lineJoin = 'round'; c.lineWidth = 3; c.strokeStyle = '#16212b'; c.fillStyle = '#fff'; c.beginPath(); c.roundRect(-5, 0, 10, 26, 5); c.roundRect(-9, 17, 28, 20, 8); c.stroke(); c.fill(); c.beginPath(); c.roundRect(-3.5, 1.5, 7, 26, 3.5); c.fill(); c.restore(); }
// ロボの全身を1体。ser は系列の番号5つ
function figBot(ser, w, h, { flip = false, tint = null } = {}) { return figCv(w, h, (c, t) => { const k = (h - 14) / 178 * fitS(ser, 168); drawIdle(c, w / 2 - (flip ? -4 : 4) * k, h - 8, k, ser, { t, tint }, flip); }, 0); }
