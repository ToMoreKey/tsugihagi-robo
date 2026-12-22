// 数値・定義データ（数値の正本）
const SLOTS = ['head', 'armR', 'armL', 'body', 'legs'];
const SLOT_NAME = { head: 'あたま', armR: 'みぎうで', armL: 'ひだりうで', body: 'どうたい', legs: 'きゃくぶ' };
const SERIES_UP = 1.35;                 // シリーズが1つ進むごとの基礎値の伸び
const STAGE_UP = 1.5;                   // ステージ（強さ）が1つ進むごとのボスの伸び
const TOTSU_UP = 0.12;                  // 1凸ごとの性能の伸び
const TOTSU_COST = [1, 2, 3, 5, 10];    // 0→1凸, 1→2凸 … に必要な数
const PICK_EVERY = 10;                  // 何回倒すごとに好きなパーツを選べるか
const DIRECT_AFTER = 3;                 // 何回倒すとボス直行できるか
const BREAK_WEIGHT = 3;                 // 壊した部位の選ばれやすさ

const HP_BASE = { head: 60, armR: 60, armL: 60, body: 120, legs: 60 };
const hpOf = (slot, series) => Math.round(HP_BASE[slot] * SERIES_UP ** series);

// wait = 行動したあと、次のゲージがたまるまでの秒数。aim = 狙った部位に当たる確率
const PARTS = {
  head_00: { slot: 'head', series: 0, name: 'ブリキヘッド', skill: 'headbutt', act: 'ずつき', desc: '必ず当たる中ダメージ', power: 90, wait: 2.0, cool: 14 },
  armR_00: { slot: 'armR', series: 0, name: 'ブリキパンチ', type: '格闘', power: 64, wait: 3.2, aim: 0.65 },
  armL_00: { slot: 'armL', series: 0, name: 'マメでっぽう', type: '射撃', power: 36, wait: 2.0, aim: 0.9 },
  body_00: { slot: 'body', series: 0, name: 'ブリキボディ', armor: '軽装', act: '全力タックル', desc: '狙った部位に大ダメージ', power: 170, wait: 2.4 },
  legs_00: { slot: 'legs', series: 0, name: 'ブリキのあし', desc: 'クセのない二本足' },
  head_01: { slot: 'head', series: 1, name: 'サーチライト', skill: 'search', act: 'サーチ', desc: '次の3回、必ず狙った部位に当たる', power: 0, wait: 0.6, cool: 14 },
  armR_01: { slot: 'armR', series: 1, name: 'ドリルアーム', type: '格闘', power: 86, wait: 3.2, aim: 0.65 },
  armL_01: { slot: 'armL', series: 1, name: 'ショベルクロー', type: '格闘', power: 49, wait: 2.0, aim: 0.9 },
  body_01: { slot: 'body', series: 1, name: 'ドリルコア', armor: '軽装', act: 'ドリル突進', desc: '狙った部位に大ダメージ', power: 230, wait: 2.4 },
  legs_01: { slot: 'legs', series: 1, name: 'キャタピラ', desc: '悪路に強い' },
};
for (const id in PARTS) { PARTS[id].id = id; PARTS[id].hp = hpOf(PARTS[id].slot, PARTS[id].series); }

const RULE = {
  acc: 0.92, accNoHead: 0.75, evade: 0.10, legBroken: 0.6,
  guardWait: 1.6, guardCut: 0.3,
  spHit: 10, spHurt: 7, spMax: 100,
  waveHeal: 0.20, struggle: 12, struggleWait: 2.4, startGauge: 0.5,
};
const BOSS = {
  name: 'ガリガドリル', series: 1, core: 700, part: 140, atk: 17,
  interval: 2.8, intervalNoLegs: 3.6, bigEvery: 4, bigCharge: 4.0, bigMul: 2.5, bigMulNoHead: 2.0, armCut: 0.2,
};
const MOB = { name: 'スクラップン', hp: 60, atk: 8, interval: 3.4 };
const WAVES = [1, 2, 2];
