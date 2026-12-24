// タイトル画面と、オプション（画面の向き・音）
let TT = null;   // タイトルの動き { t: 時刻, c: 描く先 }
const TITLE_COL = [['#e2574c', '#8d2a22'], ['#f0a63a', '#9c5f12'], ['#4fae6a', '#226b3a'], ['#4a94d6', '#1f5688'], ['#8a6fd0', '#4d3a8a'], ['#d9dde4', '#7d8794'], ['#ffcf4a', '#a87a12']];
function openTitle() { B = null; TT = { t: 0, c: null }; V = { scroll: 0 }; guideHide(); $('modal').hidden = true; $('mpane').innerHTML = ''; bgm('garage'); show('title'); putTitle(); }
function putTitle() {
  const fresh1 = S.start == null; $('t-go').textContent = fresh1 ? 'はじめる' : 'つづきから';
  $('t-note').textContent = fresh1 ? '' : `ロボLv${S.rl}　${S.cleared >= LAST_STAGE ? '全ステージクリア' : `ステージ${S.cleared + 1}に挑戦中`}`;
}
// ロゴ。1文字ずつ色のちがう鉄板を、糸でぬい合わせる
function drawLogo(c, x, y, s, t) {
  const rows = tall ? ['ツギハギ', 'ロボ！'] : ['ツギハギロボ！'], step = 74; let n = 0; c.save(); c.translate(x, y); c.scale(s, s); c.lineJoin = 'round'; c.textAlign = 'center';
  for (const sew of [false, true]) { n = 0; rows.forEach((row, r) => [...row].forEach((ch, i) => {
    const k = n++; if (sew) { if (i < row.length - 1 && t > .08 * k + .5) stitch(c, (i - (row.length - 1) / 2 + .5) * step, r * 84); return; }
    const q = CALM ? 1 : Math.min(1, Math.max(0, (t - .08 * k) * 3.2)), pop = q < 1 ? q * (1 + Math.sin(q * 3.14) * .5) : 1, [a, b] = TITLE_COL[k % 7], tilt = [-.07, .05, -.03, .06, -.05, .04, .09][k % 7]; if (q <= 0) return;
    c.save(); c.translate((i - (row.length - 1) / 2) * step, r * 84 + [0, 5, -3, 4, -2, 3, -4][k % 7]); c.rotate(tilt); c.scale(pop, pop);
    rr(c, -37, -37, 74, 74, 13, INK, INK, 7); rr(c, -36, -36, 72, 72, 12, b, null, 0); rr(c, -36, -38, 72, 70, 12, a, null, 0); c.fillStyle = 'rgba(255,255,255,.24)'; c.beginPath(); c.roundRect(-30, -33, 60, 13, 6); c.fill();
    for (const [u, v] of [[-28, 24], [28, 24]]) cc(c, u, v, 3.2, 'rgba(22,33,43,.55)', null);
    c.font = `900 52px ${FONT}`; c.strokeStyle = INK; c.lineWidth = 11; c.strokeText(ch, 0, 17); c.fillStyle = '#fff8e6'; c.fillText(ch, 0, 17); c.restore();
  })); } c.restore();
}
function stitch(c, x, y) { c.save(); c.translate(x, y); c.lineCap = 'round'; for (const [col, w] of [[INK, 7], ['#ffcf4a', 3.4]]) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); for (const v of [-22, 0, 22]) { c.moveTo(-9, v - 3); c.lineTo(9, v + 3); } c.stroke(); } c.restore(); }
function drawTitle(dt) {
  if (!TT.c || TT.w !== W || TT.h !== H) { TT.c = fitCanvas($('ttcv'), W, H); TT.w = W; TT.h = H; }
  const c = TT.c, t = TT.t += dt, st = Math.max(1, Math.min(LAST_STAGE, S.cleared)), go = !CALM, fl = tall ? H - 218 : FLOOR, z = tall ? fl / FLOOR : 1; if (go) V.scroll += dt * 46;
  c.save(); c.translate(-(z - 1) * W / 2, 0); c.scale(z, z); scene(c, st, t); ambient(c, st, t, false); c.restore();
  if (tall) { const g = c.createLinearGradient(0, fl + 8, 0, fl + 96); g.addColorStop(0, 'rgba(15,23,30,0)'); g.addColorStop(1, 'rgba(15,23,30,.88)'); c.fillStyle = g; c.fillRect(0, fl + 8, W, H); }
  const walk = go ? t : 0;
  if (S.start == null) FIG.forEach((n, i) => drawRobot(c, tall ? 62 + i * 90 : 72 + i * (W - 424) / 3, fl + 4, tall ? .82 : W < 780 ? .8 : .96, serAll(n), { t: t + i, walk: go ? t + i * .3 : 0 }));   // はじめての人には、選べる4体を見せる
  else {
    const its = wornAll(), pals = residents(S).map(r => r.st).filter((v, i, a) => a.indexOf(v) === i).slice(-3), x = tall ? W * .6 : W * .4;
    pals.forEach((p, i) => { c.save(); c.translate(x - (tall ? 104 : 122) - i * (tall ? 52 : 74), fl + 4); c.scale(-1, 1); drawMob(c, 0, 0, tall ? .72 : .86, { t: t + i * .4, walk }, p); c.restore(); });
    drawRobot(c, x, fl + 4, (tall ? Math.min(1.55, (fl - 250) / 165) : 1.12) * fitS(seriesOf(), 182), seriesOf(), { t, walk, gold: goldOf(its), tint: tintsOf(its), kai: kaiSet(its) });
  }
  ambient(c, st, t, true); if (tall) drawLogo(c, W / 2, H < 720 ? 72 : 92, 1.06, t); else drawLogo(c, W / 2, 70, Math.min(1.12, (W - 60) / 540), t);
}
// ---- オプション。タイトルとメニューの「設定」で、同じものを使う
const VIEWS = [['auto', '自動'], ['tall', '縦'], ['wide', '横']], VIEW_NOTE = { auto: 'スマホの持ち方に合わせて、縦と横が切り替わる。', tall: 'いつでも縦画面で表示する。', wide: 'いつでも横画面で表示する。' };
function viewRows(d) {
  const g = el('div', 'seg'), p = el('p', 'sub', ''), put = () => { for (const b of g.children) b.setAttribute('aria-pressed', b.dataset.v === S.opt.view); p.textContent = VIEW_NOTE[S.opt.view]; };
  for (const [k, name] of VIEWS) { const b = button(name, () => { S.opt.view = k; save(); holdView(); layout(); put(); }); b.dataset.v = k; b.id = 'view-' + k; g.append(b); } put(); d.append(el('h3', '', '画面の向き'), g, p);
}
function soundRows(d) {
  const g = el('div', 'opts snd'), tg = (k, name) => { const b = el('button', '', ''), put = () => { b.textContent = `${name}　${S.opt[k] ? 'ON' : 'OFF'}`; b.setAttribute('aria-pressed', !!S.opt[k]); }; put(); b.id = 'opt-' + k; b.onclick = () => { S.opt[k] = !S.opt[k]; save(); audioOn(); put(); SE.tap(); if (k === 'vib') buzz(40); }; g.append(b); };
  tg('bgm', '音楽'); tg('se', '効果音'); tg('vib', '振動'); d.append(el('h3', '', '音と振動'), g, el('p', 'sub', '振動は、対応しているスマホだけで働きます（iPhoneは非対応）。'));
}
function openOption() { modal('オプション', d => { d.classList.add('trio'); for (const f of [viewRows, luluRows, soundRows]) { const x = el('div'); f(x); d.append(x); } }); }
