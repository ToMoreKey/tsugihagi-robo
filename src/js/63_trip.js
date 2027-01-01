// ステージの道のり（エリア）の画面。計算は 42_modes.js の trip
//   エリアを越えるたびに保存する。閉じても、ガレージで付け替えても、そこから続けられる
const xpLine = x => { const p = el('p', 'xp'), i = el('i'), u = el('u'); u.style.width = (S.rl >= LEVEL.max ? 100 : S.xp / LEVEL.need * 100) + '%'; i.append(u); p.append(el('b', x.up ? 'up' : '', x.up ? `${roboName(S)}Lv${S.rl - x.up} → ${S.rl}！` : `${roboName(S)}Lv${S.rl}`), i, el('span', '', `＋${x.got}`)); return p; };
// ボスとの会話は、ボスのエリアに入るときに、はじめの1回だけ出す
function startArea() { const t = S.trip; if (t.a >= areasOf(t.st) && !t.hard && t.st > S.cleared && talkNew('a' + t.st)) { talkOnce('a' + t.st, t.st, startArea); return; } rollGold(S, t); save(); lastRun = { stage: t.st, direct: false, hard: t.hard, trip: true }; enter({ stage: t.st, def: areaDef(t), keep: t }); }
// 道のりの図。○がエリア、最後がボス
function tripMap(t) { const AREAS = areasOf(t.st), r = el('div', 'tmap'); for (let i = 0; i <= AREAS; i++) { const d = el('div', i < t.a ? 'done' : i === t.a ? 'now' : ''); d.append(el('b', '', i < AREAS ? i + 1 : 'ボス')); r.append(d); if (i < AREAS) r.append(el('i', i < t.a ? 'done' : '')); } return r; }
function areaClear() {
  const t = S.trip, st = t.st, hard = t.hard, r = ROUTES[t.route], def = stageDef(st, hard), got = [];
  const screws = Math.round(def.screws * (AREA_SCREWS + (r.screws || 0))); S.screws += screws; const xp = addXp(S, XP.area * (r.xp || 1), st, hard);
  if (r.ore) { addMats(S, st, r.ore * (hard ? 2 : 1)); got.push(matText(st, r.ore * (hard ? 2 : 1))); }
  const item = r.chest ? gainPart(S, SLOTS[Math.floor(Math.random() * 5)] + '_0' + bossSer(st), Math.random, hard && Math.random() < .3) : null; if (item) autoStack([item]);
  const gp = goldPay(S, t), mo = motoUp(S, hard); if (gp) got.push(`金のザコ：ネジ ＋${gp.screws}${gp.nut ? '・金のネジ ＋1' : ''}`); if (mo) got.push(`クセのもと ＋${mo}`);
  passArea(t, B); rollShop(S); goalNews(goalUp(S, 'area')); reqNews(reqUp(S, reqCtx('area', { st, hard }))); save(); SE.up(); drawTrip({ screws, xp, got, item });
}
let tripGain = null;   // 向きを変えたときに、同じ中身で描き直すため
function drawTrip(gain) {
  tripGain = gain;
  const t = S.trip, AREAS = areasOf(t.st), row = el('div', 'rest'), l = el('div'), r = el('div', 'helps'); B = null; const box = resBox(t.st); bgm('garage');
  box.append(el('h2', '', gain ? `エリア${t.a}を突破！` : STAGES[t.st].name), tripMap(t)); l.append(hpBars(t)); if (gain) l.append(xpLine(gain.xp), msRow()); l.append(el('p', 'sub', gain ? `ネジ ＋${gain.screws}${gain.got.length ? '　' + gain.got.join('　') : ''}` : '耐久は、次のエリアへ持ちこす。')); if (S.cleared >= ROAD.from) l.append(el('p', 'sub moto', `クセのもと ${S.mo || 0}個（次まで あと${motoLeft(S, t.hard)}エリア）`)); row.append(l, r);
  if (gain && gain.item) { const it = gain.item.it, d = el('div', 'chest'), cv = el('canvas'), x = el('div'); x.append(el('b', '', `宝箱：${partName(it)}`), el('small', '', gain.item.auto ? autoText(gain.item) : `クセ「${quirkName(it)}」${gain.item.newQ ? '　はじめて！' : ''}`)); d.append(cv, x); partIcon(cv, it.p, 36); l.append(d); }
  const ways = t.a < AREAS ? t.opts || [t.route] : ['boss'], two = ways.length > 1, h = tall ? 92 : 66, g = el('div', 'ways' + (two ? '' : ' one'));
  r.append(el('p', 'ask', two ? 'どちらの道へ進む？　1つ選ぼう' : ways[0] === 'boss' ? 'この先はボス！' : 'この道を進もう')); r.append(g); box.append(row);
  for (const k of ways) {
    const d = stageDef(t.st, t.hard), bs = k === 'boss', mv = d.boss.move, q = bs ? { name: d.boss.name, foe: mv ? `${mv.name}：${mv.text}` : `${d.boss.armor}・${d.boss.type}の攻撃`, get: roadOn(S, keyOf(t.st, t.hard)) ? `パーツ${1 + ROAD.pick}個から（${ROAD.pick}個は選べる）` : 'パーツ1個から' } : ROUTES[k], b = el('button', 'way ' + k), cv = el('canvas'); b.dataset.k = k;
    const gt = el('p', 'get'); gt.append(el('span', '', 'もらえる'), el('b', '', q.get || 'ネジ')); b.append(cv, el('b', 'nm', q.name));
    if (!bs) { const p = el('p', 'lv'); p.append(el('span', '', '敵の強さ'), el('i', '', '●'.repeat(q.risk || 2)), el('i', 'off', '●'.repeat(3 - (q.risk || 2)))); b.append(p); }
    b.append(el('small', '', q.foe || q.text || ''), gt, el('span', 'gow', bs ? 'ボスにいどむ' : two ? 'この道へ進む' : '進む')); b.onclick = () => { audioOn(); SE.tap(); if (!bs) { t.route = k; t.opts = null; } startArea(); }; g.append(b);
  }
  for (const b of g.children) wayArt(b.firstChild, b.clientWidth, h, t.st, b.dataset.k);
  const bt = el('div', 'btns sub2'); bt.append(setBar(() => drawTrip(gain))); bt.append(button('ガレージで付け替える', () => openGarage(null, 'trip')), button('保存してホームへ', openHome)); box.append(bt);
}
// 道のカードの絵。その道に出る敵の数と大きさを見せる
function wayArt(cv, w, h, st, k) {
  thumbBg(cv, w, h, st, .85); const c = cv.getContext('2d'), mob = (x, z, i = 0) => drawMob(c, x, h - 6, z, { t: i }, st); c.globalAlpha = 1;
  if (k === 'boss') { c.save(); c.beginPath(); c.rect(0, 0, w, h); c.clip(); drawRobot(c, w / 2, 6 + h * 1.5, h / 112, serAll(bossSer(st)), { t: 0 }, true); c.restore(); return; }
  if (k === 'near') mob(w / 2, .72); else if (k === 'yard') for (let i = 0; i < 4; i++) mob(w / 2 + (i - 1.5) * 36, .56, i); else if (k === 'nest') { mob(w / 2 - 46, .5); mob(w / 2 + 12, h / 86); } else if (k === 'duel') { mob(w / 2 - 38, h / 92); mob(w / 2 + 40, h / 92, 1); } else for (const i of [-1, 0, 1]) mob(w / 2 + i * 44, k === 'vault' ? .72 : .6, i + 1);
  if (k === 'mist') { c.fillStyle = 'rgba(205,215,235,.5)'; for (let i = 0; i < 5; i++) { c.beginPath(); c.ellipse(w * (.1 + i * .2), h * (.45 + i % 2 * .25), w * .2, h * .16, 0, 0, 7); c.fill(); } }
  if (k === 'storm') { c.strokeStyle = 'rgba(200,245,255,.75)'; c.lineWidth = 2; c.beginPath(); for (let i = 0; i < 12; i++) { const x = (i * 53) % w, y = (i * 31) % h; c.moveTo(x, y); c.lineTo(x + 26, y - 7); } c.stroke(); }
}
const tripHere = (st, hard) => S.trip && S.trip.st === st && !!S.trip.hard === !!hard && (S.trip.a > 0 || S.trip.route !== 'gate') ? S.trip : null;
