// セーブ
const SAVE_KEY = 'tsugihagi-v1';
const DEF = {
  v: 1, scrap: 0,
  parts: { head_00: { t: 0, fill: 0, stock: 0 }, armR_00: { t: 0, fill: 0, stock: 0 }, armL_00: { t: 0, fill: 0, stock: 0 }, body_00: { t: 0, fill: 0, stock: 0 }, legs_00: { t: 0, fill: 0, stock: 0 } },
  equip: { head: 'head_00', armR: 'armR_00', armL: 'armL_00', body: 'body_00', legs: 'legs_00' },
  kills: 0, picked: 0, best: 0, tut: false,
  opt: { se: true, auto: false, speed: 1, direct: false, level: 1 },
};
let S = load();
function load() {
  const d = JSON.parse(JSON.stringify(DEF));
  try {
    const s = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
    if (s) return { ...d, ...s, parts: { ...d.parts, ...s.parts }, equip: { ...d.equip, ...s.equip }, opt: { ...d.opt, ...s.opt } };
  } catch (e) { /* 保存できない環境では毎回はじめから */ }
  return d;
}
function save() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch (e) { /* 同上 */ } }
