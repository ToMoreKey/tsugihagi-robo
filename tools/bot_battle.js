// ステージの勝率を測る:  node tools/bot_battle.js [回数]
const { G, fight, trip, robo, med } = require('./sim'), N = +process.argv[2] || 200;
const FIT = { 1: ['53351', '65324'], 2: ['31143', '14423'], 3: ['63601', '55361'], 4: ['24142', '31112'], 5: ['41455', '14454'], 6: ['24462', '14542'] };
const GEAR = { 1: [0, 3], 2: [1, 5], 3: [2, 6], 4: [3, 8], 5: [4, 9] }, S = G.SLOTS, R = n => Math.floor(Math.random() * n), mix = (st, t, l) => Object.fromEntries(S.map(s => { const x = G.bossSer(R(st)); return [s, robo([x, x, x, x, x], t, l)[s]]; })); // 相性に合わせた組み合わせの例
const one = (x, t, l, k) => robo(Array(5).fill(G.bossSer(x)), t, l, k);
const row = (label, items, st, o) => { let w = 0; const t = [], ar = [0, 0, 0, 0, 0, 0]; for (let i = 0; i < N; i++) { const r = trip(items, st, o); if (r.win) { w++; t.push(r.t + r.c * .6 + 12.5 * r.n); } else ar[r.area]++; } console.log(`${String(Math.round(w / N * 100)).padStart(4)}%  ${(med(t) / 60 || 0).toFixed(1)}分  負けた所 ${ar.map(x => Math.round(x / N * 100)).join('/')}  ${label}`); };
const FROM = +(process.env.FROM || 1);   // FROM=21 で、5章だけを測る
for (let st = FROM; st <= G.LAST_STAGE; st++) {
  const p = st - 1, lv = G.lvAim(p), [t, n] = GEAR[G.chapterOf(st)], up = G.lvAim(st); console.log(`\nステージ${st}　${G.STAGES[st].name}（勝率・実時間・どのエリアで負けたか）`);
  G.ROBO.lv = Math.max(1, lv); row(`着いた直後 Lv${lv}　${'ブリキ'}一式 ${n}回調整`, one(0, 0, n), st); if (p) row(`着いた直後 Lv${lv}　前のシリーズ一式 ★${t} ${n}回調整`, one(p, t, n), st);
  for (const f of FIT[st] || []) if ([...f].every(c => +c <= Math.max(1, p))) row(`着いた直後 Lv${lv}　相性に合わせた ${f}`, robo(f, t, n), st);
  G.ROBO.lv = up - 1; row(`少し周回 Lv${up - 1}　このシリーズ一式 ★${t} ${n}回調整`, one(st, t, n), st); G.ROBO.lv = up; row(`よく周回 Lv${up}　前のシリーズ一式 ★${t + 1} ${n + 1}回調整`, one(Math.max(p, 1), t + 1, n + 1), st);
  { let w = 0; for (let i = 0; i < N; i++) if (trip(mix(st, t, n), st).win) w++; console.log(`${String(Math.round(w / N * 100)).padStart(4)}%  よく周回 Lv${up}　てきとうに混ぜた装備（相性を考えない）`); }
}
if (process.argv[3] !== 'main') {
  const B = [['一式5 ★1 3回 Lv18', '55555', 1, 3, 0, 18], ['一式4 ★2 5回 Lv22', '44444', 2, 5, 0, 22], ['いろいろ ★2 6回 Lv26', '24432', 2, 6, 0, 26], ['改 いろいろ ★3 8回 Lv32', '24432', 3, 8, 1, 32], ['改 ★5 10回 Lv40', '24432', 5, 10, 1, 40]];
  console.log('\nハード（通しの勝率 H1〜H5）'); for (const [n, s, t, l, k, lv] of B) { G.ROBO.lv = lv; console.log([1, 2, 3, 4, 5].map(st => { let w = 0; for (let i = 0; i < N / 2; i++) if (trip(robo(s, t, l, k), st, { hard: true }).win) w++; return String(Math.round(w / N * 200)).padStart(4) + '%'; }).join(' '), n); }
  console.log('\nハード 2〜4章（章の最後のシリーズをまぜた改 ★3・調整8回、目安のLv）'); for (let st = 6; st <= G.LAST_STAGE; st++) { G.ROBO.lv = G.lvAim(st, true); let w = 0; for (let i = 0; i < N / 2; i++) { const it = mix(G.CHAPTERS[G.chapterOf(st)].to + 1, 3, 8); for (const s of S) if (G.PARTS[it[s].p].series) it[s].k = 1; if (trip(it, st, { hard: true }).win) w++; } console.log(` H${st} Lv${G.ROBO.lv} ${Math.round(w / N * 200)}%`); }
  console.log('\n塔（登れた階：下位1割 / 真ん中 / 上位1割）'); for (const [n, s, t, l, k, lv] of B) { G.ROBO.lv = lv; const r = []; for (let i = 0; i < N / 4; i++) { const run = G.newRun(); for (;;) { const b = new G.Battle(robo(s, t, l, k), { stage: run.st, def: G.towerDef(run), keep: run, up: run.up }); if (!fight(b).win) { r.push(G.floorsOf(run) + b.wave); break; } G.passRun(run, b); G.HELPS[G.rollHelps(run)[0]].go(run); } } console.log([.1, .5, .9].map(q => String(med(r, q)).padStart(3)).join(' / '), n); }
}
