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
function gainPart(save, id) {
  const p = save.parts[id];
  if (!p) { save.parts[id] = { t: 0, fill: 0, stock: 0 }; return 'new'; }
  if (p.t >= 5) { save.screws += OVER_SCREW; return 'max'; }
  p.stock++; return 'stock';
}
// 今ある分を重ねたら何凸になるか
function stackPreview(p) {
  let { t, fill, stock } = p; fill += stock;
  while (t < 5 && fill >= TOTSU_COST[t]) { fill -= TOTSU_COST[t]; t++; }
  return { t, fill: t >= 5 ? 0 : fill, over: t >= 5 ? fill : 0 };
}
function stackAll(save, id) {
  const p = save.parts[id], n = stackPreview(p); save.screws += n.over * OVER_SCREW;
  p.t = n.t; p.fill = n.fill; p.stock = 0; return n;
}
const killsOf = (save, st) => save.kills[st] || 0;
const picksOwed = (save, st) => Math.floor(killsOf(save, st) / PICK_EVERY) - (save.picked[st] || 0);
const unlocked = (save, st) => st <= LAST_STAGE && st <= save.cleared + 1;
