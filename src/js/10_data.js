// 数値・定義データ（数値の正本）
// 開いている機能。false のものは、画面・図鑑の数・抽選のどこにも出さない（moon=5章 gacha=ガチャ week=曜日のロボ）
// テスト版だけは、設定から一時的に切り替えられる（端末に OPEN_KEY で残し、開きなおしたときに読む）
const OPEN = { gacha: true, week: true, moon: true, se: true }, OPEN_KEY = 'tsugihagi-dev-open';
if (typeof document !== 'undefined' && document.getElementById('devBadge')) try { const o = JSON.parse(localStorage.getItem(OPEN_KEY)) || {}; for (const k in OPEN) if (typeof o[k] === 'boolean') OPEN[k] = o[k]; } catch (e) { /* 読めなければオフのまま */ }
// 系列の番号が、いまの版で出てよいものか。30〜34=5章、35〜46=ガチャの限定、47〜53=曜日
const openSer = n => n < 30 || (n < 35 ? OPEN.moon : n < 47 ? OPEN.gacha : OPEN.week);
const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;   // 端末の時刻での日付
const SLOTS = ['head', 'armR', 'armL', 'body', 'legs'];
const SLOT_NAME = { head: 'あたま', armR: 'みぎうで', armL: 'ひだりうで', body: 'どうたい', legs: 'きゃくぶ' };
const TOTSU_UP = 0.06;                  // ★1ごとの性能の伸び
const TOTSU_COST = [1, 2, 3, 5, 10];    // ★0→★1, ★1→★2 … に必要な数
const PICK_EVERY = 10;                  // 何回倒すごとに好きなパーツを選べるか
const DIRECT_AFTER = 3;                 // 何回倒すとボス直行できるか
const BREAK_WEIGHT = 3;                 // 壊した部位の選ばれやすさ
const EXTRA_DROP = .5;                  // 必ずの1個のほかに、壊した部位ごとに、もう1個落ちる確率
const BODY_DROP = .2;                   // 1〜3か所を壊して倒したとき、どうたいが、追加でもう1個落ちる確率
const TUNE_BASE = 5, TUNE_TOP = 15;     // 強化（ネジ）の上限は、これ＋★の数。★5だけは TUNE_TOP
const TUNE_BACK = .8;                   // 強化のやり直しで、もどるネジの割合
const tuneCost = lv => Math.round(20 * 1.35 ** lv);  // どのパーツも同じ
const SCRAP = 12;                       // 分解1個でもらえるネジ
const TITLE_AT = 3;                     // 同じ項目をこれだけ伸ばすと、名前と、キラキラの色が付く

// 相性。攻撃タイプ → 装甲タイプ
const AFF = {
  格闘: { 軽装: 1.0, 重装: 0.8, バリア: 1.3 },
  射撃: { 軽装: 1.3, 重装: 1.0, バリア: 0.8 },
  ビーム: { 軽装: 0.8, 重装: 1.3, バリア: 1.0 },
};
const DEF_SOFT = .5;                    // 受けるダメージの相性は、差をこの割合にやわらげる（1.3倍 → 1.15倍）
const TERRAIN_UP = { '◎': 1.12, '○': 1.0, '△': 0.9 };  // 脚の地形適性 → ゲージの速さ
const terrain = (a, b, c, d) => ({ 平地: a, 水辺: b, 悪路: c, 空中: d });

// ロボLv。ボスやエリアを越えると上がり、付けているパーツすべての威力と耐久に同じだけ効く
//   だから、パーツの基礎の強さには上下がない（拾ったばかりのパーツも、昔のパーツも、すぐ戦える）
const LEVEL = { up: .06, bend: 16, late: 1.028, max: OPEN.moon ? 115 : 99, need: 400, soft: .3 };  // bend のLvからは、1Lvごとに late 倍
// 熟練。使った行動のジャンルごとに伸びる。1Lvごとに＋1%、最後の1段だけ＋2%で、Lv10は＋10%。名前は、攻撃タイプ・必殺・スキル・ガード
//   use＝1回使うともらえる点 cap＝1戦でもらえる点の上限（ジャンルごと） need＝次のLvまでの点（first から、1Lvごとに up 倍）
const MASTER = { kinds: ['格闘', '射撃', 'ビーム', '必殺', 'スキル', 'ガード'], max: 10, step: .01, last: .02, use: { 必殺: 3, スキル: 2, ガード: 3 }, cap: 12, first: 30, up: 1.5, cool: 1, just: .15 };
const HP_BASE = { head: 60, armR: 60, armL: 60, body: 120, legs: 60 };

