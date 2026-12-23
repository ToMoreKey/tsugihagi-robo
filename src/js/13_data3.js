// 人型のシリーズ（21〜23）と、ライバル（とくべつなボス）のデータ。形は 11_data2.js と同じ
Object.assign(ARTS, {
  drip: { name: 'あまだれ', v: .07, pc: 1, text: '当てるたび、その敵への会心＋{v}%（5回まで）' },
  parry: { name: '受け流し', v: .55, pc: 1, text: '当てると、次に受ける攻撃を2割軽くして、{v}%の力で打ち返す' },
  swift: { name: 'つばめ返し', v: .3, pc: 1, text: '{v}%の確率で、もう1度攻撃する' },
  express: { name: '速達', v: .3, pc: 1, text: '当てると、次の行動のあとの待ち−{v}%' },
  dazzle: { name: 'まぶしい光', v: .3, pc: 1, text: '当てると{v}%の確率で、敵の次の攻撃がはずれる（大技はのぞく）' },
  bash: { name: '盾うち', v: .35, pc: 1, text: 'どうたいの耐久が多いほど強い（最大＋{v}%）' },
});
Object.assign(TRAITS, {
  rhythm: { name: 'リズム', v: .14, pc: 1, text: '前とちがう行動を選ぶと、威力＋{v}%' },
  tail: { name: '尾羽', v: .1, pc: 1, text: '攻撃をよけるたび、威力＋{v}%（5回まで）' },
  vow: { name: '守りのちかい', v: .3, pc: 1, text: 'ガードすると5秒間、受けるダメージ−{v}%' },
  waltz: { name: 'ワルツ', v: .27, pc: 1, text: '3回動くごとに、次までの待ちが{v}%ちぢむ' },
  dart: { name: 'ひるがえし', v: .3, pc: 1, text: '攻撃をよけると4秒間、速さ＋{v}%' },
  beacon: { name: '道しるべ', v: .25, pc: 1, text: '戦いが始まってから12秒間、受けるダメージ−{v}%' },
});
const HUMAN_PARTS = {
  21: [{ name: 'あまがさヘッド', skill: 'buf', act: '雨やどり', desc: '7秒間、受けるダメージ−30%、速さ＋15%', buf: { cut: .3, haste: .15 }, sec: 7, wait: .5, cool: 14 },
    { name: 'かさの槍', type: '格闘', art: 'drip', power: 59, wait: 3.0, aim: .65 }, { name: 'ひらいた傘', type: '射撃', art: 'parry', power: 31, wait: 2.0, aim: .9 },
    { name: 'おどりこボディ', armor: '軽装', pas: 'rhythm', act: 'かさの舞', desc: 'ランダムな部位に5連撃。6秒間、受けるダメージ−25%', power: 52, wait: 2.4, multi: 5, buf: { cut: .25 }, sec: 6 }, { name: 'しずくのあし', pas: 'waltz', land: terrain('○', '◎', '△', '○') }],
  22: [{ name: 'ツバメぼうし', skill: 'buf', act: '追い風', desc: '7秒間、速さ＋25%、威力＋15%', buf: { haste: .25, power: .15 }, sec: 7, wait: .4, cool: 15.5 },
    { name: 'つばさブレード', type: '格闘', art: 'swift', power: 50, wait: 3.0, aim: .65 }, { name: 'そくたつ便', type: '射撃', art: 'express', power: 32, wait: 2.0, aim: .9 },
    { name: 'ゆうびんボディ', armor: '軽装', pas: 'tail', act: '急降下', desc: '大ダメージ。6秒間、速さ＋25%', power: 140, wait: 2.4, buf: { haste: .25 }, sec: 6 }, { name: 'ツバメのあし', pas: 'dart', land: terrain('◎', '△', '○', '◎') }],
  23: [{ name: 'とうだいヘルム', skill: 'buf', act: '灯台の光', desc: '7秒間、敵が受けるダメージ＋15%、敵の攻撃−20%', buf: { vuln: .15, weak: .2 }, sec: 7, wait: .5, cool: 11.5 },
    { name: 'ランプの槍', type: 'ビーム', art: 'dazzle', power: 50, wait: 3.0, aim: .65 }, { name: 'とうだいの盾', type: '格闘', art: 'bash', power: 37, wait: 2.0, aim: .9 },
    { name: 'きしのよろい', armor: '重装', pas: 'vow', act: '大灯台', desc: '敵の全部位にダメージ。6秒間、敵の攻撃−25%', power: 98, wait: 2.4, all: true, buf: { weak: .25 }, sec: 6 }, { name: '見はりのあし', pas: 'beacon', land: terrain('○', '○', '◎', '△') }],
};
Object.assign(NEW_SPEC, {
  21: [[86, 10, 100, 13], [90, 8, 95, 9], [9, 7], [98, 4, 24], [101, 14, 74]], 22: [[88, 10, 95, 11], [92, 10, 90, 7], [11, 6], [98, 2, 21], [103, 15, 66]], 23: [[86, 8, 100, 18], [88, 6, 105, 12], [10, 10], [98, 8, 29], [99, 8, 90]],
});
for (const n in HUMAN_PARTS) addSeries(n, HUMAN_PARTS[n]);
SERIES.push('アマガサ', 'ツバメ', 'トウダイ');
Object.assign(SET_TEXT, { 21: ['耐久＋8%', '威力＋6%　ガードで必殺＋20'], 22: ['回避＋6%', 'よけると威力＋25% 5秒'], 23: ['受けるダメージ−7%', '大技をためる敵へ＋30%'] });
// ---- はじめに選べる姿。選ばなかった姿は、章をクリアするごとに「ライバル」として現れる
//   move・scene（背景のステージ番号）・land は、ライバルとして戦うときのもの
const FIGURES = {
  0: { name: 'ブリキ', kind: 'ブリキのおもちゃ', note: 'パンチと豆鉄砲。\n1度だけ倒れずにねばる', boss: 'ムカシブリキ', armor: '軽装', type: '格闘', land: '平地', scene: 1, big: '全力タックル', move: { k: 'grow', name: 'まけんき', need: 'head', when: [3, 1], rate: .1, text: '攻撃力がだんだん上がる' } },
  21: { name: 'アマガサ', kind: '雨傘の踊り子', note: '傘で受け流して打ち返す。\nちがう行動を続けると強い', boss: 'レイニーナ', armor: 'バリア', type: '格闘', land: '水辺', scene: 12, big: 'かさの舞', move: { k: 'reflect', name: '受け流し', need: 'armL', when: [5, 1], sec: 4, rate: .1, text: '4秒間、与えたダメージの一部がはね返る' } },
  22: { name: 'ツバメ', kind: 'ツバメの郵便屋', note: 'すばやくよけて、\n続けて攻撃する', boss: 'ツバメール', armor: '軽装', type: '射撃', land: '空中', scene: 16, big: '急降下', move: { k: 'quick', name: '速達', need: 'legs', when: [4, 1], sec: 5, rate: .65, text: '5秒間、攻撃の間隔が短くなる' } },
  23: { name: 'トウダイ', kind: '灯台の騎士', note: '光で敵の攻撃をそらし、\n盾で守る', boss: 'トーダイン', armor: '重装', type: 'ビーム', land: '悪路', scene: 2, big: '大灯台', move: { k: 'glare', name: 'まぶしい光', need: 'head', when: [4, 1], sec: 6, rate: .22, text: 'こちらの命中を6秒間22%下げる' } },
};
const EASE = { 21: .8, 22: .8 };   // はじめのステージ1だけ、受けるダメージを軽くして、どの姿でも勝ちやすさをそろえる
const FIG = [0, 21, 22, 23], isFig = n => FIG.includes(+n), rivalKey = n => 's' + n;
// 現れる順番。選んだ姿は、最後（4章のあと）に出る
const rivalOrder = save => [...FIG.filter(n => n !== (save.start || 0)), save.start || 0], rivalCh = (save, n) => rivalOrder(save).indexOf(+n) + 1, rivalOpen = (save, n) => save.cleared >= CHAPTERS[rivalCh(save, n)].to;
// 強さは、その章の最後のボスをもとにする。エリアはなく、1対1で戦う
const RIVAL = { core: [0, 1.65, 1.4, 1.45, 1.3], part: 1.2, atk: 1.1, screws: 1.6 };
function rivalDef(save, n) {
  const f = FIGURES[n], st = CHAPTERS[rivalCh(save, n)].to, d = STAGES[st], b = d.boss, R = Math.round;
  return { ...d, name: f.kind, land: f.land, rival: +n, scene: f.scene, waves: [], screws: R(d.screws * RIVAL.screws), boss: { ...BOSS_BASE, interval: 2.8, name: f.boss, armor: f.armor, type: f.type, big: f.big, core: R(b.core * RIVAL.core[rivalCh(save, n)]), part: R(b.part * RIVAL.part), atk: R(b.atk * RIVAL.atk), move: f.move } };
}
