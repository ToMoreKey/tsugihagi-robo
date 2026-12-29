// 絵のエフェクト（assets/fx/、tools/art/ai_fx.py が作る）。まだ読めていないときは false を返し、コードの絵（44・45）で描く
//   光る絵は、うすく普通に重ねてから加算で重ねる。明るい背景でも形が残る。けむりと水は、色を付けて使う
const fxAt = (name, i) => { const a = ART['fx_' + name], im = a && IMG['fx_' + name]; if (!im) return null; const [, nx, ny] = a, w = im.width / nx, h = im.height / ny; return [im, i % nx * w, Math.floor(i / nx) * h, w, h]; };
const FXC = new Map();   // 色を付けた1ます
function fxTint(name, i, rgb) {
  const key = name + i + rgb; let cv = FXC.get(key); if (cv) return cv; const q = fxAt(name, i); if (!q) return null; cv = fxCv(q[3], q[4]); const g = cv.getContext('2d'); g.drawImage(q[0], q[1], q[2], q[3], q[4], 0, 0, q[3], q[4]); g.globalCompositeOperation = 'multiply'; g.fillStyle = `rgb(${rgb})`; g.fillRect(0, 0, cv.width, cv.height); g.globalCompositeOperation = 'destination-in'; g.drawImage(q[0], q[1], q[2], q[3], q[4], 0, 0, q[3], q[4]);
  if (FXC.size > 70) FXC.delete(FXC.keys().next().value); FXC.set(key, cv); return cv;
}
// 1ますを、中心 x,y・半径 r で描く。glow=加算でも重ねる強さ
function artOne(c, name, i, x, y, r, { rot = 0, sx = 1, sy = 1, rgb = null, base = 1, glow = 0 } = {}) {
  const q = fxAt(name, i); if (!q) return false; const t = rgb && fxTint(name, i, rgb), a = c.globalAlpha, put = () => t ? c.drawImage(t, -r, -r, r * 2, r * 2) : c.drawImage(q[0], q[1], q[2], q[3], q[4], -r, -r, r * 2, r * 2);
  c.save(); c.translate(x, y); if (rot) c.rotate(rot); if (sx !== 1 || sy !== 1) c.scale(sx, sy); if (base) { c.globalAlpha = a * base; put(); } if (glow) { c.globalCompositeOperation = 'lighter'; c.globalAlpha = a * glow; put(); } c.restore(); return true;
}
// けむりと輪は、コードの素材と入れかえる（使う所は、そのまま）
function fxArtIn() {
  if (!FT.puffArt && fxAt('smoke', 0)) { FT.puffArt = 1; const s = 128, n = 8, cv = fxCv(s * n, s), g = cv.getContext('2d'); [1, 2, 3, 4, 4, 5, 6, 7].forEach((f, i) => { const [im, x, y, w, h] = fxAt('smoke', f), m = w * .06; g.drawImage(im, x + m, y + m, w - m * 2, h - m * 2, i * s, 0, s, s); }); FT.puff = { cv, n, s }; for (const k of [...FT.tint.keys()]) if (k.startsWith('puff')) FT.tint.delete(k); }
  if (!FT.ringArt && fxAt('wave', 0)) { FT.ringArt = 1; const [im, x, y, w, h] = fxAt('wave', 0), m = w * .115, cv = fxCv(232, 232); cv.getContext('2d').drawImage(im, x + m, y + m, w - m * 2, h - m * 2, 0, 0, 232, 232); FT.ring = { cv, n: 1, s: 232 }; for (const k of [...FT.tint.keys()]) if (k.startsWith('ring')) FT.tint.delete(k); }
}
const artBoom = (c, x, y, r, k, m) => artOne(c, 'boom', Math.min(7, Math.floor(k * 7.6)), x, y - r * .12 * k, r * 1.95, { sx: m, glow: .5 * (1 - k) });
// 当たった光と斬撃は、属性で絵を選ぶ
const HIT_ART = { fire: 3, ice: 4, snow: 4, crystal: 6, elec: 5, magic: 6, aurora: 6, spore: 6, light: 1, gold: 1 }, SLASH_ART = { fire: 1, ice: 2, snow: 2, elec: 3, wind: 4, feather: 4, gold: 5, light: 5, thread: 5, magic: 6, spore: 6, aurora: 6, crystal: 6, paper: 6, water: 7, ink: 7 };
function artHit(x, y, r, ser, crit) {
  if (!fxAt('hit', 0)) return false; const i = crit ? 1 : ser < 0 ? 0 : HIT_ART[ELEM[ser]] ?? 2, a = i === 0 || i === 1 ? 0 : Math.random() * 6.3, R = r * (i === 0 ? 2.6 : 2.25); FX.add(.24, (c, k) => { const e = 1 - Math.pow(1 - k, 3); c.globalAlpha = Math.min(1, (1 - k) * 1.7); artOne(c, 'hit', i, x, y, R * (.55 + .55 * e), { rot: a, base: .8, glow: .7 }); }); return true;
}
function artSlash(c, r, ser, k) { const i = SLASH_ART[ELEM[ser]] ?? 0; if (!fxAt('slash', 0)) return false; const e = 1 - Math.pow(1 - k, 2.4); c.globalAlpha = Math.min(1, k * 9) * Math.min(1, (1 - k) * 2); c.rotate(-.75 + e * 1.15); return artOne(c, 'slash', i, -r * .28, 0, r * (1.25 + .25 * e), { sy: 1.1, base: .9, glow: .65 }); }
// 光線。左はしの光は動かさず、胴だけを流す
const beamRow = rgb => { const [r, g, b] = rgb.split(',').map(Number); return r > 215 && g < 150 ? 0 : r > 200 && g > 165 && b < 200 ? 2 : b > 200 && r < 175 && b >= g ? 1 : 3; };
function artBeam(c, L, w, rgb, t) {
  const im = fxAt('beam', 0)?.[0]; if (!im) return false; const row = beamRow(rgb), h = w * [6.4, 4.4, 5, 3.7][row], s = h * 2 / 168, sh = im.height / 4, X0 = 128, cap = 330, body = im.width - cap, a = c.globalAlpha; c.beginPath(); c.rect(-X0 * s, -h, X0 * s + L, h * 2); c.clip();
  const put = () => { const from = (cap - X0) * s, o = CALM ? 0 : t * 1500 % body; for (let x = from - o * s; x < L; x += body * s) { const cut = Math.max(0, from - x); if (cut < body * s) c.drawImage(im, cap + cut / s, row * sh, body - cut / s, sh, x + cut, -h, body * s - cut + .6, h * 2); } c.drawImage(im, 0, row * sh, cap, sh, -X0 * s, -h, cap * s, h * 2); };
  c.globalAlpha = a * .95; put(); add(c, () => { c.globalAlpha = a * (row === 3 ? .2 : .5); put(); }); return true;
}
// 弾。系列ごとに [絵の番号, 大きさ, 回る速さ]。16からは、2枚目（shots2）
const SHOT_ART = { 0: [16, 15, 9], 2: [3, 21, 0], 6: [2, 24, 0], 13: [17, 18, 6], 16: [18, 22, 0], 21: [19, 27, 0], 39: [20, 22, 0], 44: [21, 18, 5], 47: [22, 21, 0], 48: [23, 23, 0], 49: [24, 19, 1.5], 52: [25, 17, 6], 3: [0, 24, 0], 7: [4, 25, 0], 8: [5, 17, 6], 9: [4, 25, 0], 12: [6, 17, 5], 17: [7, 21, 0], 18: [8, 26, 0], 22: [9, 20, 0], 29: [10, 28, 0], 30: [15, 22, 0], 35: [14, 20, 0], 37: [14, 20, 0], 41: [13, 20, 7], 42: [12, 18, 9], 50: [0, 22, 0], 51: [12, 18, 9] };
function artShot(c, ser) { const a = SHOT_ART[ser], n = a && a[0] > 15 ? 'shots2' : 'shots'; if (!a || !fxAt(n, 0)) return false; tailFx(c, 78, 9, elOf(ser)[0], .8); return artOne(c, n, a[0] % 16, 0, 0, a[1], { rot: a[2] ? V.t * a[2] : 0 }); }
function artOrb(c, rgb, r) { const [q, , b] = rgb.split(',').map(Number), blue = b > 200 && q < 170, pink = q > 200 && b > 150; if (!blue && !pink) return false; return artOne(c, blue ? 'elec' : 'magic', blue ? 4 + Math.floor(V.t * 14) % 3 : 2, 0, 0, r * 1.35, { rot: V.t * 5, base: .95, glow: .6 }); }
function artFlame(c, x, y, h, t, i) { const r = h * (.6 + .3 * nHash(i, 7)); return artOne(c, 'fire', Math.floor(t * 11 + i * 3) % 8, x, y - r * .9, r, { sx: i % 2 ? -1 : 1, base: .9, glow: .3 }); }
function artThunder(c, x, top, y, i, k) { if (!fxAt('elec', 0)) return false; const h = (y - top) * .54, a = c.globalAlpha; c.globalAlpha = a * (Math.floor(k * 13) % 3 === 2 ? .5 : 1); const q = (i + Math.floor(k * 4)) % 3; artOne(c, 'elec', q, x, top + h, h, { sx: Math.min(1, 110 / h) * (i % 2 ? -1 : 1), base: .95, glow: .7 }); c.globalAlpha = a; artOne(c, 'elec', 3, x, y - 52, 62, { base: .9, glow: .6 }); return true; }
// 戦闘の小物（props）と、広場の飾り（deco）。飾りは、地面の高さ y に下をそろえる
const artDrone = (c, x, y, ser, t) => artOne(c, 'props', ser === 35 ? 1 : 0, x, y, ser === 35 ? 24 : 29, { rot: CALM ? 0 : Math.sin(t * 2.3 + x * .02) * .07 });
const artGull = (c, x, y, r, up) => artOne(c, 'props', up ? 3 : 4, x, y, r, { sx: -1 }), artBall = c => artOne(c, 'props', 5, 0, -11, 63);
const artDeco = (c, i, x, y, s) => artOne(c, 'deco', i, x, y - s / 2, s / 2);
// けむり（煙幕と、もぐったときのもや）と、氷のつぶ
const artFog = (c, x, y, r, a, rgb, rot = 0) => { c.save(); c.globalAlpha *= a; const ok = artOne(c, 'shots2', 11, x, y, r, { rgb, rot }); c.restore(); return ok; }, artChill = (c, x, y, r, a) => { c.save(); c.globalAlpha *= a; const ok = artOne(c, 'shots2', 10, x, y, r); c.restore(); return ok; };
// かけら
const BIT_ART = { metal: [0, 1, 2, 3, 14], wood: [4, 4, 9], stone: [5], ice: [6], crystal: [7], feather: [8], wind: [9, 10], paper: [11, 11, 12], gold: [2, 14], thread: [13, 12] };
const artBitOf = ser => { const a = BIT_ART[ELEM[ser] || 'metal']; return a ? a[Math.floor(Math.random() * a.length)] : null; }, artBit = (c, p, r) => artOne(c, 'bits', p.im, p.x, p.y, r * 1.75, { rot: p.a, sx: p.sh === 'feather' || p.sh === 'leaf' || p.sh === 'paper' ? .4 + .6 * Math.abs(Math.cos(p.a * .7)) : 1 });
// 属性ごとの、当たったあとの広がり。攻撃の長さは変えず、絵だけを重ねる
function artBurst(x, y, ser, k) {
  const el = ELEM[ser], go = (name, cells, r, dur, o = {}) => FX.add(dur, (c, q) => { const i = Math.min(cells.length - 1, Math.floor(q * cells.length)); c.globalAlpha = Math.min(1, (1 - q) * 2.4) * (o.a || .95); artOne(c, name, cells[i], x, y + (o.y || 0), r * k * (.85 + .2 * q), { base: .95, glow: o.glow ?? .35, rgb: o.rgb, sx: o.sx || 1 }); });
  if (el === 'ice' || el === 'snow') go('ice', [0, 1, 2, 2, 3, 3], 62, .46, { y: -8 }); else if (el === 'crystal') go('ice', [4, 5, 6, 6, 7, 7], 62, .46, { y: -8 }); else if (el === 'wind') go('wind', [0, 1, 2, 3, 0, 1, 2, 3], 66, .5, { y: -14, a: .85, glow: .2 }); else if (el === 'water') ser === 49 ? go('liquid', [6, 6, 5], 52, .45, { rgb: '190,236,255' }) : go('liquid', [0, 1, 1, 2, 3], 64, .45, { y: -16, rgb: '150,222,255' }); else if (el === 'ink') { go('liquid', [4, 4, 4, 5], 56, .5, { rgb: '70,84,150', glow: 0 }); } else if (el === 'spore') go('magic', [7], 58, .5); else if (el === 'gold') go('magic', [1], 58, .42, { a: .85 }); else if (el === 'fire') go('fire', [0, 2, 4, 6], 40, .4, { y: -20 });
}
function artAura(i, x, y, r, dur) { if (fxAt('magic', 0)) FX.add(dur, (c, k) => { c.globalAlpha = Math.sin(Math.min(1, k * 1.05) * 3.14) * .72; artOne(c, 'magic', i, x, y - r * .86, r * (.92 + .1 * k), { base: .75, glow: .6 }); }); }
// 動きの知らせ：弱められた（青）、強まった（赤）、なおった（緑）
function artMove(e, x, y) { if (['heavy', 'glare', 'tired', 'gust'].includes(e.k)) artAura(5, MEPOS[0], MEPOS[1] + 4, 84 * MEPOS[2], .9); else if (['grow', 'quick', 'reflect', 'shift'].includes(e.k)) artAura(4, x, y + 78, 96, .9); else if (['repair', 'heal'].includes(e.k)) artAura(3, x, y + 66, 88, .9); }
function artShell(c, x, y, a, b, t, rgb = null) { const z = 1 + (CALM ? 0 : Math.sin(t * 5) * .015); c.save(); c.globalAlpha *= .8; const ok = artOne(c, 'magic', 0, x, y, a * 1.42 * z, { sy: b / a, base: .6, glow: .3, rgb }); c.restore(); return ok; }
// 必殺の帯。色の近いものを選ぶ
const cutRow = hex => { const [r, g, b] = hexRgb(hex).split(',').map(Number); return r > b * 1.5 && g < r * .62 ? 0 : r > b * 1.25 ? 3 : b > 185 && g > 150 ? 2 : 1; };
function artCut(c, col, hh, t, d) { const im = fxAt('cutin', 0)?.[0]; if (!im) return; const row = cutRow(col), h = hh * 2.9, w = h * im.width / (im.height / 4), o = CALM ? 0 : t * 2300 % w; c.save(); c.scale(-d, 1); add(c, () => { c.globalAlpha *= .95; for (let x = -W - w + o; x < W; x += w) c.drawImage(im, 0, row * im.height / 4, im.width, im.height / 4, x, -h / 2, w + .5, h); }); c.restore(); }