// わざ。腕の攻撃に付く。v は強さ、kv は「改」のときの強さ（省くと1.35倍）。text の {v} に入る。pc は%で見せる
const ARTS = {
  combo: { name: 'コンボ', v: .08, pc: 1, text: '同じ部位を狙い続けると、当てるたびに威力＋{v}%（5回まで）' },
  reck: { name: '捨て身', v: .07, kv: .045, pc: 1, text: 'とても強いが、撃つたびに自分の腕も{v}%傷つく' },
  blast: { name: 'なぎ払い', v: .45, pc: 1, text: 'ほかの2か所にも、{v}%のダメージ' },
  multi: { name: '連射', v: 0, text: '{n}回当たる。会心や酸と相性がよい' },
  stun: { name: 'しびれ', v: .45, text: '当てると、敵の行動が{v}秒おくれる' },
  burn: { name: 'ナパーム', v: 1, pc: 1, text: '火がつき、6秒かけて威力の{v}%を追加' },
  homing: { name: 'ミサイル', v: 1.5, kv: .8, text: '必ず当たり、バリアもかわしも無視。{v}秒あとに着弾する' },
  crush: { name: '解体', v: .45, pc: 1, text: 'どうたい以外の部位に、さらに＋{v}%' },
  charge: { name: 'ため撃ち', v: 2.35, kv: 2.7, text: '1回ためて、次に{v}倍で撃つ' },
  mark: { name: '照準', v: .25, pc: 1, text: '当てると、次の「みぎうで」が必中になり、会心＋{v}%' },
  acid: { name: '酸', v: .09, pc: 1, text: '装甲を溶かす。10秒間、受けるダメージ＋{v}%（4回まで重なる）' },
  sure: { name: '集光', v: 0, kv: .1, pc: 1, text: '命中が高く、不利な装甲にも弱くならない' },
  smoke: { name: '煙幕', v: .18, pc: 1, text: '当てると、5秒間 自分の回避＋{v}%' },
};
// どうたい・きゃくぶの特徴
const TRAITS = {
  grit: { name: 'ねばり', v: .45, pc: 1, text: '1回だけ、倒れるダメージを耐えて{v}%回復' },
  rage: { name: '逆境', v: .45, pc: 1, text: 'どうたいが傷つくほど、威力が上がる（最大＋{v}%）' },
  brace: { name: 'がっちり', v: 32, text: 'ガードで受けると、必殺ゲージ＋{v}' },
  heat: { name: '暖機運転', v: .025, pc: 1, text: 'ガードせずに動くたび、速さ＋{v}%（8回まで）' },
  static: { name: '帯電', v: .7, text: '攻撃を受けると、相手の行動が{v}秒おくれる' },
  flow: { name: '整流', v: 5, text: '攻撃を当てるたび、必殺ゲージをさらに＋{v}' },
  film: { name: '水の膜', v: 13, kv: 9, text: '{v}秒ごとに1回、受けるダメージが半分になる' },
  plant: { name: 'ふんばり', v: 0.35, pc: 1, text: '大技で受けるダメージ−{v}%' },
  steady: { name: 'すえ置き', v: 0.14, pc: 1, text: '腕の狙いと命中＋{v}%' },
  slip: { name: 'すべり', v: 45, text: '攻撃をよけると、必殺ゲージ＋{v}' },
  bounce: { name: 'はね返り', v: 40, text: '攻撃をよけると、すぐに反撃する（威力{v}）' },
  float: { name: '浮遊', v: 0.45, kv: .3, pc: 1, text: '攻撃をよけると、次に動くまでの待ちが{v}%になる' },
  rush: { name: '急発進', v: 0.14, pc: 1, text: '戦いが始まってから12秒間、速さ＋{v}%' },
  dive: { name: 'もぐり', v: 0.057, pc: 1, text: '攻撃を受けるたび回避＋{v}%。よけると元に戻る' },
};

