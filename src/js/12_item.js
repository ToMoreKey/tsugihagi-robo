// パーツ1個ずつの計算。個体 = { u:番号, p:パーツID, q:クセ, k:改なら1, r:改の2つめのクセ, t:凸, f:次の凸までに重ねた数, n:{ 項目:伸ばした回数 }, l:鍵, w:新しい }
const mul = t => 1 + TOTSU_UP * t;
const quirksOf = slot => Object.keys(QUIRKS).filter(q => QUIRKS[q].at.includes(slot));
const quirkMod = (q, slot) => QUIRKS[q][slot] || QUIRKS[q].m;
const rollQuirk = (slot, rng = Math.random) => { const a = quirksOf(slot); return a[Math.floor(rng() * a.length)]; };
const rollKai = (slot, rng = Math.random) => { const a = quirksOf(slot).filter(q => q !== 'plain'), i = Math.floor(rng() * a.length), j = (i + 1 + Math.floor(rng() * (a.length - 1))) % a.length; return [a[i], a[j]]; };
const quirkList = it => [it.q || 'plain', it.r].filter(Boolean), quirkName = it => quirkList(it).map(q => QUIRKS[q].name).join('・');
// 1個についているクセの合計
function modOf(it) { const m = {}, slot = PARTS[it.p].slot; for (const q of quirkList(it)) { const o = quirkMod(q, slot); for (const k in o) m[k] = +((m[k] || 0) + o[k]).toFixed(3); } return m; }
const rankOf = it => it.k ? KAI.series : PARTS[it.p].series, kaiMul = it => it.k ? SERIES_UP ** (KAI.series - PARTS[it.p].series) : 1; // ネジの費用や基礎の強さに使うシリーズ
const tuneLv = it => Object.values(it.n || {}).reduce((a, b) => a + b, 0);
const tuneMax = it => TUNE_BASE + (it.t || 0);
// 1個の性能。シリーズ効果はふくまない
function statsOf(it) {
  const p = PARTS[it.p], t = it.t || 0, m = modOf(it), n = it.n || {}, r = {};
  for (const k of SLOT_STATS[p.slot]) {
    const d = STAT[k], base = k === 'eff' || k === 'sp' ? 1 : k === 'aim' ? p.aim * 100 : p[k]; let v = base;
    if (d.mul) { v *= 1 + (m[k] || 0) + (n[k] || 0) * d.tune; if (k === 'power' || k === 'hp') v *= mul(t) * kaiMul(it); if (it.k && KAI[k]) v *= KAI[k]; if (k === 'load') v *= 1 + .06 * t; }
    else v += (m[k] || 0) + (n[k] || 0) * d.tune;
    if (t >= TRAIT_AT) { if (k === 'cool') v -= 3; if (k === 'aim' && p.slot === 'armR') v += 10; if (k === 'eva') v += 5; if (k === 'need') v *= .85; }
    r[k] = Math.max(d.min || 0, Math.min(d.max || 1e9, v));
  }
  if (p.slot === 'head' || p.slot === 'body') r.power = p.power * mul(t) * kaiMul(it) * (r.eff || r.sp);
  return r;
}
// 積みすぎると遅く、余裕があると少し速い。きゃくぶの重さは数えない
function loadOf(st) { const w = SLOTS.reduce((a, s) => a + (st[s].wt || 0), 0), load = st.legs.load, over = Math.round(w) - Math.round(load);
  return { w, load, k: over > 0 ? Math.max(RULE.overMin, 1 - RULE.overStep * over) : 1 + Math.min(RULE.spareMax, -over * RULE.spareStep) };
}
// いちばん伸ばした項目で、呼び名と色が決まる
function titleOf(it) { let b = null; for (const k of SLOT_STATS[PARTS[it.p].slot]) { const v = (it.n || {})[k] || 0; if (v >= TITLE_AT && (!b || v > it.n[b])) b = k; } return b; }
const partName = it => PARTS[it.p].name + (it.k ? '改' : '');
const nameOf = it => { const k = titleOf(it); return (k ? STAT[k].title + 'の' : '') + partName(it); };
const tintOf = it => { const k = titleOf(it); return k ? STAT[k].col : null; };
const canTune = (it, k) => { const d = STAT[k], v = statsOf(it)[k]; return tuneLv(it) < tuneMax(it) && !(d.max && v >= d.max) && !(d.min && v <= d.min); };
// スキルと必殺の「効果」を、分かる言葉で出す
function statText(it, k, v) {
  const p = PARTS[it.p], d = STAT[k];
  if (k === 'wait') return v.toFixed(2) + '秒'; if (k === 'cool') return v.toFixed(1) + '秒';
  if (k === 'eff' || k === 'sp') { if (p.power) return String(Math.round(p.power * mul(it.t || 0) * kaiMul(it) * v)); const x = p.stun || p.sec || p.boost; return x ? (x * v).toFixed(1) + '秒' : ((p.times || 3) * v).toFixed(1) + '回'; }
  return (k === 'hp' || k === 'load' || k === 'power' ? Math.round(v) : +v.toFixed(1)) + (d.unit || '');
}
const statName = (it, k) => (k === 'eff' || k === 'sp') && PARTS[it.p].power ? (k === 'sp' ? '必殺威力' : '威力') : STAT[k].name;
// クセの中身。例：「次まで−8%　威力−5%」
const modText = it => Object.entries(modOf(it)).filter(e => e[1]).map(([k, v]) => `${STAT[k].name}${v > 0 ? '＋' : '−'}${Math.abs(STAT[k].mul ? Math.round(v * 100) : v)}${STAT[k].mul || STAT[k].unit === '%' ? '%' : ''}`).join('　') || '目立つ特徴はない';
const canGrow = it => tuneLv(it) < tuneMax(it);
