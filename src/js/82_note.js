// ルルのノートの画面。メニューの「遊び方」と、各画面の「？」で使う。項目の表は 24_note.js、図は 61_figs.js
const NB = { cat: 'fight', q: '' };   // 見ていた分類と、探した言葉
const drillHit = q => { const a = String(q).split(/[\s　]+/).map(noteKey).filter(Boolean); return DRILLS.map((l, i) => i + 1).filter(n => a.length && a.every(w => noteKey(DRILLS[n - 1].name + DRILLS[n - 1].key).includes(w))); };
function notePane(d) {
  d.classList.add('note'); const s = el('input'), nav = el('div', 'chips ncats'), g = el('div', 'notes'), info = el('p', 'sub ninfo');
  const card = n => { const ok = noteOpen(n), b = button('', () => openNote(n.id), ok ? '' : 'lock'); b.dataset.id = n.id; b.append(el('b', '', n.name), el('small', '', brk(ok ? n.lines[0] : n.when))); return b; };
  const les = n => { const l = DRILLS[n - 1], ok = S.drill && S.drill.ok[n], b = button('', () => openDrill(n, 'note'), 'les' + (ok ? ' got' : '')); b.dataset.n = n; b.append(el('b', '', `${n}　${l.name}`), el('small', '', brk(l.key))); if (ok) b.append(el('i', '', '✓')); return b; };
  const put = () => {
    const q = noteFind(NB.q); for (const b of nav.children) b.setAttribute('aria-pressed', !q && b.dataset.c === NB.cat); g.innerHTML = '';
    if (q) { const l = drillHit(NB.q); info.textContent = q.length + l.length ? `「${NB.q.trim()}」で、${q.length + l.length}個 見つかりました` : `「${NB.q.trim()}」は、見つかりませんでした。ほかの言葉で、ためしてみてください`; g.append(...q.map(card), ...l.map(les)); return; }
    if (NB.cat === 'drill') { info.textContent = '貸し出しのロボで、いつでもやり直せます。いまのパーツやネジは変わりません'; for (let n = 1; n <= DRILL_N; n++) g.append(les(n)); return; }
    info.textContent = '押すと、図と説明が出ます'; g.append(...noteList().filter(n => n.cat === NB.cat).map(card));
  };
  s.type = 'text'; s.id = 'note-q'; s.value = NB.q; s.placeholder = '言葉で探す（例：ガード、★、重さ）'; s.autocomplete = 'off'; s.enterKeyHint = 'search'; s.setAttribute('aria-label', 'ノートを言葉で探す'); s.oninput = () => { NB.q = s.value; put(); }; s.onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) s.blur(); };
  for (const [k, name] of NOTE_CAT) { const b = button(name, () => { NB.cat = k; NB.q = s.value = ''; put(); }); b.dataset.c = k; nav.append(b); } d.append(s, nav, info, g); put();
}
// 1項目。図か動く見本と、3行までの文。くわしい数字は「くわしく」で開く。ids は「？」から来たとき、その画面のほかの項目
function openNote(id, ids = null) {
  const n = NOTE.find(x => x.id === id); if (!n) return; const ok = noteOpen(n);
  modal(n.name, d => {
    d.classList.add('nbox'); if (ids) { const r = el('div', 'chips ntabs'); for (const k of ids) { const m = NOTE.find(x => x.id === k); if (!m || !noteOpen(m) || (m.hide && m.hide())) continue; const b = button(m.name, () => openNote(k, ids), k === id ? 'sel' : ''); b.dataset.id = k; r.append(b); } d.append(r); requestAnimationFrame(() => { const on = r.querySelector('.sel'); if (on) r.scrollLeft = on.offsetLeft - r.offsetLeft - 40; }); }
    if (!ok) { d.append(el('p', 'msg', n.when)); return; } const r = el('div', 'nrow'), f = el('div', 'nfig'), t = el('div', 'nlines'), more = n.more(); f.append(n.fig()); for (const l of n.lines) t.append(el('p', '', brk(l))); r.append(f, t); d.append(r);
    const bt = el('div', 'opts nbtns'), box = el('div', 'nmore'); box.hidden = true;
    if (more.length) { const b = button('くわしく', () => { box.hidden = !box.hidden; b.textContent = box.hidden ? 'くわしく' : 'とじる'; b.setAttribute('aria-expanded', !box.hidden); if (!box.hidden) box.scrollIntoView({ block: 'nearest' }); }); b.id = 'note-more'; b.setAttribute('aria-expanded', false); bt.append(b); for (const m of more) if (Array.isArray(m)) { box.append(el('h3', '', m[0])); for (const x of m.slice(1)) box.append(el('p', '', x)); } else box.append(typeof m === 'string' ? el('p', '', m) : m); }
    if (n.drill && screen === 'menu') { const b = button(`練習場でためす（${n.drill}課）`, () => { $('modal').hidden = true; NB.cat = 'drill'; openDrill(n.drill, 'note'); }); b.id = 'note-drill'; bt.append(b); } if (bt.children.length) d.append(bt); d.append(box);
  });
}
// 各画面の「？」
function bindNote() { for (const k in NOTE_AT) { const b = $('q-' + k); b.onclick = () => { audioOn(); SE.tap(); openNote(NOTE_AT[k][0], NOTE_AT[k]); }; } for (const [q, id] of [['setfx', 'set'], ['load', 'load']]) $(q).onclick = () => { audioOn(); SE.tap(); openNote(id, NOTE_AT.garage); }; }
