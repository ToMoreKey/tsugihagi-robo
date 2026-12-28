// 長く遊ぶ楽しみの画面。見た目の変更・広場・挑戦・アルバム・パーツの思い出・勝ち抜き戦。計算は 18_extra.js の後ろ半分
// ---- 見た目の変更。性能はそのままで、図鑑にあるパーツの姿にする。貸し出しのロボ（練習場・ためし乗り）では使わない
const skinId = s => { const id = !ride && ((S.mem || {}).skin || {})[s]; return id && PARTS[id] && S.book[id] && openSer(PARTS[id].series) ? id : null; }, shownId = s => skinId(s) || worn(s).p;
function skinPane(box) {
  const m = memOf(S), g = el('div', 'look'), l = el('div'), r = el('div'), w = tall ? 260 : 200, h = tall ? 190 : 232, cv = el('canvas', 'pv'), c = fitCanvas(cv, w, h), slots = el('div', 'lkslots'), list = el('div', 'skins'), note = el('p', 'sub'), todo = new Map(), eye = new IntersectionObserver(a => { for (const e of a) if (e.isIntersecting && todo.has(e.target)) { todo.get(e.target)(); todo.delete(e.target); } }, { rootMargin: '80px' });
  const pic = () => { const its = wornAll(), ser = seriesOf(); c.clearRect(0, 0, w, h); for (const s of SLOTS) if (!IMG[`${s}_0${ser[s]}`]) onArt(`${s}_0${ser[s]}`, () => { if (cv.isConnected) pic(); }); drawRobot(c, w / 2 - 8, h - 14, h / 200 * fitS(ser, 176), ser, { t: 1, shine: shinesOf(its), tint: tintsOf(its), kai: kaiSet(its) }); };
  const put = () => {
    for (const b of slots.children) b.setAttribute('aria-pressed', b.dataset.s === LK.slot); list.innerHTML = ''; const now = m.skin[LK.slot] || '', ids = Object.keys(S.book).filter(id => PARTS[id] && PARTS[id].slot === LK.slot && partOn(id)).sort((a, b) => PARTS[a].series - PARTS[b].series); note.textContent = now ? `見た目：${PARTS[now].name}　性能：${partName(worn(LK.slot))}` : `性能も見た目も「${partName(worn(LK.slot))}」。`;
    for (const id of ['', ...ids]) { const b = el('button', ''), q = el('canvas'); if (id) { b.append(q); todo.set(q, () => partIcon(q, id, 44)); eye.observe(q); b.setAttribute('aria-label', PARTS[id].name); } else b.append(el('b', '', 'そのまま')); b.dataset.id = id; b.setAttribute('aria-pressed', id === now); b.onclick = () => { audioOn(); if (id) m.skin[LK.slot] = id; else delete m.skin[LK.slot]; save(); id ? SE.sew() : SE.tap(); const y = list.scrollTop; put(); list.scrollTop = y; }; list.append(b); }
    pic();
  };
  for (const s of SLOTS) { const b = button(SLOT_NAME[s], () => { LK.slot = s; put(); }); b.dataset.s = s; slots.append(b); }
  l.append(cv); r.append(slots, note, list, el('p', 'sub', '強さ・わざ・重さは変わらない。図鑑にあるパーツの姿を選べる。')); g.append(l, r); box.append(g); put();
}
// ---- 広場。いまの姿を写して、街に3体までかざる
function parkPane(box) {
  const m = memOf(S), g = el('div', 'park'); LK.at = Math.min(LK.at || 0, PARK_MAX - 1);
  for (let i = 0; i < PARK_MAX; i++) { const x = m.park[i], b = el('div', 'pk'), cv = el('canvas'), c = fitCanvas(cv, 104, 116); if (x) { const its = lookItems(x), ser = Object.fromEntries(SLOTS.map(s => [s, PARTS[its[s].p].series])), pic = () => { c.clearRect(0, 0, 104, 116); for (const s of SLOTS) if (!IMG[its[s].p]) onArt(its[s].p, () => { if (cv.isConnected) pic(); }); drawRobot(c, 50, 108, .56 * fitS(ser, 176), ser, { t: 1, shine: shinesOf(its), tint: tintsOf(its) }); }; pic(); } b.append(cv, el('b', '', x ? x.n || 'ツギハギのロボ' : '空き')); const s = button(x ? 'かざり直す' : 'かざる', () => { const v = lookFrom(wornAll(), m.skin, S.name); if (x) m.park[i] = v; else m.park.push(v); save(); SE.up(); toast('広場にかざった。街で見られます'); re(); }); s.dataset.i = i; s.disabled = !x && i > m.park.length; b.append(s); if (x) b.append(button('はずす', () => { m.park.splice(i, 1); save(); re(); }, 'thin')); g.append(b); }
  const re = () => { box.innerHTML = ''; parkPane(box); }, n = chalSum(S), nx = PARK_DECO.find(d => d[0] > n); box.append(g, el('p', 'sub', `いまの姿を写して、街の広場にかざる。飾り：${PARK_DECO.filter(d => d[0] <= n).map(d => d[2]).join('・') || 'まだない'}${nx ? `　（ボスの挑戦 ${n}/${nx[0]}で「${nx[2]}」）` : '　全部そろった！'}`));
}
// 街の画面の、いちばん手前に並べる
function drawPark(c, t) {
  const m = S.mem || {}, on = decoOn(S), y = tall ? townY(1) - 70 : 326, k = tall ? .42 : .4; if (!(m.park || []).length && !on.length) return; const X = i => tall ? W * [.25, .5, .75][i] : 12 + lotW() * [2, 3.5, 5][i] * LOTS.length / 7;
  if (on.includes('flower')) for (let i = 0; i < 9; i++) { const x = W * (.03 + i * .118); c.strokeStyle = '#4c8a45'; c.lineWidth = 2; c.beginPath(); c.moveTo(x, y + 8); c.lineTo(x + Math.sin(t + i) * 1.5, y - 3); c.stroke(); cc(c, x + Math.sin(t + i) * 1.5, y - 5, 4, ['#ff8fae', '#ffd34d', '#f6f6ff'][i % 3], INK, 1.2); }
  if (on.includes('balloon')) for (let i = 0; i < 13; i++) { const u = i / 12, x = W * .5 + (u - .5) * 190, yy = y - 8 - Math.sin(u * 3.14) * 118; cc(c, x, yy + Math.sin(t * 1.4 + i) * 1.5, 10, ['#e2574c', '#ffcf4a', '#4a94d6', '#4fae6a'][i % 4], INK, 1.6); }
  if (on.includes('lamp')) for (const u of [.12, .38, .62, .88]) { const x = W * u, a = CALM ? 0 : Math.sin(t * 1.6 + u * 9) * .08; c.save(); c.translate(x, y - 66); c.strokeStyle = '#5d4632'; c.lineWidth = 3.5; c.beginPath(); c.moveTo(-10, 74); c.lineTo(-10, -4); c.lineTo(4, -4); c.stroke(); c.translate(4, -4); c.rotate(a); glow(c, 0, 11, 30, '255,190,110', .5); rr(c, -7, 3, 14, 17, 6, '#ff8a4a', INK, 1.6); c.restore(); }
  if (on.includes('bench')) for (const u of [.37, .63]) { const x = W * u; rr(c, x - 20, y - 13, 40, 5, 2, '#a8703c', INK, 1.6); rr(c, x - 20, y - 23, 40, 5, 2, '#a8703c', INK, 1.6); for (const d of [-15, 15]) { c.fillStyle = INK; c.fillRect(x + d - 1.5, y - 8, 3, 10); } }
  if (on.includes('fountain')) { const x = W * (tall ? .35 : .37); c.fillStyle = '#9fb4bf'; c.strokeStyle = INK; c.lineWidth = 2; c.beginPath(); c.ellipse(x, y, 30, 8, 0, 0, 7); c.fill(); c.stroke(); c.fillStyle = '#6fc4e0'; c.beginPath(); c.ellipse(x, y - 1, 24, 5, 0, 0, 7); c.fill(); for (let i = 0; i < 12; i++) { const u = CALM ? i / 12 : (t * .8 + i / 12) % 1, d = i % 2 ? 1 : -1; cc(c, x + d * u * 18, y - 4 - Math.sin(u * 3.14) * 30, 2.2, 'rgba(210,244,255,.9)', null); } }
  if (on.includes('statue')) { const x = W * (tall ? .65 : .63); rr(c, x - 16, y - 14, 32, 16, 3, '#8d9aa3', INK, 2); c.save(); drawRobot(c, x, y - 14, .24, seriesOf(), { t: 0, tint: Object.fromEntries(SLOTS.map(s => [s, '#e0a52a|0|0.16'])) }); c.restore(); }
  (m.park || []).forEach((l, i) => { const its = lookItems(l), ser = Object.fromEntries(SLOTS.map(s => [s, PARTS[its[s].p].series])); drawIdle(c, X(i), y, k * fitS(ser, 176), ser, { t: t + i * 2.3, shine: shinesOf(its, true), tint: tintsOf(its) }, i === 2, i); });
}
// ---- ボスの挑戦
function openChal(st) {
  const v = memOf(S).chal[st] || 0, n = chalSum(S); modal(`${STAGES[st].boss.name}への挑戦`, d => { const l = el('div', 'chals'); chalOf(st).forEach(([t], i) => { const on = v >> i & 1, r = el('div', on ? 'ok' : ''); r.append(el('i', '', on ? '★' : '☆'), el('span', '', t)); l.append(r); }); const nx = PARK_DECO.find(q => q[0] > n); d.append(l, el('p', 'sub', `このボスに勝ったとき、できていれば達成になる。ハードとボス直行でもよい。3つ同時でなくてよい。強さに関わるごほうびはない。${nx ? `合わせて${nx[0]}こで、広場に「${nx[2]}」がふえる（いま${n}）。` : ''}`)); });
}
// ---- 旅のアルバム。はじめて倒したボス、はじめての★5などを、その時の姿で残す
function shotAdd(text, st) { const m = memOf(S); if (m.album.some(a => a.s === text)) return; m.album.push({ ...lookFrom(wornAll(), m.skin, S.name), d: dayKey(), s: text, st: Math.max(1, Math.min(25, st)) }); if (m.album.length > ALBUM_MAX) m.album.shift(); }
function drawAlbum(c, w, h, a) {
  const im = IMG['bg_' + a.st], its = lookItems(a), ser = Object.fromEntries(SLOTS.map(s => [s, PARTS[its[s].p].series])); c.fillStyle = '#2c4a58'; c.fillRect(0, 0, w, h); if (im) { const q = Math.max(w / im.width, h / im.height); c.drawImage(im, (w - im.width * q) / 2, h - im.height * q, im.width * q, im.height * q); } drawRobot(c, w / 2 - 4, h - 7, h / 214 * fitS(ser, 176), ser, { t: 1.2, tint: tintsOf(its), shine: null, pose: idleOf(1.2, ser, 0, { act: ['guts', .5] }) });
}
function openAlbum() {
  modal('旅のアルバム', d => { const m = memOf(S), g = el('div', 'album'); if (!m.album.length) { d.append(el('p', '', 'まだ、写真がない。'), el('p', 'sub', 'はじめて倒したボスや、はじめて★5になったときに、その時の姿が、ひとりでに残る。')); return; }
    for (const a of [...m.album].reverse()) { const b = el('figure'), cv = el('canvas'), w = tall ? 160 : 176, h = 100, c = fitCanvas(cv, w, h), pic = () => { drawAlbum(c, w, h, a); for (const id of ['bg_' + a.st, ...SLOTS.map((s, i) => `${s}_0${a.q[i]}`)]) if (!IMG[id]) onArt(id, () => { if (cv.isConnected) pic(); }); }; pic(); b.append(cv, el('b', '', a.s), el('small', '', a.d.replace(/-/g, '/'))); g.append(b); } d.append(g, el('p', 'sub', `新しい順。${ALBUM_MAX}枚をこえると、古いものから消える。`)); });
}
// ---- パーツの思い出。いっしょに倒したボスの数
const MEMO_RANK = [[100, '伝説の相棒'], [50, '戦友'], [10, '相棒']], memoRank = n => (MEMO_RANK.find(r => n >= r[0]) || [0, ''])[1];
// ボスに勝ったあと、保存の前に呼ぶ
function longWin(first, isR, st, broken) {
  for (const s of SLOTS) { const x = worn(s); x.m = Math.min(99999, (x.m || 0) + 1); } if (first) shotAdd(`${STAGES[st].boss.name}を、はじめて倒した`, st); if (isR) return;
  const a = chalUp(S, st, { its: wornAll(), B, n: V.cnt, broke: broken }); if (a.length) { const n = chalSum(S), d = PARK_DECO.find(q => q[0] > n - a.length && q[0] <= n); toast(a.length > 1 ? `ボスの挑戦を${a.length}こ達成！` : `挑戦達成！「${a[0]}」`); if (d) toast(`広場に「${d[2]}」がふえた！`); }
}
// 自動で重ねたあとの、きょうの目標とアルバム。保存の前に呼ぶ
function autoStack(got) {
  const had = S.items.some(x => x.t >= 5), n = autoFuse(S, got); if (!n) return; goalNews(goalUp(S, 'fuse', n)); const o = got.find(o => o.auto && o.auto.t >= 5); if (o && !had) shotAdd(`はじめての★5「${PARTS[o.it.p].name}」`, S.cleared || 1);
}
const STACK_NOTE = '「改」は、重ねずに残す。★5のパーツには重ねず、次の1個を育てる。重ねたパーツのクセは消えて、元に戻せない（図鑑には残る）。';
function stackAll(d) {
  const g = el('div', 'seg duo'), put = () => { for (const b of g.children) b.setAttribute('aria-pressed', !!+b.dataset.v === !!S.opt.stack); };
  for (const [v, t] of [[0, 'しない'], [1, 'する']]) { const b = button(t, () => { S.opt.stack = !!v; save(); put(); d.dispatchEvent(new Event('stack')); }); b.dataset.v = v; b.id = 'stack-' + v; g.append(b); } put(); d.append(g);
}
function stackRows(d) { d.append(el('h3', '', 'パーツを自動で重ねる')); stackAll(d); d.append(el('p', 'sub', '手に入れたパーツを、同じ名前でいちばん★の高い1個に、その場で重ねる。★が同じなら、いちばん古い1個に重ねる。' + STACK_NOTE + 'パーツごとの設定は、ガレージの「自動重ね」でできる。')); }
// パーツごとの設定。同じ名前のパーツ全部に効く
function stackPart(d, id) {
  const g = el('div', 'seg stk'), now = el('p', 'sub'), put = () => { const v = stackSet(S, id); for (const b of g.children) b.setAttribute('aria-pressed', b.dataset.v === String(v)); now.textContent = `次に手に入れる「${PARTS[id].name}」は、${stackOn(S, id) ? 'その場で重ねる。' : '重ねずに残す。'}`; }; now.id = 'stk-now';
  for (const [v, t, n] of [[null, '全体に合わせる', 'all'], [1, 'いつも重ねる', 'on'], [0, '重ねない', 'off']]) { const b = button(t, () => { setStack(S, id, v); save(); put(); }); b.dataset.v = String(v); b.id = 'stk-' + n; g.append(b); }
  d.addEventListener('stack', put); put(); d.append(g, now);
}
// ガレージの「自動重ね」の窓。全体と、選んでいるパーツ
function openStack() {
  const id = itemOf(S, gSel).p; modal('自動重ね', d => {
    d.append(el('h3', '', '全体')); stackAll(d); d.append(el('p', 'sub', '手に入れたパーツを、同じ名前でいちばん★の高い1個に、その場で重ねる。★が同じなら、いちばん古い1個に重ねる。'));
    const h = el('div', 'stkp'), cv = el('canvas'); partIcon(cv, id, 40); h.append(cv, el('h3', '', `${PARTS[id].name}だけの設定`)); d.append(h); stackPart(d, id);
    const mk = el('p', 'sub stkl'); mk.append(el('u', 'stk1', '重'), 'いつも重ねる　', el('u', 'stk0', '残'), '重ねない'); d.append(mk, el('p', 'sub', STACK_NOTE));
    const n = Object.keys(S.stk || {}).length; if (n > 1) { const b = button(`パーツごとの設定を全部もどす（${n}種類）`, () => { S.stk = {}; save(); openStack(); }, 'thin'); b.id = 'stk-clear'; d.append(b); }
  });
}
// ---- 勝ち抜き戦。友だちの組み合わせを5人まで登録して、続けて戦う。耐久は持ちこす
let GA = null;   // { i:何人目, list, keep }
function palRows(g) {
  const m = memOf(S), box = el('div', 'pals'), put = () => { box.innerHTML = ''; m.pals.forEach((t, i) => { const s = readShare(t), r = el('div'); r.append(el('b', '', `${i + 1}　${s.name || 'ロボ'}　Lv${s.rl}`), button('はずす', () => { m.pals.splice(i, 1); save(); put(); }, 'thin')); box.append(r); }); go.disabled = m.pals.length < 2; go.textContent = m.pals.length < 2 ? '2人から挑戦できる' : `${m.pals.length}人と勝ち抜き戦`; rec.textContent = `登録 ${m.pals.length}/${PAL_MAX}人　最高 ${m.best}人抜き。途中で耐久は回復しない。パーツやネジは動かない。`; };
  const go = button('', () => { GA = { i: 0, list: [...m.pals], keep: null }; startShade(GA.list[0]); }, 'go2'), rec = el('p', 'sub'); go.id = 'gaunt-go'; const add = button('上の文字を、勝ち抜き戦に登録', () => { const t = $('share-in').value.replace(/\s/g, ''), s = readShare(t); if (!s) { toast('読めない文字でした'); return; } if (m.pals.includes(t)) { toast('もう登録してある'); return; } if (m.pals.length >= PAL_MAX) { toast(`${PAL_MAX}人まで。だれかをはずしてください`); return; } m.pals.push(t); save(); SE.equip(); put(); }); add.id = 'pal-add'; g.append(add, el('h3', '', '勝ち抜き戦'), box, go, rec); put();
}
// 1人と戦い終わった。つづくなら true
function gauntEnd(win) {
  if (!GA) return false; const n = GA.i + (win ? 1 : 0), m = memOf(S), all = GA.list.length, over = !win || n >= all, name = B.def.boss.name; if (n > m.best) m.best = n; if (win) cntUp(S, 'shade'); GA.keep = { hp: Object.fromEntries(SLOTS.map(s => [s, Math.max(0, B.hp[s] / B.max[s])])), sp: Math.min(1, B.sp / B.spNeed) }; save(); achNews(); B = null;
  const box = resBox('week'), bt = el('div', 'btns'); box.append(el('h2', '', over ? win ? '全員に勝った！' : `${n}人抜き！` : `${n}人抜き！`), el('p', 'big', win ? `${name}に勝った` : `${name}で、おしまい`)); if (!over) { GA.i = n; box.append(hpBars(GA.keep)); bt.append(button(`つぎの相手へ（${n + 1}/${all}）`, () => startShade(GA.list[GA.i]), 'main'), button('やめる', () => { GA = null; openLook('share'); })); } else { box.append(el('p', '', `最高記録は、${m.best}人抜き。`)); bt.append(button('もう一度', () => { GA = { i: 0, list: [...m.pals], keep: null }; if (GA.list.length) startShade(GA.list[0]); else openLook('share'); }, 'main'), button('組み合わせへ', () => openLook('share'))); GA = null; } box.append(bt); return true;
}