// wait = 行動したあと、次のゲージがたまるまでの秒数。aim = 狙った部位に当たる確率。威力はロボLv1のときの値
const PARTS = {
  head_00: { slot: 'head', series: 0, name: 'ブリキヘッド', skill: 'headbutt', act: 'ずつき', desc: '必ず当たる中ダメージ', power: 90, wait: 2.0, cool: 7 },
  armR_00: { slot: 'armR', series: 0, name: 'ブリキパンチ', type: '格闘', art: 'combo', power: 60, wait: 3.0, aim: 0.65 },
  armL_00: { slot: 'armL', series: 0, name: 'マメでっぽう', type: '射撃', art: 'multi', n: 2, power: 21.6, wait: 2.0, aim: 0.9 },
  body_00: { slot: 'body', series: 0, name: 'ブリキボディ', armor: '軽装', pas: 'grit', act: '全力タックル', desc: '狙った部位に大ダメージ', power: 154, wait: 2.4 },
  legs_00: { slot: 'legs', series: 0, name: 'ブリキのあし', pas: 'plant', land: terrain('○', '○', '○', '△') },
  head_01: { slot: 'head', series: 1, name: 'サーチライト', skill: 'search', act: 'サーチ', desc: '次の5回、必ず狙った部位に当たり、会心＋25%', power: 0, wait: 0.4, cool: 11 },
  armR_01: { slot: 'armR', series: 1, name: 'ドリルアーム', type: '格闘', art: 'reck', power: 90, wait: 3.4, aim: 0.65 },
  armL_01: { slot: 'armL', series: 1, name: 'ショベルクロー', type: '格闘', art: 'crush', power: 37.5, wait: 2.0, aim: 0.9 },
  body_01: { slot: 'body', series: 1, name: 'ドリルコア', armor: '軽装', pas: 'rage', act: 'ドリル突進', desc: '狙った部位に大ダメージ', power: 169, wait: 2.4 },
  legs_01: { slot: 'legs', series: 1, name: 'キャタピラ', pas: 'steady', land: terrain('○', '△', '◎', '△') },
  head_02: { slot: 'head', series: 2, name: '汽笛ヘッド', skill: 'stun', act: '汽笛', desc: '敵の行動を2秒おくらせる', power: 0, wait: 0.8, cool: 10, stun: 2 },
  armR_02: { slot: 'armR', series: 2, name: 'クレーンフック', type: '格闘', art: 'blast', power: 83, wait: 4.3, aim: 0.65 },
  armL_02: { slot: 'armL', series: 2, name: 'アンカーガン', type: '射撃', art: 'charge', power: 38.2, wait: 2.4, aim: 0.9 },
  body_02: { slot: 'body', series: 2, name: 'コンテナボディ', armor: 'バリア', pas: 'brace', act: '鉄球落とし', desc: '大ダメージ。どうたい以外には1.5倍', power: 173, wait: 2.4, partMul: 1.5 },
  legs_02: { slot: 'legs', series: 2, name: 'スクリュー', pas: 'slip', land: terrain('△', '◎', '△', '○') },
  head_03: { slot: 'head', series: 3, name: 'ウッドアイ', skill: 'half', act: 'はやわざ', desc: '次の2回、行動後の待ちが半分', power: 0, wait: 0.6, cool: 11.7, times: 2 },
  armR_03: { slot: 'armR', series: 3, name: 'チェーンソー', type: '格闘', art: 'multi', n: 3, power: 17, wait: 2.6, aim: 0.65 },
  armL_03: { slot: 'armL', series: 3, name: 'ネイルガン', type: '射撃', art: 'mark', power: 21, wait: 1.5, aim: 0.9 },
  body_03: { slot: 'body', series: 3, name: 'エンジンボディ', armor: '軽装', pas: 'heat', act: '乱れ切り', desc: 'ランダムな部位に5連撃', power: 47, wait: 2.4, multi: 5 },
  legs_03: { slot: 'legs', series: 3, name: 'バネあし', pas: 'bounce', land: terrain('◎', '○', '○', '○') },
  head_04: { slot: 'head', series: 4, name: 'コイルヘッド', skill: 'slow', act: '磁気あらし', desc: '7秒間、敵を35%おそくする', power: 0, wait: 0.8, cool: 12.1, sec: 7, slow: 0.65 },
  armR_04: { slot: 'armR', series: 4, name: 'ライトニング', type: 'ビーム', art: 'stun', power: 58, wait: 3.0, aim: 0.65 },
  armL_04: { slot: 'armL', series: 4, name: 'アークトーチ', type: 'ビーム', art: 'acid', power: 24.7, wait: 2.0, aim: 0.9 },
  body_04: { slot: 'body', series: 4, name: 'ダイナモコア', armor: 'バリア', pas: 'static', act: '大放電', desc: '敵の全部位にダメージ', power: 84, wait: 2.4, all: true },
  legs_04: { slot: 'legs', series: 4, name: 'マグレブ', pas: 'float', land: terrain('○', '○', '△', '◎') },
  head_05: { slot: 'head', series: 5, name: '管制ヘッド', skill: 'missile', act: 'ミサイル', desc: '敵の全部位にダメージ', power: 50, wait: 1.8, cool: 10.4, all: true },
  armR_05: { slot: 'armR', series: 5, name: 'ロケットランチャー', type: '射撃', art: 'burn', power: 68, wait: 4.2, aim: 0.65 },
  armL_05: { slot: 'armL', series: 5, name: 'レーザーカッター', type: 'ビーム', art: 'sure', power: 53, wait: 2.4, aim: 0.95 },
  body_05: { slot: 'body', series: 5, name: 'ロケットコア', armor: '重装', pas: 'flow', act: 'フルブースト', desc: '5秒間、ゲージの速さが2倍', power: 0, wait: 0.6, boost: 5 },
  legs_05: { slot: 'legs', series: 5, name: 'ブースター', pas: 'rush', land: terrain('◎', '○', '△', '◎') },
  head_06: { slot: 'head', series: 6, name: 'ソナーヘッド', skill: 'sonar', act: 'ソナー', desc: '10秒間、命中＋15%・会心＋30%', power: 0, wait: 0.4, cool: 7, sec: 10 },
  armR_06: { slot: 'armR', series: 6, name: 'ギョライポッド', type: '射撃', art: 'homing', power: 92, wait: 3.4, aim: 0.7 },
  armL_06: { slot: 'armL', series: 6, name: 'スミふきアーム', type: '射撃', art: 'smoke', power: 33, wait: 2.0, aim: 0.9 },
  body_06: { slot: 'body', series: 6, name: 'せんすいボディ', armor: '重装', pas: 'film', act: '水圧砲', desc: '大ダメージ。敵の行動も1.2秒おくらせる', power: 129, wait: 2.4, push: 1.2 },
  legs_06: { slot: 'legs', series: 6, name: 'ひれあし', pas: 'dive', land: terrain('○', '◎', '○', '△') },
};
// パーツごとの細かいステータス。hit=命中 crit=会心 brk=破壊力（部位への強さ） wt=重さ sens=索敵（腕の命中に足す） need=必殺に要るゲージ def=防御 spd=速さ eva=回避 load=積載
const SPEC = {
  armR: [{ hit: 84, crit: 8, brk: 100, wt: 12 }, { hit: 84, crit: 8, brk: 110, wt: 16 }, { hit: 82, crit: 8, brk: 105, wt: 20 }, { hit: 86, crit: 14, brk: 100, wt: 14 }, { hit: 88, crit: 8, brk: 95, wt: 15 }, { hit: 84, crit: 8, brk: 100, wt: 18 }, { hit: 100, crit: 6, brk: 95, wt: 17 }],
  armL: [{ hit: 88, crit: 10, brk: 95, wt: 8 }, { hit: 86, crit: 6, brk: 100, wt: 10 }, { hit: 88, crit: 10, brk: 100, wt: 13 }, { hit: 90, crit: 10, brk: 90, wt: 9 }, { hit: 88, crit: 6, brk: 90, wt: 11 }, { hit: 100, crit: 10, brk: 95, wt: 12 }, { hit: 90, crit: 6, brk: 90, wt: 9 }],
  head: [{ sens: 9, wt: 7 }, { sens: 12, wt: 8 }, { sens: 9, wt: 10 }, { sens: 10, wt: 7 }, { sens: 8, wt: 9 }, { sens: 9, wt: 12 }, { sens: 14, wt: 9 }],
  body: [{ need: 100, def: 0, wt: 22 }, { need: 100, def: 2, wt: 24 }, { need: 95, def: 13, wt: 30 }, { need: 88, def: 2, wt: 22 }, { need: 100, def: 6, wt: 28 }, { need: 100, def: 3, wt: 30 }, { need: 100, def: 3, wt: 32 }],
  legs: [{ spd: 102, eva: 10, load: 72 }, { spd: 101, eva: 9, load: 100 }, { spd: 101, eva: 17, load: 78 }, { spd: 100, eva: 14, load: 68 }, { spd: 102, eva: 15, load: 74 }, { spd: 100, eva: 8, load: 82 }, { spd: 98, eva: 8, load: 80 }],
};
for (const id in PARTS) { const p = PARTS[id]; Object.assign(p, SPEC[p.slot][p.series], { id, hp: HP_BASE[p.slot] }); if (p.art) { p.act = ARTS[p.art].name; } }

