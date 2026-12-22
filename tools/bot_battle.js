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
for (let st = 2; st <= 5; st++) {
  const n = String(st - 1), o = String(st - 2), lv = 2 * st - 4, t = st > 2 ? 1 : 0;
  show(`S${st} 直後：前の前のシリーズ1凸＋新しい右腕 Lv${lv}`, o + n + o + o + o, t, lv, st);
  show(`S${st} 5回ほど：新3種0凸＋残り前の前 Lv${lv + 1}`, o + n + n + n + o, 0, lv + 1, st);
  show(`S${st} 前のシリーズ5種1凸 Lv${lv + 2}`, n.repeat(5), 1, lv + 2, st);
  show(`S${st} 前のシリーズ5種2凸 Lv${lv + 4}`, n.repeat(5), 2, lv + 4, st);
  show(`S${st} 同じステージのシリーズ5種0凸 Lv${lv + 4}`, String(st).repeat(5), 0, lv + 4, st);
}
show('S3 混成（キャタピラ＋クレーン）1凸 Lv5', '22221', 1, 5, 3);
show('S4 混成（ザクリ＋スクリュー）1凸 Lv7', '33332', 1, 7, 4);
show('S5 全スター3凸 Lv12', '55555', 3, 12, 5);
