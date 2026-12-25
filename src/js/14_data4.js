// 「鐘鳴りのダンジョン」からのお客さん（24〜29）と、コラボステージのデータ。形は 11_data2.js・13_data3.js と同じ
Object.assign(ARTS, {
  stardust: { name: '星くず', v: .5, pc: 1, text: '当てるたび星がたまり、3つで敵の全部位に、威力の{v}%のダメージ' },
  riposte: { name: '反撃の剣', v: .6, pc: 1, text: 'ガードしたあとの1回は、威力＋{v}%' },
  chime: { name: '鐘の音', v: .15, pc: 1, text: '当てると5秒間、敵の動きが{v}%おそくなる' },
  sneak: { name: '不意打ち', v: .5, pc: 1, text: '攻撃をよけてから6秒間、威力＋{v}%' },
  quake: { name: '地くだき', v: .35, text: '当てると、敵の行動が{v}秒おくれる。大技をためている敵には2倍' },
  snipe: { name: 'ねらい撃ち', v: .08, pc: 1, text: '同じ部位を狙い続けると、当てるたびに会心＋{v}%（5回まで）' },
});
Object.assign(TRAITS, {
  fount: { name: '魔力の泉', v: 40, text: 'スキルを使うと、必殺ゲージ＋{v}' },
  brave: { name: '勇気', v: .12, pc: 1, text: '敵の大技をしのぐたび、威力＋{v}%（4回まで）' },
  prayer: { name: '祈り', v: .45, pc: 1, text: 'スキルを使うと、次に受けるダメージ−{v}%' },
  shade: { name: 'しのび足', v: .11, pc: 1, text: 'いつでも、回避＋{v}%' },
  endure: { name: '不屈', v: .025, pc: 1, text: '攻撃を受けるたび、威力＋{v}%（8回まで）' },
  hunter: { name: '狩人の勘', v: .4, pc: 1, text: '残りが半分より少ない部位への威力＋{v}%' },
});
const GUEST_PARTS = {
  24: [{ name: 'まじょのぼうし', skill: 'missile', act: '流れ星', desc: '敵の全部位にダメージ', power: 45, wait: 1.6, cool: 11, all: true },
    { name: 'まじょの杖', type: 'ビーム', art: 'stardust', power: 57, wait: 3.0, aim: .65 }, { name: 'まほうの手', type: 'ビーム', art: 'tick', power: 36, wait: 2.0, aim: .9 },
    { name: 'まじょのローブ', armor: 'バリア', pas: 'fount', act: '魔導の一撃', desc: '狙った部位に、とても大きなダメージ', power: 215, wait: 2.2 }, { name: 'まじょのくつ', pas: 'windup', land: terrain('○', '△', '○', '◎') }],
  25: [{ name: 'ひめのティアラ', skill: 'buf', act: 'ひめの号令', desc: '7秒間、威力＋25%、受けるダメージ−15%', buf: { power: .25, cut: .15 }, sec: 7, wait: .5, cool: 14 },
    { name: 'きしの剣', type: '格闘', art: 'riposte', power: 56, wait: 3.0, aim: .65 }, { name: 'きしのこて', type: '格闘', art: 'ward', power: 22, wait: 2.0, aim: .9 },
    { name: 'ひめのよろい', armor: '重装', pas: 'brave', act: '彗星斬', desc: '大ダメージ。6秒間、受けるダメージ−20%', power: 140, wait: 2.4, buf: { cut: .2 }, sec: 6 }, { name: 'きしのブーツ', pas: 'firm', land: terrain('◎', '○', '○', '△') }],
  26: [{ name: 'せいじょの髪かざり', skill: 'buf', act: 'いのりの歌', desc: '7秒間、受けるダメージ−30%、敵の攻撃−15%', buf: { cut: .3, weak: .15 }, sec: 7, wait: .5, cool: 14 },
    { name: '鐘鳴りのすず', type: 'ビーム', art: 'chime', power: 54, wait: 3.0, aim: .65 }, { name: 'ひかりの手', type: 'ビーム', art: 'mirror', power: 38, wait: 2.0, aim: .9 },
    { name: 'せいじょの衣', armor: 'バリア', pas: 'prayer', act: '大いなる鐘', desc: '敵の全部位にダメージ。6秒間、敵の攻撃−25%', power: 88, wait: 2.4, all: true, buf: { weak: .25 }, sec: 6 }, { name: 'せいじょのくつ', pas: 'root', land: terrain('○', '◎', '△', '○') }],
  27: [{ name: 'ネコみみ', skill: 'crit', act: 'ネコの目', desc: '次の腕攻撃2回が、必ず会心', times: 2, wait: .4, cool: 11 },
    { name: 'しのびの短剣', type: '格闘', art: 'sneak', power: 52, wait: 2.8, aim: .7 }, { name: 'うらての短剣', type: '格闘', art: 'roll', power: 33, wait: 1.9, aim: .9 },
    { name: 'しのび装束', armor: '軽装', pas: 'shade', act: '影分身', desc: 'ランダムな部位に6連撃。6秒間、速さ＋20%', power: 44, wait: 2.4, multi: 6, buf: { haste: .2 }, sec: 6 }, { name: 'しのびのあし', pas: 'slip', land: terrain('◎', '△', '◎', '○') }],
  28: [{ name: 'てっきしのかぶと', skill: 'buf', act: '鉄のちかい', desc: '7秒間、受けるダメージ−40%', buf: { cut: .4 }, sec: 7, wait: .5, cool: 14 },
    { name: '鉄のハンマー', type: '格闘', art: 'quake', power: 62, wait: 3.3, aim: .62 }, { name: '鉄の大盾', type: '格闘', art: 'bash', power: 36, wait: 2.0, aim: .9 },
    { name: 'てっきしのよろい', armor: '重装', pas: 'endure', act: '破城撃', desc: '大ダメージ。どうたい以外には1.5倍', power: 150, wait: 2.4, partMul: 1.5 }, { name: 'てっきしのあし', pas: 'plant', land: terrain('○', '△', '◎', '○') }],
  29: [{ name: '森のかりゅうど', skill: 'sonar', act: '鷹の目', desc: '9秒間、命中＋15%・会心＋30%', power: 0, wait: .4, cool: 8, sec: 9 },
    { name: '弓をひく手', type: '射撃', art: 'snipe', power: 56, wait: 3.0, aim: .75 }, { name: '森の弓', type: '射撃', art: 'mark', power: 33.5, wait: 2.0, aim: .9 },
    { name: 'かりゅうどの服', armor: '軽装', pas: 'hunter', act: '矢の雨', desc: '敵の全部位にダメージ', power: 100, wait: 2.4, all: true }, { name: 'かりゅうどのくつ', pas: 'after', land: terrain('○', '○', '○', '◎') }],
};
Object.assign(NEW_SPEC, {
  24: [[90, 10, 90, 10], [92, 8, 90, 8], [10, 6], [99, 4, 22], [101, 13, 66]], 25: [[88, 10, 100, 14], [90, 8, 100, 12], [9, 8], [99, 5, 28], [100, 10, 82]], 26: [[90, 6, 90, 11], [92, 6, 90, 8], [11, 6], [97, 3, 22], [100, 12, 70]],
  27: [[88, 14, 95, 9], [92, 14, 90, 7], [10, 6], [98, 2, 20], [102, 15, 64]], 28: [[82, 8, 115, 21], [88, 6, 105, 16], [8, 11], [100, 6, 35], [97, 5, 104]], 29: [[92, 12, 95, 9], [94, 10, 90, 10], [13, 6], [98, 4, 23], [101, 11, 68]],
});
for (const n in GUEST_PARTS) addSeries(n, GUEST_PARTS[n]);
SERIES.push('ルビィ', 'ステラ', 'シリア', 'クロエ', 'ダイン', 'リオ');
Object.assign(SET_TEXT, { 24: ['スキル再使用−2秒', '必殺の効果＋30%'], 25: ['威力＋6%', '受けるダメージ−10%'], 26: ['受けるダメージ−7%', 'スキルで必殺＋20'], 27: ['会心＋8%', '腕が13%で2回攻撃'], 28: ['耐久＋8%', '大技のダメージ−35%'], 29: ['狙い・命中＋8%', '威力＋12%'] });
// ---- コラボステージ。ザコ → 中ボス → 本人の順に、続けて戦う。勝つと本人のパーツが落ちる
//   move・land は、ボスとして戦うときのもの。mobs は [ザコ, ザコ, 中ボス] の [名前, 装甲, タイプ]。絵は tools/art/make_collab.py
const GUESTS = {
  24: { name: 'ルビィ', job: '星読みの魔法使い', place: '星降る天文台', say: '星が、ここだって教えてくれたの！', armor: 'バリア', type: 'ビーム', land: '空中', big: '魔導の一撃', move: { k: 'glare', name: '星くずの光', need: 'head', when: [4, 1], sec: 6, rate: .2, text: 'こちらの命中を6秒間20%下げる' }, mobs: [['星くずスライム', '軽装', '射撃'], ['流星鳥', 'バリア', 'ビーム'], ['星竜ミルキア', 'バリア', 'ビーム']] },
  25: { name: 'ステラ', job: 'ひめ騎士', place: '雷鳴の空中庭園', say: '手かげんは、しない。行くぞ！', armor: '重装', type: '格闘', land: '平地', big: '彗星斬', move: { k: 'grow', name: 'ひめの号令', need: 'head', when: [3, 1], rate: .1, text: '攻撃力がだんだん上がる' }, mobs: [['雷雲のスプライト', 'バリア', 'ビーム'], ['雷鷹', '軽装', '格闘'], ['雷竜ボルテクス', '重装', 'ビーム']] },
  26: { name: 'シリア', job: '鐘の聖職者', place: '亡者の大聖堂', say: '鐘の音が、聞こえますか？', armor: 'バリア', type: 'ビーム', land: '水辺', big: '大いなる鐘', move: { k: 'heal', name: 'いのり', need: 'armR', when: [5, 1], rate: .06, text: 'どうたいを6%回復する' }, mobs: [['蝋人形の亡者', '重装', '格闘'], ['呪いの聖歌隊', 'バリア', 'ビーム'], ['堕天使長ルシェル', 'バリア', '格闘']] },
  27: { name: 'クロエ', job: 'ネコみみの盗賊', place: '魔王城', say: 'そのパーツ、いただくぜ！', armor: '軽装', type: '格闘', land: '悪路', big: '影分身', move: { k: 'quick', name: 'しのび足', need: 'legs', when: [4, 1], sec: 5, rate: .68, text: '5秒間、攻撃の間隔が短くなる' }, mobs: [['闇の使い魔', '軽装', '格闘'], ['闇鴉', '軽装', '射撃'], ['魔王ガルゼ', '重装', '格闘']] },
  28: { name: 'ダイン', job: '鉄の重戦士', place: '灼熱の火山窟', say: '来い。受けて立とう。', armor: '重装', type: '格闘', land: '悪路', big: '破城撃', move: { k: 'shield', name: '鉄のちかい', need: 'armL', when: [5, 1], rate: .1, text: '盾をかまえ、ダメージを防ぐ' }, mobs: [['ファイアインプ', '軽装', '格闘'], ['サラマンダー', '重装', 'ビーム'], ['炎竜ヴォルカ', '重装', 'ビーム']] },
  29: { name: 'リオ', job: '森の弓使い', place: '古代樹の森', say: '遠くからでも、当ててみせるよ！', armor: '軽装', type: '射撃', land: '空中', big: '矢の雨', move: { k: 'tired', name: 'しびれ矢', need: 'armL', when: [4, 1], sec: 6, rate: .2, text: 'こちらの威力を6秒間20%下げる' }, mobs: [['マッドマッシュ', '重装', '格闘'], ['毒蛾の群れ', '軽装', '射撃'], ['古樹の王ユグ', '重装', '格闘']] },
};
const GUEST = [24, 25, 26, 27, 28, 29], isGuest = n => GUEST.includes(+n), guestKey = n => 'c' + n, guestOpen = save => save.cleared >= CHAPTER1;   // 1章をクリアすると、全員ひらく
// スペシャルステージ（ライバルとコラボ）に共通のもの。n はシリーズ番号
const isSpSer = n => isFig(n) || isGuest(n) || isWeek(n), spKey = n => isWeek(n) ? 'w' + n : isGuest(n) ? guestKey(n) : rivalKey(n), spOpen = (save, n) => isWeek(n) ? weekOpen(save) && (weekNow() === +n || killsOf(save, 'w' + n) > 0) : isGuest(n) ? guestOpen(save) : rivalOpen(save, n), spName = n => isWeek(n) ? ROBO5[n - 30] : isGuest(n) ? GUESTS[n].name : FIGURES[n].boss, spWhen = (save, n) => isWeek(n) ? `${weekOf(n)}曜日` : isGuest(n) ? '1章のあと' : `${rivalCh(save, n)}章のあと`;
// 強さは、クリアしたいちばん先のステージをもとにする
const COLLAB = { core: 1.1, part: 1.1, atk: 1, mob: .9, screws: 1.15 };
const guestStage = save => Math.max(CHAPTER1, save.cleared);
function guestDef(save, n) {
  const f = GUESTS[n], d = STAGES[guestStage(save)], b = d.boss, R = Math.round, m = { ...d.mob, hp: R(d.mob.hp * COLLAB.mob), atk: R(d.mob.atk * COLLAB.mob) }, foe = (i, t) => ({ ...m, name: f.mobs[i][0], armor: f.mobs[i][1], type: f.mobs[i][2], art: `c${n}${t}` });
  return { ...d, name: f.place, land: f.land, rival: +n, scene: 'c' + n, waves: [2, 2, 1], mids: 1, mob: foe(0, 'a'), mob2: foe(1, 'b'), mid: { ...foe(2, 'c'), ...MID, hp: R(m.hp * MID.hp), atk: R(m.atk * MID.atk), big: '大あばれ' }, screws: R(d.screws * COLLAB.screws),
    boss: { ...BOSS_BASE, interval: 2.8, name: f.name, armor: f.armor, type: f.type, big: f.big, core: R(b.core * COLLAB.core), part: R(b.part * COLLAB.part), atk: R(b.atk * COLLAB.atk), move: f.move } };
}
const spDef = (save, n) => isWeek(n) ? weekDef(save, n) : isGuest(n) ? guestDef(save, n) : rivalDef(save, n);
