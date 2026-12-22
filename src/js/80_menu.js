// 設定・遊び方・セーブの書き出しと読み込み
function modal(title, fill) { const b = $('mbox'); b.innerHTML = ''; b.append(el('h2', '', title)); const body = el('div', 'mbody'); fill(body); b.append(body); const x = button('とじる', closeModal, 'close'); b.append(x); $('modal').hidden = false; }
function closeModal() { if (document.activeElement) document.activeElement.blur(); $('modal').hidden = true; layout(); if (screen === 'garage') { drawGarage(); guideGarage(); } }
function openSettings() {
  modal('設定', d => {
    const g = el('div', 'opts'), tg = (k, name) => { const b = el('button', '', ''), put = () => { b.textContent = `${name}　${S.opt[k] ? 'ON' : 'OFF'}`; b.setAttribute('aria-pressed', !!S.opt[k]); }; put(); b.id = 'opt-' + k; b.onclick = () => { S.opt[k] = !S.opt[k]; save(); audioOn(); put(); SE.tap(); if (k === 'vib') buzz(40); }; g.append(b); };
    tg('bgm', '音楽'); tg('se', '効果音'); tg('vib', '振動'); d.append(g);
    d.append(el('p', 'sub', '振動は、対応しているスマホだけで働きます（iPhoneは非対応）。'));
    const r = el('div', 'opts'); r.append(button('書き出し・読み込み', openBackup), button('案内をもう一度見る', () => { S.seen = {}; save(); closeModal(); }));
    let arm = 0; const del = el('button', 'danger', 'データを消す'); del.id = 'reset'; del.onclick = () => { if (Date.now() - arm < 4000) { S = JSON.parse(JSON.stringify(DEF)); fresh = false; save(); $('modal').hidden = true; openGarage('armR'); } else { arm = Date.now(); del.textContent = 'もう一度押すと、すべて消えます'; setTimeout(() => { del.textContent = 'データを消す'; }, 4000); } }; r.append(del); d.append(r);
  });
}
// ---- セーブの書き出し：中身を文字にして、写しまちがいを見つける合い印を付ける
const sumOf = s => { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h.toString(36); };
function exportSave() { const u = new TextEncoder().encode(JSON.stringify(S)); let b = ''; for (const c of u) b += String.fromCharCode(c); b = btoa(b); return `TSUGIHAGI.${sumOf(b)}.${b}`; }
function importSave(text) {
  const m = text.replace(/\s/g, '').match(/^TSUGIHAGI\.([0-9a-z]+)\.([A-Za-z0-9+/=]+)$/); if (!m) return { err: 'セーブの文字ではないようです。最初の「TSUGIHAGI」から全部を貼り付けてください。' }; if (sumOf(m[2]) !== m[1]) return { err: '文字が途中で切れているか、変わっています。もう一度コピーしてください。' };
  try {
    const raw = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(m[2]), c => c.charCodeAt(0)))), n = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.floor(+v) || 0)), d = JSON.parse(JSON.stringify(DEF));
    // 知らない項目や、ありえない値は受け取らない
    for (const id in PARTS) { const p = (raw.parts || {})[id]; if (p) d.parts[id] = { t: n(p.t, 0, 5), fill: n(p.fill, 0, 9), stock: n(p.stock, 0, 9999) }; }
    for (const s of SLOTS) { const id = (raw.equip || {})[s]; if (d.parts[id] && PARTS[id].slot === s) d.equip[s] = id; }
    d.screws = n(raw.screws, 0, 1e7); d.lv = n(raw.lv, 0, 99); d.cleared = n(raw.cleared, 0, LAST_STAGE); for (let i = 1; i <= LAST_STAGE; i++) { const k = n((raw.kills || {})[i], 0, 1e6); if (k) { d.kills[i] = k; d.picked[i] = n((raw.picked || {})[i], 0, Math.floor(k / PICK_EVERY)); } }
    for (const id of ['all', ...Object.keys(GUIDE)]) if ((raw.seen || {})[id]) d.seen[id] = 1; d.opt = { ...d.opt, ...S.opt }; return { save: d };
  } catch (e) { return { err: '読み込めませんでした。もう一度コピーしてください。' }; }
}
const about = s => `ステージ${s.cleared}までクリア／ボス撃破 ${Object.values(s.kills).reduce((a, b) => a + b, 0)}回／パーツ ${Object.keys(s.parts).length}個／チューニング Lv${s.lv}`;
function openBackup() {
  modal('セーブの書き出し・読み込み', d => {
    d.append(el('p', 'sub', 'データはこのブラウザの中だけに保存されています。機種変更の前や、ときどき、下の文字をメモ帳などに保存しておくと安心です。'));
    const out = el('textarea'); out.id = 'save-out'; out.readOnly = true; out.rows = 2; out.value = exportSave(); out.onfocus = () => out.select(); const msg = el('p', 'msg', '');
    const cp = button('書き出した文字をコピー', async () => { try { await navigator.clipboard.writeText(out.value); msg.textContent = 'コピーしました。メモ帳などに貼り付けて、保存してください。'; } catch (e) { out.focus(); out.select(); msg.textContent = '自動でコピーできませんでした。選択された文字を、長押しでコピーしてください。'; } }); cp.id = 'save-copy';
    const inp = el('textarea'); inp.id = 'save-in'; inp.rows = 2; inp.placeholder = '読み込むときは、保存しておいた文字をここに貼り付け'; let ready = null; const go = button('読み込む', () => {
      if (ready) { S = ready; fresh = false; save(); SE.up(); $('modal').hidden = true; layout(); openGarage('armR'); return; } const r = importSave(inp.value); if (r.err) { msg.textContent = r.err; return; } ready = r.save; go.textContent = 'いまのデータを消して、これに入れかえる'; go.className = 'danger'; msg.textContent = '読み込むデータ：' + about(r.save); }); go.id = 'save-go'; inp.oninput = () => { ready = null; go.textContent = '読み込む'; go.className = ''; };
    d.append(el('p', '', 'いまのデータ：' + about(S)), out, cp, inp, go, msg);
  });
}
function openHelp() {
  modal('遊び方', d => {
    const h = (t, ...ps) => { d.append(el('h3', '', t)); for (const p of ps) d.append(el('p', '', p)); };
    h('目的', 'ボスの欲しい部位を狙って壊し、パーツをうばって自分のロボに付ける。全5ステージ。');
    h('戦い方', 'ゲージがたまると時間が止まる。行動を1つ選ぶと、時間が動く。強い攻撃ほど、次に動けるまでが長い。', '上の「いま」の線は、自分と敵がいつ動くかの予定。赤い「大」はボスの大技なので、直前にガードを合わせる。', 'どうたいが壊れると負け。ステージの途中では回復しない。');
    h('ドロップ', 'ボスを倒すと、必ずパーツが1個落ちる。壊した部位は3倍落ちやすい。1か所だけ壊すのがいちばん狙いやすい。何も壊さずに倒すと、どうたいが落ちやすい。', '同じボスを10回倒すごとに、好きなパーツを1個選べる。');
    h('強くなる', '同じパーツを重ねると「凸」が上がる（必要な数は 1・2・3・5・10個）。3凸で特性が付く。同じシリーズを3つ、5つとそろえると効果が付く。ネジを使うと、ロボ全体をチューニングできる。負けてもネジはもらえる。');
    d.append(el('h3', '', '相性（攻撃 → 相手の装甲）')); const t = el('table'), row = (...c) => { const r = el('tr'); c.forEach((x, i) => r.append(el(i ? 'td' : 'th', x === '有利' ? 'up' : x === '不利' ? 'down' : '', x))); t.append(r); }; row('', '軽装', '重装', 'バリア'); for (const a in AFF) row(a, ...['軽装', '重装', 'バリア'].map(k => AFF[a][k] > 1 ? '有利' : AFF[a][k] < 1 ? '不利' : '―')); d.append(t);
    h('地形', '脚には得意な地形がある（◎ 速い ／ ○ ふつう ／ △ 遅い）。ステージ選択の画面で、今の装備が合っているか分かる。');
  });
}
function buzz(ms) { if (S.opt.vib && navigator.vibrate) try { navigator.vibrate(ms); } catch (e) { /* 非対応 */ } }
