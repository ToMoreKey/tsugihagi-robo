// 工房：重ねる（★）・強化・分解・図鑑
// パーツを何個か選ぶ窓。o.info(選んだもの)=説明、o.full(選んだもの)=これ以上選べない、o.act=決定ボタンの文字、o.go=決定
function openPicker(title, cands, o) {
  const on = new Set(), picked = () => cands.filter(x => on.has(x.u)); let arm = false;
  modal(title, d => {
    const info = el('p', 'msg'), quick = el('div', 'opts'), g = el('div', 'grid'), go = el('button', 'go2'); go.id = 'pick-go';
    const put = () => { const m = picked(); info.textContent = o.info(m); go.disabled = !m.length; go.textContent = arm ? '改や育てたパーツも消えます。もう一度押すと決定' : m.length ? o.act(m) : '使うパーツを選んでね'; go.classList.toggle('danger', arm); for (const b of g.children) b.setAttribute('aria-pressed', on.has(+b.dataset.u)); };
    const flip = u => { arm = false; if (on.has(u)) on.delete(u); else if (!o.full || !o.full(picked())) on.add(u); }, set = list => { on.clear(); arm = false; for (const x of list) { if (o.full && o.full(picked())) break; on.add(x.u); } put(); SE.tap(); };
    const a = button('だぶったクセだけ選ぶ', () => set(spare(cands, o.keep))), b = button('手つかずを全部選ぶ', () => set(cands.filter(isRaw))); a.id = 'pick-dup'; b.id = 'pick-raw'; quick.append(a, b);
    for (const x of cands) { const c = el('button'), cv = el('canvas'), t = el('span'); c.dataset.u = x.u; t.append(el('b', '', o.names ? nameOf(x) : titleOf(x) ? STAT[titleOf(x)].title : quirkName(x) + (x.k ? ' 改' : '')), el('small', '', `${o.names || titleOf(x) ? quirkName(x) + ' ' : ''}${isRaw(x) ? o.names ? '' : '手つかず' : `★${x.t} Lv${tuneLv(x)}`}`)); c.append(cv, t); partIcon(cv, x.p, 34, tintOf(x)); c.onclick = () => { SE.tap(); flip(x.u); put(); }; g.append(c); }
    go.onclick = () => { const m = picked(); if (!m.length) return; if (!arm && m.some(x => !isRaw(x))) { arm = true; put(); return; } o.go(m); }; put(); d.append(info, quick, g); return go;
  });
}
// 手つかずのうち、同じ名前で同じクセのものがほかに残る分
function spare(cands, keep) { const have = new Set(S.items.filter(x => !cands.includes(x) || !isRaw(x)).concat(keep || []).map(x => x.p + x.q)); return cands.filter(x => { if (!isRaw(x)) return false; const k = x.p + x.q; if (have.has(k)) return true; have.add(k); return false; }); }
const doneShop = anim => { $('modal').hidden = true; drawGarage(anim); tipNow(); };
function openFuse(it) {
  const c = mateOf(S, it).sort((a, b) => grown(a) - grown(b) || (a.q < b.q ? -1 : 1));
  openPicker(`${nameOf(it)}に重ねる`, c, {
    keep: [it], full: m => fusePreview(it, m).t >= 5, act: m => { const c = m.reduce((a, x) => a + copiesOf(x), 0); return `${m.length}個${c > m.length ? `（${c}個分）` : ''}を使って重ねる`; },
    info: m => { const n = fusePreview(it, m); return `クセ「${quirkName(it)}」の1個に重ねる。使ったパーツはなくなる。　★${it.t}${n.t > it.t ? ` → ★${n.t}` : ''}${n.t >= 5 ? `（最大${n.over ? `・${n.over}個分あまる` : ''}）` : `（★${n.t + 1}まで あと${TOTSU_COST[n.t] - n.f}個）`}`; },
    go: m => { const a = it.t; fuse(S, it, m); goalNews(goalUp(S, 'fuse')); gSel = it.u; save(); it.t > a ? SE.up() : SE.equip(); doneShop(wearing(S, it.u) ? gSlot : null); if (it.t > a) { if (it.t >= 5 && S.items.filter(q => q.t >= 5).length === 1) { shotAdd(`はじめての★5「${PARTS[it.p].name}」`, S.cleared || 1); save(); } starUp(it, a); } },
  });
}
function openTidy() {
  const c = S.items.filter(x => PARTS[x.p].slot === gSlot && !x.l && !kept(S, x.u)).sort((a, b) => PARTS[a.p].series - PARTS[b.p].series || grown(a) - grown(b)), worth = m => scrapWorth(S, m);
  if (!c.length) { modal('分解', d => d.append(el('p', '', `「${SLOT_NAME[gSlot]}」には、分解できるパーツがありません。装備中と、装備セットに入っているもの、鍵をかけたパーツは出てきません。`))); return; }
  openPicker(`${SLOT_NAME[gSlot]}を分解してネジにする`, c, { names: true, act: m => `${m.length}個を分解して、ネジ${worth(m)}個にする`, info: m => m.length ? `ネジ ${S.screws} → ${S.screws + worth(m)}` : '装備中・装備セット・鍵のパーツは出てきません。', go: m => { scrap(S, m); save(); SE.brk(); doneShop(); } });
}
// 強化（チューニング）。変化を見せてから、もう一度押して決める。やり直すと白紙になる
function openTune(it) {
  let arm = null, did = false, wipe = false; const p = PARTS[it.p];
  const draw = () => modal(`強化：${nameOf(it)}`, d => {
    const lv = tuneLv(it), mx = tuneMax(it), cost = costOf(it), poor = S.screws < cost, st = statsOf(it), g = el('div', 'tunes');
    d.append(el('p', 'msg', lv >= mx ? `Lv${lv}で上限。${it.t === 4 ? `★5にすると、Lv${TUNE_TOP}まで上がる。` : it.t < 5 ? '★を増やすと、上限も1つ上がる。' : ''}` : `Lv${lv}/${mx}　1回 ネジ${cost}（いま${S.screws}）　${poor ? `あと${cost - S.screws}個たりない` : '選ぶ前に、変化を見られます'}`));
    for (const k of SLOT_STATS[p.slot]) {
      const n = (it.n[k] || 0), t = statsOf({ ...it, n: { ...it.n, [k]: n + 1 } }), ok = canTune(it, k), b = el('button', arm === k ? 'arm' : ''); b.dataset.k = k; b.disabled = !ok || poor;
      const pip = el('span', 'pips'); for (let i = 0; i < Math.max(TITLE_AT, n); i++) pip.append(el('i', i < n ? 'on' : ''));
      b.append(el('b', '', statName(it, k)), el('em', '', ok ? `${statText(it, k, st[k])} → ${statText(it, k, t[k])}` : `${statText(it, k, st[k])}${lv < mx ? ' 最大' : ''}`), el('small', '', arm === k ? 'もう一度押すと決定' : n < TITLE_AT ? `「${STAT[k].title}」まで あと${TITLE_AT - n}` : titleOf(it) === k ? `「${STAT[k].title}」になった！` : `${n}回`), pip);
      b.onclick = () => { audioOn(); wipe = false; if (arm !== k) { arm = k; SE.tap(); draw(); return; } const was = titleOf(it); if (!tune(S, it, k)) return; goalNews(goalUp(S, 'tune')); did = true; delete it.w; arm = null; save(); titleOf(it) !== was ? SE.win() : SE.up(); buzz(25); draw(); }; g.append(b);
    }
    if (lv) { const n = tuneBack(S, it), u = button(wipe ? `もう一度押すとLv0にもどる（ネジ＋${n}）` : `強化をやり直す（ネジ${n}がもどる）`, () => { arm = null; if (!wipe) { wipe = true; draw(); return; } wipe = false; untune(S, it); did = true; save(); SE.brk(); draw(); }, wipe ? 'danger' : ''); u.id = 'untune'; d.append(g, u, el('p', 'sub', `やり直すと、使ったネジの${TUNE_BACK * 10}割がもどる。★とクセは、そのまま残る。`)); } else d.append(g); d.append(quirkGo(it)); $('modal').dataset.after = did && wearing(S, it.u) ? 'all' : '';
  });
  draw();
}
// クセのつけ直し。いまのクセと、出た候補をならべて選ぶ。選ぶまで、候補は残る（窓を閉じても消えない）
function quirkGo(x) { const b = button(x.j ? 'クセのつけ直し（候補あり）' : 'クセをつけ直す', () => openQuirk(x)); b.id = 'requirk'; return b; }
function openQuirk(it) {
  const slot = PARTS[it.p].slot, card = (h, q, o) => { const x = { ...it, q: q.q, r: q.r }, e = el('div', 'qcard ' + (o ? 'new' : '')); e.append(el('small', '', h), el('b', '', quirkName(x)), el('p', '', x.q === 'plain' && !x.k ? '目立つ特徴はない' : modText(x))); if (o) { const a = statsOf(it), b = statsOf(x), g = el('p', 'df'); for (const k of SLOT_STATS[slot]) { const p = statText(it, k, a[k]), n = statText(x, k, b[k]); if (p === n) continue; const up = (parseFloat(n) > parseFloat(p)) !== !!STAT[k].less; g.append(el('span', up ? 'up' : 'down', `${statName(it, k)} ${p}→${n}`)); } e.append(g); } return e; };
  let want = '';
  const draw = (did = false) => {
    modal(`クセのつけ直し：${nameOf(it)}`, d => {
      const c = rerollCost(S, it), poor = S.screws < c, r = el('div', 'opts'); d.append(card('いまのクセ', it));
      if (it.j) { d.append(card(`出たクセ${[it.j.q, it.j.r].some(q => q && !(S.book[it.p] || []).includes(q)) ? '（図鑑にない）' : ''}`, it.j, true)); const a = button('いまのまま', () => { takeQuirk(S, it, false); save(); draw(true); }), b = button('このクセにする', () => { takeQuirk(S, it, true); delete it.w; save(); SE.up(); buzz(25); draw(true); }, 'go2'); a.id = 'rq-no'; b.id = 'rq-yes'; r.append(a, b); }
      const go = button(`${it.j ? 'もう一度つけ直す' : 'つけ直す'}　ネジ${c}`, () => { if (!reroll(S, it)) return; save(); SE.win(); draw(true); }, it.j ? '' : 'go2'); go.id = 'rq-go'; go.disabled = poor; d.append(r, go, el('p', 'msg', poor ? `ネジが、あと${c - S.screws}個たりない（いま${S.screws}）` : `いまのネジ ${S.screws}　★と強化は、そのまま残る。`));
      const p = el('div', 'bk'), mo = S.mo || 0, can = mo >= ROAD.use && !it.j; p.id = 'rq-list'; for (const q of quirksOf(slot)) if (!it.k || q !== 'plain') { const has = quirkList(it).includes(q); if (can && !has) { const b = button(QUIRKS[q].name, () => { want = want === q ? '' : q; draw(did); }, 'thin'); b.dataset.q = q; b.setAttribute('aria-pressed', want === q); p.append(b); } else p.append(el('span', has ? 'got1' : '', QUIRKS[q].name)); }
      d.append(el('h3', '', it.k ? '出るクセ（この中から2つ）' : '出るクセ')); if (S.cleared >= ROAD.from) d.append(el('p', 'sub hi', it.j ? '先に、上の2つから選ぶ。' : can ? `クセのもと${ROAD.use}個で、欲しいクセを選べる（いま${mo}個）` : `クセのもとが${ROAD.use}個あると、欲しいクセを選べる（いま${mo}個）。エリアを${ROAD.moto}つ越えるごとに1個。`)); d.append(p);
      if (can && want) for (const out of it.k ? [it.q, it.r] : [it.q]) { const c = card(it.k ? `「${QUIRKS[out].name}」と入れかえる` : '選んだクセ', wishTo(it, want, out), true), b = button(`クセのもと${ROAD.use}個で、このクセにする`, () => { if (!wishQuirk(S, it, want, out)) return; want = ''; save(); SE.up(); buzz(25); draw(true); }, 'go2'); b.className += ' rq-wish'; c.append(b); d.append(c); }
      d.append(el('p', 'sub', '気に入らなければ、いまのままにできる（ネジはもどらない）。同じパーツをつけ直すほど、ネジが多くいる。'));
    }); if (did && wearing(S, it.u)) $('modal').dataset.after = slot;
  };
  draw();
}
// 図鑑：見つけたクセ
const serOn = SERIES.map((_, i) => i).filter(openSer);   // いまの版に出てよい系列
const bookAll = SLOTS.reduce((a, s) => a + quirksOf(s).length, 0) * serOn.length, partOn = id => !!PARTS[id] && openSer(PARTS[id].series), bookNow = s => Object.keys(s.book).reduce((a, id) => a + (partOn(id) ? s.book[id].length : 0), 0);
// 部位ごと、またはボスごとに並べる。押すと、見つけたクセが見られる
let bkSlot = 'armR';
function bookPane(d) {
  const top = Math.min(LAST_STAGE, S.cleared + 2), cn = el('div', 'cnts'), ch = el('div', 'chips'), n = (t, a, b) => { const s = el('span', '', t + ' '); s.append(el('b', '', `${a}/${b}`)); cn.append(s); }, own = Object.keys(S.book).filter(partOn).length;
  n('パーツ', own, SLOTS.length * serOn.length); n('クセ', bookNow(S), bookAll); n('改', Object.keys(S.kai).filter(partOn).length, SLOTS.length * (LAST_STAGE + (OPEN.gacha ? 12 : 0)));
  for (const k of [...SLOTS, 'boss']) ch.append(button(k === 'boss' ? 'ボス順' : SLOT_NAME[k], () => { bkSlot = k; openMenu('book'); }, k === bkSlot ? 'sel' : '')); { const b = button('旅のアルバム', openAlbum); b.id = 'album'; cn.append(b); const q = button(`組み合わせ ${comboN(S)}/${COMBOS.length}`, openCombos); q.id = 'combos'; cn.append(q); } d.append(cn, ch);
  const one = (s, i) => { const id = s + '_0' + i, b = S.book[id] || [], x = el('button', b.length ? '' : 'no'), cv = el('canvas'); x.append(cv, el('b', '', b.length ? PARTS[id].name : '？？？'), el('small', '', b.length ? `クセ ${b.length}/${quirksOf(s).length}` : srcName(i))); if (S.kai[id]) x.append(el('u', 'tag kaitag', '改')); partIcon(cv, id, 50); x.onclick = () => { audioOn(); SE.tap(); openBookPart(s, i); }; return x; };
  const all = [...Array.from({ length: top }, (_, i) => bossSer(i + 1)), ...rivalOrder(S), ...GUEST, ...(weekOpen(S) ? WEEK_LIST : []), ...(hutOpen(S) ? Object.values(BOXES).flatMap(b => b.ser) : [])];
  if (bkSlot === 'boss') for (const i of all) { const g = el('div', 'zk'); for (const s of SLOTS) g.append(one(s, i)); d.append(el('h3', '', i >= 35 && i < 47 ? `ガチャ　${ROBO5[i - 30]}` : isSpSer(i) ? `${isWeek(i) ? weekOf(i) + '曜日' : isGuest(i) ? 'コラボ' : 'ライバル'}　${spOpen(S, i) ? spName(i) : '？？？'}` : `${stOfSer(i)}　${unlocked(S, stOfSer(i)) ? STAGES[stOfSer(i)].boss.name : '？？？'}`), g); }
  else { const g = el('div', 'zk'); for (const i of all) g.append(one(bkSlot, i)); d.append(g); }
}
function openBookPart(s, i) {
  const id = s + '_0' + i, b = S.book[id] || [], p = PARTS[id];
  modal(b.length ? p.name : '？？？', d => {
    d.append(el('p', '', i >= 35 && i < 47 ? `ガチャ小屋の「${BOXES[boxKey(i)].name}」の箱から出る、${ROBO5[i - 30]}の「${SLOT_NAME[s]}」。` : isWeek(i) ? `スペシャルの「曜日」で、${weekOf(i)}曜日に会える${ROBO5[i - 30]}が落とす「${SLOT_NAME[s]}」。` : isGuest(i) ? `コラボステージ「${GUESTS[i].place}」の${GUESTS[i].name}が落とす「${SLOT_NAME[s]}」。` : isFig(i) ? `${i === S.start ? 'はじめに選んだ姿。' : ''}${rivalOpen(S, i) ? `ライバルの${FIGURES[i].boss}` : `${rivalCh(S, i)}章をクリアすると現れるライバル`}が落とす「${SLOT_NAME[s]}」。` : `ステージ${stOfSer(i)}${unlocked(S, stOfSer(i)) ? `「${STAGES[stOfSer(i)].name}」の${STAGES[stOfSer(i)].boss.name}` : 'のボス'}が落とす「${SLOT_NAME[s]}」。`)); if (b.length) { const ft = featOf({ p: id, q: 'plain', t: 0, n: {} }); if (p.desc) d.append(el('p', 'feat', (p.act ? p.act + '：' : '') + p.desc)); if (ft) d.append(el('p', 'feat', `${ft.name}：${ft.text}`)); }
    d.append(el('h3', '', `見つけたクセ ${b.length}/${quirksOf(s).length}`)); const r = el('div', 'bk'); if (extraOpen(S) && !isSpSer(i)) r.append(el('span', S.kai[id] ? 'got2' : '', S.kai[id] ? '改' : '改 ？')); for (const q of quirksOf(s)) r.append(el('span', b.includes(q) ? 'got1' : '', b.includes(q) ? QUIRKS[q].name : '？')); d.append(r);
  });
}
// ロボLvができる前から遊んでいた人への、1回だけのお知らせ
function openReborn() { delete S.reborn; save(); modal('大きく生まれ変わりました', d => { for (const t of [`「ロボLv」ができました。ボスやエリアを越えると上がり、付けているパーツすべてに同じだけ効きます。これまでの戦いのぶんで、ロボLv${S.rl}から始まります。`, 'パーツの基礎の強さが、全部同じになりました。昔のパーツも、拾ったばかりのパーツも、すぐ戦えます。', 'そのかわり、うでには「ナパーム」「連射」「捨て身」などのわざ、どうたいと脚には「逆境」「はね返り」などの特徴が付きました。', 'ステージは「3つのエリア＋ボス」になりました。道を選びながら進み、途中で付け替えもできます。', '★（重ねた段階）・強化・クセは、そのまま残っています。新しいステージも開きます。']) d.append(el('p', '', t)); }); }
// 古いセーブを今の形に直したあとの、1回だけのお知らせ
function openNews() {
  const back = S.refund; delete S.refund; save();
  modal('ガレージが新しくなりました', d => { for (const t of ['同じパーツを何個でも持てるようになり、1個ずつ「クセ」が付きました。', '重ねて強くしていたパーツは、そのまま1個として残っています。重ねる前のパーツは、クセちがいの1個ずつになりました。', `チューニングは、パーツごとに伸ばす項目を選ぶ形になりました。${back ? `これまで使ったネジ ${back}個は、すべてお返ししました。` : ''}`, 'パーツに「重さ」ができました。きゃくぶの「積載」をこえると遅くなり、余裕があると少し速くなります。']) d.append(el('p', '', t)); });
}
