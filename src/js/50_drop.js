// ドロップ・★
function dropWeights(broken) {
  const w = {}; for (const s of SLOTS) w[s] = broken.includes(s) ? BREAK_WEIGHT : 1;
  if (!broken.length) w.body = BREAK_WEIGHT;
  return w;
}
function dropRates(broken) {
  const w = dropWeights(broken), sum = SLOTS.reduce((a, s) => a + w[s], 0), r = {};
  for (const s of SLOTS) r[s] = w[s] / sum; return r;
}
// 追加で落ちるかもしれない部位。どうたいは、ほかを1つも壊さなかったときだけ
const extraSlots = broken => { const a = SLOTS.filter(s => s !== 'body' && broken.includes(s)); return a.length ? a : ['body']; };
// 画面に出す確率：必ずの1個と、追加を合わせたもの
function dropChance(broken) { const r = dropRates(broken); for (const s of extraSlots(broken)) r[s] += (1 - r[s]) * EXTRA_DROP; return r; }
// 落ちるパーツ。はじめが必ずの1個で、うしろが追加。同じ部位は重ならない
function rollDrops(broken, series, rng = Math.random) {
  const r = dropRates(broken); let x = rng(), first = 'legs';
  for (const s of SLOTS) { x -= r[s]; if (x < 0) { first = s; break; } }
  return [first, ...extraSlots(broken).filter(s => s !== first && rng() < EXTRA_DROP)].map(s => s + '_0' + series);
}
// ---- 手持ちのパーツ（1個ずつ別もの）
const itemOf = (save, u) => save.items.find(x => x.u === u);
const wearing = (save, u) => SLOTS.some(s => save.equip[s] === u);
const NAME_MAX = 6, setNameOk = t => [...String(t == null ? '' : t).replace(/\s+/g, ' ').trim()].slice(0, NAME_MAX).join('');   // セットの名前。ボタンに3文字×2行で入る長さ
// ---- 装備セット。使っているセット（save.set）の中身は equip、ほかは save.sets にある
const setHas = (save, i) => i === save.set || !!(save.sets || [])[i], setsOf = (save, u) => (save.sets || []).map((e, i) => i !== save.set && e && SLOTS.some(s => e[s] === u) ? i + 1 : 0).filter(Boolean);
const kept = (save, u) => wearing(save, u) || setsOf(save, u).length > 0;   // 装備中か、どれかのセットに入っている。材料や分解に使わない
// セットを切り替える。空のセットなら、いまの装備を写して始める。写したら true
function useSet(save, i) {
  if (i === save.set || !(i in save.sets)) return false; const to = save.sets[i], copy = !to; save.sets[save.set] = { ...save.equip };
  if (to) for (const s of SLOTS) { const it = itemOf(save, to[s]); if (it && PARTS[it.p].slot === s) save.equip[s] = it.u; } save.sets[i] = null; save.set = i; return copy;
}
// セットを空にする。使っているセットなら、残っているセットに移る
function clearSet(save, i) { if (i === save.set) { const k = save.sets.findIndex((e, n) => n !== i && e); if (k < 0) return false; useSet(save, k); } save.sets[i] = null; save.names[i] = ''; return true; }
function addItem(save, id, q, more) { const it = { u: ++save.nid, p: id, q, t: 0, f: 0, n: {}, ...more }; save.items.push(it); note(save, it); return it; }
// 図鑑に、見つけたクセを残す。はじめてなら true
function note(save, it) { const b = save.book[it.p] || (save.book[it.p] = []); if (it.k) save.kai[it.p] = 1; let n = false; for (const q of quirkList(it)) if (!b.includes(q)) { b.push(q); n = true; } return n; }
// ボスのパーツを1個もらう。クセはランダム
function gainPart(save, id, rng = Math.random, kai = false) {
  const slot = PARTS[id].slot, [q, r] = kai ? rollKai(slot, rng) : [rollQuirk(slot, rng)], had = save.book[id] || [], first = kai ? !save.kai[id] : !had.length, newQ = !had.includes(q) || (!!r && !had.includes(r));
  return { it: addItem(save, id, q, kai ? { k: 1, r, w: 1 } : { w: 1 }), first, newQ };
}
// ---- ★：同じ名前のパーツを材料にする。★を増やした材料は、使った数のぶんに数える
const copiesOf = it => 1 + TOTSU_COST.slice(0, it.t).reduce((a, b) => a + b, 0) + (it.f || 0);
const mateOf = (save, it) => save.items.filter(x => x.p === it.p && x.u !== it.u && (it.k || !x.k) && !x.l && !kept(save, x.u));
const isRaw = x => !x.t && !x.f && !x.k && !tuneLv(x);            // まだ手を加えていない（改は「まとめて選ぶ」に入れない）
function fusePreview(it, mats) {
  let { t, f } = it; f += mats.reduce((a, m) => a + copiesOf(m), 0);
  while (t < 5 && f >= TOTSU_COST[t]) { f -= TOTSU_COST[t]; t++; }
  return { t, f: t >= 5 ? 0 : f, over: t >= 5 ? f : 0 };
}
function drop(save, us) { save.items = save.items.filter(x => !us.includes(x.u)); }
function fuse(save, it, mats) { const n = fusePreview(it, mats); it.t = n.t; it.f = n.f; delete it.w; { const m = Math.max(it.m || 0, ...mats.map(x => x.m || 0)); if (m) it.m = m; } drop(save, mats.map(m => m.u)); return n; }
function scrap(save, its) { const k = scrapWorth(save, its); save.screws += k; drop(save, its.map(x => x.u)); return k; }
// ---- チューニング：やり直しはできない
function tune(save, it, k) { const c = costFor(save, it); if (save.screws < c || !canTune(it, k)) return false; save.screws -= c; it.n[k] = (it.n[k] || 0) + 1; return true; }
const killsOf = (save, st) => save.kills[st] || 0;
const picksOwed = (save, st) => Math.floor(killsOf(save, st) / PICK_EVERY) - (save.picked[st] || 0);
const unlocked = (save, st) => st <= LAST_STAGE && st <= save.cleared + 1;
