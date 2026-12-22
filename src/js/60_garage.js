// ガレージ（付け替え・凸・出撃）
let gSlot = 'armR', gSel = null;
function openGarage(slot) { if (SLOT_NAME[slot]) gSlot = slot; gSel = S.equip[gSlot]; const np = !seen('equip') && seen('start') && newPart(); if (np) { gSlot = PARTS[np].slot; gSel = np; } B = null; bgm('garage'); show('garage'); drawGarage(); guideGarage(); }
const val = (p, t, k) => Math.round(p[k] * mul(t) * (1 + TUNE_UP * S.lv));
function drawGarage(anim) {
  bot = { c: fitCanvas($('gcv'), 230, 236), w: 230, h: 236, x: 112, y: 224, s: 1.36, ser: seriesOf(), gold: Object.fromEntries(SLOTS.map(s => [s, S.parts[S.equip[s]].t >= 5])), pop: anim && anim !== 'all' ? { slot: anim, k: 0 } : null, cheer: anim === 'all' ? .7 : 0 };
  const box = $('slots'); box.innerHTML = '';
  for (const s of SLOTS) { const p = S.parts[S.equip[s]], b = el('button', s === gSlot ? 'sel' : ''); b.append(el('b', '', SLOT_NAME[s]), el('small', '', PARTS[S.equip[s]].name)); if (PARTS[S.equip[s]].series) b.firstChild.append(el('em', '', `${p.t}凸`)); if (Object.keys(S.parts).some(i => PARTS[i].slot === s && S.parts[i].stock > 0)) b.append(el('i', 'dot')); b.onclick = () => { audioOn(); SE.tap(); gSlot = s; gSel = S.equip[s]; drawGarage(); }; box.append(b); }
  const list = $('plist'); list.innerHTML = '';
  for (const id of Array.from({ length: LAST_STAGE + 1 }, (_, i) => gSlot + '_0' + i)) { const own = S.parts[id], p = PARTS[id], b = el('button', id === gSel ? 'sel' : ''), cv = el('canvas'); if (!own) { b.classList.add('no'); b.append(el('em', '', '？'), el('b', '', '未入手'), el('small', '', STAGES[p.series].boss.name)); } else { b.append(cv, el('b', '', p.name), el('small', '', S.equip[gSlot] === id ? '装備中' : own.stock ? `重ねられる +${own.stock}` : p.series ? `${own.t}凸` : '初期装備')); partIcon(cv, id, 64); } b.disabled = !own; b.onclick = () => { audioOn(); SE.tap(); gSel = id; drawGarage(); }; list.append(b); }
  const on = list.querySelector('.sel'); if (on) list.scrollTop = Math.max(0, on.offsetTop - list.offsetTop - 60);
  const cnt = {}; for (const s of SLOTS) { const n = PARTS[S.equip[s]].series; cnt[n] = (cnt[n] || 0) + 1; } const m = +Object.keys(SET_TEXT).find(n => cnt[n] >= 3) || 0, near = +Object.keys(SET_TEXT).find(n => cnt[n] === 2) || 0;
  $('setfx').innerHTML = ''; if (m) { $('setfx').append(el('b', '', `${SERIES[m]}系 ${cnt[m]}つ`), el('span', '', SET_TEXT[m][0])); if (cnt[m] >= 5) $('setfx').append(el('span', '', SET_TEXT[m][1])); else $('setfx').append(el('small', '', `5つで ${SET_TEXT[m][1]}`)); } else $('setfx').append(el('small', '', near ? `${SERIES[near]}系があと1つで` : '同じ系列3つで効果'), el('small', '', near ? SET_TEXT[near][0] : '5つでさらに効果'));
  drawDetail();
  const owed = Object.keys(STAGES).find(st => picksOwed(S, +st) > 0), cost = tuneCost(S.lv); $('pick').hidden = !owed; $('pick').onclick = () => { audioOn(); pickScreen(+owed); };
  $('tune').disabled = S.screws < cost; $('tune').innerHTML = ''; $('tune').append(el('b', '', `チューニング Lv${S.lv}`), el('small', '', `ネジ ${S.screws} / ${cost}`));
}
function drawDetail() {
  const id = gSel, p = PARTS[id], own = S.parts[id], cur = PARTS[S.equip[gSlot]], co = S.parts[cur.id], d = $('detail'), n = stackPreview(own); d.innerHTML = '';
  d.append(el('h3', '', p.name)); if (p.series) d.append(el('p', 'totsu', n.t > own.t ? `${own.t}凸 → ${n.t}凸` : `${own.t}凸`));
  d.append(el('p', 'sub', p.desc ? (p.act ? p.act + '：' : '') + p.desc : p.type + (p.slot === 'armR' ? '・重いが狙いは荒い' : '・軽くて狙いが正確')));
  const as = p.type && AFF[p.type]; if (as) d.append(el('p', 'sub hi', `${Object.keys(as).find(k => as[k] > 1)}に強く、${Object.keys(as).find(k => as[k] < 1)}に弱い`));
  if (p.armor) d.append(el('p', 'sub hi', `${p.armor}：${Object.keys(AFF).find(k => AFF[k][p.armor] < 1)}に強く、${Object.keys(AFF).find(k => AFF[k][p.armor] > 1)}に弱い`));
  if (p.land) d.append(el('p', 'sub hi', Object.entries(p.land).map(([k, v]) => k + v).join(' ')));
  const tb = el('dl'), row = (k, a, b, good) => { const x = el('dd'); if (a !== b) { x.append(el('span', '', a + ' → '), el('b', good ? 'up' : 'down', b)); } else x.append(el('b', '', b)); tb.append(el('dt', '', k), x); };
  if (id === cur.id) { const nx = n.t; if (p.power) row('威力', val(p, own.t, 'power'), val(p, nx, 'power'), true); row('耐久', val(p, own.t, 'hp'), val(p, nx, 'hp'), true); if (p.wait) row('次まで', p.wait.toFixed(1) + '秒', p.wait.toFixed(1) + '秒'); }
  else { if (p.power || cur.power) { const a = val(cur, co.t, 'power'), b = val(p, own.t, 'power'); row('威力', a || 'なし', b || 'なし', b > a); } row('耐久', val(cur, co.t, 'hp'), val(p, own.t, 'hp'), val(p, own.t, 'hp') > val(cur, co.t, 'hp')); if (p.wait) row('次まで', cur.wait.toFixed(1) + '秒', p.wait.toFixed(1) + '秒', p.wait < cur.wait); }
  d.append(tb); if (p.series) d.append(el('p', 'sub' + (n.t >= TRAIT_AT ? ' up' : ''), `3凸：${TRAIT_TEXT[p.slot]}`));
  if (p.series) d.append(el('p', 'sub', n.t >= 5 ? '最大まで重ねた「金ツギ」' : `次の${n.t + 1}凸まで あと${TOTSU_COST[n.t] - n.fill}個`));
  $('stack').disabled = !own.stock; $('stack').textContent = own.stock ? `まとめて重ねる（+${own.stock}）` : '重ねるパーツなし'; $('equip').disabled = id === cur.id; $('equip').textContent = id === cur.id ? '装備中' : '付け替える';
}
// ステージ選択。左の一覧から選ぶと、右にくわしく出る
let stSel = 0;
function openStages(sel) {
  const top = Math.min(LAST_STAGE, S.cleared + 1); stSel = typeof sel === 'number' ? sel : stSel && stSel <= S.cleared ? stSel : top; show('stage'); $('again').hidden = S.cleared < LAST_STAGE;
  const list = $('stlist'); list.innerHTML = '';
  for (let st = 1; st <= LAST_STAGE; st++) { const open = unlocked(S, st), b = el('button', (st === stSel ? 'sel' : '') + (open ? '' : ' lock')); b.dataset.st = st; b.append(el('b', '', `${st}　${open ? STAGES[st].name : '？？？'}`), el('small', '', open ? (st <= S.cleared ? `撃破 ${killsOf(S, st)}回` : 'まだ倒していない') : `ステージ${st - 1}を倒すと開く`)); b.disabled = !open; if (picksOwed(S, st) > 0) b.append(el('i', 'dot')); b.onclick = () => { audioOn(); SE.tap(); openStages(st); }; list.append(b); }
  const st = stSel, d = STAGES[st], k = killsOf(S, st), card = $('card'), cv = el('canvas'); card.innerHTML = ''; card.dataset.st = st; card.append(cv); port = { c: fitCanvas(cv, 170, 178), w: 170, h: 178, x: 88, y: 170, s: 1.08, ser: Object.fromEntries(SLOTS.map(s => [s, st])), flip: true };
  const inf = el('div', 'inf'), fit = el('dl'), row = (a, b, v) => fit.append(el('dt', '', a), el('dd', v > 1 ? 'up' : v < 1 ? 'down' : '', b)), wd = v => v > 1 ? '有利' : v < 1 ? '不利' : 'ふつう';
  inf.append(el('h3', '', d.boss.name)); row('装甲', d.boss.armor, 1.0); for (const a of ['armR', 'armL']) { const v = AFF[PARTS[S.equip[a]].type][d.boss.armor]; row(SLOT_NAME[a], `${PARTS[S.equip[a]].type} ${wd(v)}`, v); }
  const l = PARTS[S.equip.legs].land[d.land], h = AFF[d.boss.type][PARTS[S.equip.body].armor]; row(d.land, `脚 ${l}`, TERRAIN_UP[l]); row('敵の攻撃', `${d.boss.type} ${h > 1 ? '痛い' : h < 1 ? '軽い' : 'ふつう'}`, 2 - h); inf.append(fit); card.append(inf);
  const own = el('div', 'own'); for (const s of SLOTS) { const id = s + '_0' + st, p = S.parts[id], x = el('div', p ? '' : 'no'), ic = el('canvas'); x.append(ic, el('small', '', p ? `${p.t}凸` : '未入手')); partIcon(ic, id, 38); own.append(x); } card.append(own);
  card.append(el('p', 'sub cnt', `ネジ${d.screws}` + (k ? `　ごほうびまで あと${PICK_EVERY - k % PICK_EVERY}回` : '') + (k < DIRECT_AFTER ? `　あと${DIRECT_AFTER - k}回でボス直行` : '')));
  const bt = el('div', 'btns'); bt.append(button('出撃', () => startBattle(st, false), 'main')); if (k >= DIRECT_AFTER) bt.append(button('ボス直行', () => startBattle(st, true))); card.append(bt);
}
function bindUI() {
  $('go').onclick = () => { audioOn(); SE.tap(); guideDone('start'); if (seen('equip')) guideDone('again'); guideHide(); openStages(); }; $('again').onclick = () => { audioOn(); openEnding(); }; $('endback').onclick = () => { audioOn(); SE.tap(); openGarage(); }; $('back').onclick = () => { audioOn(); SE.tap(); openGarage(); };
  $('tune').onclick = () => { const c = tuneCost(S.lv); if (S.screws < c) return; audioOn(); S.screws -= c; S.lv++; guideDone('tune'); save(); SE.up(); drawGarage('all'); guideGarage(); };
  $('equip').onclick = () => { audioOn(); S.equip[gSlot] = gSel; if (PARTS[gSel].series) guideDone('equip'); save(); SE.equip(); buzz(30); drawGarage(gSlot); guideGarage(); };
  $('stack').onclick = () => { audioOn(); const a = S.parts[gSel].t, n = stackAll(S, gSel); save(); n.t > a ? SE.up() : SE.equip(); drawGarage(S.equip[gSlot] === gSel ? gSlot : null); };
  $('cfg').onclick = () => { audioOn(); SE.tap(); openSettings(); }; $('help').onclick = () => { audioOn(); SE.tap(); openHelp(); }; $('modal').onclick = e => { if (e.target === $('modal')) closeModal(); };
  $('auto').onclick = () => { S.opt.auto = !S.opt.auto; save(); toggles(); refresh(); }; $('spd').onclick = () => { S.opt.speed = S.opt.speed > 1 ? 1 : 2; save(); toggles(); }; $('quit').onclick = () => openGarage();
  $('rot').onclick = () => { forceRotate = true; layout(); };
  addEventListener('keydown', e => { const a = { j: 'armR', f: 'armL', k: 'head', l: 'body', ' ': 'guard' }[e.key.toLowerCase()]; if (a && screen === 'battle') { e.preventDefault(); $('a-' + a).click(); } });
}
