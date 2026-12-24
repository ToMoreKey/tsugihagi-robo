// 街の建物の下絵。原点は地面の中央。look は 1〜3（Lv1・Lv3・Lv5 で姿が変わる）
//   ふだんは tools/art/ai_scene.py が作った assets/town/ の絵を使う。これは、絵が読めなかったときの代わり
const LOOKS = 3, lookOf = lv => lv >= 5 ? 3 : lv >= 3 ? 2 : lv >= 1 ? 1 : 0;
function gear(c, x, y, r, f, n = 8, hole = '#22303c') { const p = []; for (let i = 0; i < n * 4; i++) { const a = i / (n * 4) * Math.PI * 2, q = i % 4 < 2 ? r : r * .76; p.push([x + Math.cos(a) * q, y + Math.sin(a) * q]); } pg(c, p, f); cc(c, x, y, r * .34, hole, INK, 2.5); }
function win(c, x, y, w, h, on = '#ffe27a') { rr(c, x, y, w, h, 3, on, INK, 2.5); c.strokeStyle = INK; c.lineWidth = 2; c.beginPath(); c.moveTo(x + w / 2, y); c.lineTo(x + w / 2, y + h); c.stroke(); }
function door(c, x, w, h, f) { c.beginPath(); c.moveTo(x - w / 2, 0); c.lineTo(x - w / 2, -h + w / 2); c.arc(x, -h + w / 2, w / 2, Math.PI, 0); c.lineTo(x + w / 2, 0); c.closePath(); c.fillStyle = f; c.fill(); c.strokeStyle = INK; c.lineWidth = 3; c.stroke(); cc(c, x + w * .26, -h * .4, 1.8, '#ffe27a', INK, 1); }
const roof = (c, x, y, w, h, f) => pg(c, [[x - w / 2 - 6, y], [x - w / 2 + 8, y - h], [x + w / 2 - 8, y - h], [x + w / 2 + 6, y]], f);
function stack(c, x, y, w, h, f, band) { rr(c, x - w / 2, y - h, w, h, 2, f); rr(c, x - w / 2 - 2, y - h - 5, w + 4, 8, 3, band); rr(c, x - w / 2, y - h * .5, w, 6, 0, band, INK, 2); }
function screw(c, x, y, k, f = '#c8d0d6') { rr(c, x - 5 * k, y - 26 * k, 10 * k, 24 * k, 2, f); for (let i = 0; i < 4; i++) { c.strokeStyle = INK; c.lineWidth = 2; c.beginPath(); c.moveTo(x - 5 * k, y - (5 + i * 5) * k); c.lineTo(x + 5 * k, y - (8 + i * 5) * k); c.stroke(); } rr(c, x - 11 * k, y - 36 * k, 22 * k, 11 * k, 4 * k, f); rr(c, x - 7 * k, y - 32 * k, 14 * k, 3 * k, 1, '#555d66', null); }
function flag(c, x, y, h, f) { c.strokeStyle = INK; c.lineWidth = 3; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - h); c.stroke(); pg(c, [[x, y - h], [x + 20, y - h + 6], [x, y - h + 13]], f, INK, 2.5); }
const TOWN_ART = {
  // 調整工房：青いトタン屋根と歯車の看板
  craft(c, L) {
    if (L > 1) stack(c, 38, -50, 13, 34, '#b56a4a', '#d3dbe0');
    if (L > 2) { rr(c, -34, -96, 62, 40, 4, '#e8c9a0'); roof(c, -3, -94, 62, 20, '#5fb0dc'); win(c, -25, -86, 17, 17); win(c, 4, -86, 17, 17); }
    const w = L > 1 ? 104 : 84; rr(c, -w / 2, -48, w, 48, 4, '#e8c9a0'); rr(c, -w / 2, -12, w, 12, 2, '#b56a4a'); roof(c, 0, -46, w, L > 2 ? 14 : 24, '#5fb0dc');
    for (let i = -2; i < 3; i++) { c.strokeStyle = '#2f6f9e'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(i * w * .19, -48); c.lineTo(i * w * .165, L > 2 ? -57 : -67); c.stroke(); }
    door(c, -w * .24, 24, 34, '#2f6f9e'); win(c, w * .04, -36, 28, 18); if (L > 1) win(c, w * .04 + 32, -36, 14, 18);
    gear(c, L > 1 ? -30 : -24, L > 2 ? -120 : L > 1 ? -76 : -74, L > 2 ? 19 : L > 1 ? 16 : 13, '#f2c62e', 8);
  },
  // 解体場：磁石のクレーンと、くず鉄の山
  scrap(c, L) {
    const h = [0, 62, 88, 116][L]; rr(c, 14, -h, 12, h, 2, '#f28c28'); for (let y = -h + 14; y < -10; y += 18) { c.strokeStyle = INK; c.lineWidth = 2; c.beginPath(); c.moveTo(14, y); c.lineTo(26, y + 12); c.stroke(); }
    pg(c, [[34, -h - 2], [34, -h - 12], [-44, -h - 16], [-48, -h - 8]], '#f28c28'); rr(c, 10, -h - 20, 24, 22, 4, '#ffc774'); win(c, 14, -h - 15, 14, 10, '#59d3ff'); rr(c, 32, -h - 14, 16, 18, 2, '#6b7584');
    c.strokeStyle = INK; c.lineWidth = 2.5; c.beginPath(); c.moveTo(-40, -h - 8); c.lineTo(-40, -h + 14); c.stroke(); rr(c, -54, -h + 13, 28, 12, 3, '#d6433c'); rr(c, -54, -h + 22, 28, 5, 1, '#d3dbe0', INK, 2);
    if (L > 1) { rr(c, -47, -h + 27, 14, 12, 2, '#9aa3ab'); }
    const s = L > 1 ? 1.15 : .9; pg(c, [[-56 * s, 0], [-46 * s, -20 * s], [-34 * s, -17 * s], [-26 * s, -32 * s], [-10 * s, -24 * s], [-2 * s, -12 * s], [6 * s, 0]], '#8c7a66'); rr(c, -44 * s, -14 * s, 16 * s, 12 * s, 2, '#9aa3ab'); gear(c, -16 * s, -12 * s, 10 * s, '#c88a4a', 7); cc(c, -30 * s, -22 * s, 6 * s, '#d6433c');
    if (L > 2) { rr(c, 28, -44, 32, 44, 3, '#a94f12'); roof(c, 44, -42, 32, 12, '#6b7584'); win(c, 35, -36, 18, 12); }
    rr(c, 6, -14, 46, 14, 3, '#f2c62e'); for (let i = 0; i < 4; i++) pg(c, [[10 + i * 11, 0], [16 + i * 11, 0], [20 + i * 11, -14], [14 + i * 11, -14]], INK, null);
  },
  // ネジ工場：のこぎり屋根と、大きなネジ
  mill(c, L) {
    const n = L + 1, w = 26; if (L > 1) stack(c, 44, -44, 14, L > 2 ? 62 : 44, '#d6433c', '#ffffff'); if (L > 2) stack(c, 26, -44, 12, 48, '#d6433c', '#ffffff');
    const x0 = -n * w / 2 - 4; for (let i = 0; i < n; i++) pg(c, [[x0 + i * w, -42], [x0 + i * w, -66], [x0 + (i + 1) * w, -42]], '#8fd0ee');
    rr(c, x0 - 2, -44, n * w + 14, 44, 4, '#7fae8e'); rr(c, x0 - 2, -10, n * w + 14, 10, 2, '#4d7a5e'); rr(c, x0 + 6, -28, 24, 28, 2, '#3b4d59'); for (let i = 0; i < 3; i++) { c.strokeStyle = '#8b949a'; c.lineWidth = 2; c.beginPath(); c.moveTo(x0 + 9, -22 + i * 7); c.lineTo(x0 + 27, -22 + i * 7); c.stroke(); }
    for (let i = 1; i < n; i++) win(c, x0 + 10 + i * w, -34, 15, 13); screw(c, L > 1 ? -44 : 34, 0, L > 2 ? 1.25 : L > 1 ? 1.05 : .8); if (L > 2) { screw(c, x0 + 26, -56, 1.35, '#f2c62e'); }
  },
  // 部品屋：しましまの日よけと、ロボの頭の看板
  shop(c, L) {
    const w = L > 1 ? 104 : 82; if (L > 2) { rr(c, -44, -98, 88, 48, 4, '#ffe9c4'); for (const x of [-34, -9, 16]) win(c, x, -88, 18, 20); rr(c, -48, -102, 96, 9, 3, '#7d2028'); }
    rr(c, -w / 2, -56, w, 56, 4, '#ffe9c4'); if (L < 3) rr(c, -w / 2 - 4, -62, w + 8, 10, 3, '#7d2028');
    const m = L > 1 ? 8 : 6, k = (w + 10) / m; for (let i = 0; i < m; i++) { const x = -w / 2 - 5 + i * k; c.beginPath(); c.moveTo(x, -48); c.lineTo(x + k, -48); c.lineTo(x + k, -34); c.arc(x + k / 2, -34, k / 2, 0, Math.PI); c.closePath(); c.fillStyle = i % 2 ? '#ffffff' : '#d6433c'; c.fill(); c.strokeStyle = INK; c.lineWidth = 2.5; c.stroke(); }
    rr(c, -w / 2 + 6, -25, w * .5, 20, 3, '#8fd0ee'); gear(c, -w / 2 + 18, -14, 6, '#f28c28', 6); screw(c, -w / 2 + 34, -6, .42); door(c, w * .28, 22, 26, '#7d2028');
    const y = L > 2 ? -104 : -62; rr(c, -6, y - 4, 12, 6, 1, '#9aa3ab'); rr(c, -20, y - 32, 40, 29, 10, '#5fb0dc'); rr(c, -13, y - 23, 28, 12, 6, '#22303c'); cc(c, -4, y - 17, 3, '#fff3b0', null); cc(c, 7, y - 17, 3, '#fff3b0', null); c.strokeStyle = INK; c.lineWidth = 3; c.beginPath(); c.moveTo(-6, y - 32); c.lineTo(-9, y - 40); c.stroke(); cc(c, -9, y - 42, 4, '#ff6b57');
    if (L > 1) { rr(c, w / 2 + 2, -14, 14, 14, 2, '#c88a4a'); }
  },
  // クセ研究所：丸い天文台と、光る試験管
  lab(c, L) {
    if (L > 1) { rr(c, 14, -[0, 0, 44, 70][L], 40, [0, 0, 44, 70][L], 4, '#d9d2ea'); rr(c, 11, -[0, 0, 48, 74][L], 46, 8, 3, '#6a4fa3'); for (let i = 0; i < (L > 2 ? 2 : 1); i++) win(c, 23, -35 - i * 25, 22, 14, '#59e0ff'); }
    const x = L > 1 ? -16 : 0, r = [0, 30, 33, 38][L], h = [0, 26, 34, 46][L]; c.beginPath(); c.arc(x, -h, r, Math.PI, 0); c.closePath(); c.fillStyle = '#8f78c9'; c.fill(); c.strokeStyle = INK; c.lineWidth = 3; c.stroke(); pg(c, [[x + 2, -h - r * .3], [x + 14, -h - r * .3], [x + 24, -h - r * 1.22], [x + 15, -h - r * 1.32]], '#c3ccd2'); cc(c, x + 20, -h - r * 1.26, 5.5, '#59e0ff', INK, 2.5);
    rr(c, x - r - 3, -h, r * 2 + 6, h, 4, '#eef1f7'); rr(c, x - r - 5, -h - 4, r * 2 + 10, 8, 3, '#6a4fa3'); door(c, x + r * .42, 20, Math.min(h - 5, 27), '#6a4fa3'); cc(c, x - r * .42, -h * .48, 8, '#59e0ff');
    const fx = L > 1 ? 58 : -44, k = L > 2 ? 1.25 : 1; pg(c, [[fx - 5 * k, -30 * k], [fx + 5 * k, -30 * k], [fx + 5 * k, -18 * k], [fx + 13 * k, 0], [fx - 13 * k, 0], [fx - 5 * k, -18 * k]], '#dffaff'); pg(c, [[fx - 7 * k, -12 * k], [fx + 7 * k, -12 * k], [fx + 11 * k, -3 * k], [fx - 11 * k, -3 * k]], '#ff5f94', null); rr(c, fx - 7 * k, -34 * k, 14 * k, 6 * k, 2, '#c88a4a', INK, 2.5);
    if (L > 2) { c.strokeStyle = INK; c.lineWidth = 3; c.beginPath(); c.moveTo(34, -74); c.lineTo(34, -92); c.stroke(); c.beginPath(); c.arc(34, -98, 13, .2, 2.94); c.closePath(); c.fillStyle = '#d3dbe0'; c.fill(); c.stroke(); cc(c, 34, -106, 3.5, '#ff5a3c', INK, 2); }
  },
  // 塔の案内所：時計台
  gate(c, L) {
    const h = [0, 62, 86, 106][L], w = [0, 38, 42, 46][L]; if (L > 1) { rr(c, -52, -36, 34, 36, 3, '#d3dade'); roof(c, -35, -34, 34, 13, '#2f4488'); win(c, -45, -27, 18, 13); } if (L > 2) { rr(c, 18, -42, 36, 42, 3, '#d3dade'); roof(c, 36, -40, 36, 14, '#2f4488'); win(c, 27, -32, 18, 15); }
    rr(c, -w / 2, -h, w, h, 3, '#fff2d0'); for (let y = -h + 40; y < -34; y += 24) win(c, -7, y, 14, 14); pg(c, [[-w / 2 - 7, -h + 2], [0, -h - 28], [w / 2 + 7, -h + 2]], '#2f4488'); cc(c, 0, -h + 18, 12, '#ffffff'); c.strokeStyle = INK; c.lineWidth = 2.5; c.beginPath(); c.moveTo(0, -h + 10); c.lineTo(0, -h + 18); c.lineTo(6, -h + 21); c.stroke();
    door(c, 0, 20, 27, '#2f4488'); flag(c, 0, -h - 26, 22, '#d6433c'); if (L < 2) { rr(c, 26, -30, 22, 14, 2, '#ffc774'); rr(c, 35, -16, 5, 16, 1, '#a94f12', INK, 2); pg(c, [[30, -25], [39, -25], [39, -28], [45, -23], [39, -18], [39, -21], [30, -21]], '#d6433c', null); }
  },
  // 空き地
  lot(c) { for (const x of [-46, -16, 14, 44]) { rr(c, x - 3, -24, 6, 24, 1, '#c88a4a', INK, 2.5); } rr(c, -52, -20, 104, 5, 1, '#c88a4a', INK, 2.5); rr(c, -18, -46, 36, 22, 3, '#ffe9c4'); rr(c, -3, -26, 6, 26, 1, '#a94f12', INK, 2.5); c.strokeStyle = '#a94f12'; c.lineWidth = 4; c.beginPath(); c.moveTo(0, -42); c.lineTo(0, -28); c.moveTo(-7, -35); c.lineTo(7, -35); c.stroke(); pg(c, [[-50, 0], [-40, -9], [-28, -6], [-20, 0]], '#8c7a66', INK, 2.5); },
};
// 街の背景：朝の丘と、遠くの工場
function townBg(c) {
  const g = c.createLinearGradient(0, 0, 0, 330); g.addColorStop(0, '#8ecbe0'); g.addColorStop(.6, '#d9ecd6'); g.addColorStop(1, '#ffe9bd'); c.fillStyle = g; c.fillRect(0, -10, 1300, 400);
  cc(c, 960, 78, 34, '#fff6d6', null); for (const [x, y, s] of [[120, 60, 1], [380, 40, .8], [660, 74, 1.2], [1120, 48, .9]]) for (const [a, b, r] of [[-26, 4, 16], [0, -6, 24], [28, 3, 18], [50, 8, 11]]) cc(c, x + a * s, y + b * s, r * s, '#f4f7f0', null);
  const hill = (y, a, k, f, o) => { c.beginPath(); c.moveTo(-10, 400); for (let x = -10; x <= 1310; x += 10) c.lineTo(x, y + Math.sin(x * k + o) * a + Math.sin(x * k * 2.3 + o) * a * .4); c.lineTo(1310, 400); c.fillStyle = f; c.fill(); };
  hill(196, 18, .008, '#a9cdbf', 1); for (let i = 0; i < 26; i++) { const x = 20 + i * 50 + (i * 37 % 23), h = 18 + i * 29 % 34, w = 18 + i * 13 % 16; rr(c, x, 208 - h, w, h + 30, 1, i % 3 ? '#8fb3b4' : '#9bbfb6', null); if (i % 4 === 1) rr(c, x + w * .6, 192 - h, 5, 20, 1, '#8fb3b4', null); }
  hill(222, 10, .011, '#93bd86', 3); for (let i = 0; i < 30; i++) { const x = i * 44 + (i * 53 % 29), y = 226 + i * 17 % 9; rr(c, x - 2, y - 6, 4, 14, 1, '#7a6246', null); cc(c, x, y - 15, 11 + i % 3 * 2, i % 2 ? '#6fa368' : '#7db072', null); }
  hill(248, 5, .013, '#b7c98a', 5); c.fillStyle = '#c9b184'; c.fillRect(-10, 290, 1330, 110); c.fillStyle = '#b69a6c'; c.fillRect(-10, 290, 1330, 5); for (let i = 0; i < 60; i++) rr(c, i * 23 + i * 31 % 17, 304 + i * 41 % 62, 10 + i % 4 * 5, 4, 2, i % 2 ? '#d8c398' : '#bba073', null);
}
