// コラボの6人（24〜29）を組み立てる。体が小さく足が短いので、付けている体と足に合わせて、つなぎ目の位置を決める
//   CJ：h=足の長さ、head・armR・armL=足のつけ根から見た、首と肩の位置。tools/art/make_collab.py が画面に出す値
const CJ = { 24: { h: 14.6, head: [-.4, -43.9], armR: [-18.5, -37], armL: [18.5, -37] }, 25: { h: 14.6, head: [.9, -47.3], armR: [-21.5, -43.9], armL: [21.5, -43.9] }, 26: { h: 10.3, head: [.9, -55], armR: [-18.1, -36.1], armL: [19.8, -36.1] }, 27: { h: 28.4, head: [.9, -37], armR: [-14.6, -23.2], armL: [14.6, -23.2] }, 28: { h: 30.1, head: [2.6, -50.7], armR: [-31.8, -61.1], armL: [26.7, -61.1] }, 29: { h: 28.4, head: [0, -37.8], armR: [-22.4, -24.1], armL: [17.2, -25.8] } };
// 描き直したロボ（正面向き。みぎうでが前、ひだりうでが後ろ）。tools/art/robots/make.py が画面に出す値
Object.assign(CJ, {
  1: { h: 31.8, head: [0, -42.9], armR: [36.3, -39.1], armL: [-34.3, -43.2], f: 1 }, 2: { h: 29.2, head: [0, -41.9], armR: [34.8, -36.3], armL: [-32.9, -40.3], f: 1 },
  3: { h: 45.3, head: [0, -28.3], armR: [19.1, -22.8], armL: [-19.1, -22.8], f: 1 }, 4: { h: 36.3, head: [0, -40.8], armR: [34, -33.8], armL: [-33.3, -35.5], f: 1 },
  5: { h: 45.4, head: [0, -28.9], armR: [19.4, -25], armL: [-19.4, -25], f: 1 },
});
// AI素材のロボ（tools/art/ai_robots.py が書く）
Object.assign(CJ, {"1": {"h": 63.0, "head": [-2.2, -64.4], "armR": [-27.0, -50.0], "armL": [24.4, -52.9]}, "21": {"h": 82.9, "head": [-6.8, -45.1], "armR": [-16.1, -35.7], "armL": [4.3, -35.3]}, "22": {"h": 82.9, "head": [-7.2, -45.5], "armR": [-16.3, -35.9], "armL": [3.7, -35.5]}});
const JOINTS = new Map();
// 正面を向いた体か。コラボの体も、描き直したみぎうでを付けると正面の持ち方（みぎうでが前）になる
const isFront = ser => !!CJ[ser.body] && !!(CJ[ser.body].f || CJ[ser.armR] && CJ[ser.armR].f);
function jointsOf(ser) {
  const L = CJ[ser.legs], D = CJ[ser.body]; if (!L && !D) return JOINT; const sw = isFront(ser) && !D.f, key = ser.legs + '/' + ser.body + sw; let j = JOINTS.get(key); if (j) return j;
  const hip = L ? GROUND - L.h : JOINT.legs[1], up = JOINT.legs[1]; j = { legs: [0, hip], body: D ? [0, hip] : [0, hip - up] }; for (const s of ['head', 'armR', 'armL']) j[s] = D ? [D[s][0], hip + D[s][1]] : [JOINT[s][0], hip - up + JOINT[s][1]];
  if (sw) [j.armR, j.armL] = [j.armL, j.armR]; JOINTS.set(key, j); return j;
}
// 部位の中心（狙う場所・攻撃を受ける場所）
const CZ = { head: [0, -36], armR: [-3, 16], armL: [3, 16], body: [0, -24], legs: [0, 8] };
const CZF = { head: [0, -34], armR: [22, 8], armL: [-6, 24], body: [0, -20], legs: [0, 16] }, REACH = { armR: [74, 8], armL: [46, 2], head: [24, -30], body: [30, -18] };   // 描き直したロボの、部位の中心と発射口
const zoneOf = (ser, s) => { const j = jointsOf(ser)[s], o = CJ[ser[s]] ? [...(CJ[ser[s]].f ? CZF : CZ)[s]] : [ZONE[s][0] - JOINT[s][0], ZONE[s][1] - JOINT[s][1]]; if (s === 'body' && CJ[ser.body] && CJ[ser.body].f) o[1] = Math.round(CJ[ser.body].head[1] * .38); return [j[0] + o[0], j[1] + o[1]]; };
// 帽子などで背が高くなる組み合わせは、画面に入るように小さくする。ふつうのロボは 1
function fitS(ser, max = 182) { const a = ART['head_0' + ser.head], h = GROUND - jointsOf(ser).head[1] + (a ? -a[2] : 70); return Math.min(1, max / h); }
// ロボの背の高さ（倍率1のとき）。帽子やアンテナの分は数えすぎないように、首から60までにする
function tallS(ser) { const a = ART['head_0' + ser.head]; return GROUND - jointsOf(ser).head[1] + Math.min(60, a ? -a[2] : 60); }
// 絵を読みこむまでのかわり
{
  const COL = { 24: '#2f3672', 25: '#c9d4e6', 26: '#e8e2f6', 27: '#454a63', 28: '#7d879c', 29: '#3f8f4e' }, HAIR = { 24: '#ff8fa6', 25: '#ffd865', 26: '#dfe3f4', 27: '#95584a', 28: '#7d879c', 29: '#9a6238' };
  for (const n in COL) { PAL[n] = { a: COL[n], d: COL[n], l: '#fff', m: '#59627a', eye: '#1b102c' }; DRAW.head[n] = c => cc(c, 0, -36, 34, HAIR[n], INK, 3); DRAW.body[n] = c => rr(c, -18, CJ[n].head[1], 36, -CJ[n].head[1] + 4, 8, COL[n], INK, 3); DRAW.armR[n] = DRAW.armL[n] = c => rr(c, -5, -3, 10, 28, 5, COL[n], INK, 2.5); DRAW.legs[n] = c => { for (const x of [-13, 3]) rr(c, x, 0, 10, CJ[n].h, 4, COL[n], INK, 2.5); }; }
}
