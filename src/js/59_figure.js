// はじめの姿を選ぶ画面と、ライバル（とくべつなボス）の画面。データは 13_data3.js
let figs = [], stPick = null;
const serAll = n => Object.fromEntries(SLOTS.map(s => [s, n]));
const srcName = i => i > 0 && i <= LAST_STAGE ? unlocked(S, i) ? STAGES[i].boss.name : `ステージ${i}` : rivalOpen(S, i) ? FIGURES[i].boss : `${rivalCh(S, i)}章のあと`;   // だれが落とすか
const rivalSeen = () => FIG.filter(n => rivalOpen(S, n));
// ロボを大きく見せるカードを4枚ならべる
function figCard(box, n, h, cls) { const b = el('div', 'fig ' + cls), cv = el('canvas'), w = (W - 24 - 30) / 4 - 6; b.dataset.n = n; b.append(cv); box.append(b); figs.push({ c: fitCanvas(cv, w, h), w, h, x: w / 2 - 6, y: h - 8, s: h / 178, ser: serAll(n) }); return b; }
function openStart() { B = null; stPick = null; guideHide(); $('modal').hidden = true; bgm('garage'); show('start'); drawStart(); }
function drawStart() {
  const box = $('figs'); box.innerHTML = ''; figs = [];
  for (const n of FIG) { const f = FIGURES[n], b = figCard(box, n, 176, 'pickme' + (n === stPick ? ' sel' : '')); b.setAttribute('role', 'button'); b.tabIndex = 0; b.append(el('b', '', f.kind), el('p', '', f.note)); b.onclick = () => { audioOn(); SE.tap(); stPick = n; for (const e of box.children) e.classList.toggle('sel', +e.dataset.n === n); putStart(); }; b.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); b.onclick(); } }; }
  putStart();
}
function putStart() { const b = $('startgo'); b.disabled = stPick == null; b.textContent = stPick == null ? '姿を選んでね' : `「${FIGURES[stPick].kind}」で始める`; }
function chooseStart() {
  if (stPick == null) return; if (recover()) { openHome(); return; }   // 保存データが見つかったら、そちらを続ける
  S.start = stPick; S.book = {}; for (const it of S.items) { it.p = PARTS[it.p].slot + '_0' + stPick; note(S, it); } save(); SE.up(); openHome();
}
// ---- ライバル
function openRival() { B = null; bgm('garage'); show('rival'); drawRival(); guideDone('rival'); }
function drawRival() {
  const box = $('rivals'); box.innerHTML = ''; figs = []; putScrews(); $('rsets').replaceChildren(setBar(drawRival)); $('rnote').hidden = S.sets.some(e => e);
  for (const n of rivalOrder(S)) {
    const f = FIGURES[n], open = rivalOpen(S, n), key = rivalKey(n), k = killsOf(S, key), d = open ? rivalDef(S, n) : null, b = figCard(box, n, 134, open ? '' : 'lock'), own = el('div', 'own'), aim = lvAim(CHAPTERS[rivalCh(S, n)].to);
    b.append(el('b', '', open ? f.boss : '？？？'), el('p', '', open ? `${f.kind}` : `${rivalCh(S, n)}章をクリアすると現れる`)); if (!open) continue;
    b.append(el('p', 'sub', `${f.armor}・${f.type}　${aim > S.rl ? `目安 Lv${aim}〜` : `ネジ${Math.round(d.screws * .6)}`}`));
    for (const s of SLOTS) { const id = s + '_0' + n, c = S.items.filter(q => q.p === id).length, x = el('div', S.book[id] ? '' : 'no'), ic = el('canvas'); x.append(ic, el('span', '', c || '―')); partIcon(ic, id, 26); own.append(x); } b.append(own);
    const owe = picksOwed(S, key) > 0; b.append(el('p', 'sub', owe ? 'ごほうびあり！' : `撃破 ${k}　ごほうびまで ${PICK_EVERY - k % PICK_EVERY}`)); const g = button(owe ? 'ごほうび' : 'たたかう', () => owe ? pickScreen(key) : startRival(n), 'main'); b.append(g);
  }
}
function startRival(n) { const st = CHAPTERS[rivalCh(S, n)].to; lastRun = { stage: st, direct: true, hard: false, rival: n }; enter({ stage: st, direct: true, def: rivalDef(S, n) }); }
