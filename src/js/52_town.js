// 街の計算（描画なし）。建物のLvは save.town、資材は save.mats
const townLv = (save, k) => (save.town || {})[k] || 0, townSum = save => Object.keys(TOWN).reduce((a, k) => a + townLv(save, k), 0);
const townOpen = save => save.cleared >= 1, rankName = save => RANKS.filter(r => townSum(save) >= r[0]).pop()[1];
const matGain = (hard, direct) => (direct ? MAT_GAIN.direct : MAT_GAIN.win) * (hard ? MAT_GAIN.hard : 1);
// 2章からは、章の資材と1章の資材を半分ずつ
const addMats = (save, st, n) => { const a = matsOf(+st); a.forEach((m, i) => { const k = a.length > 1 ? i ? Math.floor(n / 2) : Math.ceil(n / 2) : n; if (k) save.mats[m] = (save.mats[m] || 0) + k; }); };
const matText = (st, n) => matsOf(+st).map((m, i, a) => { const k = a.length > 1 ? i ? Math.floor(n / 2) : Math.ceil(n / 2) : n; return k ? MATS[m] + k : ''; }).filter(Boolean).join('・');
const buildMax = save => Math.min(BUILD.max, 5 + CHAPTERS.filter((c, i) => i > 1 && save.cleared >= c.from).length); // 建てられるLvの上限は、章が進むと上がる
// 街ができる前から遊んでいる人に、これまで倒した回数ぶんの資材をわたす
function ensureTown(save) {
  if (save.mats) return save; save.mats = {}; save.town = {}; let n = 0;
  for (const k of KEYS) if (!isSp(k)) { const g = killsOf(save, k) * matGain(isHard(k), false); if (g) { addMats(save, stOf(k), g); n += g; } } if (n) save.gift = n; return save;
}
// ---- 建てる
function buildCost(save, k) { const v = townLv(save, k); if (v >= buildMax(save)) return null; const [a0, b] = TOWN[k].mats, a = v >= 5 ? v + 1 : a0, c = { screws: BUILD.screws[v], mats: { [a]: BUILD.main[v] } }; if (BUILD.sub[v]) c.mats[b] = BUILD.sub[v]; return c; }
const buildOk = (save, k) => { const c = buildCost(save, k); return !!c && save.screws >= c.screws && Object.keys(c.mats).every(m => (save.mats[m] || 0) >= c.mats[m]); };
function build(save, k, now = Date.now()) {
  if (!buildOk(save, k)) return false; const c = buildCost(save, k); if (k === 'mill') takeMill(save, now); // 前のLvのぶんを先に受け取る
  save.screws -= c.screws; for (const m in c.mats) save.mats[m] -= c.mats[m]; save.town[k] = townLv(save, k) + 1; if (k === 'shop') rollShop(save); return true;
}
// ---- 効果
// 強化のやり直し：いままでの強化を白紙にして、使ったネジの一部がもどる（いまの工房の割引で数えるので、もうけは出ない）
const tuneBack = (save, it) => { let n = 0; for (let i = 0; i < tuneLv(it); i++) n += costFor(save, { n: { power: i } }); return Math.floor(n * TUNE_BACK); };
function untune(save, it) { if (!tuneLv(it)) return 0; const n = tuneBack(save, it); save.screws += n; it.n = {}; return n; }
const costFor = (save, it) => Math.max(1, Math.round(tuneCost(tuneLv(it)) * (1 - .04 * townLv(save, 'craft'))));
const scrapWorth = (save, its) => Math.round(its.reduce((a, x) => a + SCRAP * copiesOf(x), 0) * (1 + .2 * townLv(save, 'scrap')));
const millRate = (lv, save) => Math.round(MILL.rate * lv * STAGES[Math.max(1, save.cleared)].screws);
function millNow(save, now = Date.now()) { if (!townLv(save, 'mill')) return 0; if (!save.millAt || save.millAt > now) save.millAt = now; return Math.floor(millRate(townLv(save, 'mill'), save) * Math.min(MILL.hours, (now - save.millAt) / 36e5)); }
function takeMill(save, now = Date.now()) { const n = millNow(save, now); save.screws += n; if (n || !townLv(save, 'mill')) save.millAt = now; return n; }
const millFull = (save, now = Date.now()) => townLv(save, 'mill') > 0 && millNow(save, now) >= millRate(townLv(save, 'mill'), save) * MILL.hours - 1;
// 部品屋。クリアしたステージのシリーズから、クセを見て買える
function rollShop(save, rng = Math.random) {
  const lv = townLv(save, 'shop'), R = n => Math.floor(rng() * n); save.shop = [];
  for (let i = 0; i < SHOP.slots[lv]; i++) { const slot = SLOTS[R(5)], kai = lv >= 5 && extraOpen(save) && rng() < SHOP.kaiRate, top = Math.max(1, save.cleared), ser = kai ? 1 + R(Math.max(CHAPTER1, top)) : Math.max(1, top - R(2 + (rng() < .4 ? 12 : 0))), [q, r] = kai ? rollKai(slot, rng) : [rollQuirk(slot, rng)]; save.shop.push({ p: `${slot}_0${bossSer(ser)}`, q, ...(kai ? { k: 1, r } : {}) }); }
}
const priceOf = (save, g) => Math.round((g.k ? SHOP.kai : SHOP.price) * SHOP.off[townLv(save, 'shop')]);
function buy(save, i) { const g = (save.shop || [])[i]; if (!g || g.sold || save.screws < priceOf(save, g)) return null; save.screws -= priceOf(save, g); g.sold = 1; return addItem(save, g.p, g.q, g.k ? { k: 1, r: g.r, w: 1 } : { w: 1 }); }
// クセ研究所。もう1つの候補が出たら、それを返す
function labAlt(save, it, rng = Math.random) { return rng() >= .1 * townLv(save, 'lab') ? null : otherQuirk(it, rng); }
// いまとはちがうクセを1つ（改は2つの組）
function otherQuirk(it, rng = Math.random) {
  const slot = PARTS[it.p].slot;
  for (let i = 0; i < 50; i++) { const [q, r] = it.k ? rollKai(slot, rng) : [rollQuirk(slot, rng)]; if (it.k ? !(it.q === q && it.r === r) && !(it.q === r && it.r === q) : q !== it.q) return { q, ...(r ? { r } : {}) }; } return null;
}
// クセのつけ直し。払うと候補が1つ出て（it.j に残る）、いまのクセとどちらにするかを選ぶ。it.z＝つけ直した回数
const rerollCost = (save, it) => Math.max(5, Math.round(Math.min(REROLL.max, REROLL.first * REROLL.up ** (it.z || 0)) * (it.k ? REROLL.kai : 1) * (1 - REROLL.lab * townLv(save, 'lab')) / 5) * 5);
function reroll(save, it, rng = Math.random) { const c = rerollCost(save, it); if (save.screws < c) return null; const a = otherQuirk(it, rng); if (!a) return null; save.screws -= c; it.z = Math.min(99, (it.z || 0) + 1); it.j = a; return a; }
// クセのもとで、欲しいクセを選ぶ。改は、いまの2つのうち out と入れかえる
const wishOk = (save, it, q) => quirksOf(PARTS[it.p].slot).includes(q) && !quirkList(it).includes(q) && !(it.k && q === 'plain');
const wishTo = (it, q, out) => it.k ? out === it.r ? { q: it.q, r: q } : { q, r: it.r } : { q };
function wishQuirk(save, it, q, out) { if ((save.mo || 0) < ROAD.use || it.j || !wishOk(save, it, q)) return false; save.mo -= ROAD.use; const n = wishTo(it, q, out); it.q = n.q; if (n.r) it.r = n.r; delete it.w; note(save, it); return true; }
function takeQuirk(save, it, yes) { const a = it.j; delete it.j; if (!a || !yes) return false; it.q = a.q; if (a.r) it.r = a.r; else delete it.r; return note(save, it); }
const helpCount = save => { const v = townLv(save, 'gate'); return v >= 8 ? 6 : v >= 5 ? 5 : v >= 1 ? 4 : 3; }, rerolls = save => [0, 0, 1, 2, 3, 3, 4, 5, 5][townLv(save, 'gate')];
// ---- 住民。{ st:どのステージのザコか, hard:色ちがい }
function residents(save) { const a = []; for (let st = 1; st <= LAST_STAGE; st++) { for (const n of MOVE_IN) if (killsOf(save, st) >= n) a.push({ st }); if (killsOf(save, 'h' + st)) a.push({ st, hard: 1 }); } return a; }
const RESIDENT_MAX = LAST_STAGE * (MOVE_IN.length + 1);
