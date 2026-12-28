// 5章「月のうら側」（ステージ21〜25）と、曜日のロボ。開くかどうかは 10_data.js の OPEN で決まる
// ボスの系列は30〜34。ステージの番号とは bossSer（16_data5.js）で行き来する
const stOfSer = n => n >= 30 && n < 35 ? n - 9 : n <= 20 ? +n : 99;   // 系列の番号から、落とすボスのステージ。ステージのボスでなければ99
Object.assign(NEW_POWER, { 21: [21500, 3600, 268, 1520, 114], 22: [24000, 4000, 292, 1680, 124], 23: [26000, 4350, 318, 1820, 134], 24: [28500, 4750, 345, 1980, 146], 25: [40000, 6400, 412, 2200, 162] });
if (OPEN.moon) {
  CHAPTERS.push({ name: '月のうら側', from: 21, to: 25, areas: 5, lv: 3 });
  const who = n => { const s = bossSer(n); return { name: ROBO5[s - 30], armor: PARTS['body_0' + s].armor, type: PARTS['armR_0' + s].type }; };
  stage(21, 'しずかの平原', '平地', { ...who(21), interval: 2.6, big: '月面ダッシュ', move: { k: 'twin', name: '低重力弾', need: 'armR', rate: .55, text: 'ふつうの攻撃が2か所に当たる' } }, { name: 'ピョンポッド' });
  stage(22, 'ほしくず置き場', '悪路', { ...who(22), interval: 3.0, big: '大そうじ', move: { k: 'gust', name: '吸いこみ', need: 'armR', when: [5, 1], text: '必殺ゲージを半分にする' } }, { name: 'スクラポン' });
  stage(23, '月の温室', '水辺', { ...who(23), interval: 2.8, big: 'まんかい', move: { k: 'heal', name: '水やり', need: 'armL', when: [5, 1], rate: .04, text: 'コアを4%直す' } }, { name: 'マメツルン' });
  stage(24, '天のエレベーター', '空中', { ...who(24), interval: 3.0, big: '最上階', move: { k: 'quick', name: '急行', need: 'legs', when: [4, 1], sec: 6, rate: .62, text: '6秒間、攻撃の間隔が短くなる' } }, { name: 'ゴンドラン' });
  // 最後のボスは、残り半分で「第2楽章」に入り、動きと曲が変わる
  stage(25, '月のオルゴール堂', '平地', { ...who(25), interval: 2.8, big: 'こもりうた', move: { k: 'tired', name: 'ねむりの曲', need: 'head', when: [4, 1], sec: 7, rate: .22, text: 'こちらの威力を7秒間22%下げる' },
    two: { title: '第2楽章', interval: 2.5, big: '終わらない曲', move: { k: 'chain', name: 'くりかえし', need: 'armR', text: '大技のすぐ後に、もう1発来る' } } }, { name: 'リンリンボシ' });
}
// ---- 曜日のロボ。端末の曜日で「きょうの相手」が決まる。一度勝った相手とは、いつでも戦える
const WEEK_DAY = '日月火水木金土', isWeek = n => +n >= 47 && +n <= 53, weekOf = n => WEEK_DAY[DAILY5.indexOf(+n)], weekNow = (d = new Date()) => DAILY5[d.getDay()], weekOpen = save => OPEN.week && save.cleared >= CHAPTER1;
const WEEK_LIST = [47, 48, 49, 50, 51, 52, 53], WEEK = { core: 1.45, part: 1.15 };
const WEEK_JOB = { 47: 'アイロンプレスの会社員', 48: '消防車の女隊長', 49: '洗濯機のラッコ', 50: '大工のおじいさん', 51: '金庫をかかえたタヌキ', 52: 'ロードローラーの力士', 53: 'キッチンカーの店員' };
// 強さは、クリアしたいちばん先のステージをもとにする。1対1で戦う
function weekDef(save, n) { const d = foe5(STAGES[guestStage(save)], n, WEEK.core); return { ...d, name: 'お仕事広場', scene: 'week', waves: [], screws: Math.round(d.screws * RIVAL.screws), boss: { ...BOSS_BASE, interval: 2.8, name: d.boss.name, armor: d.boss.armor, type: d.boss.type, big: d.boss.big, core: d.boss.core, part: Math.round(d.boss.part * WEEK.part), atk: d.boss.atk, move: d.boss.move } }; }
// ---- かかる時間のむらをならす。BOTで測って、長すぎるボスは少し弱く、短すぎるボスは少し強くする（どうたい・部位・攻撃の倍率）
const EVEN = { 3: .95, 6: .95, 8: .94, 9: .91, 10: .92, 12: .94, 13: 1.05, 14: 1.05, 15: 1.03, 17: .95, 19: .93, 20: .97, 21: 1.06, 22: 1.05, 24: 1.08 };
for (const st in EVEN) if (STAGES[st]) { const b = STAGES[st].boss; for (const k of ['core', 'part', 'atk']) b[k] = Math.round(b[k] * EVEN[st]); }
