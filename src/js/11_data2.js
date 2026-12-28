// 2〜4章（ステージ7〜20）のデータ。形は 10_data.js と同じ
// ---- わざ
Object.assign(ARTS, {
  freeze: { name: '凍結', v: .08, pc: 1, text: '当てると8秒間、敵の動きが{v}%おそくなる（4回まで重なる）' },
  ward: { name: '受け身', v: .3, pc: 1, text: '当てると、次に受けるダメージ−{v}%' },
  roll: { name: '回転', v: .08, pc: 1, text: '続けて使うほど速くなる。次までの待ち−{v}%（4回まで）' },
  luck: { name: 'くじ', v: 2.1, kv: 2.6, text: '威力が、撃つたびに0.5〜{v}倍で変わる' },
  pierce: { name: '貫通', v: .4, pc: 1, text: '狙った部位の奥まで届く。どうたいにも{v}%のダメージ' },
  exec: { name: 'とどめ', v: .8, pc: 1, text: '狙った部位が傷ついているほど強い（最大＋{v}%）' },
  spring: { name: 'ぜんまい', v: .11, pc: 1, text: '前に撃ってから1秒たつごとに、威力＋{v}%（8秒まで）' },
  over: { name: '過熱', v: .13, pc: 1, text: '撃つたび威力＋{v}%（5回まで）。どうたいも1.5%傷つく' },
  spore: { name: '胞子', v: .055, pc: 1, text: '当てると12秒間、敵の攻撃力−{v}%（5回まで重なる）' },
  tick: { name: '早回し', v: 1.4, text: '当てると、あたまのスキルの休みが{v}秒ちぢむ' },
  mirror: { name: '反射', v: .3, pc: 1, text: '当てると5秒間、受けたダメージの{v}%をはね返す' },
  drone: { name: '子機', v: .27, pc: 1, text: '子機が8秒間飛び、2秒ごとに威力の{v}%で同じ部位を撃つ（2機まで）' },
  chance: { name: '横やり', v: .7, pc: 1, text: '敵が大技をためている間、威力＋{v}%' },
  sun: { name: '日光', v: .55, pc: 1, text: '必殺ゲージがたまっているほど強い（最大＋{v}%）' },
  patch: { name: 'ツギハギ', v: .07, pc: 1, text: '付けている系列の種類1つごとに、威力＋{v}%' },
});
Object.assign(TRAITS, {
  icy: { name: '氷のかまえ', v: .35, pc: 1, text: 'ガードすると、次の攻撃の威力＋{v}%' },
  snow: { name: '雪だるま', v: .025, pc: 1, text: '攻撃を当てるたび、威力＋{v}%（12回まで）' },
  fang: { name: '氷のきば', v: .14, pc: 1, text: '腕の会心＋{v}%' },
  aurora: { name: '極光', v: .35, pc: 1, text: 'スキルを使うと6秒間、受けるダメージ−{v}%' },
  mine: { name: '発破', v: .35, pc: 1, text: '自分の部位が壊れるたび、威力＋{v}%' },
  cloud: { name: '胞子の体', v: .03, pc: 1, text: '攻撃を受けるたび、敵の攻撃力−{v}%（6回まで）' },
  lava: { name: '溶けた体', v: 26, text: '攻撃を受けると、相手が燃える（6秒で{v}）' },
  glass: { name: 'はね返し', v: .3, pc: 1, text: '受けたダメージの{v}%を、いつもはね返す' },
  last: { name: '古代の守り', v: .3, pc: 1, text: 'どうたいが4割を切ると、受けるダメージ−{v}%' },
  wind: { name: '追い風', v: 1.6, text: '1秒ごとに、必殺ゲージ＋{v}' },
  lucky: { name: '幸運', v: .13, pc: 1, text: '{v}%で、受けるダメージが0になる' },
  bell: { name: '正時の鐘', v: .7, pc: 1, text: '5回動くごとに、次までの待ちが{v}%ちぢむ' },
  solar: { name: '太陽炉', v: .3, pc: 1, text: '必殺を使うと8秒間、威力＋{v}%' },
  bond: { name: 'つぎ目', v: .03, pc: 1, text: '付けている系列の種類1つごとに、受けるダメージ−{v}%' },
  spike: { name: 'スパイク', v: 0, kv: .04, pc: 1, text: '地形の「△」が「○」、「○」が「◎」になる' },
  dig: { name: 'ふみとどまり', v: 0.71, pc: 1, text: 'ガードで受けるダメージが、さらに−{v}%。必殺ゲージもたまりやすい' },
  glide: { name: 'すべり出し', v: 0.78, pc: 1, text: 'ガードのあとの行動は、待ちが{v}%短くなる' },
  hurry: { name: 'すきあり', v: 0.14, pc: 1, text: '敵が大技をためている間、速さ＋{v}%' },
  runaway: { name: '暴走', v: .16, pc: 1, text: 'どうたいが傷つくほど速い（最大＋{v}%）' },
  root: { name: '根はり', v: 0.19, pc: 1, text: 'どうたい以外の部位が受けるダメージ−{v}%' },
  tread: { name: '火の足あと', v: 60, text: '攻撃をよけると、相手が燃える（6秒で{v}）' },
  after: { name: '残像', v: 1, kv: 2, text: '戦いのはじめ、{v}回までの攻撃を必ずよける（大技はのぞく）' },
  firm: { name: '地ならし', v: 0.09, pc: 1, text: 'いつでも、受けるダメージ−{v}%' },
  updraft: { name: '上昇気流', v: 0.05, pc: 1, text: '10秒ごとに、回避＋{v}%（4回まで）' },
  fluffy: { name: 'ふわり', v: 0.7, pc: 1, text: '大技も、回避の{v}%の確率でよける' },
  windup: { name: 'ねじまき', v: .03, pc: 1, text: '戦いが10秒つづくごとに、速さ＋{v}%（5回まで）' },
  sunset: { name: '日の出', v: 0.15, pc: 1, text: '必殺を使ったあとの待ちが{v}%短くなる' },
  step: { name: 'つぎあし', v: .01, pc: 1, text: '付けている系列の種類1つごとに、速さ＋{v}%' },
});
// ---- パーツ。1系列＝[あたま, みぎうで, ひだりうで, どうたい, きゃくぶ]
//   buf = { 項目: 強さ } を sec 秒。項目は cut=受けるダメージ減 power=威力 weak=敵の攻撃減 vuln=敵が受けるダメージ増 mirror=はね返し haste=速さ
const NEW_PARTS = {
  7: [{ name: '砕氷ヘッド', skill: 'buf', act: '氷のよろい', desc: '6秒間、受けるダメージ−50%', buf: { cut: .5 }, sec: 6, wait: .5, cool: 14.1 },
    { name: 'ラムパンチ', type: '格闘', art: 'pierce', power: 72, wait: 3.4, aim: .65 }, { name: 'つぶてキャノン', type: '射撃', art: 'freeze', power: 19.1, wait: 2.0, aim: .9 },
    { name: '砕氷ボディ', armor: '重装', pas: 'icy', act: '氷山くずし', desc: '大ダメージ。5秒間、受けるダメージ−40%', power: 193, wait: 2.4, buf: { cut: .4 }, sec: 5 }, { name: '砕氷そり', pas: 'spike', land: terrain('○', '◎', '○', '△') }],
  8: [{ name: 'パトランプ', skill: 'buf', act: '除雪開始', desc: '8秒間、威力＋35%', buf: { power: .35 }, sec: 8, wait: .5, cool: 13.4 },
    { name: 'ロータリー', type: '格闘', art: 'multi', n: 4, power: 14.2, wait: 2.8, aim: .65 }, { name: 'ゆきだまガン', type: '射撃', art: 'ward', power: 19.5, wait: 2.0, aim: .9 },
    { name: 'ユキカキボディ', armor: '軽装', pas: 'snow', act: '大なだれ', desc: '敵の全部位にダメージ。敵の行動も1秒おくらせる', power: 50, wait: 2.4, all: true, push: 1 }, { name: 'スノーキャタピラ', pas: 'dig', land: terrain('○', '△', '◎', '△') }],
  9: [{ name: 'ツララヘッド', skill: 'crit', act: '見切り', desc: '次の腕攻撃3回が、必ず会心', times: 3, wait: .5, cool: 15.4 },
    { name: 'つららランス', type: '格闘', art: 'exec', power: 47, wait: 3.0, aim: .7 }, { name: 'れいとうスプレー', type: 'ビーム', art: 'roll', power: 31.9, wait: 2.0, aim: .9 },
    { name: 'ツララボディ', armor: 'バリア', pas: 'fang', act: 'つらら雨', desc: 'ランダムな部位に6連撃', power: 61, wait: 2.4, multi: 6 }, { name: 'スケートあし', pas: 'glide', land: terrain('◎', '○', '△', '○') }],
  10: [{ name: 'レーダードーム', skill: 'buf', act: 'かく乱電波', desc: '8秒間、敵の攻撃−35%', buf: { weak: .35 }, sec: 8, wait: .5, cool: 19.4 },
    { name: 'オーロラカーテン', type: 'ビーム', art: 'mirror', power: 71, wait: 3.0, aim: .65 }, { name: 'ドローンポート', type: 'ビーム', art: 'drone', power: 35.8, wait: 2.2, aim: .9 },
    { name: 'オーロラコア', armor: 'バリア', pas: 'aurora', act: 'オーロラの幕', desc: '大ダメージ。8秒間、敵の攻撃−35%', power: 100, wait: 2.4, buf: { weak: .35 }, sec: 8 }, { name: 'スノーモービル', pas: 'hurry', land: terrain('◎', '△', '○', '○') }],
  11: [{ name: 'ヘッドランプ', skill: 'buf', act: '急所てらし', desc: '7秒間、敵が受けるダメージ＋30%', buf: { vuln: .3 }, sec: 7, wait: .5, cool: 11.5 },
    { name: 'ツルハシ', type: '格闘', art: 'charge', power: 42, wait: 3.0, aim: .7 }, { name: 'ダイナマイト', type: '射撃', art: 'blast', power: 41, wait: 2.4, aim: .9 },
    { name: 'トロッコボディ', armor: '軽装', pas: 'mine', act: '大脱線', desc: 'とても大きなダメージ。自分のどうたいも5%傷つく', power: 450, wait: 2.4, self: .05 }, { name: 'トロッコ車輪', pas: 'runaway', land: terrain('○', '△', '◎', '○') }],
  12: [{ name: 'カサヘッド', skill: 'burnall', act: 'ほうしの雨', desc: '敵全体に、6秒かけてダメージ', power: 78, wait: .8, cool: 11 },
    { name: 'キノコハンマー', type: '格闘', art: 'spore', power: 46, wait: 3.0, aim: .65 }, { name: 'ほうしスプレー', type: '射撃', art: 'acid', power: 21.9, wait: 2.0, aim: .9 },
    { name: 'キノコボディ', armor: 'バリア', pas: 'cloud', act: '大ほうし', desc: '敵の全部位にダメージ。6秒間、敵が燃えるように傷つく', power: 60, wait: 2.4, all: true, burn: 90 }, { name: 'キノコあし', pas: 'root', land: terrain('○', '◎', '○', '△') }],
  13: [{ name: 'ルツボヘッド', skill: 'blood', act: '血わき', desc: 'どうたいの耐久を2%使い、必殺ゲージを満タンにする', gain: 100, self: .02, wait: .3, cool: 10 },
    { name: 'ヨウガンほう', type: 'ビーム', art: 'over', power: 68, wait: 3.0, aim: .65 }, { name: 'スラグガン', type: '射撃', art: 'reck', power: 61, wait: 2.0, aim: .9 },
    { name: '溶鉱炉ボディ', armor: '重装', pas: 'lava', act: '噴火', desc: '敵の全部位に大ダメージ。自分のどうたいも3%傷つく', power: 115, wait: 2.4, all: true, self: .03 }, { name: '溶岩ローラー', pas: 'tread', land: terrain('◎', '△', '○', '○') }],
  14: [{ name: 'プリズムヘッド', skill: 'buf', act: '鏡の光', desc: '7秒間、受けたダメージの60%をはね返す', buf: { mirror: .6, cut: .2 }, sec: 7, wait: .5, cool: 9.3 },
    { name: '水晶ライフル', type: 'ビーム', art: 'pierce', power: 66, wait: 3.2, aim: .75 }, { name: 'プリズムショット', type: 'ビーム', art: 'multi', n: 3, power: 13.7, wait: 2.0, aim: .9 },
    { name: '水晶ボディ', armor: 'バリア', pas: 'glass', act: '全反射', desc: '大ダメージ。6秒間、受けたダメージの70%をはね返す', power: 291, wait: 2.4, buf: { mirror: .7 }, sec: 6 }, { name: '水晶あし', pas: 'after', land: terrain('○', '○', '◎', '△') }],
  15: [{ name: '石像ヘッド', skill: 'wall', act: '石の守り', desc: 'ダメージを代わりに受ける壁を張る', power: 12, wait: .5, cool: 17 },
    { name: '石のこぶし', type: '格闘', art: 'ward', power: 57, wait: 3.4, aim: .65 }, { name: 'いかずちの輪', type: 'ビーム', art: 'chance', power: 37.4, wait: 2.0, aim: .9 },
    { name: '石のどうたい', armor: '重装', pas: 'last', act: '地ひびき', desc: 'ダメージ。敵の行動を2.4秒おくらせる', power: 91, wait: 2.4, push: 2.4 }, { name: '石柱あし', pas: 'firm', land: terrain('◎', '○', '○', '△') }],
  16: [{ name: '風見ヘッド', skill: 'dodge', act: '風よみ', desc: '次の攻撃を1回、必ずよける（大技はのぞく）', times: 1, wait: .4, cool: 18 },
    { name: 'かざぐるま', type: '射撃', art: 'roll', power: 55, wait: 3.0, aim: .65 }, { name: 'つむじ風', type: '射撃', art: 'stun', power: 32.1, wait: 2.0, aim: .9 },
    { name: '風車ボディ', armor: '軽装', pas: 'wind', act: '大竜巻', desc: '敵の全部位にダメージ。6秒間、速さ＋35%', power: 89, wait: 2.4, all: true, buf: { haste: .35 }, sec: 6 }, { name: 'タケトンボ', pas: 'updraft', land: terrain('○', '○', '△', '◎') }],
  17: [{ name: 'ピエロヘッド', skill: 'random', act: 'びっくり箱', desc: '良いことが1つ、ランダムで起きる', sec: 8, wait: .4, cool: 18.4 },
    { name: 'びっくりパンチ', type: '格闘', art: 'luck', power: 53, wait: 3.0, aim: .65 }, { name: 'ふうせんバズーカ', type: '射撃', art: 'homing', power: 57, wait: 2.2, aim: .9 },
    { name: '回転木馬ボディ', armor: '軽装', pas: 'lucky', act: '大当たり', desc: '狙った部位に、0.6〜2.2倍で変わる大ダメージ', power: 154, wait: 2.4, luck: [.6, 2.2] }, { name: 'ふうせんあし', pas: 'fluffy', land: terrain('○', '○', '○', '◎') }],
  18: [{ name: 'ハトどけい', skill: 'buf', act: 'おしらせ', desc: '6秒間、速さ＋50%', buf: { haste: .5 }, sec: 6, wait: .4, cool: 16.5 },
    { name: 'ふりこハンマー', type: '格闘', art: 'spring', power: 49, wait: 3.4, aim: .65 }, { name: 'とけいの針', type: '射撃', art: 'tick', power: 36.4, wait: 2.0, aim: .9 },
    { name: 'とけいボディ', armor: '重装', pas: 'bell', act: '時間停止', desc: 'ダメージ。敵の時間を3.6秒止める', power: 22.5, wait: 2.0, push: 3.6 }, { name: 'ゼンマイあし', pas: 'windup', land: terrain('◎', '△', '○', '○') }],
  19: [{ name: '日輪ヘッド', skill: 'shine', act: '日光砲', desc: '必ず当たる大ダメージ。6秒間、敵の命中も下がる', power: 72, buf: { weak: .2 }, sec: 6, wait: 1.6, cool: 16.9 },
    { name: 'たいようほう', type: 'ビーム', art: 'sun', power: 64, wait: 3.2, aim: .65 }, { name: 'フレアリング', type: 'ビーム', art: 'burn', power: 27.8, wait: 2.0, aim: .9 },
    { name: '太陽ボディ', armor: '軽装', pas: 'solar', act: '太陽フレア', desc: '大ダメージ。さらに6秒間燃やす', power: 155, wait: 2.4, burn: 90 }, { name: '日の出ウイング', pas: 'sunset', land: terrain('◎', '△', '○', '◎') }],
  20: [{ name: 'はじまりの面', skill: 'buf', act: '号令', desc: '8秒間、威力・速さ＋15%、受けるダメージ−15%', buf: { power: .15, haste: .15, cut: .15 }, sec: 8, wait: .5, cool: 20 },
    { name: 'つぎはぎの剣', type: '格闘', art: 'patch', power: 48, wait: 3.0, aim: .7 }, { name: '糸車の光', type: 'ビーム', art: 'exec', power: 32.1, wait: 2.0, aim: .9 },
    { name: 'はじまりの核', armor: 'バリア', pas: 'bond', act: '総攻撃', desc: '狙った部位に、必ず会心の4連撃', power: 21.8, wait: 2.4, volley: 4 }, { name: 'つぎあし', pas: 'step', land: terrain('○', '○', '○', '◎') }],
};
// 細かいステータス：みぎうで[命中,会心,破壊力,重さ] ひだりうで[同じ] あたま[索敵,重さ] どうたい[必要ゲージ,防御,重さ] きゃくぶ[速さ,回避,積載]
const NEW_SPEC = {
  7: [[84, 8, 105, 20], [88, 8, 95, 11], [8, 11], [100, 6, 33], [100, 7, 90]], 8: [[85, 10, 105, 18], [88, 8, 90, 10], [9, 9], [98, 3, 27], [100, 9, 96]],
  9: [[88, 14, 100, 13], [92, 10, 90, 10], [11, 7], [95, 2, 23], [102, 15, 68]], 10: [[86, 8, 95, 16], [92, 8, 90, 11], [14, 9], [100, 5, 27], [103, 12, 76]],
  11: [[82, 14, 115, 17], [86, 8, 105, 12], [12, 8], [100, 3, 26], [100, 7, 90]], 12: [[84, 6, 95, 15], [90, 6, 90, 8], [9, 8], [98, 5, 24], [100, 10, 84]],
  13: [[84, 8, 100, 20], [86, 10, 105, 14], [8, 11], [100, 4, 34], [100, 10, 90]], 14: [[90, 12, 95, 14], [92, 12, 90, 9], [12, 8], [100, 4, 26], [100, 6, 72]],
  15: [[82, 6, 110, 22], [88, 8, 95, 12], [8, 12], [100, 8, 36], [98, 6, 104]], 16: [[86, 12, 95, 12], [90, 8, 90, 8], [12, 6], [98, 2, 21], [103, 14, 66]],
  17: [[84, 12, 100, 13], [100, 8, 95, 10], [9, 7], [98, 2, 23], [101, 17, 64]], 18: [[84, 10, 110, 19], [92, 12, 90, 9], [10, 9], [100, 5, 32], [100, 9, 82]],
  19: [[86, 8, 95, 17], [90, 8, 90, 11], [9, 10], [98, 3, 27], [102, 12, 76]], 20: [[86, 12, 100, 15], [90, 12, 95, 10], [11, 8], [100, 5, 27], [99, 12, 80]],
};
function addSeries(n, parts) {
  const [aR, aL, he, bo, le] = NEW_SPEC[n], sp = { head: { sens: he[0], wt: he[1] }, armR: { hit: aR[0], crit: aR[1], brk: aR[2], wt: aR[3] }, armL: { hit: aL[0], crit: aL[1], brk: aL[2], wt: aL[3] }, body: { need: bo[0], def: bo[1], wt: bo[2] }, legs: { spd: le[0], eva: le[1], load: le[2] } };
  SLOTS.forEach((s, i) => { const id = `${s}_0${n}`, p = PARTS[id] = { slot: s, series: +n, power: 0, ...parts[i], ...sp[s], id, hp: HP_BASE[s] }; if (p.art) p.act = ARTS[p.art].name; });
}
for (const n in NEW_PARTS) addSeries(n, NEW_PARTS[n]);
SERIES.push('コオリ', 'ユキカキ', 'ツララ', 'オーロラ', 'トロッコ', 'キノコ', 'マグマ', 'スイショウ', 'イセキ', 'カザグルマ', 'ユウエンチ', 'トケイ', 'タイヨウ', 'ハジマリ');
Object.assign(SET_TEXT, {
  7: ['受けるダメージ−7%', '耐久7割以上で威力＋20%'], 8: ['耐久＋8%', '大技のダメージ−35%'], 9: ['会心＋8%', '会心が2.15倍になる'], 10: ['スキル再使用−2秒', '敵の速さ−10%'],
  11: ['威力＋6%', '耐久半分以下で威力＋30%'], 12: ['敵の攻撃−6%', '炎上・酸の効果1.5倍'], 13: ['自分の反動が半分', '威力＋13%'], 14: ['狙い・命中＋8%', '受けた20%をはね返す'],
  15: ['耐久＋9%', '10秒ごとに威力＋4%'], 16: ['速さ＋6%', '回避＋10%'], 17: ['会心＋8%', '腕が13%で2回攻撃'], 18: ['必殺ゲージ＋13%', '5回に1回、すぐ動ける'],
  19: ['威力＋6%', '必殺の効果＋35%'], 20: ['威力・速さ＋4%', '被ダメージ−8% 威力＋8%'],
});
// ---- ステージ。強さは [コア, 部位, 攻撃, ザコの耐久, ザコの攻撃]
const NEW_POWER = {
  7: [3150, 530, 47, 235, 18], 8: [3450, 570, 44, 255, 21], 9: [3950, 660, 51, 290, 23], 10: [4800, 780, 68, 340, 26],
  11: [5100, 850, 70, 380, 30], 12: [6100, 1010, 89, 460, 35], 13: [6150, 1000, 97, 470, 36], 14: [6700, 1100, 93, 510, 40], 15: [8400, 1380, 127, 600, 47],
  16: [9400, 1580, 117, 720, 54], 17: [11600, 1950, 153, 880, 66], 18: [13450, 2250, 193, 1000, 77], 19: [16800, 2820, 219, 1250, 95], 20: [21000, 3500, 262, 1480, 110],
};
const stage = (n, name, land, boss, mob) => { const [core, part, atk, hp, ma] = NEW_POWER[n]; STAGES[n] = { name, land, screws: Math.round(97 * 1.09 ** (n - 6)), boss: { ...BOSS_BASE, core, part, atk, ...boss }, mob: { armor: boss.armor, type: boss.type, interval: 3.4, hp, atk: ma, ...mob } }; };
stage(7, '流氷の海', '水辺', { name: 'コオリワリン', armor: '重装', type: '格闘', interval: 3.0, big: '氷山くずし', move: { k: 'shield', name: '氷のかべ', need: 'armL', when: [6, 1], rate: .06, text: '攻撃を防ぐ氷の壁を張る' } }, { name: 'ペンゴロ' });
stage(8, 'ふぶき山', '悪路', { name: 'ユキカキング', armor: '軽装', type: '射撃', interval: 2.6, big: '大なだれ', move: { k: 'heavy', name: '雪づもり', need: 'armR', when: [4, 1], sec: 7, slow: .75, text: 'こちらの速さを7秒間25%下げる' } }, { name: 'ユキダルン' });
stage(9, 'つららの洞くつ', '平地', { name: 'ツララギア', armor: 'バリア', type: '格闘', interval: 2.4, bigEvery: 5, big: 'つらら雨', move: { k: 'twin', name: 'つらら落とし', need: 'armL', rate: .55, text: 'ふつうの攻撃が2か所に当たる' } }, { name: 'コウモリン' });
stage(10, 'オーロラ観測所', '空中', { name: 'キョッコーン', armor: 'バリア', type: 'ビーム', interval: 3.0, big: 'オーロラの幕', fire: .8, move: { k: 'glare', name: '光のゆらめき', need: 'head', when: [4, 1], sec: 7, rate: .25, text: 'こちらの命中を7秒間25%下げる' } }, { name: 'ゾンデン' });
stage(11, 'わすれられた坑道', '悪路', { name: 'トロッコング', armor: '軽装', type: '格闘', interval: 2.8, big: '大脱線', move: { k: 'chain', name: '二両目', need: 'legs', text: '大技のすぐ後に、もう1発来る' } }, { name: 'モグランプ' });
stage(12, 'きのこ地底湖', '水辺', { name: 'マッシュルドン', armor: 'バリア', type: '射撃', interval: 3.0, big: '大ほうし', move: { k: 'tired', name: 'しびれ胞子', need: 'head', when: [4, 1], sec: 8, rate: .25, text: 'こちらの威力を8秒間25%下げる' } }, { name: 'キノコロ' });
stage(13, 'マグマ製鉄所', '平地', { name: 'ドロドロス', armor: '重装', type: 'ビーム', interval: 3.2, big: '噴火', move: { k: 'lava', name: '溶岩ながし', need: 'armR', when: [4, 1], rate: 1.5, text: 'こちらのどうたいが6秒間燃える' } }, { name: 'ヒダネン' });
stage(14, '水晶の谷', '悪路', { name: 'クリスタロン', armor: 'バリア', type: 'ビーム', interval: 2.8, big: '全反射', move: { k: 'reflect', name: 'はね返す結晶', need: 'armL', when: [5, 1], sec: 4, rate: .12, text: '4秒間、与えたダメージの一部がはね返る' } }, { name: 'キラリン' });
stage(15, '古代の大炉', '平地', { name: 'オオイニシエ', armor: '軽装', type: '格闘', interval: 3.2, big: '地ひびき', fire: .8, move: { k: 'grow', name: '目ざめる力', need: 'head', when: [3, 1], rate: .12, text: '攻撃力がだんだん上がる' } }, { name: 'ハニワン' });
stage(16, '風車の丘', '悪路', { name: 'カザグルマー', armor: '軽装', type: '射撃', interval: 2.4, bigEvery: 5, big: '大竜巻', move: { k: 'gust', name: '突風', need: 'armR', when: [5, 1], rate: .5, text: '必殺ゲージを半分にする' } }, { name: 'タンポポン' });
stage(17, '雲の上の遊園地', '空中', { name: 'カーニバロン', armor: 'バリア', type: '射撃', interval: 2.8, big: '大当たり', move: { k: 'party', name: 'びっくり箱', need: 'head', when: [4, 1], sec: 6, rate: .2, slow: .8, text: 'いろいろなじゃまを、ランダムで1つしてくる' } }, { name: 'フーセン' });
stage(18, '大時計塔', '平地', { name: 'ハトドケイザー', armor: '重装', type: '格闘', interval: 3.0, big: '時間停止', move: { k: 'quick', name: '早送り', need: 'legs', when: [4, 1], sec: 6, rate: .6, text: '6秒間、攻撃の間隔が短くなる' } }, { name: 'ゼンマイン' });
stage(19, '人工太陽', '空中', { name: 'ヒマワリオン', armor: '軽装', type: 'ビーム', interval: 2.8, big: '太陽フレア', move: { k: 'repair', name: '日光浴', need: 'armL', when: [5, 1], rate: .04, text: 'コアを4%直す' } }, { name: 'ヒヨリン' });
stage(20, 'はじまりの工場', '空中', { name: 'ハジマリ', armor: '重装', type: 'ビーム', interval: 2.8, big: '総攻撃', fire: .78, move: { k: 'shift', name: 'ツギハギ装甲', need: 'head', when: [4, 1], text: '装甲のタイプが入れかわる' } }, { name: 'ナナシン' });
// ---- 章
const CHAPTERS = [null, { name: '地上', from: 1, to: 5, areas: 3, lv: 3 }, { name: '海と雪', from: 6, to: 10, areas: 4, lv: 4 }, { name: '地の底', from: 11, to: 15, areas: 4, lv: 4 }, { name: '天空', from: 16, to: 20, areas: 5, lv: 5, xp: 1.3 }];
// 章の最後のボス。最初に壊された部位で、そのあとの戦い方が変わる（1戦に1回）。i=攻撃の間 a=攻撃の強さ t=どうたいが受けるダメージ（どれも倍率）
const TURN = { head: { name: 'やみくも', text: '攻撃が速くなり、弱くなる', i: .85, a: .84 }, armR: { name: '片腕の本気', text: '攻撃がおそくなり、強くなる', i: 1.2, a: 1.18 }, armL: { name: '捨て身', text: '攻撃が強くなり、守りが弱くなる', i: 1, a: 1.12, t: 1.16 }, legs: { name: 'ふみとどまる', text: '守りがかたくなり、攻撃が弱くなる', i: 1, a: .86, t: .9 } };
const TURN_ST = [5, 10, 15, 20, 25], TURN_NOTE = '最初に壊した部位で、戦い方が変わる';
const chapterOf = st => CHAPTERS.findIndex((c, i) => i && st <= c.to), areasOf = st => st === 1 ? 2 : CHAPTERS[chapterOf(st)].areas;   // 最初のボスに早く会えるように、ステージ1だけ短い
const partIdsOf = st => SLOTS.map(s => `${s}_0${st}`);
