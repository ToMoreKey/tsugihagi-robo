// はじめての人への案内。出撃して戦いながら、1つずつ覚える。1度出たものは S.seen に残し、二度と出さない
//   allow: 押してよい行動（null なら自由）、hl: 光らせるもの
const GUIDE = {
  start: { text: '「出撃」を押して、\n出発しましょう！', hl: ['#go'] },
  fit: { text: 'パーツをもらえましたね！\n「ガレージ」で付けてみましょう', hl: ['#togarage'] },
  arm: { text: 'ゲージがたまると、時間が止まります。\nまずは「みぎうで」で攻撃です！', allow: ['armR'], hl: ['#a-armR'] },
  target: { text: '敵が2体いますね。\n右の敵を押して、狙いを変えてみましょう', allow: [], hl: ['.tg[data-i="1"]'] },
  light: { text: '「ひだりうで」は威力が低いかわりに、\nすぐ次に動けますよ', allow: ['armL'], hl: ['#a-armL'] },
  skill: { text: '「あたま」はスキルです。\n使うと、しばらくお休みになります', allow: null, hl: ['#a-head'] },
  aim: { text: 'ボスです！ 壊した部位は、もらいやすくなります。\n欲しい部位を押して、狙いましょう', allow: [], hl: ['.tg[data-p=armR]', '.tg[data-p=armL]', '.tg[data-p=head]', '.tg[data-p=legs]'] },
  big: { text: '赤い「大」は、ボスの大技です！\n「ひだりうで」で時間を合わせて、直前にガードしましょう', allow: null, hl: ['#a-armL'] },
  guard: { text: '大技が来ます！ いま「ガード」です！', allow: ['guard'], hl: ['#a-guard'] },
  sp: { text: '必殺ゲージが満タンです！\n「どうたい」で大ダメージですよ', allow: null, hl: ['#a-body'] },
  equip: { text: 'もらったパーツを付けてみましょう！\n「付け替える」で、見た目も変わりますよ', hl: ['#equip'] },
  town: { text: '「街」が開きましたよ！\nもらった資材で、建物を建ててみましょう', hl: ['#totown'] },
  rival: { text: '「スペシャル」が開きました！\nお客さんとライバルさんが、待ってますよ', hl: ['#torival'] },
  again: { text: 'パーツに、強い弱いはないんです。\nちがうのは「わざ」と「クセ」。\n好きな組み合わせで、次のボスへ！', hl: ['#go', '#gback'] },
  tune: { text: 'ネジがたまりましたね！\n「調整」で、好きな項目を伸ばせますよ', hl: ['#tune'] },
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
  g.classList.remove('free'); g.classList.toggle('pop', pop); g.style.width = ''; if (y) g.style.setProperty('--gy', y() + 'px'); g.classList.toggle('boss', screen === 'battle' && !!B && B.isBoss && !drillTop());
  if (y && !pop && !lit.some(b => coHit(b, coBox(g), 2))) return;
  g.classList.add('free'); g.style.width = 'max-content'; const w = Math.min(g.offsetWidth, tall ? 370 : 360, W - 20); g.style.width = w + 'px'; const h = g.offsetHeight, l = lit[0] || [W / 2, H, W / 2, H], cx = (l[0] + l[2]) / 2, cy = (l[1] + l[3]) / 2, X = v => Math.max(8, Math.min(W - w - 8, v)), Y = v => Math.max(8, Math.min(H - h - 8, v));
  const root = pop ? $('mbox') : $(screen), other = [...root.querySelectorAll('button,h2,h3')].filter(e => e.offsetParent !== null).map(coBox), all = [[X(cx - w / 2), l[1] - h - 14], [X(cx - w / 2), l[3] + 14], [l[0] - w - 14, Y(cy - h / 2)], [l[2] + 14, Y(cy - h / 2)]]; for (let v = 8; v < H - h; v += 22) for (const u of [8, W / 2 - w / 2, W - w - 8]) all.push([u, v]);
  let best = null, low = 1e9; all.forEach(([u, v], i) => { const b = [u, v, u + w, v + h]; if (u < 4 || v < 4 || b[2] > W - 4 || b[3] > H - 4 || lit.some(q => coHit(q, b, 5))) return; const s = other.filter(q => coHit(q, b)).length * 10 + (i < 4 ? i : 6 + (Math.abs(u + w / 2 - cx) + Math.abs(v + h / 2 - cy)) / 40); if (s < low) { low = s; best = b; } });
  best = best || [X(cx - w / 2), 8]; g.style.setProperty('--fx', best[0] + 'px'); g.style.setProperty('--fy', best[1] + 'px');
}
function coachMark() { const a = CO.hl.map(q => document.querySelector(q)).filter(e => e && e.offsetParent !== null); for (const e of a) if (!e.classList.contains('hl')) e.classList.add('hl'); return a; }
function guideHide() { CO = null; document.querySelectorAll('.hl').forEach(e => e.classList.remove('hl')); $('guide').hidden = true; $('hand').hidden = true; }
// 画面の中での、まん中の位置（#game の座標）。画面を拡大・回転していても合う
function spotOf(e) { const g = $('game'); let x = e.offsetWidth / 2, y = e.offsetHeight / 2; for (let q = e; q && q !== g; q = q.offsetParent) { x += q.offsetLeft; y += q.offsetTop; for (let r = q.parentElement; r && r !== g; r = r.parentElement) { x -= r.scrollLeft; y -= r.scrollTop; if (r === q.offsetParent) break; } } return [x, y]; }
function coachTick(dt) {
  if (!CO || !CO.hl.length) return; const h = $('hand'), a = $('modal').hidden || CO.hl.some(q => q.startsWith('#mbox')) ? coachMark() : []; CO.t += dt; const e = a.find(q => !q.disabled); h.hidden = !e || (CO.t < HAND_AT && CO.miss < HAND_MISS); if (h.hidden) return;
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
    if (!seen('aim')) return 'aim';
    if (f.big && !seen('big') && B.can('armL')) return 'big'; if (!seen('sp') && B.can('body')) return 'sp';
  }
  return null;
}
let gNow = null;
function guideBattle(cmd) { if (DR) return drillGuide(cmd); gNow = cmd ? guidePick() : null; if (!gNow) { if (!$('guide').hidden) guideHide(); return null; } return guideShow(gNow); }
function guideAct(a) { if (DR) { drillAct(a); return; } if (!gNow) return; if (gNow !== 'target' && gNow !== 'aim') guideDone(gNow); if (a === 'guard') guideDone('guard'); if (a === 'head') guideDone('skill'); if (a === 'body') guideDone('sp'); gNow = null; }
function guideTarget(i, p) { if (DR) { drillAim(p); return; } if (gNow === 'target' && i === 1) guideDone('target'); if (gNow === 'aim' && p !== 'body') guideDone('aim'); }
// ガレージで出す案内
function newPart() { return S.items.find(x => PARTS[x.p].series !== S.start && !wearing(S, x.u)); }
function guideGarage() {
  guideHide(); const got = S.items.some(x => PARTS[x.p].series !== S.start);
  if (!seen('equip') && got && newPart()) guideShow('equip'); else if (seen('equip') && !seen('again')) guideShow('again'); else if (!seen('tune') && S.screws >= costOf(itemOf(S, gSel)) && canGrow(itemOf(S, gSel))) guideShow('tune');
}
