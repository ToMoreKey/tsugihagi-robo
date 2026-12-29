// 熟練の計算の確認:  node tools/test_master.js
const { G, robo, fight } = require('./sim'), A = require('assert'), near = (a, b, t) => A(Math.abs(a - b) < 1e-6 * Math.max(1, Math.abs(b)), `${t}: ${a} / ${b}`);
const full = Object.fromEntries(G.MASTER.kinds.map(k => [k, G.MS_AT[9]])), it = robo([0, 0, 0, 0, 0]); G.ROBO.lv = 20;
const stat = ms => { G.ROBO.ms = ms; const r = Object.fromEntries(G.SLOTS.map(s => [s, G.statsOf(it[s])])); G.ROBO.ms = null; return r; }, a = stat(null), b = stat(full), one = stat(G.ensureMs({ cleared: 0 }).ms);
for (const s of ['armR', 'armL', 'body', 'head']) { near(b[s].power, a[s].power * 1.1, s + 'の威力'); near(one[s].power, a[s].power, 'Lv1では変わらない'); } near(b.head.eff, a.head.eff * 1.1, 'スキルの効果'); near(b.head.cool, a.head.cool - 1, '再使用'); near(b.legs.spd, a.legs.spd, 'きゃくぶ'); for (const s of G.SLOTS) near(b[s].hp, a[s].hp, '耐久');
G.ROBO.ms = { ...full, 格闘: 0 }; near(G.statsOf(it.armR).power, G.PARTS[it.armR.p].type === '格闘' ? a.armR.power : a.armR.power * 1.1, 'ほかのジャンルは効かない'); G.ROBO.ms = full; { const q = new G.Battle(it, { stage: 1, def: { ...G.STAGES[1], waves: [] } }); near(q.guardK(), .3 * .9, 'ガード'); } G.ROBO.ms = null;
// Lvは、点がふえると下がらない。上限で止まる
A.equal(G.msLv(0), 1); A.equal(G.msLv(G.MS_AT[9]), 10); A.equal(G.msLv(1e9), 10); for (let i = 1; i < 10; i++) { A(G.MS_AT[i] > G.MS_AT[i - 1]); A.equal(G.msLv(G.MS_AT[i]), i + 1); A.equal(G.msLv(G.MS_AT[i] - 1), i); }
// 前からのセーブ
for (const [c, lv] of [[0, 1], [4, 1], [5, 2], [20, 5], [25, 6]]) A.equal(G.msLv(G.ensureMs({ cleared: c }).ms.格闘), lv); { const s = G.ensureMs({ cleared: 25, ms: { 格闘: 7, 射撃: -3, ビーム: 'x', 必殺: 1e9 } }); A.equal(s.ms.格闘, 7); A.equal(s.ms.射撃, 0); A.equal(s.ms.ビーム, 0); A.equal(s.ms.必殺, G.MS_AT[9]); A.equal(s.ms.ガード, 0); }
// 1戦の点：上限をこえない。2度は入らない
for (let i = 0; i < 40; i++) { const s = G.ensureMs({ cleared: 0 }), q = new G.Battle(it, { stage: 1 + i % 5, def: { ...G.STAGES[1 + i % 5], waves: i % 2 ? [] : [2], end: !(i % 2) } }); fight(q); A(Object.keys(q.use).every(k => G.MASTER.kinds.includes(k)), Object.keys(q.use).join()); const r = G.addMs(s, q); A(r.length > 0); for (const x of r) A(x.b - x.a > 0 && x.b - x.a <= G.MASTER.cap); A.equal(G.addMs(s, q).length, 0); }
console.log('OK 熟練', G.MS_AT.join(' '));
