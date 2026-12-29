// ガチャの計算（描画なし。BOTとテストも使う）。確率と値段の正本。課金はない
const GACHA = { one: 3, ten: 30, big: .08, limit: .3, miss: 9, bigMiss: 39, plan: 30, junkMax: 10, raid: .12, raidFrom: 20, raidPlan: 3 };   // miss=続けて「ふつう」が出てよい回数、bigMiss=大当たりなしが続いてよい回数、plan=交換に使う設計図、raid=塔の乱入の確率
const GACHA_REAL = { big: .083, limit: .302 };   // 2つの保証をふくめた、実際の割合（tools/test_gacha.js で確かめる）
const BOXES = { band: { name: 'よるの楽団', ser: [35, 36, 37] }, cook: { name: 'まほうの台所', ser: [38, 39, 40] }, shop: { name: 'レトロ商店街', ser: [41, 42, 43] }, sail: { name: '空と海の冒険団', ser: [44, 45, 46] } };
const RANK_NAME = { normal: 'ふつう', limit: '限定', big: '大当たり' };
const boxKey = n => Object.keys(BOXES).find(k => BOXES[k].ser.includes(+n)), boxParts = k => BOXES[k].ser.flatMap(n => SLOTS.map(s => `${s}_0${n}`));
const newGacha = () => ({ box: 'band', plan: {}, miss: 0, big: 0, junk: 0, junkDay: '' }), gachaOf = save => save.gacha || (save.gacha = newGacha());
const HUT_AT = 2;   // ガチャ小屋・ログインボーナス・きょうの目標が開くステージ。3つめのボスの、最初の壁の前に置く
const hutOpen = save => OPEN.gacha && save.cleared >= HUT_AT, hutLook = save => save.cleared >= 20 ? 3 : save.cleared >= 10 ? 2 : 1;
// ランクを決める。保証までの回数（miss・big）は、箱を変えても引きつぐ
function rollRank(g, rng = Math.random) {
  const r = rng(); let k = r < GACHA.big ? 'big' : r < GACHA.big + GACHA.limit ? 'limit' : 'normal'; if (g.big >= GACHA.bigMiss) k = 'big'; else if (k === 'normal' && g.miss >= GACHA.miss) k = 'limit';
  g.miss = k === 'normal' ? g.miss + 1 : 0; g.big = k === 'big' ? 0 : g.big + 1; return k;
}
const pickOf = (a, rng) => a[Math.floor(rng() * a.length)], stagePart = (save, rng) => pickOf(SLOTS, rng) + '_0' + bossSer(1 + Math.floor(rng() * Math.max(1, save.cleared)));   // クリアしたステージのパーツを1個
// 金のガチャ。n回分のお金を払い、結果を手持ちに入れて返す。画面は、保存してから演出を見せる
function pullGold(save, n = 1, rng = Math.random) {
  const cost = n * GACHA.one, g = gachaOf(save); if (!hutOpen(save) || (save.gold || 0) < cost) return null; save.gold -= cost; const out = [];
  for (let i = 0; i < n; i++) { const rank = rollRank(g, rng), id = rank === 'normal' ? stagePart(save, rng) : pickOf(boxParts(g.box), rng); g.plan[g.box] = (g.plan[g.box] || 0) + 1; out.push({ rank, ...gainPart(save, id, rng, rank === 'big') }); } return out;
}
// おためしガチャ：はじめてボスに勝ったあと、1回だけ。限定パーツが必ず1個出る。付けたときに違いが分かる、あたまと両うでから、重すぎないものを選ぶ。保証の回数と設計図は動かさない
const freeDue = save => OPEN.gacha && save.cleared >= 1 && save.cleared < CHAPTER1 && !(save.gacha && save.gacha.free) && !(save.goldGot && save.goldGot.hut);
function pullFree(save, rng = Math.random) {
  if (!freeDue(save)) return null; gachaOf(save).free = 1; const now = Object.fromEntries(SLOTS.map(s => [s, save.items.find(x => x.u === save.equip[s])])), a = Object.keys(BOXES).flatMap(boxParts).filter(id => ['head', 'armR', 'armL'].includes(PARTS[id].slot));
  const ok = a.filter(id => loadOf(Object.fromEntries(SLOTS.map(s => [s, statsOf(PARTS[id].slot === s ? { p: id, q: 'plain', t: 0, f: 0, n: {} } : now[s])]))).k >= 1); return { rank: 'limit', ...gainPart(save, pickOf(ok.length ? ok : a, rng), rng) };
}
// ガラクタガチャ。ネジで回し、1日に回せる数が決まっている
const junkCost = save => STAGES[Math.max(1, save.cleared)].screws;
function junkLeft(save, day = dayKey()) { const g = gachaOf(save); if (day > (g.junkDay || '')) { g.junkDay = day; g.junk = 0; } return GACHA.junkMax - g.junk; }   // 端末の日付が、前より進んだときだけ、数が戻る
function pullJunk(save, n = 1, rng = Math.random, day = dayKey()) {
  const cost = junkCost(save) * n; if (!hutOpen(save) || junkLeft(save, day) < n || save.screws < cost) return null; save.screws -= cost; gachaOf(save).junk += n;
  return Array.from({ length: n }, () => ({ rank: 'normal', ...gainPart(save, stagePart(save, rng), rng) }));
}
// 設計図30枚で、その箱の好きなパーツを1個
function planTrade(save, id, rng = Math.random) { const k = boxKey(PARTS[id].series), g = gachaOf(save); if (!k || (g.plan[k] || 0) < GACHA.plan) return null; g.plan[k] -= GACHA.plan; return { rank: 'limit', ...gainPart(save, id, rng) }; }
// ---- 塔の乱入：20階から先の区切りで、まれに限定ロボがボスになる。戻り値は系列の番号か 0
const rollRaid = (floors, rng = Math.random) => OPEN.gacha && floors >= GACHA.raidFrom && rng() < GACHA.raid ? 35 + Math.floor(rng() * 12) : 0;
// ---- 1回だけもらえる金のネジ。goldGot に、どこまで渡したかを残す
const GIFT = { hut: 30, clear: 3, book: [100, 5], tower: [10, 3] };
function claimGold(save, book) {
  if (!hutOpen(save)) return []; const g = save.goldGot || (save.goldGot = { hut: 0, st: 0, book: 0, tower: 0 }), out = [], add = (n, t) => { if (n > 0) { save.gold = (save.gold || 0) + n; out.push([t, n]); } };
  if (!g.hut) { g.hut = 1; add(GIFT.hut, 'ガチャ小屋が建った'); } const st = Math.min(save.cleared, LAST_STAGE); if (st > g.st) { const n = st - g.st; g.st = st; add(n * GIFT.clear, n > 1 ? `クリアしたステージ ${n}面ぶん` : `ステージ${st}をはじめてクリア`); }
  const b = Math.floor(book / GIFT.book[0]); if (b > g.book) { const n = b - g.book; g.book = b; add(n * GIFT.book[1], `図鑑のクセが${b * GIFT.book[0]}種をこえた`); } const t = Math.floor((save.tower || 0) / GIFT.tower[0]); if (t > g.tower) { const n = t - g.tower; g.tower = t; add(n * GIFT.tower[1], `塔で${t * GIFT.tower[0]}階に着いた`); } return out;
}
// 読みこんだ値を、安全な範囲に直す
const cleanInt = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.floor(+v) || 0)), cleanDay = v => /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : '';
function cleanGacha(raw) { const o = newGacha(), r = raw && typeof raw === 'object' ? raw : {}; if (BOXES[r.box]) o.box = r.box; for (const k in BOXES) { const n = cleanInt((r.plan || {})[k], 0, 99999); if (n) o.plan[k] = n; } o.miss = cleanInt(r.miss, 0, GACHA.miss); o.big = cleanInt(r.big, 0, GACHA.bigMiss); o.junk = cleanInt(r.junk, 0, GACHA.junkMax); o.junkDay = cleanDay(r.junkDay); if (r.free) o.free = 1; return o; }
const cleanGot = raw => { const r = raw && typeof raw === 'object' ? raw : {}; return { hut: r.hut ? 1 : 0, st: cleanInt(r.st, 0, 99), book: cleanInt(r.book, 0, 99), tower: cleanInt(r.tower, 0, 999) }; };
