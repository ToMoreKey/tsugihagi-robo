// 街の画面。計算は 52_town.js、絵は 32_town_art.js と assets/town/
const LOTS = [...Object.keys(TOWN), ...(OPEN.gacha ? ['gacha'] : [])], ROW = LOTS.length > 6 ? 4 : 3, npcOf = k => NPC[k] || NPC_HUT, hutLv = k => k === 'gacha' ? hutOpen(S) ? 1 : 0 : townLv(S, k), lotW = () => (W - 24) / (tall ? ROW : LOTS.length), lotX = i => 12 + lotW() * ((tall ? i % ROW : i) + .5), townY = r => tall ? r ? H - 84 : H - 84 - Math.min(270, (H - 150) * .44) : 300, lotY = i => townY(i / ROW | 0);   // 縦画面では、通りを2本にする
const townHint = () => !!S.gift || millFull(S) || Object.keys(TOWN).some(k => buildOk(S, k));   // 街でできることがあるか
const FOLK_TALK = { 1: ['ここ、すみやすいね', 'くず鉄のスープ、おいしいよ', 'きみ、また強くなった？'], 2: ['ぷかぷか…', '港の夕日もきれいだよ', '灯り、つけておくね'], 3: ['木陰をつくるよ', '年輪が1つふえた！', '葉っぱ、いる？'], 4: ['ビリッとするよ', 'じゅうでん、まんたん！', '空から見ると、いい街だよ'], 5: ['星がよく見える街だね', '電波、良好！', 'ロケット、また飛ばしたいな'], 6: ['ここの土、ほりがいがあるね', '海の底は、しずかだったよ', 'チョキチョキ'],
  7: ['ひんやりする？', 'すべって遊ぼう！', 'さかな、もらったよ'], 8: ['ゆき、とけないかな…', '雪かきなら、まかせて', 'さむいの、すき'], 9: ['さかさまも、いいながめ', 'つらら、あげるね', '夜のほうが元気だよ'], 10: ['あしたは晴れだよ', '光のカーテン、見たい？', '上から手をふるね'],
  11: ['まぶしいなあ', 'トンネル、ほっていい？', '石、ひろったよ'], 12: ['しめってるのが、おちつく', '胞子は、とばさないよ', 'にょきっ'], 13: ['あったまっていく？', 'おふろ、わかしたよ', 'やけどに気をつけて'], 14: ['きらきらでしょ', '光、わけてあげる', 'みがいてほしいな'], 15: ['……ごきげんよう', '千年ぶりの街だ', 'むかしを思い出すよ'],
  16: ['風が気持ちいいね', 'ふーっ、てして！', '花をふやしていい？'], 17: ['いっしょに遊ぼ！', 'ふわふわするよ', 'わるい子には、パンッ'], 18: ['おやつの時間だよ', 'ねぼうしてない？', 'チクタク'], 19: ['おはよう！', 'せんたくもの、かわくよ', '夜は小さくなるね'], 20: ['ぼくも、つぎはぎなんだ', '名前、つけてほしいな', 'ここが、ぼくのおうち'] };