// ステータスの決まり。mul=割合で伸びる add=そのまま足す。tune=チューニング1回の伸び。title と col は、3回伸ばしたときの呼び名と色
const STAT = {
  power: { name: '威力', mul: 1, tune: .035, title: '剛力', col: '#e2402a' },
  wait: { name: '次まで', mul: 1, tune: -.025, less: 1, title: '早業', col: '#f2b01e' },
  aim: { name: '狙い', tune: 4, max: 100, unit: '%', title: '必中', col: '#2f8fe0' },
  hit: { name: '命中', tune: 4, max: 110, unit: '%', title: '百発', col: '#38b6c8' },
  crit: { name: '会心', tune: 4, max: 70, unit: '%', title: '一撃', col: '#8a3fd1' },
  brk: { name: '破壊力', tune: 9, unit: '%', title: '解体', col: '#8c5a2b' },
  eff: { name: '効果', mul: 1, tune: .06, title: '冴えた', col: '#8a3fd1' },
  cool: { name: '再使用', mul: 1, tune: -.05, less: 1, unit: '秒', title: '早口', col: '#f2b01e' },
  sens: { name: '索敵', tune: 2, max: 30, title: '千里眼', col: '#2f8fe0' },
  sp: { name: '必殺', mul: 1, tune: .05, title: '豪快', col: '#e2402a' },
  need: { name: '必要ゲージ', tune: -4, min: 50, less: 1, title: '気合', col: '#f2b01e' },
  def: { name: '防御', tune: 2, max: 45, unit: '%', title: '鉄壁', col: '#5d6f86' },
  spd: { name: '速さ', tune: 2, unit: '%', title: '俊足', col: '#f2b01e' },
  eva: { name: '回避', tune: 2, max: 45, unit: '%', title: '身軽', col: '#38b6c8' },
  load: { name: '積載', mul: 1, tune: .08, title: '力持ち', col: '#e2402a' },
  hp: { name: '耐久', mul: 1, tune: .045, title: '頑丈', col: '#3f9e58' },
  wt: { name: '重さ', mul: 1, tune: -.08, less: 1, title: '軽量', col: '#d9dfe4' },
};
const SLOT_STATS = {
  armR: ['power', 'wait', 'aim', 'hit', 'crit', 'brk', 'hp', 'wt'], armL: ['power', 'wait', 'aim', 'hit', 'crit', 'brk', 'hp', 'wt'],
  head: ['eff', 'cool', 'sens', 'hp', 'wt'], body: ['sp', 'need', 'def', 'hp', 'wt'], legs: ['spd', 'eva', 'load', 'hp'],
};
// クセ。落ちた時点で1つ付く。mul の項目は割合、add の項目は足す数
const ARM = ['armR', 'armL'];
const QUIRKS = {
  plain: { name: 'すなお', at: SLOTS, m: {} },
  tough: { name: 'がんこ', at: SLOTS, m: { hp: .15, wt: .15 }, legs: { hp: .15, eva: -3 } },
  light: { name: 'みがる', at: [...ARM, 'head', 'body'], m: { wt: -.25, hp: -.08 } },
  hasty: { name: 'せっかち', at: SLOTS, m: { wait: -.08, power: -.05 }, head: { cool: -.12, eff: -.06 }, body: { need: -10, sp: -.06 }, legs: { spd: 4, load: -.1 } },
  strong: { name: 'ちからもち', at: [...ARM, 'body', 'legs'], m: { power: .08, wt: .15 }, body: { sp: .12, need: 5 }, legs: { load: .15, spd: -2 } },
  neat: { name: 'きちょうめん', at: ARM, m: { aim: 8, power: -.03 } },
  sharp: { name: 'めざとい', at: [...ARM, 'head'], m: { hit: 7, hp: -.1 }, head: { sens: 4, hp: -.1 } },
  moody: { name: 'むらっけ', at: ARM, m: { crit: 14, hit: -4 } },
  wild: { name: 'こわしや', at: ARM, m: { brk: 20, power: -.03 } },
  smart: { name: 'ものしり', at: ['head'], m: { eff: .12, cool: .08 } },
  careful: { name: 'ようじん', at: ['body', 'legs'], m: { def: 4, sp: -.06 }, legs: { eva: 4, hp: -.1 } },
};

