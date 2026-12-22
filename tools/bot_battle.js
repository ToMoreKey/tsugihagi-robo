// 戦闘をBOTに自動で戦わせて勝率を測る:  node tools/bot_battle.js [回数]
const fs = require('fs'), path = require('path'), vm = require('vm');
const src = ['10_data', '40_battle', '50_drop'].map(f => fs.readFileSync(path.join(__dirname, '../src/js', f + '.js'), 'utf8')).join('\n');
const G = vm.runInNewContext(src + ';({Battle,PARTS,SLOTS})', { Math });
const N = +process.argv[2] || 400;
let seed = 1; const rng = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
// ser / t は あたま・みぎうで・ひだりうで・どうたい・きゃくぶ の順
const robo = (ser, t) => Object.fromEntries(G.SLOTS.map((s, i) => [s, { part: G.PARTS[s + '_0' + ser[i]], t: ser[i] ? t : 0 }]));
function run(ser, t, lv, stage, plan, direct) {
  let win = 0, turns = 0, time = 0, br = 0;
  for (let i = 0; i < N; i++) {
    const b = new G.Battle(robo([...ser].map(Number), t), { stage, direct, lv, rng });
    while (b.state !== 'win' && b.state !== 'lose' && b.time < 400) { if (b.state === 'command') b.command(b.autoPick(plan)); else if (b.state === 'clear') b.nextWave(); else b.step(0.05); }
    if (b.state === 'win') { win++; turns += b.turns; time += b.time; br += b.broken().length; }
  }
  return `${String(Math.round(100 * win / N)).padStart(3)}% ${(turns / win || 0).toFixed(0)}手 ${(time / win || 0).toFixed(0)}秒 壊${(br / win || 0).toFixed(1)}`;
}
const PLANS = [[], ['armR'], ['armR', 'armL']];
const show = (n, ...a) => { for (const d of [true, false]) console.log(d ? '直行' : '通し', PLANS.map(p => run(...a, p, d)).join(' ｜ '), ' ', n); };
console.log('　　（コアだけ ｜ みぎうで狙い ｜ 両腕狙い）');
show('S1 初期装備 Lv0', '00000', 0, 0, 1);
show('S1 ガリガ5種 Lv2', '11111', 0, 2, 1);
show('S2 新1個（腕） Lv0', '01000', 0, 0, 2);
show('S2 新1個（脚） Lv0', '00001', 0, 0, 2);
show('S2 新3種 Lv2', '01110', 0, 2, 2);
show('S2 5種0凸・脚ブリキ Lv2', '11110', 0, 2, 2);
show('S2 5種1凸・脚ブリキ Lv3', '11110', 1, 3, 2);
show('S2 5種1凸・脚キャタピラ Lv3', '11111', 1, 3, 2);
show('S2 5種2凸・脚ブリキ Lv5', '11110', 2, 5, 2);
show('S2 クレーン1個（右腕） 残り1凸 Lv4', '12110', 1, 4, 2);
show('S2 クレーン5種0凸 Lv4', '22222', 0, 4, 2);
show('S2 クレーン腕＋ガリガ 混成1凸 Lv5', '12212', 1, 5, 2);
show('S1 クレーン5種0凸 Lv4', '22222', 0, 4, 1);
