// セーブ
const SAVE_KEY = 'tsugihagi-v1';
const DEF = {
  start: null, // はじめに選んだ姿（13_data3.js の FIG）。null なら、選ぶ画面を出す
  v: 3, screws: 0, nid: 5, rl: 1, xp: 0, ms: null, trip: null, // ms=熟練（12_item.js） rl=ロボLv xp=次のLvまでの経験値 trip=進んでいる途中のステージ（42_modes.js）
  // 手持ちのパーツ。中身の意味は 12_item.js
  items: SLOTS.map((s, i) => ({ u: i + 1, p: s + '_00', q: 'plain', t: 0, f: 0, n: {} })),
  equip: Object.fromEntries(SLOTS.map((s, i) => [s, i + 1])),
  sets: [null, null, null, null, null], set: 0, names: ['', '', '', '', ''], // 装備セット。names は付けた名前。使っているセットの中身は equip。sets にはほかのセットだけが入る（切り替えるときに入れかえる）
  book: Object.fromEntries(SLOTS.map(s => [s + '_00', ['plain']])), // 見つけたクセ
  kai: {}, // 手に入れたことのある改
  tower: 0, story: {}, run: null, // 塔の最高の階、途中の挑戦（42_modes.js）
  kills: {}, picked: {}, cleared: 0, // ステージごとの撃破数・受け取ったごほうび、クリアしたステージ
  mats: null, town: {}, millAt: 0, shop: null, npc: {}, // 街：資材、建物のLv、ネジ工場を最後に受け取った時刻、部品屋の品ぞろえ（52_town.js）、あいさつした施設の人（53_npc.js）
  name: '', title: '', reqs: null, ach: {}, cnt: {}, // ロボの名前、称号、住民の依頼、実績、回数（18_extra.js）
  gold: 0, gacha: null, daily: null, goldGot: null, // 金のネジ、ガチャ（54_gacha.js）、ログインボーナスと目標（55_daily.js）、1回だけの金のネジをどこまで渡したか
  away: [], expAt: 0, expAsk: '', // away=閉じている機能のパーツ（消さずによけておく）、最後に書き出した時刻、書き出しをすすめた日
  seen: {}, talk: {}, // 見終わった案内、見終わった会話（15_story.js）
  mem: null, // 見た目の変更・広場・挑戦・アルバム・友だち（18_extra.js の newMem）
  stk: {}, // 自動で重ねるかの、パーツごとの設定。{ パーツのid: 1=いつも重ねる 0=重ねない }。書いていない名前は opt.stack に合わせる
  adv: '', // 負けたときのひとことで、前に出したもの（72_advice.js）
  drill: null, // 練習場の進み具合（19_drill.js の newDrill）。null は、姿を選ぶ前
  opt: { bgm: true, se: true, amb: true, vib: true, auto: false, wish: false, stack: false, speed: 1, sort: 0, view: 'auto', lulu: 1, big: false, cvd: false, light: false, hand: '' },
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
      if (s.start != null || s.drill) fixDrill(s);
      return ensureLv(stow(ensureTown({ ...d, ...s, rl: s.rl, equip: { ...d.equip, ...s.equip }, opt: { ...d.opt, ...s.opt } }))); }
  } catch (e) { /* 保存できない環境では毎回はじめから */ }
  return setRobo(ensureMs(ensureTown(d)));
}
// いまのセーブの強さ（ロボLvと熟練）を、計算に使う
function setRobo(s) { ROBO.lv = s.rl; ROBO.ms = s.ms; return s; }
// ロボLvができる前のセーブに、倒した回数に応じたLvを付ける
function ensureLv(s) { if (!s.rl) { const n = Object.values(s.kills || {}).reduce((a, b) => a + b, 0); s.rl = n ? lvAim(s.cleared) + Math.min(5, Math.floor(n / 12)) : 1; s.xp = 0; if (n) s.reborn = 1; } ensureMs(s); setRobo(s); const t = s.trip; if (t && (!STAGES[t.st] || (t.a < areasOf(t.st) && t.route && !ROUTES[t.route]))) s.trip = null; return s; }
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
function recover() { if (!fresh) return false; const s = load(); if (fresh) return false; S = s; backup(); return true; }
function save() {
  if (recover()) return; fresh = false; const t = JSON.stringify(S);
  for (;;) try { localStorage.setItem(SAVE_KEY, t); return; } catch (e) { if (!dropBak()) return; }   // 入りきらないときは、控えを古い順に減らして、本体を残す
}
// 閉じている機能のパーツは、消さずに away へよける。開いている版で読むと、手持ちに戻る
function stow(s) {
  // 5章まで進んだセーブを、5章が閉じている版で開いたとき。進み具合は moonAt に残し、開いている版で戻す
  if (s.cleared > LAST_STAGE) { s.moonAt = s.cleared; s.cleared = LAST_STAGE; } else if (OPEN.moon && s.moonAt) { s.cleared = Math.max(s.cleared, s.moonAt); delete s.moonAt; }
  if (s.run && (s.run.st > LAST_STAGE || s.run.top > LAST_STAGE)) { s.run.top = LAST_STAGE; if (s.run.st > LAST_STAGE) s.run.st = nextTheme(s.run.st, Math.random, LAST_STAGE); }
  const off = x => !!PARTS[x.p] && !openSer(PARTS[x.p].series), back = (s.away || []).filter(x => x && PARTS[x.p] && !off(x)), out = s.items.filter(off); if (!back.length && !out.length) return s;
  s.away = [...(s.away || []).filter(x => x && !back.includes(x)), ...out]; s.items = [...s.items.filter(x => !off(x)), ...back]; const has = u => s.items.some(x => x.u === u);
  for (const k of SLOTS) if (!has(s.equip[k])) { const a = s.items.filter(x => PARTS[x.p].slot === k).sort((x, y) => y.t - x.t || tuneLv(y) - tuneLv(x))[0]; s.equip[k] = (a || addItem(s, k + '_0' + (s.start || 0), 'plain')).u; }
  s.sets = (s.sets || []).map(e => e && SLOTS.every(k => has(e[k])) ? e : null); return s;
}
// ---- 控え：その日はじめて開いたときのセーブを、日付のちがう3つまで残す。中身は「通し番号|セーブ」
const BAK = SAVE_KEY + '-bak-', BAK_MAX = 3;
function backups() {
  const a = []; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (!k.startsWith(BAK)) continue; const v = localStorage.getItem(k), j = v.indexOf('|'); a.push({ k, day: k.slice(BAK.length), n: +v.slice(0, j) || 0, text: v.slice(j + 1) }); } } catch (e) { /* 控えなしとして扱う */ }
  return a.sort((x, y) => y.n - x.n);   // 新しい順。端末の日付が動いても、書いた順で数える
}
function dropBak() { const a = backups(); if (!a.length) return false; localStorage.removeItem(a[a.length - 1].k); return true; }
function backup() {
  if (fresh) return; const a = backups(), k = BAK + dayKey(); if (a.some(x => x.k === k)) return; let t = null; try { t = localStorage.getItem(SAVE_KEY); } catch (e) { return; } if (!t) return;
  for (const x of a.slice(BAK_MAX - 1)) localStorage.removeItem(x.k);
  for (;;) try { localStorage.setItem(k, `${(a.length ? a[0].n : 0) + 1}|${t}`); return; } catch (e) { localStorage.removeItem(k); if (!dropBak()) return; }
}
// 控えの中身を、いまの形で読む。こわれていれば null
function readBak(text) { try { const s = JSON.parse(text); if (!s || !Array.isArray(s.items)) return null; migrate(s); fixDrill(s); const d = JSON.parse(JSON.stringify(DEF)), old = { ...ROBO }, r = ensureLv(stow(ensureTown({ ...d, ...s, rl: s.rl, equip: { ...d.equip, ...s.equip }, opt: { ...d.opt, ...s.opt } }))); Object.assign(ROBO, old); return r; } catch (e) { return null; } }
// ---- 書き出しのおすすめ：最後の書き出しから7日たったら、1日1回だけ
const EXP_DAYS = 7;
function expDue(now = Date.now()) {
  if (!S.expAt || S.expAt > now + 864e5) { S.expAt = now; save(); return false; } if (!S.cleared || S.expAsk === dayKey(new Date(now)) || now - S.expAt < EXP_DAYS * 864e5) return false;
  S.expAsk = dayKey(new Date(now)); save(); return true;
}
