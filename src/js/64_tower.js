// はてなしの塔の画面。計算は 42_modes.js
const landText = st => `${STAGES[st].name}（${STAGES[st].land}）　${STAGES[st].boss.armor}の敵`;
function hpBars(run) { const g = el('div', 'tbars'); for (const s of SLOTS) { const v = run.hp[s], i = el('i'), u = el('u'); u.style.width = v * 100 + '%'; u.style.background = hpCol(v); i.append(u); g.append(el('b', '', SLOT_NAME[s]), i, el('span', v <= 0 ? 'down' : '', v <= 0 ? '故障' : Math.max(1, Math.round(v * 100)) + '%')); } return g; }
function upText(run) { return [['atk', '威力'], ['cut', '受けるダメージ'], ['spd', '速さ']].map(([k, n]) => { const v = Math.round((run.up[k] - 1) * 100); return v ? `${n}${v > 0 ? '＋' : '−'}${Math.abs(v)}%` : ''; }).filter(Boolean).join('　'); }
const loot = (run, half) => { const n = kaiNow(run); return { mats: Object.fromEntries(Object.entries(run.mats || {}).map(([k, v]) => [k, half ? Math.ceil(v / 2) : v])), screws: half ? Math.round(run.screws / 2) : run.screws, kai: half ? Math.ceil(n / 2) : n }; };
const lootText = l => `ネジ${l.screws}・資材${Object.values(l.mats).reduce((a, b) => a + b, 0)}${l.kai ? `・改${l.kai}個` : ''}`;
const climb = (from = 0) => { S.run = { ...newRun(Math.random, S.cleared, +from || 0), old: S.tower }; startTower(); };
function openTower() {
  if (S.run && S.run.b) { restTower(true); return; }
  modal('はてなしの塔', d => {
    d.append(el('p', 'big', `最高記録　${S.tower ? S.tower + '階' : 'まだなし'}`));
    for (const t of ['どこまでも続く塔。登るほど敵が強くなり、5階ごとにボスが出る。', 'ボスを倒すと、3つの助けから1つを選べる。そこで「持って帰る」か「続ける」かを決める。', '10階ごとに「改」パーツを1個もらえる。負けたり途中でやめたりすると、ごほうびは半分になる。', '減った耐久は次の階へ持ちこす。ボスのあとの休けい中なら、ゲームを閉じても続きから遊べる。']) d.append(el('p', '', t));
    const f = towerFrom(S.tower); if (f) { const b = button(`${f * TOWER.step + 1}階から挑戦する`, () => { $('modal').hidden = true; climb(f); }, 'go2'); b.id = 'tower-mid'; d.children[0].after(b, el('p', 'sub', '途中から始めると、ごほうびは始めた階からの分になる。')); }
    return button(f ? '1階から挑戦する' : '挑戦する', () => { $('modal').hidden = true; climb(); }, f ? 'go2 alt' : 'go2');
  });
}
function startTower() { const run = S.run; if (run.raid == null) run.raid = rollRaid(floorsOf(run)); save(); lastRun = { stage: run.st, direct: false, tower: true, raid: run.raid }; const d = towerDef(run); enter({ stage: run.st, def: run.raid ? foe5(d, run.raid) : d, keep: run, up: run.up }); }
// ボスを倒したあとの休けい。閉じても、ここから続けられる
function restTower(back) {
  const run = S.run; if (!back) { const rd = run.raid; delete run.raid; if (rd && hutOpen(S)) { const g = gachaOf(S), k = boxKey(rd); g.plan[k] = (g.plan[k] || 0) + GACHA.raidPlan; run.won = `${ROBO5[rd - 30]}に勝った！　「${BOXES[k].name}」の設計図 ＋${GACHA.raidPlan}枚`; } else delete run.won; goalNews(goalUp(S, 'tower', TOWER.step)); reqNews(reqUp(S, reqCtx('tower', { st: run.st, floors: TOWER.step }))); passRun(run, B); run.help = rollHelps(run, Math.random, helpCount(S)); S.tower = Math.max(S.tower, floorsOf(run)); run.gain = addXp(S, XP.tower, ...(S.cleared > CHAPTER1 ? [S.cleared, false] : [CHAPTER1, true])); rollShop(S); save(); SE.up(); }
  const box = resBox(run.st), fl = floorsOf(run), next = (kaiOf(fl) + 1) * TOWER.kaiEvery; B = null;
  box.append(el('h2', '', `${fl}階を突破！`)); if (run.won) box.append(el('p', 'news', run.won)); const row = el('div', 'rest'), l = el('div'), r = el('div', 'helps' + (run.help && run.help.length > 3 ? ' many' : '')); l.append(hpBars(run)); if (run.gain) l.append(xpLine(run.gain)); if (!back) l.append(msRow()); l.append(el('p', 'sub', upText(run) || 'まだ強化なし')); row.append(l, r); box.append(row);
  const bt = el('div', 'btns'), go = button(run.help ? '助けを1つ選んでね' : `続ける（${fl + 1}階へ）`, startTower, 'main'); go.id = 'tower-go'; go.disabled = !!run.help;
  if (run.help) for (const k of run.help) { const b = el('button'); b.dataset.k = k; b.append(el('b', '', HELPS[k].name), el('small', '', HELPS[k].text)); b.onclick = () => { audioOn(); SE.up(); HELPS[k].go(run); delete run.help; save(); restTower(true); }; r.append(b); }
  else r.append(el('p', 'big', `次は ${fl + 1}〜${fl + TOWER.step}階`), el('p', '', landText(run.st)), el('p', 'sub', `ボスは${STAGES[run.st].boss.name}${run.b >= TOWER.moveFrom ? `。「${HARD[run.st].move.name}」を使ってくる` : ''}`));
  box.append(el('p', 'news', `いま帰ると ${lootText(loot(run))}　負けると ${lootText(loot(run, true))}`), el('p', 'sub', `次の「改」は${next}階`)); const home = button('持って帰る', () => endTower(true)); home.id = 'tower-home'; bt.append(home); const rr = rerolls(S) - (run.rr || 0);
  if (run.help && rr > 0) { const b = button(`選び直す（あと${rr}回）`, () => { run.rr = (run.rr || 0) + 1; run.help = rollHelps(run, Math.random, helpCount(S)); save(); restTower(true); }); b.id = 'tower-re'; bt.append(b); } bt.append(go); box.append(bt);
}
function endTower(safe, quit) {
  guideHide(); bgm('garage'); const adv = !safe && !quit && B ? adviceRow() : null, run = S.run, lost = !safe && !quit && !!run.raid && B && B.isBoss, l = loot(run, !safe && !lost), fl = floorsOf(run) + (safe ? 0 : B.wave), box = resBox(run.st), got = []; S.tower = Math.max(S.tower, fl);
  if (!safe && B && B.wave) goalNews(goalUp(S, 'tower', B.wave)); for (const m in l.mats) addMats(S, m, l.mats[m]); if (B) rollShop(S); S.screws += l.screws; for (let i = 0; i < l.kai; i++) got.push(gainPart(S, SLOTS[Math.floor(Math.random() * 5)] + '_0' + bossSer(1 + Math.floor(Math.random() * Math.max(CHAPTER1, S.cleared))), Math.random, true).it); S.run = null; save(); B = null;
  box.append(el('h2', '', safe ? '塔から帰ってきた！' : quit ? '塔をおりた' : '塔の途中で力尽きた…'), el('p', 'big', `登った階 ${fl}　最高記録 ${S.tower}階${fl > (run.old || 0) ? '　記録更新！' : ''}`), el('p', '', `ごほうび${safe ? '' : lost ? '（乱入に負けたので、減らない）' : '（半分）'}：${lootText(l)}${l.kai ? '' : `　「改」は${TOWER.kaiEvery}階から`}`)); if (!safe && !quit) box.append(msRow()); if (adv) box.append(adv);
  if (got.length) { const g = el('div', 'picks tgot'); for (const it of got.slice(0, 5)) { const x = el('div'), cv = el('canvas'); x.append(cv, el('b', '', partName(it)), el('small', '', quirkName(it))); partIcon(cv, it.p, 60); g.append(x); } box.append(g); if (got.length > 5) box.append(el('p', 'sub', `ほか${got.length - 5}個`)); }
  if (safe) SE.win(); const bt = el('div', 'btns'); bt.append(button('もう一度挑戦', () => climb(run.from), 'main'), button('ホームへ', openHome)); box.append(bt);
}
