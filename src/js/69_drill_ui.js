// 練習場の画面。戦闘の画面をそのまま使い、ルルの文・光らせる所・課の終わりの札だけを足す。課の中身は 19_drill.js、計算は 41_drill.js
let DR = null;   // いまの課 { n, les, set:いまの手順の表, i:何番目の手順, run:時間が動いている, from:'' か 'note', log:攻撃の記録, hurt:受けたダメージ, flags:線に残す印, card:札を描く関数, bot:札の中のロボ }
const drillLine = () => tall ? 'まん中の線' : '上の線', drillText = t => t.replace('{line}', drillLine()).replace('{sp}', Math.round(B.sp / B.spNeed * 100)).replace('{d}', DR.log.length ? DR.log[DR.log.length - 1].d : 0);
// 課を始める。from='note' は、ノートからのやり直し（進み具合は変えない）
const drillNo = () => DR.from ? `${DR.n}/${DRILL_N}` : `${courseAt(DR.n)}/${COURSE.length}`;   // いま何番目か。ノートからは8課、はじめての人は4課で数える
function openDrill(n = S.drill.at || 1, from = '') {
  n = Math.max(1, Math.min(DRILL_N, n)); $('modal').hidden = true; if (!from) { S.drill.at = n; save(); } const les = DRILLS[n - 1];
  DR = { n, les, from, log: [], hurt: [], flags: [], swap: {} }; drillFight(les);
}
function drillFight(set) {
  Object.assign(DR, { set, i: -1, run: true, card: null, bot: null, key: '', end: '', fin: 0 }); $('dcard').hidden = true; ride = drillItems(DR.swap); lastRun = { stage: 1, direct: true, hard: false, drill: DR.n };
  enter({ stage: 1, battle: new DrillBattle({ ...DR.les, ...set, free: set === DR.les ? DR.les.free : null }, ride) }); V.intro = 0; V.walk = .9; bgm(DR.les.free ? 'boss' : 's1'); $('skip').textContent = `練習 ${drillNo()}　とばす`; $('skip').setAttribute('aria-label', `練習場 ${DR.n}課「${DR.les.name}」をとばす`);
}
// 練習場から出る。貸し出しのロボを返して、自分のロボに戻す
function drillLeave() { DR = null; ride = null; B = null; setRobo(S); guideHide(); $('dcard').hidden = true; $('battle').classList.remove('drill'); }
// ---- 進め方。時間が止まるたびに、手順が1つ進む
const drillStep = () => DR.set.steps[Math.min(DR.i, DR.set.steps.length - 1)];
// refresh から呼ばれる。戻り値の allow は、押してよい行動（null なら自由）
function drillGuide(cmd) {
  if (DR.card) return null; if (cmd && DR.run) { DR.run = false; DR.i++; } if (cmd && DR.les.free && DR.set === DR.les) { if (CO) guideHide(); return null; }
  if (!cmd) { drillRun(); return { allow: [] }; } const s = drillStep(), key = `${DR.i}s`; if (DR.key !== key || !CO) { DR.key = key; coach(drillText(s.say), s.aim ? s.aim.map(p => `.tg[data-p=${p}]`) : s.act.map(a => '#a-' + a), { strict: true }); } return { allow: s.aim ? [] : s.act };
}
// 時間が動いているあいだの文
function drillRun() { const s = DR.i < 0 ? DR.set.start : drillStep(), key = `${DR.i}r`; if (DR.key === key || DR.card || (DR.i < 0 && !DR.trial && V.t < DR_TITLE)) return; DR.key = key; if (s && s.run) coach(drillText(s.run), [], { face: DR.i < 0 ? 'n' : 'j' }); else guideHide(); }
function drillAct(a) { const s = DR.les.free && DR.set === DR.les ? null : drillStep(); DR.run = true; if (!s) return; if (s.foe) B.plan(s.foe); if (s.flag) DR.flags.push([B.left, s.flag]); if (s.end) DR.end = s.end; }
const drillCanAim = p => { if (!DR) return true; if (DR.card || DR.run) return false; if (DR.les.free && DR.set === DR.les) return true; const s = drillStep(); return !!s && !!s.aim && s.aim.includes(p); };
function drillAim() { const s = drillStep(); if (s && s.aim) DR.i++; }
function drillLog(e) {
  if (e.t === 'act') DR.log.push({ a: e.a, d: e.hits.reduce((a, h) => a + (h.d || 0), 0), wait: B.wait }); if (e.t === 'foe') { DR.hurt.push(e.d); if (DR.end === 'hurt') DR.fin = 1.1; }
  if (e.t === 'fixed') { later(((V.foes[0].act || {}).hit || 0) + .4, () => { V.me.gone = {}; SE.up(); FX.ring(MEPOS[0], MEPOS[1] - 80, '#9fe0b4', 130); meLabel(145, 122, 'ルルが直しました！', '#9fe0b4', 22); refresh(); }); V.hold = Math.max(V.hold, 1.2); }
}
// ---- 縦画面の並び。文はいつも画面の上に出し、自分のロボを隠さない。そのぶん、敵を少し小さくする（卒業試験と、とても低い画面は、本編と同じ並び）
const DR_TEXT = 114, drillTop = () => !!DR && tall && TFLOOR.base > 234 && !!B && B.isBoss && !(DR.les.free && DR.set === DR.les), drillFoe = q => { q[2] = Math.min(q[2], Math.max(.72, (TFLOOR.foe - DR_TEXT) / 146 * (B.def.size || 1))); return q; };
// ---- 絵。課の名前と、行動順の線の上に残す印
const DR_TITLE = 1.5;
function drillDraw(c) {
  const top = !DR.trial && V.t < DR_TITLE; $('battle').classList.toggle('titled', top);   // 課の名前が出ているあいだは、敵の札をかくす
  if (top) { const k = V.t; c.save(); c.globalAlpha = Math.max(0, Math.min(1, k * 5, (DR_TITLE - k) * 4)); c.fillStyle = 'rgba(26,29,36,.88)'; c.fillRect(0, 118, W, 82); c.textAlign = 'center'; c.fillStyle = '#ffcf4a'; c.font = `900 ${tall ? 26 : 32}px ${FONT}`; c.fillText(DR.les.name, W / 2, 174, W - 20); c.fillStyle = '#fff'; c.font = `900 14px ${FONT}`; c.fillText(`ルルの練習場　${drillNo()}`, W / 2, 140); c.restore(); }
  c.save(); if (tall) { c.translate(W / 2, BAND.y); c.rotate(-BAND.tilt); c.translate(-W / 2, 0); }
  if (DR.les.line && DR.run && !DR.card && V.walk <= 0 && V.t > DR_TITLE) { const [x, y, w, h] = tall ? [4, -BAND.h - 4, W - 8, BAND.h * 2 + 8] : axisBox(); c.strokeStyle = '#fff3b0'; c.lineWidth = CALM ? 4 : 4 + 2 * Math.sin(V.rt * 6); c.beginPath(); c.roundRect(x, y, w, h, 13); c.stroke(); }
  if (tall && V.walk <= 0 && !DR.card) drillFlags(c, s => 58 + Math.min(1, s / 5) * (W - 86), 0); c.restore();
}
// 「みぎうで」「ひだりうで」で動いたとき、どこまで行ったか。縦画面では、帯の上に出す
function drillFlags(c, X, y) {
  for (const [s, t] of DR.flags) {
    const x = X(s), b = tall ? y - BAND.h - 9 : y - 21, w = t.length * 11 + 12; c.fillStyle = '#ffcf4a'; c.beginPath(); c.moveTo(x - 5, b + 6); c.lineTo(x + 5, b + 6); c.lineTo(x, tall ? y - 13 : b + 13); c.fill(); if (tall) { c.beginPath(); c.roundRect(x - w / 2, b - 9, w, 17, 8); c.fill(); }
    c.fillStyle = tall ? '#16212b' : '#ffcf4a'; c.font = `900 11px ${FONT}`; c.textAlign = 'center'; c.fillText(t, x, b + (tall ? 4 : 3));
  }
}
// ---- 課の終わり
function drillEnd() {
  guideHide(); if (DR.les.trial && !DR.trial) { drillLoot(); return; } drillPass(DR.n); if (DR.les.free) { drillAll(); return; } drillCard();
}
// 終えた課を覚える。本編で同じ案内を二重に出さないように、見たことにする
function drillPass(n) { const d = S.drill; d.ok[n] = 1; for (const id of DRILLS[n - 1].seen) if (!S.seen.all) S.seen[id] = 1; if (!DR.from) { d.at = courseNext(n); if (!d.at) d.end = 'done'; } save(); }
// 札。画面を回したら、同じ中身で描き直す（DR.card）
function drillBox(fn, last) { DR.card = () => { const d = $('dcard'), b = el('div', 'dc'); DR.bot = null; d.innerHTML = ''; d.append(b); d.hidden = false; fn(b); if (!last) { const q = button('とばす', openSkip, 'dskip'); q.id = 'dr-skip'; b.append(q); } }; guideHide(); DR.card(); $('battle').classList.add('carded'); }
const drillBtns = (...a) => { const r = el('div', 'btns'); r.append(...a.filter(Boolean)); return r; };
const drillBack = () => { drillLeave(); openMenu('help'); };   // ノートへもどる
function drillCard() {
  SE.up(); const { n, les } = DR, d = [...DR.log], hurt = [...DR.hurt]; drillBox(b => {
    b.append(el('p', 'ok', `✓ ${DR.from ? n : courseAt(n)}課 できました！`), el('h2', '', les.key), DRILL_FIG[les.fig](d, hurt), el('p', 'say', brk(les.end))); const to = DR.from ? n + 1 : courseNext(n); if (!to) b.append(el('p', 'sub', 'ほかの練習は「遊び方」に、いつでもあります。')); const nx = button(to ? `つぎへ（${DRILLS[to - 1].name}）` : '旅に出る', () => to ? openDrill(to, DR.from) : drillGo(), 'main'), re = DR.from ? button('ノートへ', drillBack) : button('もう一度', () => openDrill(n, DR.from)); nx.id = 'dr-next'; re.id = 'dr-again'; b.append(drillBtns(re, nx));
  });
}
// 課の終わりの図。戦いの記録の数を、そのまま並べる
const DRILL_FIG = {
  flow: () => figFlow(tall ? 320 : 380, 92),
  weight: d => { const r = d.find(x => x.a === 'armR'), l = d.find(x => x.a === 'armL'), g = el('div', 'fpair'); g.append(figBars([['みぎうで', r.d, String(r.d)], ['ひだりうで', l.d, String(l.d)]], { cap: '攻撃の強さ' }), figBars([['みぎうで', r.wait, `${r.wait.toFixed(1)}秒`], ['ひだりうで', l.wait, `${l.wait.toFixed(1)}秒`]], { cap: '次の番までの長さ' })); return g; },
  broken: (d, h) => { const g = el('div', 'fcol'); g.append(figBars([['壊す前', h[0], `ダメージ ${h[0]}`], ['壊したあと', h[1], `ダメージ ${h[1]}`, 'good']]), figChips([['うで', `攻撃が${DR_ARM}%弱くなる`], ['きゃくぶ', '動きがおそくなる'], ['あたま', '大技が弱くなる']])); return g; },
  guard: (d, h) => figBars([['ガードなし', h[0], `ダメージ ${h[0]}`, 'bad'], ['ガードあり', h[1], `ダメージ ${h[1]}`, 'good']]),
  skill: () => figChips([['あたま＝スキル', '何度でも使える。使うと、しばらく休む', DRILL_BOT.head], ['どうたい＝必殺技', 'ゲージが100%で使える。とても強い', DRILL_BOT.body]]),
  aff: d => { const l = d.find(x => x.a === 'armL'), r = d.find(x => x.a === 'armR'), g = el('div', 'fcol'), up = Object.keys(AFF).map(k => [k, `${Object.keys(AFF[k]).find(a => AFF[k][a] > 1)}に強い`]); g.append(figBars([['▼ ひだりうで（射撃）', l.d, `${l.d} 不利`, 'bad'], ['▲ みぎうで（格闘）', r.d, `${r.d} 有利`, 'good']], { cap: `もとの強さは、どちらも${DR.les.me.power.armR}` }), figChips(up)); return g; },
  swap: () => { const g = el('div', 'fswap'), it = drillItems({ armR: DRILL_LOOT }), ser = q => Object.fromEntries(SLOTS.map(s => [s, PARTS[q[s].p].series])), a = drillItems(), h = tall ? 120 : 112; const one = (q, t) => { const d = el('div'); d.append(figBot(ser(q), 120, h, { tint: tintsOf(q) }), el('b', '', PARTS[q.armR.p].name), el('span', '', `わざ「${ARTS[PARTS[q.armR.p].art].name}」`)); return d; }; g.append(one(a), el('i', '', '→'), one(it)); return g; },
};
// ---- 7課：もらう → 付け替える → ためす
function drillLoot() {
  SE.drop(); const broke = PARTS[DRILL_LOOT].slot, sure = 'legs_0' + PARTS[DRILL_LOOT].series; drillBox(b => {
    const g = el('div', 'dgot'), one = (id, t, cls) => { const d = el('div', cls), cv = el('canvas'); d.append(cv, el('b', '', PARTS[id].name), el('span', '', SLOT_NAME[PARTS[id].slot]), el('small', '', t)); partIcon(cv, id, 76); g.append(d); };
    one(sure, 'ボスに勝つと\n必ず1個'); one(DRILL_LOOT, `壊した部位は\n${pct(EXTRA_DROP)}で、もう1個`, 'hot1'); b.append(el('h2', '', 'パーツを2個、うばった！'), g, el('p', 'say', `壊した「${SLOT_NAME[broke]}」は、${BREAK_WEIGHT}倍もらいやすくなります。`)); const nx = button('付け替えてみる', drillSwap, 'main'); nx.id = 'dr-swap'; b.append(drillBtns(nx));
  });
}
function drillSwap(on) {
  if (on === true) { DR.swap = { armR: DRILL_LOOT }; ride = drillItems(DR.swap); V.tint = tintsOf(ride); SE.equip(); buzz(30); } const old = PARTS[DRILL_BOT.armR], now = PARTS[DRILL_LOOT]; on = on === true;
  drillBox(b => {
    b.classList.add('two2'); const cv = el('canvas'), w = tall ? 200 : 210, h = tall ? 210 : 236, t = el('div', 'dsw'), its = ride, row = (n, x, y) => { const r = el('p', 'row'); r.append(el('span', '', n), el('b', on ? 'was' : '', x), el('i', '', '→'), el('b', on ? 'now' : '', y)); return r; }; b.append(cv, t);
    DR.bot = { c: fitCanvas(cv, w, h), w, h, x: w / 2 - 6, y: h - 16, s: (h - 30) / 172, ser: seriesOf(), tint: tintsOf(its), kai: {}, gold: {}, pop: on && !CALM ? { slot: 'armR', k: 0 } : null, cheer: on ? .8 : 0 };
    t.append(el('h2', '', on ? '姿も、わざも変わりました！' : '「みぎうで」を付け替えよう'), row(SLOT_NAME.armR, old.name, now.name), row('わざ', ARTS[old.art].name, ARTS[now.art].name), el('p', 'say', brk(on ? '「わざ」は、パーツごとにちがいます。' : 'うばったパーツは、いつでも付け替えられます。')));
    const go = on ? button('ためしてみる', drillTrial, 'main') : button('付け替える', () => drillSwap(true), 'blue'); go.id = on ? 'dr-try' : 'dr-equip'; if (!on) go.classList.add('hl'); t.append(drillBtns(go));
  });
}
function drillTrial() { DR.trial = true; DR.flags = []; $('battle').classList.remove('carded'); drillFight(DR.les.trial); }
// ---- 8課：卒業。覚えたことを1画面で見せる
function drillAll() {
  SE.win(); drillBox(b => {
    b.classList.add('all'); const g = el('ol', 'dall'); DRILLS.slice(0, -1).forEach((l, i) => { const li = el('li', S.drill.ok[i + 1] ? '' : 'no'); li.append(el('i', '', S.drill.ok[i + 1] ? '✓' : '・'), el('span', '', l.key)); g.append(li); });
    b.append(el('p', 'ok', '卒業試験 合格！'), el('h2', '', DR.from ? '練習は、いつでもできます' : 'これで、旅に出られます！'), g, el('p', 'say', 'わすれたら「遊び方」で、見直せます。')); const go = button(DR.from ? 'ノートへもどる' : 'ステージ1へ', DR.from ? drillBack : drillGo, 'main'); go.id = 'dr-go'; b.append(drillBtns(go));
  }, true);
}
// 練習場を出て、ステージ1を選ぶ画面へ
function drillGo() { drillLeave(); bgm('garage'); openStages(1); tipNow(); }
// ---- とばす
function openSkip() {
  if (!DR) return; const { n, les, from } = DR; modal(`練習場　${drillNo()}　${les.name}`, d => {
    if (from) { const q = button('ノートへもどる', () => { $('modal').hidden = true; drillBack(); }); q.id = 'skip-note'; const g = button('練習を続ける', closeModal, 'go2'); d.append(pauseOpt(), q, g); return; }
    d.append(el('p', '', 'とばしても、困ったところは、旅のとちゅうで教えます。練習場には、メニューの「遊び方」から、いつでも来られます。')); const r = el('div', 'opts'), one = button('この課をとばす', () => { $('modal').hidden = true; drillSkip(n); }), all = button('全部とばして、旅に出る', () => { $('modal').hidden = true; drillSkip(0); }), go = button('練習を続ける', closeModal, 'go2'); one.id = 'skip-one'; all.id = 'skip-all'; go.id = 'skip-no'; r.append(pauseOpt(), one, all); d.append(r, go);
  });
}
function drillSkip(n) { if (n && courseNext(n)) { openDrill(courseNext(n)); return; } S.drill.at = 0; S.drill.end = 'skip'; save(); drillLeave(); openHome(); }
// ---- 練習場ができる前から遊んでいる人へのお知らせ。1回だけ出す
const drillNews = () => S.drill && !S.drill.said;
function openDrillNews() {
  S.drill.said = 1; save(); modal('ルルの練習場ができました', d => {
    d.append(el('p', '', `戦いの基本を、1つずつためせる場所です。全部で${DRILL_N}課。貸し出しのロボで遊ぶので、いまのパーツやネジは変わりません。`), el('p', 'sub', 'メニューの「遊び方」から、いつでも入れます。')); const r = el('div', 'opts'), go = button('練習場へ行く', () => { $('modal').hidden = true; openDrill(1, 'note'); }, 'go2'); go.id = 'dr-visit'; r.append(button('あとで', closeModal), go); d.append(r);
  });
}
// 毎コマ。札の中のロボを動かす
function drillFrame(dt) { if (DR && DR.bot) idleDraw(dt, DR.bot); }
