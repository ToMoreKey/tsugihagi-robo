// 図と、動く見本。練習場の札（69_drill_ui.js）と、ルルのノート（82_note.js）で使う。数字は、すべてデータから入れる
// ---- 動く絵。見えているあいだだけ動かす。「動きをへらす」では、still の時刻の1枚を出す
let figLive = [];
function figCv(w, h, draw, still = 0) { const cv = el('canvas', 'figcv'), q = { cv, c: fitCanvas(cv, w, h), w, h, t: still, draw }; draw(q.c, still, w, h); if (!CALM) figLive.push(q); return cv; }
function figTick(dt) { if (!figLive.length) return; figLive = figLive.filter(q => q.cv.isConnected); for (const q of figLive) { if (q.cv.offsetParent === null) continue; q.t += dt; q.c.clearRect(0, 0, q.w, q.h); q.draw(q.c, q.t, q.w, q.h); } }
// 横棒で、数のちがいを見せる。rows = [[名前, 値, 値の文, 印]]。印は good・bad・''（色だけでなく、名前と数でも分かるようにする）
function figBars(rows, { cap = '' } = {}) {
  const g = el('div', 'fbars'), m = Math.max(...rows.map(r => r[1]), 1); for (const [name, v, text, cls = ''] of rows) { const i = el('i'), u = el('u'); u.style.width = Math.max(4, v / m * 100) + '%'; i.append(u); g.append(el('b', '', name), i, el('span', cls, text)); g.lastChild.previousSibling.className = cls; } if (cap) g.append(el('small', '', cap)); return g;
}
// 小さな札を横に並べる。a = [[上の字, 下の字, パーツの絵の番号]]
function figChips(a) { const g = el('div', 'fchips'); for (const [t, s, id] of a) { const d = el('div'); if (id) { const cv = el('canvas'); d.append(cv); partIcon(cv, id, 52); } d.append(el('b', '', t), el('span', '', brk(s))); g.append(d); } return g; }
// 行動順の線の、小さな見本。marks = [[秒, 'me' か 'foe' か 'big', 文字]]
function figLine(c, x, y, w, marks, secs = 5) {
  const X = s => x + Math.max(0, Math.min(1, s / secs)) * w; c.textAlign = 'center'; c.font = `900 11px ${FONT}`; c.fillStyle = '#c9d3da'; c.fillText('いま', x - 2, y - 15); c.strokeStyle = '#5b6670'; c.lineWidth = 4; c.lineCap = 'round'; c.beginPath(); c.moveTo(x, y); c.lineTo(x + w, y); c.stroke(); for (let i = 0; i <= secs; i++) { c.fillStyle = i ? '#5b6670' : '#ffcf4a'; c.fillRect(X(i) - 1.5, y - 7, 3, 14); }
  for (const [s, k, t] of marks) { cc(c, X(s), y, k === 'big' ? 14 : 11, { me: '#2f7fb8', foe: '#b5622a', big: '#e0301e' }[k], '#fff', 2); c.fillStyle = '#fff'; c.font = `900 11px ${FONT}`; c.fillText(t || { me: '自', foe: '敵', big: '大' }[k], X(s), y + 4); }
}
// 時間が止まるしくみ：線が進む → 止まる → 押す → また進む
const figFlow = (w = 330, h = 92) => figCv(w, h, (c, t) => {
  const p = t % 4.4, run = p < 2, s = run ? 3.4 * (1 - p / 2) : p < 3.5 ? 0 : 3.4 * ((p - 3.5) / .9), stop = !run && p < 3.5; figLine(c, 38, 34, w - 118, [[Math.max(0, s), 'me']]);
  c.font = `900 13px ${FONT}`; c.textAlign = 'center'; const label = stop ? '時間が止まる' : run ? 'ゲージがたまる' : '時間が動きだす'; rr(c, 14, h - 32, w - 108, 24, 12, stop ? '#ffcf4a' : '#30444f', null, 0); c.fillStyle = stop ? '#16212b' : '#fff3d6'; c.fillText(label, 14 + (w - 108) / 2, h - 15);
  const press = p > 2.7 && p < 3.2; cc(c, w - 40, 46, press ? 26 : 29, stop ? '#22333f' : '#1c2832', stop ? '#ffcf4a' : '#4a606c', 4); c.fillStyle = stop ? '#fff3d6' : '#7d8c96'; c.font = `900 10.5px ${FONT}`; c.fillText('みぎうで', w - 40, 50); if (stop && p > 2.35) figHand(c, w - 34 + (press ? 0 : 5), 54 + (press ? 0 : 8), .8);
}, 2.9);
// 指の印
function figHand(c, x, y, k = 1) { c.save(); c.translate(x, y); c.scale(k, k); c.lineJoin = 'round'; c.lineWidth = 3; c.strokeStyle = '#16212b'; c.fillStyle = '#fff'; c.beginPath(); c.roundRect(-5, 0, 10, 26, 5); c.roundRect(-9, 17, 28, 20, 8); c.stroke(); c.fill(); c.beginPath(); c.roundRect(-3.5, 1.5, 7, 26, 3.5); c.fill(); c.restore(); }
// ロボの全身を1体。ser は系列の番号5つ
function figBot(ser, w, h, { flip = false, tint = null } = {}) { return figCv(w, h, (c, t) => { const k = (h - 14) / 178 * fitS(ser, 168); drawIdle(c, w / 2 - (flip ? -4 : 4) * k, h - 8, k, ser, { t, tint }, flip); }, 0); }
// ---- ルルのノート（24_note.js）の図。大きさは、縦画面と横画面で少し変える。数字と絵は、できるだけ自分のロボのものを使う
const FW = () => tall ? 326 : 288, FH = 142, fTxt = (c, t, x, y, z = 13, col = '#fff3d6', al = 'center') => { c.font = `900 ${z}px ${FONT}`; c.textAlign = al; c.fillStyle = col; c.fillText(t, x, y); };
const mySer = () => S.start || 0, fSer = () => [...new Set([mySer(), ...S.items.filter(x => PARTS[x.p].slot === 'armR' && !isSpSer(PARTS[x.p].series)).map(x => PARTS[x.p].series), 1])].slice(0, 4);
const fBot = (c, x, y, h, ser, o = {}, flip = false) => drawIdle(c, x, y, h / 178 * fitS(ser, 168), ser, o, flip, 0, {});   // 高さ h のロボ。(x, y) は足もと
const fPill = (c, t, x, y, w, on) => { rr(c, x - w / 2, y - 12, w, 24, 12, on ? '#ffcf4a' : '#30444f', null, 0); fTxt(c, t, x, y + 4.5, 12.5, on ? '#16212b' : '#c9d3da'); };
// 腕が次々に替わる
const figSwap = () => { const a = fSer(); return figCv(FW(), FH, (c, t, w, h) => { const n = Math.floor(t / 1.8) % a.length, k = t % 1.8, p = PARTS['armR_0' + a[n]]; fBot(c, w * .3, h - 8, h - 22, { ...serAll(mySer()), armR: a[n] }, { t, pop: k < .4 && t > 1.8 ? { slot: 'armR', k: k / .4 } : null }); fPill(c, 'みぎうで', w * .74, 32, 92); fTxt(c, p.name, w * .74, 72, 15, '#ffd98a'); fTxt(c, `わざ「${ARTS[p.art].name}」`, w * .74, 96, 12.5, '#c9d3da'); }); };
// 道のり
const figRoad = () => figCv(FW(), FH, (c, t, w) => {
  const n = CHAPTERS[1].areas, X = i => 32 + i * (w - 64) / n, u = CALM ? 1.5 : t * .45 % (n + .6), at = Math.min(n, Math.floor(u)), names = ['near', 'nest', 'yard']; c.strokeStyle = '#5b6670'; c.lineWidth = 5; c.beginPath(); c.moveTo(X(0), 84); c.lineTo(X(n), 84); c.stroke();
  for (let i = 0; i <= n; i++) { cc(c, X(i), 84, i === n ? 21 : 17, i < at ? '#3c8a5a' : i === at ? '#ffcf4a' : '#30444f', '#16212b', 3); fTxt(c, i === n ? 'ボス' : String(i + 1), X(i), 89, i === n ? 11 : 14, i === at ? '#16212b' : '#fff3d6'); }
  const x = X(Math.min(n, u)); pg(c, [[x - 7, 46], [x + 7, 46], [x, 58]], '#6fd0ff', null); fTxt(c, '自分', x, 40, 12, '#9fdcff'); if (at < n) { const a = ROUTES[names[at % 3]], b = ROUTES[names[(at + 1) % 3]], q = (X(at) + X(at + 1)) / 2; fTxt(c, `${a.name}　か　${b.name}`, Math.max(92, Math.min(w - 92, q)), 128, 12.5, '#ffd98a'); } else fTxt(c, 'この先はボス！', w - 60, 128, 12.5, '#ff9a7a');
}, 1);
// 2本のうでの、待つ長さのちがい
const figWait = () => { const a = ['armR', 'armL'].map(s => [SLOT_NAME[s], statsOf(worn(s)).wait]); return figCv(FW(), FH, (c, t, w) => a.forEach(([n, s], i) => { const y = 46 + i * 62, k = t % 5; fTxt(c, `${n}　${s.toFixed(1)}秒`, 14, y - 20, 13, '#ffd98a', 'left'); const X = v => 20 + v / 5 * (w - 40); c.strokeStyle = '#5b6670'; c.lineWidth = 4; c.beginPath(); c.moveTo(X(0), y); c.lineTo(X(5), y); c.stroke(); for (let v = 0; v <= 5; v++) { c.fillStyle = v ? '#5b6670' : '#ffcf4a'; c.fillRect(X(v) - 1.5, y - 7, 3, 14); } const left = Math.max(0, s - k % (s + .35)); cc(c, X(left), y, 12, left < .06 ? '#ffcf4a' : '#2f7fb8', '#fff', 2); fTxt(c, '自', X(left), y + 4, 11, left < .06 ? '#16212b' : '#fff'); }), .8); };
// ボスの部位を、順に狙う
const figAim = () => { const n = bossSer(Math.max(1, Math.min(LAST_STAGE, S.cleared))), ser = serAll(n), a = [['armR', '攻撃が弱くなる'], ['legs', '動きがおそくなる'], ['head', '大技が弱くなる'], ['body', '0になると、勝ち！']]; return figCv(FW(), FH, (c, t, w, h) => { const [s, m] = a[Math.floor(t / 1.6) % 4], k = (h - 22) / 178 * fitS(ser, 168), z = zoneOf(ser, s), x = w * .3, y = h - 8; fBot(c, x, y, h - 22, ser, { t }, true); const r = 19 + Math.sin(t * 5) * 1.5, p = [x - z[0] * k, y - GROUND * k + z[1] * k]; for (const [q, v] of [[INK, 6], ['#ffcf4a', 3]]) { c.strokeStyle = q; c.lineWidth = v; c.beginPath(); c.arc(p[0], p[1], r, 0, 7); c.stroke(); } fPill(c, SLOT_NAME[s], w * .73, 52, 96, true); fTxt(c, m, w * .73, 88, 13); }); };
// 大技が来る直前に、ガード
const figBig = () => figCv(FW(), FH, (c, t, w) => {
  const u = CALM ? 3.4 : t % 5, left = Math.max(0, 4 - u), g = u > 3.35, hit = u > 4; figLine(c, 34, 44, w - 62, [[left, 'big']]); cc(c, w / 2 - 74, 102, 27, g ? '#2f7fb8' : '#22333f', g ? '#bfe8ff' : '#4a606c', 4); fTxt(c, 'ガード', w / 2 - 74, 106, 12); if (g && !hit) figHand(c, w / 2 - 66, 110, .7);
  fTxt(c, hit ? `ダメージ −${DR_CUT}%！` : g ? '来る直前に、押す' : '「大」が近づいてくる…', w / 2 + 48, 107, 13.5, hit ? '#9fe0b4' : g ? '#ffd98a' : '#fff3d6');
}, 3.4);
// スキルは休む。必殺技は、ゲージがたまると使える
const figSkill = () => figCv(FW(), FH, (c, t, w) => {
  const u = t % 5, x1 = w * .27, x2 = w * .73, on = u < 1, sp = Math.min(1, u / 4); cc(c, x1, 58, 36, on ? '#22333f' : '#1a242c', on ? '#ffcf4a' : '#4a606c', 4); fTxt(c, 'あたま', x1, 58, 13, on ? '#fff3d6' : '#8e9aa3'); fTxt(c, on ? '使える！' : `あと${Math.ceil((5 - u) * 1.6)}秒`, x1, 75, 11.5, on ? '#9fe0b4' : '#8e9aa3');
  cc(c, x2, 58, 36, sp >= 1 ? '#a34a1c' : '#22333f', '#4a606c', 4); c.strokeStyle = sp >= 1 ? '#ffcf4a' : '#6fd08c'; c.lineWidth = 6; c.beginPath(); c.arc(x2, 58, 36, -1.57, -1.57 + 6.283 * sp); c.stroke(); fTxt(c, 'どうたい', x2, 58, 13); fTxt(c, sp >= 1 ? '必殺！' : Math.floor(sp * 100) + '%', x2, 75, 11.5, '#ffd98a'); fTxt(c, 'スキル：休みながら使う', x1, 122, 12, '#c9d3da'); fTxt(c, '必殺技：100%で使う', x2, 122, 12, '#c9d3da');
}, .5);
const figAff = () => { const t = el('table', 'affs'), row = (...a) => { const r = el('tr'); a.forEach((x, i) => r.append(el(i ? 'td' : 'th', /有利/.test(x) ? 'up' : /不利/.test(x) ? 'down' : '', x))); t.append(r); }, A = Object.keys(AFF.格闘); row('攻撃 → 守り', ...A); for (const a in AFF) row(a, ...A.map(k => AFF[a][k] > 1 ? '▲有利' : AFF[a][k] < 1 ? '▼不利' : '―')); return t; };
const figAuto = () => figChips([['AUTO', 'ロボが自分で戦う'], ['×2', '戦いが速く進む']]);
const figLulu = text => { const d = el('div', 'flulu'), im = el('img'); im.src = luluSrc('j'); im.alt = ''; d.append(im, el('p', '', brk(text))); return d; };
const figDrop = () => { const c = dropChance(['armR']), p = v => Math.round(v * 100) + '%'; return figBars([['壊した部位', c.armR, p(c.armR), 'good'], ['ほかの部位', c.legs, p(c.legs)]], { cap: '「みぎうで」だけを壊したときの、もらえる確率' }); };
const figArts = () => figChips(['armR', 'armL', 'body'].map(s => [featOf(worn(s)) ? featOf(worn(s)).name : '', SLOT_NAME[s], worn(s).p]));
const figQuirk = () => { const id = 'armR_0' + mySer(); return figChips(['hasty', 'tough'].map(q => [QUIRKS[q].name, modText({ p: id, q }).replace(/　/g, '、'), id])); };
// 重さがふえて、積載をこえるまで
const figLoad = () => { const L = Math.round(loadNow().load); return figCv(FW(), FH, (c, t, w) => { const u = CALM ? .6 : .5 - .5 * Math.cos(t * .9), v = Math.round(L * (.55 + .75 * u)), o = v - L, k = o > 0 ? Math.max(RULE.overMin, 1 - RULE.overStep * o) : 1 + Math.min(RULE.spareMax, -o * RULE.spareStep), x = 24, m = w - 48, q = m / 1.35; rr(c, x, 58, m, 22, 8, '#0d151c', null, 0); rr(c, x, 58, Math.max(8, q * v / L), 22, 8, o > 0 ? '#ff5a3c' : v > L * .9 ? '#ffc247' : '#6fd08c', null, 0); c.fillStyle = '#fff'; c.fillRect(x + q - 1.5, 50, 3, 38); fTxt(c, `積載 ${L}`, x + q, 43, 12, '#c9d3da'); fTxt(c, `重さ ${v}`, x, 106, 15, '#fff3d6', 'left'); fTxt(c, o > 0 ? `▼ 速さ −${Math.round((1 - k) * 100)}%` : `▲ 速さ ＋${Math.round((k - 1) * 100)}%`, w - 24, 106, 15, o > 0 ? '#ff9a7a' : '#9fe0b4', 'right'); }, 0); };
const figLand = () => { const a = PARTS[worn('legs').p].land, w = { '◎': '速い', '○': 'ふつう', '△': 'おそい' }, g = figChips(Object.keys(a).map(l => [`${l} ${a[l]}`, w[a[l]]])); g.classList.add('four'); return g; };
const figSet = () => { const n = SET_TEXT[mySer()] ? mySer() : 1, d = el('div', 'fcol'), g = el('div', 'fset'); for (const s of ['armR', 'armL', 'legs']) { const cv = el('canvas'); g.append(cv); partIcon(cv, `${s}_0${n}`, 56); } g.append(el('i', '', '→'), el('b', '', tight(SET_TEXT[n][0]))); d.append(g, el('p', 'sub', `「${SERIES[n]}系」を3つそろえたとき`)); return d; };
const figStat = () => { const s = statsOf(worn('armR')), p = v => Math.round(v) + '%'; return figBars([['狙い', s.aim, p(s.aim)], ['命中', s.hit, p(s.hit)], ['会心', s.crit, p(s.crit)]], { cap: `いまの「${SLOT_NAME.armR}」の数字` }); };
const figLv = () => figCv(FW(), FH, (c, t, w) => { const u = CALM ? .6 : t / 2.4, n = S.rl + Math.floor(u) % 3, k = u % 1; fTxt(c, `ロボLv${n}`, w / 2, 48, 22, '#ffd98a'); rr(c, 40, 66, w - 80, 16, 8, '#0d151c', null, 0); rr(c, 40, 66, Math.max(10, (w - 80) * k), 16, 8, '#6fd08c', null, 0); fTxt(c, `威力・耐久　${(lvMul(n) / lvMul(S.rl)).toFixed(2)}倍`, w / 2, 112, 13.5, '#c9d3da'); }, 0);
const fIcon = (id, z) => { const cv = document.createElement('canvas'); cv.keep = true; partIcon(cv, id, z); return cv; };
const figStar = () => { const id = worn('armR').p, ic = fIcon(id, 64); return figCv(FW(), FH, (c, t, w) => { const u = CALM ? .9 : t % 3.2 / 1.4, k = Math.min(1, u), x = w / 2, d = 78 * (1 - k); if (k < 1) { c.drawImage(ic, x - 32 - d, 34, 64, 64); c.globalAlpha = 1 - k * .5; c.drawImage(ic, x - 32 + d, 34, 64, 64); c.globalAlpha = 1; fTxt(c, '＋', x, 74, 22, '#ffcf4a'); } else { const z = 64 * (1 + .25 * Math.max(0, 1 - (u - 1) * 3)); c.drawImage(ic, x - z / 2, 66 - z / 2, z, z); } fTxt(c, k < 1 ? '☆☆☆☆☆' : '★☆☆☆☆', x, 26, 17, '#ffcf4a'); fTxt(c, k < 1 ? '同じ名前のパーツを重ねる' : `★1つで、威力も耐久も ＋${Math.round(TOTSU_UP * 100)}%`, x, 128, 13); }, 2); };
const figTune = () => { const it = worn('armR'), v = [0, 1, 2, 3].map(n => Math.round(statsOf({ ...it, n: { ...it.n, power: n } }).power)); return figCv(FW(), FH, (c, t, w) => { const n = CALM ? 2 : Math.floor(t / 1.1) % 4, x = w / 2; rr(c, x - 104, 18, 208, 84, 14, '#30444f', n >= TITLE_AT ? '#ffcf4a' : null, 3); fTxt(c, '威力', x, 44, 15); fTxt(c, `${v[0]} → ${v[n]}`, x, 70, 17, '#ffd98a'); for (let i = 0; i < 3; i++) cc(c, x - 16 + i * 16, 86, 4.5, i < n ? '#ffcf4a' : '#16212b', null); fTxt(c, n >= TITLE_AT ? `「${STAT.power.title}」になった！` : `ネジで伸ばす（${n}回）`, x, 128, 13, n >= TITLE_AT ? '#ffcf4a' : '#c9d3da'); }, 2.2); };
const figNut = () => figChips([['勝つ', 'エリアとボスで、ネジがもらえる'], ['分解', `パーツ1個 → ネジ${SCRAP}個`], ['鍵', '材料や分解に出てこない']]);
const figSets = () => { const a = fSer(); return figCv(FW(), FH, (c, t, w, h) => { const n = Math.floor(t / 1.9) % 2, k = t % 1.9; fBot(c, w * .3, h - 8, h - 22, serAll(a[n % a.length]), { t }); for (let i = 0; i < 3; i++) { rr(c, w * .56 + i * 40, 40, 34, 34, 9, i === n ? '#ffcf4a' : '#30444f', null, 0); fTxt(c, String(i + 1), w * .56 + i * 40 + 17, 63, 16, i === n ? '#16212b' : '#c9d3da'); } fTxt(c, `セット${n + 1}`, w * .56 + 57, 102, 14); if (k < .5) figHand(c, w * .56 + n * 40 + 22, 62, .7); }, .9); };
const figFind = () => figChips([['絞る', '種類・★・クセで探す'], ['系列順', '押すと、並び方が変わる'], ['♡', 'お気に入り']]);
const figTown = () => { const g = el('div', 'ftown'); for (const k of Object.keys(TOWN)) { const d = el('div'), cv = el('canvas'); d.append(cv, el('span', '', TOWN[k].name)); thumbBld(cv, 46, 44, k); g.append(d); } return g; };
const figReqs = () => { const g = el('div', 'reqs'), x = el('div'), cv = el('canvas'), t = el('div'), c = fitCanvas(cv, 52, 46); drawMob(c, 26, 44, .56, { t: 0 }, 1); t.append(el('small', '', `${STAGES[1].mob.name}より`), el('span', '', REQS[0][2])); x.append(cv, t, el('em', '', `0/${REQS[0][1]}`)); g.append(x); return g; };
const figHut = () => { const g = el('div', 'fhut'); g.append(gcImg('gold', 44), el('i', '', '→'), gcImg('box_gold', 118), el('i', '', '→'), gcImg('cap_b', 52)); return g; };
const figGold = () => { const g = week7(1); g.classList.add('small'); return g; };
const figRobots = a => figCv(FW(), FH, (c, t, w, h) => a.forEach((n, i) => { const m = Math.min(6, a.length), z = m > 4 ? .74 : m > 3 ? .86 : 1; if (i < 6) fBot(c, w * (i + .5) / m, h - 8, (h - 20) * z, serAll(n), { t: t + i * .7 }, true); }));
const figKai = () => figChips([['ふつう', 'クセ 1つ', 'armR_01'], ['改', 'クセ 2つ、わざも強い', 'armR_01']]);
const figTower = () => figCv(FW(), FH, (c, t, w, h) => { const im = IMG.bld_gate_2, n = CALM ? 5 : 1 + Math.floor(t / .8) % 10, boss = n % TOWER.step === 0; if (im) { const k = (h - 16) / im.height; c.drawImage(im, w * .27 - im.width * k / 2, 8, im.width * k, im.height * k); } fTxt(c, `${n}階`, w * .72, 70, 34, boss ? '#ff9a7a' : '#ffd98a'); fTxt(c, boss ? 'ボスが出る！' : 'ザコと戦う', w * .72, 100, 14, boss ? '#ff9a7a' : '#c9d3da'); }, 3.3);
const figPaint = () => figCv(FW(), FH, (c, t, w, h) => { const n = Math.floor(t / 1.5) % 4, P = PAINTS[[-1, 0, 5, 8][n]]; fBot(c, w * .33, h - 8, h - 22, serAll(mySer()), { t, tint: P ? Object.fromEntries(SLOTS.map(s => [s, `${P.col}|0|${P.lit || 0}`])) : null }); fPill(c, P ? P.name : 'もとの色', w * .75, 72, 96, !!P); }, 1.6);
const figAch = () => figChips(['c1', 'w10', 'p25'].map(k => [`「${ACHS[k].title}」`, ACHS[k].name]));
