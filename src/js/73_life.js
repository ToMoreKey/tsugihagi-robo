// 景色と、いきいきした反応。強さには関わらない
// ---- 光と影。戦う場所の光の色を、ロボとザコに映す。[色, 濃さ, ふちに当たる光の色]。絵は 28_art.js の tinted に「^場所」で渡す
const LIGHT = { 1: ['#ffd9a0', .3, '#ffe9b8'], 2: ['#ff9f78', .42, '#ffcf8f'], 3: ['#b4dc98', .36, '#f4ffc0'], 4: ['#7f98d0', .46, '#d2e6ff'], 5: ['#b39ce0', .36, '#ffd6f0'], 6: ['#74c0de', .42, '#d0fbff'], 7: ['#bcdcfa', .32, '#ffffff'], 8: ['#c4d8f6', .34, '#ffffff'], 9: ['#7fb0ea', .42, '#d4f0ff'], 10: ['#7f9fe0', .44, '#a8ffdc'], 11: ['#f0b070', .44, '#ffdc9a'], 12: ['#b48ce4', .4, '#ffd0ff'], 13: ['#ff8450', .46, '#ffcf70'], 14: ['#d4a4f0', .36, '#fff0ff'], 15: ['#a8d4c8', .34, '#c4fff2'], 16: ['#f4f0c8', .22, '#ffffff'], 17: ['#ffb4b0', .36, '#fff0c8'], 18: ['#f0c080', .4, '#ffe8b0'], 19: ['#ffd070', .4, '#fff6c0'], 20: ['#f4dcb0', .34, '#fff6dc'], 21: ['#aab4ea', .42, '#ffffff'], 22: ['#a4b2d2', .4, '#e8f0ff'], 23: ['#b4e4b0', .34, '#f8ffd8'], 24: ['#8f88e0', .46, '#e0d8ff'], 25: ['#c4acec', .4, '#fff0ff'] };
const lightKey = () => B && screen === 'battle' && !S.opt.light && LIGHT[scn()] ? scn() : 0, lit = col => { const k = lightKey(); return k ? (col || '') + '^' + k : col; };
function relight(g, im, id, key) {
  const [col, a, rim] = LIGHT[key], w = im.width, h = im.height, A = ART[id], u = A ? w / (A[5] ? A[5] + (A[8] || 0) : 1) / A[3] : 1, cv = document.createElement('canvas'); cv.width = w; cv.height = h; const c = cv.getContext('2d'), q = g.createLinearGradient(0, 0, 0, h);
  q.addColorStop(0, '#ffffff'); q.addColorStop(.3, col); q.addColorStop(1, col); g.globalCompositeOperation = 'multiply'; g.globalAlpha = /^(head|hair|look)/.test(id) ? a * .7 : a; g.fillStyle = q; g.fillRect(0, 0, w, h);
  c.fillStyle = rim; c.fillRect(0, 0, w, h); c.globalCompositeOperation = 'destination-in'; c.drawImage(im, 0, 0); c.globalCompositeOperation = 'destination-out'; c.drawImage(im, -u * .5, u * 1.1); g.globalCompositeOperation = 'screen'; g.globalAlpha = .5; g.drawImage(cv, 0, 0);
  g.globalAlpha = 1; g.globalCompositeOperation = 'destination-in'; g.drawImage(im, 0, 0); g.globalCompositeOperation = 'source-over';
}
// ---- ザコの気持ち。shock＝仲間がやられた直後 angry＝仲間がやられたあと scared＝残り30%以下
function mobMood(i, t) { const f = B.foes[i], v = V.foes[i]; if (!f || f.hp.body <= 0 || f.boss) return ''; if (v.shock && t - v.shock < .7) return 'shock'; if (f.hp.body <= f.max.body * .3) return 'scared'; return V.fell && !f.mid ? 'angry' : ''; }
function mobFell(i) { V.fell = (V.fell || 0) + 1; B.foes.forEach((f, j) => { if (j !== i && f.hp.body > 0 && V.foes[j]) V.foes[j].shock = V.t; }); }
// 気持ちに合わせた姿勢。攻撃やよける動きの間は、そちらを優先する
function moodPose(m, t, i) {
  if (CALM || !m) return null; if (m === 'shock') { const k = Math.abs(Math.sin(t * 13 + i)); return { y: -k * 10, x: 3 }; } if (m === 'scared') return { x: 5 + Math.sin(t * 34 + i) * 1.6, lean: .1 + Math.sin(t * 30) * .02 }; return { lean: -.09 + Math.sin(t * 9 + i) * .03, y: -Math.abs(Math.sin(t * 7 + i)) * 3 };
}
function moodMark(c, m, x, y, k, t) {
  if (!m) return; const top = y - 60 * k; c.save(); c.textAlign = 'center'; c.lineJoin = 'round';
  if (m === 'shock') { c.font = `900 ${Math.round(24 * k)}px ${FONT}`; c.strokeStyle = INK; c.lineWidth = 5; c.strokeText('！', x + 20 * k, top); c.fillStyle = '#ffe27a'; c.fillText('！', x + 20 * k, top); }
  else if (m === 'scared') for (let i = 0; i < 2; i++) { const u = CALM ? .4 : (t * .9 + i * .5) % 1, dx = x + (i ? 24 : -26) * k, dy = top + 14 * k + u * 20 * k; c.globalAlpha = 1 - u * .8; c.fillStyle = '#9fe0ff'; c.strokeStyle = INK; c.lineWidth = 1.6; c.beginPath(); c.moveTo(dx, dy - 7 * k); c.quadraticCurveTo(dx + 5 * k, dy + 1, dx, dy + 4 * k); c.quadraticCurveTo(dx - 5 * k, dy + 1, dx, dy - 7 * k); c.stroke(); c.fill(); }
  else { const s = (CALM ? 1 : 1 + Math.sin(t * 8) * .12) * 8 * k; c.translate(x + 24 * k, top + 6 * k); c.strokeStyle = '#ff5a4a'; c.lineWidth = 3 * k; c.lineCap = 'round'; for (let i = 0; i < 4; i++) { c.rotate(Math.PI / 2); c.beginPath(); c.moveTo(s * .3, s); c.quadraticCurveTo(s * .3, s * .3, s, s * .3); c.stroke(); } }
  c.restore();
}
// ---- ルルのひとこと。戦闘中に、大事な場面だけ顔を出す（1つの場面につき、1戦に1回。案内が出ている間は出さない）
const LULU_SAY = { pinch: ['s', 'あぶない！ ガードです！'], broke: ['j', 'やった！ 壊しました！'], just: ['j', 'ばっちりのガードです！'], rage: ['s', 'おこっちゃいました！'], win: ['j', 'すごい！ かちました！'], sp: ['n', '必殺技、いけますよ！'] };
function luluCall(k) {
  if (DR || !V || !B || CO || lastRun.shade) return; V.lu = V.lu || {}; if (V.lu[k]) return; if (k !== 'win' && k !== 'pinch' && (V.rt || 0) - (V.luAt ?? -9) < 6) return; V.lu[k] = 1; V.luAt = V.rt || 0; const d = $('lusay'), [f, t] = LULU_SAY[k]; d.innerHTML = ''; const im = el('img'); im.src = luluSrc(f); im.alt = 'ルル'; d.append(im, el('span', '', t)); d.hidden = false; d.classList.remove('in'); void d.offsetWidth; d.classList.add('in'); clearTimeout(d.t); d.t = setTimeout(() => { d.hidden = true; }, 1900 * (brisk() < 1 ? .7 : 1));
}
// ---- ホームの景色。窓の外は、いちばん新しくクリアしたステージ。時間と季節で変わる。部屋は bg_home_day・evening・night の絵
const dayPart = (h = new Date().getHours()) => h >= 5 && h < 16 ? 'day' : h >= 16 && h < 19 ? 'evening' : 'night', seasonOf = (m = new Date().getMonth()) => m < 2 || m > 10 ? 'snow' : m < 5 ? 'petal' : m < 8 ? 'mote' : 'leaf';
const SKY = { day: ['rgba(255,250,225,0)', 'rgba(255,246,214,.2)', .16], evening: ['rgba(255,130,70,.42)', 'rgba(255,190,110,.24)', .22], night: ['rgba(16,26,74,.74)', 'rgba(130,160,255,.12)', .1] };
const homeX = () => { const w = W < 840 ? W - 394 : W - 436; return tall ? W / 2 + 36 : w / 2 + 22; }, homeRoom = () => IMG['bg_home_' + dayPart()] || null;   // ロボの立つ位置と、工房の絵
function homeWin() { const n = !!ART.bg_home_day; return tall ? { x: n ? homeX() - 150 : 26, y: 78, w: n ? 288 : W - 52, h: Math.max(110, (H - 306) * .5) } : n ? { x: homeX() - 98, y: 74, w: 196, h: 118 } : { x: 34, y: 78, w: (W < 840 ? W - 394 : W - 436) - 66, h: 132 }; }
// 工房の部屋。まん中の台に、ロボが乗る。横が足りない所は、裏返した絵でつなぐ
function drawRoom(c, im, fl) { const hh = Math.max(fl / .775, (H - fl) / .225 * (tall ? 0 : 1)), w = hh * im.width / im.height, x = homeX() - w / 2, y = fl - hh * .775; c.drawImage(im, x, y, w, hh); if (x + w < W) { c.save(); c.translate(x + w * 2 - 1, y); c.scale(-1, 1); c.drawImage(im, 0, 0, w, hh); c.restore(); } if (y + hh < H) c.drawImage(im, 0, im.height - 4, im.width, 3, x, y + hh - 1, w, H - y - hh + 1); }
function drawHomeBg() {
  const cv = $('hbg'), p = dayPart(), art = 'bg_home_' + p, c = fitCanvas(cv, W, H); cv.dataset.part = p; cv.dataset.season = seasonOf(); const room = homeRoom(); $('home').classList.toggle('room', !!room); if (ART[art] && !room) onArt(art, () => { if (screen === 'home') drawHomeBg(); });
  const r = homeWin(), st = Math.max(1, Math.min(LAST_STAGE, S.cleared || 1)), im = IMG['bg_' + st], [a, b, beam] = SKY[p], fl = tall ? H - 306 - SAY : 296; if (!im) onArt('bg_' + st, () => { if (screen === 'home') drawHomeBg(); });
  if (room) drawRoom(c, room, fl); c.save(); c.beginPath(); c.roundRect(r.x, r.y, r.w, r.h, 12); c.clip(); if (im) { const k = Math.max(r.w / im.width, r.h / (im.height * .82)); c.drawImage(im, r.x + (r.w - im.width * k) / 2, r.y - im.height * k * .02, im.width * k, im.height * k); } else { c.fillStyle = '#3a6480'; c.fillRect(r.x, r.y, r.w, r.h); }
  if (p === 'night') { c.globalCompositeOperation = 'multiply'; c.fillStyle = '#4a5aa8'; c.fillRect(r.x, r.y, r.w, r.h); c.globalCompositeOperation = 'source-over'; } c.fillStyle = a; c.globalAlpha = p === 'night' ? .55 : 1; c.fillRect(r.x, r.y, r.w, r.h); c.globalAlpha = 1;
  if (p === 'night') { for (let i = 0; i < 34; i++) cc(c, r.x + nHash(i, 1) * r.w, r.y + nHash(i, 2) * r.h * .5, .7 + nHash(i, 3) * 1.1, `rgba(255,250,220,${.4 + nHash(i, 4) * .6})`, null); cc(c, r.x + r.w * .84, r.y + 26, 12, '#fff3c4', null); cc(c, r.x + r.w * .84 - 5, r.y + 23, 10, '#3a4688', null); } c.restore();
  c.strokeStyle = '#1a2832'; c.lineWidth = 12; c.beginPath(); c.roundRect(r.x, r.y, r.w, r.h, 12); c.stroke(); c.strokeStyle = '#5d4632'; c.lineWidth = 7; c.stroke(); c.lineWidth = 5; c.beginPath(); for (let i = 1; i < 3; i++) { c.moveTo(r.x + r.w * i / 3, r.y); c.lineTo(r.x + r.w * i / 3, r.y + r.h); } c.moveTo(r.x, r.y + r.h * .42); c.lineTo(r.x + r.w, r.y + r.h * .42); c.stroke(); rr(c, r.x - 10, r.y + r.h - 1, r.w + 20, 10, 3, '#6d5238', INK, 2.5);
  c.fillStyle = b; c.beginPath(); c.moveTo(r.x + 8, r.y + r.h); c.lineTo(r.x + r.w - 8, r.y + r.h); c.lineTo(r.x + r.w + 46, fl + 70); c.lineTo(r.x + 46, fl + 70); c.fill(); $('hbay').firstElementChild.style.opacity = p === 'day' ? .45 : p === 'evening' ? .7 : 1;
}
// 窓の外を舞う物。ロボのうしろに描く。c は hcv（左上がホームの左上と同じ）
function homeAir(c) {
  if (CALM || S.opt.light) return; const r = homeWin(), k = seasonOf(), t = idleT; c.save(); c.beginPath(); c.roundRect(r.x + 5, r.y + 5, r.w - 10, r.h - 10, 8); c.clip();
  for (let i = 0; i < 16; i++) { const sp = k === 'snow' ? 18 : k === 'mote' ? -8 : 24, y = r.y + ((nHash(i, 1) * r.h + t * sp * (.7 + nHash(i, 2) * .7)) % r.h + r.h) % r.h, x = r.x + ((nHash(i, 3) * r.w + t * (k === 'leaf' ? 22 : 8) + Math.sin(t * 1.3 + i) * 12) % r.w + r.w) % r.w; if (k === 'snow') cc(c, x, y, 1.4 + nHash(i, 4) * 1.8, 'rgba(255,255,255,.9)', null); else if (k === 'mote') cc(c, x, y, 1.2 + nHash(i, 4), `rgba(255,244,180,${.4 + .4 * Math.sin(t * 2 + i)})`, null); else { c.save(); c.translate(x, y); c.rotate(t * 1.4 + i); c.fillStyle = k === 'petal' ? '#ffc4d8' : ['#e08a3a', '#c8542a', '#e0b23a'][i % 3]; c.beginPath(); c.ellipse(0, 0, 4, 2.2, 0, 0, 7); c.fill(); c.restore(); } } c.restore();
}
