// はじめての人への案内。出撃して戦いながら、1つずつ覚える。1度出たものは S.seen に残し、二度と出さない
//   allow: 押してよい行動（null なら自由）、hl: 光らせるもの
const GUIDE = {
  start: { text: '「出撃」で、パーツをうばいに行こう！', hl: ['#go'] },
  fit: { text: 'パーツをうばった！\n「ガレージ」で付けてみよう', hl: ['#togarage'] },
  arm: { text: 'ゲージがたまると、時間が止まる。\nまずは「みぎうで」で攻撃！', allow: ['armR'], hl: ['#a-armR'] },
  target: { text: '敵が2体いるね。\n右の敵をタップして、狙いを変えてみよう', allow: [], hl: ['.tg[data-i="1"]'] },
  light: { text: '「ひだりうで」は威力が低いかわりに、\n次に動けるまでが短い', allow: ['armL'], hl: ['#a-armL'] },
  skill: { text: '「あたま」はスキル。\n使うと、しばらく休みになる', allow: null, hl: ['#a-head'] },
  aim: { text: 'ボスだ！ 壊した部位は、落ちやすくなる。\n欲しい部位をタップして狙おう', allow: [], hl: ['.tg[data-p=armR]', '.tg[data-p=armL]', '.tg[data-p=head]', '.tg[data-p=legs]'] },
  big: { text: '赤い「大」は、ボスの大技！\n早い「ひだりうで」で時間を合わせて、直前にガードしよう', allow: null, hl: ['#a-armL'] },
  guard: { text: '大技が来る！ いま「ガード」！', allow: ['guard'], hl: ['#a-guard'] },
  sp: { text: '必殺ゲージが満タン！\n「どうたい」で大ダメージ', allow: null, hl: ['#a-body'] },
  equip: { text: 'うばったパーツを付けてみよう！\n「付け替える」で、見た目も強さも変わる', hl: ['#equip'] },
  town: { text: '「街」が開いた！\nボスからもらった資材で、建物を建ててみよう', hl: ['#totown'] },
  rival: { text: '「スペシャル」が開いた！\n鐘鳴りのダンジョンのなかまと、ライバルが待っている', hl: ['#torival'] },
  again: { text: 'パーツに強い弱いはない。\nちがうのは「わざ」と「クセ」。\n好きな組み合わせで、次のボスへ！', hl: ['#go', '#gback'] },
  tune: { text: 'ネジがたまった！\n「調整」で、このパーツの好きな項目を伸ばせる', hl: ['#tune'] },
};
const seen = id => S.seen.all || S.seen[id];
function guideDone(id) { if (!seen(id)) { S.seen[id] = 1; save(); } }
function guideHide() { document.querySelectorAll('.hl').forEach(e => e.classList.remove('hl')); $('guide').hidden = true; }
function guideShow(id) { const g = GUIDE[id]; guideHide(); $('guide').textContent = g.text; $('guide').dataset.at = screen; $('guide').classList.toggle('boss', !!B && B.isBoss); $('guide').hidden = false; for (const q of g.hl) { const e = document.querySelector(q); if (e) e.classList.add('hl'); } return g; }
// 戦闘で時間が止まったときに、出す案内を決める
function guidePick() {
  if (S.opt.auto) return null; const f = B.foes[0], sp = B.speed();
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
function guideBattle(cmd) { gNow = cmd ? guidePick() : null; if (!gNow) { if (!$('guide').hidden) guideHide(); return null; } return guideShow(gNow); }
function guideAct(a) { if (!gNow) return; if (gNow !== 'target' && gNow !== 'aim') guideDone(gNow); if (a === 'guard') guideDone('guard'); if (a === 'head') guideDone('skill'); if (a === 'body') guideDone('sp'); gNow = null; }
function guideTarget(i, p) { if (gNow === 'target' && i === 1) guideDone('target'); if (gNow === 'aim' && p !== 'body') guideDone('aim'); }
// ガレージで出す案内
function newPart() { return S.items.find(x => PARTS[x.p].series !== S.start && !wearing(S, x.u)); }
function guideGarage() {
  guideHide(); const got = S.items.some(x => PARTS[x.p].series !== S.start);
  if (!seen('equip') && got && newPart()) guideShow('equip'); else if (seen('equip') && !seen('again')) guideShow('again'); else if (!seen('tune') && S.screws >= costOf(itemOf(S, gSel)) && canGrow(itemOf(S, gSel))) guideShow('tune');
}
