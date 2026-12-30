// ロボLv。UI と BOT が、いまのLvをここに入れて使う
const ROBO = { lv: 1, ms: null }, lvMul = (lv = ROBO.lv) => (1 + LEVEL.up * (Math.min(lv, LEVEL.bend) - 1)) * LEVEL.late ** Math.max(0, lv - LEVEL.bend);
const lvAim = (st, hard) => { if (hard) return st <= CHAPTER1 ? 3 * (CHAPTER1 + 1 + st) + 1 : lvAim(CHAPTERS[chapterOf(st)].to) + 3 * ((st - 1) % 5 + 1); let n = 1; for (let i = 1; i <= st; i++) n += CHAPTERS[chapterOf(i)].lv; return n; };  // そのステージを終えるころのLvの目安
// 目安より上がりすぎると、もらえる経験値が減る。戻り値は上がったLvの数
function addXp(save, n, st, hard) { const over = (save.rl || 1) - lvAim(st, hard), g = Math.round(n * (hard ? 1 : CHAPTERS[chapterOf(st)].xp || 1) * (over <= 0 ? 1 : Math.max(.05, LEVEL.soft ** over))), a = save.rl || 1; save.rl = a; save.xp = (save.xp || 0) + g; while (save.rl < LEVEL.max && save.xp >= LEVEL.need) { save.xp -= LEVEL.need; save.rl++; } if (save.rl >= LEVEL.max) save.xp = 0; ROBO.lv = save.rl; return { got: g, up: save.rl - a }; }
// ---- 熟練。セーブの ms は { ジャンル: たまった点 }。ROBO.ms に入れたものが、戦いとガレージの数字に効く（練習場・ためし乗りの間は null）
const msNeed = lv => Math.round(MASTER.first * MASTER.up ** (lv - 1) / 5) * 5;   // Lv lv から次までの点
const MS_AT = Array.from({ length: MASTER.max }, (_, i) => { let n = 0; for (let k = 1; k <= i; k++) n += msNeed(k); return n; });   // そのLvになる点
const msLv = n => { let lv = 1; while (lv < MASTER.max && (n || 0) >= MS_AT[lv]) lv++; return lv; }, msRate = lv => (lv - 1) * MASTER.step + (lv >= MASTER.max ? MASTER.last - MASTER.step : 0);
const msOf = k => ROBO.ms ? msRate(msLv(ROBO.ms[k])) : 0, msMax = k => !!ROBO.ms && msLv(ROBO.ms[k]) >= MASTER.max, msKey = p => p.slot === 'head' ? 'スキル' : p.slot === 'body' ? '必殺' : p.type;
const msBar = n => { const lv = msLv(n); return lv >= MASTER.max ? 1 : (n - MS_AT[lv - 1]) / msNeed(lv); };
// 前からのセーブは、クリアしたステージ5つごとに1Lvぶん進めておく
function ensureMs(s) { if (!s.ms || typeof s.ms !== 'object') { const lv = Math.min(6, 1 + Math.floor((s.cleared || 0) / 5)); s.ms = Object.fromEntries(MASTER.kinds.map(k => [k, MS_AT[lv - 1]])); } for (const k of MASTER.kinds) s.ms[k] = Math.max(0, Math.min(MS_AT[MASTER.max - 1], Math.floor(+s.ms[k]) || 0)); return s; }
// 戦いのあとに呼ぶ。勝っても負けても同じだけ伸びる。戻り値は、伸びたジャンル
function addMs(save, B) {
  const out = []; if (!B || !save.ms) return out; for (const k of MASTER.kinds) { const n = Math.min(MASTER.cap, B.use[k] || 0), a = save.ms[k]; if (!n) continue; const b = save.ms[k] = Math.min(MS_AT[MASTER.max - 1], a + n); out.push({ k, a, b, up: msLv(b) - msLv(a) }); } B.use = {}; return out;
}
const stars = t => '★'.repeat(t) + '☆'.repeat(5 - t);   // 重ねた段階（0〜5）の表示
// パーツ1個ずつの計算。個体 = { u:番号, p:パーツID, q:クセ, k:改なら1, r:改の2つめのクセ, t:★, f:次の★までに重ねた数, n:{ 項目:伸ばした回数 }, l:鍵, w:新しい }
const mul = t => 1 + TOTSU_UP * t;
const quirksOf = slot => Object.keys(QUIRKS).filter(q => QUIRKS[q].at.includes(slot));
const quirkMod = (q, slot) => QUIRKS[q][slot] || QUIRKS[q].m;
const rollQuirk = (slot, rng = Math.random) => { const a = quirksOf(slot); return a[Math.floor(rng() * a.length)]; };
const rollKai = (slot, rng = Math.random) => { const a = quirksOf(slot).filter(q => q !== 'plain'), i = Math.floor(rng() * a.length), j = (i + 1 + Math.floor(rng() * (a.length - 1))) % a.length; return [a[i], a[j]]; };
const quirkList = it => [it.q || 'plain', it.r].filter(Boolean), quirkName = it => quirkList(it).map(q => QUIRKS[q].name).join('・');
// 1個についているクセの合計
function modOf(it) { const m = {}, slot = PARTS[it.p].slot; for (const q of quirkList(it)) { const o = quirkMod(q, slot); for (const k in o) m[k] = +((m[k] || 0) + o[k]).toFixed(3); } return m; }
const tuneLv = it => Object.values(it.n || {}).reduce((a, b) => a + b, 0);
const tuneMax = it => (it.t || 0) >= 5 ? TUNE_TOP : TUNE_BASE + (it.t || 0);
// 1個の性能。シリーズ効果はふくまない
function statsOf(it) {
  const p = PARTS[it.p], t = it.t || 0, m = modOf(it), n = it.n || {}, r = {};
  for (const k of SLOT_STATS[p.slot]) {
    const d = STAT[k], base = k === 'eff' || k === 'sp' ? 1 : k === 'aim' ? p.aim * 100 : p[k]; let v = base;
    if (d.mul) { v *= 1 + (m[k] || 0) + (n[k] || 0) * d.tune; if (k === 'power' || k === 'hp') v *= mul(t) * lvMul(); if (k === 'power' || k === 'eff' || k === 'sp') v *= 1 + msOf(msKey(p)); if (k === 'eff') v *= it.k ? 1.15 : 1; if (k === 'load') v *= 1 + .06 * t; }
    else v += (m[k] || 0) + (n[k] || 0) * d.tune;
    if (t >= TRAIT_AT) { if (k === 'cool') v -= 3; if (k === 'aim' && p.slot === 'armR') v += 10; if (k === 'eva') v += 5; if (k === 'need') v *= .85; }
    if (k === 'cool' && msMax('スキル')) v -= MASTER.cool;
    r[k] = Math.max(d.min || 0, Math.min(d.max || 1e9, v));
  }
  if (p.slot === 'head' || p.slot === 'body') r.power = p.power * mul(t) * lvMul() * (r.eff || r.sp);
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
// パーツの絵の仕上げ。塗装の色と、★のつや（36_shine.js の段階）。コラボのパーツは、絵を変えない
const tintOf = (it, paint = paintTint(it)) => { const lv = isGuest(PARTS[it.p].series) ? 0 : shineLv(it.t); return paint || lv ? (paint || '') + (lv ? '@' + lv : '') : null; };
const canTune = (it, k) => { const d = STAT[k], v = statsOf(it)[k]; return tuneLv(it) < tuneMax(it) && !(d.max && v >= d.max) && !(d.min && v <= d.min); };
// スキルと必殺の「効果」を、分かる言葉で出す
function statText(it, k, v) {
  const p = PARTS[it.p], d = STAT[k];
  if (k === 'wait') return v.toFixed(2) + '秒'; if (k === 'cool') return v.toFixed(1) + '秒';
  if (k === 'eff' || k === 'sp') { if (p.power) return String(Math.round(p.power * mul(it.t || 0) * lvMul() * v)); const x = p.stun || (p.slot === 'head' || p.power === 0 ? p.sec : 0) || p.boost; if (p.gain) return '＋' + Math.round(p.gain * v); return x ? (x * v).toFixed(1) + '秒' : ((p.times || 5) * v).toFixed(1) + '回'; }
  return (k === 'hp' || k === 'load' || k === 'power' ? Math.round(v) : +v.toFixed(1)) + (d.unit || '');
}
// わざ（腕）と特徴（どうたい・きゃくぶ）の、強さと説明
const featDef = p => p.art ? ARTS[p.art] : p.pas ? TRAITS[p.pas] : null, featV = (d, it) => it.k ? d.kv != null ? d.kv : d.v * KAI : d.v;
const hitsOf = it => it.hit || (PARTS[it.p].n || 1) + (it.k && PARTS[it.p].art === 'multi' ? 1 : 0);
function featOf(it) { const p = PARTS[it.p], d = featDef(p); if (!d) return null; const v = featV(d, it); return { name: d.name, text: d.text.replace('{v}', +(d.pc ? v * 100 : v).toFixed(d.v < 3 && !d.pc ? 2 : 1)).replace('{n}', hitsOf(it)) }; }
const statName = (it, k) => (k === 'eff' || k === 'sp') && PARTS[it.p].power ? (k === 'sp' ? '必殺威力' : '威力') : STAT[k].name;
// クセの中身。例：「次まで−8%　威力−5%」
const modText = it => Object.entries(modOf(it)).filter(e => e[1]).map(([k, v]) => `${STAT[k].name}${v > 0 ? '＋' : '−'}${Math.abs(STAT[k].mul ? Math.round(v * 100) : v)}${STAT[k].mul || STAT[k].unit === '%' ? '%' : ''}`).join('　') || '目立つ特徴はない';
const canGrow = it => tuneLv(it) < tuneMax(it);