const RULE = {
  noHead: 9, legBroken: 0.6,            // あたまが壊れると、索敵がなくなり、さらに命中がこれだけ下がる
  critMul: 1.75, overStep: 0.012, overMin: 0.6, spareStep: 0.003, spareMax: 0.08, // 会心の倍率、積みすぎ1につき遅くなる割合とその下限、余裕1につき速くなる割合とその上限
  guardWait: 1.6, guardCut: 0.3,
  spHit: 10, spHurt: 7, spMax: 100,
  struggle: 12, struggleWait: 2.4, startGauge: 0.5,
};
const SERIES = ['ブリキ', 'ガリガ', 'クレーン', 'ザクリ', 'ボルト', 'スター', 'マリン'];
// シリーズ効果（同じシリーズを3つ・5つ付けたとき）。効果の中身は 40_battle.js
const SET_TEXT = {
  0: ['耐久＋8%', '威力＋12%'],
  1: ['部位ダメージ＋10%', '部位を壊すとすぐ動ける'],
  2: ['受けるダメージ−8%', 'ガードの待ちが半分'],
  3: ['ゲージの速さ＋8%', '腕が15%で2回攻撃'],
  4: ['スキル再使用−2秒', 'スキルで必殺＋20'],
  5: ['必殺ゲージ＋15%', '必殺の効果＋30%'],
  6: ['回避＋6%', 'よけると、次の攻撃が会心'],
};
// ★3で付く特性（部位ごとに共通）
const TRAIT_AT = 3;
const TRAIT_TEXT = { head: 'スキル再使用−3秒', armR: '狙い＋10%', armL: '当てると必殺＋5', body: '必要ゲージ−15%', legs: '回避＋5%' };
const BOSS_BASE = { interval: 2.8, intervalNoLegs: 3.6, bigEvery: 4, bigCharge: 4.0, bigMul: 2.5, bigMulNoHead: 2.0, armCut: { armR: 0.2, armL: 0.2 } };
// ステージ。番号は 1 から。落ちるパーツのシリーズ番号はステージ番号と同じ。move=ボスだけの動き（need の部位を壊すと止まる。when=[a, b]：行動の回数を a で割って b あまるとき）
const STAGES = {
  1: {
    name: 'スクラップ平原', land: '平地', screws: 60,
    boss: { ...BOSS_BASE, name: 'ガリガドリル', armor: '軽装', type: '格闘', core: 860, part: 170, atk: 17, big: 'ドリル突進' },
    mob: { name: 'スクラップン', armor: '軽装', type: '格闘', hp: 98, atk: 8, interval: 3.4 },
  },
  2: {
    name: 'さびた港', land: '水辺', screws: 66,
    boss: { ...BOSS_BASE, name: 'グランクレーン', armor: 'バリア', type: '射撃', core: 1180, part: 235, atk: 29, interval: 3.6, intervalNoLegs: 4.6, bigCharge: 4.4, armCut: { armR: 0.35, armL: 0.1 }, big: '鉄球落とし' },
    mob: { name: 'ブイブイ', armor: 'バリア', type: '射撃', hp: 104, atk: 9, interval: 3.6 },
  },
  3: {
    name: 'まよいの森', land: '悪路', screws: 73,
    boss: { ...BOSS_BASE, name: 'ザクリーパー', armor: '軽装', type: '格闘', core: 1650, part: 310, atk: 22, interval: 2.0, intervalNoLegs: 3.2, bigEvery: 5, big: '乱れ切り' },
    mob: { name: 'キリカブン', armor: '軽装', type: '格闘', hp: 141, atk: 10, interval: 3.0 },
  },
  4: {
    name: '雷鳴ダム', land: '水辺', screws: 80,
    // stall: 3回に1回、こちらのゲージをおくらせる（あたまを壊すと止まる）
    boss: { ...BOSS_BASE, name: 'ボルトダイナモ', armor: 'バリア', type: 'ビーム', core: 2150, part: 370, atk: 39, interval: 3.0, intervalNoLegs: 3.8, stall: 1.5, big: '大放電' },
    mob: { name: 'デンチュン', armor: 'バリア', type: 'ビーム', hp: 170, atk: 15, interval: 3.4 },
  },
  5: {
    name: '天空ロケット基地', land: '空中', screws: 88,
    // fire: 残りコア50%で点火し、攻撃の間隔がこの倍率になる
    boss: { ...BOSS_BASE, name: 'スターブースター', armor: '重装', type: '射撃', core: 2350, part: 370, atk: 37, fire: 0.75, big: '流星落とし' },
    mob: { name: 'サテライン', armor: '重装', type: '射撃', hp: 160, atk: 14, interval: 3.4 },
  },
  6: {
    name: '海底トンネル', land: '悪路', screws: 97,
    boss: { ...BOSS_BASE, name: 'フカモグール', armor: '重装', type: 'ビーム', core: 2750, part: 460, atk: 39, interval: 2.9, big: '魚雷のあらし', move: { k: 'dive', name: 'もぐる', need: 'legs', when: [4, 1], text: 'もぐって、こちらの命中を半分にする（ミサイルは当たる）' } },
    mob: { name: 'カニモグ', armor: '重装', type: 'ビーム', hp: 218, atk: 17, interval: 3.4 },
  },
};
const END_STAGE = 20, LAST_STAGE = OPEN.moon ? 25 : 20, CHAPTER1 = 5, END_CH = 4;    // エンディングのステージ、最後のステージ、1章の最後（2〜4章は 11_data2.js、5章は 17_moon.js）、エンディングの章
// ---- エリア。1ステージは「入口 → 道 → 道 → ボス」。道は2つから選ぶ。mid=中ボス chest=宝箱 ore=資材 screws=ネジの倍率
const ROUTES = {
  gate: { name: '入口', waves: [2, 2, 2] },
  near: { name: '近道', waves: [2, 2], risk: 1, foe: '敵が少ない。早く着く', get: 'ネジ', xp: .7 },
  nest: { name: '中ボスの巣', waves: [2, 2], mid: true, chest: true, risk: 3, foe: '中ボスがいる', get: '宝箱（パーツ）', xp: 1.4 },
  yard: { name: '資材置き場', waves: [2, 2, 2, 2], ore: 2, risk: 2, foe: '敵が多い', get: '資材2個', xp: 1.1 },
  vault: { name: 'ネジの倉庫', waves: [2, 2, 2], elite: 1.35, screws: .8, risk: 3, foe: '敵が1体ずつ強い', get: 'ネジたくさん', xp: 1.2 },
  // 2章から出る道。from=何章から
  duel: { name: '強敵の間', waves: [1], mid: 2, from: 2, screws: .3, chest: true, risk: 3, foe: '中ボスが2回つづく', get: '宝箱（パーツ）', xp: 1.6 },
  mist: { name: '霧の道', waves: [2, 2, 2], mist: .12, from: 3, ore: 1, screws: .4, risk: 2, foe: '攻撃が当たりにくい', get: 'ネジ・資材1個', xp: 1.3 },
  storm: { name: '嵐の道', waves: [2, 2, 2], haste: .8, from: 4, chest: true, risk: 3, foe: '敵の動きが速い', get: '宝箱（パーツ）', xp: 1.3 },
};
const AREA_SCREWS = .25;                // ボスまでのエリア数は CHAPTERS。1エリアでもらえるネジ（ボスの分に対する割合）
const MID = { hp: 4.6, atk: 1.7, bigEvery: 3, bigCharge: 3.6, bigMul: 2.0, interval: 3.0 }; // 中ボス：そのステージのザコの何倍か
// ---- ハードモード（1章クリア後）。値はステージの上書き。move=ボスに増える動き
const HARD = {
  1: { core: 3300, part: 560, atk: 36, mobHp: 280, mobAtk: 17, screws: 160, move: { k: 'chain', name: '二段突進', need: 'legs', text: '大技のすぐ後に、もう1発来る' } },
  2: { core: 3700, part: 600, atk: 53, mobHp: 300, mobAtk: 18, screws: 175, move: { k: 'heavy', name: 'おもり', need: 'armR', when: [4, 1], sec: 7, slow: .75, text: 'こちらの速さを7秒間25%下げる' } },
  3: { core: 4500, part: 720, atk: 33, mobHp: 330, mobAtk: 18, screws: 190, move: { k: 'twin', name: '回転刃', need: 'armL', rate: .6, text: 'ふつうの攻撃が2か所に当たる' } },
  4: { core: 5200, part: 820, atk: 53, mobHp: 355, mobAtk: 22, screws: 205, move: { k: 'shield', name: '電磁バリア', need: 'armL', when: [6, 1], rate: .07, text: '攻撃を防ぐ壁を張る' } },
  5: { core: 5800, part: 900, atk: 52, mobHp: 380, mobAtk: 22, screws: 220, move: { k: 'repair', name: '自己修理', need: 'head', when: [5, 1], rate: .05, text: 'コアを5%直す' } },
};
// クセのつけ直しのネジ。1個ごとに、つけ直すたび up 倍（max まで）。改は kai 倍。クセ研究所1Lvごとに lab ぶん安い
// 道を通る得（ボス直行ではもらえない）。pick=直行できるボスに通しで勝つと、選んだ部位のパーツをもらえる数　from=クリアしたステージがこの数になると、金のザコとクセのもとが出る
//   gold=エリアに金のザコが出る確率　gscrew=そのネジ（ボスのネジの何倍か）　gnut=金のネジも落とす確率　moto=クセのもと1個までのエリアの数（ハードは1エリアを hard 回分）　use=クセを選ぶのに使う数
const ROAD = { pick: 2, from: 3, gold: .12, gscrew: .8, gnut: .35, moto: 3, hard: 2, use: 4, max: 99 };
const DIRECT_SCREW = .4;                // ボス直行でもらえるネジ（ボスのネジに対する割合。勝っても負けても）
const REROLL = { first: 50, up: 1.25, max: 500, kai: 2, lab: .05 };
const KAI = 1.35;                       // 改：クセが2つ付き、わざ・スキル・特徴の強さがこの倍率になる
// ---- はてなしの塔（1章クリア後）。5階で1区切り。f=1区切りごとの敵の伸び
const TOWER = { step: 5, waves: [1, 2, 2, 2], base: .5, up: 1.12, moveFrom: 2, screws: 110, screwUp: 1.12, kaiEvery: 10 };
const HELPS = {
  heal: { name: '応急手当', text: '壊れていない部位の耐久を35%回復', ok: r => SLOTS.some(s => r.hp[s] > 0 && r.hp[s] < 1), go: r => { for (const s of SLOTS) if (r.hp[s] > 0) r.hp[s] = Math.min(1, r.hp[s] + .35); } },
  fix: { name: '部位の修理', text: '壊れた部位を1つ、耐久60%で直す', ok: r => SLOTS.some(s => r.hp[s] <= 0), go: r => { const s = ['armR', 'legs', 'armL', 'head'].find(q => r.hp[q] <= 0); r.hp[s] = .6; } },
  atk: { name: '出力アップ', text: 'この挑戦のあいだ、威力＋12%', ok: () => true, go: r => { r.up.atk *= 1.12; } },
  cut: { name: '装甲板', text: 'この挑戦のあいだ、受けるダメージ−10%', ok: () => true, go: r => { r.up.cut *= .9; } },
  spd: { name: '注油', text: 'この挑戦のあいだ、速さ＋6%', ok: () => true, go: r => { r.up.spd *= 1.06; } },
  sp: { name: '予備電源', text: '必殺ゲージを満タンにし、耐久を15%回復', ok: r => r.sp < 1, go: r => { r.sp = 1; for (const s of SLOTS) if (r.hp[s] > 0) r.hp[s] = Math.min(1, r.hp[s] + .15); } },
};
// ---- 街（ステージ1クリア後）。ロボの強さは上げず、集める・育てるを楽にする
const MATS = { 1: '鉄板', 2: 'くさり', 3: '木材', 4: '銅線', 5: '軽合金', 6: '氷の結晶', 7: '古い歯車', 8: '星のかけら' };            // ボスごとの資材
const MAT_GAIN = { win: 2, direct: 1, hard: 2, tower: 3 };                         // 通し／ボス直行の1勝。ハードは×2。塔は1区切り
// 章ごとの資材（6〜8）は、2〜4章のボスが落とす。建物のLv6・7・8に使う
const MAT_STAGE = { 1: 1, 2: 2, 3: 3, 4: 4, 5: 5, 6: 6, 7: 11, 8: 16 }, matsOf = st => st <= CHAPTER1 ? [st] : [Math.min(8, Math.ceil(st / 5) + 4), 1 + (st - 1) % 5];
const BUILD = { max: 8, main: [2, 4, 7, 11, 16, 12, 14, 16], sub: [0, 2, 4, 7, 11, 12, 14, 16], screws: [60, 200, 500, 1200, 2800, 4500, 7000, 10000] }; // Lv1〜8の費用
const TOWN = {
  craft: { name: '強化工房', mats: [1, 3], what: '強化に使うネジが減る', text: v => `強化のネジ −${v * 4}%` },
  scrap: { name: '解体場', mats: [2, 1], what: '分解でもらえるネジが増える', text: v => `分解のネジ ＋${v * 20}%` },
  mill: { name: 'ネジ工場', mats: [3, 2], what: '遊んでいない間も、ネジがたまる', text: (v, s) => `1時間に ネジ${millRate(v, s)}（8時間分まで）` },
  shop: { name: '部品屋', mats: [4, 1], what: 'パーツをネジで買える。品ぞろえは、戦うたびに変わる', text: v => ['', '2個ならぶ', '3個ならぶ', '3個・1割引き', '4個・1割引き', '4個・1割引き・「改」もならぶ', '4個・2割引き・「改」もならぶ', '5個・2割引き・「改」もならぶ', '5個・3割引き・「改」もならぶ'][v] },
  lab: { name: 'クセ研究所', mats: [5, 4], what: 'ボスのパーツのクセを、2つの候補から選べることがある', text: v => `${v * 10}%で選べる・つけ直し−${Math.round(v * REROLL.lab * 100)}%` },
  gate: { name: '塔の案内所', mats: [5, 3], what: '塔で選べる助けが増え、選び直しもできる', text: v => ['', '助けの候補4つ', '候補4つ・選び直し1回', '候補4つ・選び直し2回', '候補4つ・選び直し3回', '候補5つ・選び直し3回', '候補5つ・選び直し4回', '候補5つ・選び直し5回', '候補6つ・選び直し5回'][v] },
};
const MILL = { hours: 8, rate: .25 };                    // Lv1で、1時間に「いちばん進んだステージ1周の25%」
const SHOP = { slots: [0, 2, 3, 3, 4, 4, 4, 5, 5], price: 240, off: [1, 1, 1, .9, .9, .9, .8, .8, .7], kai: 1500, kaiRate: .2 };
const RANKS = [[0, '空き地'], [1, '集落'], [6, '村'], [12, '町'], [20, '街'], [30, '大工業都市'], [40, '夢の機械都市'], [48, 'ロボの都']];
const MOVE_IN = [1, 5, 15];                              // この回数倒すと、そのステージのザコが1体ずつ引っ越してくる。ハードは1回で色ちがい
