// 戦闘をBOTに自動で戦わせて勝率を測る:  node tools/bot_battle.js [回数]
const fs = require('fs'), path = require('path'), vm = require('vm');
const src = ['10_data', '12_item', '40_battle', '42_modes', '50_drop', '52_town'].map(f => fs.readFileSync(path.join(__dirname, '../src/js', f + '.js'), 'utf8')).join('\n');
const G = vm.runInNewContext(src + ';({Battle,PARTS,SLOTS,hardDef,newRun,towerDef,passRun,rollHelps,HELPS,floorsOf})', { Math });
const N = +process.argv[2] || 400;
let seed = 1; const rng = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
// ser / t は あたま・みぎうで・ひだりうで・どうたい・きゃくぶ の順。lv は1個ごとのチューニング回数で、下の順に伸ばす
const WANT = { head: ['cool', 'eff', 'hp'], armR: ['power', 'wait', 'power'], armL: ['power', 'aim', 'wait'], body: ['hp', 'def', 'sp'], legs: ['spd', 'hp', 'eva'] };
const robo = (ser, t, lv, kai) => Object.fromEntries(G.SLOTS.map((s, i) => { const n = {}, it = { p: s + '_0' + ser[i], q: 'plain', t: ser[i] ? t : 0, n, ...(kai ? { k: 1 } : {}) }; for (let k = 0; k < Math.min(lv, 5 + it.t); k++) { const w = WANT[s][k % 3]; n[w] = (n[w] || 0) + 1; } return [s, it]; }));
function run(ser, t, lv, stage, plan, direct) {
  let win = 0, turns = 0, time = 0, br = 0;
  for (let i = 0; i < N; i++) {
    const b = new G.Battle(robo([...ser].map(Number), t, lv), { stage, direct, rng });
    while (b.state !== 'win' && b.state !== 'lose' && b.time < 400) { if (b.state === 'command') b.command(b.autoPick(plan)); else if (b.state === 'clear') b.nextWave(); else b.step(0.05); }
    if (b.state === 'win') { win++; turns += b.turns; time += b.time; br += b.broken().length; }
  }
  return `${String(Math.round(100 * win / N)).padStart(3)}% ${(turns / win || 0).toFixed(0)}手 ${(time / win || 0).toFixed(0)}秒 壊${(br / win || 0).toFixed(1)}`;
}
const PLANS = [[], ['armR'], ['armR', 'armL']];
const show = (n, ...a) => { for (const d of [true, false]) console.log(d ? '直行' : '通し', PLANS.map(p => run(...a, p, d)).join(' ｜ '), ' ', n); };
console.log('　　（コアだけ ｜ みぎうで狙い ｜ 両腕狙い）');
show('S1 初期装備 Lv0', '00000', 0, 0, 1);
for (let st = 2; st <= 5; st++) {
  const n = String(st - 1), o = String(st - 2), t = st > 2 ? 1 : 0;
  show(`S${st} 直後：前の前のシリーズ1凸 各Lv3＋新しい右腕`, o + n + o + o + o, t, st > 2 ? 3 : 1, st);
  show(`S${st} 5回ほど：新3種＋残り前の前 0凸 各Lv2`, o + n + n + n + o, 0, 2, st);
  show(`S${st} 前のシリーズ5種1凸 各Lv3`, n.repeat(5), 1, 3, st);
  show(`S${st} 前のシリーズ5種2凸 各Lv5`, n.repeat(5), 2, 5, st);
  show(`S${st} 同じステージのシリーズ5種0凸 各Lv2`, String(st).repeat(5), 0, 2, st);
}
show('S3 混成（キャタピラ＋クレーン）1凸 各Lv3', '22221', 1, 3, 3);
show('S4 混成（ザクリ＋スクリュー）1凸 各Lv3', '33332', 1, 3, 4);
show('S5 全スター3凸 各Lv8', '55555', 3, 8, 5);
// ---- ハードと塔
const fight = (b, plan) => { while (b.state !== 'win' && b.state !== 'lose' && b.time < 600) { if (b.state === 'command') b.command(b.autoPick(plan)); else if (b.state === 'clear') b.nextWave(); else b.step(0.05); } return b.state === 'win'; };
const BUILDS = [['ボルト5種1凸 Lv3', '44444', 1, 3, 0], ['スター5種1凸 Lv3', '55555', 1, 3, 0], ['スター5種2凸 Lv5', '55555', 2, 5, 0], ['スター5種3凸 Lv8', '55555', 3, 8, 0], ['相性に合わせた改 0凸 Lv3', 'fit', 0, 3, 1], ['相性に合わせた改 2凸 Lv6', 'fit', 2, 6, 1], ['相性に合わせた改 5凸 Lv10', 'fit', 5, 10, 1]];
const FIT = { 1: '55213', 2: '41314', 3: '45351', 4: '43312', 5: '44445' };  // そのボスに有利な組み合わせの例
console.log('\nハード（両腕狙い・通しの勝率）　H1 H2 H3 H4 H5');
for (const [n, ser, t, lv, kai] of BUILDS) console.log([1, 2, 3, 4, 5].map(st => { let w = 0, tm = 0; for (let i = 0; i < N; i++) { const b = new G.Battle(robo([...(ser === 'fit' ? FIT[st] : ser)].map(Number), t, lv, kai), { stage: st, def: G.hardDef(st), rng }); if (fight(b, ['armR', 'armL'])) { w++; tm += b.time; } } return `${String(Math.round(100 * w / N)).padStart(3)}%(${(tm / w || 0).toFixed(0)}秒)`; }).join(' '), n);
console.log('\n塔（登れた階：下位1割 / 真ん中 / 上位1割）');
for (const [n, ser, t, lv, kai] of BUILDS) { const r = []; for (let i = 0; i < N / 2; i++) { const run = G.newRun(rng); for (;;) { const b = new G.Battle(robo([...(ser === 'fit' ? '44415' : ser)].map(Number), t, lv, kai), { stage: run.st, def: G.towerDef(run), keep: run, up: run.up, rng }); if (!fight(b, ['armR', 'armL'])) { r.push(G.floorsOf(run) + b.wave); break; } G.passRun(run, b, rng); const h = G.rollHelps(run, rng); G.HELPS[h[0]].go(run); } } r.sort((a, b) => a - b); console.log([.1, .5, .9].map(q => String(r[Math.floor(r.length * q)]).padStart(3)).join(' / '), n); }
