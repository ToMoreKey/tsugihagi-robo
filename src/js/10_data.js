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
};
for (const id in PARTS) { PARTS[id].id = id; PARTS[id].hp = hpOf(PARTS[id].slot, PARTS[id].series); }

const RULE = {
  acc: 0.92, accNoHead: 0.75, evade: 0.10, legBroken: 0.6,
  guardWait: 1.6, guardCut: 0.3,
  spHit: 10, spHurt: 7, spMax: 100,
  waveHeal: 0.20, struggle: 12, struggleWait: 2.4, startGauge: 0.5,
};
const SERIES = ['ブリキ', 'ガリガ', 'クレーン'];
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
};
const LAST_STAGE = 2;                   // いま遊べる最後のステージ
