// ログインボーナスときょうの目標の計算（描画なし）。日付は端末の時刻で見る
//   日付は「前に受け取った日より進んだとき」だけ動く。戻しても、もう1度もらえない。時差をまたいで日付が戻ったときも同じ
const LOGIN = { gold: [2, 2, 3, 2, 3, 3, 8], extra: ['screws', 'mats', 'screws', 'mats', 'screws', 'mats', 'part'], mats: 3 };
const newDaily = () => ({ last: '', n: 0, day: '', goals: [], re: '', week: '', eq: null }), dailyOf = save => save.daily || (save.daily = newDaily());
const dayGap = (a, b) => Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / 864e5);
// 7日で1周。休んでも続きの日から始まる。受け取るものがなければ null
function takeLogin(save, day = dayKey(), rng = Math.random) {
  const d = dailyOf(save); if (!hutOpen(save) || day <= d.last) return null; const gap = d.last ? dayGap(d.last, day) : 0; d.n = d.n % 7 + 1; d.last = day;
  const i = d.n - 1, gold = LOGIN.gold[i], x = LOGIN.extra[i], st = Math.max(1, save.cleared), out = { n: d.n, gold, gap, x }; save.gold = (save.gold || 0) + gold;
  if (x === 'screws') { out.v = STAGES[st].screws; save.screws += out.v; } else if (x === 'mats') { out.v = matText(st, LOGIN.mats); addMats(save, st, LOGIN.mats); } else out.part = gainPart(save, stagePart(save, rng), rng); return out;
}
// ---- きょうの目標。1つにつき金のネジ1個。ok=いま出してよいか
const GOALS = {
  boss: { text: 'ボスに2回勝つ', n: 2 }, brk: { text: 'ボスの部位を3つ壊す', n: 3 }, tower: { text: '塔を5階のぼる', n: 5, ok: s => extraOpen(s) }, tune: { text: '調整を1回する', n: 1 }, fuse: { text: 'パーツを1回重ねる', n: 1, ok: s => s.items.some(x => x.t < 5 && mateOf(s, x).length) },
  swap: { text: '装備を3か所以上変えて、ボスに1回勝つ', n: 1, ok: s => SLOTS.filter(k => s.items.some(x => PARTS[x.p].slot === k && x.u !== s.equip[k])).length >= 3 }, area: { text: 'エリアを3つ突破する', n: 3 }, junk: { text: 'ガラクタガチャを1回まわす', n: 1 }, week: { text: '曜日のロボに1回勝つ', n: 1, ok: s => weekOpen(s) },
};
// not=出さないもの、old=できれば出さないもの（前の日の目標）。はじめのうちは出せる種類が少ないので、足りないときだけ old からも選ぶ
const goalPool = (save, not, old = [], n = 1) => { const a = Object.keys(GOALS).filter(k => !not.includes(k) && (!GOALS[k].ok || GOALS[k].ok(save))), b = a.filter(k => !old.includes(k)); return b.length >= n ? b : [...b, ...a.filter(k => old.includes(k)).slice(0, n - b.length)]; };
function ensureDay(save, day = dayKey(), rng = Math.random) {
  const d = dailyOf(save); if (!hutOpen(save) || day <= d.day) return false; const old = d.goals.map(g => g.k), pool = goalPool(save, [], old, 3); d.day = day; d.goals = []; d.eq = SLOTS.map(s => save.equip[s]);
  while (d.goals.length < 3 && pool.length) d.goals.push({ k: pool.splice(Math.floor(rng() * pool.length), 1)[0], v: 0 }); d.old = old; return true;
}
const goalDone = g => g.v >= GOALS[g.k].n;
// 進める。目標を終えたら、その場で金のネジ1個。戻り値は、いま終えた目標
function goalUp(save, k, n = 1) { if (!hutOpen(save) || !save.daily || !(n > 0)) return []; const out = []; for (const g of save.daily.goals) if (g.k === k && !goalDone(g)) { g.v = Math.min(GOALS[k].n, g.v + n); if (goalDone(g)) { save.gold = (save.gold || 0) + 1; out.push(g); } } return out; }
const swapped = save => save.daily && save.daily.eq ? SLOTS.filter((s, i) => save.equip[s] !== save.daily.eq[i]).length : 0;   // きょう最初に見たときから、変えた部位の数
// 1日1回だけ、終わっていない1つを引き直せる
const canReroll = save => { const d = dailyOf(save); return d.re !== d.day && !!d.day; };
function rerollGoal(save, i, rng = Math.random) { const d = dailyOf(save), g = d.goals[i]; if (!g || goalDone(g) || !canReroll(save)) return false; const a = goalPool(save, d.goals.map(q => q.k), d.old); if (!a.length) return false; d.goals[i] = { k: a[Math.floor(rng() * a.length)], v: 0 }; d.re = d.day; return true; }
// ---- 曜日のロボに、その日はじめて勝ったとき。金のネジ2個
const WEEK_GOLD = 2;
function weekGold(save, day = dayKey()) { const d = dailyOf(save); if (!hutOpen(save) || day <= d.week) return 0; d.week = day; save.gold = (save.gold || 0) + WEEK_GOLD; return WEEK_GOLD; }
function cleanDaily(raw) {
  const o = newDaily(), r = raw && typeof raw === 'object' ? raw : {}; o.last = cleanDay(r.last); o.n = cleanInt(r.n, 0, 7); o.day = cleanDay(r.day); o.re = cleanDay(r.re); o.week = cleanDay(r.week);
  for (const g of (Array.isArray(r.goals) ? r.goals : []).slice(0, 3)) if (g && Object.prototype.hasOwnProperty.call(GOALS, g.k) && !o.goals.some(q => q.k === g.k)) o.goals.push({ k: g.k, v: cleanInt(g.v, 0, GOALS[g.k].n) }); o.old = (Array.isArray(r.old) ? r.old : []).filter(k => Object.prototype.hasOwnProperty.call(GOALS, k)).slice(0, 3); return o;
}
