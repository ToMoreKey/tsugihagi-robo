// 熟練の画面。計算は 12_item.js（addMs など）、数は 10_data.js の MASTER
let msGot = [];   // いまの戦いで伸びたジャンル。結果の画面に出す
const MS_TEXT = { 必殺: '必殺を使う', スキル: 'あたまのスキルを使う', ガード: 'ガードで攻撃を受ける' }, msPct = lv => Math.round(msRate(lv) * 100);
const msEff = (k, lv) => k === 'ガード' ? `受けるダメージ −${msPct(lv)}%` : `${k === 'スキル' ? '効果' : '威力'} ＋${msPct(lv)}%`;
const msMore = k => k === 'スキル' ? `Lv10で、再使用も−${MASTER.cool}秒` : k === 'ガード' ? 'Lv10で、「ぴったり」が出しやすい' : '';
function msFill(n) { const i = el('i'), u = el('u'); u.style.width = msBar(n) * 100 + '%'; i.append(u); return i; }
// 結果の画面の1行。使ったジャンルだけを出す。押すと一覧
function msRow() {
  if (!msGot.length) return ''; const r = el('button', 'msrow'); r.setAttribute('aria-label', '熟練を見る'); r.append(el('span', '', '熟練'));
  for (const q of msGot) { const lv = msLv(q.b), c = el('em', q.up ? 'up' : ''); c.append(el('b', '', `${q.k}${lv}${q.up ? '！' : ''}`), msFill(q.b)); r.append(c); } r.onclick = () => { audioOn(); SE.tap(); openMaster(); }; return r;
}
function openMaster() {
  if (!S.seen.ms) { S.seen.ms = 1; save(); const e = document.querySelector('#rl .dot'); if (e) e.remove(); }
  modal('熟練', d => {
    d.append(el('p', '', '同じジャンルの行動を使うほど、伸びます。パーツを付け替えても、減りません。')); const g = el('div', 'mslist'); d.append(g);
    for (const k of MASTER.kinds) { const n = S.ms[k], lv = msLv(n), top = lv >= MASTER.max, r = el('div', top ? 'top' : ''); r.dataset.k = k; r.append(el('b', '', k), el('span', 'lv', `Lv${lv}`), msFill(n), el('strong', '', msEff(k, lv)), el('small', '', top ? 'いちばん上です' : `${MS_TEXT[k] || `${k}の腕を使う`}　あと${MS_AT[lv] - n}`)); if (msMore(k)) r.append(el('small', 'more', msMore(k))); g.append(r); }
    d.append(el('p', 'sub', `負けた戦いでも、AUTOでも、同じだけ伸びます。1戦で伸びる量には、上限があります。いちばん上は、Lv${MASTER.max}です。`));
  });
}
// ガレージの、ロボLvの横
function msChip(box) { const b = el('button', 'msbtn', '熟練'); b.id = 'tomaster'; if (!S.seen.ms) b.append(el('span', 'dot')); b.onclick = e => { e.stopPropagation(); audioOn(); SE.tap(); openMaster(); }; box.append(b); }
