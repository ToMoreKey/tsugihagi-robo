// 戦闘をBOTに自動で戦わせて勝率を測る:  node tools/bot_battle.js [回数]
const fs = require('fs'), path = require('path'), vm = require('vm');
const src = ['10_data', '40_battle', '50_drop'].map(f => fs.readFileSync(path.join(__dirname, '../src/js', f + '.js'), 'utf8')).join('\n');
const G = vm.runInNewContext(src + ';({Battle,PARTS,SLOTS,SERIES_UP,hpOf,MOB,BOSS,RULE})', { Math });
const N = +process.argv[2] || 600;
let seed = 1; const rng = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
// まだ作っていないシリーズは、ブリキ系を伸ばした仮のパーツで測る
function part(slot, n) { const id = slot + '_0' + n; if (G.PARTS[id]) return G.PARTS[id]; const b = G.PARTS[slot + '_00']; return { ...b, series: n, hp: G.hpOf(slot, n), power: b.power && b.power * G.SERIES_UP ** n }; }
const robo = (ser, t) => Object.fromEntries(G.SLOTS.map((s, i) => [s, { part: part(s, ser[i]), t: t[i] }]));
function run(ser, t, lv, level, plan, direct) {
  let win = 0, turns = 0, time = 0, br = 0;
  for (let i = 0; i < N; i++) {
    const b = new G.Battle(robo(ser, t), { level, direct, lv, rng });
    while (b.state !== 'win' && b.state !== 'lose' && b.time < 400) { if (b.state === 'command') b.command(b.autoPick(plan)); else if (b.state === 'clear') b.nextWave(); else b.step(0.05); }
    if (b.state === 'win') { win++; turns += b.turns; time += b.time; br += b.broken().length; }
  }
  return `${(100 * win / N).toFixed(0)}% ${(turns / win || 0).toFixed(0)}手 ${(time / win || 0).toFixed(0)}秒 壊${(br / win || 0).toFixed(1)}`;
}
const PLANS = [[], ['armR'], ['armR', 'armL']], F = v => Array(5).fill(v);
const show = (n, ...a) => { for (const d of [true, false]) console.log(n.padEnd(16, '　'), d ? '直行' : '通し', PLANS.map(p => run(...a, p, d)).join(' ｜ ')); };
console.log('（コアだけ ｜ みぎうで狙い ｜ 両腕狙い）');
show('S1 初期装備', F(0), F(0), 0, 1);
show('S1 ガリガ0凸', F(1), F(0), 0, 1);
show('S2 新1個Lv0', [0, 1, 0, 0, 0], F(0), 0, 2);
show('S2 新3種Lv2', [0, 1, 1, 1, 0], F(0), 2, 2);
for (let s = 2; s <= 5; s++) { show(`S${s} 前0凸`, F(s - 1), F(0), 2 * s - 2, s); show(`S${s} 前1凸`, F(s - 1), F(1), 2 * s - 1, s); show(`S${s} 前2凸`, F(s - 1), F(2), 2 * s, s); }
show('強さ2 1凸 Lv0', F(1), F(1), 0, 2); show('強さ3 5凸 Lv0', F(1), F(5), 0, 3); show('強さ3 3凸 Lv0', F(1), F(3), 0, 3);
