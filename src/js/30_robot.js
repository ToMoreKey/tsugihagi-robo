// 5パーツの組み立てと描画（試作用の仮グラフィック）。右向きが基準。原点は胴体の中心、足元は y=GROUND
const GROUND = 72, INK = '#1a1d24';
const PAL = [
  { a: '#5fb0dc', d: '#2f6f9e', l: '#b5e2f5', m: '#d3dbe0', eye: '#fff3b0' },
  { a: '#f28c28', d: '#a94f12', l: '#ffc774', m: '#9aa3ab', eye: '#ff5a3c' },
  { a: '#d6433c', d: '#7d2028', l: '#ff9f90', m: '#c3ccd2', eye: '#ffe27a' },
  { a: '#5da34c', d: '#2b5a2c', l: '#bfe695', m: '#bcc4b2', eye: '#ffcf4a' },
  { a: '#f2c62e', d: '#7d5f12', l: '#fff2a6', m: '#6b7584', eye: '#59e0ff' },
  { a: '#eef1f7', d: '#2f4488', l: '#ffffff', m: '#a9b5cc', eye: '#ff5f94' },
  { a: '#2f8f96', d: '#1b4a66', l: '#a5e3da', m: '#cda85c', eye: '#d8ff7a' },
];
const ZAP = [[0, 0], [7, -11], [3, -11], [9, -22], [-3, -8], [2, -8], [-4, 0]]; // いなずまの形
const zap = (c, x, y, k, col = '#fff') => pg(c, ZAP.map(([a, b]) => [x + a * k, y + b * k]), col, INK, 2);
const JOINT = { head: [6, -32], armR: [-25, -14], armL: [31, -16], body: [0, 0], legs: [0, 28] };
const ZONE = { head: [6, -54], armR: [-22, 8], armL: [44, -4], body: [3, 0], legs: [0, 54] };
function rr(c, x, y, w, h, r, f, s = INK, lw = 3) { c.beginPath(); c.roundRect(x, y, w, h, r); c.fillStyle = f; c.fill(); if (s) { c.strokeStyle = s; c.lineWidth = lw; c.stroke(); } }
function cc(c, x, y, r, f, s = INK, lw = 3) { c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = f; c.fill(); if (s) { c.strokeStyle = s; c.lineWidth = lw; c.stroke(); } }
function pg(c, pts, f, s = INK, lw = 3) { c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.closePath(); c.fillStyle = f; c.fill(); if (s) { c.strokeStyle = s; c.lineWidth = lw; c.lineJoin = 'round'; c.stroke(); } }
const bolt = (c, x, y) => cc(c, x, y, 2.2, '#eef2f4', INK, 1.2);
const DRAW = {
  head: [(c, p) => {
    c.strokeStyle = INK; c.lineWidth = 3; c.beginPath(); c.moveTo(-6, -36); c.lineTo(-10, -48); c.stroke(); cc(c, -10, -50, 4.5, '#ff6b57');
    rr(c, -8, -8, 16, 10, 3, p.m); rr(c, -23, -38, 46, 32, 11, p.a); rr(c, -19, -35, 26, 6, 3, p.l, null);
    rr(c, -8, -28, 30, 14, 7, '#22303c'); cc(c, 3, -21, 3.6, p.eye, null); cc(c, 14, -21, 3.6, p.eye, null); bolt(c, -17, -20);
  }, (c, p) => {
    rr(c, -9, -8, 18, 10, 3, p.m); pg(c, [[-24, -8], [-26, -28], [-14, -40], [16, -40], [26, -26], [24, -8]], p.a);
    pg(c, [[-13, -36], [14, -36], [18, -31], [-18, -31]], p.l, null); rr(c, -4, -26, 29, 9, 3, '#22262c'); rr(c, 8, -24, 14, 5, 2, p.eye, null);
    rr(c, -8, -53, 18, 14, 4, p.m); c.beginPath(); c.arc(11, -46, 7, -1.57, 1.57); c.fillStyle = '#fff3b0'; c.fill(); c.strokeStyle = INK; c.lineWidth = 2.5; c.stroke(); bolt(c, -18, -16);
  }, (c, p, t) => { // 汽笛ヘッド：操舵室と煙突
    for (let i = 0; i < 2; i++) { const k = (t * .6 + i * .5) % 1; cc(c, -12 - k * 12, -56 - k * 14, 3 + k * 4, `rgba(255,255,255,${.55 * (1 - k)})`, null); }
    rr(c, -9, -8, 18, 10, 3, p.m); rr(c, -19, -53, 14, 18, 3, p.a); rr(c, -19, -47, 14, 6, 0, '#fff', INK, 2); rr(c, -22, -55, 20, 5, 2, p.d, INK, 2);
    rr(c, -24, -36, 48, 30, 6, '#f4f1e8'); rr(c, -28, -40, 56, 8, 4, p.a); rr(c, -6, -28, 28, 12, 4, '#22303c'); cc(c, 4, -22, 3.4, p.eye, null); cc(c, 15, -22, 3.4, p.eye, null); cc(c, -15, -21, 5, '#8fc9e6', INK, 2);
  }, (c, p) => { // ウッドアイ：切り株の頭、葉っぱのアンテナ
    rr(c, -9, -8, 18, 10, 3, p.m); c.strokeStyle = INK; c.lineWidth = 3; c.beginPath(); c.moveTo(-4, -38); c.quadraticCurveTo(-4, -50, 4, -54); c.stroke(); c.fillStyle = p.l; c.lineWidth = 2.5; c.beginPath(); c.ellipse(11, -56, 10, 5, -.4, 0, 7); c.fill(); c.stroke();
    pg(c, [[-23, -8], [-26, -38], [26, -38], [23, -8]], '#a8733f'); rr(c, -28, -43, 56, 9, 4, p.a); c.strokeStyle = '#7a4f28'; c.lineWidth = 2; for (const x of [-17, -9]) { c.beginPath(); c.moveTo(x, -31); c.lineTo(x + 1, -12); c.stroke(); }
    cc(c, 9, -22, 11, '#22303c'); cc(c, 11, -22, 6, p.eye, null); cc(c, 13, -24, 2, '#fff', null);
  }, (c, p, t) => { // コイルヘッド：両わきのコイルと放電
    rr(c, -9, -8, 18, 10, 3, p.m); rr(c, -22, -38, 44, 31, 7, p.a); rr(c, -12, -29, 32, 13, 4, '#22303c'); cc(c, 0, -22.5, 3.6, p.eye, null); cc(c, 12, -22.5, 3.6, p.eye, null);
    for (const x of [-15, 13]) { rr(c, x - 4, -56, 8, 18, 2, p.m); c.strokeStyle = '#d98a3a'; c.lineWidth = 3; for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(x - 6, -42 - i * 5); c.lineTo(x + 6, -44 - i * 5); c.stroke(); } cc(c, x, -58, 5, p.l); }
    if (Math.sin(t * 9) > .2) { c.strokeStyle = p.eye; c.lineWidth = 2.5; c.beginPath(); c.moveTo(-11, -58); c.lineTo(-4, -62 + Math.sin(t * 40) * 3); c.lineTo(2, -55); c.lineTo(9, -58); c.stroke(); }
  }, (c, p, t) => { // 管制ヘッド：宇宙ヘルメットとレーダー
    rr(c, -9, -8, 18, 10, 3, p.m); cc(c, 0, -24, 22, p.a); c.beginPath(); c.ellipse(6, -23, 15, 11, 0, 0, 7); c.fillStyle = p.d; c.fill(); c.strokeStyle = INK; c.lineWidth = 2.5; c.stroke(); cc(c, 3, -23, 3.2, p.eye, null); cc(c, 13, -23, 3.2, p.eye, null); rr(c, -26, -30, 8, 14, 3, '#e0484f', INK, 2.5);
    c.save(); c.translate(-3, -47); c.scale(Math.cos(t * 1.6) * .4 + .8, 1); c.beginPath(); c.arc(0, -8, 12, .3, 2.84); c.closePath(); c.fillStyle = p.m; c.fill(); c.strokeStyle = INK; c.lineWidth = 2.5; c.stroke(); cc(c, 0, -11, 2.5, '#e0484f', INK, 1.5); c.restore();
  }, (c, p, t) => { // ソナーヘッド：潜水ヘルメットと、丸いのぞき窓
    rr(c, -11, -8, 22, 10, 3, p.m); cc(c, 0, -25, 23, p.a); c.beginPath(); c.arc(0, -25, 18, 3.5, 5.2); c.strokeStyle = p.l; c.lineWidth = 4; c.stroke(); cc(c, 8, -23, 14, p.m); cc(c, 8, -23, 10, '#12303f', INK, 2); cc(c, 4.5, -23, 2.8, p.eye, null); cc(c, 11.5, -23, 2.8, p.eye, null); for (const [x, y] of [[-3, -31], [19, -31], [-3, -14], [19, -14]]) cc(c, x, y, 1.8, '#eef2f4', INK, 1);
    rr(c, -7, -56, 9, 13, 2, p.m, INK, 2.5); rr(c, -7, -61, 20, 9, 3, p.d); cc(c, 11, -56.5, 3, '#59d3ff', INK, 1.5); rr(c, -27, -32, 9, 15, 3, p.d, INK, 2.5); }],
  body: [(c, p) => {
    rr(c, -31, -32, 62, 62, 15, p.a); rr(c, -25, -28, 38, 8, 4, p.l, null); rr(c, -31, 14, 62, 16, 7, p.d);
    cc(c, 6, -2, 13, p.m); c.strokeStyle = INK; c.lineWidth = 2.5; c.beginPath(); c.moveTo(6, -2); c.lineTo(13, -9); c.stroke(); cc(c, 6, -2, 2.5, '#ff6b57', null); bolt(c, -22, -10); bolt(c, -22, 6);
  }, (c, p) => {
    pg(c, [[-34, -34], [36, -34], [40, -4], [28, 30], [-28, 30], [-38, -4]], p.a); pg(c, [[-29, -30], [31, -30], [33, -22], [-31, -22]], p.l, null);
    c.save(); c.beginPath(); c.rect(-30, 14, 60, 12); c.clip(); rr(c, -30, 14, 60, 12, 2, '#ffd34d', null); for (let i = -34; i < 34; i += 14) pg(c, [[i, 26], [i + 7, 26], [i + 15, 14], [i + 8, 14]], '#2a2320', null); c.restore();
    cc(c, 5, -5, 13, '#3a2a22'); cc(c, 5, -5, 8, '#ff6a3a', null); cc(c, 3, -8, 3, '#ffe0a8', null); bolt(c, -27, -14); bolt(c, 30, -14);
  }, (c, p) => { // コンテナボディ
    rr(c, -37, -33, 76, 63, 4, p.a); c.fillStyle = p.d; for (let i = 0; i < 6; i++) c.fillRect(-31 + i * 12, -28, 4, 53); rr(c, -37, -10, 76, 15, 0, '#f4f1e8', INK, 2.5);
    cc(c, 6, -2, 11, p.m); cc(c, 6, -2, 6, '#59d3ff', null); cc(c, 4, -4, 2, '#fff', null); rr(c, -37, -33, 76, 6, 3, p.l, INK, 2); for (const [x, y] of [[-32, 25], [34, 25], [-32, -22], [34, -22]]) bolt(c, x, y);
  }, (c, p, t) => { // エンジンボディ：むき出しのエンジン
    rr(c, -34, -33, 68, 63, 12, p.a); rr(c, -28, -29, 44, 7, 3.5, p.l, null); for (let i = 0; i < 4; i++) rr(c, -28, -15 + i * 9, 17, 6, 2, p.m, INK, 2); cc(c, 11, 1, 16, p.d); c.save(); c.translate(11, 1); c.rotate(t * 3); for (let i = 0; i < 4; i++) { c.rotate(1.57); rr(c, -2.5, -13, 5, 12, 2, p.m, INK, 1.5); } c.restore(); cc(c, 11, 1, 4, p.eye, INK, 2);
    rr(c, -40, -26, 9, 24, 3, p.m); bolt(c, 26, 22); bolt(c, -26, 24);
  }, (c, p, t) => { // ダイナモコア：巻き線と発光
    rr(c, -35, -33, 70, 63, 9, p.m); rr(c, -29, -27, 58, 51, 6, p.a); c.strokeStyle = '#c9722e'; c.lineWidth = 4; for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(-28, -18 + i * 12); c.lineTo(-13, -18 + i * 12); c.stroke(); }
    cc(c, 9, -2, 17, '#22303c'); cc(c, 9, -2, 12, `rgba(89,224,255,${.55 + .35 * Math.sin(t * 5)})`, null); zap(c, 6, 9, 1, '#fff6b8'); bolt(c, -29, -28); bolt(c, 30, -28); bolt(c, 30, 25);
  }, (c, p, t) => { // ロケットコア：機体と噴射口
    pg(c, [[-30, -33], [30, -33], [38, 0], [30, 30], [-30, 30], [-38, 0]], p.a); pg(c, [[-34, 14], [35, 14], [30, 30], [-30, 30]], p.d, INK, 2.5); rr(c, -24, -28, 40, 6, 3, '#fff', null); cc(c, 6, -5, 14, p.m); cc(c, 6, -5, 9, '#3c6fd1', null); cc(c, 3, -8, 3, '#dff0ff', null); pg(c, [[-35, -10], [-52, 12], [-34, 12]], '#e0484f'); pg(c, [[-24, -20], [-19, -9], [-29, -9]], '#e0484f', null); bolt(c, 27, -22);
  }, (c, p, t) => { // せんすいボディ：丸い船体と、大きな窓とバルブ
    c.beginPath(); c.ellipse(2, -2, 38, 33, 0, 0, 7); c.fillStyle = p.a; c.fill(); c.strokeStyle = INK; c.lineWidth = 3; c.stroke(); c.save(); c.beginPath(); c.ellipse(2, -2, 36.5, 31.5, 0, 0, 7); c.clip(); c.fillStyle = p.d; c.fillRect(-40, 13, 84, 24); c.fillStyle = p.l; c.beginPath(); c.ellipse(-8, -22, 20, 5, -.2, 0, 7); c.fill(); c.restore(); c.strokeStyle = INK; c.lineWidth = 2.5; c.beginPath(); c.moveTo(-32, 13); c.lineTo(36, 13); c.stroke();
    cc(c, 8, -4, 16, p.m); cc(c, 8, -4, 11, '#1d5f86', INK, 2.5); cc(c, 4, -8, 3.5, '#dff6ff', null); cc(c, 11, 0, 2, '#9fd8ee', null); for (let i = 0; i < 6; i++) cc(c, 8 + Math.cos(i * 1.047 + .5) * 13.4, -4 + Math.sin(i * 1.047 + .5) * 13.4, 1.6, '#eef2f4', INK, 1); cc(c, -25, 2, 7, '#d6433c'); cc(c, -25, 2, 2.4, p.m, INK, 1.5); }],
  armR: [(c, p) => { rr(c, -7, 0, 14, 26, 6, p.m); rr(c, -9, 14, 22, 15, 6, p.d); cc(c, 17, 28, 12, p.l); c.strokeStyle = INK; c.lineWidth = 2; c.beginPath(); c.moveTo(17, 23); c.lineTo(27, 23); c.moveTo(17, 29); c.lineTo(28, 29); c.stroke(); cc(c, 0, 0, 12, p.a); bolt(c, 0, 0); },
    (c, p, t) => { rr(c, -8, 0, 16, 26, 5, p.m); rr(c, -11, 12, 28, 24, 6, p.d); pg(c, [[17, 9], [58, 24], [17, 39]], '#c8d0d6');
      c.save(); c.beginPath(); c.moveTo(17, 9); c.lineTo(58, 24); c.lineTo(17, 39); c.clip(); c.strokeStyle = '#6d7880'; c.lineWidth = 3.5; const o = (t * 26) % 11; for (let i = -1; i < 5; i++) { c.beginPath(); c.moveTo(16 + i * 11 + o, 42); c.lineTo(25 + i * 11 + o, 6); c.stroke(); } c.restore(); cc(c, 0, 0, 14, p.a); bolt(c, 0, 0); },
    (c, p, t) => { // クレーンフック：腕の先からワイヤーとフック
      const sw = Math.sin(t * 2.2) * 3; rr(c, -8, 0, 16, 20, 5, p.m); pg(c, [[-9, 10], [2, 4], [52, -14], [55, -6], [4, 24], [-9, 26]], p.a); c.strokeStyle = p.d; c.lineWidth = 2.5; c.beginPath(); c.moveTo(6, 19); c.lineTo(18, 1); c.lineTo(28, 10); c.lineTo(36, -6); c.lineTo(43, 0); c.stroke();
      c.strokeStyle = INK; c.lineWidth = 2.5; c.beginPath(); c.moveTo(51, -8); c.lineTo(50 + sw, 18); c.stroke(); rr(c, 43 + sw, 16, 14, 10, 3, '#ffd34d', INK, 2.5);
      for (const [w, k] of [[INK, 9], ['#c8d0d6', 4.5]]) { c.strokeStyle = w; c.lineWidth = k; c.lineCap = 'round'; c.beginPath(); c.moveTo(50 + sw, 28); c.lineTo(50 + sw, 33); c.arc(45 + sw, 38, 8, -.6, 2.9); c.stroke(); } c.lineCap = 'butt'; cc(c, 51, -9, 5, p.m, INK, 2.5); cc(c, 0, 0, 14, p.d); bolt(c, 0, 0); },
    (c, p, t) => { // チェーンソー
      rr(c, -8, 0, 16, 24, 5, p.m); rr(c, -11, 11, 30, 24, 6, p.a); rr(c, 16, 15, 46, 15, 7, '#d3dade'); c.fillStyle = INK; const o = (t * 30) % 8; for (let i = 0; i < 6; i++) { pg(c, [[18 + i * 7 + o * .8, 15], [22 + i * 7 + o * .8, 9.5], [25 + i * 7 + o * .8, 15]], '#8b949a', INK, 1.2); pg(c, [[60 - i * 7 - o * .8, 30], [56 - i * 7 - o * .8, 35.5], [53 - i * 7 - o * .8, 30]], '#8b949a', INK, 1.2); } rr(c, -4, 5, 14, 7, 3, p.d, INK, 2); cc(c, 0, 0, 13, p.d); bolt(c, 0, 0); },
    (c, p, t) => { // ライトニング：電極が2本
      rr(c, -8, 0, 16, 26, 5, p.m); rr(c, -11, 12, 30, 24, 6, p.a); pg(c, [[18, 14], [50, 8], [52, 13], [20, 21]], p.m); pg(c, [[18, 34], [50, 40], [52, 35], [20, 27]], p.m); cc(c, 51, 10, 4.5, '#d98a3a', INK, 2); cc(c, 51, 38, 4.5, '#d98a3a', INK, 2);
      c.strokeStyle = p.eye; c.lineWidth = 3; c.beginPath(); c.moveTo(50, 14); c.lineTo(44 + Math.sin(t * 31) * 4, 20); c.lineTo(54 + Math.sin(t * 23) * 4, 27); c.lineTo(50, 34); c.stroke(); zap(c, 2, 34, .8, p.l); cc(c, 0, 0, 14, p.d); bolt(c, 0, 0); },
    (c, p) => { // ロケットランチャー
      rr(c, -8, 0, 16, 24, 5, p.m); rr(c, -26, 6, 74, 25, 6, p.d); rr(c, -20, 10, 40, 5, 2.5, '#6f86cf', null); rr(c, 26, 4, 9, 29, 2, p.a, INK, 2.5); pg(c, [[48, 9], [58, 10], [68, 18.5], [58, 27], [48, 28]], '#e0484f'); rr(c, -31, 9, 8, 19, 3, p.m); cc(c, 0, 0, 14, p.a); bolt(c, 0, 0); },
    (c, p) => { // ギョライポッド：太い筒と、顔をのぞかせた魚雷
      rr(c, -8, 0, 16, 24, 5, p.m); rr(c, -20, 5, 58, 29, 9, p.a); rr(c, -14, 9, 40, 5, 2.5, p.l, null); rr(c, 22, 3, 9, 33, 2, p.d, INK, 2.5); pg(c, [[38, 9], [52, 10], [64, 19.5], [52, 29], [38, 30]], '#f2c62e'); cc(c, 49, 16, 2.4, INK, null); pg(c, [[56, 14], [64, 19.5], [56, 25]], '#d6433c', INK, 2); pg(c, [[-20, 9], [-32, 2], [-32, 37], [-20, 30]], p.d, INK, 2.5); cc(c, 0, 0, 13, p.a); bolt(c, 0, 0); }],
  armL: [(c, p) => { rr(c, -6, 0, 12, 20, 5, p.m); rr(c, -7, 10, 26, 17, 6, p.a); rr(c, 18, 13, 20, 11, 3, p.m); rr(c, 35, 10, 7, 17, 3, p.d); cc(c, 0, 0, 10, p.d); bolt(c, 0, 0); },
    (c, p) => { rr(c, -7, 0, 14, 22, 5, p.m); rr(c, -7, 11, 24, 14, 5, p.d); pg(c, [[14, 4], [38, 2], [46, 14], [40, 32], [16, 32]], p.a); pg(c, [[40, 32], [47, 36], [49, 28], [44, 22]], p.m, INK, 2); pg(c, [[46, 14], [54, 14], [51, 6], [42, 6]], p.m, INK, 2); cc(c, 0, 0, 12, p.d); bolt(c, 0, 0); },
    (c, p) => { // アンカーガン
      rr(c, -7, 0, 14, 20, 5, p.m); rr(c, -9, 9, 32, 19, 5, p.d); rr(c, -2, 5, 16, 7, 3, p.a, INK, 2.5); rr(c, 20, 12, 13, 13, 2, p.m);
      c.lineCap = 'round'; for (const [w, k] of [[INK, 9], ['#e8edf0', 4.5]]) { c.strokeStyle = w; c.lineWidth = k; c.beginPath(); c.moveTo(32, 18.5); c.lineTo(50, 18.5); c.moveTo(42, 5); c.quadraticCurveTo(56, 8, 51, 18.5); c.quadraticCurveTo(56, 29, 42, 32); c.stroke(); } c.lineCap = 'butt'; cc(c, 0, 0, 12, p.a); bolt(c, 0, 0); },
    (c, p) => { // ネイルガン
      rr(c, -7, 0, 14, 20, 5, p.m); rr(c, -8, 9, 36, 16, 4, p.a); rr(c, 4, 24, 11, 15, 3, p.d); rr(c, 26, 12, 13, 10, 2, p.m); pg(c, [[39, 15], [54, 16.5], [54, 18.5], [39, 20]], '#e8edf0', INK, 2); rr(c, 0, 5, 18, 6, 2, p.l, INK, 2); cc(c, 0, 0, 12, p.d); bolt(c, 0, 0); },
    (c, p, t) => { // アークトーチ
      rr(c, -7, 0, 14, 20, 5, p.m); rr(c, -8, 9, 30, 17, 5, p.a); pg(c, [[20, 11], [40, 14], [40, 21], [20, 24]], p.m); const k = 5 + Math.sin(t * 24) * 1.6; cc(c, 46, 17.5, k + 3, 'rgba(89,224,255,.45)', null); cc(c, 46, 17.5, k, '#dffaff', null); c.strokeStyle = '#d98a3a'; c.lineWidth = 3; c.beginPath(); c.moveTo(-6, 22); c.quadraticCurveTo(-18, 34, -8, 42); c.stroke(); cc(c, 0, 0, 12, p.d); bolt(c, 0, 0); },
    (c, p, t) => { // レーザーカッター
      rr(c, -7, 0, 14, 20, 5, p.m); rr(c, -8, 8, 32, 18, 7, p.a); rr(c, -2, 12, 18, 4, 2, '#e0484f', null); rr(c, 22, 11, 9, 12, 2, p.d); c.lineCap = 'round'; for (const [q, l] of [[`rgba(255,95,148,${.35 + .15 * Math.sin(t * 12)})`, 12], ['#ff5f94', 6.5], ['#ffe6ef', 2.5]]) { c.strokeStyle = q; c.lineWidth = l; c.beginPath(); c.moveTo(35, 17); c.lineTo(60, 17); c.stroke(); } c.lineCap = 'butt'; cc(c, 0, 0, 12, p.d); bolt(c, 0, 0); },
    (c, p, t) => { // スミふきアーム：タコのような、くびれた噴き出し口
      rr(c, -7, 0, 14, 20, 5, p.m); cc(c, 6, 19, 13, p.a); cc(c, 1, 15, 3.4, p.l, null); pg(c, [[16, 11], [33, 13], [33, 25], [16, 28]], p.a); pg(c, [[33, 9], [45, 6], [45, 32], [33, 29]], p.d); cc(c, 45, 19, 5.5, '#151a26', INK, 2); c.strokeStyle = p.m; c.lineWidth = 3.5; c.beginPath(); c.moveTo(-4, 27); c.quadraticCurveTo(-18, 34, -12, 42); c.stroke(); cc(c, 0, 0, 12, p.d); bolt(c, 0, 0); }],
  legs: [(c, p, t, w) => { for (const [x, k] of [[13, 1], [-15, -1]]) { const s = Math.sin(w * 7) * 9 * k * (w ? 1 : 0), u = w ? Math.max(0, Math.cos(w * 7) * k) * 6 : 0; rr(c, x - 6 + s * .4, 0, 13, 24, 5, p.m); rr(c, x - 11 + s, 22 - u, 27, 20, 8, p.d); rr(c, x - 7 + s, 24 - u, 12, 5, 2.5, p.a, null); } },
    (c, p, t, w) => { rr(c, -13, -2, 26, 14, 4, p.m); rr(c, -45, 9, 92, 33, 16, '#33383f'); for (let i = 0; i < 4; i++) { const x = -29 + i * 20; cc(c, x, 26, 9, p.a, INK, 2.5); c.strokeStyle = INK; c.lineWidth = 2; c.beginPath(); const q = w * 6; c.moveTo(x - 6 * Math.cos(q), 26 - 6 * Math.sin(q)); c.lineTo(x + 6 * Math.cos(q), 26 + 6 * Math.sin(q)); c.stroke(); } c.fillStyle = '#5a626b'; for (let i = 0; i < 9; i++) c.fillRect(-36 + i * 10 - ((w * 40) % 10), 10, 4, 4); },
    (c, p, t, w) => { // スクリュー：うき船とプロペラ
      rr(c, -13, -2, 26, 14, 4, p.m); const q = Math.abs(Math.cos((w ? w * 14 : t * 3))) * 13 + 2; c.fillStyle = '#e8edf0'; c.strokeStyle = INK; c.lineWidth = 2.5; c.beginPath(); c.ellipse(-50, 26, 4, q, 0, 0, 7); c.fill(); c.stroke(); cc(c, -46, 26, 4.5, p.m, INK, 2.5);
      pg(c, [[-44, 10], [56, 10], [46, 34], [34, 43], [-34, 43], [-44, 34]], p.a); pg(c, [[-43, 26], [50, 26], [46, 34], [-44, 34]], '#f4f1e8', INK, 2); rr(c, -38, 13, 70, 5, 2.5, p.l, null); },
    (c, p, t, w) => { // バネあし
      for (const [x, k] of [[15, 1], [-16, -1]]) { const h = w ? Math.max(0, Math.sin(w * 7) * k) * 8 : Math.sin(t * 2.4 + k) * 1; c.strokeStyle = INK; c.lineWidth = 8; for (const [q, l] of [[INK, 8], ['#cfd6d0', 3.5]]) { c.strokeStyle = q; c.lineWidth = l; c.lineJoin = 'round'; c.beginPath(); for (let i = 0; i < 6; i++) c.lineTo(x + (i % 2 ? 8 : -8), 3 + i * (5 - h * .25)); c.stroke(); } rr(c, x - 12, 28 - h, 28, 14, 6, p.a); rr(c, x - 8, 30 - h, 12, 4, 2, p.l, null); rr(c, x - 9, -3, 18, 9, 3, p.d); } },
    (c, p, t) => { // マグレブ：浮いた台座
      const y = Math.sin(t * 3) * 2; rr(c, -13, -2, 26, 14, 4, p.m); c.fillStyle = `rgba(89,224,255,${.3 + .12 * Math.sin(t * 6)})`; c.beginPath(); c.ellipse(2, 40, 44, 6, 0, 0, 7); c.fill(); pg(c, [[-46, 12 + y], [50, 12 + y], [40, 30 + y], [-36, 30 + y]], p.a); rr(c, -36, 28 + y, 76, 7, 3, p.d); for (const x of [-22, 2, 26]) rr(c, x - 7, 15 + y, 14, 9, 2, '#59e0ff', INK, 2); },
    (c, p, t) => { // ブースター：噴射する二本足
      for (const x of [15, -16]) { const f = 12 + Math.sin(t * 30 + x) * 4; pg(c, [[x - 6, 32], [x + 8, 32], [x + 1, 32 + f]], '#ffb347', null); pg(c, [[x - 3, 32], [x + 5, 32], [x + 1, 32 + f * .6]], '#fff3b0', null); rr(c, x - 7, -2, 15, 16, 5, p.m); rr(c, x - 11, 9, 24, 19, 7, p.a); rr(c, x - 8, 26, 18, 8, 2, p.d); pg(c, [[x - 11, 14], [x - 19, 28], [x - 11, 27]], '#e0484f', INK, 2); } },
    (c, p, t, w) => { // ひれあし：水かきのついた二本足
      for (const [x, k] of [[14, 1], [-15, -1]]) { const s = Math.sin(w * 7) * 8 * k * (w ? 1 : 0), u = w ? Math.max(0, Math.cos(w * 7) * k) * 7 : 0; rr(c, x - 6 + s * .4, -2, 13, 24, 5, p.m); rr(c, x - 9 + s, 17 - u, 20, 16, 6, p.d); pg(c, [[x - 9 + s, 30 - u], [x + 11 + s, 27 - u], [x + 29 + s, 40 - u * .5], [x + 19 + s, 43 - u * .5], [x - 13 + s, 43 - u * .5]], p.a); c.strokeStyle = p.l; c.lineWidth = 2; c.beginPath(); c.moveTo(x + 2 + s, 33 - u); c.lineTo(x + 10 + s, 40 - u * .5); c.moveTo(x + 9 + s, 32 - u); c.lineTo(x + 20 + s, 39 - u * .5); c.stroke(); } }],
};
// 光る部分：[x, y, 半径, 色, 明滅の速さ]
const GLOWS = {};
const PUFF = {};   // けむりの出るところ
const SPIN = {};   // 回る羽根：[軸のx, y, 速さ, 縦のつぶし]
function drawSpin(c, id, t, col) {
  const two = id.replace('_', '2_'); if (SPIN[two]) drawSpin(c, two, t + .37, col);   // 羽根が2つある部位（legs2_044 など）
  const q = SPIN[id], n = 'spin_' + id; if (!q || !IMG[n]) return; const fast = q[2] > 6 && !CALM, how = q[4];
  if (how === 'x') { c.save(); c.translate(q[0], q[1]); c.rotate(q[5]); const k = CALM ? 1 : Math.cos(t * q[2]); c.scale(1, Math.abs(k) < .22 ? k < 0 ? -.22 : .22 : k); drawArt(c, n, 0, 0, col); c.restore(); return; }   // 泡だて器：長い軸のまわりに回る
  if (how === 'n') { c.save(); c.translate(q[0], q[1]); c.rotate(CALM ? .5 : .5 + Math.sin(t * .8) * .55 + Math.sin(t * 2.1) * .16); drawArt(c, n, 0, 0, col); c.restore(); return; }   // 羅針盤の針：ゆらゆら
  for (let i = fast ? 2 : 0; i >= 0; i--) { c.save(); c.translate(q[0], q[1]); c.scale(1, q[3]); c.rotate(CALM ? .5 : t * q[2] - i * .2 + .5); c.globalAlpha *= [1, .4, .2][i]; drawArt(c, n, 0, 0, col); c.restore(); }   // 速い羽根は、残像を重ねる
}
function glow(c, x, y, r, rgb, a) { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(1, `rgba(${rgb},0)`); const o = c.globalCompositeOperation; c.globalCompositeOperation = 'lighter'; c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); c.globalCompositeOperation = o; }
function drawPart(c, slot, series, t = 0, w = 0, col = null, look = false, face = -1) {
  const alt = look && slot === 'head' && IMG['look_0' + series] ? 'look_0' + series : null, id = slot + '_0' + series; if (!IMG[id]) { DRAW[slot][series](c, PAL[series], t, w); return; }
  c.save(); if (slot === 'legs' && series === 4) c.translate(0, Math.sin(t * 3) * 2.2); drawArt(c, face >= 0 && slot === 'head' ? faceId(id, face) : alt || id, t, w, col); drawSpin(c, id, t, col);
  const g = GLOWS[id]; if (g) glow(c, g[0], g[1], g[2], g[3], .36 + .2 * Math.sin(t * g[4]));
  const pf = PUFF[id]; if (pf) for (let i = 0; i < 3; i++) { const k = (t * .5 + i / 3) % 1; cc(c, pf[0] - k * 16, pf[1] - k * 22, 3 + k * 6, `rgba(255,255,255,${.5 * (1 - k)})`, null); }
  c.restore();
}
// 首の長いロボだけ、あたまを少し下げる。下がったぶんの首は、えりの中に入ったように切る。顎まで切らないように、顎と首の付け根の間（3〜8）より小さくする
const NECK = { 3: 3, 5: 1.5, 9: 3, 10: 1.5, 12: 2.5, 14: 3.5, 16: 3, 18: 3, 20: 1.5 };
function neckClip(c, n, w) { if (n <= .1) return; c.beginPath(); c.rect(-400, -400, 800, 800); c.moveTo(w, -n - 3); c.lineTo(w, 60); c.lineTo(-w, 60); c.lineTo(-w, -n - 3); c.quadraticCurveTo(0, -n + 4, w, -n - 3); c.clip('evenodd'); }
// 姿勢 st:
//   gone:{部位:true} flash:部位 recoil:0〜1 walk:歩きの時刻 t:時刻 shine:{部位:{lv,col,few}}（36_shine.js） hurt:{部位:傷の段階}（37_feel.js） pop:{slot,k} sew:{slot,k}（付け替え。38_steal.js） rage:怒っている（39_show.js）
//   pose:{ x, y, lean, rot:{部位:角度}, push:{部位:前へ}, spin, idle:{ shut:目を閉じる } }（攻撃の動き。45_fx.js が作る） tired:弱っている ow:痛がる残りの秒
function drawRobot(c, x, y, scale, ser, st = {}, flip = false) {
  const t = st.t || 0, ps = st.pose || {}, lb = hasLimb(ser.legs) && !(st.gone && st.gone.legs), w = st.walk || (lb && ps.brace ? 0 : ps.run) || 0, g = st.gone || {}, rot = ps.rot || {}, push = ps.push || {};
  const br = Math.sin(t * 2.4), bob = w ? Math.abs(Math.sin(w * 7)) * 3.4 : br * 1.4, lag = bob + ((w ? Math.abs(Math.sin(w * 7 - .7)) * 3.4 : Math.sin(t * 2.4 - .6) * 1.7) - bob) * .35;
  c.save(); c.translate(x, y); c.scale(flip ? -scale : scale, scale);
  c.fillStyle = 'rgba(0,0,0,.28)'; c.beginPath(); const gy = ps.gy || 0; c.ellipse(2 + (ps.x || 0), gy, Math.max(0, 52 * (1 + ((ps.y || 0) - gy) / 260) * (ps.gs ?? 1)), 8, 0, 0, 7); c.fill();
  const rc = Math.min(2.2, st.recoil || 0), rq = rc * rc * .55; c.translate((ps.x || 0) - rq * 17 + (st.flash ? Math.sin(t * 160) * 3.2 : 0), -GROUND + (ps.y || 0)); c.translate(0, GROUND); c.rotate((ps.lean || 0) + (w ? .035 : 0) - rq * .11 + (st.tired ? .05 + Math.sin(t * 5) * .012 : 0)); c.translate(0, -GROUND);
  if (ps.shake) c.translate(Math.sin(t * 90) * ps.shake, Math.cos(t * 77) * ps.shake * .6);
  if (ps.tw) { const q = Math.cos(ps.tw); c.scale(Math.sign(q || 1) * Math.max(.26, Math.abs(q)), 1); }   // くるりと回る
  const air = lb ? Math.max(0, Math.min(1, ((ps.gy || 0) - (ps.y || 0) - 3) / 26)) : 0, sq = (ps.sq || 0) + (lb && w ? 2.5 : 0), mv = ps.mv || {}, br0 = rot.body || 0, nc = NECK[ser.head] || 0, nk = nc + (mv.head ? mv.head[1] : 0), hx = mv.head ? mv.head[0] : 0;   // sq＝ひざを曲げる深さ。足は地面につけたまま、腰から上が下がる
  const J = jointsOf(ser), on = s => { const x = J[s][0] - J.body[0], y = J[s][1] - J.body[1], a = Math.cos(br0) - 1, b = Math.sin(br0); return [x * a - y * b, x * b + y * a]; };   // 胴をひねると、首と肩もいっしょに動く
  const limb = lb && { sq, w, run: st.walk ? .15 : 1, air, step: ps.step, sx: ps.idle && !air ? ps.x : 0, g: [-J.legs[0], GROUND - J.legs[1]], lean: (ps.lean || 0) + (w ? .035 : 0) - rq * .11 + (st.tired ? .05 : 0) };
  // 正面を向いた体（CJ の f）では、ひだりうでは体の向こう側。攻撃するときだけ、いちばん手前に出す
  const face = st.ow > 0 || st.down || st.dying ? 1 : (ps.idle && ps.idle.shut) || blinks(ser.head, t) ? 0 : -1;   // 表情。攻撃を受けた直後と、倒れたときは痛がる
  let sewM = null; const dots = [], front = isFront(ser), reach = ps.spin === 'armL' ? ps.reach || 0 : 0;
  for (const s of front && reach > .02 ? ['legs', 'body', 'head', 'armR', 'armL'] : ['armL', 'legs', 'body', 'head', 'armR']) {
    if (s === (front && reach > .02 ? 'legs' : 'armL')) { const hr = 'hair_0' + ser.head; if (IMG[hr] && !g.head) { c.save(); { const o = on('head'); c.translate(J.head[0] + hx + o[0], J.head[1] + lag + sq + nk + o[1]); } c.rotate(br0); c.rotate((rot.head || 0) + (w ? Math.sin(w * 7) * .03 : Math.sin(t * 1.1) * .022) - (ps.lean || 0) * .8 + (ps.idle ? Math.sin(t * 1.9 - .9) * .03 : 0)); drawArt(c, hr, t, w, st.tint && st.tint.head); c.restore(); } }   // 長い髪は、体のうしろ
    if (s === 'legs' && IMG['back_0' + ser.body] && !g.body) { c.save(); c.translate(J.body[0], J.body[1] + bob + sq); c.rotate(rot.body || 0); drawArt(c, 'back_0' + ser.body, t, w, st.tint && st.tint.body); c.restore(); }   // スカートの奥など、脚のうしろに見える所
    const [jx, jy] = J[s]; c.save(); const at = s === 'legs' || s === 'body' ? [0, 0] : on(s); c.translate(jx + (s === 'head' ? hx : 0) + at[0], jy + sq + (s === 'legs' ? 0 : s === 'head' ? lag + (g.head ? 0 : nk) : bob) + at[1]); if (s === 'head') c.rotate(br0); if (s === 'legs' && limb) c.translate(0, -sq); else if (s === 'legs' && sq) { const L = GROUND - jy; c.scale(1 + sq * .006, (L - sq) / L); }
    if (g[s]) { // 壊れた跡：火花とけむり
      cc(c, 0, 0, 7, '#4a4f57'); for (let i = 0; i < 3; i++) { const k = (t * .7 + i / 3 + jx * .01) % 1; cc(c, Math.sin(i * 5 + t) * 5 - k * 6, -k * 30, 3 + k * 7, `rgba(70,74,82,${.5 * (1 - k)})`, null); }
      if (Math.sin(t * 13 + jx) > .75) { c.strokeStyle = '#ffe27a'; c.lineWidth = 2; for (let i = 0; i < 3; i++) { const a = i * 2.1 + Math.floor(t * 9); c.beginPath(); c.moveTo(Math.cos(a) * 5, Math.sin(a) * 5); c.lineTo(Math.cos(a) * 14, Math.sin(a) * 14); c.stroke(); } } c.restore(); continue;
    }
    if (s === 'armR' || s === 'armL') { const d = s === 'armR' ? 1 : -1; const ro = (rot[s] != null ? rot[s] : .22 + (w ? Math.sin(w * 7) * .24 * d : Math.sin(t * 2.4 + d * .8) * .045)) + rq * .22 * d; if (ps.trail > 0 && ps.spin === s && !g[s] && ps.old) for (const [q, al] of [[ps.old[1], .16], [ps.old[0], .3]]) { const z = (q.rot && q.rot[s]) ?? ro; if (Math.abs(z - ro) + Math.abs((q.push && q.push[s] || 0) - (push[s] || 0)) * .02 > .08) { c.save(); c.rotate(z); c.translate(q.push && q.push[s] || 0, 0); c.globalAlpha *= al * ps.trail; drawPart(c, s, ser[s], t, 0, st.tint && st.tint[s]); c.restore(); } } c.rotate(ro); c.translate(push[s] || 0, 0); const aa = CJ[ser[s]] && CJ[ser[s]].f && ART[s + '_0' + ser[s]]; if (aa) { const q = Math.max(.6, Math.min(1, (GROUND - jy + 2) / (aa[2] + aa[4]))); c.scale(q, q); }   // 長い腕は、地面に埋まらないように縮める
      if (s === 'armL') { if (CJ[ser.armL] && CJ[ser.armL].f) c.rotate(-1.5 * reach); else if (front && !CJ[ser.armL]) c.rotate(1.2 * (1 - reach)); } }
    else if (s === 'head') c.rotate(-rq * .16 + (rot.head || 0) + (w ? Math.sin(w * 7) * .03 : Math.sin(t * 1.1) * .022)), neckClip(c, nc, ser.head === 18 ? 11 : 7); else if (s === 'body') { c.rotate(rot.body || 0); if (!w) c.scale(1 - br * .006, 1 + br * .01); } else if (!w && ser.legs === 3) c.scale(1 - br * .02, 1 + br * .035);
    if (st.pop && st.pop.slot === s) { const k = 1 + Math.sin(st.pop.k * 3.14) * .3; c.scale(k, k); }
    if (st.sew && st.sew.slot === s) { sewM = c.getTransform(); sewPut(c, st.sew.k, s); }
    if (st.kai && st.kai[s]) glow(c, 0, s === 'head' ? -26 : s === 'legs' ? 26 : 0, 34, '255,206,90', .26 + .14 * Math.sin(t * 3 + jx));
    const fast = ps.spin === s ? t * 2.6 : t; const part = col => s === 'legs' && limb ? drawLimbs(c, ser.legs, limb, col) : drawPart(c, s, ser[s], fast, w, col, ps.look, face); part(st.tint && st.tint[s]);
    if (st.rage && s === 'head') rageFx(c, ser.head, t);
    if (st.flash === s) { c.globalCompositeOperation = 'lighter'; c.globalAlpha = .75; part(null); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; }
    if (st.hurt && st.hurt[s] === 2) woundFx(c, t, SLOTS.indexOf(s));
    const sh = !CALM && st.shine && !(S.opt.light && st.shine[s] && st.shine[s].few) && st.shine[s]; if (sh) { if (!(s === 'legs' && limb)) shineBand(c, s + '_0' + ser[s], sh, t, SLOTS.indexOf(s)); dots.push([s, sh, c.getTransform()]); }
    c.restore();
  }
  // キラキラは、ほかの部位にかくれないように、最後にまとめて
  if (dots.length) { const base = c.getTransform(), inv = base.inverse(); for (const [s, sh, m] of dots) { const k = SLOTS.indexOf(s); c.setTransform(m); shineDots(c, s + '_0' + ser[s], sh, t, k); if (sh.lv > 2) { const o = inv.multiply(m); c.setTransform(base); shineDust(c, o.e, o.f, sh, t, k); } } c.setTransform(base); }
  if (sewM) { c.save(); c.setTransform(sewM); sewFx(c, st.sew.k, st.sew.slot); c.restore(); }
  c.restore();
}
function drawMob(c, x, y, k, st = {}, kind = 1) {
  if (IMG['mob_' + kind]) {
    { const r = Math.min(2, st.recoil || 0); if (r > 0) st = { ...st, sqz: r * r * .06 }; }
    // 歩くとき・攻撃のときに、のび縮みしながら跳ねる
    const t = st.t || 0, ps = st.pose || {}, fly = kind === 5 || kind === 9 || kind === 10 || kind === 19, iq = ((t * .19 + kind * .37 + x * .0131) % 1 + 1) % 1, jp = !st.walk && !st.pose && !CALM && iq < .16 ? iq / .16 * 2 : 0, hop = st.walk ? Math.abs(Math.sin(t * 8)) * 9 : Math.abs(Math.sin(jp * 3.1416)) * 10, sq = st.walk ? Math.cos(t * 16) * .06 : jp ? Math.cos(jp * 6.283) * -.07 : Math.sin(t * 4) * .035;   // ときどき、ぴょんぴょん跳ねる
    c.save(); c.translate(x, y); c.scale(-k, k); c.fillStyle = 'rgba(0,0,0,.28)'; c.beginPath(); c.ellipse(ps.x || 0, ps.gy || 0, (28 - hop * .6) * (ps.gs ?? 1), 6, 0, 0, 7); c.fill();
    c.translate((ps.x || 0) - (st.recoil || 0) * 12, (ps.y || 0) - hop + (fly ? Math.sin(t * 3) * 4 - 4 : 0)); c.rotate((ps.lean || 0) + Math.sin(t * 2 + x) * .07 - (st.recoil || 0) * .2); c.scale(1 - sq - (st.sqz || 0), 1 + sq + (st.sqz || 0) * .9); drawArt(c, 'mob_' + kind, t, 0, st.wound || null);
    if (st.flash) { c.globalCompositeOperation = 'lighter'; c.globalAlpha = .75; drawArt(c, 'mob_' + kind, t); }
    c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; if (kind === 2) glow(c, 4, -63, 14, '255,226,122', Math.sin(t * 6) > 0 ? .7 : .1); if (kind === 13 || kind === 19) glow(c, 0, kind === 13 ? -52 : -32, 34, '255,170,70', .4 + .2 * Math.sin(t * 7)); if (kind === 5) glow(c, -9, -61, 9, '255,95,95', Math.sin(t * 6) > 0 ? .7 : .1); if (kind === 4 && Math.sin(t * 8) > .5) glow(c, 4, -58, 20, '255,240,150', .6);
    c.restore(); return;
  }
  if (kind > 1) return drawMobBox(c, x, y, k, st, kind);
  const b = Math.sin((st.t || 0) * 5) * 2; c.save(); c.translate(x - (st.lunge || 0) * 30 + (st.recoil || 0) * 10, y + b * .3); c.scale(-k, k);
  c.fillStyle = 'rgba(0,0,0,.28)'; c.beginPath(); c.ellipse(0, 0, 30, 6, 0, 0, 7); c.fill(); if (st.flash) c.filter = 'brightness(2.2)';
  cc(c, -13, -8, 8, '#555d66'); cc(c, 13, -8, 8, '#555d66'); rr(c, -25, -52 + b, 50, 40, 8, '#8f7d6a'); rr(c, -19, -47 + b, 30, 6, 3, '#b8a68f', null);
  rr(c, -2, -40 + b, 26, 14, 5, '#22262c'); cc(c, 8, -33 + b, 3.5, '#ff5a3c', null); cc(c, 18, -33 + b, 3.5, '#ff5a3c', null); pg(c, [[-20, -52 + b], [-12, -66 + b], [-4, -52 + b]], '#6d7880'); bolt(c, -17, -22 + b); c.restore();
}
// ステージ2〜5のザコ。影・揺れ・点滅は共通で、体だけを描き分ける
const MOB_ART = {
  2: (c, t) => { // ブイブイ：ぷかぷか浮くブイ
    pg(c, [[-14, -14], [-7, -52], [9, -52], [16, -14]], '#d6433c'); pg(c, [[-11.5, -28], [-9.5, -39], [11.5, -39], [13.5, -28]], '#f4f1e8', INK, 2); rr(c, -26, -18, 54, 18, 9, '#3f5f73'); rr(c, -20, -15, 34, 4, 2, '#86a9bb', null);
  cc(c, 1, -58, 6, Math.sin(t * 6) > 0 ? '#ffe27a' : '#a98a2c'); cc(c, 5, -33, 6.5, '#22303c', INK, 2); cc(c, 7, -33, 3, '#59d3ff', null); },
  3: (c, t) => { // キリカブン：切り株
    for (const x of [-16, 14]) pg(c, [[x - 7, 8], [x, -8], [x + 8, 8]], '#7a4f28'); pg(c, [[-22, -4], [-19, -42], [19, -42], [23, -4]], '#a8733f'); c.beginPath(); c.ellipse(0, -42, 20, 7, 0, 0, 7); c.fillStyle = '#e3bd85'; c.fill(); c.strokeStyle = INK; c.lineWidth = 3; c.stroke(); c.lineWidth = 1.5; c.beginPath(); c.ellipse(0, -42, 10, 3, 0, 0, 7); c.stroke();
    c.lineWidth = 3; c.beginPath(); c.moveTo(-6, -44); c.quadraticCurveTo(-8, -58, 0, -60); c.stroke(); c.fillStyle = '#7fc25c'; c.beginPath(); c.ellipse(7, -62, 9, 5, -.3, 0, 7); c.fill(); c.stroke(); rr(c, -4, -30, 25, 13, 5, '#22303c'); cc(c, 5, -23.5, 3.4, '#ffcf4a', null); cc(c, 14, -23.5, 3.4, '#ffcf4a', null); },
  4: (c, t) => { // デンチュン：電線にとまる鳥のような電池
    c.strokeStyle = INK; c.lineWidth = 3; for (const x of [-6, 7]) { c.beginPath(); c.moveTo(x, -8); c.lineTo(x, 6); c.moveTo(x - 5, 7); c.lineTo(x + 6, 7); c.stroke(); } pg(c, [[-18, -26], [-36, -38], [-34, -20]], '#7d5f12'); rr(c, -20, -50, 42, 44, 14, '#f2c62e'); rr(c, -20, -20, 42, 14, 7, '#4b5566'); rr(c, -6, -57, 14, 8, 2, '#c8d0d6'); cc(c, 10, -35, 7, '#fff', INK, 2); cc(c, 12, -35, 3, '#22303c', null); pg(c, [[20, -34], [33, -29], [20, -25]], '#d98a3a'); zap(c, -10, -20, .75, '#fff'); if (Math.sin(t * 8) > .6) { c.strokeStyle = '#59e0ff'; c.lineWidth = 2; c.beginPath(); c.moveTo(-26, -48); c.lineTo(-20, -56); c.lineTo(-24, -60); c.stroke(); } },
  5: (c, t) => { // サテライン：人工衛星
    c.translate(0, -8); for (const s of [-1, 1]) { rr(c, s > 0 ? 17 : -45, -34, 28, 18, 2, '#3c5fb8'); c.strokeStyle = '#9db8ff'; c.lineWidth = 1.5; for (let i = 1; i < 3; i++) { const x = (s > 0 ? 17 : -45) + i * 9.3; c.beginPath(); c.moveTo(x, -33); c.lineTo(x, -17); c.stroke(); } } rr(c, -17, -44, 34, 36, 7, '#eef1f7'); rr(c, -17, -16, 34, 8, 3, '#2f4488', INK, 2); cc(c, 3, -29, 9, '#22303c'); cc(c, 5, -29, 4, '#ff5f94', null); c.strokeStyle = INK; c.lineWidth = 3; c.beginPath(); c.moveTo(0, -44); c.lineTo(0, -54); c.stroke(); cc(c, 0, -56, 4, Math.sin(t * 6) > 0 ? '#ff5f5f' : '#8a2f38'); },
  6: (c, t) => { // カニモグ：海底を掘るカニ
    c.strokeStyle = INK; for (const s of [-1, 1]) for (const [a, b, d] of [[38, -20, 44], [26, -8, 27]]) { c.lineWidth = 7; c.lineJoin = 'round'; c.beginPath(); c.moveTo(s * 14, -16); c.lineTo(s * a, b); c.lineTo(s * d, 5); c.stroke(); c.strokeStyle = '#c9553a'; c.lineWidth = 2.5; c.stroke(); c.strokeStyle = INK; } rr(c, -36, -40, 12, 20, 5, '#c9553a'); pg(c, [[-38, -40], [-46, -56], [-33, -50], [-26, -58], [-22, -40]], '#e8734f'); rr(c, 24, -36, 10, 16, 4, '#c9553a'); pg(c, [[21, -36], [37, -36], [29, -58]], '#c8d0d6'); c.lineWidth = 2; c.beginPath(); c.moveTo(23, -42); c.lineTo(34, -40); c.moveTo(25, -48); c.lineTo(32, -46); c.stroke();
    pg(c, [[-24, -10], [-29, -26], [-17, -42], [17, -42], [29, -26], [24, -10]], '#e8734f'); rr(c, -15, -39, 26, 5, 2.5, '#ffb394', null); rr(c, -14, -31, 32, 13, 6, '#22303c'); cc(c, -3, -24.5, 3.6, '#59e0ff', null); cc(c, 9, -24.5, 3.6, '#59e0ff', null); for (const x of [-15, 0, 15]) cc(c, x, -13, 2, '#eef2f4', INK, 1); },
};
function drawMobBox(c, x, y, k, st, kind) {
  const t = st.t || 0; c.save(); c.translate(x - (st.lunge || 0) * 30 + (st.recoil || 0) * 10, y); c.scale(-k, k);
  c.fillStyle = 'rgba(0,0,0,.28)'; c.beginPath(); c.ellipse(0, 0, 28, 6, 0, 0, 7); c.fill(); if (st.flash) c.filter = 'brightness(2.2)'; c.translate(0, -8 + Math.sin(t * 3) * (kind === 3 ? 0 : 4)); c.rotate(Math.sin(t * 2) * (kind === 3 ? .05 : .08)); (MOB_ART[kind] || Object.values(MOB_ART)[0])(c, t); c.restore();
}
// 絵の範囲。回る羽根もふくめる
function boxOf(id) { const a = ART[id], q = SPIN[id], b = ART['spin_' + id]; if (!a || !q || !b) return a; const r = Math.max(b[3], b[4]) * .46, x0 = Math.min(a[1], q[0] - r), y0 = Math.min(a[2], q[1] - r * q[3]); return [a[0], x0, y0, Math.max(a[1] + a[3], q[0] + r) - x0, Math.max(a[2] + a[4], q[1] + r * q[3]) - y0]; }
function partIcon(cv, id, size = 64, col = null) {
  if (!IMG[id]) onArt(id, () => { if (cv.isConnected || cv.keep) partIcon(cv, id, size, col); });   // 絵が届いたら、この札だけ描き直す
  const p = PARTS[id], c = fitCanvas(cv, size, size), o = { head: [32, 50, .82], body: [31, 33, .78], armR: [20, 17, .82], armL: [18, 21, .86], legs: [32, 17, .62] }[p.slot], k = size / 64;
  if (p.id === 'armR_02') { o[0] = 14; o[1] = 27; o[2] = .72; } if (p.id === 'armR_05') { o[0] = 25; o[1] = 20; o[2] = .56; } else if (p.slot === 'armR' && p.series > 2) { o[0] = 15; o[2] = .68; } if (p.slot === 'armL' && p.series > 2) { o[0] = 15; o[2] = .72; } if (p.slot === 'body' && p.series) o[2] = p.series === 5 ? .62 : .7; if (p.slot === 'head' && p.series > 2) { o[1] = 54; o[2] = .72; } if (p.slot === 'legs' && (p.series === 2 || p.series === 16 || p.series === 19)) o[2] = .52; if (p.slot === 'legs' && p.series === 7) o[2] = .52; if (p.slot === 'armR' && p.series > 6) { o[0] = 16; o[2] = .62; } if (p.slot === 'head' && [7, 10, 12, 14, 17, 18, 19, 20].includes(p.series)) { o[1] = 55; o[2] = .68; } if (p.id === 'head_019') { o[1] = 51; o[2] = .64; }
  const a = (p.series > 20 || id === 'body_00' || CJ[p.series] && !CJ[p.series].f) && boxOf(id); if (a) { const q = Math.min(58 / a[3], 58 / a[4], .95); o[0] = 32 - (a[1] + a[3] / 2) * q; o[1] = 32 - (a[2] + a[4] / 2) * q; o[2] = q; }  // 人型は形がさまざまなので、枠の中央に合わせる
  // 描き直したロボ：さげた腕は横に寝かせて、枠に大きく入れる
  const f = CJ[p.series] && CJ[p.series].f && ART[id]; let r = 0;
  if (f) { r = p.slot === 'armL' ? -1.3 : p.slot === 'armR' ? .1 : 0; const cs = Math.cos(r), sn = Math.sin(r), xs = [], ys = []; for (const x of [f[1], f[1] + f[3]]) for (const y of [f[2], f[2] + f[4]]) { xs.push(x * cs - y * sn); ys.push(x * sn + y * cs); }
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), q = Math.min(62 / (x1 - x0), (r ? 52 : 58) / (y1 - y0), .95); o[0] = 32 - (x0 + x1) / 2 * q; o[1] = (r ? 28 : 32) - (y0 + y1) / 2 * q; o[2] = q; }
  c.translate(o[0] * k, o[1] * k); c.scale(o[2] * k, o[2] * k); c.rotate(r); drawPart(c, p.slot, p.series, 0, 0, col);
}
function fitCanvas(cv, w, h) { const big = cv.id === 'cv', d = Math.min(S && S.opt.light && big ? 1.5 : 3, (window.devicePixelRatio || 1) * 1.25) * (big ? FINE.k : 1); cv.width = w * d; cv.height = h * d; cv.style.width = w + 'px'; cv.style.height = h + 'px'; const c = cv.getContext('2d'); c.scale(d, d); return c; }
