// 戦闘をBOTに自動で戦わせて勝率を測る:  node tools/bot_battle.js [回数]
const fs = require('fs'), path = require('path'), vm = require('vm');
const src = ['10_data', '12_item', '40_battle', '50_drop'].map(f => fs.readFileSync(path.join(__dirname, '../src/js', f + '.js'), 'utf8')).join('\n');
const G = vm.runInNewContext(src + ';({Battle,PARTS,SLOTS})', { Math });
const N = +process.argv[2] || 400;
let seed = 1; const rng = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
// ser / t は あたま・みぎうで・ひだりうで・どうたい・きゃくぶ の順。lv は1個ごとのチューニング回数で、下の順に伸ばす
const WANT = { head: ['cool', 'eff', 'hp'], armR: ['power', 'wait', 'power'], armL: ['power', 'aim', 'wait'], body: ['hp', 'def', 'sp'], legs: ['spd', 'hp', 'eva'] };
const robo = (ser, t, lv) => Object.fromEntries(G.SLOTS.map((s, i) => { const n = {}, it = { p: s + '_0' + ser[i], q: 'plain', t: ser[i] ? t : 0, n }; for (let k = 0; k < Math.min(lv, 5 + it.t); k++) { const w = WANT[s][k % 3]; n[w] = (n[w] || 0) + 1; } return [s, it]; }));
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
