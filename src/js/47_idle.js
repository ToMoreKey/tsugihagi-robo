// ふだんの動き。攻撃していないロボに、性格に合わせたしぐさをさせる
//   時刻だけで決まるので、何も覚えておかなくてよい。idleOf(時刻, ロボ, 番号) が、姿勢（drawRobot の pose）と飾り（idleFx 用）を返す
const eio = k => k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k), hump = (k, a = .22, b = .78) => k < a ? eio(k / a) : k > b ? eio((1 - k) / (1 - b)) : 1;   // 入って、とどまって、戻る
// あしの種類：f=浮く w=車輪や台 s=ばね、ほかは2本足
const LEGS_OF = { 1: 'w', 2: 'w', 4: 'f', 7: 'w', 8: 'w', 10: 'f', 11: 'w', 13: 'w', 16: 'f', 17: 's', 30: 'w', 31: 'w', 39: 'w', 40: 'w', 44: 'f', 45: 's', 52: 'w' };
// しぐさ。k=0〜1、t=時刻、d=長さ(秒)。o に足していく： y=高さ sq=しゃがみ lean=傾き tw=ふり向き h=頭の角度 hx,hy=頭の位置 r,l=みぎうで・ひだりうでの角度（−で上がる） b=胴の角度
const GEST = {
  nod: [1.5, (o, k) => { const q = Math.sin(k * 12.57) * hump(k); o.hy += Math.max(0, q) * 5; o.h += Math.max(0, q) * .1; }],
  tilt: [2.2, (o, k) => { const e = hump(k); o.h -= .2 * e; o.hx += 2 * e; o.b += .03 * e; o.l -= .35 * e; }],
  look: [2.8, (o, k) => { const q = Math.sin(k * 6.283) * Math.min(1, hump(k, .12, .88) * 1.2); o.hx += q * 6; o.h += q * .1; o.lean += q * .03; o.b += q * .03; }],
  stretch: [2.8, (o, k) => { const a = k < .25 ? eio(k / .25) : 0, e = k < .25 ? 0 : hump((k - .25) / .75, .3, .72), s = Math.sin(k * 60) * .02 * e; o.sq += a * 9 - e * 4; o.r += a * .3 - e * 1.02 + s; o.l += a * .3 - e * 1.5 + s; o.h -= e * .16; o.hy -= e * 3; o.lean -= e * .05; }],
  guts: [1.9, (o, k) => { const w = k < .3 ? eio(k / .3) : 1 - eio((k - .3) / .1), e = k < .34 ? 0 : hump((k - .34) / .66, .12, .7); o.sq += w * 9 + e * 2; o.r += w * .5 - e * .8; o.l += w * .3 - e * .95; o.b += w * .06 - e * .05; o.h += w * .1 - e * .1; o.y -= Math.sin(Math.min(1, Math.max(0, (k - .34) / .2)) * 3.14) * 9; }],
  weapon: [2.4, (o, k, t) => { const e = hump(k, .2, .8); o.r -= .62 * e; o.h -= .07 * e; o.hx += 2 * e; o.sq += 3 * e; o.lean += .03 * e; o.shake = e > .9 ? .9 : 0; if (e > .5) o.spin = 'armR'; }],
  aim: [2.3, (o, k) => { const e = hump(k, .18, .82), p = [.42, .6].reduce((a, q) => a + (k > q ? Math.exp(-(k - q) * 26) : 0), 0); o.r += -.4 * e - .22 * p; o.x -= 4 * p; o.lean += .05 * e - .05 * p; o.sq += 5 * e; o.h += .05 * e; o.l += .3 * e; }],
  combo: [2, (o, k) => { const e = hump(k, .1, .85), q = k * 5 % 1, i = Math.floor(k * 5), j = Math.sin(Math.min(1, q * 1.7) * 3.14) * e; o.sq += 5 * e - j * 2; o.x += j * 5; o.lean += .04 * e + j * .05; if (i % 2) { o.l -= .5 * e + j * 1.1; o.b -= j * .07; } else { o.r += .15 * e - j * .6; o.b += j * .07; } o.y -= Math.abs(Math.sin(k * 15.7)) * 3 * e; }],
  swing: [2, (o, k) => { const w = k < .35 ? eio(k / .35) : 1 - eio((k - .35) / .1), e = k < .4 ? 0 : hump((k - .4) / .6, .1, .5); o.r += -1.5 * w + .5 * e; o.b += -.07 * w + .08 * e; o.sq += 3 * w + 6 * e; o.lean += -.05 * w + .07 * e; o.h += .06 * w; o.l += .3 * w - .4 * e; if (k > .34 && k < .6) o.whoosh = (k - .34) / .26; }],
  hop: [1.6, (o, k) => { const q = k * 3 % 1, e = k < 1 ? 1 : 0, j = Math.sin(Math.min(1, q * 1.35) * 3.14) * e, l = q > .74 ? 1 - (q - .74) / .26 : 0; o.y -= Math.max(0, j) * 13; o.sq += l * 6; o.r -= Math.max(0, j) * .5; o.l -= Math.max(0, j) * .8; o.h += Math.sin(k * 18.8) * .06; }],
  wave: [2.2, (o, k) => { const e = hump(k, .18, .82); o.l += (-1.25 + Math.sin(k * 34) * .32) * e; o.h -= .09 * e; o.lean -= .03 * e; o.y -= Math.abs(Math.sin(k * 17)) * 2.4 * e; }],
  salute: [2.2, (o, k) => { const e = Math.min(1, hump(k, .12, .84) * 1.05); o.l -= 1.8 * e; o.hy -= 2 * e; o.sq -= 2 * e; o.h += .03 * e; o.b -= .03 * e; }],
  bow: [2.4, (o, k) => { const e = hump(k, .3, .68); o.b += .16 * e; o.h += .14 * e; o.hx += 9 * e; o.hy += 8 * e; o.sq += 3 * e; o.r += .3 * e; o.l -= .8 * e; o.shut = e > .55; }],
  laugh: [2, (o, k) => { const e = hump(k, .15, .8), q = Math.abs(Math.sin(k * 25)); o.y -= q * 2.5 * e; o.sq += (1 - q) * 2 * e; o.h -= (.13 + q * .05) * e; o.lean -= .05 * e; o.r += .12 * e; o.l -= .3 * e; }],
  drum: [2.2, (o, k) => { const e = hump(k, .12, .86), q = Math.sin(k * 44); o.r += (-.5 - q * .32) * e; o.l += (-1 + q * .5) * e; o.b += q * .03 * e; o.h -= .14 * e; o.y -= Math.abs(q) * 2 * e; o.sq += 4 * e; }],
  stomp: [1.9, (o, k) => { for (const a of [.12, .5]) { const q = (k - a) / .34; if (q > 0 && q < 1) { const u = q < .55 ? Math.sin(q / .55 * 1.57) : 0, l = q >= .55 ? 1 - (q - .55) / .45 : 0; o.y -= u * 9; o.sq += l * l * 9; o.lean += (a < .3 ? -1 : 1) * u * .06; o.r -= u * .35; o.l -= u * .4; o.shake = l > .5 ? 1.2 : o.shake; if (q > .55 && q < .72) o.dust = 1; } } }],
  dance: [3.6, (o, k) => { const e = hump(k, .08, .92), b = k * 8 * 3.1416, s = Math.sin(b); o.lean += s * .075 * e; o.x += s * 4 * e; o.h -= s * .13 * e; o.b += s * .05 * e; o.sq += (1 - Math.abs(Math.cos(b))) * 5 * e; o.r += (-.45 - s * .5) * e; o.l += (-.9 + s * .6) * e; o.note = e; }],
  turn: [1.5, (o, k) => { const q = eio(Math.min(1, k / .7)); o.tw = q * 6.283; o.y -= Math.sin(Math.min(1, k / .7) * 3.14) * 6; o.r -= Math.sin(q * 3.14) * .6; o.l -= Math.sin(q * 3.14) * .9; o.sq += k > .7 ? Math.sin((k - .7) / .3 * 3.14) * 5 : 0; }],
  shiver: [1.8, (o, k) => { const e = hump(k, .2, .75); o.shake = 1.7 * e; o.sq += 3 * e; o.r -= .2 * e; o.l -= .3 * e; o.h += Math.sin(k * 90) * .03 * e; o.burst = e; }],
  hands: [2.8, (o, k) => { const e = hump(k, .2, .8); o.h += .16 * e; o.hy += 3 * e; o.hx += 3 * e; o.r += (-.25 + Math.sin(k * 12) * .1) * e; o.l += (-1.1 + Math.sin(k * 12 + 1) * .15) * e; }],
  doze: [5, (o, k) => { const e = hump(k, .3, .9), q = Math.sin(k * 14); o.h += (.24 + q * .05) * e; o.hy += (5 + q * 1.5) * e; o.sq += (5 + q) * e; o.b += .04 * e; o.zzz = e; o.shut = e > .3; if (k > .9) { const j = Math.sin((k - .9) * 31.4); o.y -= j * 7; o.r -= j * .4; o.l -= j * .7; } }],
  bite: [1.8, (o, k) => { for (const a of [.2, .42]) { const q = (k - a) / .2; if (q > 0 && q < 1) { const s = Math.sin(q * 3.14); o.hx += s * 9; o.h += s * .16; o.lean += s * .05; } } o.sq += hump(k) * 4; o.r -= hump(k) * .25; }],
  peck: [2, (o, k) => { const e = hump(k), q = Math.max(0, Math.sin(k * 25)); o.hy += q * 5 * e; o.h += q * .12 * e; o.l += (-.3 - Math.abs(Math.sin(k * 30)) * .7) * e; o.r -= Math.abs(Math.sin(k * 30)) * .15 * e; o.lean += Math.sin(k * 12.5) * .05 * e; }],
  proud: [2.6, (o, k) => { const e = hump(k, .18, .8); o.b -= .06 * e; o.h -= .1 * e; o.hy -= 2 * e; o.sq -= 2 * e; o.r -= .72 * e; o.l += .25 * e; o.shine = e; }],
};
// ロボ（あたま）ごとの、よくするしぐさと、まわりに出るもの。はじめの2つを多めにする
const WAYS = {
  0: ['hop wave tilt guts look', 'note'], 1: ['weapon stomp guts laugh', 'steam'], 2: ['salute look weapon laugh', 'steam'], 3: ['weapon wave stretch swing', 'leaf'], 4: ['shiver dance hop laugh', 'zap'], 5: ['aim salute look stretch', 'star'],
  6: ['bite weapon look guts', 'bubble'], 7: ['peck salute aim turn', 'snow'], 8: ['hop dance weapon laugh', 'snow'], 9: ['bow swing turn proud', 'ice'], 10: ['tilt look turn shiver', 'aurora'], 11: ['drum stomp laugh swing', 'dust'],
  12: ['dance hop tilt wave', 'spore'], 13: ['laugh stomp aim shiver', 'fire'], 14: ['proud bow aim turn', 'gem'], 15: ['nod doze stomp look', 'dust'], 16: ['turn wave dance hop', 'leaf'], 17: ['dance bow laugh turn', 'juggle'],
  18: ['nod bow look swing', 'tick'], 19: ['stretch laugh proud guts', 'sun'], 20: ['hands tilt wave guts', 'thread'], 21: ['turn dance bow look', 'drop'], 22: ['salute stretch wave aim', 'feather'], 23: ['proud salute look swing', 'lamp'],
  24: ['turn proud wave tilt', 'star'], 25: ['swing guts look proud', 'star'], 26: ['bow nod proud tilt', 'lamp'], 27: ['look swing turn tilt', 'star'], 28: ['stomp guts laugh swing', 'dust'], 29: ['aim look stretch wave', 'leaf'],
  30: ['look hop wave tilt', 'star'], 31: ['bite dance laugh look', 'dust'], 32: ['tilt bow shiver wave', 'spore'], 33: ['bow nod salute aim', 'tick'], 34: ['doze bow turn proud', 'star'],
  35: ['proud bow turn aim', 'note'], 36: ['drum guts laugh stomp', 'note'], 37: ['bow aim nod turn', 'note'], 38: ['nod wave stretch swing', 'steam'], 39: ['guts wave dance combo', 'steam'], 40: ['bow look proud nod', 'steam'], 41: ['hop laugh dance wave', 'juggle'],
  42: ['wave hands tilt aim', 'gem'], 43: ['combo guts dance shiver', 'zap'], 44: ['doze nod stretch laugh', 'bubble'], 45: ['peck laugh swing look', 'feather'], 46: ['laugh aim proud guts', 'steam'],
  47: ['doze stretch nod swing', 'steam'], 48: ['salute guts aim look', 'lamp'], 49: ['hands wave hop tilt', 'bubble'], 50: ['swing nod hands look', 'dust'], 51: ['hands laugh look proud', 'gem'], 52: ['stomp nod guts swing', 'dust'], 53: ['nod tilt doze look', 'steam'],
};
const FIGHT = ['guts', 'weapon', 'combo', 'stomp', 'laugh', 'aim', 'swing'];
// いま何をしているか。戦闘中（fight）は、構えたまま、短いしぐさだけにする
function idleAct(t, ser, seed, fight) {
  const way = (WAYS[ser.head] || WAYS[0])[0].split(' '), span = fight ? 5.2 : 6.4, n = Math.floor((t + seed * 2.7) / span), u = t + seed * 2.7 - n * span, r = nHash(n + 3, seed * 7 + ser.head + 1), pool = fight ? FIGHT.filter(a => way.includes(a)).concat('guts') : way, id = !fight && r > .93 ? 'doze' : pool[Math.floor(Math.pow(nHash(n, seed + ser.head), 1.35) * pool.length)], off = 1.1 + r * .9, k = (u - off) / GEST[id][0];
  return k > 0 && k < 1 ? [id, k] : null;
}
function idleOf(t, ser, seed = 0, { fight = false, act = null, still = false } = {}) {
  if (CALM) return {}; const leg = LEGS_OF[ser.legs], sp = fight ? 1.45 : .8 + nHash(ser.head, 5) * .4, p = t * 2.4 * sp + seed, s1 = Math.sin(p * .5), s2 = Math.sin(p), s3 = Math.sin(p - .7), amp = fight ? 1.25 : 1, o = { x: 0, y: 0, sq: 0, lean: 0, tw: 0, h: 0, hx: 0, hy: 0, r: 0, l: 0, b: 0, shake: 0 };
  // 土台：体重を左右へ移し、ひざで息をする。頭と腕は、少しおくれてついてくる
  o.x = s1 * 1.6 * amp; o.lean = s1 * .016 * amp; o.b = -s1 * .02 + s2 * .008; o.sq = (1 + s2) * (fight ? 2.6 : 1.7) + (fight ? 3 : 0); o.h = s3 * .025 - s1 * .03; o.hy = s3 * 1.1; o.r = Math.sin(p - .5) * .075 * amp + s1 * .05; o.l = Math.sin(p - .9) * .09 * amp - s1 * .06;
  if (fight) { o.r -= .1; o.l -= .18; }
  if (leg === 'f') { o.y -= 5 + Math.sin(p * .8) * 3.4; o.lean += Math.sin(p * .8 - .6) * .02; o.sq = 0; } else if (leg === 'w') { o.x += Math.sin(p * .31) * 3; o.sq *= .5; } else if (leg === 's') { o.sq += (1 + Math.sin(p * 2)) * 2; o.y -= Math.max(0, Math.sin(p * 2)) * 1.6; }
  const a = act || (still ? null : idleAct(t, ser, seed, fight)); if (a && GEST[a[0]]) GEST[a[0]][1](o, a[1], t); if (leg === 'w' || leg === 'f') o.sq *= .7;
  return { x: o.x, y: o.y, gy: 0, lean: o.lean, sq: o.sq, tw: o.tw, shake: o.shake, spin: o.spin, idle: o, act: a, rot: { head: Math.max(-.15, Math.min(.1, o.h * .75)), body: o.b, armR: .22 + o.r, armL: .22 + o.l }, mv: { head: [o.hx * .12, Math.max(-.4, Math.min(1.2, o.hy * .3))] } };
}
// まわりに出る小さな飾り。ロボの足もとを原点に、ロボの大きさで描く
function idleFx(c, x, y, k, ser, ps, t, flip) {
  const o = ps.idle; if (!o || CALM || !FT.made || FT.jobs.length) return;   // 素材ができるまでは、飾りを出さない
  const kind = (WAYS[ser.head] || WAYS[0])[1], J = jointsOf(ser), hy = J.head[1] - GROUND, busy = ps.act ? hump(ps.act[1]) : 0, id = ps.act && ps.act[0]; c.save(); c.translate(x, y); c.scale(flip ? -k : k, k);
  const rise = (n, sp, f) => { for (let i = 0; i < n; i++) { const u = (t * sp + i / n + nHash(i, 2) * .3) % 1; f(u, i, Math.floor(t * sp + i / n)); } }, dot = (rgb, px, py, r, a) => { c.globalAlpha = a; stampFx(c, tinted2('dot', rgb), px, py, r); }, txt = (s, px, py, z, col, a) => { c.save(); c.translate(px, py); if (flip) c.scale(-1, 1); c.globalAlpha = a; c.font = `900 ${z}px ${FONT}`; c.textAlign = 'center'; c.lineJoin = 'round'; c.strokeStyle = 'rgba(16,22,32,.85)'; c.lineWidth = z * .22; c.strokeText(s, 0, 0); c.fillStyle = col; c.fillText(s, 0, 0); c.restore(); };
  if (o.zzz) rise(3, .45, (u, i) => txt('Z', 16 + u * 26 + Math.sin(u * 7) * 4, hy - 34 - u * 34, 9 + u * 9, '#dff2ff', o.zzz * Math.sin(u * 3.14)));
  else if (o.note || (kind === 'note' && busy > .5)) rise(2, .55, (u, i) => txt(i ? '♪' : '♫', (i ? -1 : 1) * (30 + u * 14), hy - 24 - u * 30 + Math.sin(u * 9) * 4, 15, i ? '#ffd34d' : '#8fe6ff', Math.sin(u * 3.14)));
  if (o.whoosh) { c.globalAlpha = Math.sin(o.whoosh * 3.14) * .75; add(c, () => { for (const [w, q] of [[9, .25], [4, .6], [1.6, 1]]) { c.strokeStyle = `rgba(255,246,220,${q})`; c.lineWidth = w; c.lineCap = 'round'; c.beginPath(); c.arc(8, J.armR[1] - GROUND, 66, -1.9 + o.whoosh * 1.1, -1.1 + o.whoosh * 2.1); c.stroke(); } }); }
  if (o.dust) { for (let i = 0; i < 4; i++) { c.globalAlpha = .7; stampFx(c, tinted2('puff', '206,190,162'), (i - 1.5) * 26, -5, 11, .3 + i * .1, i); } }
  if (o.shine) add(c, () => { c.globalAlpha = o.shine * (.7 + .3 * Math.sin(t * 9)); stampFx(c, tinted2('flare', kind === 'gem' ? '205,160,255' : '255,232,170'), J.armR[0] + 34, J.armR[1] - GROUND - 44, 26, 0, t * .8); });
  const zap = (n, r) => { for (let i = 0; i < n; i++) { const s = Math.floor(t * 11) + i * 13; if (nHash(s, 1) > .45) continue; const a = nHash(s, 2) * 6.3, px = Math.cos(a) * r, py = hy * .5 + Math.sin(a) * r * 1.1; c.globalAlpha = .9; drawBolt(c, px, py, px + (nHash(s, 3) - .5) * 40, py + (nHash(s, 4) - .5) * 40, 9, '120,224,255', 1.5, s, 0); } };
  if (kind === 'zap') zap(o.burst ? 5 : 1, 44); else if (o.burst && kind !== 'aurora') rise(5, 1.4, (u, i) => dot(kind === 'fire' ? '255,140,50' : '255,230,160', Math.sin(i * 2.6) * 40 * u, hy * .5 - Math.cos(i * 2.6) * 44 * u, 7 * (1 - u), o.burst * (1 - u)));
  if (kind === 'steam' && busy) rise(4, .8, (u, i) => { c.globalAlpha = .55 * busy * (1 - u); stampFx(c, tinted2('puff', '236,238,240'), -18 - u * 26, hy - 6 - u * 34 + i * 2, 6 + u * 11, u, i); });
  if (kind === 'fire') rise(4, .7, (u, i, n) => add(c, () => dot('255,150,60', (nHash(n, i) - .5) * 60 + Math.sin(u * 8 + i) * 5, hy * .9 - u * 46, 4.5 * (1 - u * .6), .9 * (1 - u))));
  if (kind === 'sun') add(c, () => { c.globalAlpha = .16 + .1 * Math.sin(t * 2) + busy * .22; stampFx(c, tinted2('flare', '255,206,90'), J.head[0], hy - 22, 78 + busy * 20, 0, t * .25); });
  if (kind === 'lamp') add(c, () => { c.globalAlpha = .22 + .12 * Math.sin(t * 3) + busy * .3; stampFx(c, tinted2('dot', '255,224,130'), J.head[0], hy - 34, 44 + busy * 22); });
  if (kind === 'aurora') add(c, () => { for (let i = 0; i < 3; i++) { c.globalAlpha = (.1 + busy * .14) * (.7 + .3 * Math.sin(t * 2 + i)); stampFx(c, tinted2('dot', ['110,240,196', '150,170,255', '210,140,255'][i]), Math.sin(t * .8 + i * 2.1) * 34, hy * .55 + Math.cos(t * .9 + i * 2) * 26, 54); } });
  if (kind === 'thread' && busy) { c.globalAlpha = busy; c.strokeStyle = '#ffd34d'; c.lineWidth = 1.8; c.beginPath(); for (let i = 0; i <= 26; i++) c.lineTo(10 + i * 1.7, hy * .52 + Math.sin(i * .5 - t * 4) * 5); c.stroke(); add(c, () => dot('255,214,110', 30, hy * .52, 22, busy * .5)); }
  if (kind === 'juggle' && (busy || true)) for (let i = 0; i < 3; i++) { const u = (t * .75 + i / 3) % 1, px = 6 + Math.cos(u * 6.283) * 25, py = hy - 34 - Math.abs(Math.sin(u * 3.1416)) * 34; c.save(); c.globalAlpha = 1; c.translate(px, py); orbBody(c, 5.5, ['#ff5f86', '#ffc93d', '#5fb8ff'][i]); c.restore(); }
  const fall = (n, sp, f) => rise(n, sp, (u, i, q) => { const px = (nHash(q, i + 4) - .5) * 130, py = hy - 40 + u * (GROUND * .2 - hy + 20); f(px + Math.sin(u * 7 + i) * 7, Math.min(-3, py), u, i); });
  if (kind === 'snow') fall(4, .22, (px, py, u) => dot('240,250,255', px, py, 4.4, .85 * Math.sin(u * 3.14)));
  if (kind === 'spore') rise(6, .2, (u, i, n) => add(c, () => dot('206,240,120', (nHash(n, i) - .5) * 110 + Math.sin(u * 9 + i) * 8, -6 - u * 130, 5.5, .8 * Math.sin(u * 3.14))));
  if (kind === 'bubble') rise(4, .3, (u, i, n) => { const px = (nHash(n, i) - .5) * 90 + Math.sin(u * 10 + i) * 5, py = -10 - u * 140, r = 2.5 + nHash(i, 8) * 3.5; c.globalAlpha = .8 * Math.sin(u * 3.14); c.strokeStyle = '#c8f4ff'; c.lineWidth = 1.3; c.beginPath(); c.arc(px, py, r, 0, 7); c.stroke(); c.fillStyle = '#fff'; c.beginPath(); c.arc(px - r * .35, py - r * .35, r * .25, 0, 7); c.fill(); });
  const bit = (sh, col, px, py, r, a, al) => { drawBit(c, { x: px, y: py, vx: 0, vy: 0, sh, col, r, a, l: al, l0: 2.2 }); };
  if (kind === 'leaf' || kind === 'feather' || kind === 'drop') fall(kind === 'drop' ? 4 : 2, kind === 'drop' ? .5 : .2, (px, py, u, i) => bit(kind, kind === 'leaf' ? (i ? '#ff9d8a' : '#8fd08a') : kind === 'drop' ? '#8fe6ff' : '#ffffff', px, py, kind === 'drop' ? 2 : 3.6, u * 9 + i, Math.sin(u * 3.14)));
  if (kind === 'star' || kind === 'gem' || kind === 'ice') rise(3, .4, (u, i, n) => add(c, () => { c.globalAlpha = Math.sin(u * 3.14) * (.55 + busy * .45); stampFx(c, tinted2('flare', kind === 'star' ? '255,236,170' : kind === 'gem' ? '206,160,255' : '170,232,255'), (nHash(n, i) - .5) * 100, hy * (.1 + nHash(n, i + 9) * 1.1), 11, 0, n); }));
  if (kind === 'tick' && busy) for (let i = 0; i < 2; i++) bit('gear', i ? '#e8b84a' : '#c08a2a', 34 + i * 12, hy - 22 + i * 13, 5 - i, t * (i ? -2.4 : 1.8), busy);
  c.restore();
}
// 待っているロボを、しぐさと飾りつきで描く。t0＝押されたときの時刻（しぐさを1つ、すぐにする）
const pokeOf = q => { const w = (WAYS[q.ser.head] || WAYS[0])[0].split(' '); q.pn = (q.pn ?? -1) + 1; q.poke = [w[q.pn % w.length], 0]; SE.cry(q.ser.head); };
function drawIdle(c, x, y, k, ser, st = {}, flip = false, seed = 0, opt = {}) { const ps = st.pose || idleOf(st.t || 0, ser, seed, opt); drawRobot(c, x, y, k, ser, { ...st, pose: ps }, flip); idleFx(c, x, y, k, ser, ps, st.t || 0, flip); return ps; }
