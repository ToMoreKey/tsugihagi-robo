// ルルの練習場の、課の表。文・数・順番を直すときは、ここだけを直せばよい（計算は 41_drill.js、画面は 69_drill_ui.js）
//   貸し出しのロボで、結果が毎回同じになる特別な戦い。本編のパーツ・ネジ・撃破数・図鑑は動かない
// ---- 書き方
//   name 課の名前　key 覚えること（1行）　seen この課を終えたら、本編では出さない案内（65_guide.js の GUIDE の番号）
//   line 時間が動いているあいだ、行動順の線を光らせる　armor 敵の守りを出す　rate 落ちる確率を出す　art ボタンに「わざ」の名前を出す（無い課は、部位の名前）　free 案内なしの戦い
//   foe 敵 { mob:ザコの絵の番号 か ser:ロボの系列, hp:どうたい, part:ほかの部位, armor:守り, hurt:ふつうの攻撃のダメージ }　me 貸し出しのロボの数の上書き
//   start 始まり { me:はじめの番までの秒, foe:敵の予定, run:時間が動いているあいだの文 }
//   steps 手順。時間が止まるたびに1つ進む { say:文, act:押してよい行動, aim:狙ってよい部位, foe:敵の予定, run:動いたあとの文, flag:行動順の線に残す名前, end:'hurt' なら敵の攻撃で課を終える }
//   敵の予定は [[何秒後, 大技なら1], …]。前から順に使い、なくなったら動かない
//   文は2行まで、1行は20字まで。{line} は行動順の線の場所（横画面は「上の線」、縦画面は「まん中の線」）、{sp} は必殺ゲージ、{d} はいまの攻撃のダメージ。数字は、下の式でデータから出す
const DRILL_ME = { hp: 150, power: { armR: 60, armL: 30, head: 90, body: 240 }, wait: { armR: 4, armL: 1.5, head: 1.2, body: 1.5 }, sp: 0 };
// 貸し出しのロボ（ブリキ一式）と、7課で付け替えるパーツ
const DRILL_BOT = Object.fromEntries(SLOTS.map(s => [s, s + '_00'])), DRILL_LOOT = 'armR_01';
const DR_CUT = Math.round((1 - RULE.guardCut) * 100), DR_ARM = Math.round(BOSS_BASE.armCut.armR * 100);
const DRILLS = [
  { name: '時間が止まる', key: 'ゲージがたまると、時間が止まる', seen: ['arm'], line: true, foe: { mob: 1, hp: 66 },
    start: { me: 4.6, run: '{line}の「自」が、あなたのロボです。\n「いま」に着くと、動けますよ' },
    steps: [
      { say: '時間が止まりました！ 急がなくて大丈夫。\n光っている「みぎうで」を押しましょう', act: ['armR'], run: '行動すると、時間が動きだします。\n「いま」に着くまで、待ってみましょう' },
      { say: 'また、あなたの番です！\n好きなうでで、攻撃しましょう', act: ['armR', 'armL'] },
    ], fig: 'flow', end: '止まっているあいだは、ゆっくり考えて大丈夫です。' },
  { name: '重い攻撃と軽い攻撃', key: '強い攻撃ほど、次の番がおそい', seen: ['light'], line: true, tallLine: true, foe: { mob: 1, hp: 100, hurt: 12 },
    start: { me: 2.4, run: 'うでは2本。次に動けるまでの長さが、\nちがうんです' },
    steps: [
      { say: 'まずは、力の強い「みぎうで」！\n「自」がどこへ行くか、見てください', act: ['armR'], flag: 'みぎうで', foe: [[2.3, 0]], run: '「自」が、遠くへ行きました。\n敵のほうが、先に動きます' },
      { say: 'こんどは、軽い「ひだりうで」です。\n「自」は、どこへ行くでしょう？', act: ['armL'], flag: 'ひだりうで', foe: [[2.6, 0]], run: '近くで止まりました！\n敵より先に、動けそうです' },
      { say: '先に動けました！\nもう1回、攻撃しましょう', act: ['armR', 'armL'] },
    ], fig: 'weight', end: 'ボタンの下の「◯秒」が、次の番までの長さです。' },
  { name: '狙って壊す', key: '部位を壊すと、敵が弱くなる', seen: ['target'], foe: { ser: 0, hp: 25, part: 60, hurt: 50 },
    start: { me: 3.6, foe: [[1.8, 0]], run: '大きい敵は、' + SLOTS.length + 'つの部位でできています。\nまず、敵の攻撃を見てみましょう' },
    steps: [
      { say: '敵の「うで」を、壊してみましょう。\n光っている所を押すと、狙えます', aim: ['armR', 'armL'] },
      { say: '狙いが付きました！\n「みぎうで」で攻撃です', act: ['armR'], foe: [[2, 0]], run: 'うでを1本、壊しました！\n敵の攻撃は、どうなるでしょう？' },
      { say: '弱くなりました！ 最後は「どうたい」。\n0になると、勝ちです', act: ['armR', 'armL'] },
    ], fig: 'broken', end: '自分も同じです。どうたいが0になると負け。' },
  { name: '大技とガード', key: '「大」が来る直前に、ガード', seen: ['big', 'guard'], line: true, foe: { ser: 0, hp: 900, part: 300, hurt: 40, big: 100 },
    start: { me: 1.4, foe: [[3.6, 1], [4.4, 1]], run: '赤い「大」が出ました。\n大技の合図です！' },
    steps: [
      { say: '1回目は、わざと受けてみましょう。\n「みぎうで」で攻撃！', act: ['armR'], run: '大技が来ますよ……！' },
      { say: 'いたた……。こんどは、ガードします。\nまず「ひだりうで」で、時間を合わせます', act: ['armL'], run: '「大」が、近づいてきました……' },
      { say: 'いまです！\n「ガード」を押しましょう', act: ['guard'], run: '受け止めて……！', end: 'hurt' },
    ], fig: 'guard', end: `ガードすると、受けるダメージが${DR_CUT}%へります。` },
  { name: 'スキルと必殺技', key: 'あたまはスキル、どうたいは必殺技', seen: ['skill', 'sp'], foe: { ser: 0, hp: 330, part: 400 }, me: { sp: 90 },
    start: { me: 1.6, run: '「あたま」と「どうたい」も、\nとくべつな力を持っています' },
    steps: [
      { say: '「あたま」は、スキルです。\n強いけれど、使うと少し休みます', act: ['head'], run: '「あたま」のボタンに、\n休む時間が出ました' },
      { say: '必殺ゲージは、いま{sp}%です。\n攻撃を当てて、100%にしましょう', act: ['armR', 'armL'], run: '必殺ゲージが、いっぱいです！' },
      { say: '100%になりました！\n「どうたい」で、必殺技です！', act: ['body'] },
    ], fig: 'skill', end: '必殺ゲージは、攻撃を当てても、受けてもたまります。' },
  { name: '相性', key: '▲は有利、▼は不利', seen: ['aff'], foe: { ser: 0, hp: 110, part: 300, armor: 'バリア' }, me: { power: { armR: 60, armL: 60 } }, armor: true,
    start: { me: 2.6, run: '敵の守りには、' + Object.keys(AFF).length + 'つの種類があります。\nこの敵の守りは「バリア」です' },
    steps: [
      { say: 'ボタンの▼は、不利のしるしです。\nまず「ひだりうで」で攻撃！', act: ['armL'], run: 'ダメージは、{d}でした。\nもう1本のうでは、どうでしょう？' },
      { say: '▲は、有利のしるしです。\nこんどは「みぎうで」で攻撃！', act: ['armR'] },
    ], fig: 'aff', end: '敵の守りの種類は、左上に出ています。' },
  { name: 'うばって付け替える', key: '勝つと、敵のパーツがもらえる', seen: ['aim'], foe: { ser: 1, hp: 25, part: 60, name: 'ドリルのまとロボ', size: .86, real: ['armR'] }, armor: true, rate: true,
    start: { me: 2.4, run: '小さなボスです！\n勝つと、敵のパーツがもらえますよ' },
    steps: [
      { say: 'ほしい部位を壊すと、もらいやすいです。\n敵の「みぎうで」を狙いましょう', aim: ['armR'] },
      { say: '「みぎうで」で攻撃して、\n敵の「みぎうで」を壊しましょう', act: ['armR'] },
      { say: 'あとは「どうたい」だけです。\n好きな攻撃で、倒しましょう！', act: ['armR', 'armL', 'head'] },
    ],
    // 倒したあと：もらう → 付け替える → 新しい腕で1回攻撃する
    trial: { art: true, foe: { mob: 1, hp: 40 }, start: { me: 1.2 }, steps: [{ say: '新しい「みぎうで」で攻撃！\nどんな動きでしょう？', act: ['armR'] }] },
    fig: 'swap', end: '練習のパーツは、ここに返します。本物は、旅でうばいましょう！' },
  { name: '卒業試験', key: '案内なしで、ボスに勝つ', seen: [], foe: { ser: 1, hp: 260, part: 60, hurt: 18, big: 60, name: 'まとロボ先生' }, me: { hp: 180, sp: 40 }, armor: true, rate: true, art: true, free: { interval: 3, bigEvery: 3 },
    start: { me: 2.8, run: 'ボタンの名前が「わざ」に変わりました。\n案内なしで、勝ってみましょう！' }, steps: [] },
];
const DRILL_N = DRILLS.length;
// はじめての人が通る課。早く旅に出られるように4つだけ。残りは、本編の案内（65_guide.js）で少しずつ教え、ノートからも入れる
const COURSE = [1, 3, 4, 7], courseNext = n => COURSE.find(x => x > n) || 0, courseAt = n => COURSE.indexOf(n) + 1;
// 練習場の進み具合。at=いまの課（1から） ok=終えた課 end=''：とちゅう、done：卒業、skip：とばした、old：練習場ができる前からの人 said=お知らせを見た
const newDrill = () => ({ at: 1, ok: {}, end: '', said: 1 }), oldDrill = () => ({ at: 0, ok: {}, end: 'old', said: 0 });
function cleanDrill(raw) {
  if (!raw || typeof raw !== 'object') return oldDrill(); const d = { at: Math.max(0, Math.min(DRILL_N, Math.floor(+raw.at) || 0)), ok: {}, end: ['', 'done', 'skip', 'old'].includes(raw.end) ? raw.end : 'old', said: raw.said ? 1 : 0 };
  for (let n = 1; n <= DRILL_N; n++) if ((raw.ok || {})[n]) d.ok[n] = 1; if (!d.end && !d.at) d.at = 1; if (!d.end && !COURSE.includes(d.at)) { d.at = courseNext(d.at); if (!d.at) d.end = 'done'; } return d;
}
// 練習場ができる前のセーブ。1回でもボスに勝った人には、始めないし、開いたときの案内も出さない。勝つ前の人は、とばしたのと同じ
function fixDrill(s) { const had = !!s.drill; s.drill = cleanDrill(s.drill); if (had) return; if (s.cleared > 0 || Object.keys(s.kills || {}).length) s.seen = { ...(s.seen || {}), all: 1 }; else s.drill.end = 'skip'; }
const drillDue = save => save.start != null && !!save.drill && !save.drill.end;   // 練習場のとちゅう
