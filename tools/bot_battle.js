// ステージの勝率を測る:  node tools/bot_battle.js [回数]
const { G, fight, trip, robo, med } = require('./sim'), N = +process.argv[2] || 200;
const FIT = { 1: ['53351', '65324'], 2: ['31143', '14423'], 3: ['63601', '55361'], 4: ['24142', '31112'], 5: ['41455', '14454'], 6: ['24462', '14542'] }; // 相性に合わせた組み合わせの例
const row = (label, items, st, o) => { let w = 0; const t = [], ar = [0, 0, 0, 0]; for (let i = 0; i < N; i++) { const r = trip(items, st, o); if (r.win) { w++; t.push(r.t + r.c * .6 + 12.5 * r.n); } else ar[r.area]++; } console.log(`${String(Math.round(w / N * 100)).padStart(4)}%  ${(med(t) / 60 || 0).toFixed(1)}分  負けた所 ${ar.map(x => Math.round(x / N * 100)).join('/')}  ${label}`); };
for (let st = 1; st <= G.LAST_STAGE; st++) {
  const p = st - 1, lv = 3 * p + 1, t = st > 2 ? 1 : 0, n = Math.min(5, p); console.log(`\nステージ${st}　${G.STAGES[st].name}（勝率・実時間・どのエリアで負けたか）`);
  G.ROBO.lv = Math.max(1, lv); row(`着いた直後 Lv${lv}　${'ブリキ'}一式 ${n}回調整`, robo('00000', 0, n), st); if (p) row(`着いた直後 Lv${lv}　前のシリーズ一式 ${t}凸 ${n}回調整`, robo(String(p).repeat(5), t, n), st);
  for (const f of FIT[st]) if ([...f].every(c => +c <= Math.max(1, p))) row(`着いた直後 Lv${lv}　相性に合わせた ${f}`, robo(f, t, n), st);
  G.ROBO.lv = lv + 2; row(`少し周回 Lv${lv + 2}　このシリーズ一式 0凸 2回調整`, robo(String(st).repeat(5), 0, 2), st); G.ROBO.lv = lv + 3; row(`よく周回 Lv${lv + 3}　前のシリーズ一式 2凸 5回調整`, robo(String(Math.max(p, 1)).repeat(5), 2, 5), st);
}
if (process.argv[3] !== 'main') {
  const B = [['一式5 1凸3回 Lv18', '55555', 1, 3, 0, 18], ['一式4 2凸5回 Lv22', '44444', 2, 5, 0, 22], ['いろいろ 2凸6回 Lv26', '24432', 2, 6, 0, 26], ['改 いろいろ 3凸8回 Lv32', '24432', 3, 8, 1, 32], ['改 5凸10回 Lv40', '24432', 5, 10, 1, 40]];
  console.log('\nハード（通しの勝率 H1〜H5）'); for (const [n, s, t, l, k, lv] of B) { G.ROBO.lv = lv; console.log([1, 2, 3, 4, 5].map(st => { let w = 0; for (let i = 0; i < N / 2; i++) if (trip(robo(s, t, l, k), st, { hard: true }).win) w++; return String(Math.round(w / N * 200)).padStart(4) + '%'; }).join(' '), n); }
  console.log('\n塔（登れた階：下位1割 / 真ん中 / 上位1割）'); for (const [n, s, t, l, k, lv] of B) { G.ROBO.lv = lv; const r = []; for (let i = 0; i < N / 4; i++) { const run = G.newRun(); for (;;) { const b = new G.Battle(robo(s, t, l, k), { stage: run.st, def: G.towerDef(run), keep: run, up: run.up }); if (!fight(b).win) { r.push(G.floorsOf(run) + b.wave); break; } G.passRun(run, b); G.HELPS[G.rollHelps(run)[0]].go(run); } } console.log([.1, .5, .9].map(q => String(med(r, q)).padStart(3)).join(' / '), n); }
}
