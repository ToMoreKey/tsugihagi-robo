// 組み合わせの発見。決まった5か所をそろえると、名前が見つかる。強さは変わらない。図鑑の「組み合わせ」に集まる
//   [名前, [あたま, みぎうで, ひだりうで, どうたい, きゃくぶ の系列], ヒント]。5章（30〜34）と、ガチャ・スペシャルのパーツは使わない
const COMBOS = [
  ['港の働き者', [2, 2, 6, 2, 2], '港のパーツに、スミを足す'], ['まちの工事屋さん', [1, 2, 1, 2, 1], 'ショベルとフックが、そろって出勤'], ['森のきこり', [3, 3, 12, 12, 3], 'チェーンソーに、キノコの服'], ['電気の配達人', [4, 4, 2, 4, 8], '電気の体で、雪道を行く'],
  ['深海たんけん隊', [6, 2, 6, 6, 6], '海の底へ、フックを持って'], ['大雪パトロール', [8, 7, 8, 8, 10], 'パトランプと、氷をわるこぶし'], ['除雪フルパワー', [7, 8, 7, 7, 8], '氷の体に、雪かきの腕と足'], ['氷の騎士', [9, 9, 7, 9, 9], '氷のやりと、氷のつぶて'], ['北の空の観測所', [10, 4, 10, 10, 10], '光のカーテンの代わりに、かみなり'], ['発射三秒前', [5, 5, 4, 5, 5], 'ロケットを、火花で仕上げる'],
  ['山おくの鉱夫', [11, 11, 1, 13, 11], 'ツルハシとショベル、体は溶鉱炉'], ['キノコ採りの名人', [12, 11, 12, 3, 12], '森の体に、ツルハシ'], ['火山のあるじ', [13, 13, 11, 13, 13], '溶岩に、ダイナマイト'], ['宝石の番人', [14, 9, 14, 14, 14], '水晶が、つららを持つ'], ['よみがえった石像', [15, 15, 15, 11, 15], '石像が、トロッコに乗って'],
  ['空の旅人', [16, 5, 17, 16, 16], '風車に、ロケットとふうせん'], ['夢のサーカス', [17, 17, 16, 17, 3], 'ピエロが、バネではねる'], ['時をかける電気屋', [4, 18, 18, 18, 4], '時計の体に、電気の頭と足'], ['おてんき屋さん', [19, 4, 8, 16, 10], '日・かみなり・雪・風・光'], ['ツギハギ大将', [20, 1, 3, 5, 15], 'はじまりの面に、1・3・5・15'],
];
const comboNow = q => COMBOS.findIndex(c => c[1].every((n, i) => q[i] === n)), comboN = save => Object.keys((save.mem || {}).combo || {}).length;
// 付け替えたあとに呼ぶ。はじめての組み合わせなら、名前を出して残す
function comboCheck() {
  if (ride || DR || (screen !== 'garage' && screen !== 'home')) return; const i = comboNow(SLOTS.map(s => PARTS[worn(s).p].series)); if (i < 0) return; const m = memOf(S); if (m.combo[i]) return; m.combo[i] = 1; save(); comboShow(i);
}
function comboShow(i) {
  modal('組み合わせを発見！', d => { const cv = el('canvas', 'pv'), w = 230, h = tall ? 210 : 150, c = fitCanvas(cv, w, h), ser = Object.fromEntries(SLOTS.map((s, k) => [s, COMBOS[i][1][k]])), its = wornAll(), pic = () => { c.clearRect(0, 0, w, h); for (const s of SLOTS) if (!IMG[`${s}_0${ser[s]}`]) onArt(`${s}_0${ser[s]}`, () => { if (cv.isConnected) pic(); }); drawRobot(c, w / 2 - 6, h - 10, (h - 14) / 196 * fitS(ser, 182), ser, { t: 1, shine: shinesOf(its), tint: tintsOf(its) }); }; pic(); cv.style.margin = '0 auto'; const t = el('h3', 'cbname', `「${COMBOS[i][0]}」`); t.id = 'combo-name'; d.append(t, cv, el('p', 'sub', `図鑑の「組み合わせ」に残る。${comboN(S)}/${COMBOS.length}`)); d.style.textAlign = 'center'; });
  SE.up(); setTimeout(() => SE.wake(), 260); buzz(40);
}
function openCombos() {
  modal(`組み合わせ　${comboN(S)}/${COMBOS.length}`, d => { const m = memOf(S), g = el('div', 'cbs'); COMBOS.forEach(([name, q, hint], i) => { const on = m.combo[i], r = el('div', on ? 'ok' : ''), t = el('div', 'cbt'); t.append(el('b', '', on ? name : '？？？'), el('small', '', on ? 'みつけた' : `ヒント：${hint}`)); r.append(t); if (on) { const p = el('div', 'cbp'); SLOTS.forEach((s, k) => { const cv = el('canvas'); p.append(cv); partIcon(cv, `${s}_0${q[k]}`, 34); }); r.append(p); } g.append(r); }); d.append(el('p', 'sub', '決まった5つのパーツをそろえると、名前が見つかる。強さは変わらない。'), g); });
}
