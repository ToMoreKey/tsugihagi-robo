// 数値・定義データ（数値の正本）
const SLOTS = ['head', 'armR', 'armL', 'body', 'legs'];
const SLOT_NAME = { head: 'あたま', armR: 'みぎうで', armL: 'ひだりうで', body: 'どうたい', legs: 'きゃくぶ' };
const SERIES_UP = 1.35;                 // シリーズが1つ進むごとの基礎値の伸び
const TOTSU_UP = 0.12;                  // 1凸ごとの性能の伸び
const TOTSU_COST = [1, 2, 3, 5, 10];    // 0→1凸, 1→2凸 … に必要な数
const PICK_EVERY = 10;                  // 何回倒すごとに好きなパーツを選べるか
const DIRECT_AFTER = 3;                 // 何回倒すとボス直行できるか
const BREAK_WEIGHT = 3;                 // 壊した部位の選ばれやすさ
const TUNE_BASE = 5;                    // チューニングの上限は、これ＋凸の数
const SCREW_UP = 1.6;                   // シリーズが1つ進むごとの、ネジの入手量と費用の伸び
const tuneCost = (series, lv) => Math.round(15 * SCREW_UP ** Math.max(0, series - 1) * 1.35 ** lv);
const scrapOf = series => series ? Math.round(10 * SCREW_UP ** (series - 1)) : 0; // 分解でもらえるネジ
const TITLE_AT = 3;                     // 同じ項目をこれだけ伸ばすと、名前と色が変わる

// 相性。攻撃タイプ → 装甲タイプ
const AFF = {
  格闘: { 軽装: 1.0, 重装: 0.8, バリア: 1.3 },
  射撃: { 軽装: 1.3, 重装: 1.0, バリア: 0.8 },
  ビーム: { 軽装: 0.8, 重装: 1.3, バリア: 1.0 },
};
const TERRAIN_UP = { '◎': 1.15, '○': 1.0, '△': 0.85 };  // 脚の地形適性 → ゲージの速さ
const terrain = (a, b, c, d) => ({ 平地: a, 水辺: b, 悪路: c, 空中: d });

const HP_BASE = { head: 60, armR: 60, armL: 60, body: 120, legs: 60 };
const hpOf = (slot, series) => Math.round(HP_BASE[slot] * SERIES_UP ** series);

