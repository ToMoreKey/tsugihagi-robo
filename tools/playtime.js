// クリアまでの時間を見積もる:  node tools/playtime.js [人数]
//   はじめから通して遊ぶ人をまねる。ガチャは、おためしの1回と、クリアでもらえる金のネジの分だけを回す（ログインボーナスと目標は数えない）。1戦の実時間は、画面で計った式「ゲージの時間＋1行動1秒＋演出12.5秒」に、考える時間と画面の操作を足す
const { G, trip, fight, med } = require('./sim'), S5 = G.SLOTS, N = +process.argv[2] || 40;
const fresh = () => G.ensureTown({ v: 3, screws: 0, nid: 5, rl: 1, xp: 0, items: S5.map((s, i) => ({ u: i + 1, p: s + '_00', q: 'plain', t: 0, f: 0, n: {} })), equip: Object.fromEntries(S5.map((s, i) => [s, i + 1])), book: {}, kai: {}, kills: {}, picked: {}, cleared: 0 });
const worn = (S, s) => S.items.find(x => x.u === S.equip[s]), gearOf = S => Object.fromEntries(S5.map(s => [s, worn(S, s)]));
const WANT = { head: ['cool', 'eff', 'hp'], armR: ['power', 'wait', 'power'], armL: ['power', 'wait', 'aim'], body: ['hp', 'def', 'sp'], legs: ['spd', 'hp', 'eva'] };
// 相性と育ち具合で選ぶ。パーツの種類には好みがある（人によって違う）
function score(x, st, hard, taste) { const p = G.PARTS[x.p], a = G.statsOf(x), d = G.stageDef(st, hard), g = (1 + .12 * x.t) * (1 + .035 * G.tuneLv(x)) * taste[x.p]; if (p.type) return g * (p.art === 'sure' ? Math.max(1, G.AFF[p.type][d.boss.armor]) : G.AFF[p.type][d.boss.armor]); if (p.armor) return g / (1 + (G.AFF[d.boss.type][p.armor] - 1) * .5); return p.land ? g * G.TERRAIN_UP[p.land[d.land]] : g; }
function gear(S, st, hard) {
  for (const s of S5) { const by = {}; for (const x of S.items) if (G.PARTS[x.p].slot === s && G.PARTS[x.p].series) (by[x.p + (x.k || '')] = by[x.p + (x.k || '')] || []).push(x);
    for (const k in by) { const b = by[k].sort((a, q) => q.t - a.t || G.tuneLv(q) - G.tuneLv(a))[0]; if (b.t < 5) { const m = []; for (const y of G.mateOf(S, b).filter(G.isRaw)) { if (G.fusePreview(b, m).t >= 5) break; m.push(y); } if (m.length) G.fuse(S, b, m); } }
    S.equip[s] = S.items.filter(x => G.PARTS[x.p].slot === s).sort((a, b) => score(b, st, hard, S.taste) - score(a, st, hard, S.taste))[0].u; }
  for (let i = 0; i < 80; i++) { const x = ['armR', 'body', 'armL', 'legs', 'head'].map(s => worn(S, s)).filter(x => G.tuneLv(x) < G.tuneMax(x)).sort((a, b) => G.tuneLv(a) - G.tuneLv(b))[0]; if (!x) break; const w = WANT[G.PARTS[x.p].slot], k = [w[G.tuneLv(x) % 3], ...w, 'hp'].find(q => G.canTune(x, q)); if (!G.tune(S, x, k)) break; }
  for (const k in G.TOWN) while (G.buildOk(S, k)) G.build(S, k, 1);
}
function reward(S, st, hard, b, d) { const k = G.keyOf(st, hard), def = G.stageDef(st, hard); S.screws += Math.round(def.screws * (d ? G.DIRECT_SCREW : 1)); S.kills[k] = G.killsOf(S, k) + 1; if (!hard) S.cleared = Math.max(S.cleared, st); if (G.freeDue(S)) G.pullFree(S); G.claimGold(S, 0); if ((S.gold || 0) >= G.GACHA.one) G.pullGold(S, Math.floor(S.gold / G.GACHA.one)); G.addMats(S, st, G.matGain(hard, d)); for (const id of G.rollDrops(b.broken(), st)) G.gainPart(S, id, Math.random, hard); if (!d && S.kills[k] > G.DIRECT_AFTER) for (let i = 0; i < G.ROAD.pick; i++) G.gainPart(S, G.lootSlots(b.broken())[0] + '_0' + st, Math.random, hard); while (G.picksOwed(S, k) > 0) { S.picked[k] = (S.picked[k] || 0) + 1; G.gainPart(S, S5[S.runs % 5] + '_0' + st, Math.random, hard); } }
function go(S, st, P, hard) {
  G.ROBO.lv = S.rl; G.ensureMs(S); G.ROBO.ms = process.env.NOMS ? null : S.ms; gear(S, st, hard); S.runs++; const def = G.stageDef(st, hard);
  const r = trip(gearOf(S), st, { hard, onFight: b => { for (const k in b.use) S.used[k] = (S.used[k] || 0) + Math.min(G.MASTER.cap, b.use[k]); S.fights++; G.addMs(S, b); }, onArea: (route, a) => { const q = G.ROUTES[route]; G.addXp(S, G.XP.area * (q.xp || 1), st, hard); S.screws += Math.round(def.screws * (G.AREA_SCREWS + (q.screws || 0) + (S.cleared >= G.ROAD.from ? G.ROAD.gold * G.ROAD.gscrew : 0))); if (q.ore) G.addMats(S, st, q.ore); if (q.chest) G.gainPart(S, S5[Math.floor(Math.random() * 5)] + '_0' + st, Math.random, hard); } });
  S.T += (r.t + r.c * 1 + 12.5 * r.n) / P.speed + r.c * P.think + (r.n - 1) * P.area + P.menu;
  if (r.win) { G.addXp(S, G.XP.boss, st, hard); reward(S, st, hard, r.b); } else { S.lost++; G.addXp(S, G.XP.boss * G.XP.lose * (r.area >= G.areasOf(st) ? 1 - r.left : 0), st, hard); S.screws += Math.round(def.screws * .5 * (r.area >= G.areasOf(st) ? 1 : 0)); } return r.win;
}
const TYPES = { '急ぐ人（×2速・ほぼAUTO）': { speed: 2, think: .1, area: 3, menu: 15, min: 1 }, 'ふつうの人（×1速・手で選ぶ）': { speed: 1, think: 1.5, area: 7, menu: 45, min: 1 }, 'じっくりの人（各ボス5回以上）': { speed: 1, think: 2, area: 9, menu: 60, min: 5 } };
const h = s => (s / 3600).toFixed(1);
if (require.main === module) for (const n in TYPES) { if (process.env.ONLY && !n.startsWith(process.env.ONLY)) continue;
  const P = TYPES[n], per = Array.from({ length: G.LAST_STAGE }, () => []), tr = per.map(() => []), lv = per.map(() => []), all = [];
  for (let i = 0; i < N; i++) { const S = fresh(); S.T = S.runs = S.lost = S.fights = 0; S.used = {}; const ml = S.ml = []; S.taste = Object.fromEntries(Object.keys(G.PARTS).map(k => [k, .85 + Math.random() * .3])); for (let st = 1; st <= G.LAST_STAGE; st++) { const a = S.T, q = S.runs; while (S.runs - q < 300) if (go(S, st, P) && G.killsOf(S, st) >= P.min) break; per[st - 1].push(S.T - a); tr[st - 1].push(S.runs - q); lv[st - 1].push(S.rl); ml.push(G.MASTER.kinds.map(k => G.msLv(S.ms[k])).join('/')); } all.push(S.T); if (process.env.SHOW && i < 3) console.log('熟練', S.ml.filter((_, k) => [0, 1, 2, 4, 9, 14, 19, 24].includes(k)).join('  '), S.fights + '戦', JSON.stringify(S.used)); }
  console.log(`\n${n}\n  ステージ${G.LAST_STAGE}まで ${[.1, .5, .9].map(q => h(med(all, q))).join(' / ')} 時間（短め/真ん中/長め）\n  ステージごと（分） ${per.map(a => (med(a) / 60).toFixed(0)).join(' ・ ')}　出撃 ${tr.map(a => med(a)).join('・')}　Lv ${lv.map(a => med(a)).join('・')}`);
}
module.exports = { go, fresh, TYPES };
