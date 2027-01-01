// 塗装・ロボの名前・組み合わせの文字・住民の依頼・実績のデータと計算（描画なし）。どれも強さは変えない
// ---- 塗装。パーツ1個ごとに it.c = 色の番号（36進1文字）＋質感（0つや 1つや消し 2さび）。lit は明るさの足し引き
const PAINTS = [
  { name: 'あか', col: '#d63a2f' }, { name: 'だいだい', col: '#f0801e' }, { name: 'きいろ', col: '#f2c21c' }, { name: 'きみどり', col: '#7fc22f' }, { name: 'みどり', col: '#2c8f4e' }, { name: 'みずいろ', col: '#4bbfe0' },
  { name: 'あお', col: '#2b62c9' }, { name: 'むらさき', col: '#7a48c4' }, { name: 'もも', col: '#f078a8' }, { name: 'ちゃ', col: '#8a5630' }, { name: 'しろ', col: '#e8ecf0', lit: .42 }, { name: 'くろ', col: '#2c3038', lit: -.62 },
  { name: 'こがね', col: '#e0a52a', lit: .16, need: 10 }, { name: 'わかば', col: '#a8dc9a', lit: .2, need: 20 }, { name: 'よぞら', col: '#26337a', lit: -.4, need: 30 }, { name: 'さくら', col: '#f7bcd0', lit: .3, need: 40 },   // need=住民の依頼を終えた数
];
const FINISH = ['つや', 'つや消し', 'さび'], PAINT_COST = 150, paintOf = it => /^[0-9a-f][0-2]$/.test(it.c || '') ? { i: parseInt(it.c[0], 16), g: +it.c[1] } : null, canPaint = it => !isGuest(PARTS[it.p].series), paintOpen = (save, i) => reqDone(save) >= (PAINTS[i].need || 0);
const paintTint = it => { const q = canPaint(it) && paintOf(it); return q ? `${PAINTS[q.i].col}|${q.g}|${PAINTS[q.i].lit || 0}` : null; };
function paint(save, it, i, g) { const c = i.toString(16) + g; if (!PAINTS[i] || !paintOpen(save, i) || !canPaint(it) || it.c === c || save.screws < PAINT_COST) return false; save.screws -= PAINT_COST; it.c = c; cntUp(save, 'paint'); return true; }
// ---- ロボの名前
const ROBO_NAME = 10, robotNameOk = t => [...String(t == null ? '' : t).replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f<>]/g, '').replace(/\s+/g, ' ').trim()].slice(0, ROBO_NAME).join(''), roboName = save => save.name || 'ロボ';
// ---- いろいろな回数。cnt = { paint, shot, shade }
const CNT = ['paint', 'shot', 'shade', 'pull'], cntUp = (save, k, n = 1) => { const c = save.cnt || (save.cnt = {}); c[k] = (c[k] || 0) + n; };
// ---- 組み合わせの文字。5つのパーツ・クセ・★・強化・塗装・名前を短い文字にする。通信はしない。形：つぎはぎ1.中身.合い印
const SHARE = 'TGHG1', QKEYS = () => Object.keys(QUIRKS), STAT_KEYS = () => Object.keys(STAT);
function shareText(save, items) {
  const a = [], q = QKEYS(); for (const s of SLOTS) { const it = items[s]; a.push(PARTS[it.p].series, (it.k ? 1 : 0) | (it.t || 0) << 1, q.indexOf(it.q) + 1, it.r ? q.indexOf(it.r) + 1 : 0, it.c ? parseInt(it.c[0], 16) + 1 : 0, it.c ? +it.c[1] : 0); for (const k of SLOT_STATS[s]) a.push(Math.min(15, it.n[k] || 0)); }
  a.push(save.rl || 1); const n = [...new TextEncoder().encode(save.name || '')]; a.push(n.length, ...n); const b = btoa(String.fromCharCode(...a)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); return `${SHARE}.${b}.${sumText(b)}`;
}
const sumText = s => { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h.toString(36); };
// 読めなければ null。範囲を外れた値は、すべて安全な値に直す
function readShare(text) {
  const m = String(text || '').replace(/\s/g, '').match(/TGHG1\.([A-Za-z0-9_-]{20,400})\.([0-9a-z]{1,8})/); if (!m || sumText(m[1]) !== m[2]) return null;
  try {
    const a = [...atob(m[1].replace(/-/g, '+').replace(/_/g, '/'))].map(c => c.charCodeAt(0)), q = QKEYS(), items = {}; let i = 0; const next = () => { if (i >= a.length) throw 0; return a[i++]; };
    for (const s of SLOTS) {
      const ser = next(), f = next(), q1 = next(), q2 = next(), c = next(), g = next(), id = `${s}_0${ser}`, ok = quirksOf(s); if (!Object.prototype.hasOwnProperty.call(PARTS, id)) return null; const kai = !!(f & 1) && !isSpSer(ser), it = { u: -20 - SLOTS.indexOf(s), p: id, q: ok.includes(q[q1 - 1]) ? q[q1 - 1] : 'plain', t: Math.min(5, f >> 1), f: 0, n: {} };
      if (kai) { it.k = 1; if (ok.includes(q[q2 - 1]) && q[q2 - 1] !== it.q) it.r = q[q2 - 1]; } if (c && PAINTS[c - 1] && g < 3) it.c = (c - 1).toString(16) + g; for (const k of SLOT_STATS[s]) { const v = Math.min(next(), tuneMax(it) - tuneLv(it)); if (v > 0) it.n[k] = v; } items[s] = it;
    }
    const rl = Math.max(1, Math.min(LEVEL.max, next())), len = next(); return { items, rl, name: robotNameOk(new TextDecoder().decode(Uint8Array.from(a.slice(i, i + len)))) };
  } catch (e) { return null; }
}
// 影との1戦。強さは、いま自分がクリアしたいちばん先のステージに、相手の★と強化のぶんを少しだけ足す
function moveOfSer(n) { const st = stOfSer(n), b = STAGES[st] && STAGES[st].boss; return b ? b.move || null : isGuest(n) ? GUESTS[n].move : FIGURES[n] ? FIGURES[n].move : FOE5[n] ? FOE5[n].move : null; }
function shadeDef(save, sh) {
  const d = STAGES[Math.max(1, save.cleared)], b = d.boss, up = SLOTS.reduce((a, s) => a + sh.items[s].t + tuneLv(sh.items[s]) * .5, 0), k = 1 + up * .008, R = Math.round, bp = PARTS[sh.items.body.p], ap = PARTS[sh.items.armR.p];
  return { ...d, name: '影との勝負', rival: PARTS[sh.items.head.p].series, mix: Object.fromEntries(SLOTS.map(s => [s, PARTS[sh.items[s].p].series])), mixTint: Object.fromEntries(SLOTS.map(s => [s, paintTint(sh.items[s])])), scene: 'week', waves: [], boss: { ...BOSS_BASE, interval: 2.8, name: `${sh.name || 'ロボ'}の影`, armor: bp.armor, type: ap.type, big: bp.act, core: R(b.core * 1.35 * k), part: R(b.part * 1.1 * k), atk: R(b.atk * (1 + up * .003)), move: moveOfSer(PARTS[sh.items.head.p].series) } };
}
// ---- 住民の依頼。いつでも3件。期限はない。c = 戦いの記録 { k:'boss'・'area'・'tower', st, hard, direct, its, ser, B, n:{ guard, skill, sp, R, L }, broke, floors }
const inSer = (c, a) => c.ser.filter(n => a.includes(n)).length, armTy = (c, t) => ['armR', 'armL'].every(s => PARTS[c.its[s].p].type === t), bs = f => c => c.k === 'boss' && f(c) ? 1 : 0, kinds = c => new Set(c.ser).size;
const FAM = { ice: [7, 8, 9, 10], wood: [3, 12, 16, 29, 32, 37, 50], fire: [5, 13, 19, 38, 39, 48], sea: [2, 6, 7, 23, 44, 45, 46, 49], sky: [5, 10, 16, 17, 22, 44, 45], old: [11, 14, 15], beast: [6, 10, 11, 19, 38, 44, 45, 49, 51], roll: [1, 8, 11, 13, 30, 31, 52], sound: [2, 18, 26, 34, 35, 36, 37], person: [0, 21, 22, 23, 24, 25, 26, 27, 28, 29] };
const REQS = [   // [開くステージ, 何回, 文, 判定]
  [1, 1, '右と左で、ちがうタイプの腕を付けて、ボスに勝ってほしい', bs(c => PARTS[c.its.armR.p].type !== PARTS[c.its.armL.p].type)], [1, 1, '両方の腕を格闘にして、ボスに勝ってほしい', bs(c => armTy(c, '格闘'))], [1, 1, '軽装のどうたいで、ボスに勝ってほしい', bs(c => PARTS[c.its.body.p].armor === '軽装')], [1, 1, 'ガードを3回以上使って、ボスに勝ってほしい', bs(c => c.n.guard >= 3)],
  [2, 1, '両方の腕を射撃にして、ボスに勝ってほしい', bs(c => armTy(c, '射撃'))], [2, 1, 'バリアのどうたいで、ボスに勝ってほしい', bs(c => PARTS[c.its.body.p].armor === 'バリア')], [2, 1, '同じボスのパーツを3か所以上付けて、ボスに勝ってほしい', bs(c => kinds(c) <= 3 && c.ser.some(n => c.ser.filter(x => x === n).length >= 3))], [2, 1, 'スキルを2回以上使って、ボスに勝ってほしい', bs(c => c.n.skill >= 2)],
  [3, 1, 'ボスの部位を4つとも壊して、勝ってほしい', bs(c => ['head', 'armR', 'armL', 'legs'].every(s => c.broke.includes(s)))], [3, 1, 'ボスの部位を1つも壊さずに、勝ってほしい', bs(c => !c.broke.some(s => s !== 'body'))], [3, 10, 'エリアを10こ、突破してほしい', c => c.k === 'area' ? 1 : 0], [3, 5, 'ボス直行で、5回勝ってほしい', bs(c => c.direct)],
  [4, 1, '両方の腕をビームにして、ボスに勝ってほしい', bs(c => armTy(c, 'ビーム'))], [4, 1, '5か所ぜんぶ、ちがうボスのパーツで、ボスに勝ってほしい', bs(c => kinds(c) === 5)], [4, 3, '地形が「◎」のきゃくぶで、ボスに3回勝ってほしい', bs(c => c.B.land === '◎')], [4, 1, '地形が「△」の苦手なきゃくぶで、ボスに勝ってほしい', bs(c => c.B.land === '△')],
  [5, 1, '重装のどうたいで、ガードを使わずに、ボスに勝ってほしい', bs(c => PARTS[c.its.body.p].armor === '重装' && !c.n.guard)], [5, 1, '「★」のないパーツだけで、ボスに勝ってほしい', bs(c => SLOTS.every(s => !c.its[s].t))], [5, 15, '塔を、合わせて15階のぼってほしい', c => c.k === 'tower' ? c.floors : 0], [5, 1, 'ハードのボスに勝ってほしい', bs(c => c.hard)],
  [5, 1, 'ライバルかコラボのパーツを2つ以上付けて、ボスに勝ってほしい', bs(c => inSer(c, FAM.person) >= 2)], [6, 1, 'みぎうでを使わずに、ボスに勝ってほしい', bs(c => !c.n.R)], [6, 1, 'ひだりうでを使わずに、ボスに勝ってほしい', bs(c => !c.n.L)], [6, 1, '必殺を使わずに、ボスに勝ってほしい', bs(c => !c.n.sp)],
  [7, 2, '海で働くロボのパーツを3つ以上付けて、ボスに2回勝ってほしい', bs(c => inSer(c, FAM.sea) >= 3)], [7, 1, '自分の部位を1つも壊されずに、ボスに勝ってほしい', bs(c => SLOTS.every(s => c.B.hp[s] > 0))], [8, 1, 'どうたいの耐久を7割以上残して、ボスに勝ってほしい', bs(c => c.B.hp.body >= c.B.max.body * .7)], [8, 2, '車輪やキャタピラのきゃくぶで、ボスに2回勝ってほしい', bs(c => FAM.roll.includes(PARTS[c.its.legs.p].series))],
  [10, 10, '氷と雪のパーツを3つ以上付けて、塔を10階のぼってほしい', c => c.k === 'tower' && inSer(c, FAM.ice) >= 3 ? c.floors : 0], [10, 3, '動物の顔のあたまで、ボスに3回勝ってほしい', bs(c => FAM.beast.includes(PARTS[c.its.head.p].series))], [10, 1, '重さが積載をこえたまま、ボスに勝ってほしい', bs(c => c.B.load.k < 1)], [11, 1, '重さを積載の6割までにおさえて、ボスに勝ってほしい', bs(c => c.B.load.w <= c.B.load.load * .6)],
  [12, 10, '森と木のパーツを2つ以上付けて、塔を10階のぼってほしい', c => c.k === 'tower' && inSer(c, FAM.wood) >= 2 ? c.floors : 0], [13, 2, '火をあつかうロボのパーツを3つ以上付けて、ボスに2回勝ってほしい', bs(c => inSer(c, FAM.fire) >= 3)], [15, 2, '石や地の底のパーツを3つ以上付けて、ボスに2回勝ってほしい', bs(c => inSer(c, FAM.old) >= 3)], [15, 3, '「改」のパーツを3つ以上付けて、ボスに3回勝ってほしい', bs(c => SLOTS.filter(s => c.its[s].k).length >= 3)],
  [17, 2, '空のロボのパーツを4つ以上付けて、ボスに2回勝ってほしい', bs(c => inSer(c, FAM.sky) >= 4)], [18, 1, '音を鳴らすロボのパーツを2つ以上付けて、ハードのボスに勝ってほしい', bs(c => c.hard && inSer(c, FAM.sound) >= 2)], [20, 5, '5か所ぜんぶ、ちがうボスのパーツで、ハードのボスに5回勝ってほしい', bs(c => c.hard && kinds(c) === 5)], [20, 30, '人型のロボではなく、動物の顔のあたまで、塔を30階のぼってほしい', c => c.k === 'tower' && FAM.beast.includes(PARTS[c.its.head.p].series) ? c.floors : 0],
];
const newReqs = () => ({ done: {}, p: {} }), reqsOf = save => save.reqs || (save.reqs = newReqs()), reqDone = save => Object.keys((save.reqs || {}).done || {}).length, reqNow = save => { const r = reqsOf(save), a = []; for (let i = 0; i < REQS.length && a.length < 3; i++) if (!r.done[i] && save.cleared >= REQS[i][0]) a.push(i); return a; };
const reqPay = save => ({ screws: Math.round(STAGES[Math.max(1, save.cleared)].screws * 2), mats: 4 }), reqFrom = (save, i) => i * 7 % Math.max(1, save.cleared) + 1;   // だれからの依頼か（ザコのステージの番号）
// 戦いのあとに呼ぶ。終えた依頼の番号を返す。ごほうびは、その場で渡す
function reqUp(save, c) {
  const r = reqsOf(save), out = []; if (!c.ser) c.ser = SLOTS.map(s => PARTS[c.its[s].p].series); for (const i of reqNow(save)) { const n = REQS[i][3](c); if (!(n > 0)) continue; r.p[i] = Math.min(REQS[i][1], (r.p[i] || 0) + n); if (r.p[i] >= REQS[i][1]) { r.done[i] = 1; delete r.p[i]; const p = reqPay(save); save.screws += p.screws; addMats(save, Math.max(1, save.cleared), p.mats); out.push(i); } } return out;
}
function cleanReqs(raw) { const o = newReqs(), r = raw && typeof raw === 'object' ? raw : {}; for (let i = 0; i < REQS.length; i++) { if ((r.done || {})[i]) o.done[i] = 1; else { const n = Math.max(0, Math.min(REQS[i][1] - 1, Math.floor(+(r.p || {})[i]) || 0)); if (n) o.p[i] = n; } } return o; }
// ---- 実績と称号。いまのセーブから分かるものは、さかのぼって達成になる
const winsOf = s => Object.values(s.kills || {}).reduce((a, b) => a + b, 0), hardN = s => Object.keys(s.kills || {}).filter(k => k[0] === 'h' && s.kills[k]).length, wornOf = s => SLOTS.map(k => s.items.find(x => x.u === s.equip[k])).filter(Boolean), quirkN = s => Object.values(s.book || {}).reduce((a, b) => a + b.length, 0), kaiN = s => Object.keys(s.kai || {}).length, bookN = s => Object.keys(s.book || {}).length, memoN = s => Object.keys(s.talk || {}).filter(k => /^[oq]\d|^g\d+q/.test(k)).length, keyN = (s, re) => Object.keys(s.kills || {}).filter(k => re.test(k) && s.kills[k]).length;
const at = (name, title, need, now) => ({ name, title, need, now });
const ACHS = {
  c1: at('ステージ1をクリアする', 'つぎはぎ見習い', 1, s => s.cleared), c5: at('1章をクリアする', '地上のまもり手', 5, s => s.cleared), c10: at('2章をクリアする', '海と雪の旅人', 10, s => s.cleared), c15: at('3章をクリアする', '地の底の探検家', 15, s => s.cleared), c20: at('4章をクリアする', '金の糸の友だち', 20, s => s.cleared), c25: at('5章をクリアする', '月の曲の聞き手', 25, s => s.cleared),
  w10: at('ボスに10回勝つ', 'かけだしの挑戦者', 10, winsOf), w50: at('ボスに50回勝つ', 'うで自慢', 50, winsOf), w200: at('ボスに200回勝つ', '百戦のつぎはぎ', 200, winsOf), w500: at('ボスに500回勝つ', '伝説のつぎはぎ', 500, winsOf),
  p25: at('パーツを25種見つける', '部品ひろい', 25, bookN), p75: at('パーツを75種見つける', '部品あつめ', 75, bookN), p150: at('パーツを150種見つける', '部品はかせ', 150, bookN), p250: at('パーツを250種見つける', '部品の王さま', 250, bookN), q100: at('クセを100種見つける', 'クセ見習い', 100, quirkN), q400: at('クセを400種見つける', 'クセ通', 400, quirkN), q1000: at('クセを1000種見つける', 'クセの先生', 1000, quirkN),
  s1: at('★5のパーツを作る', '重ねた人', 1, s => s.items.filter(x => x.t >= 5).length), s5: at('★5のパーツを5個作る', '五つ星の工房', 5, s => s.items.filter(x => x.t >= 5).length), s55: at('★5のパーツを5か所に付ける', '星をまとう者', 5, s => wornOf(s).filter(x => x.t >= 5).length), t10: at('1つのパーツを10回強化する', '強化の職人', 10, s => Math.max(0, ...s.items.map(tuneLv))), t100: at('合わせて100回強化する', 'ねじの達人', 100, s => s.items.reduce((a, x) => a + tuneLv(x), 0)),
  h1: at('ハードのボスに勝つ', 'あついまなざし', 1, hardN), h10: at('ハードのボス10体に勝つ', '紫の炎', 10, hardN), h20: at('ハードのボス20体に勝つ', 'ハードの王', 20, hardN), k1: at('「改」を1種見つける', '改造のはじまり', 1, kaiN), k25: at('「改」を25種見つける', '改ずき', 25, kaiN), k60: at('「改」を60種見つける', '改の殿堂', 60, kaiN),
  f10: at('塔の10階に着く', '塔のぼり', 10, s => s.tower || 0), f30: at('塔の30階に着く', '雲の上の人', 30, s => s.tower || 0), f50: at('塔の50階に着く', '塔の常連', 50, s => s.tower || 0), f100: at('塔の100階に着く', 'はてなしの人', 100, s => s.tower || 0),
  b6: at('街の建物6つを、全部建てる', '町づくり', 6, s => Object.keys(TOWN).filter(k => townLv(s, k)).length), b24: at('建物Lvを合わせて24にする', '町の顔', 24, s => townSum(s)), b48: at('建物を全部Lv8にする', 'ロボの都の主', 48, s => townSum(s)), r40: at('住民を40にする', 'にぎやかな町', 40, s => residents(s).length),
  v4: at('ライバル4体に勝つ', '好敵手', 4, s => keyN(s, /^s/)), g6: at('コラボの6人に勝つ', '鐘の友だち', 6, s => keyN(s, /^c/)), d1: at('曜日のロボに勝つ', 'きょうの相手', 1, s => keyN(s, /^w/)), d7: at('曜日のロボ7体に勝つ', '一週間のともだち', 7, s => keyN(s, /^w/)),
  m5: at('思い出を5つ聞く', '聞き上手', 5, memoN), m20: at('思い出を20聞く', '思い出の番人', 20, memoN), e5: at('同じボスのパーツを5か所に付ける', 'おそろい', 5, s => Math.max(0, ...wornOf(s).map((x, i, a) => PARTS[x.p].series === s.start ? 0 : a.filter(y => PARTS[y.p].series === PARTS[x.p].series).length))), x5: at('5か所ぜんぶ、ちがうボスのパーツにする', 'ツギハギ魂', 5, s => new Set(wornOf(s).map(x => PARTS[x.p].series)).size),
  u0: at('「格闘」の熟練をLv10にする', '格闘の達人', 10, s => msLv((s.ms || {}).格闘)), u1: at('「射撃」の熟練をLv10にする', '射撃の名手', 10, s => msLv((s.ms || {}).射撃)), u2: at('「ビーム」の熟練をLv10にする', '光の使い手', 10, s => msLv((s.ms || {}).ビーム)), u3: at('「必殺」の熟練をLv10にする', '必殺の極み', 10, s => msLv((s.ms || {}).必殺)), u4: at('「スキル」の熟練をLv10にする', '知恵ぶくろ', 10, s => msLv((s.ms || {}).スキル)), u5: at('「ガード」の熟練をLv10にする', '鉄壁のまもり手', 10, s => msLv((s.ms || {}).ガード)), u6: at('熟練を、全部Lv10にする', 'ツギハギ名人', 6, s => MASTER.kinds.filter(k => msLv((s.ms || {})[k]) >= MASTER.max).length),
  a10: at('住民の依頼を10件かなえる', '町のたすけ', 10, s => reqDone(s)), a40: at('住民の依頼を40件かなえる', '町の英雄', 40, s => reqDone(s)), z5: at('5か所ぜんぶに色をぬる', '色の魔法使い', 5, s => wornOf(s).filter(paintOf).length), l5: at('ガチャの限定ロボのパーツを5種見つける', 'カプセルの友', 5, s => Object.keys(s.book || {}).filter(id => PARTS[id] && PARTS[id].series >= 35 && PARTS[id].series < 47).length), n10: at('ボスの挑戦を10こ達成する', 'ひとひねり', 10, s => chalSum(s)), n30: at('ボスの挑戦を30こ達成する', '挑戦の達人', 30, s => chalSum(s)), o50: at('1つのパーツで、ボスを50回倒す', '相棒といっしょ', 50, s => Math.max(0, ...s.items.map(x => x.m || 0))), g3: at('勝ち抜き戦で、3人抜く', '三人抜き', 3, s => (s.mem || {}).best || 0), i1: at('写真をとる', '記念の1枚', 1, s => (s.cnt || {}).shot || 0), y3: at('影との勝負に3回勝つ', '影ふみ名人', 3, s => (s.cnt || {}).shade || 0),
};
// 新しく達成したものの番号を返す
function achCheck(save) { const a = save.ach || (save.ach = {}), out = []; for (const k in ACHS) if (!a[k] && ACHS[k].now(save) >= ACHS[k].need) { a[k] = 1; out.push(k); } return out; }
function cleanExtra(d, raw) { d.name = robotNameOk(raw.name); d.reqs = cleanReqs(raw.reqs); d.ach = {}; for (const k in ACHS) if ((raw.ach || {})[k]) d.ach[k] = 1; d.title = typeof raw.title === 'string' && d.ach[raw.title] ? raw.title : ''; d.cnt = {}; for (const k of CNT) { const n = Math.max(0, Math.min(1e6, Math.floor(+(raw.cnt || {})[k]) || 0)); if (n) d.cnt[k] = n; } d.mem = cleanMem(raw.mem); const mo = (v, m) => Math.max(0, Math.min(m, Math.floor(+v) || 0)); d.mo = mo(raw.mo, ROAD.max); d.moP = mo(raw.moP, ROAD.moto - 1); const rp = raw.road && Array.isArray(raw.road.p) ? [...new Set(raw.road.p)].filter(p => typeof p === 'string' && Object.prototype.hasOwnProperty.call(PARTS, p)).slice(0, SLOTS.length) : []; if (rp.length) d.road = { p: rp, k: raw.road.k ? 1 : 0 }; }