function openTown() {
  B = null; bgm('town'); if (!S.shop && townLv(S, 'shop')) rollShop(S);
  const all = residents(S), step = Math.max(1, all.length / 26); T = { t: 0, puff: [], say: null, next: 2, pop: {}, folk: Array.from({ length: Math.min(26, all.length) }, (_, i) => all[Math.floor(i * step)]).map((r, i) => ({ ...r, x: 40 + (i * 137.5) % (W - 80), v: (i % 2 ? 1 : -1) * (13 + i * 7 % 12), z: i % 4, row: i % 2, wait: i % 3 })) };
  show('town'); placeTown(); drawTownInfo(); if (S.gift) openGift();
}
function openGift() { const n = S.gift; delete S.gift; save(); modal('街づくりが始まった！', d => { for (const t of ['ホームのまわりの空き地に、建物を建てられるようになりました。', `これまで倒した回数ぶんの資材 ${n}個を、まとめてお渡しします。`, '空き地を押すと、建てられるものと、必要な資材が見られます。', '倒したザコたちも、住民として引っ越してきました。']) d.append(el('p', '', t)); }); }
function placeTown() { T.c = null; const box = $('lots'), w = lotW(); [...box.children].forEach((b, i) => { b.style.left = 12 + w * (tall ? i % ROW : i) + 'px'; b.style.width = w + 'px'; b.style.top = tall ? lotY(i) - 120 + 'px' : ''; b.style.bottom = tall ? H - lotY(i) - 76 + 'px' : ''; }); }
function drawTownInfo() { putReqBtn();
  const box = $('lots'); box.innerHTML = ''; LOTS.forEach((k, i) => { if (k === 'gacha') { const on = hutOpen(S), b = el('button', 'lot' + (on ? S.gold >= GACHA.one ? ' new' : '' : ' none')), d = el('div'); b.dataset.k = k; d.append(el('b', '', 'ガチャ小屋'), el('small', '', on ? `金のネジ ${S.gold}` : `ステージ${HUT_AT}で`)); b.append(d); b.onclick = () => { audioOn(); SE.tap(); openHut(); }; box.append(b); return; } const v = townLv(S, k), b = el('button', 'lot' + (v ? '' : ' none') + (buildOk(S, k) || (k === 'mill' && millFull(S)) ? ' new' : '')), d = el('div'); b.dataset.k = k; d.append(el('b', '', TOWN[k].name), el('small', '', v ? `Lv${v}${k === 'mill' ? `　＋${millNow(S)}` : ''}` : '空き地')); b.append(d); b.onclick = () => { audioOn(); SE.tap(); openLot(k); }; box.append(b); });
  const h = $('tname'); h.textContent = 'ツギハギ' + rankName(S); h.append(el('small', '', `建物 ${townSum(S)}/${Object.keys(TOWN).length * buildMax(S)}　住民 ${residents(S).length}`));
  const m = $('tmats'); m.innerHTML = ''; const mat = k => { if (unlocked(S, MAT_STAGE[k]) || S.mats[k]) m.append(el('span', '', `${MATS[k]} ${S.mats[k] || 0}`)); }; m.append(el('b', '', `ネジ ${S.screws}`)); for (const k in MATS) if (k > 5) mat(k); m.append(el('br')); for (const k in MATS) if (k < 6) mat(k); placeTown();
}
// 建物の窓。ネジ工場は受け取り、部品屋は買い物もここで
function openLot(k, ev = '') {
  const d0 = TOWN[k], v = townLv(S, k), c = buildCost(S, k), ok = buildOk(S, k); let arm = -1;
  modal(`${d0.name}　${v ? 'Lv' + v : '（空き地）'}`, box => {
    const d = el('div', 'lotin'); box.classList.add('lotbox', 'at-' + k); if (v) box.append(npcBox(k, ev)); box.append(d);
    if (!v || k !== 'shop') d.append(el('p', '', d0.what + '。' + (v ? '' : `建てると、${NPC[k].name}が引っ越してくる。`)));   // 部品屋は品物で場所をとるので、説明は人にまかせる
    if (k === 'mill' && v) { const n = millNow(S), b = button(n ? `ネジ${n}個を受け取る` : 'まだたまっていない', () => { takeMill(S); save(); SE.up(); drawTownInfo(); openLot(k, 'take'); }, 'go2'); b.id = 'mill-take'; b.disabled = !n; d.append(b); }
    if (k === 'shop' && v) {
      const g = el('div', 'goods'), put = () => { g.innerHTML = ''; (S.shop || []).forEach((x, i) => { const b = el('button', arm === i ? 'arm' : ''), cv = el('canvas'), pr = priceOf(S, x), have = S.items.filter(y => y.p === x.p && !!y.k === !!x.k).length; b.append(cv, el('b', '', partName(x)), el('small', '', quirkName(x)), el('small', '', `${have}個持っている`), el('em', '', x.sold ? '売り切れ' : arm === i ? '押すと買う' : `ネジ${pr}`)); partIcon(cv, x.p, 44); b.disabled = !!x.sold; b.classList.toggle('poor', !x.sold && S.screws < pr); b.onclick = () => { audioOn(); if (S.screws < pr) { arm = -1; SE.tap(); put(); npcSay(k, 'poor'); return; } if (arm !== i) { arm = i; SE.tap(); put(); return; } arm = -1; if (buy(S, i)) { save(); SE.equip(); buzz(25); drawTownInfo(); put(); npcSay(k, 'buy'); } }; g.append(b); }); }; put(); d.append(g);
    }
    const e = el('dl', 'eff'); if (v) e.append(el('dt', '', `いま Lv${v}`), el('dd', '', d0.text(v, S))); if (c) e.append(el('dt', '', `次 Lv${v + 1}`), el('dd', 'up', d0.text(v + 1, S))); else e.append(el('dt', '', ''), el('dd', 'up', v < BUILD.max ? '次の章へ進むと、もっと大きくできる' : 'いちばん大きくなった！')); d.append(e);
    if (k === 'gate' && !extraOpen(S)) d.append(el('p', 'sub', '「はてなしの塔」は、1章（ステージ5）をクリアすると開く。'));
    if (!c) return null;
    const n = el('div', 'need'), one = (t, have, need) => n.append(el('span', have < need ? 'lack' : '', `${t} ${have}/${need}`)); one('ネジ', S.screws, c.screws); for (const m in c.mats) one(MATS[m], S.mats[m] || 0, c.mats[m]); d.append(n);
    if (!ok) { const m = Object.keys(c.mats).find(q => (S.mats[q] || 0) < c.mats[q]); if (m) d.append(el('p', 'sub', +m > 5 ? `${MATS[m]}は、${m - 4}章のボスを倒すと手に入る。` : `${MATS[m]}は、ステージ${m}${unlocked(S, +m) ? `「${STAGES[m].name}」` : ''}のボスを倒すと手に入る。`)); }
    const b = button(v ? `Lv${v + 1}にする` : '建てる', () => { if (!build(S, k)) return; save(); $('modal').hidden = true; layout(); const i = LOTS.indexOf(k); T.pop[k] = .001; T.call = { k, s: v ? '大きくなったね！' : `${NPC[k].name}が、やってきた！`, l: 3.4 }; T.next = 6; T.say = null; if (S.npc[k]) T.up = k; for (let j = 0; j < (CALM ? 4 : 16); j++) T.puff.push({ x: lotX(i) + (Math.random() - .5) * lotW() * .9, y: lotY(i) - Math.random() * 40, r: 8 + Math.random() * 12, k: 0 }); SE.brk(); setTimeout(SE.win, 260); buzz(40); drawTownInfo(); }, 'go2'); b.id = 'build'; b.disabled = !ok; return b;
  });
}
// 施設の人の立ち絵とふきだし。押すと、別の話をする
const npcArt = (k, face) => ART[`npc_${k}_${face}`] || ART[`npc_${k}_n`];
function npcBox(k, ev) {
  if (!ev && T.up === k) ev = 'up'; T.up = null; const b = el('button', 'npc'), im = el('img'), t = el('div'); im.alt = ''; b.id = 'npc'; b.append(im, t); t.append(el('b', '', NPC[k].name), el('span')); const l = npcLine(S, k, ev); if (!ev && !S.npc[k]) { S.npc[k] = 1; save(); }
  b.onclick = () => { audioOn(); SE.tap(); let n, i = 0; do n = npcLine(S, k, 'talk'); while (n[1] === b.dataset.s && ++i < 9); npcPut(b, k, n); }; npcPut(b, k, l); return b;
}
function npcPut(b, k, [face, s]) { const a = npcArt(k, face), im = b.querySelector('img'); im.hidden = !a; if (a && im.getAttribute('src') !== a[0]) im.src = a[0]; b.dataset.s = s; b.dataset.face = face; b.querySelector('span').textContent = brk(s); im.classList.remove('hop'); void im.offsetWidth; if (face === 'j') im.classList.add('hop'); }
const npcSay = (k, ev) => { const b = $('npc'); if (b) npcPut(b, k, npcLine(S, k, ev)); };
// 建物の前に立つ場所。大きい建物でも、入口をふさがないように、少し横へよける
const npcAt = i => [lotX(i) + (i % 2 ? -1 : 1) * lotW() * .3, lotY(i) + 5];
function drawNpc(c, k, i, t) {
  const v = hutLv(k), pop = T.pop[k] || 0, call = T.call && T.call.k === k; if (!v || (pop && v === 1 && pop < .5)) return; const id = `npc_${k}_${call || pop ? 'j' : 'n'}`, a = IMG[id]; if (!a) return;
  const h = npcOf(k).h * Math.min(1.25, lotW() / 108) * ART[id][1], w = h * a.width / a.height, [x, y] = npcAt(i), b = CALM ? 0 : Math.sin(t * 2.3 + i * 1.7) * .014, hop = CALM ? 0 : call && T.call.l > 2.6 ? Math.abs(Math.sin(T.call.l * 9)) * 7 : 0;
  c.save(); c.translate(x, y); c.fillStyle = 'rgba(40,30,20,.25)'; c.beginPath(); c.ellipse(0, 0, w * .36, 3.5, 0, 0, 7); c.fill(); c.translate(0, -hop); c.scale(1 - b, 1 + b); c.drawImage(a, -w / 2, -h, w, h); c.restore();
}
function sayBox(c, x0, y, s) { c.font = `900 12px ${FONT}`; c.textAlign = 'center'; const w = c.measureText(s).width + 20, x = Math.max(w / 2 + 8, Math.min(W - w / 2 - 8, x0)); rr(c, x - w / 2, y, w, 24, 10, '#fff3d6', INK, 2); pg(c, [[x0 - 5, y + 23], [x0 + 5, y + 23], [x0, y + 30]], '#fff3d6', null); c.fillStyle = INK; c.fillText(s, x, y + 16.5); }
// えんとつの先（建物の絵の座標）。[Lv3の姿, Lv5の姿]
const SMOKE = { craft: [[24, -90], [29, -137]], mill: [[34, -105], [39, -119]] };
function drawTown(dt) {
  T.t += dt; const c = T.c || (T.c = fitCanvas($('tcv'), W, H)), t = T.t, im = IMG.bg_town, k = lotW() / 136; c.clearRect(0, 0, W, H);
  if (im && tall) {   // 上の通りまでは1枚の絵。その下は、広場の地面を縦にのばして敷く
    const h = (townY(0) - 6) / .77, w = h * im.width / im.height, sy = Math.round(im.height * .7), y0 = h * .7; c.drawImage(im, 0, sy, im.width, im.height - sy, (W - w) / 2, y0 - 1, w, H - y0 + 2); c.drawImage(im, 0, 0, im.width, sy, (W - w) / 2, 0, w, y0);
  } else if (im) { const w = H * im.width / im.height; c.drawImage(im, (W - w) / 2, 0, w, H); } else townBg(c);
  LOTS.forEach((id, i) => {
    const look = id === 'gacha' ? hutOpen(S) ? hutLook(S) : 0 : lookOf(townLv(S, id)), key = look ? id : 'lot', p = T.pop[id] || 0; if (p) T.pop[id] = p + dt * 1.7 >= 1 ? 0 : p + dt * 1.7; const e = p ? 1 + Math.sin(p * 9) * .16 * (1 - p) : 1;
    c.save(); c.translate(lotX(i), lotY(i)); c.fillStyle = 'rgba(40,30,20,.22)'; c.beginPath(); c.ellipse(0, 2, 60 * k, 6, 0, 0, 7); c.fill(); c.scale(k * (2 - e), k * e); if (!drawArt(c, `bld_${key}_${look || 1}`) && TOWN_ART[key]) TOWN_ART[key](c, look || 1); c.restore();
    if (look && !CALM && SMOKE[id] && look > 1) for (let j = 0; j < 3; j++) { const q = (t * .28 + j / 3) % 1; cc(c, lotX(i) + SMOKE[id][look - 2][0] * k + q * 16, lotY(i) + (SMOKE[id][look - 2][1] - q * 34) * k, (4 + q * 9) * k, `rgba(255,255,255,${.6 * (1 - q)})`, null); }
  });
  LOTS.forEach((id, i) => drawNpc(c, id, i, t));
  T.puff = T.puff.filter(p => (p.k += dt * 1.5) < 1); for (const p of T.puff) cc(c, p.x, p.y - p.k * 26, p.r * (1 + p.k), `rgba(255,246,224,${.85 * (1 - p.k)})`, null);
  // 住民。立ち止まったり、向きを変えたりする
  for (const f of [...T.folk].sort((a, b) => a.z - b.z)) {
    f.wait -= dt; if (f.wait < -5 - f.z) { f.wait = 1 + Math.random() * 2; if (Math.random() < .4) f.v = -f.v; } const go = f.wait < 0; if (go) f.x += f.v * dt; if (f.x < 24) f.v = Math.abs(f.v); if (f.x > W - 24) f.v = -Math.abs(f.v);
    const y = townY(tall ? f.row : 0) + 6 + f.z * 5; c.save(); c.translate(f.x, y); if (f.v > 0) c.scale(-1, 1); const st = { t: t + f.x * .01, walk: go && !CALM }; if (f.hard && IMG['mob_' + f.st]) { c.scale(-.46, .46); drawArt(c, 'mob_' + f.st, t, 0, '#7a2a86'); } else drawMob(c, 0, 0, .46, st, f.st); c.restore();
  }
  drawPark(c, t);
  if (T.call && (T.call.l -= dt) <= 0) T.call = null;
  if ((T.next -= dt) < 0 && !T.call && (T.turn = !T.turn)) { const q = npcCall(S); if (q) { T.call = { k: q[0], s: q[1], l: 3 }; T.next = 4 + Math.random() * 2; } }
  if (T.next < 0 && T.folk.length) { const f = T.folk[Math.floor(Math.random() * T.folk.length)], a = FOLK_TALK[f.st]; T.say = { f, s: a[Math.floor(Math.random() * a.length)], k: 3 }; T.next = 5 + Math.random() * 3; }
  if (T.say && (T.say.k -= dt) > 0) { const { f, s } = T.say; sayBox(c, f.x, townY(tall ? f.row : 0) - 56 + f.z * 5, s); }
  if (T.call) { const [x, y] = npcAt(LOTS.indexOf(T.call.k)), k = T.call.k; sayBox(c, x, y - (IMG[`npc_${k}_n`] ? NPC[k].h * Math.min(1.25, lotW() / 108) : 40) - 38, T.call.s); }
  if ((T.tick = (T.tick || 0) + dt) > 20) { T.tick = 0; if ($('modal').hidden) drawTownInfo(); }
}
