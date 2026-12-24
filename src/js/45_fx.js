// 攻撃の動きと演出。戦闘の結果（40_battle.js）が決まったあとに、見せ方だけを作る
//   act:{ kind, slot, t, hit（当たる時刻）, dur, dist（相手までの距離。ロボの座標）, up（縦画面で、相手の段まで上がる高さ） }
const ease = k => k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k), seg = (t, a, b) => ease((t - a) / (b - a));
const KIND = { armR_02: 'swing', armR_03: 'saw', armR_01: 'drill', armL_01: 'swing', armR_04: 'bolt', armL_04: 'orb', armL_05: 'laser', armR_05: 'rocket', armL_00: 'shot', armL_02: 'shot', armL_03: 'shot', head_00: 'headbutt', head_05: 'missile', body_00: 'tackle', body_01: 'charge', body_02: 'ball', body_03: 'flurry', body_04: 'thunder', armR_06: 'homing', armL_06: 'shot', body_06: 'laser',
  armR_07: 'punch', armL_07: 'shot', body_07: 'charge', armR_08: 'saw', armL_08: 'shot', body_08: 'tackle', armR_09: 'drill', armL_09: 'orb', body_09: 'flurry', armR_010: 'orb', armL_010: 'laser', body_010: 'thunder', armR_011: 'swing', armL_011: 'rocket', body_011: 'charge', armR_012: 'swing', armL_012: 'shot', body_012: 'missile', head_012: 'missile',
  armR_013: 'laser', armL_013: 'shot', body_013: 'missile', armR_014: 'laser', armL_014: 'laser', body_014: 'laser', armR_015: 'punch', armL_015: 'bolt', body_015: 'tackle', armR_016: 'shot', armL_016: 'shot', body_016: 'flurry', armR_017: 'punch', armL_017: 'homing', body_017: 'charge', armR_018: 'swing', armL_018: 'shot', body_018: 'ball',
  head_019: 'laser', armR_019: 'laser', armL_019: 'orb', body_019: 'laser', armR_020: 'swing', armL_020: 'laser', body_020: 'flurry',
  armR_021: 'swing', armL_021: 'shot', body_021: 'flurry', armR_022: 'swing', armL_022: 'shot', body_022: 'charge', armR_023: 'laser', armL_023: 'swing', body_023: 'laser',
  head_024: 'missile', armR_024: 'orb', armL_024: 'orb', body_024: 'thunder', armR_025: 'swing', armL_025: 'punch', body_025: 'charge', armR_026: 'orb', armL_026: 'laser', body_026: 'thunder', armR_027: 'swing', armL_027: 'swing', body_027: 'flurry', armR_028: 'swing', armL_028: 'tackle', body_028: 'charge', armR_029: 'shot', armL_029: 'shot', body_029: 'missile' };
