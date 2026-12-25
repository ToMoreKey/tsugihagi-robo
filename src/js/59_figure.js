// はじめの姿を選ぶ画面と、ライバル（とくべつなボス）の画面。データは 13_data3.js
let figs = [], stPick = null;
const srcName = i => i >= 35 && i < 47 ? `「${BOXES[boxKey(i)].name}」` : stOfSer(i) > 0 && stOfSer(i) <= LAST_STAGE ? unlocked(S, stOfSer(i)) ? STAGES[stOfSer(i)].boss.name : `ステージ${stOfSer(i)}` : spOpen(S, i) ? spName(i) : spWhen(S, i);   // だれが落とすか
const rivalSeen = () => FIG.filter(n => rivalOpen(S, n)), spSeen = () => [...rivalSeen(), ...(guestOpen(S) ? GUEST : []), ...(weekOpen(S) ? WEEK_LIST.filter(n => spOpen(S, n)) : [])];
// ロボを大きく見せるカードを4枚ならべる
function figCard(box, n, h, cls) { const b = el('div', 'fig ' + cls), cv = el('canvas'), w = (tall ? (W - 24 - 10) / 2 : (W - 24 - 30) / 4) - 6; b.dataset.n = n; b.append(cv); box.append(b); figs.push({ c: fitCanvas(cv, w, h), w, h, x: w / 2 - 6, y: h - 8, s: h / 178, ser: serAll(n) }); return b; }
function openStart() { if (talkNew('meet1')) { talkOnce('meet1', 1, openStart); return; } B = null; stPick = null; guideHide(); $('modal').hidden = true; bgm('garage'); show('start'); drawStart(); }
function drawStart() {
  const box = $('figs'); box.innerHTML = ''; figs = [];
  for (const n of FIG) { const f = FIGURES[n], b = figCard(box, n, tall ? Math.min(200, (H - 236) / 2 - 58) : 176, 'pickme' + (n === stPick ? ' sel' : '')); b.setAttribute('role', 'button'); b.tabIndex = 0; b.append(el('b', '', f.kind), el('p', '', f.note)); b.onclick = () => { audioOn(); SE.tap(); stPick = n; for (const e of box.children) e.classList.toggle('sel', +e.dataset.n === n); putStart(); }; b.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); b.onclick(); } }; }
  putStart();
}
function putStart() { const b = $('startgo'); b.disabled = stPick == null; b.textContent = stPick == null ? '姿を選んでね' : `「${FIGURES[stPick].kind}」で始める`; }
function chooseStart() {
  if (stPick == null) return; if (recover()) { openHome(); return; }   // 保存データが見つかったら、そちらを続ける
  S.start = stPick; S.book = {}; for (const it of S.items) { it.p = PARTS[it.p].slot + '_0' + stPick; note(S, it); } S.drill = newDrill(); save(); SE.up(); S.talk.hello = S.talk.more = S.talk.more2 = 1; talkOnce('meet2', 1, openHome);   // このあと、練習場へ（openHome が見て決める）
}
// ---- スペシャルステージ。上のタブで「ライバル」と「コラボ」を切り替え、相手を選ぶと、下にくわしく出る
let spTab = 'collab', spSel = { rival: null, collab: null, week: null };
const spList = tab => tab === 'week' ? WEEK_LIST : tab === 'collab' ? GUEST : rivalOrder(S), spBg = n => isWeek(n) ? 'week' : isGuest(n) ? 'c' + n : FIGURES[n].scene;
function openSpecial(tab) { if (talkNew('special') && guestOpen(S)) { talkOnce('special', 5, () => openSpecial(tab)); return; } B = null; bgm('garage'); if (tab) spTab = tab; show('special'); drawSpecial(); guideDone('rival'); }
function drawSpecial() {
  const ids = spList(spTab), slim = W < 840, tabs = $('sptabs'), list = $('splist'), card = $('spcard'), cw = W - 24, cols = tall && ids.length > 4 ? ids.length > 6 ? 4 : 3 : ids.length, tw = (cw - 8 * (cols - 1)) / cols, ch = tall ? H - (cols < ids.length ? H < 720 ? 208 : 230 : 154) : 234, pw = cw * (tall ? .46 : .3); let n = spSel[spTab]; if (!ids.includes(n) || !spOpen(S, n)) n = spSel[spTab] = spTab === 'week' ? weekNow() : ids.find(i => spOpen(S, i) && !killsOf(S, spKey(i))) ?? ids.find(i => spOpen(S, i)) ?? ids[0];
  putScrews(); tabs.innerHTML = ''; for (const [k, name] of [['rival', 'ライバル'], ['collab', 'コラボ'], ...(weekOpen(S) ? [['week', '曜日']] : [])]) { const b = button(name, () => { spTab = k; drawSpecial(); }, k === spTab ? 'sel' : ''); b.dataset.tab = k; if (spList(k).some(i => picksOwed(S, spKey(i)) > 0)) b.append(el('i', 'dot')); tabs.append(b); }
  { const b = $('sptale'); b.hidden = spTab === 'week'; b.textContent = 'お話'; if (spStoryNew()) b.append(el('i', 'dot')); }
  $('spnote').textContent = spTab === 'week' ? weekLeft() ? `きょうは${spName(weekNow())}。はじめて勝つと、金のネジ${WEEK_GOLD}個` : `きょうの相手は、${spName(weekNow())}` : spTab === 'collab' ? '「鐘鳴りのダンジョン」から、遊びに来た！' : slim ? '選ばなかった姿と、1対1の勝負' : 'はじめに選ばなかった姿と、1対1の勝負'; list.innerHTML = ''; list.style.gridTemplateColumns = `repeat(${cols},minmax(0,1fr))`; $('special').classList.toggle('rows2', cols < ids.length);
  for (const i of ids) {
    const open = spOpen(S, i), key = spKey(i), k = killsOf(S, key), owe = picksOwed(S, key) > 0, b = el('button', (i === n ? 'sel' : '') + (open ? '' : ' lock') + (k ? ' got' : '') + (owe ? ' owe' : '')), cv = el('canvas'); b.dataset.n = i; b.disabled = !open;
    b.append(cv, el('b', '', open ? spName(i) : '？？？'), el('small', '', owe ? 'ごほうび' : k ? `撃破 ${k}` : open ? 'NEW' : spWhen(S, i))); if (isWeek(i)) { b.append(el('em', 'day' + (weekNow() === i ? ' now' : ''), weekOf(i))); } thumbBg(cv, tw - 6, 70, spBg(i)); { const c = cv.getContext('2d'), z = isGuest(i) ? .92 : .8; c.globalAlpha = 1; drawRobot(c, (tw - 6) * .5, isGuest(i) ? 119 : 112, z, serAll(i), { t: 0 }, true); } b.onclick = () => { audioOn(); SE.tap(); spSel[spTab] = i; drawSpecial(); }; list.append(b);
  }
  const g = isGuest(n), wk = isWeek(n), f = g ? GUESTS[n] : FIGURES[n], key = spKey(n), k = killsOf(S, key), bg = el('canvas'), cv = el('canvas'), ok = spOpen(S, n); card.innerHTML = ''; card.dataset.n = n; card.append(bg, el('div', 'shade'), cv); thumbBg(bg, cw, ch, spBg(n), .85);
  figs = [{ c: fitCanvas(cv, pw, 234 + cardEx()), w: pw, h: 234 + cardEx(), x: pw / 2 + (S.sets.some(e => e) ? 18 : 0), y: 222 + cardEx(), s: (1 + cardEx() / 500) * (g ? 1.42 : slim ? 1.14 : 1.27), ser: serAll(n), flip: true, max: 150 }]; if (!ok) { cv.style.filter = 'brightness(0) opacity(.55)'; card.append(el('div', 'inf')); card.lastChild.append(el('h3', '', '？？？'), el('p', 'sub hi', `${spWhen(S, n)}に開く`)); return; }
  const d = spDef(S, n), st = g || wk ? guestStage(S) : CHAPTERS[rivalCh(S, n)].to, aim = lvAim(st), inf = el('div', 'inf'), rt = el('div', 'rt'), mv = d.boss.move; inf.append(el('h3', '', spName(n)), el('p', 'sub hi', `${g ? `${f.place}・` : wk ? `${WEEK_JOB[n]}・` : ''}${d.boss.armor}・${d.land}${aim > S.rl ? `　目安 Lv${aim}〜` : ''}`), fitRows(d), el('p', 'sub mv', `${mv.name}：${mv.text}。${SLOT_NAME[mv.need]}を壊すと止まる`));
  const own = el('div', 'own'); for (const s of SLOTS) { const id = s + '_0' + n, a = S.items.filter(q => q.p === id), p = a.length || S.book[id], x = el('div', p ? '' : 'no'), q = el('span'), ic = el('canvas'); q.append(ic); x.append(q, p ? `${a.length}個${a.length && Math.max(...a.map(z => z.t)) ? ' ★' + Math.max(...a.map(z => z.t)) : ''}` : '未入手'); partIcon(ic, id, 40); own.append(x); }
  const owe = picksOwed(S, key) > 0, bt = el('div', 'btns'); rt.append(own, el('p', 'sub cnt', `${g ? 'ザコ・中ボスのあとに登場　' : ''}ネジ${Math.round(d.screws * (g ? 1 : .6))}`), el('p', 'sub cnt', owe ? 'ごほうびあり！' : `ごほうびまで あと${PICK_EVERY - k % PICK_EVERY}回`));
  bt.append(button(owe ? 'ごほうびを選ぶ' : 'たたかう', () => owe ? pickScreen(key) : startSpecial(n), 'main')); rt.append(bt); card.append(inf, rt, setBar(drawSpecial));
}
const weekLeft = () => hutOpen(S) && dayKey() > dailyOf(S).week;   // きょうの金のネジを、まだもらっていない
// ライバルと曜日のロボは1対1、コラボはザコから続けて戦う
function startSpecial(n) { if (!killsOf(S, spKey(n)) && talkNew(spTalk(n, 'a'))) { talkOnce(spTalk(n, 'a'), spScene(n), () => startSpecial(n), +n); return; } const g = isGuest(n), wk = isWeek(n), st = g || wk ? guestStage(S) : CHAPTERS[rivalCh(S, n)].to; spTab = wk ? 'week' : g ? 'collab' : 'rival'; spSel[spTab] = n; lastRun = { stage: st, direct: !g, hard: false, rival: n }; enter({ stage: st, direct: !g, def: spDef(S, n) }); }
