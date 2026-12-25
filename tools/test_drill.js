// 練習場の計算のテスト。課の表のとおりに進むと、いつも同じ数になり、負けない:  node tools/test_drill.js
const assert = require('assert'), { G } = require('./sim');
// 表のとおりに進める。手順ごとに、押してよい行動の i 番目を選ぶ
function play(les, i = 0, swap) {
  const b = new G.DrillBattle(les, G.drillItems(swap)), out = [], hurt = []; let k = -1, run = true; const read = () => { for (const e of b.ev.splice(0)) { if (e.t === 'act') out.push([e.a, e.hits.reduce((a, h) => a + (h.d || 0), 0)]); if (e.t === 'foe') hurt.push(e.d); assert(!e.hits || e.hits.every(h => !h.miss), les.name + ' 攻撃が外れた'); } };
  for (let n = 0; n < 9000 && b.state !== 'win'; n++) {
    if (b.state !== 'command') { b.step(.05); read(); if (b.state === 'run' && les.steps[k] && les.steps[k].end && hurt.length > 1) break; continue; }
    if (run) { run = false; k++; } const s = les.free ? null : les.steps[Math.min(k, les.steps.length - 1)];
    if (s && s.aim) { assert(b.setTarget(0, s.aim[0])); k++; continue; } const a = s ? s.act[i % s.act.length] : b.autoPick(['armR']); assert(b.command(a), `${les.name} ${k} ${a} を押せない`); run = true; if (s && s.foe) b.plan(s.foe); read();
  }
  return { b, out, hurt, k };
}
const R = G.DRILLS.map(les => play(les)), hit = (n, a) => R[n - 1].out.find(x => x[0] === a)[1];
G.DRILLS.forEach((les, n) => {
  for (const i of [0, 1, 2]) { const r = play(les, i); assert(r.b.state === 'win' || les.steps.some(s => s.end), `${n + 1}課が終わらない`); assert.deepEqual(play(les, i).out, r.out, '結果が毎回同じでない'); assert.equal(r.b.fixes, 0); }
  const all = [les.start.run, ...les.steps.flatMap(s => [s.say, s.run]), ...(les.trial ? les.trial.steps.map(s => s.say) : [])].filter(Boolean); for (const t of all) { const a = t.replace(/\{(line)\}/, 'まん中の線').replace(/\{.*?\}/, '100').split('\n'); assert(a.length <= 2 && a.every(x => x.length <= 20), `長い文：${t}`); } console.log(`${n + 1}課 ${les.name}：${R[n].out.map(x => x.join(' ')).join('、')}　受けた ${R[n].hurt.join('、') || 'なし'}`);
});
assert.equal(hit(2, 'armR'), 60); assert.equal(hit(2, 'armL'), 30); assert.deepEqual(R[2].hurt.slice(0, 2), [50, 40]); assert.deepEqual(R[3].hurt, [100, 30]); assert(hit(6, 'armL') < 60 && hit(6, 'armR') > 60);
assert(R[6].b.broken().includes('armR')); const t = play({ ...G.DRILLS[6], ...G.DRILLS[6].trial }, 0, { armR: 'armR_01' }); assert.equal(t.b.state, 'win');
// 何もしないで受け続けても、負けない
{ const b = new G.DrillBattle(G.DRILLS[7], G.drillItems()); for (let i = 0; i < 60; i++) { while (b.state === 'run') b.step(.05); assert(b.state === 'command'); b.command('guard'); b.guard = false; b.ev.length = 0; } assert(b.fixes > 0 && b.hp.body > 0); }
// セーブの項目
assert(G.drillDue({ start: 0, drill: G.newDrill() }) && !G.drillDue({ start: 0, drill: G.cleanDrill(null) }) && !G.drillDue({ start: null, drill: G.newDrill() })); assert.equal(JSON.stringify(G.cleanDrill({ at: 99, ok: { 3: 1, 77: 1 }, end: 'x', said: 5 })), '{"at":8,"ok":{"3":1},"end":"old","said":1}'); assert.equal(G.cleanDrill({ at: 0, ok: {}, end: '' }).at, 1);
console.log('RESULT: OK');
