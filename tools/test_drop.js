// ドロップのテストと、何回倒せばそろうかの表:  node tools/test_drop.js [回数]
const assert = require('assert'), { G } = require('./sim'), S5 = G.SLOTS, N = +process.argv[2] || 200000, near = (a, b, t) => assert(Math.abs(a - b) < .01, `${t} ${a} ≠ ${b}`);
for (const br of [[], ['armR'], ['head', 'armR'], ['head', 'armR', 'legs'], ['head', 'armR', 'armL', 'legs']]) {
  const hit = Object.fromEntries(S5.map(s => [s, 0])), first = { ...hit }, r = G.dropRates(br), c = G.dropChance(br); let n = 0;
  for (let i = 0; i < N; i++) { const a = G.rollDrops(br, 5).map(id => { assert(G.PARTS[id] && G.PARTS[id].series === 5); return id.split('_')[0]; }); assert(a.length >= 1 && new Set(a).size === a.length); for (const s of a.slice(1)) assert(br.length === 4 || (br.length ? br.includes(s) || s === 'body' : s === 'body'), '壊していない部位が追加で落ちた'); first[a[0]]++; for (const s of a) hit[s]++; n += a.length; }
  for (const s of S5) { near(first[s] / N, r[s], '必ずの1個 ' + s); near(hit[s] / N, c[s], '合計 ' + s); }
  console.log(`壊した部位 ${br.length}つ：平均${(n / N).toFixed(2)}個　壊した部位 ${Math.round(c[br[0] || 'body'] * 100)}%　ほか ${Math.round(c[br.length === 4 ? 'body' : br.length ? S5.find(s => s !== 'body' && !br.includes(s)) : 'head'] * 100)}%`);
}
[[0, .714], [1, .314], [2, .289], [3, .273], [4, .6]].forEach(([n, v]) => near(G.dropChance(['head', 'armR', 'armL', 'legs'].slice(0, n)).body, v, n + 'か所を壊したときのどうたい'));
// 10回ごとのごほうびもふくめて、★n までに倒す回数。one=1か所だけ壊す、all=毎回4か所を全部壊す
const NEED = [1, 2, 4, 7, 12, 22], L4 = ['head', 'armR', 'armL', 'legs'], M = 4000;
for (const [t, one] of [['狙った1部位', 1], ['5部位すべて', 0]]) console.log(t, NEED.map((need, i) => {
  const a = Array.from({ length: M }, () => { const c = Object.fromEntries(S5.map(s => [s, 0])); for (let k = 1; ; k++) { const br = one ? ['armR'] : L4; for (const id of G.rollDrops(br, 1)) c[id.split('_')[0]]++; if (k % 10 === 0) c[one ? 'armR' : S5.reduce((x, y) => c[y] < c[x] ? y : x)]++; if (one ? c.armR >= need : S5.every(s => c[s] >= need)) return k; } }).sort((x, y) => x - y);
  return `★${i} ${(a.reduce((x, y) => x + y) / M).toFixed(1)}（${a[Math.floor(M * .9)]}）`; }).join('　'));
// 自動で重ねる：OFFなら何もしない。残す物は残る。数が合い、ほかの持ち物は変わらない
{ const A = require('assert'), mk = (items, on = true) => ({ items: items.map((x, i) => ({ u: i + 1, q: 'plain', t: 0, f: 0, n: {}, ...x })), equip: { armR: 1 }, sets: [null, null, null, null, null], book: { armR_01: ['plain'] }, opt: { stack: on } }), run = (items, o = {}, on) => { const s = mk(items, on), it = s.items[s.items.length - 1], r = { it, first: false, newQ: false, ...o }, n = G.autoFuse(s, [r]); return { s, r, n }; }, P = 'armR_01';
  A.strictEqual(run([{ p: P }, { p: P }], {}, false).n, 0); let z = run([{ p: P }, { p: P }]); A.strictEqual(z.n, 1); A.strictEqual(z.s.items.length, 1); A.strictEqual(z.s.items[0].t, 1); A.strictEqual(G.autoText(z.r), '自動で重ねた　★0 → ★1（★2まで あと2個）');
  for (const [items, o] of [[[{ p: P }], { first: true }], [[{ p: P }, { p: P, k: 1 }], {}], [[{ p: P }, { p: P, l: 1 }], {}], [[{ p: P, t: 5 }, { p: P }], {}], [[{ p: 'armR_02' }, { p: P }], {}]]) { z = run(items, o); A.strictEqual(z.n, 0); A.strictEqual(z.s.items.length, items.length); }
  z = run([{ p: P }, { p: P, t: 3, q: 'heavy', n: { power: 2 }, m: 7 }, { p: P }]); A.strictEqual(z.r.auto.it.u, 2); A.strictEqual(z.s.items.length, 2); A.strictEqual(JSON.stringify(z.s.items[1]), JSON.stringify({ u: 2, q: 'heavy', t: 3, f: 1, n: { power: 2 }, p: P, m: 7 })); for (const o of [{ alt: { q: 'nazo' } }, { newQ: true }]) { z = run([{ p: P }, { p: P }], o); A(z.n === 1 && !z.r.alt); }
  // 重ねる先：★の高い物（★5は除く）。同じ★なら、進み・装備・調整・改にかかわらず、いちばん古い物
  for (const [items, u] of [[[{ p: P }, { p: P, t: 2 }, { p: P, t: 2, f: 2, n: { power: 5 }, k: 1 }, { p: P }], 2], [[{ p: P, t: 5 }, { p: P, t: 1 }, { p: P, t: 3 }, { p: P }], 3], [[{ p: P, t: 5 }, { p: P }, { p: P }], 2]]) { z = run(items); A.strictEqual(z.r.auto.it.u, u); A.strictEqual(z.s.items.length, items.length - 1); }
  // いっしょに手に入れた2個：先の1個が残り、あとの1個が重なる
  { const s = mk([{ p: P, t: 5 }, { p: P }, { p: P }]), g = [1, 2].map(i => ({ it: s.items[i], first: false, newQ: false })); A.strictEqual(G.autoFuse(s, g), 1); A(!g[0].auto && g[1].auto.it.u === 2); } }
// 自動で重ねる：パーツごとの設定は、全体の設定より強い。残す物の決まりは同じ
{ const A = require('assert'), P = 'armR_01', go = (stack, stk, o = {}, p = P, k) => { const s = { items: [{ u: 1, p, q: 'plain', t: 0, f: 0, n: {} }, { u: 2, p, q: 'plain', t: 0, f: 0, n: {}, ...(k ? { k } : {}) }], equip: { armR: 1 }, sets: [null], book: { [p]: ['plain'] }, opt: { stack }, stk }; return G.autoFuse(s, [{ it: s.items[1], first: false, newQ: false, ...o }]); };
  for (const [stack, stk, n] of [[false, { [P]: 1 }, 1], [true, { [P]: 0 }, 0], [true, {}, 1], [false, {}, 0], [true, undefined, 1], [false, { armR_02: 1 }, 0], [true, { armR_02: 0 }, 1]]) A.strictEqual(go(stack, stk), n, JSON.stringify([stack, stk]));
  A.strictEqual(go(false, { [P]: 1 }, { newQ: true }), 1); A.strictEqual(go(false, { [P]: 1 }, {}, P, 1), 0); }
console.log('RESULT: OK');
