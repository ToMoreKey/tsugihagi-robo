// コラボの6人（24〜29）を組み立てる。体が小さく足が短いので、付けている体と足に合わせて、つなぎ目の位置を決める
//   CJ：h=足の長さ、head・armR・armL=足のつけ根から見た、首と肩の位置。tools/art/make_collab.py が画面に出す値
const CJ = { 24: { h: 14.6, head: [-.4, -43.9], armR: [-18.5, -37], armL: [18.5, -37] }, 25: { h: 14.6, head: [.9, -47.3], armR: [-21.5, -43.9], armL: [21.5, -43.9] }, 26: { h: 10.3, head: [.9, -55], armR: [-18.1, -36.1], armL: [19.8, -36.1] }, 27: { h: 28.4, head: [.9, -37], armR: [-14.6, -23.2], armL: [14.6, -23.2] }, 28: { h: 30.1, head: [2.6, -50.7], armR: [-31.8, -61.1], armL: [26.7, -61.1] }, 29: { h: 28.4, head: [0, -37.8], armR: [-22.4, -24.1], armL: [17.2, -25.8] } };
const JOINTS = new Map();
function jointsOf(ser) {
  const L = CJ[ser.legs], D = CJ[ser.body]; if (!L && !D) return JOINT; const key = ser.legs + '/' + ser.body; let j = JOINTS.get(key); if (j) return j;
  const hip = L ? GROUND - L.h : JOINT.legs[1], up = JOINT.legs[1]; j = { legs: [0, hip], body: D ? [0, hip] : [0, hip - up] }; for (const s of ['head', 'armR', 'armL']) j[s] = D ? [D[s][0], hip + D[s][1]] : [JOINT[s][0], hip - up + JOINT[s][1]];
  JOINTS.set(key, j); return j;
}
// 部位の中心（狙う場所・攻撃を受ける場所）
const CZ = { head: [0, -36], armR: [-3, 16], armL: [3, 16], body: [0, -24], legs: [0, 8] };
const zoneOf = (ser, s) => { const j = jointsOf(ser)[s], o = CJ[ser[s]] ? CZ[s] : [ZONE[s][0] - JOINT[s][0], ZONE[s][1] - JOINT[s][1]]; return [j[0] + o[0], j[1] + o[1]]; };
// 帽子などで背が高くなる組み合わせは、画面に入るように小さくする。ふつうのロボは 1
function fitS(ser, max = 182) { const a = ART['head_0' + ser.head], h = GROUND - jointsOf(ser).head[1] + (a ? -a[2] : 70); return Math.min(1, max / h); }
// ロボの背の高さ（倍率1のとき）。帽子やアンテナの分は数えすぎないように、首から60までにする
function tallS(ser) { const a = ART['head_0' + ser.head]; return GROUND - jointsOf(ser).head[1] + Math.min(60, a ? -a[2] : 60); }
// 絵を読みこむまでのかわり
{
  const COL = { 24: '#2f3672', 25: '#c9d4e6', 26: '#e8e2f6', 27: '#454a63', 28: '#7d879c', 29: '#3f8f4e' }, HAIR = { 24: '#ff8fa6', 25: '#ffd865', 26: '#dfe3f4', 27: '#95584a', 28: '#7d879c', 29: '#9a6238' };
  for (const n in COL) { PAL[n] = { a: COL[n], d: COL[n], l: '#fff', m: '#59627a', eye: '#1b102c' }; DRAW.head[n] = c => cc(c, 0, -36, 34, HAIR[n], INK, 3); DRAW.body[n] = c => rr(c, -18, CJ[n].head[1], 36, -CJ[n].head[1] + 4, 8, COL[n], INK, 3); DRAW.armR[n] = DRAW.armL[n] = c => rr(c, -5, -3, 10, 28, 5, COL[n], INK, 2.5); DRAW.legs[n] = c => { for (const x of [-13, 3]) rr(c, x, 0, 10, CJ[n].h, 4, COL[n], INK, 2.5); }; }
}
