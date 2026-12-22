// 街の計算（描画なし）。建物のLvは save.town、資材は save.mats
const townLv = (save, k) => (save.town || {})[k] || 0, townSum = save => Object.keys(TOWN).reduce((a, k) => a + townLv(save, k), 0);
const townOpen = save => save.cleared >= 1, rankName = save => RANKS.filter(r => townSum(save) >= r[0]).pop()[1];
const matGain = (hard, direct) => (direct ? MAT_GAIN.direct : MAT_GAIN.win) * (hard ? MAT_GAIN.hard : 1);
const addMats = (save, st, n) => { if (+st > CHAPTER1) { for (let i = 0; i < n; i++) addMats(save, matOf(+st), 1); return; } save.mats[st] = (save.mats[st] || 0) + n; };
// 街ができる前から遊んでいる人に、これまで倒した回数ぶんの資材をわたす
function ensureTown(save) {
  if (save.mats) return save; save.mats = {}; save.town = {}; let n = 0;
  for (const k of KEYS) { const g = killsOf(save, k) * matGain(isHard(k), false); if (g) { addMats(save, stOf(k), g); n += g; } } if (n) save.gift = n; return save;
}
// ---- 建てる
function buildCost(save, k) { const v = townLv(save, k); if (v >= BUILD.max) return null; const [a, b] = TOWN[k].mats, c = { screws: BUILD.screws[v], mats: { [a]: BUILD.main[v] } }; if (BUILD.sub[v]) c.mats[b] = BUILD.sub[v]; return c; }
const buildOk = (save, k) => { const c = buildCost(save, k); return !!c && save.screws >= c.screws && Object.keys(c.mats).every(m => (save.mats[m] || 0) >= c.mats[m]); };
function build(save, k, now = Date.now()) {
  if (!buildOk(save, k)) return false; const c = buildCost(save, k); if (k === 'mill') takeMill(save, now); // 前のLvのぶんを先に受け取る
  save.screws -= c.screws; for (const m in c.mats) save.mats[m] -= c.mats[m]; save.town[k] = townLv(save, k) + 1; if (k === 'shop') rollShop(save); return true;
}
// ---- 効果
const costFor = (save, it) => Math.max(1, Math.round(tuneCost(tuneLv(it)) * (1 - .04 * townLv(save, 'craft'))));
const scrapWorth = (save, its) => Math.round(its.reduce((a, x) => a + (PARTS[x.p].series ? SCRAP : 0) * copiesOf(x), 0) * (1 + .2 * townLv(save, 'scrap')));
const millRate = (lv, save) => Math.round(MILL.rate * lv * STAGES[Math.max(1, save.cleared)].screws);
function millNow(save, now = Date.now()) { if (!townLv(save, 'mill')) return 0; if (!save.millAt || save.millAt > now) save.millAt = now; return Math.floor(millRate(townLv(save, 'mill'), save) * Math.min(MILL.hours, (now - save.millAt) / 36e5)); }
function takeMill(save, now = Date.now()) { const n = millNow(save, now); save.screws += n; if (n || !townLv(save, 'mill')) save.millAt = now; return n; }
const millFull = (save, now = Date.now()) => townLv(save, 'mill') > 0 && millNow(save, now) >= millRate(townLv(save, 'mill'), save) * MILL.hours - 1;
// 部品屋。クリアしたステージのシリーズから、クセを見て買える
function rollShop(save, rng = Math.random) {
  const lv = townLv(save, 'shop'), R = n => Math.floor(rng() * n); save.shop = [];
  for (let i = 0; i < SHOP.slots[lv]; i++) { const slot = SLOTS[R(5)], kai = lv >= 5 && extraOpen(save) && rng() < SHOP.kaiRate, top = Math.max(1, save.cleared), ser = kai ? 1 + R(LAST_STAGE) : Math.max(1, top - R(2 + (rng() < .3 ? 3 : 0))), [q, r] = kai ? rollKai(slot, rng) : [rollQuirk(slot, rng)]; save.shop.push({ p: `${slot}_0${ser}`, q, ...(kai ? { k: 1, r } : {}) }); }
}
const priceOf = (save, g) => Math.round((g.k ? SHOP.kai : SHOP.price) * (townLv(save, 'shop') >= 3 ? SHOP.off : 1));
function buy(save, i) { const g = (save.shop || [])[i]; if (!g || g.sold || save.screws < priceOf(save, g)) return null; save.screws -= priceOf(save, g); g.sold = 1; return addItem(save, g.p, g.q, g.k ? { k: 1, r: g.r, w: 1 } : { w: 1 }); }
// クセ研究所。もう1つの候補が出たら、それを返す
function labAlt(save, it, rng = Math.random) {
  if (rng() >= .1 * townLv(save, 'lab')) return null; const slot = PARTS[it.p].slot;
  for (let i = 0; i < 50; i++) { const [q, r] = it.k ? rollKai(slot, rng) : [rollQuirk(slot, rng)]; if (it.k ? !(it.q === q && it.r === r) && !(it.q === r && it.r === q) : q !== it.q) return { q, ...(r ? { r } : {}) }; } return null;
}
const helpCount = save => { const v = townLv(save, 'gate'); return v >= 5 ? 5 : v >= 1 ? 4 : 3; }, rerolls = save => [0, 0, 1, 2, 3, 3][townLv(save, 'gate')];
// ---- 住民。{ st:どのステージのザコか, hard:色ちがい }
function residents(save) { const a = []; for (let st = 1; st <= LAST_STAGE; st++) { for (const n of MOVE_IN) if (killsOf(save, st) >= n) a.push({ st }); if (killsOf(save, 'h' + st)) a.push({ st, hard: 1 }); } return a; }
const RESIDENT_MAX = LAST_STAGE * MOVE_IN.length + CHAPTER1;
