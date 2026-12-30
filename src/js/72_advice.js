// 負けたときのひとこと。その戦いの記録から、原因を上から順に調べて、1つだけ出す。直せる画面へ進むボタンも付ける
//   責める言い方はしない。同じひとことは、続けて出さない（前に出したものは S.adv に残す）
// ---- 書き方　id 番号の代わりの名前　hit 当てはまるか　say 文（2行まで、1行は22字まで。数は記録とデータから）　to ボタンの文　go 進む先
//   part 替えるとよいパーツ。あれば「付け替えて、もう一度」を出し、その場で付けて同じ戦いを始める
//   c = { n:戦いの記録（V.cnt）, st, hard, boss:ボス戦か, armor:敵の守り, land:地形, legs:脚の向き（◎○△）, k:重さによる速さ, sp:ライバルやコラボ, tower:塔, rest:ボスの残り }
const bestArm = c => { const ty = Object.keys(AFF).find(t => AFF[t][c.armor] > 1); return S.items.filter(x => PARTS[x.p].art && PARTS[x.p].type === ty).sort((a, b) => wearing(S, b.u) - wearing(S, a.u) || grown(b) - grown(a))[0]; };
const bestLegs = f => S.items.filter(x => PARTS[x.p].slot === 'legs').sort((a, b) => f(b) - f(a) || grown(b) - grown(a))[0], legMark = (x, l) => ['△', '○', '◎'].indexOf(PARTS[x.p].land[l]);
// ガレージへ。直すのに向いたパーツを選んでおく
function toPart(slot, x) { openGarage(slot, S.trip && lastRun.trip ? 'trip' : ''); if (x) { gSlot = PARTS[x.p].slot; gSel = x.u; drawGarage(); } }
const ADVICE = [
  { id: 'guard', hit: c => c.n.bigNo > c.n.bigOk, say: c => `大技を、${c.n.bigNo}回 そのまま受けました。\n「大」が来る直前の「ガード」が、効きますよ`, to: 'ガードを練習する', go: () => openDrill(4, 'note') },
  { id: 'aff', hit: c => { const a = ['armR', 'armL'].map(s => AFF[PARTS[worn(s).p].type][c.armor] < 1), n = c.n.R + c.n.L; return n >= 3 && (a[0] ? c.n.R : 0) + (a[1] ? c.n.L : 0) >= n * .6; }, say: c => `敵の守りは「${c.armor}」。うでが、不利でした。\n「${Object.keys(AFF).find(t => AFF[t][c.armor] > 1)}」のうでなら、有利になりますよ`, to: 'うでを替える', go: c => toPart('armR', bestArm(c)), part: bestArm },
  { id: 'load', hit: c => c.k < 1, say: c => `重さが「積載」をこえて、${Math.round((1 - c.k) * 100)}%おそくなっています。\n力のある脚か、軽いパーツがおすすめです`, to: '重さを見直す', go: () => toPart('legs', bestLegs(x => statsOf(x).load)), part: () => bestLegs(x => statsOf(x).load) },
  { id: 'land', hit: c => c.legs === '△', say: c => `いまの脚は、「${c.land}」が苦手です。\n得意な脚に替えると、速く動けますよ`, to: '脚を替える', go: c => toPart('legs', bestLegs(x => legMark(x, c.land))), part: c => bestLegs(x => legMark(x, c.land)) },
  { id: 'lv', hit: c => !c.sp && !c.tower && c.st > 1 && S.rl < lvAim(c.st, c.hard) - 2, say: c => `ここの目安は、ロボLv${lvAim(c.st, c.hard) - 2}くらい。いまは、Lv${S.rl}です。\n前のステージで、きたえてみましょう`, to: 'ステージを選ぶ', go: c => { if (c.hard) stHard = false; openStages(Math.min(S.cleared, c.hard ? S.cleared : c.st - 1) || 1); } },
  { id: 'aim', hit: c => c.boss && Object.keys(c.n.at).length >= 3 && c.n.broke < 2, say: c => `${Object.keys(c.n.at).length}か所を、順に狙っていました。\n1か所ずつ壊すと、敵が早く弱くなりますよ`, to: '狙い方を練習する', go: () => openDrill(3, 'note') },
  { id: 'one', hit: c => !c.boss && c.n.left > 1, say: () => '敵が、何体も残っていました。\n1体ずつ倒すと、受ける攻撃がへりますよ', to: '', go: null },
  // どれでもないとき
  { id: 'tune', hit: () => wornList().some(x => canGrow(x) && S.screws >= costOf(x)), say: c => `${c.rest <= .3 ? 'あと少しでした！ ' : ''}ネジがたまっています。\n「強化」で、パーツを伸ばせますよ`, to: 'ガレージで強化する', go: () => toPart(gSlot, tipTune()) },
  { id: 'again', hit: () => true, say: c => `${c.rest <= .3 ? 'あと少しでした！ ' : ''}ロボは、直しておきました。\nなくなった物はありません。もう一度、どうぞ`, to: '', go: null },
  { id: 'rest', hit: () => true, say: () => 'おつかれさまです！ あせらなくて大丈夫。\n付け替えると、ちがう戦い方ができますよ', to: 'ガレージへ', go: () => toPart(gSlot) },
];
const fightCtx = () => ({ n: { ...V.cnt, broke: B.isBoss ? B.broken().length : 0, left: B.foes.filter(f => f.hp.body > 0).length }, rest: B.isBoss ? B.foes[0].hp.body / B.foes[0].max.body : 1, st: B.stage, hard: !!lastRun.hard, boss: B.isBoss, armor: B.foes[0].d.armor, land: B.def.land, legs: B.land, k: B.load.k, sp: lastRun.rival != null, tower: !!lastRun.tower });
const pickAdvice = c => ADVICE.find(a => a.id !== S.adv && a.hit(c)) || ADVICE[ADVICE.length - 1];
// 結果の画面に出す1行。ルルの顔・文・ボタン。B があるうちに呼ぶ
function adviceRow() {
  const c = fightCtx(), a = pickAdvice(c); S.adv = a.id; save(); const r = el('div', 'advice'), im = el('img'), t = el('p', '', brk(a.say(c))); im.src = luluSrc('n'); im.alt = 'ルル'; r.dataset.id = a.id; r.append(im, t); if (a.go) { const b = button(a.to, () => a.go(c)); b.id = 'adv-go'; r.append(b); } const x = a.part && !c.tower && a.part(c); if (x && !wearing(S, x.u)) { const rv = lastRun.rival, b = button(`「${PARTS[x.p].name}」で、もう一度`, () => { S.equip[PARTS[x.p].slot] = x.u; delete x.w; save(); SE.equip(); if (rv != null) startSpecial(rv); else startBattle(); }, 'main'); b.id = 'adv-try'; r.append(b); r.classList.add('try'); } return r;
}
// 戦いの記録。大技を受けた回数、狙った所
function fightLog(e) { if (e.t === 'foe' && e.big && !e.miss) V.cnt[e.guard ? 'bigOk' : 'bigNo']++; }
