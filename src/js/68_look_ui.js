// ガレージの「見た目」（塗装・名前・撮影・組み合わせの文字）、街の「依頼」、メニューの「実績」の画面。計算は 18_extra.js
let LK = null;   // { tab, slot, i:色, g:質感, pose, bg, plate }
const LK_TABS = [['paint', '塗装'], ['skin', '姿'], ['name', '名前'], ['photo', '撮影'], ['park', '広場'], ['share', '組み合わせ']];
function openLook(tab) {
  if (screen !== 'garage' && screen !== 'home') { B = null; openGarage(); } LK = LK || { slot: 'body', i: 0, g: 0, pose: 'wave', bg: 'town', plate: true }; if (tab) LK.tab = tab; LK.tab = LK.tab || 'paint';
  modal('ロボの見た目', d => { const nav = el('div', 'lktabs'), box = el('div'); for (const [k, name] of LK_TABS) { const b = button(name, () => { LK.tab = k; put(); }); b.dataset.t = k; nav.append(b); } const put = () => { for (const b of nav.children) b.setAttribute('aria-pressed', b.dataset.t === LK.tab); box.innerHTML = ''; ({ paint: paintPane, skin: skinPane, park: parkPane, name: namePane, photo: photoPane, share: sharePane })[LK.tab](box); }; d.append(nav, box); put(); });
}
// ---- 塗装。塗る前に、左の絵で試せる
function paintPane(box) {
  const g = el('div', 'look'), l = el('div'), r = el('div'), cv = el('canvas', 'pv'), w = tall ? 260 : 200, h = tall ? 190 : 232, slots = el('div', 'lkslots'), pal = el('div', 'pal'), fin = el('div', 'seg fin'), go = el('div', 'lkgo'), note = el('p', 'sub'), now = paintOf(worn(LK.slot)); if (now && LK.for !== LK.slot) { LK.i = now.i; LK.g = now.g; } LK.for = LK.slot;
  const c = fitCanvas(cv, w, h), pic = () => { const its = wornAll(), it = its[LK.slot], tint = { ...tintsOf(its), ...(canPaint(it) ? { [LK.slot]: tintOf(it, `${PAINTS[LK.i].col}|${LK.g}|${PAINTS[LK.i].lit || 0}`) } : {}) }, ser = seriesOf(); c.clearRect(0, 0, w, h); for (const s of SLOTS) if (!IMG[`${s}_0${ser[s]}`]) onArt(`${s}_0${ser[s]}`, () => { if (cv.isConnected) pic(); }); drawRobot(c, w / 2 - 8, h - 14, h / 200 * fitS(ser, 176), ser, { t: 1, shine: shinesOf(its), tint, kai: kaiSet(its) }); };
  const put = () => {
    const it = worn(LK.slot), on = paintOf(it), same = on && on.i === LK.i && on.g === LK.g, ok = canPaint(it); for (const b of slots.children) b.setAttribute('aria-pressed', b.dataset.s === LK.slot); for (const b of pal.children) b.setAttribute('aria-pressed', +b.dataset.i === LK.i); for (const b of fin.children) b.setAttribute('aria-pressed', +b.dataset.g === LK.g);
    b1.textContent = same ? '塗ってある' : `塗る　ネジ${PAINT_COST}`; b1.disabled = !ok || same || S.screws < PAINT_COST; b2.disabled = !on; note.textContent = !ok ? 'コラボのパーツは、塗れない。' : `${partName(it)}：${PAINTS[LK.i].name}・${FINISH[LK.g]}　ネジ ${S.screws.toLocaleString()}`; pic();
  };
  for (const s of SLOTS) { const b = button(SLOT_NAME[s], () => { LK.slot = s; const q = paintOf(worn(s)); if (q) { LK.i = q.i; LK.g = q.g; } LK.for = s; put(); }); b.dataset.s = s; slots.append(b); }
  PAINTS.forEach((p, i) => { const ok = paintOpen(S, i), b = button(ok ? p.name : `依頼${p.need}`, () => { LK.i = i; put(); }); b.dataset.i = i; b.style.setProperty('background', p.col, 'important'); b.disabled = !ok; b.setAttribute('aria-label', ok ? p.name : `${p.name}（依頼を${p.need}件かなえると使える）`); pal.append(b); });
  FINISH.forEach((n, i) => { const b = button(n, () => { LK.g = i; put(); }); b.dataset.g = i; fin.append(b); });
  const after = () => { save(); put(); const its = wornAll(); if (screen === 'garage' && bot) bot.tint = tintsOf(its); }, b1 = button('', () => { if (!paint(S, worn(LK.slot), LK.i, LK.g)) return; SE.up(); buzz(25); after(); }, 'main'), b2 = button('元に戻す', () => { delete worn(LK.slot).c; SE.equip(); after(); }); b1.id = 'paint-go'; b2.id = 'paint-off';
  go.append(b1, b2); l.append(cv); r.append(slots, pal, fin, note, go, el('p', 'sub', '強さは変わらない。元に戻すのは、ただ。')); g.append(l, r); box.append(g); put();
}
// ---- 名前と称号
function namePane(box) {
  const g = el('div', 'nmp'), i = el('input', 'lkin'), b = button('決める', () => { S.name = robotNameOk(i.value); i.value = S.name; save(); toast(S.name ? `「${S.name}」に決めた` : '名前を消した'); }, 'go2'); g.style.cssText = 'display:flex;flex-direction:column;gap:9px'; i.id = 'robo-name'; i.maxLength = 20; i.value = S.name || ''; i.placeholder = `ロボの名前（${ROBO_NAME}文字まで）`; i.setAttribute('aria-label', 'ロボの名前'); b.id = 'name-go';
  g.append(i, b, el('p', 'sub', '名前は、ホーム・必殺のカットイン・結果の画面に出る。称号は、メニューの「実績」で選べる。')); const a = button('称号を選ぶ', () => openMenu('ach')); g.append(a); box.append(g);
}
// ---- 撮影
const SHOT_POSE = { wave: '手をふる', guts: 'ガッツ', salute: 'けいれい', weapon: '武器をかまえる', aim: 'ねらう', swing: 'ふりまわす', dance: 'おどる', hop: 'とぶ', bow: 'おじぎ', proud: 'むねをはる', laugh: 'わらう', turn: 'ふりむく', look: '見まわす', tilt: '首をかしげる', doze: 'いねむり' };
const shotBgs = () => [['town', '街'], ...(OPEN.week ? [['week', '広場']] : []), ...(hutOpen(S) ? [['gacha', 'ガチャ小屋']] : []), ...Array.from({ length: Math.min(LAST_STAGE, S.cleared + 1) }, (_, i) => [String(i + 1), STAGES[i + 1].name])];
function drawShot(c, w, h) {
  const its = wornAll(), ser = seriesOf(), im = IMG['bg_' + LK.bg], k = h / 360; c.save(); c.clearRect(0, 0, w, h); if (im) { const q = Math.max(w / im.width, h / im.height); c.drawImage(im, (w - im.width * q) / 2, h - im.height * q, im.width * q, im.height * q); } else { c.fillStyle = '#2c4a58'; c.fillRect(0, 0, w, h); }
  const ps = idleOf(1.2, ser, 0, { act: [LK.pose, .42] }); glow(c, w / 2, h * .55, 170 * k, '255,240,210', .28); drawRobot(c, w / 2 - 10 * k, h - 34 * k, 1.75 * k * fitS(ser, 172), ser, { t: 1.2, shine: shinesOf(its), tint: tintsOf(its), kai: kaiSet(its), pose: ps });
  if (LK.plate) { const x = 16 * k, y = h - 66 * k; c.fillStyle = 'rgba(22,33,43,.86)'; c.beginPath(); c.roundRect(x, y, 214 * k, 50 * k, 12 * k); c.fill(); c.textAlign = 'left'; c.fillStyle = '#ffd98a'; c.font = `900 ${12 * k}px ${FONT}`; c.fillText(S.title && ACHS[S.title] ? ACHS[S.title].title : `Lv${S.rl}`, x + 14 * k, y + 18 * k); c.fillStyle = '#fff'; c.font = `900 ${20 * k}px ${FONT}`; c.fillText(S.name || 'ツギハギのロボ', x + 14 * k, y + 40 * k); c.textAlign = 'right'; c.font = `900 ${13 * k}px ${FONT}`; c.lineWidth = 4 * k; c.lineJoin = 'round'; c.strokeStyle = 'rgba(22,33,43,.8)'; c.strokeText('ツギハギロボ！', w - 14 * k, h - 16 * k); c.fillText('ツギハギロボ！', w - 14 * k, h - 16 * k); }
  c.restore();
}
function photoPane(box) {
  const w = tall ? W - 56 : 352, h = Math.round(w * 9 / 16), g = el('div'), cv = el('canvas', 'photo'), c = fitCanvas(cv, w, h), pic = () => { if (!cv.isConnected && box.isConnected) return; if (!IMG['bg_' + LK.bg]) onArt('bg_' + LK.bg, pic); const ser = seriesOf(); for (const s of SLOTS) if (!IMG[`${s}_0${ser[s]}`]) onArt(`${s}_0${ser[s]}`, pic); drawShot(c, w, h); };
  if (!shotBgs().some(b => b[0] === LK.bg)) LK.bg = 'town'; g.style.cssText = tall ? 'display:flex;flex-direction:column;gap:7px' : 'display:grid;grid-template-columns:352px minmax(0,1fr);gap:12px;align-items:start'; cv.id = 'photo'; cv.style.width = w + 'px'; const r = el('div'); r.style.cssText = 'display:flex;flex-direction:column;gap:7px;min-width:0';
  const row = (name, key, a) => { const q = el('div', 'pick1'); for (const [k, t] of a) { const b = button(t, () => { LK[key] = k; for (const e of q.children) e.setAttribute('aria-pressed', e.dataset.k === String(k)); pic(); }); b.dataset.k = k; b.setAttribute('aria-pressed', String(k) === String(LK[key])); q.append(b); } r.append(el('span', 'sub', name), q); };
  row('ポーズ', 'pose', Object.entries(SHOT_POSE)); row('背景', 'bg', shotBgs()); row('名札', 'plate', [[true, 'あり'], [false, 'なし']]);
  const bt = el('div', 'lkgo'), sv = button('画像を保存', () => shotFile(f => { if (NATIVE) { nativePhoto(f, false); return; } const a = el('a'), u = URL.createObjectURL(f); a.href = u; a.download = f.name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000); toast('画像を保存した'); }), 'main'), sh = button('送る', () => shotFile(f => { if (NATIVE) { nativePhoto(f, true); return; } navigator.share({ files: [f] }).catch(() => {}); })); sv.id = 'photo-save'; sh.id = 'photo-share'; bt.append(sv); if (canShareFile()) bt.append(sh); else bt.style.gridTemplateColumns = '1fr'; if (tall) { r.append(bt); g.append(cv, r); } else { const l = el('div'); l.style.cssText = 'display:flex;flex-direction:column;gap:6px'; l.append(cv, bt); g.append(l, r); } box.append(g); pic();
}
function canShareFile() { if (NATIVE) return true; try { return !!(navigator.share && navigator.canShare && navigator.canShare({ files: [new File([''], 'a.png', { type: 'image/png' })] })); } catch (e) { return false; } }
function shotFile(fn) { const cv = document.createElement('canvas'); cv.width = 1280; cv.height = 720; drawShot(cv.getContext('2d'), 1280, 720); SE.shot(); try { cv.toBlob(b => { if (!b) { toast('画像を作れませんでした'); return; } cntUp(S, 'shot'); save(); achNews(); fn(new File([b], 'tsugihagi-robo.png', { type: 'image/png' })); }, 'image/png'); } catch (e) { toast('この環境では、画像を作れませんでした'); } }
// ---- 組み合わせの文字
function sharePane(box) {
  const g = el('div'), o = el('textarea', 'lkin'), i = el('textarea', 'lkin'), msg = el('p', 'sub'), info = '友だちのロボの「影」と、1戦だけ勝負できる。勝っても負けても、パーツやネジは動かない。', cp = button('コピー', () => { const done = () => toast('コピーした'); if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(o.value).then(done, () => { o.select(); document.execCommand('copy'); done(); }); else { o.select(); document.execCommand('copy'); done(); } }), go = button('影と勝負する', () => { GA = null; const s = readShare(i.value); if (!s) { msg.textContent = '読めない文字でした。最初の「TGHG1」から最後まで、貼り付けてください。'; SE.miss(); return; } startShade(i.value); }, 'go2');
  g.style.cssText = 'display:flex;flex-direction:column;gap:7px'; o.id = 'share-out'; i.id = 'share-in'; go.id = 'share-go'; o.readOnly = true; o.value = shareText(S, wornAll()); i.oninput = () => { msg.textContent = info; }; i.placeholder = '友だちの文字を、ここに貼り付ける'; msg.textContent = info;
  g.append(el('h3', '', 'いまの組み合わせ'), o, cp, el('h3', '', '友だちの組み合わせ'), i, go, msg); palRows(g); box.append(g);
}
function startShade(text) { const sh = readShare(text); if (!sh) return false; $('modal').hidden = true; const st = Math.max(1, S.cleared); lastRun = { stage: st, direct: true, hard: false, ride: 'shade', shade: text }; enter({ stage: st, direct: true, def: shadeDef(S, sh), keep: GA && GA.keep }); return true; }
function endShade(win) {
  if (gauntEnd(win)) return;
  const text = lastRun.shade, name = B.def.boss.name; B = null; if (win) { cntUp(S, 'shade'); save(); achNews(); } const box = resBox('week'), bt = el('div', 'btns'); box.append(el('h2', '', win ? '影に勝った！' : '影は強かった…'), el('p', 'big', name), el('p', '', win ? 'こんどは、自分の組み合わせを送ってみよう。' : '装備を変えて、もう一度ためしてみよう。')); bt.append(button('もう一度', () => startShade(text), 'main'), button('組み合わせへ', () => openLook('share')), button('ガレージへ', () => openGarage())); box.append(bt);
}
// ---- 住民の依頼
const reqCtx = (k, o) => ({ k, its: wornAll(), B, n: V.cnt, broke: [], ...o }), reqNews = a => { for (const i of a) { const p = reqPay(S); toast(`依頼をかなえた！　ネジ ＋${p.screws}・資材 ＋${p.mats}`, true); } const n = reqDone(S), was = n - a.length, q = PAINTS.find(p => p.need && was < p.need && n >= p.need); if (q) toast(`新しい塗装の色「${q.name}」が使える！`, true); };
function putReqBtn() { $('toreq').textContent = reqDone(S) >= REQS.length ? '依頼 完了' : `依頼 ${reqDone(S)}/${REQS.length}`; }
function openReqs() {
  modal('住民の依頼', d => {
    const l = el('div', 'reqs'), now = reqNow(S), pay = reqPay(S); for (const i of now) { const [, n, text] = REQS[i], x = el('div'), cv = el('canvas'), t = el('div'), src = reqFrom(S, i), c = fitCanvas(cv, 52, 46), pic = () => { c.clearRect(0, 0, 52, 46); drawMob(c, 26, 44, .56, { t: 0 }, src); }; pic(); if (!IMG['mob_' + src]) onArt('mob_' + src, pic); t.append(el('small', '', `${STAGES[src].mob.name}より`), el('span', '', text)); x.append(cv, t, el('em', '', `${reqsOf(S).p[i] || 0}/${n}`)); l.append(x); }
    if (!now.length) l.append(el('p', '', reqDone(S) >= REQS.length ? '全部の依頼をかなえた！　町のみんなが、よろこんでいる。' : '先のステージへ進むと、新しい依頼がとどく。')); const next = PAINTS.find(p => p.need > reqDone(S));
    d.append(l, el('p', 'sub', `1件かなえるごとに、ネジ${pay.screws}と資材${pay.mats}。期限はない。かなえた依頼 ${reqDone(S)}/${REQS.length}件${next ? `。あと${next.need - reqDone(S)}件で、塗装の色「${next.name}」` : ''}`));
  });
}
// ---- 実績と称号
function achNews() { const a = achCheck(S); if (!a.length) return; save(); setTimeout(() => toast(a.length > 1 ? `実績を${a.length}こ達成！　称号が選べる` : `実績「${ACHS[a[0]].name}」　称号「${ACHS[a[0]].title}」`, true), 900); }
function achPane(d) {
  achCheck(S); save(); const n = Object.keys(S.ach).filter(k => ACHS[k]).length, g = el('div', 'achs'), keys = Object.keys(ACHS).filter(k => (OPEN.moon || k !== 'c25') && (OPEN.week || !/^d/.test(k)) && (OPEN.gacha || k !== 'l5')); d.append(el('p', '', `達成 ${n}/${keys.length}　　いまの称号：${S.title && ACHS[S.title] ? ACHS[S.title].title : 'なし'}`), el('p', 'sub', '達成した実績を押すと、その称号を名のれる。もう一度押すと外す。'));
  for (const k of keys) { const a = ACHS[k], ok = !!S.ach[k], b = button(ok ? a.title : '？？？', () => { S.title = S.title === k ? '' : k; save(); openMenu('ach'); }); b.disabled = !ok; b.dataset.k = k; b.setAttribute('aria-pressed', S.title === k); b.append(el('small', '', ok ? a.name : `${a.name}（${Math.min(a.need, a.now(S))}/${a.need}）`)); g.append(b); } d.append(g);
}
