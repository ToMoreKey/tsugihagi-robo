// ハードと塔の敵を組み立てる（描画なし。BOTも使う）
const keyOf = (st, hard) => hard ? 'h' + st : st;                  // 撃破数などを数える名前
const KEYS = [1, 2, 3, 4, 5, 'h1', 'h2', 'h3', 'h4', 'h5'], stOf = key => +String(key).replace('h', ''), isHard = key => String(key)[0] === 'h';
function hardDef(st, f = 1, move = true) {
  const d = STAGES[st], h = HARD[st], R = v => Math.round(v * f);
  return { ...d, screws: h.screws, boss: { ...d.boss, core: R(h.core), part: R(h.part), atk: R(h.atk), move: move ? h.move : null }, mob: { ...d.mob, hp: R(h.mobHp), atk: R(h.mobAtk) } };
}
const extraOpen = save => save.cleared >= LAST_STAGE;               // ハードと塔が開いているか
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