// wait = 行動したあと、次のゲージがたまるまでの秒数。aim = 狙った部位に当たる確率
const PARTS = {
  head_00: { slot: 'head', series: 0, name: 'ブリキヘッド', skill: 'headbutt', act: 'ずつき', desc: '必ず当たる中ダメージ', power: 90, wait: 2.0, cool: 14 },
  armR_00: { slot: 'armR', series: 0, name: 'ブリキパンチ', type: '格闘', power: 64, wait: 3.2, aim: 0.65 },
  armL_00: { slot: 'armL', series: 0, name: 'マメでっぽう', type: '射撃', power: 36, wait: 2.0, aim: 0.9 },
  body_00: { slot: 'body', series: 0, name: 'ブリキボディ', armor: '軽装', act: '全力タックル', desc: '狙った部位に大ダメージ', power: 170, wait: 2.4 },
  legs_00: { slot: 'legs', series: 0, name: 'ブリキのあし', desc: 'クセのない二本足', land: terrain('○', '○', '○', '△') },
  head_01: { slot: 'head', series: 1, name: 'サーチライト', skill: 'search', act: 'サーチ', desc: '次の3回、必ず狙った部位に当たる', power: 0, wait: 0.6, cool: 14 },
  armR_01: { slot: 'armR', series: 1, name: 'ドリルアーム', type: '格闘', power: 86, wait: 3.2, aim: 0.65 },
  armL_01: { slot: 'armL', series: 1, name: 'ショベルクロー', type: '格闘', power: 49, wait: 2.0, aim: 0.9 },
  body_01: { slot: 'body', series: 1, name: 'ドリルコア', armor: '軽装', act: 'ドリル突進', desc: '狙った部位に大ダメージ', power: 230, wait: 2.4 },
  legs_01: { slot: 'legs', series: 1, name: 'キャタピラ', desc: '悪路に強く、水辺に弱い', land: terrain('○', '△', '◎', '△') },
  head_02: { slot: 'head', series: 2, name: '汽笛ヘッド', skill: 'stun', act: '汽笛', desc: '敵の行動を2秒おくらせる', power: 0, wait: 0.8, cool: 14, stun: 2 },
  armR_02: { slot: 'armR', series: 2, name: 'クレーンフック', type: '格闘', power: 164, wait: 4.5, aim: 0.65 },
  armL_02: { slot: 'armL', series: 2, name: 'アンカーガン', type: '射撃', power: 85, wait: 2.6, aim: 0.9 },
  body_02: { slot: 'body', series: 2, name: 'コンテナボディ', armor: 'バリア', act: '鉄球落とし', desc: '大ダメージ。どうたい以外には1.5倍', power: 290, wait: 2.4, partMul: 1.5 },
  legs_02: { slot: 'legs', series: 2, name: 'スクリュー', desc: '水辺で速い', land: terrain('△', '◎', '△', '○') },
  head_03: { slot: 'head', series: 3, name: 'ウッドアイ', skill: 'half', act: 'はやわざ', desc: '次の2回、行動後の待ちが半分', power: 0, wait: 0.6, cool: 14, times: 2 },
  armR_03: { slot: 'armR', series: 3, name: 'チェーンソー', type: '格闘', power: 89, wait: 1.8, aim: 0.65 },
  armL_03: { slot: 'armL', series: 3, name: 'ネイルガン', type: '射撃', power: 62, wait: 1.4, aim: 0.9 },
  body_03: { slot: 'body', series: 3, name: 'エンジンボディ', armor: '軽装', act: '乱れ切り', desc: 'ランダムな部位に5連撃', power: 105, wait: 2.4, multi: 5 },
  legs_03: { slot: 'legs', series: 3, name: 'バネあし', desc: '平地で速く、苦手がない', land: terrain('◎', '○', '○', '○') },
  head_04: { slot: 'head', series: 4, name: 'コイルヘッド', skill: 'slow', act: '磁気あらし', desc: '8秒間、敵を40%おそくする', power: 0, wait: 0.8, cool: 14, sec: 8, slow: 0.6 },
  armR_04: { slot: 'armR', series: 4, name: 'ライトニング', type: 'ビーム', power: 213, wait: 3.2, aim: 0.65 },
  armL_04: { slot: 'armL', series: 4, name: 'アークトーチ', type: 'ビーム', power: 120, wait: 2.0, aim: 0.9 },
  body_04: { slot: 'body', series: 4, name: 'ダイナモコア', armor: 'バリア', act: '大放電', desc: '敵の全部位にダメージ', power: 280, wait: 2.4, all: true },
  legs_04: { slot: 'legs', series: 4, name: 'マグレブ', desc: '空中で速い磁気浮上', land: terrain('○', '○', '△', '◎') },
  head_05: { slot: 'head', series: 5, name: '管制ヘッド', skill: 'missile', act: 'ミサイル', desc: '敵の全部位にダメージ', power: 130, wait: 2.0, cool: 14, all: true },
  armR_05: { slot: 'armR', series: 5, name: 'ロケットランチャー', type: '射撃', power: 430, wait: 4.8, aim: 0.65 },
  armL_05: { slot: 'armL', series: 5, name: 'レーザーカッター', type: 'ビーム', power: 210, wait: 2.6, aim: 0.9 },
  body_05: { slot: 'body', series: 5, name: 'ロケットコア', armor: '重装', act: 'フルブースト', desc: '8秒間、ゲージの速さが2倍', power: 0, wait: 0.6, boost: 8 },
  legs_05: { slot: 'legs', series: 5, name: 'ブースター', desc: '平地と空中で速い', land: terrain('◎', '○', '△', '◎') },
};
// パーツごとの細かいステータス。hit=命中 crit=会心 brk=破壊力（部位への強さ） wt=重さ sens=索敵（腕の命中に足す） need=必殺に要るゲージ def=防御 spd=速さ eva=回避 load=積載
const SPEC = {
  armR: [{ hit: 84, crit: 5, brk: 100, wt: 10 }, { hit: 82, crit: 5, brk: 120, wt: 14 }, { hit: 80, crit: 10, brk: 110, wt: 20 }, { hit: 86, crit: 12, brk: 100, wt: 14 }, { hit: 88, crit: 8, brk: 90, wt: 16 }, { hit: 80, crit: 10, brk: 120, wt: 26 }],
  armL: [{ hit: 86, crit: 5, brk: 90, wt: 7 }, { hit: 84, crit: 5, brk: 110, wt: 10 }, { hit: 84, crit: 8, brk: 105, wt: 14 }, { hit: 86, crit: 15, brk: 85, wt: 9 }, { hit: 88, crit: 8, brk: 90, wt: 12 }, { hit: 90, crit: 10, brk: 90, wt: 15 }],
  head: [{ sens: 8, wt: 6 }, { sens: 12, wt: 8 }, { sens: 8, wt: 10 }, { sens: 10, wt: 7 }, { sens: 7, wt: 10 }, { sens: 10, wt: 14 }],
  body: [{ need: 100, def: 0, wt: 20 }, { need: 100, def: 4, wt: 26 }, { need: 110, def: 8, wt: 36 }, { need: 90, def: 2, wt: 24 }, { need: 105, def: 5, wt: 32 }, { need: 100, def: 8, wt: 40 }],
  legs: [{ spd: 100, eva: 10, load: 60 }, { spd: 96, eva: 6, load: 105 }, { spd: 100, eva: 8, load: 88 }, { spd: 106, eva: 14, load: 74 }, { spd: 104, eva: 12, load: 84 }, { spd: 104, eva: 10, load: 105 }],
};
for (const id in PARTS) { const p = PARTS[id]; Object.assign(p, SPEC[p.slot][p.series], { id, hp: hpOf(p.slot, p.series) }); }

