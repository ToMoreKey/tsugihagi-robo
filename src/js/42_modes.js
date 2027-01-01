// ハードと塔の敵を組み立てる（描画なし。BOTも使う）
const keyOf = (st, hard) => hard ? 'h' + st : st;                  // 撃破数などを数える名前
// 2章からのハードは、ふつうの値から計算する。残り半分で点火し、攻撃が速くなる
for (let st = CHAPTER1 + 1; st <= LAST_STAGE; st++) { const { boss: b, mob: m, screws } = STAGES[st], r = lvMul(lvAim(st, true)) / lvMul(lvAim(st)), R = Math.round; HARD[st] = { core: R(b.core * r * 1.35), part: R(b.part * r * 1.3), atk: R(b.atk * r * 1.12), mobHp: R(m.hp * r * 1.25), mobAtk: R(m.atk * r * 1.1), screws: R(screws * 2.2), move: b.move, fire: b.fire ? b.fire * .9 : .8 }; }
const KEYS = [...Object.keys(STAGES).map(Number), ...Object.keys(HARD).map(k => 'h' + k), ...FIG.map(rivalKey), ...GUEST.map(guestKey), ...(OPEN.week ? WEEK_LIST.map(n => 'w' + n) : [])], ALL_KEYS = [...new Set([...KEYS, ...[21, 22, 23, 24, 25].flatMap(n => [n, 'h' + n]), ...WEEK_LIST.map(n => 'w' + n)])], stOf = key => +String(key).replace(/^[hscw]/, ''), isRival = key => String(key)[0] === 's', isCollab = key => String(key)[0] === 'c', isSp = key => isRival(key) || isCollab(key) || String(key)[0] === 'w', isHard = key => String(key)[0] === 'h';
function hardDef(st, f = 1, move = true) {
  const d = STAGES[st], h = HARD[st], R = v => Math.round(v * f);
  return { ...d, rage: move, waves: ROUTES.gate.waves, screws: h.screws, boss: { ...d.boss, core: R(h.core), part: R(h.part), atk: R(h.atk), ...(h.fire ? { fire: h.fire } : {}), move: move ? h.move : null, two: move ? d.boss.two || null : null }, mob: { ...d.mob, hp: R(h.mobHp), atk: R(h.mobAtk) } };
}
const hardOpen = (save, st) => save.cleared >= CHAPTERS[chapterOf(st)].to; // ハードは、その章をクリアすると開く
const extraOpen = save => save.cleared >= CHAPTER1;                 // ハードと塔が開いているか（1章クリア）
// ---- エリア。trip = { st, hard, a:いまのエリア（0から。areasOf(st) ならボス前）, route:いまの道, opts:選べる道, hp:{部位:割合}, sp:割合 }
const stageDef = (st, hard) => hard ? hardDef(st) : STAGES[st];
const newTrip = (st, hard) => ({ st, hard: !!hard, a: 0, route: 'gate', hp: Object.fromEntries(SLOTS.map(s => [s, 1])), sp: 0 });
function areaDef(trip) {
  const d = stageDef(trip.st, trip.hard); if (trip.a >= areasOf(trip.st)) return { ...d, waves: [] };
  const r = ROUTES[trip.route], R = Math.round, k = r.elite || 1, m = { ...d.mob, hp: R(d.mob.hp * k), atk: R(d.mob.atk * k) };
  if (r.haste) m.interval *= r.haste;
  // 2章からは、同じ章のほかのザコもまざる（強さはこのステージのもの）
  const { from } = CHAPTERS[chapterOf(trip.st)], n = trip.st > CHAPTER1 ? trip.st - from : 0, o = n && from + trip.a % n, m2 = n ? { ...m, name: STAGES[o].mob.name, armor: STAGES[o].mob.armor, type: STAGES[o].mob.type, art: o } : null;
  return { ...d, gold: trip.g >= 0 ? trip.g : -1, mob: m, mob2: m2, mist: r.mist || 0, waves: r.mid ? [...r.waves, ...Array(+r.mid).fill(1)] : r.waves, mids: +r.mid || 0, end: true, mid: r.mid ? { ...m, ...MID, name: '親分' + m.name, hp: R(m.hp * MID.hp), atk: R(m.atk * MID.atk), big: '大あばれ' } : null };
}
// 道を2つ出す。1つは近道か倉庫、もう1つは宝箱か資材。同じ道は続かない
function rollRoutes(last, rng = Math.random, st = 1) { const ch = chapterOf(st); const pick = a => { const b = a.filter(k => k !== last); return b[Math.floor(rng() * b.length)]; }; const x = pick(['near', 'near', 'vault', ...(ch > 2 ? ['mist'] : [])]), y = pick(['nest', 'nest', 'yard', ...(ch > 1 ? ['duel'] : []), ...(ch > 3 ? ['storm'] : [])]); return [x, y]; }
// 金のザコ。エリアに入るときに1回だけ決めて、trip.g に残す（やり直しても変わらない）。g=出る回（0から）、-1=出ない。中ボスの回には出ない
function rollGold(save, trip, rng = Math.random) { if (trip.g == null && trip.a < areasOf(trip.st) && save.cleared >= ROAD.from) trip.g = rng() < ROAD.gold ? Math.floor(rng() * ROUTES[trip.route].waves.length) : -1; return trip.g; }
// 金のザコのいたエリアを越えたとき。{ screws, nut }
function goldPay(save, trip, rng = Math.random) { if (!(trip.g >= 0)) return null; const n = Math.round(stageDef(trip.st, trip.hard).screws * ROAD.gscrew), nut = hutOpen(save) && rng() < ROAD.gnut ? 1 : 0; save.screws += n; if (nut) save.gold = (save.gold || 0) + nut; return { screws: n, nut }; }
// クセのもと。エリアを越えるたびに数え、ROAD.moto 回で1個。もらった数を返す
function motoUp(save, hard) { if (save.cleared < ROAD.from) return 0; const n = (save.moP || 0) + (hard ? ROAD.hard : 1), k = Math.floor(n / ROAD.moto); save.moP = n % ROAD.moto; save.mo = Math.min(ROAD.max, (save.mo || 0) + k); return k; }
const motoLeft = (save, hard) => Math.ceil((ROAD.moto - (save.moP || 0)) / (hard ? ROAD.hard : 1));
// 通しのごほうび。ボスに勝つ前の撃破数で決まる（直行できるボスだけ）。save.road = { p:選べるパーツ, k:改か }
const roadOn = (save, key) => killsOf(save, key) >= DIRECT_AFTER;
function roadTake(save, i, rng = Math.random) { const r = save.road; if (!r || !r.p[i]) return null; delete save.road; return Array.from({ length: ROAD.pick }, () => gainPart(save, r.p[i], rng, !!r.k)); }
function passArea(trip, B, rng = Math.random) { for (const s of SLOTS) trip.hp[s] = B.hp[s] / B.max[s]; trip.sp = B.sp / B.spNeed; trip.a++; delete trip.g; if (trip.a < areasOf(trip.st)) { trip.opts = rollRoutes(trip.route, rng, trip.st); trip.route = null; } else { trip.opts = null; trip.route = 'boss'; } return trip; }
const XP = { area: 34, boss: 95, direct: 45, lose: .4, tower: 40 };   // 経験値。LEVEL.need たまるとLvが1上がる
// ---- 塔。run = { b:終えた区切りの数, st:次の区切りの舞台, hp:{部位:割合}, sp:割合, up:{ atk, cut, spd }, screws }
const nextTheme = (now, rng, top = CHAPTER1) => { const a = Array.from({ length: Math.max(CHAPTER1, top) }, (_, i) => i + 1).filter(s => s !== now); return a[Math.floor(rng() * a.length)]; };
// top=クリアしたステージ（舞台に選ばれる） from=何区切りめから始めるか
const newRun = (rng = Math.random, top = CHAPTER1, from = 0) => ({ b: from, from, top, st: nextTheme(0, rng, top), hp: Object.fromEntries(SLOTS.map(s => [s, 1])), sp: 0, up: { atk: 1, cut: 1, spd: 1 }, screws: 0 });
// 舞台がどこでも、強さは1章のハードの値でそろえる
function towerDef(run) {
  const f = TOWER.base * TOWER.up ** run.b, d = hardDef(run.st, 1, run.b >= TOWER.moveFrom), h = HARD[(run.st - 1) % 5 + 1], R = v => Math.round(v * f);
  return { ...d, boss: { ...d.boss, core: R(h.core), part: R(h.part), atk: R(h.atk) }, mob: { ...d.mob, hp: R(h.mobHp), atk: R(h.mobAtk) }, waves: TOWER.waves };
}
// 区切りを終えた。残りの耐久を持ちこす
function passRun(run, B, rng = Math.random) {
  run.mats = run.mats || {}; run.mats[run.st] = (run.mats[run.st] || 0) + MAT_GAIN.tower; run.rr = 0;
  for (const s of SLOTS) run.hp[s] = B.hp[s] / B.max[s]; run.sp = B.sp / B.spNeed; run.screws += Math.round(TOWER.screws * TOWER.screwUp ** run.b); run.b++; run.st = nextTheme(run.st, rng, run.top); return run; }
function rollHelps(run, rng = Math.random, n = 3) {
  const ids = Object.keys(HELPS).filter(k => HELPS[k].ok(run)), out = [], take = a => { const k = a[Math.floor(rng() * a.length)]; if (k && !out.includes(k)) out.push(k); };
  take(ids.filter(k => k === 'heal' || k === 'fix')); n = Math.min(n, ids.length); while (out.length < n) take(ids.filter(k => !out.includes(k))); return out;
}
const kaiNow = run => kaiOf(floorsOf(run)) - kaiOf((run.from || 0) * TOWER.step), towerFrom = best => Math.floor(best * .6 / 10) * 2; // もらえる改の数、途中から始められる区切り
const floorsOf = run => run.b * TOWER.step, kaiOf = floors => Math.floor(floors / TOWER.kaiEvery);
