// セーブ
const SAVE_KEY = 'tsugihagi-v1';
const DEF = {
  v: 2, screws: 0, lv: 0,
  parts: { head_00: { t: 0, fill: 0, stock: 0 }, armR_00: { t: 0, fill: 0, stock: 0 }, armL_00: { t: 0, fill: 0, stock: 0 }, body_00: { t: 0, fill: 0, stock: 0 }, legs_00: { t: 0, fill: 0, stock: 0 } },
  equip: { head: 'head_00', armR: 'armR_00', armL: 'armL_00', body: 'body_00', legs: 'legs_00' },
  kills: {}, picked: {}, cleared: 0, // ステージごとの撃破数・受け取ったごほうび、クリアしたステージ
  seen: {}, // 見終わった案内
  opt: { bgm: true, se: true, vib: true, auto: false, speed: 1 },
};
// まれに、起動直後だけ保存領域が空に見えることがある。そのまま初期状態で上書きしないよう、
// 「はじめて」と判断したときは、少しあとと最初の保存の直前に読み直す
let fresh = true;
let S = load();
function load() {
  const d = JSON.parse(JSON.stringify(DEF));
  try {
    const s = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
    if (s) { fresh = false; migrate(s); if (!s.seen && (s.cleared > 0 || Object.keys(s.kills || {}).length)) s.seen = { all: 1 }; // 案内ができる前から遊んでいる人には出さない
      return { ...d, ...s, parts: { ...d.parts, ...s.parts }, equip: { ...d.equip, ...s.equip }, opt: { ...d.opt, ...s.opt } }; }
  } catch (e) { /* 保存できない環境では毎回はじめから */ }
  return d;
}
// 古い形式（v1：ステージ1だけの試作）を今の形にする。パーツ・凸・撃破数はそのまま残す
function migrate(s) {
  if (typeof s.kills !== 'number') return;
  const n = s.kills; s.kills = { 1: n }; s.picked = { 1: s.picked || 0 }; s.cleared = n > 0 ? 1 : 0;
  s.screws = (s.scrap || 0) * OVER_SCREW; s.v = 2;
}
// 読み直して、保存データが見つかったら true
function recover() { if (!fresh) return false; const s = load(); if (fresh) return false; S = s; return true; }
function save() { if (recover()) return; fresh = false; try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch (e) { /* 同上 */ } }
