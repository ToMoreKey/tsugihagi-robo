// ガチャ小屋の画面と演出、ログインボーナスときょうの目標の窓。計算は 54_gacha.js と 55_daily.js
let GS = null;   // { tab:'gold'|'junk', c, t, bots, play:演出の状態 }
const gcImg = (id, h, cls = '') => { const a = ART['gc_' + id], e = el('img', cls); e.alt = ''; if (a) { e.src = a[0]; e.style.height = h + 'px'; e.style.width = Math.round(h * a[1] / a[2]) + 'px'; } return e; };
// 絵を、中心(x, y)・高さhで描く
function drawGc(c, id, x, y, h, rot = 0, sx = 1) { const im = IMG['gc_' + id]; if (!im) return; const w = h * im.width / im.height; c.save(); c.translate(x, y); if (rot) c.rotate(rot); c.scale(sx, 1); c.drawImage(im, -w / 2, -h / 2, w, h); c.restore(); }
const goldLine = () => { const p = el('span', 'gold'); p.append(gcImg('gold', 20), el('b', '', String(S.gold || 0))); return p; };
function openHut(tab) {
  if (!hutOpen(S)) { toast(`ステージ${HUT_AT}をクリアすると、ガチャ小屋が建つ`); return; } B = null; ride = null; gachaOf(S); ensureDay(S); bgm('gacha'); GS = { tab: tab || (GS && GS.tab) || 'gold', t: 0, c: null, bots: [], play: null }; show('gacha'); drawHut();
}
// 右（縦画面では下）の操作パネル
function drawHut() {
  const g = gachaOf(S), p = $('gpanel'), hd = $('gmoney'), tabs = el('div', 'gtabs'); if (GS.play) return; GS.c = null; $('gacha').classList.remove('play'); $('gshow').innerHTML = ''; hd.innerHTML = ''; hd.append(goldLine(), el('span', 'nj', `ネジ ${S.screws.toLocaleString()}`)); p.innerHTML = '';
  for (const [k, n] of [['gold', '金のガチャ'], ['junk', 'ガラクタガチャ']]) { const b = button(n, () => { GS.tab = k; drawHut(); }, k === GS.tab ? 'sel' : ''); b.dataset.k = k; tabs.append(b); } p.append(tabs); GS.bots = [];
  const two = (n, cost, img, ok, fn, id) => { const b = button('', fn, 'main'); b.id = id; b.disabled = !ok; b.append(el('b', '', `${n}回まわす`), gcImg(img, 18), el('span', '', cost.toLocaleString())); return b; }, bt = el('div', 'gbtns');
  if (GS.tab === 'gold') {
    const bx = el('div', 'gboxes'); for (const k in BOXES) { const b = button('', () => { g.box = k; save(); drawHut(); }, k === g.box ? 'sel' : ''); b.dataset.box = k; b.append(gcImg('plan_' + k, 26), el('span', '', BOXES[k].name)); bx.append(b); }
    const three = el('div', 'gthree'), w = Math.floor(((tall ? W - 24 : W < 840 ? 352 : 384) - 24 - 12) / 3), h = tall ? Math.max(96, Math.min(150, H - 640)) : 94; for (const n of BOXES[g.box].ser) { const b = button('', () => openRobo(n)), cv = el('canvas'), have = SLOTS.filter(s => S.book[`${s}_0${n}`]).length; b.dataset.n = n; b.append(cv, el('b', '', ROBO5[n - 30]), el('small', '', `${have}/5`)); three.append(b); GS.bots.push({ c: fitCanvas(cv, w, h), w, h, x: w / 2 - 5, y: h - 8, s: h / 178, ser: serAll(n) }); }
    const pl = g.plan[g.box] || 0, row = el('div', 'gplan'), tr = button(`設計図 ${pl}/${GACHA.plan}`, () => openTrade(g.box), pl >= GACHA.plan ? 'can' : ''), od = button('確率', () => openOdds()); tr.id = 'g-plan'; od.id = 'g-odds'; row.append(tr, od, el('p', 'sub', `限定以上まで あと${GACHA.miss + 1 - g.miss}回\n大当たりまで あと${GACHA.bigMiss + 1 - g.big}回`));
    bt.append(two(1, GACHA.one, 'gold', S.gold >= GACHA.one, () => playGold(1), 'g-one'), two(10, GACHA.ten, 'gold', S.gold >= GACHA.ten, () => playGold(10), 'g-ten')); p.append(bx, three, row, bt);
  } else {
    const left = junkLeft(S), c = junkCost(S), m = Math.max(1, Math.min(left, Math.floor(S.screws / c), 10)), od = button('出るもの', () => openOdds(true)), row = el('div', 'gplan'); od.id = 'g-odds'; row.append(od, el('p', 'sub', `きょうは、あと${left}回（1日${GACHA.junkMax}回まで）`));
    p.append(el('p', '', 'ネジで回す、さびたガチャ。クリアしたステージのパーツが、どれか1個出る。'), el('p', 'sub', '★の材料や、クセ集めに。限定ロボのパーツは出ない。'), row); bt.append(two(1, c, 'screw', left > 0 && S.screws >= c, () => playJunk(1), 'g-one')); if (m > 1) bt.append(two(m, c * m, 'screw', true, () => playJunk(m), 'g-ten')); p.append(bt);
  }
}
// ロボ1体の説明と、ためし乗り
function openRobo(n) {
  modal(ROBO5[n - 30], d => {
    const r = el('div', 'grobo'), cv = el('canvas'), t = el('div'); r.append(cv, t); d.append(r); const c = fitCanvas(cv, 150, 176), pic = () => { c.clearRect(0, 0, 150, 176); drawRobot(c, 68, 166, .95 * fitS(serAll(n), 170), serAll(n), { t: 1 }); }; pic(); for (const s of SLOTS) if (!IMG[`${s}_0${n}`]) onArt(`${s}_0${n}`, pic);
    const p = PARTS['armR_0' + n], f = featOf({ p: 'armR_0' + n, q: 'plain', t: 0, n: {} }); t.append(el('p', 'sub hi', `${PARTS['body_0' + n].armor}・${p.type}`), el('p', 'feat', `${f.name}：${f.text}`), el('p', '', `3つそろうと：${SET_TEXT[n][0]}`), el('p', '', `5つそろうと：${SET_TEXT[n][1]}`));
    const g = el('div', 'own'); for (const s of SLOTS) { const id = `${s}_0${n}`, k = S.items.filter(x => x.p === id).length, x = el('div', k ? '' : 'no'), q = el('span'), ic = el('canvas'); q.append(ic); x.append(q, k ? `${k}個` : '未入手'); partIcon(ic, id, 40); g.append(x); } d.append(g);
    const b = button('ためし乗り（1戦だけ動かしてみる）', () => { $('modal').hidden = true; startRide(n); }, 'go2'); b.id = 'g-ride'; return b;
  });
}
// 確率の一覧。引く前に、いつでも見られる
function openOdds(junk) {
  const pc = v => +(v * 100).toFixed(2) + '%', g = gachaOf(S), n = boxParts(g.box).length;
  modal(junk ? 'ガラクタガチャで出るもの' : `金のガチャの確率（${BOXES[g.box].name}）`, d => {
    const tb = el('table', 'odds'), row = (...a) => { const r = el('tr'); a.forEach((t, i) => r.append(el(i ? 'td' : 'th', '', t))); tb.append(r); };
    if (junk) { d.append(el('p', '', `クリアしたステージ（${Math.max(1, S.cleared)}面）の、5つの部位のパーツ。どれも同じ確率で、1種あたり${pc(1 / (Math.max(1, S.cleared) * 5))}。クセはランダム。`), el('p', '', `1回のネジは、いちばん進んだステージのボス1勝ぶん（いまは${junkCost(S)}）。1日${GACHA.junkMax}回まで。`), el('p', 'sub', '「改」と、限定ロボのパーツは出ない。')); return; }
    row('ランク', '確率', '出るもの'); row('ふつう', pc(1 - GACHA.big - GACHA.limit), 'クリアしたステージのパーツ1個'); row('限定', pc(GACHA.limit), `この箱の限定パーツ${n}種から1個（1種 ${pc(GACHA.limit / n)}）`); row('大当たり', pc(GACHA.big), `この箱の限定パーツの「改」1個（1種 ${pc(GACHA.big / n)}）`); d.append(tb);
    d.append(el('h3', '', '2つの保証'), el('p', '', `${GACHA.miss}回続けて「ふつう」なら、次は限定以上。`), el('p', '', `${GACHA.bigMiss}回続けて大当たりが出なければ、次は大当たり。`), el('p', '', `保証をふくめた実際の割合は、限定 約${pc(GACHA_REAL.limit)}、大当たり 約${pc(GACHA_REAL.big)}。保証までの回数は、箱を変えても引きつぐ。`));
    d.append(el('h3', '', '設計図'), el('p', '', `1回まわすごとに、その箱の設計図が1枚もらえる。${GACHA.plan}枚で、好きな限定パーツ1個と交換できる。塔の20階から先で乱入してくる限定ロボに勝つと、${GACHA.raidPlan}枚もらえる。`), el('h3', '', 'この箱の限定パーツ')); const ul = el('div', 'names'); for (const id of boxParts(g.box)) ul.append(el('span', '', PARTS[id].name)); d.append(ul, el('p', 'sub', 'お金で回すことはできない。箱は、いつでも4つとも選べる。'));
  });
}
function openTrade(k) {
  let arm = ''; modal(`設計図の交換（${BOXES[k].name}）`, d => {
    const g = el('div', 'goods trade'), pt = el('p', ''), put = () => { const n = gachaOf(S).plan[k] || 0; pt.textContent = `設計図 ${n}枚。${GACHA.plan}枚で、好きなパーツを1個選べる。`; g.innerHTML = ''; for (const id of boxParts(k)) { const b = el('button', arm === id ? 'arm' : ''), cv = el('canvas'), have = S.items.filter(x => x.p === id).length; b.dataset.p = id; b.append(cv, el('b', '', PARTS[id].name), el('small', '', have ? `${have}個持っている` : '未入手'), el('em', '', arm === id ? '押すと交換' : '')); partIcon(cv, id, 44); b.disabled = n < GACHA.plan;
      b.onclick = () => { audioOn(); if (arm !== id) { arm = id; SE.tap(); put(); return; } const r = planTrade(S, id); if (!r) return; save(); $('modal').hidden = true; play([r], 'plan'); }; g.append(b); } }; put(); d.append(pt, g);
  });
}
let hutSayT = 0;
function hutTalk() { const b = $('gsay'), l = NPC_HUT.talk[Math.floor(Math.random() * NPC_HUT.talk.length)]; b.textContent = `${NPC_HUT.name}「${l[1]}」`; b.hidden = false; SE.tap(); clearTimeout(hutSayT); hutSayT = setTimeout(() => { b.hidden = true; }, 5000); }
// ---- まわす。結果は演出の前に保存する
function playGold(n) { const r = pullGold(S, n); if (!r) return; autoStack(r); save(); play(r, 'gold'); }
function playJunk(n) { const r = pullJunk(S, n); if (!r) return; autoStack(r); goalNews(goalUp(S, 'junk', n)); save(); play(r, 'junk'); }
const capCol = r => r.rank === 'big' ? 'g' : r.rank === 'limit' ? 'b' : 's', PH = () => CALM ? [.25, .25, .25] : [.95, .85, .8];   // 長さ：回す・転がる・割れる
const cueSE = (k, ...a) => (SE[k] || SE.tap)(...a);
function play(res, from) {
  for (const r of res) { r.cv = document.createElement('canvas'); r.cv.keep = true; partIcon(r.cv, r.it.p, 128); } const hot = res.length > 1 ? res.filter(r => r.rank !== 'normal') : res;
  GS.play = { res, hot, i: 0, from, ph: from === 'plan' ? 2 : 0, t: 0, ang: 0, bits: [] }; $('gacha').classList.add('play'); $('gshow').innerHTML = ''; if (from !== 'plan') cueSE('crank'); else openCap();
}
const cur5 = () => GS.play.hot[GS.play.i];
function openCap() { const p = GS.play, r = cur5(); if (!r) return summary(); p.ph = 2; p.t = 0; cueSE('pop', capCol(r)); }
function reveal() {
  const p = GS.play, r = cur5(); p.ph = 3; p.t = 0; if (r.rank !== 'normal') { SE.win(); buzz(r.rank === 'big' ? 120 : 50); } else SE.up(); if (!CALM && r.rank !== 'normal') for (let i = 0; i < (r.rank === 'big' ? 60 : 26); i++) { const a = Math.random() * 6.3, v = 120 + Math.random() * 260; p.bits.push({ x: 0, y: 0, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120, l: 1 + Math.random() * .8, col: ['#ffd34d', '#ff7a5c', '#7ad0ff', '#fff'][i % 4], a, w: 4 + Math.random() * 5 }); }
  const it = r.it, d = $('gshow'), slot = PARTS[it.p].slot, ft = featOf(it), last = p.i >= p.hot.length - 1; d.innerHTML = ''; d.className = 'r-' + r.rank; d.append(el('span', 'rank', p.from === 'plan' ? '設計図で交換' : RANK_NAME[r.rank]), el('h2', '', partName(it)), el('p', '', `${SLOT_NAME[slot]}・クセ「${quirkName(it)}」${r.first ? '　はじめて！' : ''}`)); if (r.auto) d.append(el('p', 'sub stk', autoText(r))); if (ft) d.append(el('p', 'sub', `${ft.name}：${ft.text}`)); if (p.from === 'free') d.append(el('p', 'sub hi', `ステージ${HUT_AT}をクリアすると、街に「ガチャ小屋」が建つ`));
  const bt = el('div', 'btns'), on = button('いま付ける', () => { S.equip[slot] = it.u; delete it.w; save(); SE.equip(); buzz(30); p.ph = 4; p.t = 0; const its = wornAll(); p.bot = { ser: seriesOf(), shine: shinesOf(its), tint: tintsOf(its), kai: kaiSet(its), slot }; d.innerHTML = ''; const q = el('div', 'btns'); d.append(el('h2', '', `${partName(it)}を付けた！`), q); q.append(button(p.i < p.hot.length - 1 || p.res.length > 1 ? 'つぎへ' : 'もどる', nextCap, 'main'), button('ガレージへ', () => { endPlay(); openGarage(slot); })); }, 'main'); on.id = 'g-equip'; if (!r.auto) bt.append(on); const nx = button(!last || p.res.length > 1 ? 'つぎへ' : 'もどる', nextCap); nx.id = 'g-next'; bt.append(nx); d.append(bt);
}
function nextCap() { const p = GS.play; if (!p) return; if (p.i < p.hot.length - 1) { p.i++; openCap(); $('gshow').innerHTML = ''; } else if (p.res.length > 1) summary(); else { const free = p.from === 'free'; endPlay(); if (free) openHome(); else drawHut(); } }
function endPlay() { GS.play = null; $('gshow').innerHTML = ''; $('gacha').classList.remove('play'); }
// おためしガチャ。ルルが、はじめてボスに勝った人に1回だけすすめる。絵は、窓を読んでいるあいだに読んでおく
function openTrial() {
  for (const k of ['bg_gacha', 'gc_box_gold', 'gc_wheel_g', 'gc_gold', 'gc_cap_b', 'gc_top_b', 'gc_low_b']) void IMG[k];
  cueSE('login'); modal('ルルからの、おくりもの！', d => {
    const l = el('div', 'gift'), im = el('img'), t = el('div'); im.src = luluSrc('j'); im.alt = ''; l.append(im, t); d.append(l); t.append(el('p', '', 'はじめての勝利、おめでとうございます！　お祝いに「ガチャ」を、1回だけまわせますよ。めずらしいロボのパーツが、かならず出ます！'));
    const b = button('まわしてみる', () => { const r = pullFree(S); $('modal').hidden = true; if (!r) { openHome(); return; } autoStack([r]); save(); B = null; ride = null; bgm('gacha'); GS = { tab: 'gold', t: 0, c: null, bots: [], play: null }; show('gacha'); play([r], 'free'); }, 'go2'); b.id = 'trial-go'; return b;
  });
}
// 10回まとめて：最後に全部を並べる
function summary() {
  const p = GS.play, d = $('gshow'); p.ph = 5; p.t = 0; d.innerHTML = ''; d.className = 'sum'; d.append(el('h2', '', `${p.res.length}個のパーツ`)); const g = el('div', 'gsum'); for (const r of p.res) { const x = el('div', 'r-' + r.rank), cv = el('canvas'); x.append(cv, el('b', '', partName(r.it)), el('small', '', quirkName(r.it))); if (r.first) x.append(el('u', 'tag new', 'NEW')); else if (r.auto) x.append(el('u', 'tag new', '重ねた')); partIcon(cv, r.it.p, 46); g.append(x); } const b = button('もどる', () => { endPlay(); drawHut(); }, 'main'); b.id = 'g-done'; d.append(g, b); SE.up();
}
// 押すと飛ばす
function tapPlay() { const p = GS && GS.play; if (!p) return; audioOn(); if (p.ph < 3) { if (cur5()) { $('gshow').innerHTML = ''; reveal(); } else summary(); } }
// ---- 描画
function drawHutScreen(dt) {
  if (!GS) return; GS.t += dt; idleT += dt; const c = GS.c || (GS.c = fitCanvas($('gacv'), W, H)), t = GS.t, im = IMG.bg_gacha, p = GS.play, pw = tall ? 0 : W < 840 ? 376 : 408, aw = W - pw, fl = tall ? H - (H < 700 ? 372 : 404) : 322; c.clearRect(0, 0, W, H);
  if (im) { const h = tall ? fl / .74 : Math.max(H * 1.02, W * im.height / im.width), w = h * im.width / im.height; if (tall) { const sy = Math.round(im.height * .8); c.drawImage(im, 0, sy, im.width, im.height - sy, (W - w) / 2, h * .8 - 1, w, H - h * .8 + 2); c.drawImage(im, 0, 0, im.width, sy, (W - w) / 2, 0, w, h * .8); } else c.drawImage(im, (W - w) / 2, H - h, w, h); } else { c.fillStyle = '#5b3a26'; c.fillRect(0, 0, W, H); }
  for (const q of p ? [] : GS.bots) idleDraw(dt, { ...q }); const mh = tall ? Math.min(250, fl - 66) : 236, box = (k, x, h, a = 1, ang = 0) => { const y = fl - h / 2; c.save(); c.globalAlpha = a; c.fillStyle = 'rgba(20,10,5,.35)'; c.beginPath(); c.ellipse(x, fl - 2, h * .26, h * .035, 0, 0, 7); c.fill(); drawGc(c, 'box_' + k, x, y, h); drawGc(c, k === 'gold' ? 'wheel_g' : 'wheel_j', x, y + h * (k === 'gold' ? .167 : .167), h * .175, ang); c.restore(); };
  if (!p) {
    const on = GS.tab, x1 = aw * (tall ? .46 : .43), x2 = aw * (tall ? .79 : .78), k = v => v === on ? 1 : .8; box('junk', x1, mh * k('junk'), on === 'junk' ? 1 : .8); box('gold', x2, mh * k('gold'), on === 'gold' ? 1 : .8);
    if (IMG.npc_gacha_n) { const a = IMG.npc_gacha_n, h = mh * .66, w = h * a.width / a.height, b = CALM ? 0 : Math.sin(t * 2.2) * .012; c.save(); c.translate(aw * (tall ? .16 : .14), fl + 4); c.scale(1 - b, 1 + b); c.drawImage(a, -w / 2, -h, w, h); c.restore(); } return;
  }
  // 演出中は、まわりを暗くして、まん中で見せる
  p.t += dt; const cx = W / 2, cy = tall ? H * .4 : 168, P = PH(), r = cur5(), k = p.ph < 3 ? Math.min(1, p.t / P[p.ph]) : 1; c.fillStyle = `rgba(14,10,16,${p.ph ? .72 : .45})`; c.fillRect(0, 0, W, H);
  if (p.ph < 2) {
    const h = tall ? 330 : 300, y0 = fl; p.ang += dt * (p.ph ? 0 : 7.5 * (k < .15 ? k / .15 : 1)); const wob = p.ph || CALM ? 0 : Math.sin(p.t * 40) * 1.6; c.save(); c.translate(cx + wob, 0); { const y = y0 - h / 2 + (tall ? 0 : 14); drawGc(c, 'box_' + (p.from === 'junk' ? 'junk' : 'gold'), 0, y, h); drawGc(c, p.from === 'junk' ? 'wheel_j' : 'wheel_g', 0, y + h * .167, h * .175, p.ang); if (!p.ph && k < .3) drawGc(c, p.from === 'junk' ? 'screw' : 'gold', 46 + 60 * (1 - k / .3), y + h * .16 - 60 * (1 - k / .3), 34, k * 5);
      if (p.ph) { const n = p.res.length, q = tall ? 40 : 44; for (let i = 0; i < n; i++) { const kk = Math.max(0, Math.min(1, k * (1 + n * .05) - i * .05)); if (!kk) continue; const e = 1 - Math.pow(1 - kk, 2), tx = n > 1 ? (i % 5 - 2) * (q + 8) : 0, ty = n > 1 ? y0 + 4 + Math.floor(i / 5) * (tall ? 46 : 34) : y0 + 6, hop = Math.abs(Math.sin(kk * 7)) * 26 * (1 - kk); drawGc(c, 'cap_' + capCol(p.res[i]), tx * e, y + h * .36 + (ty - y - h * .36) * e - hop, q, tx * e * .05 + (1 - e) * 9); } } } c.restore();
    if (k >= 1) { if (!p.ph) { p.ph = 1; p.t = 0; cueSE('roll', p.res.length); } else openCap(); } return;
  }
  if (p.ph === 5) return; const rank = r ? r.rank : 'normal', col = { normal: '220,232,240', limit: '110,190,255', big: '255,206,90' }[rank], S1 = tall ? 230 : 190;
  if (p.ph === 4) { const b = p.bot; glow(c, cx, cy, 190, '255,226,150', .5); drawIdle(c, cx - 8, cy + (tall ? 170 : 122), (tall ? 1.75 : 1.38) * fitS(b.ser), b.ser, { t, shine: b.shine, tint: b.tint, kai: b.kai, pop: p.t < .4 ? { slot: b.slot, k: p.t / .4 } : null, flash: p.t < .13 ? b.slot : null }, false, 0, { act: ['guts', Math.min(.99, p.t / 1.9)] }); return; }
  // 光、割れるカプセル、影から色へ
  const open = p.ph === 2 ? eio(Math.max(0, (k - .35) / .65)) : 1; add(c, () => { c.globalAlpha = open * (rank === 'normal' ? .35 : .8); stampFx(c, tinted2('flare', col), cx, cy, S1 * (.8 + .1 * Math.sin(t * 3)), 0, t * .3); }); glow(c, cx, cy, S1 * .7, col, .55 * open);
  if (open < 1) { const y = cy + 6, sh = k < .35 && !CALM ? Math.sin(p.t * 60) * 3 : 0, L = capCol(r); if (open <= 0) drawGc(c, 'cap_' + L, cx + sh, y, 130, sh * .02); else { c.save(); c.globalAlpha = 1 - open * .9; drawGc(c, 'low_' + L, cx, y + 36 + open * 60, 84, -open * .3); drawGc(c, 'top_' + L, cx, y - 36 - open * 120, 84, open * 1.2); c.restore(); } }
  if (open > 0 && r) { const z = (.5 + .5 * open) * (p.ph === 3 ? 1 + .12 * Math.exp(-p.t * 7) * Math.cos(p.t * 16) : 1), w = 150 * z; c.save(); c.globalAlpha = open; c.translate(cx, cy + (p.ph === 3 && !CALM ? Math.sin(t * 2) * 3 : 0)); if (p.ph === 2) c.filter = 'brightness(0)'; c.drawImage(r.cv, -w / 2, -w / 2, w, w); c.restore(); if (r.it.k) glow(c, cx, cy, 80, '255,206,90', .25 + .1 * Math.sin(t * 4)); }
  p.bits = p.bits.filter(b => { b.l -= dt; b.x += b.vx * dt; b.y += b.vy * dt; b.vy += 330 * dt; b.vx *= .985; c.save(); c.translate(cx + b.x, cy + b.y); c.rotate(b.a + b.l * 6); c.globalAlpha = Math.min(1, b.l); c.fillStyle = b.col; c.fillRect(-b.w / 2, -b.w / 4, b.w, b.w / 2); c.restore(); return b.l > 0; });
  if (p.ph === 2 && k >= 1) reveal();
}
// ---- ためし乗り：限定ロボに乗って、クリアしたいちばん先のボスと1戦だけ。ごほうびも負けの損もない
let ride = null;
const rideItems = n => Object.fromEntries(SLOTS.map((s, i) => [s, { u: -1 - i, p: `${s}_0${n}`, q: 'plain', t: 2, f: 0, n: {} }]));
function startRide(n) { const st = Math.max(1, S.cleared); ride = rideItems(n); lastRun = { stage: st, direct: true, hard: false, ride: n }; const d = STAGES[st]; enter({ stage: st, direct: true, def: { ...d, waves: [], boss: { ...d.boss, atk: d.boss.atk * .7, core: d.boss.core * .8 } } }); }
function endRide(win) {
  const n = lastRun.ride; ride = null; B = null; const box = resBox('gacha'), bt = el('div', 'btns'); box.append(el('h2', '', win ? 'ためし乗り、大成功！' : 'ためし乗り、おしまい'), el('p', 'big', `${ROBO5[n - 30]}に乗ってみた`), el('p', '', '気に入ったら、「' + BOXES[boxKey(n)].name + '」の箱で探してみよう。設計図30枚なら、好きなパーツを選べる。')); bt.append(button('ガチャ小屋へ', () => openHut('gold'), 'main'), button('もう一度乗る', () => startRide(n))); box.append(bt);
}
// ---- きょうの目標とログインボーナス
const goalNews = a => { for (const g of a) toast(`きょうの目標「${GOALS[g.k].text}」　金のネジ ＋1`, true); };
const dayLeft = () => dailyOf(S).goals.filter(g => !goalDone(g)).length;
function putDaily() { const b = $('daily'), on = hutOpen(S); b.hidden = !on; if (!on) return; ensureDay(S); const n = 3 - dayLeft(); b.innerHTML = ''; b.append(gcImg('gold', 20), el('b', '', String(S.gold || 0)), el('span', '', n >= 3 ? 'きょう 達成！' : `きょう ${n}/3`)); }
function week7(now) { const g = el('div', 'week7'); LOGIN.gold.forEach((v, i) => { const x = el('div', i + 1 < now ? 'done' : i + 1 === now ? 'now' : ''); x.append(el('small', '', `${i + 1}日目`), gcImg('gold', 24), el('b', '', `×${v}`), el('span', '', { screws: 'ネジ', mats: '資材', part: 'パーツ' }[LOGIN.extra[i]])); g.append(x); }); return g; }
function openDaily() {
  ensureDay(S); save(); modal('きょうの目標', d => {
    const box = el('div', 'goals'), put = () => { box.innerHTML = ''; dailyOf(S).goals.forEach((g, i) => { const q = GOALS[g.k], ok = goalDone(g), r = el('div', ok ? 'done' : ''); r.append(el('i', '', ok ? '✓' : ''), el('b', '', q.text), el('span', '', `${Math.min(g.v, q.n)}/${q.n}`), gcImg('gold', 20)); if (!ok && canReroll(S)) { const b = button('変える', () => { if (rerollGoal(S, i)) { save(); put(); } }); b.className = 're'; r.append(b); } box.append(r); }); }; put();
    d.append(box, el('p', 'sub', `1つ終えるごとに、金のネジ1個。${canReroll(S) ? '気に入らない1つは、1日1回だけ変えられる。' : 'あしたになると、新しい目標に変わる。'}`), el('h3', '', 'ログインボーナス'), week7(dailyOf(S).n + (dailyOf(S).last === dayKey() ? 0 : 1)), el('p', 'sub', '休んでも、次に開いた日が続きの日になる。')); const b = button('ガチャ小屋へ', () => { $('modal').hidden = true; openHut('gold'); }, 'go2'); b.id = 'to-hut'; return b;
  });
}
// ホームを開いたとき、その日はじめてならルルが手わたしする。出したら true
function homeGift() {
  if (!hutOpen(S)) return false; const got = claimGold(S, bookNow(S)), hut = got.some(g => g[0] === 'ガチャ小屋が建った'), lg = takeLogin(S); ensureDay(S); if (!got.length && !lg) return false; if (lg && lg.part) autoStack([lg.part]); save(); putDaily(); if (!lg && !hut) { toast(`${got[0][0]}　金のネジ ＋${got.reduce((a, g) => a + g[1], 0)}`); return false; }
  cueSE('login'); modal(hut ? 'ガチャ小屋が、できました！' : lg.gap >= 7 ? 'おかえりなさい！' : 'きょうも、ありがとうございます！', d => {
    const l = el('div', 'gift'), im = el('img'), t = el('div'); im.src = luluSrc('j'); im.alt = ''; l.append(im, t); d.append(l); if (hut) t.append(el('p', '', '街に「ガチャ小屋」が建ちました。金のネジで回すと、めずらしいロボに会えます。お祝いの金のネジを、どうぞ！')); else t.append(el('p', '', lg.gap >= 7 ? 'また会えて、うれしいです！　つづきの日から、お渡ししますね。' : 'ログインボーナスです。はい、どうぞ！'));
    for (const [s, n] of got) t.append(el('p', 'row2', `${s}　金のネジ ＋${n}`)); if (lg) { t.append(el('p', 'row2', `${lg.n}日目　金のネジ ＋${lg.gold}　${lg.x === 'screws' ? `ネジ ＋${lg.v}` : lg.x === 'mats' ? lg.v : `パーツ「${partName(lg.part.it)}」${lg.part.auto ? `　${autoText(lg.part)}` : ''}`}`)); d.append(week7(lg.n)); }
    const r = el('div', 'opts duo2'), a = button('ガチャ小屋へ', () => { $('modal').hidden = true; openHut('gold'); }), b = button('うけとる', closeModal, 'go2'); a.id = 'gift-hut'; b.id = 'gift-ok'; r.append(a, b); return r;
  }); return true;
}
