// ステージの道のり（エリア）の画面。計算は 42_modes.js の trip
//   エリアを越えるたびに保存する。閉じても、ガレージで付け替えても、そこから続けられる
const xpLine = x => { const p = el('p', 'xp'), i = el('i'), u = el('u'); u.style.width = (S.rl >= LEVEL.max ? 100 : S.xp / LEVEL.need * 100) + '%'; i.append(u); p.append(el('b', x.up ? 'up' : '', x.up ? `ロボLv${S.rl - x.up} → ${S.rl}！` : `ロボLv${S.rl}`), i, el('span', '', `＋${x.got}`)); return p; };
function startArea() { const t = S.trip; save(); lastRun = { stage: t.st, direct: false, hard: t.hard, trip: true }; enter({ stage: t.st, def: areaDef(t), keep: t }); }
// 道のりの図。○がエリア、最後がボス
function tripMap(t) { const AREAS = areasOf(t.st), r = el('div', 'tmap'); for (let i = 0; i <= AREAS; i++) { const d = el('div', i < t.a ? 'done' : i === t.a ? 'now' : ''); d.append(el('b', '', i < AREAS ? i + 1 : 'ボス')); r.append(d); if (i < AREAS) r.append(el('i', i < t.a ? 'done' : '')); } return r; }
function areaClear() {
  const t = S.trip, st = t.st, hard = t.hard, r = ROUTES[t.route], def = stageDef(st, hard), got = [];
  const screws = Math.round(def.screws * (AREA_SCREWS + (r.screws || 0))); S.screws += screws; const xp = addXp(S, XP.area * (r.xp || 1), st, hard);
  if (r.ore) { addMats(S, st, r.ore * (hard ? 2 : 1)); got.push(matText(st, r.ore * (hard ? 2 : 1))); }
  const item = r.chest ? gainPart(S, SLOTS[Math.floor(Math.random() * 5)] + '_0' + st, Math.random, hard && Math.random() < .3) : null;
  passArea(t, B); rollShop(S); save(); SE.up(); drawTrip({ screws, xp, got, item });
}
function drawTrip(gain) {
  const t = S.trip, AREAS = areasOf(t.st), row = el('div', 'rest'), l = el('div'), r = el('div', 'helps'); B = null; const box = resBox(t.st); bgm('garage');
  box.append(el('h2', '', gain ? `エリア${t.a}を突破！` : STAGES[t.st].name), tripMap(t)); l.append(hpBars(t)); if (gain) l.append(xpLine(gain.xp)); l.append(el('p', 'sub', gain ? `ネジ ＋${gain.screws}${gain.got.length ? '　' + gain.got.join('　') : ''}` : '耐久は、次のエリアへ持ちこす。')); row.append(l, r);
  if (gain && gain.item) { const it = gain.item.it, d = el('div', 'chest'), cv = el('canvas'), x = el('div'); x.append(el('b', '', `宝箱：${partName(it)}`), el('small', '', `クセ「${quirkName(it)}」${gain.item.newQ ? '　はじめて！' : ''}`)); d.append(cv, x); partIcon(cv, it.p, 40); r.append(d); }
  if (t.a < AREAS) for (const k of t.opts || [t.route]) { const q = ROUTES[k], b = el('button', 'way ' + k); b.dataset.k = k; b.append(el('b', '', q.name), el('small', '', q.text || '')); b.onclick = () => { audioOn(); SE.tap(); t.route = k; t.opts = null; startArea(); }; r.append(b); }
  else { const d = stageDef(t.st, t.hard), mv = d.boss.move, b = el('button', 'way boss'); b.dataset.k = 'boss'; b.append(el('b', '', `ボスにいどむ：${d.boss.name}`), el('small', '', mv ? `${mv.name}：${mv.text}` : `${d.boss.armor}・${d.boss.type}の攻撃`)); b.onclick = () => { audioOn(); SE.tap(); startArea(); }; r.append(b); }
  box.append(row); const bt = el('div', 'btns'); bt.append(setBar(() => drawTrip(gain))); bt.append(button('ガレージで付け替える', () => openGarage(null, 'trip')), button('ホームへ', openHome)); box.append(bt, el('p', 'sub', 'ここまでは保存ずみ。いつでも続きから進める。'));
}
const tripHere = (st, hard) => S.trip && S.trip.st === st && !!S.trip.hard === !!hard && (S.trip.a > 0 || S.trip.route !== 'gate') ? S.trip : null;
