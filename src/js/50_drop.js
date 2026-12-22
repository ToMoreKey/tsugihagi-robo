// ドロップ・凸
function dropWeights(broken) {
  const w = {}; for (const s of SLOTS) w[s] = broken.includes(s) ? BREAK_WEIGHT : 1;
  if (!broken.length) w.body = BREAK_WEIGHT;
  return w;
}
function dropRates(broken) {
  const w = dropWeights(broken), sum = SLOTS.reduce((a, s) => a + w[s], 0), r = {};
  for (const s of SLOTS) r[s] = w[s] / sum; return r;
}
function rollDrop(broken, series, rng = Math.random) {
  const r = dropRates(broken); let x = rng();
  for (const s of SLOTS) { x -= r[s]; if (x < 0) return s + '_0' + series; }
  return 'legs_0' + series;
}
// ---- 手持ちのパーツ（1個ずつ別もの）
const itemOf = (save, u) => save.items.find(x => x.u === u);
const wearing = (save, u) => SLOTS.some(s => save.equip[s] === u);
function addItem(save, id, q, more) { const it = { u: ++save.nid, p: id, q, t: 0, f: 0, n: {}, ...more }; save.items.push(it); note(save, it); return it; }
// 図鑑に、見つけたクセを残す。はじめてなら true
function note(save, it) { const b = save.book[it.p] || (save.book[it.p] = []); if (it.k) save.kai[it.p] = 1; let n = false; for (const q of quirkList(it)) if (!b.includes(q)) { b.push(q); n = true; } return n; }
// ボスのパーツを1個もらう。クセはランダム
function gainPart(save, id, rng = Math.random, kai = false) {
  const slot = PARTS[id].slot, [q, r] = kai ? rollKai(slot, rng) : [rollQuirk(slot, rng)], had = save.book[id] || [], first = kai ? !save.kai[id] : !had.length, newQ = !had.includes(q) || (!!r && !had.includes(r));
  return { it: addItem(save, id, q, kai ? { k: 1, r, w: 1 } : { w: 1 }), first, newQ };
}
// ---- 凸：同じ名前のパーツを材料にする。凸を上げた材料は、使った数のぶんに数える
const copiesOf = it => 1 + TOTSU_COST.slice(0, it.t).reduce((a, b) => a + b, 0) + (it.f || 0);
const mateOf = (save, it) => save.items.filter(x => x.p === it.p && x.u !== it.u && (it.k || !x.k) && !x.l && !wearing(save, x.u));
const isRaw = x => !x.t && !x.f && !x.k && !tuneLv(x);            // まだ手を加えていない（改は「まとめて選ぶ」に入れない）
function fusePreview(it, mats) {
  let { t, f } = it; f += mats.reduce((a, m) => a + copiesOf(m), 0);
  while (t < 5 && f >= TOTSU_COST[t]) { f -= TOTSU_COST[t]; t++; }
  return { t, f: t >= 5 ? 0 : f, over: t >= 5 ? f : 0 };
}
function drop(save, us) { save.items = save.items.filter(x => !us.includes(x.u)); }
function fuse(save, it, mats) { const n = fusePreview(it, mats); it.t = n.t; it.f = n.f; delete it.w; drop(save, mats.map(m => m.u)); return n; }
function scrap(save, its) { const k = its.reduce((a, x) => a + scrapOf(rankOf(x)) * copiesOf(x), 0); save.screws += k; drop(save, its.map(x => x.u)); return k; }
// ---- チューニング：やり直しはできない
const costOf = it => tuneCost(rankOf(it), tuneLv(it));
function tune(save, it, k) { const c = costOf(it); if (save.screws < c || !canTune(it, k)) return false; save.screws -= c; it.n[k] = (it.n[k] || 0) + 1; return true; }
const killsOf = (save, st) => save.kills[st] || 0;
const picksOwed = (save, st) => Math.floor(killsOf(save, st) / PICK_EVERY) - (save.picked[st] || 0);
const unlocked = (save, st) => st <= LAST_STAGE && st <= save.cleared + 1;
