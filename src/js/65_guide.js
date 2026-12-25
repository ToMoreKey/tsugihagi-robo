// はじめての人への案内。1度出たものは S.seen に残し、二度と出さない
//   GUIDE：練習場（19_drill.js）の課をとばした人へ、本編の戦闘で出す案内。課を終えた人には出ない
//   allow: 押してよい行動（null なら自由）、hl: 光らせるもの
const GUIDE = {
  arm: { text: 'ゲージがたまると、時間が止まります。\nまずは「みぎうで」で攻撃です！', allow: ['armR'], hl: ['#a-armR'] },
  target: { text: '敵が2体いますね。\n右の敵を押して、狙いを変えてみましょう', allow: [], hl: ['.tg[data-i="1"]'] },
  light: { text: '「ひだりうで」は威力が低いかわりに、\nすぐ次に動けますよ', allow: ['armL'], hl: ['#a-armL'] },
  skill: { text: '「あたま」はスキルです。\n使うと、しばらくお休みになります', allow: null, hl: ['#a-head'] },
  aim: { text: '壊した部位のパーツは、もらいやすいです。\nほしい部位を押して、狙いましょう', allow: [], hl: ['.tg[data-p=armR]', '.tg[data-p=armL]', '.tg[data-p=head]', '.tg[data-p=legs]'] },
  aff: { text: '▲は有利、▼は不利のしるしです。\n敵の守りと、うでの種類で決まります', allow: null, hl: ['#a-armR', '#a-armL'] },
  big: { text: '赤い「大」は、大技です。「ひだりうで」で\n時間を合わせて、直前にガード！', allow: null, hl: ['#a-armL'] },
  guard: { text: '大技が来ます！ いま「ガード」です！', allow: ['guard'], hl: ['#a-guard'] },
  sp: { text: '必殺ゲージが満タンです！\n「どうたい」で大ダメージですよ', allow: null, hl: ['#a-body'] },
};
const seen = id => S.seen.all || S.seen[id];
function guideDone(id) { if (!seen(id)) { S.seen[id] = 1; save(); } }
// ---- ルルの吹き出し。案内と練習場で使う共通の部品
//   hl=光らせる所（セレクタ。あるものだけ） close=「×」を押したとき。無ければ「×」を出さない strict=光っている所だけ押せるとき
//   迷って8秒押さないか、違う所を2回押したら、指の印で押す所を示す。画面を回しても、毎コマ探し直すので消えない
let CO = null; const HAND_AT = 8, HAND_MISS = 2;
function coach(text, hl = [], { close = null, strict = false, face = 'n' } = {}) {
  guideHide(); const g = $('guide'); CO = { hl, strict, t: 0, miss: 0 }; g.textContent = screen === 'home' ? brk(text) : text; g.dataset.at = screen; if (close) g.append(button('とじる', close, 'gx'));
  g.style.backgroundImage = `url("${luluSrc(face)}")`; g.hidden = !text; coachPlace(); coachMark();
}
// 吹き出しを置く所。戦闘・ホーム・ガレージは、いつもの場所（CSS）。そこが光らせる所と重なるときと、ほかの画面では、じゃまにならない所を探す
// 画面を回したときも、layout から呼ばれる
const coBox = e => { const [x, y] = spotOf(e), w = e.offsetWidth / 2, h = e.offsetHeight / 2; return [x - w, y - h, x + w, y + h]; }, coHit = (a, b, m = 0) => Math.min(a[2], b[2]) - Math.max(a[0], b[0]) > -m && Math.min(a[3], b[3]) - Math.max(a[1], b[1]) > -m;
function coachPlace() {
  if (!CO || !$('guide').textContent) return; const g = $('guide'), y = { garage: () => H - $('side').offsetTop - $('garage').offsetTop + 8, home: () => H - $('hbay').offsetTop - $('hbay').offsetHeight + 14, battle: () => 0 }[screen], lit = coachMark().map(coBox), pop = !$('modal').hidden;   // 縦画面のガレージでは、性能の欄のすぐ上に出す
  g.classList.remove('free'); g.dataset.at = screen; g.classList.toggle('pop', pop); g.style.width = ''; if (y) g.style.setProperty('--gy', y() + 'px'); g.classList.toggle('boss', screen === 'battle' && !!B && B.isBoss && !drillTop());
  if (y && !pop && !lit.some(b => coHit(b, coBox(g), 2)) && (screen !== 'garage' || g.offsetHeight < 66)) return;   // 3行になるときも、広い所へ
  g.classList.add('free'); g.dataset.at = 'free'; g.style.width = 'max-content'; const w = Math.min(g.offsetWidth + 3, tall ? 370 : 410, W - 20); g.style.width = w + 'px'; const h = g.offsetHeight, l = lit[0] || [W / 2, H, W / 2, H], cx = (l[0] + l[2]) / 2, cy = (l[1] + l[3]) / 2, X = v => Math.max(8, Math.min(W - w - 8, v)), Y = v => Math.max(8, Math.min(H - h - 8, v));
  const root = pop ? $('mbox') : $(screen), see = q => [...root.querySelectorAll(q)].filter(e => e.offsetParent !== null).map(coBox), other = [...see('button,h2,h3'), ...($('toast').hidden ? [] : [coBox($('toast'))])], text = see('p,dl,li,td,.need,.stats,.tbars,canvas:not([id])'), all = [[X(cx - w / 2), l[1] - h - 14], [X(cx - w / 2), l[3] + 14], [l[0] - w - 14, Y(cy - h / 2)], [l[2] + 14, Y(cy - h / 2)]]; for (let v = 8; v < H - h; v += 22) for (const u of [8, W / 2 - w / 2, W - w - 8]) all.push([u, v]);
  let best = null, low = 1e9; all.forEach(([u, v], i) => { const b = [u, v, u + w, v + h]; if (u < 4 || v < 4 || b[2] > W - 4 || b[3] > H - 4 || lit.some(q => coHit(q, b, 5))) return; const s = other.filter(q => coHit(q, b)).length * 10 + text.filter(q => coHit(q, b)).length * 4 + (pop && coHit(coBox(root), b) ? 4 : 0) + (i < 4 ? i : 4 + (Math.abs(u + w / 2 - cx) + Math.abs(v + h / 2 - cy)) / 90); if (s < low) { low = s; best = b; } });
  best = best || [X(cx - w / 2), 8]; g.style.setProperty('--fx', best[0] + 'px'); g.style.setProperty('--fy', best[1] + 'px');
}
function coachMark() { const a = CO.hl.flatMap(q => [...document.querySelectorAll(q)]).filter(e => e.offsetParent !== null); for (const e of a) if (!e.classList.contains('hl')) e.classList.add('hl'); return a; }
function guideHide() { CO = null; document.querySelectorAll('.hl').forEach(e => e.classList.remove('hl')); $('guide').hidden = true; $('hand').hidden = true; }
// 画面の中での、まん中の位置（#game の座標）。画面を拡大・回転していても合う
function spotOf(e) { const g = $('game'); let x = e.offsetWidth / 2, y = e.offsetHeight / 2; for (let q = e; q && q !== g; q = q.offsetParent) { x += q.offsetLeft; y += q.offsetTop; for (let r = q.parentElement; r && r !== g; r = r.parentElement) { x -= r.scrollLeft; y -= r.scrollTop; if (r === q.offsetParent) break; } } return [x, y]; }
function coachTick(dt) {
  if (!CO) return; const h = $('hand'), up = $('modal').hidden || CO.hl.some(q => q.startsWith('#mbox')) || !!(CO.tip && CO.tip.pop); if (up) CO.t += dt; const a = up ? coachMark() : [], e = a.find(q => !q.disabled); h.hidden = !e || CO.calm || (CO.t < HAND_AT && CO.miss < HAND_MISS); if (h.hidden) return;
  const [x, y] = spotOf(e); h.style.left = x + 'px'; h.style.top = y + 'px';
}
// 光っている所だけ押せるときに、違う所を押した回数を数える
function coachMiss(e) { if (!CO) return; if (e.target.closest && e.target.closest('.hl')) { CO.t = 0; CO.miss = 0; return; } if (CO.strict && !(e.target.closest && e.target.closest('#top'))) { CO.miss++; const g = $('guide'); g.classList.remove('nudge'); void g.offsetWidth; g.classList.add('nudge'); } }
function guideShow(id) { const g = GUIDE[id]; coach(g.text, g.hl, { strict: !!g.allow, close: screen === 'battle' ? null : () => { guideDone(id); guideHide(); } }); return g; }
// 戦闘で時間が止まったときに、出す案内を決める
function guidePick() {
  if (isAuto()) return null; const f = B.foes[0], sp = B.speed();
  if (!seen('arm')) return 'arm';
  if (!B.isBoss) { if (!seen('target') && B.alive(0) && B.alive(1)) return 'target'; if (seen('target') && !seen('light') && B.can('armL')) return 'light'; if (seen('light') && !seen('skill') && B.can('head')) return 'skill'; }
  else {
    if (f.big && !seen('guard') && f.left <= B.guardWait() / sp + .02) return 'guard';
    if (!seen('aim')) return 'aim'; if (!seen('aff') && (B.aff('armR') !== 1 || B.aff('armL') !== 1)) return 'aff';
    if (f.big && !seen('big') && B.can('armL')) return 'big'; if (!seen('sp') && B.can('body')) return 'sp';
  }
  return null;
}
let gNow = null;
function guideBattle(cmd) { if (DR) return drillGuide(cmd); gNow = cmd ? guidePick() : null; if (!gNow) { if (CO && !CO.tip) guideHide(); return null; } return guideShow(gNow); }
function guideAct(a) { if (DR) { drillAct(a); return; } if (!gNow) return; if (gNow !== 'target' && gNow !== 'aim') guideDone(gNow); if (a === 'guard') guideDone('guard'); if (a === 'head') guideDone('skill'); if (a === 'body') guideDone('sp'); gNow = null; }
function guideTarget(i, p) { if (DR) { drillAim(p); return; } if (gNow === 'target' && i === 1) guideDone('target'); if (gNow === 'aim' && p !== 'body') guideDone('aim'); }
// ---- 開いたときの案内（22_tips.js の表）。画面が開いたとき（tipNow）と、0.15秒ごと（tipTick）に、出せるものがないかを見る
let TP = null;   // いまの案内 { t:表の1行, i:何手目, tap:光る所を押した, prep:用意をした手順, shown:結果の文を出した }
const TIP = { free: true, wait: 0, n: {} };   // free=このホームで、まだ出していない n=出したのに、進まなかった回数
const newPart = () => S.items.find(x => PARTS[x.p].series !== S.start && !wearing(S, x.u));
const tipHl = s => s.hl || [], tipLit = s => tipHl(s).flatMap(q => [...document.querySelectorAll(q)]).filter(e => e.offsetParent !== null && (s.go || !e.disabled));
const tipAt = s => screen === s.at && $('modal').hidden === !s.pop && (screen !== 'home' || $('hsay').hidden) && (!s.when || s.when()) && (!tipHl(s).length || tipLit(s).length > 0);
// いまの画面から始められる案内のうち、表のいちばん上のもの。lead（道案内）は、とばして始めてもよい
function tipPick() {
  for (const t of TIPS) { if (seen(t.id) || (!t.free && !TIP.free)) continue; const i = t.steps.findIndex(s => s.at === screen); if (i < 0 || t.steps.slice(0, i).some(s => !s.lead) || !t.need()) continue; const s = t.steps[i]; if (s.prep || tipAt(s)) return { t, i }; } return null;
}
function tipTick(dt) {
  if (S.seen.all || DR || S.start == null || (TIP.wait -= dt) > 0) return; TIP.wait = .15; const s = TP && TP.t.steps[TP.i], on = !!CO && CO.tip === s;
  if (s) {
    if (TP.tap && (!s.ok || s.ok())) { tipNext(); return; } if (s.go && TP.shown && (!on || !tipAt(s) || (s.sec && CO.t > s.sec))) { tipEnd(); return; }
    if (on && !tipAt(s)) guideHide(); else if (!CO) tipShow(s); return;
  }
  if (CO || !$('modal').hidden || (screen === 'home' && !$('hsay').hidden)) return; const p = tipPick(); if (p) { TP = { ...p, prep: -1 }; if (!p.t.free || screen === 'home') TIP.free = false; tipShow(p.t.steps[p.i]); }
}
const tipNow = () => { TIP.wait = 0; tipTick(0); };
function tipShow(s) {
  if (screen === s.at && $('modal').hidden === !s.pop && s.prep && TP.prep !== TP.i) { TP.prep = TP.i; s.prep(); } if (!tipAt(s)) return;
  coach(typeof s.say === 'function' ? s.say() : s.say, tipHl(s), { close: tipEnd, face: s.go ? 'j' : 'n' }); CO.tip = s; CO.calm = !!s.go; TP.shown = !!s.go;
}
// 次の手順へ。押す手順が残っていなければ、見終わったことにする
function tipNext() { const a = TP.t.steps; TP.i++; TP.tap = TP.shown = false; guideHide(); if (a.slice(TP.i).every(s => s.go)) guideDone(TP.t.id); if (TP.i >= a.length) TP = null; TIP.wait = .1; }
function tipEnd() { if (TP) guideDone(TP.t.id); TP = null; if (CO && CO.tip) guideHide(); }
// 光る所を押したら、次へ。結果の文は、どこかのボタンを押したら消す
function tipTap(e) { const s = TP && TP.t.steps[TP.i]; if (!s || !CO || CO.tip !== s || !e.target.closest || e.target.closest('#guide')) return; if (s.go) { if (e.target.closest('button,#modal')) tipEnd(); } else { TP.tap = !!e.target.closest('.hl'); if (TP.tap) TIP.wait = 0; } }
// ホームへ戻った。1つだけ出せるようになる。2回出しても進まなかった案内は、もう出さない
function tipHome() { if (TP) { const id = TP.t.id; if ((TIP.n[id] = (TIP.n[id] || 0) + 1) > 1) guideDone(id); TP = null; if (CO && CO.tip) guideHide(); } TIP.free = true; }
