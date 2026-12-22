// ハードと塔の敵を組み立てる（描画なし。BOTも使う）
const keyOf = (st, hard) => hard ? 'h' + st : st;                  // 撃破数などを数える名前
const KEYS = [...Object.keys(STAGES).map(Number), ...Object.keys(HARD).map(k => 'h' + k)], stOf = key => +String(key).replace('h', ''), isHard = key => String(key)[0] === 'h';
function hardDef(st, f = 1, move = true) {
  const d = STAGES[st], h = HARD[st], R = v => Math.round(v * f);
  return { ...d, rage: move, waves: ROUTES.gate.waves, screws: h.screws, boss: { ...d.boss, core: R(h.core), part: R(h.part), atk: R(h.atk), move: move ? h.move : null }, mob: { ...d.mob, hp: R(h.mobHp), atk: R(h.mobAtk) } };
}
const extraOpen = save => save.cleared >= CHAPTER1;                 // ハードと塔が開いているか（1章クリア）
// ---- エリア。trip = { st, hard, a:いまのエリア（0〜AREAS-1、AREAS ならボス前）, route:いまの道, opts:選べる道, hp:{部位:割合}, sp:割合 }
const stageDef = (st, hard) => hard ? hardDef(st) : STAGES[st];
const newTrip = (st, hard) => ({ st, hard: !!hard, a: 0, route: 'gate', hp: Object.fromEntries(SLOTS.map(s => [s, 1])), sp: 0 });
function areaDef(trip) {
  const d = stageDef(trip.st, trip.hard); if (trip.a >= AREAS) return { ...d, waves: [] };
  const r = ROUTES[trip.route], R = Math.round, k = r.elite || 1, m = { ...d.mob, hp: R(d.mob.hp * k), atk: R(d.mob.atk * k) };
  return { ...d, mob: m, waves: r.mid ? [...r.waves, 1] : r.waves, end: true, mid: r.mid ? { ...m, ...MID, name: '親分' + m.name, hp: R(m.hp * MID.hp), atk: R(m.atk * MID.atk), big: '大あばれ' } : null };
}
// 道を2つ出す。1つは近道か倉庫、もう1つは宝箱か資材。同じ道は続かない
function rollRoutes(last, rng = Math.random) { const pick = a => { const b = a.filter(k => k !== last); return b[Math.floor(rng() * b.length)]; }; const x = pick(['near', 'near', 'vault']), y = pick(['nest', 'nest', 'yard']); return [x, y]; }
function passArea(trip, B, rng = Math.random) { for (const s of SLOTS) trip.hp[s] = B.hp[s] / B.max[s]; trip.sp = B.sp / B.spNeed; trip.a++; if (trip.a < AREAS) { trip.opts = rollRoutes(trip.route, rng); trip.route = null; } else { trip.opts = null; trip.route = 'boss'; } return trip; }
const XP = { area: 34, boss: 95, direct: 45, lose: .4, tower: 40 };   // 経験値。LEVEL.need たまるとLvが1上がる
// ---- 塔。run = { b:終えた区切りの数, st:次の区切りの舞台, hp:{部位:割合}, sp:割合, up:{ atk, cut, spd }, screws }
const nextTheme = (now, rng) => { const a = [1, 2, 3, 4, 5].filter(s => s !== now); return a[Math.floor(rng() * a.length)]; };
const newRun = (rng = Math.random) => ({ b: 0, st: nextTheme(0, rng), hp: Object.fromEntries(SLOTS.map(s => [s, 1])), sp: 0, up: { atk: 1, cut: 1, spd: 1 }, screws: 0 });
const towerDef = run => ({ ...hardDef(run.st, TOWER.base * TOWER.up ** run.b, run.b >= TOWER.moveFrom), waves: TOWER.waves });
// 区切りを終えた。残りの耐久を持ちこす
function passRun(run, B, rng = Math.random) {
  run.mats = run.mats || {}; run.mats[run.st] = (run.mats[run.st] || 0) + MAT_GAIN.tower; run.rr = 0;
  for (const s of SLOTS) run.hp[s] = B.hp[s] / B.max[s]; run.sp = B.sp / B.spNeed; run.screws += Math.round(TOWER.screws * TOWER.screwUp ** run.b); run.b++; run.st = nextTheme(run.st, rng); return run; }
function rollHelps(run, rng = Math.random, n = 3) {
  const ids = Object.keys(HELPS).filter(k => HELPS[k].ok(run)), out = [], take = a => { const k = a[Math.floor(rng() * a.length)]; if (k && !out.includes(k)) out.push(k); };
  take(ids.filter(k => k === 'heal' || k === 'fix')); n = Math.min(n, ids.length); while (out.length < n) take(ids.filter(k => !out.includes(k))); return out;
}
const floorsOf = run => run.b * TOWER.step, kaiOf = floors => Math.floor(floors / TOWER.kaiEvery);
