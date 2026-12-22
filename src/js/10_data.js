// 数値・定義データ（数値の正本）
const SLOTS = ['head', 'armR', 'armL', 'body', 'legs'];
const SLOT_NAME = { head: 'あたま', armR: 'みぎうで', armL: 'ひだりうで', body: 'どうたい', legs: 'きゃくぶ' };
const SERIES_UP = 1.35;                 // シリーズが1つ進むごとの基礎値の伸び
const TOTSU_UP = 0.12;                  // 1凸ごとの性能の伸び
const TOTSU_COST = [1, 2, 3, 5, 10];    // 0→1凸, 1→2凸 … に必要な数
const PICK_EVERY = 10;                  // 何回倒すごとに好きなパーツを選べるか
const DIRECT_AFTER = 3;                 // 何回倒すとボス直行できるか
const BREAK_WEIGHT = 3;                 // 壊した部位の選ばれやすさ
const TUNE_UP = 0.03;                   // チューニング1Lvごとの性能の伸び
const tuneCost = lv => Math.round(60 * 1.45 ** lv);
const OVER_SCREW = 15;                  // 5凸を超えたパーツ1個がなるネジの数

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
for (const id in PARTS) { PARTS[id].id = id; PARTS[id].hp = hpOf(PARTS[id].slot, PARTS[id].series); }

const RULE = {
  acc: 0.92, accNoHead: 0.75, evade: 0.10, legBroken: 0.6,
  guardWait: 1.6, guardCut: 0.3,
  spHit: 10, spHurt: 7, spMax: 100,
  waveHeal: 0.20, struggle: 12, struggleWait: 2.4, startGauge: 0.5,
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
const TRAIT_TEXT = { head: 'スキル再使用−3秒', armR: '狙い＋10%', armL: '当てると必殺＋5', body: '必殺が85%で使える', legs: '回避＋5%' };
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
    boss: { ...BOSS_BASE, name: 'グランクレーン', armor: 'バリア', type: '格闘', core: 1200, part: 240, atk: 36, interval: 3.6, intervalNoLegs: 4.6, bigCharge: 4.4, armCut: { armR: 0.35, armL: 0.1 }, big: '鉄球落とし' },
    mob: { name: 'ブイブイ', armor: 'バリア', type: '射撃', hp: 95, atk: 12, interval: 3.6 },
  },
  3: {
    name: 'まよいの森', land: '悪路', screws: 102, waves: [2, 2, 2],
    boss: { ...BOSS_BASE, name: 'ザクリーパー', armor: '軽装', type: '格闘', core: 1750, part: 330, atk: 30, interval: 2.0, intervalNoLegs: 3.2, bigEvery: 5, big: '乱れ切り' },
    mob: { name: 'キリカブン', armor: '軽装', type: '格闘', hp: 150, atk: 17, interval: 2.8 },
  },
  4: {
    name: '雷鳴ダム', land: '水辺', screws: 164, waves: [2, 2, 2],
    // stall: 3回に1回、こちらのゲージをおくらせる（あたまを壊すと止まる）
    boss: { ...BOSS_BASE, name: 'ボルトダイナモ', armor: 'バリア', type: 'ビーム', core: 3500, part: 560, atk: 78, interval: 3.0, intervalNoLegs: 3.8, stall: 1.5, big: '大放電' },
    mob: { name: 'デンチュン', armor: 'バリア', type: 'ビーム', hp: 230, atk: 32, interval: 3.4 },
  },
  5: {
    name: '天空ロケット基地', land: '空中', screws: 262, waves: [2, 2, 2],
    // fire: 残りコア50%で点火し、攻撃の間隔がこの倍率になる
    boss: { ...BOSS_BASE, name: 'スターブースター', armor: '重装', type: '射撃', core: 5000, part: 800, atk: 90, fire: 0.75, big: '流星落とし' },
    mob: { name: 'サテライン', armor: '重装', type: '射撃', hp: 320, atk: 38, interval: 3.4 },
  },
};
const LAST_STAGE = 5;                   // 最後のステージ
