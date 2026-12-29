// 街の計算のテスト:  node tools/test_town.js
const fs = require('fs'), vm = require('vm'), path = require('path'), assert = require('assert');
const src = ['10_data', '11_data2', '13_data3', '14_data4', '16_data5', '17_moon', '18_extra', '19_drill', '12_item', '40_battle', '41_drill', '42_modes', '50_drop', '52_town', '54_gacha', '55_daily'].map(f => fs.readFileSync(path.join(__dirname, '../src/js', f + '.js'), 'utf8')).join('\n');
const G = vm.runInNewContext(src + ';({TOWN,BUILD,SHOP,MATS,SLOTS,PARTS,STAGES,HELPS,KEYS,ensureTown,buildCost,buildOk,build,townLv,townSum,rankName,costFor,scrapWorth,millNow,takeMill,millFull,rollShop,buy,priceOf,labAlt,reroll,rerollCost,takeQuirk,REROLL,quirksOf,residents,RESIDENT_MAX,newRun,passRun,rollHelps,addItem})', { Math, Date });
const save = o => G.ensureTown({ screws: 0, nid: 0, items: [], equip: {}, book: {}, kai: {}, kills: {}, picked: {}, cleared: 5, ...o }), same = (a, b) => assert.deepStrictEqual(JSON.parse(JSON.stringify(a)), b), HOUR = 36e5;
// これまで倒したぶんの資材。はじめての人には、お知らせを出さない
same([save({ kills: { 1: 11, 3: 2, h1: 3 } }).mats, save({ kills: { 1: 11, 3: 2, h1: 3 } }).gift, save({}).gift || 0], [{ 1: 34, 3: 4 }, 38, 0]);
// 全部をLv5まで建てる。足りないと建たず、費用はぴったり減る
const s = save({ screws: 1e6, mats: { 1: 500, 2: 500, 3: 500, 4: 500, 5: 500 }, town: {} }), used = {}; let sc = 0;
for (const k in G.TOWN) for (let i = 0; i < 5; i++) { const c = G.buildCost(s, k), a = s.screws; assert(!G.buildOk({ ...s, screws: c.screws - 1 }, k)); for (const m in c.mats) { used[m] = (used[m] || 0) + c.mats[m]; assert(!G.buildOk({ ...s, mats: { ...s.mats, [m]: c.mats[m] - 1 } }, k)); } assert(G.build(s, k, 1000)); assert.strictEqual(a - s.screws, c.screws); sc += c.screws; }
assert.strictEqual(G.townSum(s), 30); assert.strictEqual(G.rankName(s), '大工業都市'); for (const k in G.TOWN) { assert.strictEqual(G.buildCost(s, k), null); assert(!G.build(s, k)); } for (const m in used) assert.strictEqual(s.mats[m], 500 - used[m]);
console.log('全部建てる費用：ネジ', sc, ' 資材', Object.entries(used).map(([m, n]) => `${G.MATS[m]}${n}（通し${Math.ceil(n / 2)}周／ハード${Math.ceil(n / 4)}周）`).join(' '));
// 調整は−20%、分解は＋100%
const it = { p: 'armR_05', q: 'plain', t: 0, f: 0, n: {} }, z = save({}); assert.strictEqual(G.costFor(s, it), Math.round(G.costFor(z, it) * .8)); assert(Math.abs(G.scrapWorth(s, [it]) - G.scrapWorth(z, [it]) * 2) <= 1);
// ネジ工場：8時間で止まる。時計を戻しても進めても、もらいすぎない
s.millAt = 0; s.millAt = 10 * HOUR; const h = G.millNow(s, 11 * HOUR); assert(h > 0 && G.millNow(s, 18 * HOUR) === h * 8 && G.millNow(s, 900 * HOUR) === h * 8 && G.millFull(s, 18 * HOUR)); assert.strictEqual(G.takeMill(s, 18 * HOUR), h * 8); assert.strictEqual(G.millNow(s, 18 * HOUR), 0); assert.strictEqual(G.millNow(s, 1 * HOUR), 0); assert.strictEqual(G.millNow(s, 2 * HOUR), h);
// 部品屋：買って分解しても、もうからない。売り切れは買えない。まだ行けないシリーズは出ない
for (let c = 1; c <= 5; c++) for (let lv = 1; lv <= 5; lv++) for (let i = 0; i < 300; i++) { const q = save({ screws: 1e5, cleared: c, mats: {}, town: { shop: lv, scrap: 5 } }); G.rollShop(q); assert.strictEqual(q.shop.length, G.SHOP.slots[lv]); q.shop.forEach((g, j) => { const pr = G.priceOf(q, g); if (g.k) assert(c === 5 && lv === 5); else assert(G.PARTS[g.p].series <= c && G.PARTS[g.p].series >= 1); const x = G.buy(q, j); assert(x && G.scrapWorth(q, [x]) < pr); assert(!G.buy(q, j)); }); }
// クセ研究所：確率と、同じ候補が出ないこと
let hit = 0; for (let i = 0; i < 20000; i++) { const x = i % 2 ? { p: 'armR_01', q: 'hasty' } : { p: 'body_02', q: 'tough', r: 'light', k: 1 }, a = G.labAlt(s, x); if (a) { hit++; assert(x.k ? a.r && a.q !== a.r && !([a.q, a.r].includes('tough') && [a.q, a.r].includes('light')) : a.q !== 'hasty' && !a.r); } } assert(Math.abs(hit / 20000 - .5) < .02); assert(!G.labAlt(z, it));
// 塔：候補は重ならず、足りないときも止まらない
for (const n of [3, 4, 5]) for (let i = 0; i < 500; i++) { const run = G.newRun(); if (i % 3 === 1) run.hp.armR = 0; if (i % 3 === 2) run.hp.head = .5; const a = G.rollHelps(run, Math.random, n); assert.strictEqual(new Set(a).size, a.length); assert(a.length === Math.min(n, Object.keys(G.HELPS).filter(k => G.HELPS[k].ok(run)).length)); }
const full = Object.fromEntries(G.KEYS.map(k => [k, 15])); assert.strictEqual(G.residents(save({ kills: full })).length, G.RESIDENT_MAX);
// 章が進むと、建てられるLvの上限と、使う資材が変わる
for (const [c, max] of [[5, 5], [6, 6], [11, 7], [16, 8], [20, 8]]) { const q = save({ cleared: c, screws: 1e7, mats: Object.fromEntries([1, 2, 3, 4, 5, 6, 7, 8].map(i => [i, 999])), town: {} }); let n = 0; while (G.build(q, 'lab', 1)) n++; assert.strictEqual(n, max); if (c === 20) assert(q.mats[6] < 999 && q.mats[7] < 999 && q.mats[8] < 999); }
same(save({ kills: { 6: 2, 20: 1 } }).mats, { 1: 2, 5: 1, 6: 2, 8: 1 });
// クセのつけ直し：ネジが足りないと何も起きない。いまと同じクセは出ない。選ぶまで変わらない。★と調整は残る
{ const s = G.ensureTown({ screws: 49, items: [], nid: 0, book: {}, kai: {}, kills: {}, cleared: 0 }), it = G.addItem(s, 'armR_01', 'hasty', { t: 3, n: { power: 2 } }); assert.equal(G.rerollCost(s, it), 50); assert.equal(G.reroll(s, it), null); assert(s.screws === 49 && !it.j && !it.z); s.screws = 1e7; const seen = new Set();
  for (let i = 0; i < 3000; i++) { const q = it.q, c = G.rerollCost(s, it), n = s.screws, a = G.reroll(s, it); assert(a.q !== q && !a.r && it.q === q && s.screws === n - c && c <= G.REROLL.max); const yes = i % 2 > 0; G.takeQuirk(s, it, yes); assert(it.q === (yes ? a.q : q) && !it.j && !('r' in it)); if (yes) assert(s.book.armR_01.includes(a.q)); seen.add(a.q); } assert.equal(seen.size, G.quirksOf('armR').length); assert(it.t === 3 && it.n.power === 2); assert.equal(G.rerollCost(s, it), G.REROLL.max);
  const k = G.addItem(s, 'body_02', 'tough', { k: 1, r: 'light' }); assert.equal(G.rerollCost(s, k), 100); for (let i = 0; i < 500; i++) { const a = G.reroll(s, k); assert(a.q !== a.r && a.r && a.q !== 'plain' && a.r !== 'plain'); G.takeQuirk(s, k, true); assert(k.q === a.q && k.r === a.r); } s.town.lab = 8; const m = G.addItem(s, 'armR_01', 'plain'); assert.equal(G.rerollCost(s, m), 30); }
console.log('RESULT: OK');