// ステータスの決まり。mul=割合で伸びる add=そのまま足す。tune=チューニング1回の伸び。title と col は、3回伸ばしたときの呼び名と色
const STAT = {
  power: { name: '威力', mul: 1, tune: .05, title: '剛力', col: '#e2402a' },
  wait: { name: '次まで', mul: 1, tune: -.035, less: 1, title: '早業', col: '#f2b01e' },
  aim: { name: '狙い', tune: 4, max: 100, unit: '%', title: '必中', col: '#2f8fe0' },
  hit: { name: '命中', tune: 4, max: 110, unit: '%', title: '百発', col: '#38b6c8' },
  crit: { name: '会心', tune: 6, max: 70, unit: '%', title: '一撃', col: '#8a3fd1' },
  brk: { name: '破壊力', tune: 12, unit: '%', title: '解体', col: '#8c5a2b' },
  eff: { name: '効果', mul: 1, tune: .06, title: '冴えた', col: '#8a3fd1' },
  cool: { name: '再使用', mul: 1, tune: -.05, less: 1, unit: '秒', title: '早口', col: '#f2b01e' },
  sens: { name: '索敵', tune: 2, max: 30, title: '千里眼', col: '#2f8fe0' },
  sp: { name: '必殺', mul: 1, tune: .06, title: '豪快', col: '#e2402a' },
  need: { name: '必要ゲージ', tune: -4, min: 50, less: 1, title: '気合', col: '#f2b01e' },
  def: { name: '防御', tune: 2.5, max: 45, unit: '%', title: '鉄壁', col: '#5d6f86' },
  spd: { name: '速さ', tune: 2.5, unit: '%', title: '俊足', col: '#f2b01e' },
  eva: { name: '回避', tune: 2.5, max: 45, unit: '%', title: '身軽', col: '#38b6c8' },
  load: { name: '積載', mul: 1, tune: .08, title: '力持ち', col: '#e2402a' },
  hp: { name: '耐久', mul: 1, tune: .06, title: '頑丈', col: '#3f9e58' },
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
const SERIES = ['ブリキ', 'ガリガ', 'クレーン', 'ザクリ', 'ボルト', 'スター'];
// シリーズ効果（同じシリーズを3つ・5つ付けたとき）。効果の中身は 40_battle.js
const SET_TEXT = {
  1: ['部位ダメージ＋10%', '部位を壊すとすぐ動ける'],
  2: ['受けるダメージ−8%', 'ガードの待ちが半分'],
  3: ['ゲージの速さ＋8%', '腕が15%で2回攻撃'],
  4: ['スキル再使用−2秒', 'スキルで必殺＋20'],
  5: ['必殺ゲージ＋15%', '必殺の効果＋30%'],
};
// 3凸で付く特性（部位ごとに共通）
const TRAIT_AT = 3;
const TRAIT_TEXT = { head: 'スキル再使用−3秒', armR: '狙い＋10%', armL: '当てると必殺＋5', body: '必要ゲージ−15%', legs: '回避＋5%' };
const BOSS_BASE = { interval: 2.8, intervalNoLegs: 3.6, bigEvery: 4, bigCharge: 4.0, bigMul: 2.5, bigMulNoHead: 2.0, armCut: { armR: 0.2, armL: 0.2 } };
// ステージ。番号は 1 から。落ちるパーツのシリーズ番号はステージ番号と同じ
const STAGES = {
  1: {
    name: 'スクラップ平原', land: '平地', screws: 40, waves: [1, 2, 2],
    boss: { ...BOSS_BASE, name: 'ガリガドリル', armor: '軽装', type: '格闘', core: 700, part: 140, atk: 17, big: 'ドリル突進' },
    mob: { name: 'スクラップン', armor: '軽装', type: '格闘', hp: 60, atk: 8, interval: 3.4 },
  },
  2: {
    name: 'さびた港', land: '水辺', screws: 64, waves: [2, 2, 2],
    boss: { ...BOSS_BASE, name: 'グランクレーン', armor: 'バリア', type: '格闘', core: 1300, part: 250, atk: 38, interval: 3.6, intervalNoLegs: 4.6, bigCharge: 4.4, armCut: { armR: 0.35, armL: 0.1 }, big: '鉄球落とし' },
    mob: { name: 'ブイブイ', armor: 'バリア', type: '射撃', hp: 95, atk: 12, interval: 3.6 },
  },
  3: {
    name: 'まよいの森', land: '悪路', screws: 102, waves: [2, 2, 2],
    boss: { ...BOSS_BASE, name: 'ザクリーパー', armor: '軽装', type: '格闘', core: 1850, part: 340, atk: 31, interval: 2.0, intervalNoLegs: 3.2, bigEvery: 5, big: '乱れ切り' },
    mob: { name: 'キリカブン', armor: '軽装', type: '格闘', hp: 120, atk: 10, interval: 3.0 },
  },
  4: {
    name: '雷鳴ダム', land: '水辺', screws: 164, waves: [2, 2, 2],
    // stall: 3回に1回、こちらのゲージをおくらせる（あたまを壊すと止まる）
    boss: { ...BOSS_BASE, name: 'ボルトダイナモ', armor: 'バリア', type: 'ビーム', core: 3600, part: 570, atk: 80, interval: 3.0, intervalNoLegs: 3.8, stall: 1.5, big: '大放電' },
    mob: { name: 'デンチュン', armor: 'バリア', type: 'ビーム', hp: 215, atk: 26, interval: 3.4 },
  },
  5: {
    name: '天空ロケット基地', land: '空中', screws: 262, waves: [2, 2, 2],
    // fire: 残りコア50%で点火し、攻撃の間隔がこの倍率になる
    boss: { ...BOSS_BASE, name: 'スターブースター', armor: '重装', type: '射撃', core: 5000, part: 800, atk: 86, fire: 0.75, big: '流星落とし' },
    mob: { name: 'サテライン', armor: '重装', type: '射撃', hp: 320, atk: 38, interval: 3.4 },
  },
};
const LAST_STAGE = 5;                   // 最後のステージ
// ---- ハードモード（全クリア後）。値はステージの上書き。move=ボスに増える動き（need の部位を壊すと止まる）
//   when=[a, b]：行動の回数を a で割って b あまるときに使う
const HARD = {
  1: { core: 5000, part: 850, atk: 74, mobHp: 330, mobAtk: 34, screws: 300, move: { k: 'chain', name: '二段突進', need: 'legs', text: '大技のすぐ後に、もう1発来る' } },
  2: { core: 6800, part: 1100, atk: 118, mobHp: 400, mobAtk: 42, screws: 340, move: { k: 'heavy', name: 'おもり', need: 'armR', when: [4, 1], sec: 7, slow: .75, text: 'こちらの速さを7秒間25%下げる' } },
  3: { core: 8600, part: 1400, atk: 84, mobHp: 480, mobAtk: 42, screws: 380, move: { k: 'twin', name: '回転刃', need: 'armL', rate: .6, text: 'ふつうの攻撃が2か所に当たる' } },
  4: { core: 9800, part: 1500, atk: 124, mobHp: 540, mobAtk: 56, screws: 430, move: { k: 'shield', name: '電磁バリア', need: 'armL', when: [6, 1], rate: .07, text: '攻撃を防ぐ壁を張る' } },
  5: { core: 11500, part: 1800, atk: 122, mobHp: 620, mobAtk: 60, screws: 500, move: { k: 'repair', name: '自己修理', need: 'head', when: [5, 1], rate: .05, text: 'コアを5%直す' } },
};
const KAI = { series: 5, wt: 1.2, load: 1.2 };   // 改：基礎の強さをこのシリーズまで引き上げる。重さと積載も増える
// ---- はてなしの塔（全クリア後）。5階で1区切り。f=1区切りごとの敵の伸び
const TOWER = { step: 5, waves: [1, 2, 2, 2], base: .5, up: 1.15, moveFrom: 2, screws: 180, screwUp: 1.12, kaiEvery: 10 };
const HELPS = {
  heal: { name: '応急手当', text: '壊れていない部位の耐久を35%回復', ok: r => SLOTS.some(s => r.hp[s] > 0 && r.hp[s] < 1), go: r => { for (const s of SLOTS) if (r.hp[s] > 0) r.hp[s] = Math.min(1, r.hp[s] + .35); } },
  fix: { name: '部位の修理', text: '壊れた部位を1つ、耐久60%で直す', ok: r => SLOTS.some(s => r.hp[s] <= 0), go: r => { const s = ['armR', 'legs', 'armL', 'head'].find(q => r.hp[q] <= 0); r.hp[s] = .6; } },
  atk: { name: '出力アップ', text: 'この挑戦のあいだ、威力＋12%', ok: () => true, go: r => { r.up.atk *= 1.12; } },
  cut: { name: '装甲板', text: 'この挑戦のあいだ、受けるダメージ−10%', ok: () => true, go: r => { r.up.cut *= .9; } },
  spd: { name: '注油', text: 'この挑戦のあいだ、速さ＋6%', ok: () => true, go: r => { r.up.spd *= 1.06; } },
  sp: { name: '予備電源', text: '必殺ゲージを満タンにし、耐久を15%回復', ok: r => r.sp < 1, go: r => { r.sp = 1; for (const s of SLOTS) if (r.hp[s] > 0) r.hp[s] = Math.min(1, r.hp[s] + .15); } },
};
// ---- 街（ステージ1クリア後）。ロボの強さは上げず、集める・育てるを楽にする
const MATS = { 1: '鉄板', 2: 'くさり', 3: '木材', 4: '銅線', 5: '軽合金' };            // ボスごとの資材
const MAT_GAIN = { win: 2, direct: 1, hard: 2, tower: 3 };                         // 通し／ボス直行の1勝。ハードは×2。塔は1区切り
const BUILD = { max: 5, main: [2, 4, 7, 11, 16], sub: [0, 2, 4, 7, 11], screws: [60, 200, 500, 1200, 2800] }; // Lv1〜5の費用
const TOWN = {
  craft: { name: '調整工房', mats: [1, 3], what: '調整に使うネジが減る', text: v => `調整のネジ −${v * 4}%` },
  scrap: { name: '解体場', mats: [2, 1], what: '分解でもらえるネジが増える', text: v => `分解のネジ ＋${v * 20}%` },
  mill: { name: 'ネジ工場', mats: [3, 2], what: '遊んでいない間も、ネジがたまる', text: (v, s) => `1時間に ネジ${millRate(v, s)}（8時間分まで）` },
  shop: { name: '部品屋', mats: [4, 1], what: 'パーツをネジで買える。品ぞろえは、戦うたびに変わる', text: v => ['', '2個ならぶ', '3個ならぶ', '3個・1割引き', '4個・1割引き', '4個・1割引き・「改」もならぶ'][v] },
  lab: { name: 'クセ研究所', mats: [5, 4], what: 'ボスのパーツのクセを、2つの候補から選べることがある', text: v => `${v * 10}%で選べる` },
  gate: { name: '塔の案内所', mats: [5, 3], what: '塔で選べる助けが増え、選び直しもできる', text: v => ['', '助けの候補4つ', '候補4つ・選び直し1回', '候補4つ・選び直し2回', '候補4つ・選び直し3回', '候補5つ・選び直し3回'][v] },
};
const MILL = { hours: 8, rate: .25 };                    // Lv1で、1時間に「いちばん進んだステージ1周の25%」
const SHOP = { slots: [0, 2, 3, 3, 4, 4], price: 3, off: .9, kai: 2400, kaiRate: .2 };
const RANKS = [[0, '空き地'], [1, '集落'], [6, '村'], [12, '町'], [20, '街'], [30, '大工業都市']];
const MOVE_IN = [1, 5, 15];                              // この回数倒すと、そのステージのザコが1体ずつ引っ越してくる。ハードは1回で色ちがい
