// ドロップのテストと、何回倒せばそろうかの表:  node tools/test_drop.js [回数]
const assert = require('assert'), { G } = require('./sim'), S5 = G.SLOTS, N = +process.argv[2] || 200000, near = (a, b, t) => assert(Math.abs(a - b) < .01, `${t} ${a} ≠ ${b}`);
for (const br of [[], ['armR'], ['head', 'armR'], ['head', 'armR', 'legs'], ['head', 'armR', 'armL', 'legs']]) {
  const hit = Object.fromEntries(S5.map(s => [s, 0])), first = { ...hit }, r = G.dropRates(br), c = G.dropChance(br); let n = 0;
  for (let i = 0; i < N; i++) { const a = G.rollDrops(br, 5).map(id => { assert(G.PARTS[id] && G.PARTS[id].series === 5); return id.split('_')[0]; }); assert(a.length >= 1 && new Set(a).size === a.length); for (const s of a.slice(1)) assert(br.length ? br.includes(s) : s === 'body', '壊していない部位が追加で落ちた'); first[a[0]]++; for (const s of a) hit[s]++; n += a.length; }
  for (const s of S5) { near(first[s] / N, r[s], '必ずの1個 ' + s); near(hit[s] / N, c[s], '合計 ' + s); }
  console.log(`壊した部位 ${br.length}つ：平均${(n / N).toFixed(2)}個　壊した部位 ${Math.round(c[br[0] || 'body'] * 100)}%　ほか ${Math.round(c[br.length === 4 ? 'body' : br.length ? S5.find(s => s !== 'body' && !br.includes(s)) : 'head'] * 100)}%`);
}
// 10回ごとのごほうびもふくめて、★n までに倒す回数。one=1か所だけ壊す、all=足りない部位に合わせて、4か所か、どうたいだけ
const NEED = [1, 2, 4, 7, 12, 22], L4 = ['head', 'armR', 'armL', 'legs'], M = 4000;
for (const [t, one] of [['狙った1部位', 1], ['5部位すべて', 0]]) console.log(t, NEED.map((need, i) => {
  const a = Array.from({ length: M }, () => { const c = Object.fromEntries(S5.map(s => [s, 0])); for (let k = 1; ; k++) { const low = Math.min(...L4.map(s => c[s])), br = one ? ['armR'] : c.body < low ? [] : L4; for (const id of G.rollDrops(br, 1)) c[id.split('_')[0]]++; if (k % 10 === 0) c[one ? 'armR' : S5.reduce((x, y) => c[y] < c[x] ? y : x)]++; if (one ? c.armR >= need : S5.every(s => c[s] >= need)) return k; } }).sort((x, y) => x - y);
  return `★${i} ${(a.reduce((x, y) => x + y) / M).toFixed(1)}（${a[Math.floor(M * .9)]}）`; }).join('　'));
console.log('RESULT: OK');
