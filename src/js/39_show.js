// ボスを盛り上げる演出。登場・怒り・必殺の背景。見た目と音だけで、強さと行動順は変えない
// ---- 登場。歩いて近づく1.3秒の間に、場所に合った出方をする。k は0〜1
//   戻り値 { x, y, s:大きさ, a:濃さ, lean }。land は、着いたときの音と土けむり
const hexOf = rgb => '#' + rgb.split(',').map(v => (+v).toString(16).padStart(2, '0')).join('');
const ENTRY = {
  rise: { f: k => ({ y: (1 - ease(k)) * 215, x: Math.sin(k * 60) * 3 * (1 - k) }), clip: true, land: .9 },          // 地面や水の中から
  crane: { f: k => ({ y: -(1 - ease(Math.min(1, k * 1.12))) * 330, lean: Math.sin(k * 11) * .07 * (1 - k) }), wire: true, land: .9 },   // つり下げられて
  drop: { f: k => ({ y: k < .45 ? -420 : -(1 - ((k - .45) / .25) ** 2) * 420 * (k < .7) }), land: .7, big: true },   // 上から落ちて
  dash: { f: k => ({ x: (1 - ease(Math.min(1, k * 1.3))) * 520, lean: k < .6 ? -.2 : -.2 * (1 - (k - .6) / .4) }), land: .72 },   // 走りこんで
  fly: { f: k => ({ x: (1 - ease(k)) * 210, y: -(1 - ease(k)) * 240, lean: -.16 * (1 - k) }), land: .95 },           // 空から、すべるように
  grow: { f: k => { const u = Math.min(1, k * 1.25); return { s: u < 1 ? .1 + .9 * outB(u) : 1 }; }, land: .8 },      // むくむく大きく
  fade: { f: k => ({ a: ease(k), y: -14 * (1 - k) }), glow: true },                                                 // 光や霧の中から
};
// ステージごとの出方と、いっしょに出る物の色
const ENTRY_OF = { 1: ['rise', '150,112,70'], 2: ['crane', '190,180,170'], 3: ['drop', '120,170,80'], 4: ['fade', '120,225,255'], 5: ['fly', '255,190,120'], 6: ['rise', '120,200,225'], 7: ['dash', '215,240,252'], 8: ['drop', '235,246,252'], 9: ['drop', '190,230,250'], 10: ['fade', '140,245,200'], 11: ['dash', '190,160,120'], 12: ['grow', '205,190,120'], 13: ['rise', '255,130,60'], 14: ['fade', '205,160,255'], 15: ['drop', '200,180,140'], 16: ['fly', '225,240,215'], 17: ['fly', '255,205,225'], 18: ['grow', '220,190,130'], 19: ['fade', '255,215,120'], 20: ['crane', '210,205,195'], 21: ['fly', '215,220,245'], 22: ['dash', '190,200,215'], 23: ['grow', '180,230,170'], 24: ['fade', '190,180,255'], 25: ['drop', '230,220,250'] };
const entryOf = () => DR || CALM ? null : typeof scn() === 'number' && ENTRY_OF[scn()] ? ENTRY_OF[scn()] : ['fade', '255,226,170'];
// いまの登場の姿。終わっていれば null
function entryNow() { if (!B.isBoss || V.walk <= 0) return null; const e = entryOf(); return e && { ...e, k: Math.min(1, 1 - V.walk / 1.3), d: ENTRY[e[0]], rgb: e[1] }; }
function entryDraw(c, x, y, k, fn) {
  const e = entryNow(), q = { x: 0, y: 0, s: 1, a: 1, lean: 0, ...e.d.f(e.k) }; c.save(); if (e.d.clip) { c.beginPath(); c.rect(-60, -400, W + 120, y + 406); c.clip(); }
  if (e.d.glow) glow(c, x, y - 100 * k, 190 * k, e.rgb, .75 * Math.sin(e.k * 3.14)); if (e.d.wire && q.y < -2) { c.strokeStyle = '#2b2f36'; c.lineWidth = 5; c.beginPath(); c.moveTo(x + 4, -60); c.lineTo(x + 4, y + q.y - 150 * k); c.stroke(); c.strokeStyle = '#8f979f'; c.lineWidth = 2; c.stroke(); }
  c.globalAlpha *= q.a; c.translate(x + q.x, y + q.y); c.rotate(q.lean); c.scale(q.s, q.s); c.translate(-x, -y); fn(); c.restore();
  if (e.d.glow) for (let i = 0; i < 10; i++) { const u = (e.k * 1.6 + i / 10) % 1; star(c, x + Math.sin(i * 7) * 90 * k, y - u * 210 * k, 11 * Math.sin(u * 3.14) * (1 - e.k * .5), hexOf(e.rgb), i); }
}
// 登場の音と、けむり・ゆれ。newFoes から予約する
function entryFx() {
  const e = entryOf(); if (!e || !B.isBoss) return; const d = ENTRY[e[0]], [x, y] = foePos(0), rgb = e[1];
  if (e[0] === 'rise') { for (let i = 0; i < 5; i++) later(.1 + i * .22, () => { FX.smoke(x, y + 4, 6, rgb, 80, 1.2); FX.dust(x, y, 0, 8, rgb, 1.3); V.shake = Math.max(V.shake, 5); }); later(.1, SE.grind); later(.6, SE.grind); } else if (e[0] === 'crane') { for (let i = 0; i < 4; i++) later(.1 + i * .26, SE.chain); } else if (e[0] === 'dash') { later(.05, SE.dash); later(.45, SE.dash); } else if (e[0] === 'fade') later(.2, () => SE.wake()); else if (e[0] === 'fly' || e[0] === 'grow') later(.1, SE.dash);
  if (d.land) later(1.3 * d.land, () => { V.shake = d.big ? 16 : 8; FX.dust(x - 20, y, -1, 12, rgb, 1.3); FX.dust(x + 20, y, 1, 12, rgb, 1.3); if (d.big) { FX.ring(x, y - 6, hexOf(rgb), 150); SE.brk(); } else SE.stomp(); });
}
// ---- 怒り。どうたいが残り30%になったら、目が赤く光り、湯気が出て、曲も激しくなる（26_bgm.js）
const RAGE_AT = .3;
function rageCheck() {
  if (DR || !B || !B.isBoss || V.rage || !B.foes[0]) return; const f = B.foes[0]; if (f.hp.body <= 0 || f.hp.body > f.max.body * RAGE_AT) return; V.rage = V.t || .01;
  later(.3, () => { if (!B || !B.isBoss || B.foes[0].hp.body <= 0) return; const [x, y] = zone(0, 'head'); SE.cry(foeSer()); SE.rage(); V.shake = Math.max(V.shake, 9); FX.ring(x, y + 40, '#ff6a4a', 170); FX.ring(x, y + 40, '#ffb08a', 110, .08); rays(x, y + 30, 'rgba(255,110,80,.7)', 100, .3); label(x - 78, y + 34, 'おこった！', '#ff8a6a', 24); luluCall('rage'); });
}
// 頭の関節が原点。目のあたりを光らせ、両わきから湯気を出す
function rageFx(c, n, t) {
  const f = FACE[n] || [0, -18, 10, 10], q = CALM ? .5 : .5 + .5 * Math.sin(t * 9); glow(c, f[0] + f[2] * .1, f[1] - f[3] * .1, f[2] * 2.3, '255,48,26', .55 + .4 * q); glow(c, f[0] + f[2] * .1, f[1] - f[3] * .1, f[2], '255,120,80', .5 * q); if (CALM) return;
  for (let i = 0; i < 6; i++) { const u = (t * 1.1 + i / 6) % 1, d = i % 2 ? 1 : -1; cc(c, f[0] + d * (f[2] + 4 + u * 20), f[1] - 6 - u * 24, 3 + u * 7, `rgba(255,236,228,${.5 * (1 - u)})`, null); }
}
// ---- 必殺の背景。技が出ている間だけ、うしろの景色を、そのロボの世界に変える
//   f(c, k:0〜1, t:秒, r:乱数)。原点は画面のまん中。色は [暗い色, 明るい色]
const spokes = (c, n, r0, r1, w, col, a0 = 0) => { c.fillStyle = col; for (let i = 0; i < n; i++) { const a = a0 + i / n * 6.2832; c.beginPath(); c.moveTo(Math.cos(a) * r0, Math.sin(a) * r0); c.lineTo(Math.cos(a - w) * r1, Math.sin(a - w) * r1); c.lineTo(Math.cos(a + w) * r1, Math.sin(a + w) * r1); c.fill(); } };
const gearAt = (c, x, y, r, a, col) => { c.save(); c.translate(x, y); c.rotate(a); c.strokeStyle = col; c.lineWidth = r * .3; c.beginPath(); c.arc(0, 0, r * .72, 0, 7); c.stroke(); c.fillStyle = col; for (let i = 0; i < 10; i++) { c.rotate(.62832); c.fillRect(-r * .13, -r * 1.12, r * .26, r * .34); } c.restore(); };
const ULT = {
  0: { bg: ['#173a63', '#4f9fdd'], f: (c, k, t) => { for (let i = 0; i < 7; i++) gearAt(c, (nHash(i, 1) - .5) * W * 1.1, (nHash(i, 2) - .5) * H * .9, 40 + nHash(i, 3) * 60, t * (i % 2 ? 2 : -2), 'rgba(255,255,255,.13)'); for (let i = 0; i < 16; i++) star(c, (nHash(i, 5) - .5) * W * 1.1, ((nHash(i, 6) + t * .35) % 1 - .5) * H, 14 + i % 3 * 6, '#ffe27a', i + t); } },
  1: { bg: ['#3a2212', '#c9782a'], f: (c, k, t) => { spokes(c, 14, 40, Math.max(W, H), .05, 'rgba(255,190,110,.18)', t * 1.6); for (let i = 0; i < 26; i++) { const u = (nHash(i, 1) + t * 1.3) % 1, a = nHash(i, 2) * 6.28, r = 30 + u * Math.max(W, H) * .7, s = 6 + u * 22; c.save(); c.translate(Math.cos(a) * r, Math.sin(a) * r); c.rotate(i + t * 6); c.fillStyle = i % 2 ? '#7a4d28' : '#a8703c'; c.beginPath(); c.moveTo(-s, -s * .4); c.lineTo(s * .3, -s); c.lineTo(s, s * .3); c.lineTo(-s * .2, s * .8); c.fill(); c.restore(); } } },
  2: { bg: ['#2a1522', '#b5503f'], f: (c, k, t) => { for (let j = 0; j < 4; j++) { c.fillStyle = `rgba(${[60 + j * 22, 120 + j * 22, 150 + j * 20]},.42)`; c.beginPath(); c.moveTo(-W, H); for (let x = -W; x <= W; x += 24) c.lineTo(x, H * (.02 + j * .12) + Math.sin(x * .018 + t * (5 - j) + j * 2) * (30 - j * 4) - Math.sin(k * 3.14) * 60); c.lineTo(W, H); c.fill(); } for (let i = 0; i < 18; i++) cc(c, (nHash(i, 1) - .5) * W * 1.2, H * .3 - ((t * .9 + nHash(i, 2)) % 1) * H * .7, 3 + nHash(i, 3) * 6, 'rgba(235,250,255,.6)', null); } },
  3: { bg: ['#12301c', '#5da646'], f: (c, k, t) => { for (let i = 0; i < 34; i++) { const u = (nHash(i, 1) + t * .8) % 1, a = i * 2.4 + t * 5, r = 40 + u * Math.max(W, H) * .62; c.save(); c.translate(Math.cos(a) * r, Math.sin(a) * r * .8); c.rotate(a * 2); c.fillStyle = ['#a6d84e', '#e2b53a', '#6fbf4a'][i % 3]; c.beginPath(); c.ellipse(0, 0, 13, 6, 0, 0, 7); c.fill(); c.restore(); } } },
  4: { bg: ['#141a3a', '#d8b52a'], f: (c, k, t) => { for (let i = 0; i < 7; i++) { const s = Math.floor(t * 14) + i * 9; if (nHash(s, 1) < .35) continue; const x = (nHash(s, 2) - .5) * W; drawBolt(c, x, -H * .6, x + (nHash(s, 3) - .5) * 200, H * .5, 44, '120,230,255', 4, s, 1); } } },
  5: { bg: ['#070b1f', '#2f4fa8'], f: (c, k, t) => { for (let i = 0; i < 70; i++) { const a = nHash(i, 1) * 6.28, u = (nHash(i, 2) + t * 1.7) % 1, r = u * u * Math.max(W, H) * .8, l = 8 + u * 90; c.strokeStyle = `rgba(${i % 4 ? '225,235,255' : '255,200,140'},${.2 + u * .7})`; c.lineWidth = 1 + u * 3; c.beginPath(); c.moveTo(Math.cos(a) * r, Math.sin(a) * r); c.lineTo(Math.cos(a) * (r + l), Math.sin(a) * (r + l)); c.stroke(); } } },
  21: { bg: ['#132a44', '#35a39c'], f: (c, k, t) => { c.strokeStyle = 'rgba(200,240,255,.5)'; c.lineWidth = 2; for (let i = 0; i < 46; i++) { const x = (nHash(i, 1) - .5) * W * 1.3, y = ((nHash(i, 2) + t * 2.2) % 1 - .5) * H * 1.2; c.beginPath(); c.moveTo(x, y); c.lineTo(x - 7, y + 36); c.stroke(); } for (let i = 0; i < 6; i++) { const u = (t * 1.1 + i / 6) % 1; c.strokeStyle = `rgba(170,240,235,${.7 * (1 - u)})`; c.lineWidth = 4; c.beginPath(); c.ellipse((nHash(i, 5) - .5) * W, H * .3 + (i % 3) * 20, u * 130, u * 34, 0, 0, 7); c.stroke(); } } },
  22: { bg: ['#1d3f7a', '#8fcaf2'], f: (c, k, t) => { for (let i = 0; i < 20; i++) { const x = W * .8 - ((nHash(i, 1) + t * 2.4) % 1) * W * 1.7, y = (nHash(i, 2) - .5) * H; c.fillStyle = `rgba(255,255,255,${.12 + nHash(i, 3) * .2})`; c.fillRect(x, y, 160 + nHash(i, 4) * 240, 2 + nHash(i, 5) * 5); } for (let i = 0; i < 14; i++) { const x = W * .6 - ((nHash(i, 6) + t * 1.2) % 1) * W * 1.3, y = (nHash(i, 7) - .5) * H + Math.sin(t * 6 + i) * 16; c.save(); c.translate(x, y); c.rotate(-.4 + Math.sin(t * 5 + i) * .5); c.fillStyle = i % 2 ? '#f4f8ff' : '#2b3f74'; c.beginPath(); c.moveTo(-18, 0); c.quadraticCurveTo(0, -9, 20, 0); c.quadraticCurveTo(0, 7, -18, 0); c.fill(); c.restore(); } } },
  23: { bg: ['#141a33', '#7a5a22'], f: (c, k, t) => { c.save(); c.globalCompositeOperation = 'lighter'; for (const [a, w] of [[-1.9 + k * 1.8, .2], [1.2 + k * 1.8, .2], [-1.9 + k * 1.8, .08], [1.2 + k * 1.8, .08]]) { const L = Math.max(W, H), g = c.createRadialGradient(0, 0, 20, 0, 0, L); g.addColorStop(0, 'rgba(255,232,150,.6)'); g.addColorStop(1, 'rgba(255,220,130,.05)'); c.fillStyle = g; c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(a - w) * L, Math.sin(a - w) * L); c.lineTo(Math.cos(a + w) * L, Math.sin(a + w) * L); c.fill(); } c.restore(); glow(c, 0, 0, 170, '255,232,160', .7); } },
};
const ultOn = (ser, dur) => { if (!CALM) V.ult = { ser, at: V.t, dur }; };
function ultDraw(c) {
  const q = V.ult; if (!q) return; const s = V.t - q.at, k = s / q.dur; if (k >= 1) { V.ult = null; return; } const u = ULT[q.ser], al = Math.min(1, s * 9, (q.dur - s) * 5), th = THEME[q.ser] || '#8a4a9a', [a, b] = u ? u.bg : ['#10131f', th];
  c.save(); c.globalAlpha = .93 * al; const g = c.createRadialGradient(W / 2, H / 2, 20, W / 2, H / 2, Math.max(W, H) * .7); g.addColorStop(0, b); g.addColorStop(1, a); c.fillStyle = g; c.fillRect(-60, -60, W + 120, H + 120); c.globalAlpha = al; c.translate(W / 2, H * .46); if (u) u.f(c, k, s, q.ser); else spokes(c, 16, 50, Math.max(W, H), .045, 'rgba(255,255,255,.12)', s * 1.2); c.restore();
}
// ---- 戦闘中のロボの声と、歩く音。声は、うるさくならないように、間を2.2秒あける（ピンチと勝利は、いつでも）
function voiceOf(n, mood) { const now = V.rt || 0; if (mood !== 'pinch' && mood !== 'joy' && now - (V.said ?? -9) < 2.2) return; V.said = now; SE.cry(n, mood); }
function pinchCheck() { if (DR || !B || V.pinch || B.hp.body <= 0 || B.hp.body > B.max.body * RAGE_AT) return; V.pinch = true; later(.35, () => { if (B) { voiceOf(seriesOf().head, 'pinch'); luluCall('pinch'); } }); }
const legSound = n => { const l = PARTS['legs_0' + n].land; return LIMB[n] ? 'foot' : l && l.空中 === '◎' ? 'hover' : l && l.水辺 === '◎' ? 'boat' : 'tread'; };
const stepNow = () => SE.step(legSound(seriesOf().legs), B.def.land, [7, 8, 9, 10].includes(scn()));