// ---- 長く遊ぶ楽しみ。mem = { skin:見た目だけ替えた部位, park:広場にかざったロボ, chal:挑戦の達成（ステージごとのビット）, album:旅のアルバム, pals:友だちの組み合わせ, best:勝ち抜きの記録, combo:見つけた組み合わせ（77_combo.js の番号） }
const PARK_MAX = 3, ALBUM_MAX = 40, PAL_MAX = 5, newMem = () => ({ skin: {}, park: [], chal: {}, album: [], pals: [], best: 0, combo: {} }), memOf = save => { const m = save.mem || (save.mem = {}), n = newMem(); for (const k in n) if (!(k in m)) m[k] = n[k]; return m; };
// 見た目を写したもの q:5か所の系列 t:★の段階 c:塗装。広場とアルバムで使う
const okLook = l => { if (!l || !Array.isArray(l.q) || l.q.length !== 5 || !SLOTS.every((s, i) => Object.prototype.hasOwnProperty.call(PARTS, `${s}_0${l.q[i]}`))) return null; return { q: l.q.map(Number), t: SLOTS.map((_, i) => Math.max(0, Math.min(5, Math.floor(+(l.t || [])[i]) || 0))), c: SLOTS.map((_, i) => /^[0-9a-f][0-2]$/.test((l.c || [])[i] || '') ? l.c[i] : ''), n: robotNameOk(l.n) }; };
const lookItems = l => Object.fromEntries(SLOTS.map((s, i) => [s, { p: `${s}_0${l.q[i]}`, t: l.t[i], q: 'plain', n: {}, ...(l.c[i] ? { c: l.c[i] } : {}) }])), lookFrom = (its, skin = {}, name = '') => ({ q: SLOTS.map(s => PARTS[skin[s] || its[s].p].series), t: SLOTS.map(s => its[s].t || 0), c: SLOTS.map(s => its[s].c || ''), n: name });
function cleanMem(raw) {
  const o = newMem(), r = raw && typeof raw === 'object' ? raw : {}; for (const s of SLOTS) { const id = (r.skin || {})[s]; if (typeof id === 'string' && Object.prototype.hasOwnProperty.call(PARTS, id) && PARTS[id].slot === s) o.skin[s] = id; }
  o.park = (Array.isArray(r.park) ? r.park : []).map(okLook).filter(Boolean).slice(0, PARK_MAX); for (const st in STAGES) { const v = Math.max(0, Math.min(7, Math.floor(+(r.chal || {})[st]) || 0)); if (v) o.chal[st] = v; } for (let i = 0; i < COMBOS.length; i++) if ((r.combo || {})[i]) o.combo[i] = 1;
  o.album = (Array.isArray(r.album) ? r.album : []).slice(-ALBUM_MAX).map(a => { const l = okLook(a); return l && /^\d{4}-\d\d-\d\d$/.test(a.d || '') ? { ...l, d: a.d, s: robotTextOk(a.s), st: STAGES[a.st] ? +a.st : 1 } : null; }).filter(Boolean); o.pals = (Array.isArray(r.pals) ? r.pals : []).filter(t => typeof t === 'string' && readShare(t)).slice(0, PAL_MAX); o.best = Math.max(0, Math.min(PAL_MAX, Math.floor(+r.best) || 0)); return o;
}
const robotTextOk = t => [...String(t == null ? '' : t).replace(/[\u0000-\u001f<>]/g, '')].slice(0, 30).join('');
// ---- ボスの挑戦。ステージごとに3つ。ふつうに勝ったときに、いっしょに判定する（ハードとボス直行でもよい）。ごほうびは、広場の飾りと称号だけ
const CHAL = [
  ['格闘のうでだけで勝つ', c => armTy(c, '格闘')], ['30秒以内に勝つ', c => c.B.time <= 30], ['自分の部位を、1つも壊されない', c => SLOTS.every(s => c.B.hp[s] > 0)], ['射撃のうでだけで勝つ', c => armTy(c, '射撃')], ['4つの部位を、全部壊して勝つ', c => ['head', 'armR', 'armL', 'legs'].every(s => c.broke.includes(s))], ['ガードを使わずに勝つ', c => !c.n.guard],
  ['5か所とも、ちがうロボのパーツで勝つ', c => new Set(SLOTS.map(s => PARTS[c.its[s].p].series)).size === 5], ['ビームのうでだけで勝つ', c => armTy(c, 'ビーム')], ['必殺技を使わずに勝つ', c => !c.n.sp], ['大技を「ぴったり」ガードして勝つ', c => (c.n.just || 0) > 0], ['どうたいの耐久を、半分以上残す', c => c.B.hp.body >= c.B.max.body * .5],
];
const chalOf = st => [0, 4, 7].map(k => CHAL[(st * 3 + k) % CHAL.length]), chalSum = save => Object.values((save.mem || {}).chal || {}).reduce((a, v) => a + (v & 1) + (v >> 1 & 1) + (v >> 2 & 1), 0);
// 勝ったあとに呼ぶ。新しく達成した挑戦の文を返す
function chalUp(save, st, c) { const m = memOf(save), was = m.chal[st] || 0, out = []; let v = was; chalOf(st).forEach(([t, f], i) => { if (!(was >> i & 1) && f(c)) { v |= 1 << i; out.push(t); } }); if (v !== was) m.chal[st] = v; return out; }
// 広場の飾り。挑戦の数で、ひとりでにふえる
const PARK_DECO = [[3, 'flower', '花だん'], [8, 'lamp', 'ちょうちん'], [15, 'bench', 'ベンチ'], [25, 'fountain', 'ふんすい'], [38, 'balloon', '風船のアーチ'], [52, 'statue', '金のロボ像']], decoOn = save => PARK_DECO.filter(d => chalSum(save) >= d[0]).map(d => d[1]);
// ---- 街の人が、いまの装備に気づいて話す。[付けている系列の集まり（FAM の名前か番号）, いくつ以上, 文…]
const WEAR = {
  craft: [['fire', 2, 'そのパーツ、まだ、あったかいね。火をあつかう子の、いい鉄だ！'], ['roll', 1, '足まわりの音、いいねえ。油、さしていきなよ！'], ['ice', 2, 'ひんやりしてる！ 関節がこおらないように、ちょっと見せて']],
  scrap: [['wood', 2, '森のにおいがする。おれの花も、よろこんでる'], ['old', 2, '石のパーツ、重いだろ。おれが、かたをもんでやる'], ['person', 3, 'きれいな姿だな。だいじに、だいじに、使うんだぞ']],
  mill: [[[22], 1, 'おや、ツバメの郵便屋さんの。手紙は、とどいたかねえ'], [[21], 1, 'その傘、すてきだねえ。むかし、じいさんと相合い傘をしたもんさ'], ['ice', 2, 'まあ、つめたい体だこと。ほら、お茶であったまっておいき']],
  shop: [['sea', 2, '海のパーツだ！ うちの魚の缶づめ、いっしょにどう？'], [[17], 1, 'カーニバロンの風船だ！ 1つ、売ってくれない？'], ['sky', 2, '空のパーツ、いいなあ。配達、手伝ってくれない？']],
  lab: [['sound', 2, 'いま、いい音がしたわ。もう1回、鳴らして。研究のためよ'], ['beast', 1, 'そのお顔、かわいい！ なでても…いえ、調べても、いいかしら？'], [[14], 1, '水晶のパーツね！ 光のまがり方が、たまらないわ']],
  gate: [['sky', 2, '空のパーツなら、塔も、ひとっとびでありますな！'], [[23], 1, '灯台の騎士どのの装備！ 思わず、けいれいであります！'], [[18], 1, 'その時計、合っておりますか？ わたしのは、止まっております']],
};
const wearN = (ser, f) => { const a = Array.isArray(f) ? f : FAM[f]; return ser.filter(n => a.includes(n)).length; };
const wearSay = (save, k) => { const it = SLOTS.map(s => itemOf(save, save.equip[s])); if (it.some(x => !x)) return []; const skin = (save.mem || {}).skin || {}, ser = it.map((x, i) => PARTS[skin[SLOTS[i]] || x.p].series), a = (WEAR[k] || []).filter(w => wearN(ser, w[0]) >= w[1]).map(w => ['j', w[2]]); if (it.every(x => x.t >= 5) && WEAR[k]) a.push(['j', '全身、金色にかがやいてる！']); return a; };
