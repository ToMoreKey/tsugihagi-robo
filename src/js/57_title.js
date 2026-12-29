// タイトル画面と、オプション（画面の向き・音）、クレジット
let TT = null;   // タイトルの動き { t: 時刻, c: 描く先 }
const TITLE_COL = [['#e2574c', '#8d2a22'], ['#f0a63a', '#9c5f12'], ['#4fae6a', '#226b3a'], ['#4a94d6', '#1f5688'], ['#8a6fd0', '#4d3a8a'], ['#d9dde4', '#7d8794'], ['#ffcf4a', '#a87a12']];
function openTitle() { B = null; TT = { t: 0, c: null }; V = { scroll: 0 }; guideHide(); $('modal').hidden = true; $('mpane').innerHTML = ''; bgm('title'); show('title'); putTitle(); }
function putTitle() {
  for (const [k, u] of [['go', 'go'], ['opt', 'opt'], ['credit', 'opt'], ['note', 'note']]) { const a = ART['title_ui_' + u]; const e = $('t-' + k); if (a && !e.classList.contains('ui')) { const im = new Image(); im.onload = () => { e.style.setProperty('--ui', `url("${im.src}")`); e.classList.add('ui'); }; im.src = a[0]; } }
  const fresh1 = S.start == null; $('t-go').textContent = fresh1 ? 'はじめる' : 'つづきから';
  $('t-note').textContent = fresh1 ? '' : drillDue(S) ? `ルルの練習場　${courseAt(S.drill.at)}/${COURSE.length}` : `ロボLv${S.rl}　${S.cleared >= LAST_STAGE ? '全ステージクリア' : `ステージ${S.cleared + 1}に挑戦中`}`;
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
// 景色・ロボ・手前の飾りを別の層にして、少しずつずらして動かす。「動きをへらす」では止める
function drawTitle(dt) {
  if (!TT.c || TT.w !== W || TT.h !== H) { TT.c = fitCanvas($('ttcv'), W, H); TT.w = W; TT.h = H; }
  const c = TT.c, v = tall ? 'tall' : 'wide', bg = IMG['title_bg_' + v], fr = IMG['title_front_' + v], lg = IMG['title_logo_' + v]; TT.t += dt; idleT += dt;
  const t = TT.t, sway = CALM ? 0 : Math.sin(t * .28), nod = CALM ? 0 : Math.sin(t * .19 + 1), fl = tall ? H - 196 : H - 42;
  const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#7f97b3'); g.addColorStop(.5, '#f3c79a'); g.addColorStop(1, '#4a3a30'); c.fillStyle = g; c.fillRect(0, 0, W, H);
  if (bg) { const k = Math.max(W * 1.05 / bg.width, H * 1.03 / bg.height), w = bg.width * k, h = bg.height * k; c.drawImage(bg, (W - w) * (tall ? .42 : .3) - sway * 7, H - h - nod * 1.5 + 1.5, w, h); }
  dust(c, t, fl); 
  const front = () => { if (!fr) return; const w = W * (tall ? 1.16 : 1.3), h = w * fr.height / fr.width, y = tall ? fl - h * .3 : H + 8 - h; c.drawImage(fr, (W - w) * (tall ? .5 : .95) + sway * 13, y + nod * 2.5, w, h); };
  const bot = (x, s, ser, o) => drawIdle(c, x + sway * 3, fl + nod, s, ser, { t: idleT, ...o }, 0, 0, {});
  if (S.start == null) FIG.forEach((n, i) => bot(tall ? 62 + i * 90 : 156 + i * Math.min(118, (W - 482) / 3), tall ? .82 : W < 780 ? .8 : .96, serAll(n)));   // はじめての人には、選べる4体を見せる
  else {
    const its = wornAll(), pals = residents(S).map(r => r.st).filter((v, i, a) => a.indexOf(v) === i).slice(-3), x = tall ? W * .6 : W * .42;
    pals.forEach((p, i) => { c.save(); c.translate(x - (tall ? 104 : 122) - i * (tall ? 52 : 74) + sway * 3, fl + nod); c.scale(-1, 1); drawMob(c, 0, 0, tall ? .72 : .86, { t: t + i * .4 }, p); c.restore(); });
    bot(x, (tall ? Math.min(1.55, (fl - 250) / 165) : 1.2) * fitS(seriesOf(), 182), seriesOf(), { shine: shinesOf(its), tint: tintsOf(its), kai: kaiSet(its) });
  }
  front();
  if (tall) { const d = c.createLinearGradient(0, H - 210, 0, H); d.addColorStop(0, 'rgba(20,14,12,0)'); d.addColorStop(1, 'rgba(20,14,12,.6)'); c.fillStyle = d; c.fillRect(0, H - 210, W, 210); }
  if (lg) { TT.lg = TT.lg || t; const k = CALM ? 1 : Math.min(1, (t - TT.lg) * 2.6), pop = k < 1 ? k * (1 + Math.sin(k * 3.14) * .35) : 1, w = tall ? Math.min(W - 24, 366) : Math.min(560, W - 60), h = w * lg.height / lg.width; if (k > 0) { c.save(); c.translate(W / 2, (tall ? (H < 720 ? 14 : 26) : 12) + h / 2 + (CALM ? 0 : Math.sin(t * .9) * 1.6)); c.rotate(CALM ? 0 : Math.sin(t * .6) * .006); c.scale(pop, pop); c.drawImage(lg, -w / 2, -h / 2, w, h); c.restore(); } }
  else if (t > 4) { if (tall) drawLogo(c, W / 2, H < 720 ? 72 : 92, 1.06, t - 4); else drawLogo(c, W / 2, 70, Math.min(1.12, (W - 60) / 540), t - 4); }   // 絵が読めないとき
}
// 朝日にうかぶ、金色のほこり
function dust(c, t, fl) { if (CALM) return; c.save(); c.globalCompositeOperation = 'lighter'; for (let i = 0; i < 16; i++) { const u = (t * (.03 + i % 5 * .008) + i * .37) % 1, x = (i * 97.3 + Math.sin(t * .5 + i) * 26 + W) % W, y = fl - u * (fl - 60); c.fillStyle = `rgba(255,206,120,${(Math.sin(u * 3.14) * .5).toFixed(3)})`; c.beginPath(); c.arc(x, y, 1.1 + i % 3 * .6, 0, 7); c.fill(); } c.restore(); }
// ---- オプション。タイトルとメニューの「設定」で、同じものを使う
const VIEWS = [['auto', '自動'], ['tall', '縦'], ['wide', '横']], VIEW_NOTE = { auto: 'スマホの持ち方に合わせて、縦と横が切り替わる。', tall: 'いつでも縦画面で表示する。', wide: 'いつでも横画面で表示する。' };
function viewRows(d) {
  const g = el('div', 'seg'), p = el('p', 'sub', ''), put = () => { for (const b of g.children) b.setAttribute('aria-pressed', b.dataset.v === S.opt.view); p.textContent = VIEW_NOTE[S.opt.view]; };
  for (const [k, name] of VIEWS) { const b = button(name, () => { S.opt.view = k; save(); holdView(); layout(); put(); }); b.dataset.v = k; b.id = 'view-' + k; g.append(b); } put(); d.append(el('h3', '', '画面の向き'), g, p);
}
// 音楽・効果音・環境音は、別々に切・1〜5。4が、はじめの大きさ
function soundRows(d) {
  const vols = el('div', 'vols'), g = el('div', 'opts snd');
  for (const [k, name] of [['bgm', '音楽'], ['se', '効果音'], ['amb', '環境音']]) {
    const r = el('div', 'vol'), put = () => { const v = volOf(k); for (const b of r.querySelectorAll('button')) { b.setAttribute('aria-pressed', +b.dataset.v === v); b.classList.toggle('on', +b.dataset.v > 0 && +b.dataset.v <= v); } }; r.append(el('span', '', name));
    for (let i = 0; i <= 5; i++) { const b = button(i ? String(i) : '切', () => { S.opt[k] = i; save(); put(); if (k === 'se' && i) SE.hit('iron', true); }); b.dataset.v = i; b.id = `vol-${k}-${i}`; b.setAttribute('aria-label', `${name} ${i || '切'}`); r.append(b); } put(); vols.append(r);
  }
  const b = el('button', '', ''), put = () => { b.textContent = `振動　${S.opt.vib ? 'ON' : 'OFF'}`; b.setAttribute('aria-pressed', !!S.opt.vib); }; put(); b.id = 'opt-vib'; b.onclick = () => { S.opt.vib = !S.opt.vib; save(); audioOn(); put(); SE.tap(); buzz(40); }; g.append(b);
  const vr = el('div', 'vrow'); vr.append(g, el('p', 'sub', '振動は、対応しているスマホだけで働く。')); d.append(el('h3', '', '音と振動'), vols, el('p', 'sub', '環境音は、風や波など、戦う場所と街の音。'), vr);
}
// 戦いの一時停止から開く。戦いの間に変えて困らないものだけ。閉じると、一時停止にもどる
function openPauseOption() {
  modal('オプション', d => { d.classList.add('popt'); for (const f of [soundRows, viewRows, easeRows, wishRows]) { const x = el('div'); f(x); d.append(x); } const b = button('一時停止へもどる', closeModal, 'go2'); b.id = 'popt-back'; return b; }); modalBack = openPause;
}
const pauseOpt = () => { const b = button('オプション', openPauseOption); b.id = 'pause-opt'; return b; };
function openOption() { modal('オプション', d => { d.classList.add('trio'); for (const f of [viewRows, luluRows, soundRows]) { const x = el('div'); f(x); d.append(x); } }); }
// ---- クレジット。タイトルとメニューの「設定」から開く（構成は「鐘鳴りのダンジョン」と同じ）。素材の作り方を変えたら、ここも直す
const CREDITS = [
  ['企画・制作', 'ToMoreKey'],
  ['イラスト（ロボ・人物・敵・街・背景）', '画像生成AI（Google Gemini）で生成し、制作者が選定・調整'],
  ['音楽', '音楽生成AI（Google Gemini）で生成し、制作者が選定・調整'],
  ['効果音', 'ゲーム内で合成（外部の音源は使っていません）'],
  ['プログラム・制作補助', 'Claude（Anthropic）'],
  ['コラボ', '「鐘鳴りのダンジョン」（ToMoreKey）'],
];
const CONTACT = '';   // お問い合わせ先。tools/build.py が入れる。空なら欄ごと出さない。押すとメールアプリが開き、長押しでコピーもできる
function openCredits() { modal('クレジット', d => { d.classList.add('credit'); for (const [h, t] of CREDITS) d.append(el('h3', '', h), el('p', '', t)); if (CONTACT) { const m = el('a', 'mail', CONTACT); m.href = 'mailto:' + CONTACT; d.append(el('h3', '', 'お問い合わせ'), m); } d.append(el('p', 'sub', 'この作品はフィクションです。登場する人物・団体・出来事は架空のものです。'), el('p', 'sub', '© 2026 ToMoreKey')); }); }
