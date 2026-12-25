// セーブ
const SAVE_KEY = 'tsugihagi-v1';
const DEF = {
  start: null, // はじめに選んだ姿（13_data3.js の FIG）。null なら、選ぶ画面を出す
  v: 3, screws: 0, nid: 5, rl: 1, xp: 0, trip: null, // rl=ロボLv xp=次のLvまでの経験値 trip=進んでいる途中のステージ（42_modes.js）
  // 手持ちのパーツ。中身の意味は 12_item.js
  items: SLOTS.map((s, i) => ({ u: i + 1, p: s + '_00', q: 'plain', t: 0, f: 0, n: {} })),
  equip: Object.fromEntries(SLOTS.map((s, i) => [s, i + 1])),
  sets: [null, null, null, null, null], set: 0, names: ['', '', '', '', ''], // 装備セット。names は付けた名前。使っているセットの中身は equip。sets にはほかのセットだけが入る（切り替えるときに入れかえる）
  book: Object.fromEntries(SLOTS.map(s => [s + '_00', ['plain']])), // 見つけたクセ
  kai: {}, // 手に入れたことのある改
  tower: 0, story: {}, run: null, // 塔の最高の階、途中の挑戦（42_modes.js）
  kills: {}, picked: {}, cleared: 0, // ステージごとの撃破数・受け取ったごほうび、クリアしたステージ
  mats: null, town: {}, millAt: 0, shop: null, npc: {}, // 街：資材、建物のLv、ネジ工場を最後に受け取った時刻、部品屋の品ぞろえ（52_town.js）、あいさつした施設の人（53_npc.js）
  seen: {}, talk: {}, // 見終わった案内、見終わった会話（15_story.js）
  opt: { bgm: true, se: true, vib: true, auto: false, speed: 1, sort: 0, view: 'auto', lulu: 1 },
};
// まれに、起動直後だけ保存領域が空に見えることがある。そのまま初期状態で上書きしないよう、
// 「はじめて」と判断したときは、少しあとと最初の保存の直前に読み直す
let fresh = true;
let S = load();
function load() {
  const d = JSON.parse(JSON.stringify(DEF));
  try {
    const s = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
    if (s) { fresh = false; const old = JSON.stringify(s); if (migrate(s)) try { localStorage.setItem(SAVE_KEY + '-old', old); localStorage.setItem(SAVE_KEY, JSON.stringify(s)); } catch (e) { /* 控えを残せなくても続ける */ } if (!s.seen && (s.cleared > 0 || Object.keys(s.kills || {}).length)) s.seen = { all: 1 }; if (!('start' in s) || (s.start !== null && !isFig(s.start))) s.start = 0; // 姿を選べる前のセーブは、ブリキで始めたことにする
      // 案内ができる前から遊んでいる人には出さない
      return ensureLv(ensureTown({ ...d, ...s, rl: s.rl, equip: { ...d.equip, ...s.equip }, opt: { ...d.opt, ...s.opt } })); }
  } catch (e) { /* 保存できない環境では毎回はじめから */ }
  return ensureTown(d);
}
// ロボLvができる前のセーブに、倒した回数に応じたLvを付ける
function ensureLv(s) { if (!s.rl) { const n = Object.values(s.kills || {}).reduce((a, b) => a + b, 0); s.rl = n ? lvAim(s.cleared) + Math.min(5, Math.floor(n / 12)) : 1; s.xp = 0; if (n) s.reborn = 1; } ROBO.lv = s.rl; const t = s.trip; if (t && (!STAGES[t.st] || (t.a < areasOf(t.st) && t.route && !ROUTES[t.route]))) s.trip = null; return s; }
// 古い形式を今の形にする。変えたら true（元のデータは「キー-old」に控えを残す）
function migrate(s) {
  if (s.v >= 3) return false;
  if (typeof s.kills === 'number') { const n = s.kills; s.kills = { 1: n }; s.picked = { 1: s.picked || 0 }; s.cleared = n > 0 ? 1 : 0; s.screws = (s.scrap || 0) * 15; delete s.scrap; } // v1：ステージ1だけの試作
  // v2：同じパーツは1つにまとまり、チューニングはロボ全体だった。★を増やした1個と、重ねる前の1個ずつに分け、使ったネジは全額もどす
  let back = 0; for (let i = 0; i < (s.lv || 0); i++) back += Math.round(60 * 1.45 ** i);
  const old = s.parts || {}, eq = s.equip || {}; s.v = 3; s.screws = (s.screws || 0) + back; s.items = []; s.nid = 0; s.book = {}; s.kai = {}; s.equip = {}; s.refund = back;
  for (const slot of SLOTS) if (!old[slot + '_00']) old[slot + '_00'] = {};
  for (const id in old) { if (!PARTS[id]) continue; const p = old[id], it = addItem(s, id, 'plain', { t: p.t || 0, f: p.fill || 0 }); if (eq[PARTS[id].slot] === id) s.equip[PARTS[id].slot] = it.u; for (let i = 0; i < (p.stock || 0); i++) addItem(s, id, rollQuirk(PARTS[id].slot), { w: 1 }); }
  for (const slot of SLOTS) if (!s.equip[slot]) s.equip[slot] = s.items.find(x => x.p === slot + '_00').u;
  delete s.parts; delete s.lv; delete s.best; delete s.tut; return true;
}
// 読み直して、保存データが見つかったら true
function recover() { if (!fresh) return false; const s = load(); if (fresh) return false; S = s; return true; }
function save() { if (recover()) return; fresh = false; try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch (e) { /* 同上 */ } }