// 弾や光線の色（シリーズごと）
const SHOT_COL = { 6: '#232a3d', 7: '#dff2ff', 8: '#ffffff', 12: '#d8ff7a', 13: '#ff6a3a', 16: '#c8fff0', 17: '#ff9fc4', 18: '#ffd34d', 21: '#8fe6ff', 22: '#fff3d6' }, BEAM_COL = { 6: '#7fd0ff', 10: '#7cf0c0', 13: '#ff7a2c', 14: '#c79bff', 19: '#ffc83c', 20: '#ff8a9a', 9: '#8ff0ff', 15: '#59e0ff', 23: '#ffd86b', 24: '#ff9fc4', 26: '#ffe08a' };
const kindOf = (slot, series) => KIND[slot + '_0' + series] || (slot === 'armR' ? 'punch' : 'cast');
// 当たるまでの秒数。格闘は「かまえ → 走る → 打つ → バックステップで戻る」、射撃は「かまえ → 発射 → 弾が飛ぶ」
const HIT_AT = { punch: .5, swing: .52, drill: .5, saw: .48, headbutt: .5, tackle: .48, charge: .5, ball: .5, flurry: .46, bolt: .32, orb: .62, laser: .38, rocket: .72, shot: .46, missile: .8, thunder: .34, cast: .16, hop: .56, homing: .3 };
const MELEE = ['punch', 'swing', 'drill', 'saw', 'headbutt', 'tackle', 'charge', 'flurry', 'hop'], WIND = .11, STRIKE = .13, FIRE = .34; // かまえ・打つ動きの秒数、発射の時刻（当たるまでの割合）
const stayOf = kind => kind === 'flurry' ? .34 : kind === 'drill' || kind === 'saw' ? .2 : .1;
function makeAct(kind, slot, dist, up = 0) { const hit = HIT_AT[kind]; return { kind, slot, dist, up, t: 0, hit, dur: hit + (MELEE.includes(kind) ? stayOf(kind) + .36 : .22) }; }
// 攻撃の途中の姿勢
function poseOf(a) {
  if (!a) return null; const { t, hit: h, dur: d, slot: s, kind } = a, p = { rot: {}, push: {}, spin: s };
  if (MELEE.includes(kind)) {
    const r = h - STRIKE, e = h + stayOf(kind), far = Math.min(1, Math.max(0, (t - WIND) / (r - WIND))), out = seg(t, e, d), bk = Math.min(1, Math.max(0, (t - e) / (d - e))), crouch = seg(t, 0, WIND) * (1 - seg(t, WIND, WIND + .07));
    const run = far > 0 && far < 1, wind = seg(t, WIND, r) * (1 - seg(t, r, h)), go = seg(t, r, h) * (1 - out);
    const way = far * far * (1.6 - .6 * far) * (1 - out);
    if (a.up) { p.gy = -way * a.up; p.gs = Math.max(0, Math.abs(way * 2 - 1) * 3 - 2); }   // 段を移る間は、足元の影を消す
    p.x = way * a.dist - crouch * 14 + go * 8; p.y = -way * a.up + crouch * 5 - Math.sin(bk * 3.14) * 40 - (kind === 'hop' ? (run ? Math.abs(Math.sin(far * 6.28)) * 20 : 0) + Math.sin(seg(t, r, h) * 3.14) * 30 : 0);
    p.lean = (run ? .2 : 0) - crouch * .14 + go * .1 - Math.sin(bk * 3.14) * .2; if (run) p.run = t * 2.2;
    p.reach = go;   // さげた腕を、前へのばす度合い
    if (kind === 'punch') { p.rot[s] = .22 + wind * 1.1 - go * .42; p.push[s] = go * 18 - wind * 11; }
    if (kind === 'swing') p.rot[s] = .22 - wind * 2.4 + go * .75;
    if (kind === 'drill') { p.rot[s] = .22 - Math.max(wind, go) * .5; p.push[s] = go * 16 - wind * 9; p.shake = go * 1.8; }
    if (kind === 'saw') { p.rot[s] = .22 - wind * 1.3 + go * (.2 + Math.sin(t * 60) * .16); p.shake = go * 1.4; }
    if (kind === 'headbutt') { p.rot.head = go * .5 - wind * .4; p.lean += go * .26 - wind * .2; }
    if (kind === 'tackle' || kind === 'charge') { p.lean += go * .22 + wind * .06; p.shake = go * 1.4; p.rot.armR = p.rot.armL = kind === 'charge' ? .22 - .35 * Math.max(wind, go) : .22 - Math.max(wind, go) * .8; p.spin = 'armR'; }
    if (kind === 'flurry') { p.rot.armR = .22 - wind * 1.2 + go * Math.sin(t * 46) * .95; p.rot.armL = .22 + wind * .8 - go * Math.sin(t * 46) * .8; p.shake = go; p.spin = 'armR'; }
  } else {
    const heavy = kind === 'rocket' || kind === 'homing', f = h * FIRE, aim = seg(t, 0, f * .8) * (1 - seg(t, d - .14, d)), k = t < f ? 0 : Math.max(0, 1 - (t - f) / .2);
    p.reach = aim;
    if (s === 'armR' || s === 'armL') { p.rot[s] = .22 - aim * .3 - k * (heavy ? .34 : .2); p.push[s] = -k * 13; p.x = -k * (heavy ? 26 : 11) - aim * 4; p.lean = -aim * .03 - k * (heavy ? .17 : .08); }
    else { p.y = -Math.sin(Math.min(1, t / d) * 3.14) * 16; p.rot.armR = .22 - aim * .75; p.rot.armL = .22 - aim * 1.7; p.rot.head = -aim * .14; p.x = -k * 12; }
  }
  return p;
}
// よける動き。back=うしろへ跳ぶ、jump=跳びこえる。もとの場所には残像が残る（70_ui.js の actor）
const DODGE = .62, dodgeOf = melee => melee || Math.random() < .5 ? 'back' : 'jump';
function dodgePose(k, kind) {
  if (k < 0 || k >= 1) return null; const s = seg(k, 0, .26) * (1 - seg(k, .6, 1)), leap = q => Math.sin(Math.min(1, Math.max(0, q)) * 3.14);
  if (kind === 'jump') return { x: -s * 14, y: -leap(k) * 78, lean: -s * .12, rot: { armR: .22 - s * .9, armL: .22 - s * 1.5, head: s * .1 } };
  return { x: -s * 58, y: -leap(k / .34) * 24 - leap((k - .6) / .4) * 14, lean: -s * .24, rot: { armR: .22 + s * .5, armL: .22 - s * .5 }, run: k > .6 ? k * 1.2 : 0 };
}
// 演出。k は 0→1
const FX = {
  add(dur, draw, delay = 0) { V.fx.push({ t: -delay, dur, draw }); },
  ring(x, y, col, r = 60) { FX.add(.35, (c, k) => { c.strokeStyle = col; c.globalAlpha = 1 - k; c.lineWidth = 7 * (1 - k) + 1; c.beginPath(); c.arc(x, y, 8 + r * k, 0, 7); c.stroke(); }); },
  star(x, y, r = 34, col = '#fff') { const a0 = Math.random() * 3; FX.add(.16, (c, k) => { c.save(); c.translate(x, y); c.rotate(a0); c.scale(1 + k * .5, 1 + k * .5); c.globalAlpha = 1 - k * k; c.fillStyle = col; c.beginPath(); for (let i = 0; i < 16; i++) { const q = i % 2 ? r * .38 : r; c.lineTo(Math.cos(i * .3927) * q, Math.sin(i * .3927) * q); } c.fill(); c.restore(); }); },
  slash(x, y, dir, delay = 0) { const a = -.9 + Math.random() * .7; FX.add(.17, (c, k) => { c.save(); c.translate(x, y); c.scale(dir, 1); c.rotate(a); c.globalAlpha = 1 - k; c.fillStyle = '#fff'; c.beginPath(); c.ellipse(0, 0, 62 * (.4 + k * .8), 9 * (1 - k) + 1, 0, 0, 7); c.fill(); c.restore(); }, delay); },
  smoke(x, y, n = 6, col = '120,120,128', sp = 26) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.3, r = 6 + Math.random() * 9, v = sp * (.4 + Math.random()); FX.add(.5 + Math.random() * .3, (c, k) => { c.fillStyle = `rgba(${col},${.6 * (1 - k)})`; c.beginPath(); c.arc(x + Math.cos(a) * v * k, y + Math.sin(a) * v * k - 24 * k, r * (.6 + k), 0, 7); c.fill(); }); } },
  boom(x, y, r = 46, delay = 0) { FX.add(.34, (c, k) => { for (const [q, col] of [[1, '#ff7a2c'], [.72, '#ffc247'], [.42, '#fff6d0']]) { c.globalAlpha = 1 - k * k; c.fillStyle = col; c.beginPath(); c.arc(x, y, r * q * Math.sqrt(Math.min(1, k * 2.4 + .15)), 0, 7); c.fill(); } }, delay); },
  zig(c, x0, y0, x1, y1, amp, col, w) { const n = 9, s = Math.floor(V.t * 32); c.strokeStyle = col; c.lineWidth = w; c.lineJoin = 'round'; c.beginPath(); for (let i = 0; i <= n; i++) { const e = i && i < n ? (Math.sin((i + s) * 78.2) * 43758.5 % 1) * amp : 0; c.lineTo(x0 + (x1 - x0) * i / n - e * .4, y0 + (y1 - y0) * i / n + e); } c.stroke(); },
  // 弾：発射口から当たる場所へ飛ばす
  fly(x0, y0, x1, y1, dur, delay, arc, draw) { FX.add(dur, (c, k) => { const x = x0 + (x1 - x0) * k, y = y0 + (y1 - y0) * k - Math.sin(k * 3.14) * arc, a = Math.atan2(y1 - y0 - Math.cos(k * 3.14) * 3.14 * arc, x1 - x0); c.save(); c.translate(x, y); c.rotate(a); draw(c, k); c.restore(); }, delay); },
};
const torpedo = c => { pg(c, [[-22, -5], [-38 - Math.random() * 12, 0], [-22, 5]], '#ffb347', null); rr(c, -22, -8, 32, 16, 6, '#f2c62e', INK, 2.5); pg(c, [[10, -8], [24, 0], [10, 8]], '#d6433c', INK, 2.5); cc(c, 5, -2, 2, INK, null); };
// 攻撃の演出。from=発射口 to=当たる場所（画面の座標） dir=向き
//   miss=よけられた弾は、相手を通りこして飛んでいく
const skyOf = y => tall && y > BAND.y ? BAND.y - 10 : -20;   // 上から落ちてくるものの始まり。縦画面では、その段の上端
function attackFx(a, series, from, tos, dir, miss = false) {
  const [x0, y0] = from, h = a.hit, at = h * FIRE, over = miss && tos[0] ? 1 + 330 / Math.max(80, Math.abs(tos[0][0] - x0)) : 1; if (miss) tos = tos.map(([x, y]) => [x0 + (x - x0) * over, y0 + (y - y0) * over - 70]);
  const [x1, y1] = tos[0] || [x0 + dir * 300, y0], tail = (c, l, w, col) => { const g = c.createLinearGradient(-l, 0, 0, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, col); c.fillStyle = g; c.beginPath(); c.moveTo(-l, 0); c.lineTo(0, -w); c.lineTo(0, w); c.fill(); };
  if (a.kind === 'shot') {
    const go = (h - at) * over; FX.add(.09, c => { c.fillStyle = '#fff3b0'; pg(c, [[x0, y0 - 7], [x0 + dir * 30, y0], [x0, y0 + 7]], '#fff3b0', null); glow(c, x0 + dir * 8, y0, 40, '255,220,120', .9); }, at); FX.add(.02, () => FX.smoke(x0, y0, 3, '230,230,230', 14), at);
    if (series === 2) FX.add(go + .12, (c, k) => { const q = Math.min(1, k * (go + .12) / go), r = k > go / (go + .12) ? 1 - (k - go / (go + .12)) / (1 - go / (go + .12)) : 1, x = x0 + (x1 - x0) * q * r, y = y0 + (y1 - y0) * q * r; c.strokeStyle = '#3a4048'; c.lineWidth = 5; c.setLineDash([7, 4]); c.beginPath(); c.moveTo(x0, y0); c.lineTo(x, y); c.stroke(); c.setLineDash([]); c.save(); c.translate(x, y); c.scale(dir * 1.3, 1.3); c.lineCap = 'round'; for (const [col, w] of [[INK, 9], ['#e8edf0', 4.5]]) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(-14, 0); c.lineTo(6, 0); c.moveTo(-4, -13); c.quadraticCurveTo(10, -10, 6, 0); c.quadraticCurveTo(10, 10, -4, 13); c.stroke(); } c.restore(); }, at);
    else for (let i = 0, n = series === 3 ? 3 : Math.min(5, Math.max(1, tos.length)); i < n; i++) FX.fly(x0, y0, (tos[i] || tos[0] || [x1])[0], (series === 3 ? y1 : (tos[i] || [0, y1])[1]) + (series === 3 ? (i - 1) * 9 : 0), go, at + i * .05, 0, c => { tail(c, 62, 6, 'rgba(255,240,180,.75)'); if (series === 3) { rr(c, -15, -2.5, 26, 5, 1, '#e8edf0', INK, 1.5); rr(c, -17, -5, 4, 10, 1, '#bcc4b2', INK, 1.5); } else if (series === 29) { c.scale(1.3, 1.3); rr(c, -26, -1.5, 34, 3, 1, '#c99a5a', INK, 1.5); pg(c, [[6, -5], [20, 0], [6, 5], [9, 0]], '#e6edf9', INK, 1.6); pg(c, [[-32, -5], [-23, -5], [-19, 0], [-23, 5], [-32, 5], [-28, 0]], '#e0394a', INK, 1.5); } else { cc(c, 0, 0, series > 5 ? 11 : 9, SHOT_COL[series] || '#a7e05f', INK, 2.5); cc(c, -2, -2, 2, '#fff', null); } });
  }
  if (a.kind === 'rocket') { FX.boom(x0, y0, 34, at); for (let i = 0; i < 3; i++) FX.add(.01, () => FX.smoke(x0 - dir * 14, y0, 4, '225,225,230', 46), at + i * .03); FX.fly(x0, y0, x1, y1, (h - at) * over, at, 30, (c, k) => { c.scale(1.25, 1.25); tail(c, 78, 7, 'rgba(255,180,80,.7)'); pg(c, [[-26, -6], [-46 - Math.random() * 14, 0], [-26, 6]], '#ffb347', null); rr(c, -24, -8, 34, 16, 4, '#eef1f7', INK, 2.5); pg(c, [[10, -8], [26, 0], [10, 8]], '#e0484f', INK, 2.5); if (Math.random() < .6) { const q = .5; FX.smoke(x0 + (x1 - x0) * k, y0 + (y1 - y0) * k - Math.sin(k * 3.14) * 30, 1, '235,235,240', 10); } }); }
  if (a.kind === 'homing') { FX.smoke(x0, y0, 6, '225,235,240', 24); FX.boom(x0, y0, 20, at); FX.fly(x0, y0, x0 + dir * 130, -60, .5, at, 0, c => torpedo(c)); }
  if (a.kind === 'bolt') FX.add(.24, (c, k) => { c.globalAlpha = 1 - k * k; for (const [col, w, m] of [['rgba(89,224,255,.45)', 15, 34], ['#59e0ff', 7, 30], ['#fff', 3, 30]]) FX.zig(c, x0, y0, x1, y1, m, col, w); glow(c, x1, y1, 80, '89,224,255', .8 * (1 - k)); }, h * .8);
  if (a.kind === 'orb') { FX.add(at, (c, k) => glow(c, x0, y0, 14 + 34 * k, '89,224,255', .9)); FX.fly(x0, y0, x1, y1, (h - at) * over, at, 22, (c, k) => { c.scale(1.2, 1.2); tail(c, 70, 9, (BEAM_COL[series] || '#59e0ff') + '99'); glow(c, 0, 0, 40, series === 19 ? '255,190,70' : series === 10 ? '124,240,192' : '89,224,255', .9); cc(c, 0, 0, 11 + Math.sin(k * 40) * 2, '#f4fdff', BEAM_COL[series] || '#59e0ff', 4); }); }
  if (a.kind === 'laser') { FX.add(h * .7, (c, k) => { glow(c, x0, y0, 10 + 34 * k, '255,240,220', .9 * k); c.strokeStyle = BEAM_COL[series] || '#ff5f94'; c.lineWidth = 3; c.globalAlpha = k; c.beginPath(); c.arc(x0, y0, 44 * (1 - k) + 4, 0, 7); c.stroke(); }); FX.add(.3, (c, k) => { const w = Math.sin(Math.min(1, k * 1.4) * 3.14); c.lineCap = 'round'; for (const [col, l] of BEAM_COL[series] ? [[BEAM_COL[series] + '66', 42], [BEAM_COL[series], 23], ['#fff', 9]] : [['rgba(255,95,148,.35)', 30], ['#ff5f94', 15], ['#fff', 6]]) { c.strokeStyle = col; c.lineWidth = Math.max(.5, l * w); c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1 + dir * 26, y1); c.stroke(); } c.lineCap = 'butt'; }, h * .7); }
  if (a.kind === 'missile') tos.forEach(([x, y], i) => FX.fly(x0 - dir * 20 + (i % 3) * 9, y0 - 40, x, y, h * .8, h * .2 * (i / tos.length), 130 + i % 3 * 26, (c, k) => { pg(c, [[-12, -4], [-26, 0], [-12, 4]], '#ffb347', null); rr(c, -12, -5, 20, 10, 4, '#e0484f', INK, 2); if (Math.random() < .3) FX.smoke(x0 + (x - x0) * k, y0 - 40 + (y - y0 + 40) * k - Math.sin(k * 3.14) * 130, 1, '235,235,240', 6); }));
  if (a.kind === 'ball') FX.add(h + .2, (c, k) => { const q = Math.min(1, k * (h + .2) / h), top = skyOf(y1), y = top - 50 + (y1 - top + 40) * q * q; c.strokeStyle = '#3a4048'; c.lineWidth = 5; c.setLineDash([8, 5]); c.beginPath(); c.moveTo(x1, top - 20); c.lineTo(x1, y - 40); c.stroke(); c.setLineDash([]); cc(c, x1, y, 44, '#4a515b', INK, 5); cc(c, x1 - 14, y - 15, 11, 'rgba(255,255,255,.35)', null); });
  if (a.kind === 'thunder') { FX.add(h, (c, k) => glow(c, x0 - dir * 40, y0, 60 + 60 * k, '89,224,255', .8)); tos.forEach(([x, y], i) => FX.add(.26, (c, k) => { c.globalAlpha = 1 - k * k; for (const [col, w] of [['rgba(89,224,255,.45)', 13], ['#bff4ff', 5]]) FX.zig(c, x + (i - 2) * 16, skyOf(y), x, y, 30, col, w); }, h * .8 + i * .025)); FX.add(.12, (c, k) => { if (!CALM) { c.fillStyle = `rgba(220,245,255,${.35 * (1 - k)})`; c.fillRect(-20, -20, W + 40, H + 40); } }, h * .8); }
}
// ステージごとの、ただよう小物。位置は時刻だけで決める
function ambient(c, st, t, front) {
  if (CALM) return; if (st > 6) { ambient2(c, st, t, front); return; } const h = (i, k) => Math.abs(Math.sin(i * 127.1 + k * 311.7) * 43758.5) % 1, sx = V.scroll;
  const wrap = (v, m) => ((v % m) + m) % m;
  if (st === 1 && !front) for (let i = 0; i < 16; i++) { const x = wrap(h(i, 1) * 1000 + t * (22 + h(i, 2) * 30) - sx * .8, W + 40) - 20, y = 150 + h(i, 3) * 150 + Math.sin(t * 1.4 + i) * 9; c.fillStyle = `rgba(255,236,190,${.25 + h(i, 4) * .35})`; c.fillRect(x, y, 2 + h(i, 5) * 3, 2 + h(i, 5) * 2); }
  if (st === 2 && !front) for (let i = 0; i < 5; i++) { const x = wrap(h(i, 1) * 1400 - t * (26 + i * 5) - sx * .3, W + 160) - 80, y = 84 + i * 15 + Math.sin(t + i) * 8, f = Math.sin(t * 7 + i * 2) * 7; c.strokeStyle = '#fff5e6'; c.lineWidth = 3; c.lineCap = 'round'; c.beginPath(); c.moveTo(x - 13, y - f); c.quadraticCurveTo(x - 5, y - 5, x, y); c.quadraticCurveTo(x + 5, y - 5, x + 13, y - f); c.stroke(); c.lineCap = 'butt'; }
  if (st === 3) for (let i = front ? 0 : 5; i < (front ? 5 : 18); i++) { const v = 26 + h(i, 2) * 26, y = wrap(h(i, 1) * 400 + t * v, 330) - 20, x = wrap(h(i, 3) * 1100 + Math.sin(t * 1.3 + i) * 34 - t * 16 - sx * .9, W + 60) - 30; c.save(); c.translate(x, y); c.rotate(Math.sin(t * 2 + i) * 1.2); c.scale(1, Math.cos(t * 3 + i) * .6 + .4); c.fillStyle = ['#9ccc5a', '#d6c04a', '#6fae4a'][i % 3]; c.beginPath(); c.ellipse(0, 0, front ? 9 : 6, front ? 4.5 : 3, 0, 0, 7); c.fill(); c.restore(); }
  if (st === 4 && front) { c.strokeStyle = 'rgba(190,215,245,.42)'; c.lineWidth = 1.6; c.beginPath(); for (let i = 0; i < 60; i++) { const v = 620 + h(i, 2) * 260, y = wrap(h(i, 1) * 500 + t * v, 430) - 30, x = wrap(h(i, 3) * 1100 - t * 130 - sx, W + 60) - 20; c.moveTo(x, y); c.lineTo(x - 5, y + 24); } c.stroke(); for (let i = 0; i < 9; i++) { const q = (t * 1.7 + h(i, 6)) % 1, x = h(i + Math.floor(t * 1.7 + h(i, 6)) * 9, 7) * W; c.globalAlpha = 1 - q; c.beginPath(); c.ellipse(x, FLOOR + 8 + h(i, 8) * 60, 12 * q, 3.5 * q, 0, 0, 7); c.stroke(); } c.globalAlpha = 1; }
  if (st === 5 && !front) { const q = (t % 4.2) / .7; if (q < 1) { const s = Math.floor(t / 4.2), x = W * (.25 + h(s, 1) * .6) - q * 190, y = 30 + h(s, 2) * 60 + q * 62; const g = c.createLinearGradient(x, y, x + 70, y - 23); g.addColorStop(0, `rgba(255,255,255,${1 - q})`); g.addColorStop(1, 'rgba(255,255,255,0)'); c.strokeStyle = g; c.lineWidth = 3; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 70, y - 23); c.stroke(); } for (let i = 0; i < 10; i++) { const y = 300 - wrap(h(i, 1) * 300 + t * (12 + h(i, 2) * 14), 240), x = wrap(h(i, 3) * 1000 - sx * .5, W); c.fillStyle = `rgba(255,214,235,${.5 * Math.abs(Math.sin(t * 2 + i))})`; c.beginPath(); c.arc(x, y, 2 + h(i, 4) * 2, 0, 7); c.fill(); } }
  if (st === 6 && !front) for (let i = 0; i < 26; i++) { const y = 300 - wrap(h(i, 1) * 320 + t * (16 + h(i, 2) * 26), 320), x = wrap(h(i, 3) * 1000 + Math.sin(t * 1.4 + i) * 10 - sx * .6, W + 20) - 10; c.strokeStyle = `rgba(205,245,255,${.25 + h(i, 4) * .4})`; c.lineWidth = 1.5; c.beginPath(); c.arc(x, y, 2 + h(i, 5) * 4, 0, 7); c.stroke(); }
}
