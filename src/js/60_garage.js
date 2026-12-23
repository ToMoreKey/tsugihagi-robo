// ガレージ（付け替え・★・調整・出撃）。gSel は選んでいるパーツの番号
const withStars = (e, x) => { if (PARTS[x.p].series) e.prepend(el('i', 'st', stars(x.t)), ' '); return e; };   // Lvの前に★を付ける（初期装備は重ねられないので付けない）
let gSlot = 'armR', gSel = 0;
const worn = slot => itemOf(S, S.equip[slot]), wornAll = () => Object.fromEntries(SLOTS.map(s => [s, worn(s)]));
const goldOf = its => Object.fromEntries(SLOTS.map(s => [s, its[s].t >= 5])), tintsOf = its => Object.fromEntries(SLOTS.map(s => [s, tintOf(its[s])]));
const kaiSet = its => Object.fromEntries(SLOTS.map(s => [s, !!its[s].k]));
const costOf = it => costFor(S, it);
const SORTS = ['系列順', '新しい順', '育てた順'];
function openGarage(slot) {
  if (SLOT_NAME[slot]) gSlot = slot; gSel = S.equip[gSlot]; const np = !seen('equip') && seen('start') && newPart(); if (np) { gSlot = PARTS[np.p].slot; gSel = np.u; }
  ROBO.lv = S.rl; B = null; bgm('garage'); show('garage'); drawGarage(); guideGarage(); if (S.refund != null) openNews(); else if (S.reborn) openReborn();
}
function drawGarage(anim) {
  if (!itemOf(S, gSel)) gSel = S.equip[gSlot]; const its = wornAll();
  bot = { c: fitCanvas($('gcv'), 230, 236), w: 230, h: 236, x: 112, y: 224, s: 1.36, ser: seriesOf(), gold: goldOf(its), tint: tintsOf(its), kai: kaiSet(its), pop: anim && anim !== 'all' ? { slot: anim, k: 0 } : null, cheer: anim === 'all' ? .7 : 0 };
  const box = $('slots'); box.innerHTML = '';
  for (const s of SLOTS) {
    const it = its[s], b = el('button', s === gSlot ? 'sel' : ''); b.append(el('b', '', SLOT_NAME[s]), el('small', '', partName(it)), withStars(el('em', '', `Lv${tuneLv(it)}`), it));
    if (S.items.some(x => x.w && PARTS[x.p].slot === s)) b.append(el('i', 'dot')); b.onclick = () => { audioOn(); SE.tap(); gSlot = s; gSel = S.equip[s]; drawGarage(); }; box.append(b);
  }
  drawList(); drawSet(its); drawDetail(); drawLoad(its);
  const owed = KEYS.find(k => picksOwed(S, k) > 0); $('pick').hidden = !owed; $('pick').onclick = () => { audioOn(); pickScreen(owed); };
  $('totown').hidden = !townOpen(S); $('totown').classList.toggle('new', townOpen(S) && townHint()); $('rl').textContent = `ロボLv${S.rl}`; $('rl').style.setProperty('--x', (S.rl >= LEVEL.max ? 100 : S.xp / LEVEL.need * 100) + '%'); $('screws').textContent = `ネジ ${S.screws}`; $('sort').textContent = SORTS[S.opt.sort] || SORTS[0];
}
// 手持ちの一覧。系列順のときは、同じ名前でまとめて見出しを付ける
const grown = x => x.t * 100 + tuneLv(x) * 10 + (x.f || 0);
function drawList() {
  const list = $('plist'), mode = S.opt.sort || 0, its = S.items.filter(x => PARTS[x.p].slot === gSlot), ser = x => PARTS[x.p].series + (x.k ? .5 : 0), grp = x => partName(x); list.innerHTML = '';
  its.sort((a, b) => mode === 1 ? b.u - a.u : mode === 2 ? grown(b) - grown(a) || ser(b) - ser(a) || b.u - a.u : ser(b) - ser(a) || grown(b) - grown(a) || a.u - b.u);
  let head = null; for (const x of its) { if (!mode && grp(x) !== head) { head = grp(x); const n = its.filter(y => grp(y) === head).length; list.append(el('p', 'grp', `${head}${n > 1 ? `　${n}個` : ''}`)); } list.append(card(x)); }
  if (!mode) for (let i = 1; i <= Math.min(LAST_STAGE, S.cleared + 2); i++) if (!its.some(x => PARTS[x.p].series === i)) list.append(el('p', 'grp no', `？？？　${unlocked(S, i) ? STAGES[i].boss.name : `ステージ${i}`}が落とす`));
  const on = list.querySelector('.sel'); if (on) list.scrollTop = Math.max(0, on.offsetTop - list.offsetTop - 44);
}
function card(x) {
  const b = el('button', 'pc' + (x.u === gSel ? ' sel' : '')), cv = el('canvas'), k = titleOf(x), on = wearing(S, x.u); b.dataset.u = x.u;
  b.append(cv, el('b', '', k ? STAT[k].title : x.k ? quirkName(x).replace('・', '\n') : quirkName(x)), withStars(el('small', '', `Lv${tuneLv(x)}`), x)); if (k) b.children[1].style.color = '#ffd34d';
  if (on) b.append(el('u', 'tag on', '装備')); else if (x.w) b.append(el('u', 'tag new', 'NEW')); if (x.l) b.append(el('u', 'tag key', '鍵'));
  if (x.k) { b.classList.add('kai'); b.append(el('u', 'tag kaitag', '改')); } partIcon(cv, x.p, x.k && !k ? 38 : 50, tintOf(x)); b.onclick = () => { audioOn(); SE.tap(); gSel = x.u; if (x.w) { delete x.w; save(); } drawGarage(); }; return b;
}
function drawSet(its) {
  const cnt = {}; for (const s of SLOTS) { const n = PARTS[its[s].p].series; cnt[n] = (cnt[n] || 0) + 1; } const m = +Object.keys(SET_TEXT).find(n => cnt[n] >= 3) || 0, near = +Object.keys(SET_TEXT).find(n => cnt[n] === 2) || 0, f = $('setfx'); f.innerHTML = '';
  if (m) { f.append(el('b', '', `${SERIES[m]}系 ${cnt[m]}つ`), el('span', '', SET_TEXT[m][0])); if (cnt[m] >= 5) f.append(el('span', '', SET_TEXT[m][1])); else f.append(el('small', '', `5つで ${SET_TEXT[m][1]}`)); }
  else f.append(el('small', '', near ? `${SERIES[near]}系があと1つで` : '同じ系列3つで効果'), el('small', '', near ? SET_TEXT[near][0] : '5つでさらに効果'));
}
// 重さと積載。選んでいるパーツに替えたときの値を先に見せる
function drawLoad(its) {
  const st = q => loadOf(Object.fromEntries(SLOTS.map(s => [s, statsOf(q[s])]))), a = st(its), n = st({ ...its, [gSlot]: itemOf(S, gSel) }), R = Math.round, box = $('load'), diff = R(a.w) !== R(n.w) || R(a.load) !== R(n.load), i = el('i'), u = el('u'); box.innerHTML = '';
  u.style.width = Math.min(100, n.w / n.load * 100) + '%'; u.style.background = n.k < 1 ? '#ff5a3c' : n.w > n.load * .9 ? '#ffc247' : '#6fd08c'; i.append(u);
  box.append(el('span', '', '重さ'), el('b', n.k < 1 ? 'down' : '', `${diff ? R(a.w) + '→' : ''}${R(n.w)}/${R(n.load)}`), el('small', n.k < 1 ? 'down' : '', `速さ${n.k < 1 ? '−' : '＋'}${Math.abs(R((n.k - 1) * 100))}%`), i);
}
function drawDetail() {
  const x = itemOf(S, gSel), p = PARTS[x.p], c = worn(gSlot), same = x.u === c.u, a = statsOf(c), b = statsOf(x), d = $('detail'), lv = tuneLv(x), mx = tuneMax(x), mates = mateOf(S, x); d.innerHTML = ''; d.scrollTop = 0;
  d.append(el('h3', '', nameOf(x)), el('p', 'totsu', `${p.series ? `${stars(x.t)}${x.t < 5 ? `（あと${TOTSU_COST[x.t] - x.f}個）` : '「金ツギ」'}　` : ''}Lv${lv}/${mx}`), el('p', 'sub', `クセ「${quirkName(x)}」 ${modText(x)}`));
  if (p.desc) d.append(el('p', 'sub', (p.act ? p.act + '：' : '') + p.desc)); const ft = featOf(x); if (ft) d.append(el('p', 'sub feat', `${ft.name}：${ft.text}`));
  const as = p.type && AFF[p.type]; if (as) d.append(el('p', 'sub hi', `${p.type}：${Object.keys(as).find(k => as[k] > 1)}に強い／${Object.keys(as).find(k => as[k] < 1)}に弱い`));
  if (p.armor) d.append(el('p', 'sub hi', `${p.armor}：${Object.keys(AFF).find(k => AFF[k][p.armor] < 1)}に強い／${Object.keys(AFF).find(k => AFF[k][p.armor] > 1)}に弱い`));
  if (p.land) d.append(el('p', 'sub hi', Object.entries(p.land).map(([k, v]) => k + v).join(' ')));
  const t = el('div', 'stats');
  for (const k of SLOT_STATS[p.slot]) {
    // 効果の単位（秒・回・ダメージ）が違うものどうしは比べない
    const kind = q => q.power ? 1 : q.times || q.skill === 'search' ? 2 : 3, cmp = !same && !((k === 'eff' || k === 'sp') && kind(p) !== kind(PARTS[c.p])), less = STAT[k].less, raw = (it, s) => parseFloat(statText(it, k, s[k])), va = raw(c, a), vb = raw(x, b), up = less ? vb < va : vb > va, top = Math.max(va, vb, 1);
    const i = el('i'), u = el('u'); u.style.width = Math.min(100, STAT[k].max ? vb / STAT[k].max * 100 : less ? Math.min(va, vb) / (vb || 1) * 82 : vb / top * 82) + '%'; i.append(u);
    t.append(el('span', '', statName(x, k)), i, el('b', cmp && va !== vb ? up ? 'up' : 'down' : '', (cmp && va !== vb ? up ? '▲' : '▼' : '') + statText(x, k, b[k])));
  }
  d.append(t); if (p.series) d.append(el('p', 'sub' + (x.t >= TRAIT_AT ? ' up' : ''), `★3：${TRAIT_TEXT[p.slot]}`));
  $('stack').disabled = !p.series || x.t >= 5 || !mates.length; $('stack').textContent = x.t >= 5 ? '★5' : mates.length ? `重ねる ${mates.length}` : '重ねる'; $('tune').disabled = lv >= mx; $('tune').textContent = lv >= mx ? '調整 上限' : '調整'; $('tune').classList.toggle('can', lv < mx && S.screws >= costOf(x));
  $('equip').disabled = same; $('equip').textContent = same ? '装備中' : '付け替える'; $('lock').setAttribute('aria-pressed', !!x.l);
}
// ステージ選択。左の一覧から選ぶと、右にくわしく出る
let stSel = 0, stHard = false, stCh = 0;
const quitArm = on => { $('quit').dataset.arm = on ? 1 : ''; $('quit').textContent = on ? '終わる？' : 'やめる'; $('quit').classList.toggle('danger', on); };
function openStages(sel) {
  const top = Math.min(LAST_STAGE, S.cleared + 1); stSel = typeof sel === 'number' ? Math.min(sel, top) : S.trip && S.trip.a ? S.trip.st : stSel && stSel <= S.cleared ? stSel : top; if (typeof sel !== 'number' && S.trip && S.trip.a) stHard = S.trip.hard;
  const more = hardOpen(S, stSel); if (!more) stHard = false; stCh = chapterOf(stSel); const ch = CHAPTERS[stCh]; show('stage'); drawChapters();
  $('tower').hidden = !extraOpen(S); $('again').hidden = $('hard').hidden = !more; $('again').textContent = stCh < CHAPTERS.length - 1 ? `${stCh}章の終わり` : 'エンディング'; $('hard').textContent = stHard ? 'ハード' : 'ふつう'; $('hard').setAttribute('aria-pressed', stHard); $('tower').textContent = S.run && S.run.b ? '塔のつづき' : 'はてなしの塔';
  const list = $('stlist'); list.innerHTML = '';
  for (let st = ch.from; st <= ch.to; st++) {
    const open = unlocked(S, st), key = keyOf(st, stHard), n = killsOf(S, key), b = el('button', (st === stSel ? 'sel' : '') + (open ? '' : ' lock')); b.dataset.st = st;
    b.append(el('b', '', `${st}　${open ? STAGES[st].name : '？？？'}`), el('small', '', open ? (n ? `撃破 ${n}回` : 'まだ倒していない') : `ステージ${st - 1}を倒すと開く`)); b.disabled = !open; if (picksOwed(S, key) > 0) b.append(el('i', 'dot')); b.onclick = () => { audioOn(); SE.tap(); openStages(st); }; list.append(b);
  }
  const st = stSel, d = stHard ? hardDef(st) : STAGES[st], k = killsOf(S, keyOf(st, stHard)), card = $('card'), cv = el('canvas'), mv = d.boss.move; card.innerHTML = ''; card.dataset.st = st; card.classList.toggle('hard', stHard); card.append(cv);
  port = { c: fitCanvas(cv, 170, 178), w: 170, h: 178, x: 88, y: 170, s: 1.08, ser: Object.fromEntries(SLOTS.map(s => [s, st])), flip: true, tint: stHard ? HARD_TINT : null };
  const inf = el('div', 'inf'), fit = el('dl'), row = (a, b, v) => fit.append(el('dt', '', a), el('dd', v > 1 ? 'up' : v < 1 ? 'down' : '', b)), wd = v => v > 1 ? '有利' : v < 1 ? '不利' : 'ふつう';
  inf.append(el('h3', '', d.boss.name)); row('装甲', d.boss.armor, 1.0); for (const a of ['armR', 'armL']) { const ty = PARTS[worn(a).p].type, v = AFF[ty][d.boss.armor]; row(SLOT_NAME[a], `${ty} ${wd(v)}`, v); }
  const l = PARTS[worn('legs').p].land[d.land], h = AFF[d.boss.type][PARTS[worn('body').p].armor]; row(d.land, `脚 ${l}`, TERRAIN_UP[l]); row('敵の攻撃', `${d.boss.type} ${h > 1 ? '痛い' : h < 1 ? '軽い' : 'ふつう'}`, 2 - h); inf.append(fit); card.append(inf);
  const own = el('div', 'own'); for (const s of SLOTS) { const id = s + '_0' + st, a = S.items.filter(q => q.p === id && !!q.k === stHard), p = a.length || (stHard ? S.kai[id] : S.book[id]), x = el('div', p ? '' : 'no'), ic = el('canvas'); x.append(ic, el('small', '', p ? `${a.length}個${a.length ? ' ★' + Math.max(...a.map(q => q.t)) : ''}` : '未入手')); partIcon(ic, id, 38); own.append(x); } card.append(own);
  if (mv) card.append(el('p', 'sub cnt mv', `${mv.name}：${mv.text}。${SLOT_NAME[mv.need]}を壊すと止まる`));
  card.append(el('p', 'sub cnt', `${stHard ? '「改」パーツが落ちる　' : ''}${lvAim(st, stHard) > S.rl ? `目安 Lv${lvAim(st, stHard) - 2}〜　` : ''}ネジ${d.screws}　${matText(st, matGain(stHard, false))}` + (k ? `　ごほうびまで あと${PICK_EVERY - k % PICK_EVERY}回` : '') + (k < DIRECT_AFTER ? `　あと${DIRECT_AFTER - k}回でボス直行` : '')));
  const bt = el('div', 'btns'), hd = stHard, on = tripHere(st, hd); if (on) bt.append(button(on.a >= areasOf(st) ? 'ボスの手前から' : `続きから（エリア${on.a + 1}）`, () => drawTrip(), 'main')); bt.append(button(on ? 'はじめから' : '出撃', () => startBattle(st, false, hd), on ? '' : 'main')); if (k >= DIRECT_AFTER) bt.append(button('ボス直行', () => startBattle(st, true, hd))); card.append(bt);
}
// 章のタブ。クリアした章と、いまの章だけ出る
function drawChapters() {
  const box = $('chaps'), last = chapterOf(Math.min(LAST_STAGE, S.cleared + 1)); box.innerHTML = ''; box.hidden = last < 2;
  for (let i = 1; i <= last; i++) { const c = CHAPTERS[i], b = el('button', i === stCh ? 'sel' : '', `${i}章`); b.setAttribute('aria-label', `${i}章 ${c.name}`); if (KEYS.some(k => picksOwed(S, k) > 0 && chapterOf(stOf(k)) === i)) b.append(el('i', 'dot')); b.onclick = () => { audioOn(); SE.tap(); openStages(Math.min(c.to, S.cleared + 1)); }; box.append(b); }
  $('chname').textContent = last > 1 ? `${stCh}章　${CHAPTERS[stCh].name}` : 'ステージ選択';
}
const HARD_TINT = Object.fromEntries(SLOTS.map(s => [s, '#7a2a86']));
function bindUI() {
  $('go').onclick = () => { audioOn(); SE.tap(); guideDone('start'); if (seen('equip')) guideDone('again'); guideHide(); openStages(); }; $('again').onclick = () => { audioOn(); openEnding(stCh); }; $('endback').onclick = () => { audioOn(); SE.tap(); openGarage(); }; $('back').onclick = () => { audioOn(); SE.tap(); openGarage(); };
  $('tune').onclick = () => { audioOn(); SE.tap(); guideHide(); guideDone('tune'); openTune(itemOf(S, gSel)); };
  $('equip').onclick = () => { audioOn(); const x = itemOf(S, gSel); S.equip[gSlot] = gSel; delete x.w; if (PARTS[x.p].series) guideDone('equip'); save(); SE.equip(); buzz(30); drawGarage(gSlot); guideGarage(); };
  $('stack').onclick = () => { audioOn(); SE.tap(); openFuse(itemOf(S, gSel)); }; $('tidy').onclick = () => { audioOn(); SE.tap(); openTidy(); }; $('book').onclick = () => { audioOn(); SE.tap(); openBook(); };
  $('lock').onclick = () => { audioOn(); SE.tap(); const x = itemOf(S, gSel); if (x.l) delete x.l; else x.l = 1; save(); drawGarage(); }; $('sort').onclick = () => { audioOn(); SE.tap(); S.opt.sort = ((S.opt.sort || 0) + 1) % SORTS.length; save(); drawGarage(); };
  $('totown').onclick = () => { audioOn(); SE.tap(); guideDone('town'); guideHide(); openTown(); }; $('fromtown').onclick = () => { audioOn(); SE.tap(); openGarage(); };
  $('cfg').onclick = () => { audioOn(); SE.tap(); openSettings(); }; $('help').onclick = () => { audioOn(); SE.tap(); openHelp(); }; $('modal').onclick = e => { if (e.target === $('modal')) closeModal(); };
  $('auto').onclick = () => { S.opt.auto = !S.opt.auto; save(); toggles(); refresh(); }; $('spd').onclick = () => { S.opt.speed = S.opt.speed > 1 ? 1 : 2; save(); toggles(); }; $('quit').onclick = () => { if (!B || !lastRun.tower) { openGarage(); return; } if ($('quit').dataset.arm) { quitArm(false); B.state = 'lose'; endTower(false, true); } else { quitArm(true); setTimeout(() => quitArm(false), 3500); } };
  $('tower').onclick = () => { audioOn(); SE.tap(); openTower(); }; $('hard').onclick = () => { audioOn(); SE.tap(); stHard = !stHard; openStages(stSel); };
  $('rot').onclick = () => { forceRotate = true; layout(); };
  addEventListener('keydown', e => { const a = { j: 'armR', f: 'armL', k: 'head', l: 'body', ' ': 'guard' }[e.key.toLowerCase()]; if (a && screen === 'battle') { e.preventDefault(); $('a-' + a).click(); } });
}
