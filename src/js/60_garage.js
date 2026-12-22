// ガレージ（付け替え・凸・出撃）
let gSlot = 'armR', gSel = null;
function openGarage(slot) { if (SLOT_NAME[slot]) gSlot = slot; gSel = S.equip[gSlot]; B = null; show('garage'); drawGarage(); }
const val = (p, t, k) => Math.round(p[k] * mul(t));
function drawGarage(anim) {
  const c = fitCanvas($('gcv'), 230, 236); drawRobot(c, 112, 222, 1.42, seriesOf(), { gold: Object.fromEntries(SLOTS.map(s => [s, S.parts[S.equip[s]].t >= 5])), flash: anim }); if (anim) setTimeout(() => screen === 'garage' && drawGarage(), 140);
  const box = $('slots'); box.innerHTML = '';
  for (const s of SLOTS) { const p = S.parts[S.equip[s]], b = el('button', s === gSlot ? 'sel' : ''); b.append(el('b', '', SLOT_NAME[s]), el('small', '', PARTS[S.equip[s]].name + (PARTS[S.equip[s]].series ? ` ${p.t}凸` : ''))); if (Object.keys(S.parts).some(i => PARTS[i].slot === s && S.parts[i].stock > 0)) b.append(el('i', 'dot')); b.onclick = () => { audioOn(); SE.tap(); gSlot = s; gSel = S.equip[s]; drawGarage(); }; box.append(b); }
  const list = $('plist'); list.innerHTML = '';
  for (const id of [gSlot + '_00', gSlot + '_01']) { const own = S.parts[id], p = PARTS[id], b = el('button', id === gSel ? 'sel' : ''), cv = el('canvas'); if (!own) { b.classList.add('no'); b.append(el('em', '', '？'), el('b', '', '未入手'), el('small', '', 'ガリガドリルが落とす')); } else { b.append(cv, el('b', '', p.name), el('small', '', S.equip[gSlot] === id ? '装備中' : own.stock ? `重ねられる +${own.stock}` : p.series ? `${own.t}凸` : '初期装備')); partIcon(cv, id, 64); } b.disabled = !own; b.onclick = () => { audioOn(); SE.tap(); gSel = id; drawGarage(); }; list.append(b); }
  drawDetail();
  $('kills').textContent = S.kills ? `ガリガドリル撃破 ${S.kills}回　ごほうびまで あと${PICK_EVERY - S.kills % PICK_EVERY}回` : 'ガリガドリルを倒して、パーツをうばおう'; $('pick').hidden = !picksOwed(S);
  document.querySelectorAll('#lv button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.lv === S.opt.level)); $('direct').hidden = S.kills < DIRECT_AFTER; $('direct').setAttribute('aria-pressed', S.opt.direct); $('se').setAttribute('aria-pressed', S.opt.se);
}
function drawDetail() {
  const id = gSel, p = PARTS[id], own = S.parts[id], cur = PARTS[S.equip[gSlot]], co = S.parts[cur.id], d = $('detail'), n = stackPreview(own); d.innerHTML = '';
  d.append(el('h3', '', p.name)); if (p.series) d.append(el('p', 'totsu', n.t > own.t ? `${own.t}凸 → ${n.t}凸` : `${own.t}凸`));
  d.append(el('p', 'sub', p.desc ? (p.act ? p.act + '：' : '') + p.desc : p.type + (p.slot === 'armR' ? '・重いが狙いは荒い' : '・軽くて狙いが正確')));
  const tb = el('dl'), row = (k, a, b, good) => { const x = el('dd'); if (a !== b) { x.append(el('span', '', a + ' → '), el('b', good ? 'up' : 'down', b)); } else x.append(el('b', '', b)); tb.append(el('dt', '', k), x); };
  if (id === cur.id) { const nx = n.t; if (p.power) row('威力', val(p, own.t, 'power'), val(p, nx, 'power'), true); row('耐久', val(p, own.t, 'hp'), val(p, nx, 'hp'), true); if (p.wait) row('次まで', p.wait.toFixed(1) + '秒', p.wait.toFixed(1) + '秒'); }
  else { if (p.power || cur.power) { const a = val(cur, co.t, 'power'), b = val(p, own.t, 'power'); row('威力', a || 'なし', b || 'なし', b > a); } row('耐久', val(cur, co.t, 'hp'), val(p, own.t, 'hp'), val(p, own.t, 'hp') > val(cur, co.t, 'hp')); if (p.wait) row('次まで', cur.wait.toFixed(1) + '秒', p.wait.toFixed(1) + '秒', p.wait < cur.wait); }
  d.append(tb); if (p.series) d.append(el('p', 'sub', n.t >= 5 ? '最大まで重ねた「金ツギ」' : `次の${n.t + 1}凸まで あと${TOTSU_COST[n.t] - n.fill}個`));
  $('stack').disabled = !own.stock; $('stack').textContent = own.stock ? `まとめて重ねる（+${own.stock}）` : '重ねるパーツなし'; $('equip').disabled = id === cur.id; $('equip').textContent = id === cur.id ? '装備中' : '付け替える';
}
function bindUI() {
  $('go').onclick = () => { audioOn(); startBattle(); }; $('pick').onclick = () => { audioOn(); pickScreen(); };
  $('equip').onclick = () => { audioOn(); S.equip[gSlot] = gSel; save(); SE.equip(); drawGarage(gSlot); };
  $('stack').onclick = () => { audioOn(); const a = S.parts[gSel].t, n = stackAll(S, gSel); save(); n.t > a ? SE.up() : SE.equip(); drawGarage(S.equip[gSlot] === gSel ? gSlot : null); };
  document.querySelectorAll('#lv button').forEach(b => b.onclick = () => { audioOn(); SE.tap(); S.opt.level = +b.dataset.lv; save(); drawGarage(); });
  $('direct').onclick = () => { S.opt.direct = !S.opt.direct; save(); drawGarage(); }; $('se').onclick = () => { S.opt.se = !S.opt.se; save(); audioOn(); SE.tap(); drawGarage(); };
  $('auto').onclick = () => { S.opt.auto = !S.opt.auto; save(); toggles(); refresh(); }; $('spd').onclick = () => { S.opt.speed = S.opt.speed > 1 ? 1 : 2; save(); toggles(); }; $('quit').onclick = () => openGarage();
  $('rot').onclick = () => { forceRotate = true; layout(); };
  let arm = 0; $('reset').onclick = e => { if (Date.now() - arm < 3000) { S = JSON.parse(JSON.stringify(DEF)); save(); arm = 0; e.target.textContent = 'データを消す'; openGarage('armR'); } else { arm = Date.now(); e.target.textContent = 'もう一度押すと消えます'; setTimeout(() => { e.target.textContent = 'データを消す'; }, 3000); } };
  addEventListener('keydown', e => { const a = { j: 'armR', f: 'armL', k: 'head', l: 'body', ' ': 'guard' }[e.key.toLowerCase()]; if (a && screen === 'battle') { e.preventDefault(); $('a-' + a).click(); } });
}
