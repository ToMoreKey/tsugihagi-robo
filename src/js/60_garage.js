// ガレージ（付け替え・★・強化）とステージ選択。gSel は選んでいるパーツの番号
const withStars = (e, x) => { e.prepend(el('i', 'st', stars(x.t)), ' '); return e; };   // Lvの前に★を付ける
let gSlot = 'armR', gSel = 0;
const worn = slot => ride ? ride[slot] : itemOf(S, S.equip[slot]), wornAll = () => Object.fromEntries(SLOTS.map(s => [s, worn(s)]));
const shinesOf = (its, few = false) => Object.fromEntries(SLOTS.map(s => { const q = shineOf(its[s]); return [s, q && { ...q, few }]; })), tintsOf = its => Object.fromEntries(SLOTS.map(s => { const id = its[s].u && its[s] === worn(s) && skinId(s); return [s, id && isGuest(PARTS[id].series) ? null : tintOf(its[s])]; }));
const kaiSet = its => Object.fromEntries(SLOTS.map(s => [s, !!its[s].k]));
const costOf = it => costFor(S, it);
const SORTS = ['系列順', '新しい順', '育てた順'];
// from：エリアの途中から付け替えに来たときは 'trip'。左上のボタンで、そのまま道のりへ戻る
let gFrom = '';
// 装備セットのボタン。done は切り替えたあとの描き直し。ガレージの外では、作ってあるセットだけを出す
let toastT = 0;
// 下のお知らせ。続けて来たら、順番に出す（同じ文は重ねない）
const toastQ = [];
const toastLate = new Set();   // 窓が閉じるまで待つお知らせ（実績・依頼・目標）
function toast(t, late) { if (toastQ.includes(t)) return; if (late) toastLate.add(t); toastQ.push(t); if (toastQ.length > 5) toastQ.splice(1, 1); if (toastQ.length === 1) toastShow(); }
function toastShow() {
  const e = $('toast'); clearTimeout(toastT); if (!toastQ.length) { e.hidden = true; return; }
  if (['battle', 'talk', 'start'].includes(screen) || $('steal') || (!$('modal').hidden && toastLate.has(toastQ[0]))) { e.hidden = true; toastT = setTimeout(toastShow, 400); return; }   // 戦闘・会話・うばう演出のあいだと、窓が開いているあいだは待つ
  e.textContent = toastQ[0]; e.hidden = false; toastPlace(e); toastT = setTimeout(() => { toastLate.delete(toastQ.shift()); toastShow(); }, toastQ.length > 1 ? 1500 : 2200);
}
// 画面の中の場所（回して見せているときも、ゲームの座標で返す）
function gameRect(e) {
  const g = $('game').getBoundingClientRect(), r = e.getBoundingClientRect(), k = (spin ? g.width / H : g.width / W) || 1;
  return spin > 0 ? { x: (r.top - g.top) / k, y: (g.right - r.right) / k, w: r.height / k, h: r.width / k } : spin < 0 ? { x: (g.bottom - r.bottom) / k, y: (r.left - g.left) / k, w: r.height / k, h: r.width / k } : { x: (r.left - g.left) / k, y: (r.top - g.top) / k, w: r.width / k, h: r.height / k };
}
// いま出ているロボの、顔のあたり
function faces() {
  if (!$('modal').hidden) return []; const a = screen === 'home' ? [hbot, hport] : screen === 'garage' ? [bot] : screen === 'stage' ? [port] : screen === 'special' ? figs : [];
  return a.filter(q => q && q.c && q.c.canvas.isConnected).map(q => { const g = gameRect(q.c.canvas), k = q.s * fitS(q.ser, q.max); return { x: g.x + q.x - 34 * k, y: g.y + q.y - 168 * k, w: 68 * k, h: 82 * k, v: 2 }; });
}
// お知らせは、ボタンや文字、ロボの顔となるべく重ならない場所に出す。上のまん中を優先する
function toastPlace(e) {
  const root = $('modal').hidden ? $(screen) : $('mbox'), hit = [...root.querySelectorAll('button:not(.lot,.hot),.lot div,.back,h1,h2,h3,dl div,.stats div,p,.nj,li,small,textarea,input'), $('guide')].filter(q => q.offsetWidth && !q.closest('[hidden]')).map(q => ({ ...gameRect(q), v: /^(BUTTON|INPUT|TEXTAREA|H1|H2|H3)$/.test(q.tagName) || q.id === 'guide' || q.parentNode.classList.contains('lot') ? 5 : 1 })), w = e.offsetWidth, h = e.offsetHeight; hit.push(...faces()); let best = 1e9, bx = 0, by = 0;
  for (let y = 8; y <= H - h - 8; y += 7) for (const u of [.5, 0, 1, .25, .75, .12, .38, .62, .88]) { const x = 10 + (W - w - 20) * u; let s = y * 4 + (u === .5 ? 0 : u % 1 ? 320 : 160); for (const q of hit) { const a = Math.min(x + w, q.x + q.w) - Math.max(x, q.x), b = Math.min(y + h, q.y + q.h) - Math.max(y, q.y); if (a > 0 && b > 0) s += a * b * q.v; } if (s < best) { best = s; bx = x; by = y; } }
  e.style.left = Math.round(bx) + 'px'; e.style.top = Math.round(by) + 'px';
}
const setName = i => (S.names || [])[i] || `セット${i + 1}`;
function setBar(done, all) {
  const box = el('div', 'sets'), use = S.sets.map((_, i) => i).filter(i => all || setHas(S, i)); if (!all && use.length < 2) { box.hidden = true; return box; } box.append(el('span', '', '装備'));
  for (const i of use) { const b = el('button', (i === S.set ? 'sel' : '') + (setHas(S, i) ? '' : ' none'), setHas(S, i) ? S.names[i] || i + 1 : '＋'); b.dataset.set = i; b.classList.toggle('named', setHas(S, i) && !!S.names[i]); b.setAttribute('aria-label', `装備セット${i + 1}${S.names[i] ? '「' + S.names[i] + '」' : ''}${setHas(S, i) ? '' : '（空）'}`); b.setAttribute('aria-current', i === S.set);
    b.onclick = () => { audioOn(); if (i === S.set) { SE.tap(); if (all) openSet(i); return; } const copy = useSet(S, i); save(); SE.equip(); buzz(30); toast(copy ? `セット${i + 1}を作った。いまの装備から付け替えよう` : `「${setName(i)}」に切り替えた`); done(); }; box.append(b); }
  return box;
}
function openSet(i) {
  modal(`装備セット${i + 1}`, d => {
    const r = el('div', 'nameset'), inp = el('input'), put = t => { S.names[i] = setNameOk(t); save(); }; inp.type = 'text'; inp.id = 'set-name'; inp.value = S.names[i]; inp.placeholder = `名前（${NAME_MAX}文字まで）`; inp.autocomplete = 'off'; inp.enterKeyHint = 'done'; inp.setAttribute('aria-label', 'セットの名前');
    inp.oninput = () => put(inp.value); inp.onchange = () => { inp.value = S.names[i]; }; inp.onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) inp.blur(); }; r.append(inp); for (const t of ['ボス用', '周回用', '格闘', '射撃', '守り']) r.append(button(t, () => { put(t); inp.value = t; })); d.append(r);
    const g = el('div', 'goods setview'); for (const s of SLOTS) { const it = worn(s), x = el('div'), cv = el('canvas'); x.append(cv, el('b', '', partName(it)), withStars(el('small', '', `Lv${tuneLv(it)}`), it)); partIcon(cv, it.p, 54, tintOf(it)); g.append(x); } d.append(g);
    d.append(el('p', 'sub', '付け替えると、このセットに自動で残る。セットに入っているパーツは、材料や分解の一覧に出てこない。'));
    const b = button('このセットを空にする', () => { clearSet(S, i); save(); closeModal(); toast(`空にして、「${setName(S.set)}」に切り替えた`); }, 'danger'); b.id = 'set-clear'; b.disabled = !S.sets.some((e, n) => n !== i && e); d.append(b); if (b.disabled) d.append(el('p', 'sub', 'ほかのセットを作ると、空にできる。'));
  });
}
function openGarage(slot, from) {
  gFrom = from === 'trip' && S.trip ? 'trip' : ''; if (SLOT_NAME[slot]) gSlot = slot; gSel = S.equip[gSlot]; const np = !seen('equip') && seen('start') && newPart(); if (np) { gSlot = PARTS[np.p].slot; gSel = np.u; }
  setRobo(S); B = null; bgm('garage'); show('garage'); drawGarage(); guideHide(); tipNow();
}
function drawGarage(anim) {
  setTimeout(() => { if (screen === 'garage' && $('modal').hidden) comboCheck(); }, 450);
  if (!itemOf(S, gSel)) gSel = S.equip[gSlot]; const its = wornAll(), slim = W < 840, w = tall ? 366 : slim ? 270 : 316, bh = tall ? Math.max(196, Math.min(262, H * .31)) : 290, back = $('gback');
  $('garage').style.setProperty('--bh', bh + 'px'); bot = { c: fitCanvas($('gcv'), w, bh), w, h: bh, x: tall ? 156 : w / 2 + (slim ? 8 : 10), y: bh - (tall ? 26 : 18), s: tall ? Math.min(1.6, (bh - 58) / 158) : slim ? 1.42 : 1.55, max: tall || slim ? 188 : 172, ser: seriesOf(), shine: shinesOf(its), tint: tintsOf(its), kai: kaiSet(its), pop: anim && anim !== 'all' && CALM ? { slot: anim, k: 0 } : null, sew: anim && anim !== 'all' && !CALM ? { slot: anim, k: 0 } : null, cheer: anim === 'all' ? .7 : 0 };
  const box = $('slots'); box.innerHTML = '';
  for (const s of SLOTS) {
    const it = its[s], b = el('button', s === gSlot ? 'sel' : ''), cv = el('canvas'), e = el('em'); b.dataset.s = s; e.append(el('i', 'st', stars(it.t))); b.append(el('b', '', SLOT_NAME[s]), cv, e); partIcon(cv, it.p, 38, tintOf(it)); b.setAttribute('aria-label', `${SLOT_NAME[s]} ${partName(it)}`);
    if (S.items.some(x => x.w && PARTS[x.p].slot === s)) b.append(el('i', 'dot')); b.onclick = () => { audioOn(); SE.tap(); gSlot = s; fil.art = ''; if (!['armR', 'armL'].includes(s) || !['格闘', '射撃', 'ビーム'].includes(fil.type)) fil.type = ''; if (fil.q && !QUIRKS[fil.q].at.includes(s)) fil.q = ''; gSel = S.equip[s]; drawGarage(); }; box.append(b);
  }
  $('gsets').replaceChildren(setBar(() => { gSel = S.equip[gSlot]; drawGarage('all'); }, true)); drawList(); drawSet(its); drawDetail(); drawLoad(its); lvLine($('rl')); msChip($('rl')); putScrews(); back.classList.toggle('trip', !!gFrom); back.textContent = gFrom ? '続きへ' : 'ホームへ';
  const owed = KEYS.find(k => picksOwed(S, k) > 0); $('pick').hidden = !owed; $('pick').onclick = () => { audioOn(); pickScreen(owed); }; $('sort').textContent = SORTS[S.opt.sort] || SORTS[0]; $('filter').textContent = filOn() ? `絞り中${filOn()}` : '絞る'; $('filter').classList.toggle('on', filOn() > 0); { const t = el('span'); t.append('自動', el('wbr'), '重ね'); $('tostack').replaceChildren(t, el('small', '', S.opt.stack ? 'する' : 'しない')); } $('tostack').classList.toggle('on', !!S.opt.stack); $('tostack').classList.toggle('mini', !!tall && bh < 234);   // 低い画面では、装備セットの空いたマスに入れる
}
// 手持ちの一覧。まだ持っていないパーツは、下に「だれが落とすか」を出す
// 絞りこみ。部位を変えても、その部位に合う条件だけ残す。セーブには残さない
const fil = { type: '', art: '', q: '', t: -1, fav: false }, filClear = () => { fil.type = fil.art = fil.q = ''; fil.t = -1; fil.fav = false; };
const actOf = p => p.art ? ARTS[p.art].name : p.pas ? TRAITS[p.pas].name : p.act || '', typeOf0 = p => p.type && p.art ? p.type : p.armor || '';
const filOn = () => [fil.type, fil.art, fil.q, fil.t >= 0, fil.fav].filter(Boolean).length;
const filHit = x => { const p = PARTS[x.p]; return (!fil.type || typeOf0(p) === fil.type) && (!fil.art || actOf(p) === fil.art) && (!fil.q || quirkList(x).includes(fil.q)) && (fil.t < 0 || x.t === fil.t) && (!fil.fav || !!x.h); };
function openFilter() {
  const its = S.items.filter(x => PARTS[x.p].slot === gSlot), uniq = a => [...new Set(a.filter(Boolean))];
  modal('パーツを絞りこむ', d => {
    d.classList.add('fil'); const foot = el('div', 'opts duo2'), n = button('', closeModal, 'go2'), put = () => { d.querySelectorAll('button[data-k]').forEach(b => b.setAttribute('aria-pressed', String(fil[b.dataset.k]) === b.dataset.v)); n.textContent = `${its.filter(filHit).length}個を見る`; };
    const row = (t, k, a, off) => { if (!a.length) return; const g = el('div', 'chips wrap'); for (const [v, s] of a) { const b = button(s, () => { fil[k] = fil[k] === v ? off : v; put(); }); b.dataset.k = k; b.dataset.v = v; g.append(b); } d.append(el('h3', '', t), g); };
    row(gSlot === 'body' ? '装甲' : '攻撃タイプ', 'type', uniq(its.map(x => typeOf0(PARTS[x.p]))).map(v => [v, v]), '');
    row('★', 't', uniq(its.map(x => String(x.t))).sort().map(v => [+v, '★' + v]), -1); row('お気に入り', 'fav', [[true, 'お気に入りだけ']], false);
    row(gSlot === 'body' || gSlot === 'legs' ? '特徴' : gSlot === 'head' ? 'スキル' : 'わざ', 'art', uniq(its.map(x => actOf(PARTS[x.p]))).map(v => [v, v]), ''); row('クセ', 'q', uniq(its.flatMap(quirkList)).map(v => [v, QUIRKS[v].name]), '');
    const c = button('条件をはずす', () => { filClear(); put(); }); c.id = 'fil-clear'; n.id = 'fil-go'; foot.append(c, n); put(); return foot;
  });
}
const grown = x => x.t * 100 + tuneLv(x) * 10 + (x.f || 0);
// 札の絵は、見えるところまで来たときに描く。何百個あっても重くしないため
let icoEye = null; const icoDo = new WeakMap();
function lazyIcon(root, cv, fn) { if (!window.IntersectionObserver) { fn(); return; } if (!icoEye) icoEye = new IntersectionObserver(a => { for (const e of a) if (e.isIntersecting) { const f = icoDo.get(e.target); icoEye.unobserve(e.target); if (f) f(); } }, { root, rootMargin: '160px' }); icoDo.set(cv, fn); icoEye.observe(cv); }
function drawList() {
  const list = $('plist'), mode = S.opt.sort || 0, all = S.items.filter(x => PARTS[x.p].slot === gSlot), some = filOn() > 0, its = some ? all.filter(filHit) : all, ser = x => PARTS[x.p].series + (x.k ? .5 : 0), h = $('slotname'); list.innerHTML = ''; h.replaceChildren(el('span', '', SLOT_NAME[gSlot] + ' ')); h.append(el('small', '', some ? `${its.length}/${all.length}個` : `${its.length}個`)); if (icoEye) icoEye.disconnect();
  its.sort((a, b) => mode === 1 ? b.u - a.u : mode === 2 ? grown(b) - grown(a) || ser(b) - ser(a) || b.u - a.u : ser(b) - ser(a) || grown(b) - grown(a) || a.u - b.u); for (const x of its) list.append(card(x));
  if (some) { if (!its.length) list.append(el('p', 'grp', 'あてはまるパーツがない')); } else for (let i = 1; i <= Math.min(LAST_STAGE, S.cleared + 2); i++) if (!its.some(x => PARTS[x.p].series === bossSer(i))) list.append(el('p', 'grp', `？ ${srcName(bossSer(i))}が落とす`)); if (!some) for (const n of spSeen()) if (!its.some(x => PARTS[x.p].series === n)) list.append(el('p', 'grp', `？ ${srcName(n)}が落とす`));
  if (seen('equip') && !S.seen.hold && its.length) list.prepend(el('p', 'grp hold', !tall && W < 840 ? '長押しで、くわしく' : 'パーツを長押しすると、くわしく見られる'));
  if (LP.top != null) { list.scrollTop = LP.top; LP.top = null; return; }   // 長押しで見たあとは、見ていた所のまま
  const on = list.querySelector('.sel'); if (on) list.scrollTop = Math.max(0, on.offsetTop - list.offsetTop - Math.min(60, Math.max(4, (list.clientHeight - 100) / 2)));
}
function card(x) {
  const b = el('button', 'pc' + (x.u === gSel ? ' sel' : '')), cv = el('canvas'), k = titleOf(x), on = wearing(S, x.u); b.dataset.u = x.u; if (isGuest(PARTS[x.p].series)) b.classList.add('guest'); if (shineLv(x.t) > 1) b.classList.add('s' + shineLv(x.t));
  b.append(cv, el('b', '', k ? STAT[k].title : x.k ? quirkName(x).replace('・', '\n') : quirkName(x)), withStars(el('small', '', `Lv${tuneLv(x)}`), x)); if (k) b.children[1].style.color = '#ffcf4a'; else if (!x.k && quirkName(x).length > 5) b.children[1].style.fontSize = '11px';
  const ns = on ? [] : setsOf(S, x.u); if (on) b.append(el('u', 'tag on', '装備中')); else if (ns.length) b.append(el('u', 'tag inset', `セット${ns.join('')}`)); else if (x.w) b.append(el('u', 'tag new', 'NEW')); if (x.l) b.append(el('u', 'tag key', '鍵')); { const v = stackSet(S, x.p); if (v != null) b.append(el('u', 'stkm stk' + v, v ? '重' : '残')); }
  if (x.k) { b.classList.add('kai'); b.append(el('u', 'tag kaitag', '改')); } const sz = x.k && !k ? 42 : 52; cv.style.width = cv.style.height = sz + 'px'; lazyIcon($('plist'), cv, () => partIcon(cv, x.p, sz, tintOf(x))); if (x.h) b.append(el('u', 'fav', '♥')); b.onclick = () => { audioOn(); SE.tap(); gSel = x.u; if (x.w) { delete x.w; save(); } drawGarage(); }; return b;
}
function drawSet(its) {
  const cnt = {}; for (const s of SLOTS) { const n = PARTS[its[s].p].series; cnt[n] = (cnt[n] || 0) + 1; } const m = Object.keys(SET_TEXT).find(n => cnt[n] >= 3), near = Object.keys(SET_TEXT).find(n => cnt[n] === 2), f = $('setfx'); f.innerHTML = '';
  if (m) { f.append(el('b', '', `${SERIES[m]}系 ${cnt[m]}/5`), el('span', '', tight(SET_TEXT[m][0]))); if (cnt[m] >= 5) f.append(el('span', '', tight(SET_TEXT[m][1]))); else f.append(el('small', '', `5つで ${SET_TEXT[m][1]}`)); }
  else if (near) f.append(el('b', '', `${SERIES[near]}系 2/3`), el('small', '', '3つそろうと'), el('small', '', tight(SET_TEXT[near][0]))); else f.append(el('small', '', '系列3つで効果'));
}
// 重さと積載。選んでいるパーツに替えたときの値を先に見せる
function drawLoad(its) {
  const st = q => loadOf(Object.fromEntries(SLOTS.map(s => [s, statsOf(q[s])]))), a = st(its), n = st({ ...its, [gSlot]: itemOf(S, gSel) }), R = Math.round, box = $('load'), diff = R(a.w) !== R(n.w) || R(a.load) !== R(n.load), i = el('i'), u = el('u'); box.innerHTML = '';
  u.style.width = Math.min(100, n.w / n.load * 100) + '%'; u.style.background = n.k < 1 ? '#ff5a3c' : n.w > n.load * .9 ? '#ffc247' : '#6fd08c'; i.append(u);
  box.append(el('b', n.k < 1 ? 'down' : '', `重さ ${diff ? R(a.w) + '→' : ''}${R(n.w)}/${R(n.load)}`), i, el('b', n.k < 1 ? 'down' : 'up', `速さ ${n.k < 1 ? '−' : '＋'}${Math.abs(R((n.k - 1) * 100))}%`));
}
const tight = t => t.split('　').map(q => q.length < 11 ? [...q].join('\u2060') : q.replace(/([＋−])/g, '\u2060$1\u2060')).join('　');   // 「重さ＋15%」の途中で改行しない
// パーツの説明文。ガレージの右側と「くわしく」の窓で使う
function partLines(x) {
  const p = PARTS[x.p], ft = featOf(x), as = p.type && AFF[p.type], more = [], who = f => Object.keys(AFF).find(f);
  if (as) more.push(['hi', `${p.type}：${Object.keys(as).find(k => as[k] > 1)}に強い／${Object.keys(as).find(k => as[k] < 1)}に弱い`]);
  if (p.armor) more.push(['hi', `${p.armor}：${who(k => AFF[k][p.armor] < 1)}に強い／${who(k => AFF[k][p.armor] > 1)}に弱い`]);
  if (p.land) more.push(['hi land', Object.entries(p.land).map(([k, v]) => k + v).join(' ')]); more.push([x.t >= TRAIT_AT ? 'up' : '', `★3：${TRAIT_TEXT[p.slot]}`]); if (x.t < 5) more.push(['', `次の★まで、あと${TOTSU_COST[x.t] - x.f}個`]);
  return { skill: [...(p.desc ? [[p.act || 'わざ', p.desc]] : []), ...(ft ? [[ft.name, ft.text]] : [])], quirk: `クセ「${quirkName(x)}」${x.q === 'plain' && !x.k ? '' : ' ' + modText(x)}`, more };
}
// 付けているもの（c）とくらべて、項目 k が 1=良い −1=悪い 0=同じ・くらべられない。効果の単位（秒・回・ダメージ）が違うものどうしは比べない
const effKind = p => p.power ? 1 : p.times || p.skill === 'search' ? 2 : 3;
function versus(x, c, k) { if (x.u === c.u || (k === 'eff' || k === 'sp') && effKind(PARTS[x.p]) !== effKind(PARTS[c.p])) return 0; const [a, b] = [c, x].map(q => parseFloat(statText(q, k, statsOf(q)[k]))); return a === b || isNaN(a) || isNaN(b) ? 0 : (b > a) === !STAT[k].less ? 1 : -1; }
function wear(x) { S.equip[PARTS[x.p].slot] = x.u; delete x.w; if (PARTS[x.p].series !== S.start) guideDone('equip'); save(); SE.sew(); buzz(30); }
// くわしくの窓。「くわしく」のボタンか、パーツの長押しで開く。ガレージでは、付けているものとの差を出し、そのまま付け替えられる
function openPart(x) {
  const p = PARTS[x.p], L = partLines(x), st = statsOf(x), c = worn(p.slot), same = x.u === c.u, home = screen === 'garage';
  modal(nameOf(x), d => {
    d.classList.add('part'); const top = el('div', 'ptop'), cv = el('canvas'), inf = el('div'), h = el('p', 'totsu'); partIcon(cv, x.p, 96, tintOf(x)); top.append(cv, inf); d.append(top);
    h.append(el('i', 'st', stars(x.t))); h.append(`Lv${tuneLv(x)}/${tuneMax(x)}`); inf.append(h, el('p', '', [SLOT_NAME[p.slot], `${SERIES[p.series]}系`, p.type || p.armor].filter(Boolean).join('・')));
    if (same) inf.append(el('p', 'hi', 'いま付けている')); else if (home) inf.append(el('p', 'sub', `小さい数字は、いまの「${nameOf(c)}」`)); if (x.m) inf.append(el('p', 'sub', `いっしょに倒したボス ${x.m}体${memoRank(x.m) ? `　「${memoRank(x.m)}」` : ''}`)); for (const [a, b] of L.skill) d.append(el('p', 'feat', `${a}：${b}`)); d.append(el('p', 'quirk', L.quirk + (x.q === 'plain' && !x.k ? ' 目立つ特徴はない' : ''))); if (home) d.append(quirkGo(x));
    const t = el('div', 'stats many'); for (const k of SLOT_STATS[p.slot]) { const r = el('div'); const v = home ? versus(x, c, k) : 0, b = el('b', v > 0 ? 'up' : v < 0 ? 'down' : '', statText(x, k, st[k])); if (v) b.append(el('i', '', v > 0 ? '▲' : '▼')); r.append(el('span', '', statName(x, k)), b); if (v) r.append(el('small', '', statText(c, k, statsOf(c)[k]))); t.append(r); } d.append(t); for (const [c, v] of L.more) d.append(el('p', c, v));
    const fx = SET_TEXT[p.series]; if (fx) { const n = SLOTS.filter(s => PARTS[(s === p.slot ? x : worn(s)).p].series === p.series).length; d.append(el('h3', '', `${SERIES[p.series]}系をそろえると（${same ? 'いま' : '付けると'} ${n}/5）`), el('p', n >= 3 ? 'up' : 'sub', `3つ：${fx[0]}`), el('p', n >= 5 ? 'up' : 'sub', `5つ：${fx[1]}`)); }
    const f = button('', () => { if (x.h) delete x.h; else x.h = 1; save(); put(); }), put = () => { f.textContent = x.h ? '♥ お気に入り' : '♡ お気に入りにする'; f.setAttribute('aria-pressed', !!x.h); }; f.id = 'fav'; put(); d.append(f, el('h3', '', '自動で重ねる')); stackPart(d, x.p);
    if (!home) return null; const go = button(same ? '装備中' : '付け替える', () => { wear(x); gSlot = p.slot; gSel = x.u; LP.top = null; $('modal').dataset.after = p.slot; closeModal(); }, 'go2'); go.id = 'part-wear'; go.disabled = same; return go;
  });
}
// パーツの長押し。一覧の札と、5つの部位で使う。指が動いたとき（スクロール）と、案内の途中では開かない。見るだけなので、選んでいるパーツは変えない
const LP = { ms: 420, move: 9, d: null, eat: false, top: null };
function bindHold() {
  const box = $('garage'), off = () => { const d = LP.d; if (!d) return; LP.d = null; clearTimeout(d.id); d.b.classList.remove('held'); };
  box.addEventListener('pointerdown', e => {
    off(); LP.eat = false; const b = e.target.closest('.pc,#slots button'); if (!b || e.button || !e.isPrimary || CO || !$('modal').hidden) return;
    const d = LP.d = { b, p: e.pointerId, x: e.clientX, y: e.clientY }; b.classList.add('held');
    d.id = setTimeout(() => { off(); const x = itemOf(S, b.dataset.u ? +b.dataset.u : S.equip[b.dataset.s]); if (!x || screen !== 'garage' || !$('modal').hidden) return; LP.eat = true; LP.top = $('plist').scrollTop; audioOn(); SE.tap(); buzz(18); if (x.w || !S.seen.hold) { delete x.w; S.seen.hold = 1; save(); } openPart(x); }, LP.ms);
  });
  addEventListener('pointermove', e => { const d = LP.d; if (d && e.pointerId === d.p && Math.hypot(e.clientX - d.x, e.clientY - d.y) > LP.move) off(); });
  addEventListener('pointerup', () => { off(); if (LP.eat) setTimeout(() => { LP.eat = false; }, 60); }); addEventListener('pointercancel', () => { off(); LP.eat = false; }); $('plist').addEventListener('scroll', off, { passive: true });
  addEventListener('click', e => { if (LP.eat) { LP.eat = false; e.stopPropagation(); e.preventDefault(); } }, true);   // 指をはなしたことを、押したことにしない（開いた窓が、すぐ閉じるのを防ぐ）
  box.addEventListener('contextmenu', e => { if (e.target.closest('.pc,#slots button')) e.preventDefault(); });
}
function drawDetail() {
  const x = itemOf(S, gSel), p = PARTS[x.p], c = worn(gSlot), same = x.u === c.u, a = statsOf(c), b = statsOf(x), d = $('detail'), lv = tuneLv(x), mx = tuneMax(x), mates = mateOf(S, x); d.innerHTML = ''; d.scrollTop = 0;
  const tt = el('p', 'totsu'); tt.append(el('i', 'st', stars(x.t))); tt.append(`Lv${lv}/${mx}`); d.append(el('h3', '', nameOf(x)), tt);
  // [全文, 入りきらないときの短い形]。短い形も入らないものは出さず、「くわしく」で読めるようにする
  const add = (cls, full, short) => { const e = el('p', 'sub ' + cls, tight(full)); d.append(e); return () => { if (short && e.textContent !== short) { e.textContent = short; return true; } e.remove(); return false; }; }, skill = [];
  const L = partLines(x); for (const [a, b] of L.skill) skill.push(add('feat', `${a}：${b}`, a)); const qk = add('', L.quirk, `クセ「${quirkName(x)}」`);
  const t = el('div', 'stats'), pool = S.items.filter(q => PARTS[q.p].slot === gSlot).map(q => [q, statsOf(q)]), kind0 = effKind;
  for (const k of SLOT_STATS[p.slot]) {
    const cmp = !same && !((k === 'eff' || k === 'sp') && effKind(p) !== effKind(PARTS[c.p])), less = STAT[k].less, raw = (it, s) => parseFloat(statText(it, k, s[k])), va = raw(c, a), vb = raw(x, b), up = less ? vb < va : vb > va, n = { wait: '待ち', cool: '待ち', brk: '破壊', need: 'ゲージ', sp: '必殺' }[k] || statName(x, k), txt = statText(x, k, b[k]).replace(/^(\d+\.\d)\d秒$/, '$1秒');
    const r = el('div'), v = el('b', cmp && va !== vb ? up ? 'up' : 'down' : '', txt); if (cmp && va !== vb) v.append(el('i', '', up ? '▲' : '▼')); r.append(el('span', '', n), v); { const all = pool.filter(([q]) => (k !== 'eff' && k !== 'sp') || kind0(PARTS[q.p]) === kind0(p)).map(([q, s]) => parseFloat(statText(q, k, s[k]))).filter(q => q > 0); if (vb > 0) r.append(statBar(k, cmp ? va : vb, vb, less ? Math.min(...all) : Math.max(...all), less, cmp)); } t.append(r);
  }
  d.append(t); const rest = L.more.map(([c, v]) => add(c, v)), over = () => d.scrollHeight > d.clientHeight + 1;
  while (over() && rest.length) rest.pop()(); if (over()) qk(); while (over() && skill.length) skill.pop()();
  $('stack').disabled = x.t >= 5 || !mates.length; $('stack').classList.toggle('can', !$('stack').disabled); $('stack').textContent = x.t >= 5 ? '★5' : mates.length ? `重ねる${mates.length}` : '重ねる'; $('tune').disabled = false; $('tune').textContent = lv >= mx ? '強化済' : '強化'; $('tune').classList.toggle('can', lv < mx && S.screws >= costOf(x));
  $('equip').disabled = same; $('equip').textContent = same ? '装備中' : '付け替える'; $('lock').setAttribute('aria-pressed', !!x.l);
}
// ステージ選択。左の一覧から選ぶと、右にくわしく出る
let stSel = 0, stHard = false, stCh = 0;
// 相手のロボのはし（足もとの中心から、倍率1のとき）。系列: [動いたときの左, ふだんの左, ふだんの右, 動いたときの右, ふだんの上, 動いたときの上]
const PORT_BOX = {1:[-95,-75,42,45,-169,-177],2:[-91,-78,45,46,-158,-160],3:[-83,-80,24,27,-160,-192],4:[-78,-66,38,47,-160,-168],5:[-82,-75,38,41,-162,-183],6:[-68,-63,29,37,-151,-155],7:[-66,-55,33,35,-135,-139],8:[-89,-70,41,46,-142,-145],9:[-90,-85,42,63,-160,-205],10:[-61,-55,64,67,-124,-129],11:[-86,-64,41,43,-136,-143],12:[-61,-55,37,40,-160,-168],13:[-65,-56,42,43,-133,-141],14:[-73,-69,41,45,-161,-163],15:[-78,-68,34,37,-166,-173],16:[-53,-48,30,41,-137,-143],17:[-74,-65,33,37,-151,-158],18:[-65,-59,23,29,-167,-167],19:[-65,-59,36,38,-160,-166],20:[-55,-53,25,29,-142,-145],30:[-65,-59,37,38,-170,-181],31:[-78,-69,42,46,-133,-135],32:[-84,-66,40,44,-161,-163],33:[-97,-89,23,23,-171,-173],34:[-51,-48,46,49,-151,-158],0:[-65,-61,29,29,-147,-149],21:[-75,-60,53,71,-163,-169],22:[-86,-81,37,40,-158,-168],23:[-102,-97,46,49,-169,-170],24:[-60,-57,63,67,-149,-156],25:[-75,-37,65,73,-148,-150],26:[-69,-53,54,57,-146,-149],27:[-72,-54,51,55,-150,-156],28:[-82,-77,69,79,-148,-151],29:[-60,-54,49,57,-147,-147],47:[-71,-63,38,45,-161,-174],48:[-67,-61,28,32,-163,-165],49:[-79,-67,31,34,-139,-149],50:[-60,-57,43,48,-144,-147],51:[-85,-71,50,53,-141,-142],52:[-87,-70,40,43,-149,-157],53:[-57,-55,30,35,-159,-161]};
// 絵の枠に、武器の先から体の右はしまでと、頭の上がおさまるように、大きさと場所を決める。全員、少し右へ寄せる。入りきらないときは、体の右はしを枠の右に合わせる
function portFit(q, n) {
  const b = PORT_BOX[n]; if (!b) return q; const f = fitS(q.ser, q.max); q.s = Math.min(q.s, (q.w - 8) / (b[2] - b[1]) / f, (q.y - 5) / -b[5] / f); const e = q.s * f; q.x = Math.min(q.x - (b[0] + b[2]) / 2 * e, q.w - 3 - b[2] * e); return q;
}
// 相手のカード（ステージ・スペシャル）。背の高い縦画面では、上に相手を大きく、下に情報をならべる。返すのは、動く絵の置き場所
const heroOn = () => tall && H >= 720;
function cardPort(card, cv, bg, inf, rt, o) {
  const slim = W < 840, cw = W - 24, set = S.sets.filter(e => e).length > 0, hero = heroOn(); card.classList.toggle('hero', hero);
  if (!hero) { const pw = cw * (tall ? .46 : .3), h = 234 + cardEx(); thumbBg(bg, cw, o.h, o.scene, o.al); return portFit({ c: fitCanvas(cv, pw, h), w: pw, h, x: pw / 2 + (set ? 18 : 0), y: 222 + cardEx(), s: (1 + cardEx() / 500) * (o.big || (slim ? 1.14 : 1.27)), ser: serAll(o.n), flip: true, ...o.q }, o.n); }
  const col = el('div', 'col'), pick = q => [...inf.querySelectorAll(':scope>' + q)]; if (o.say) col.append(el('p', 'say', o.say)); col.append(...pick('dl'), ...pick('.mv'), ...pick('.rec2'), ...rt.children); rt.remove(); card.append(col);
  const h = Math.max(170, Math.min(330, o.h - col.offsetHeight - 20)), b = PORT_BOX[o.n], ser = serAll(o.n), f = fitS(ser, (o.q || {}).max), right = cw - (setsHas() ? 58 : 10); card.style.setProperty('--hh', h + 'px'); thumbBg(bg, cw, h + 24, o.scene, 1);
  if (!b) return { c: fitCanvas(cv, cw, h + 8), w: cw, h: h + 8, x: cw / 2, y: h - 12, s: 1.4, ser, flip: true, ...o.q }; const e = Math.min((h - 20) / -b[5], (right - 14) / (b[2] - b[0]), 1.9), mid = Math.max((right + 10) / 2 + 16, 12 + (b[2] - b[0]) / 2 * e);
  return { c: fitCanvas(cv, cw, h + 8), w: cw, h: h + 8, x: Math.min(mid - (b[0] + b[2]) / 2 * e, right - b[2] * e), y: h - 12, s: e / f, ser, flip: true, ...o.q };
}
const setsHas = () => S.sets.filter((_, i) => setHas(S, i)).length > 1;
function openStages(sel) {
  const top = Math.min(LAST_STAGE, S.cleared + 1); stSel = typeof sel === 'number' ? Math.min(sel, top) : S.trip && S.trip.a ? S.trip.st : stSel && stSel <= S.cleared ? stSel : top; if (typeof sel !== 'number' && S.trip && S.trip.a) stHard = S.trip.hard;
  const more = hardOpen(S, stSel); if (!more) stHard = false; stCh = chapterOf(stSel); const ch = CHAPTERS[stCh], slim = W < 840; show('stage'); drawChapters();
  $('hard').hidden = !more; $('again').hidden = !S.cleared; $('again').textContent = 'お話'; { if (storyNew()) $('again').append(el('i', 'dot')); } $('hard').textContent = stHard ? 'ハード' : 'ふつう'; $('hard').setAttribute('aria-pressed', stHard);
  const list = $('stlist'), tw = (W - 24 - (slim ? 24 : 32)) / 5, ch2 = tall ? H - 202 : 234; list.innerHTML = '';
  for (let st = ch.from; st <= ch.to; st++) {
    const open = unlocked(S, st), key = keyOf(st, stHard), n = killsOf(S, key), owe = picksOwed(S, key) > 0, b = el('button', (st === stSel ? 'sel' : '') + (open ? '' : ' lock') + (n ? ' got' : '') + (owe ? ' owe' : '')), cv = el('canvas'); b.dataset.st = st;
    b.append(cv, el('b', '', tall ? `${st}` : `${st} ${open ? STAGES[st].name : '？？？'}`), el('small', '', owe ? 'ごほうび' : n ? `撃破 ${n}` : open ? 'これから' : `${st - 1}クリアで`)); thumbBg(cv, tw - 6, 70, st); b.disabled = !open; b.onclick = () => { audioOn(); SE.tap(); openStages(st); }; list.append(b);
  }
  const st = stSel, d = stHard ? hardDef(st) : STAGES[st], k = killsOf(S, keyOf(st, stHard)), card = $('card'), bg = el('canvas'), cv = el('canvas'), mv = d.boss.move; card.innerHTML = ''; card.dataset.st = st; card.classList.toggle('hard', stHard); card.append(bg, el('div', 'shade'), cv);
  const inf = el('div', 'inf'), rt = el('div', 'rt'), aim = lvAim(st, stHard);
  inf.append(el('h3', '', d.boss.name), el('p', 'sub hi', `${tall ? STAGES[st].name + '・' : ''}${d.boss.armor}・${d.land}${aim > S.rl ? `　目安 Lv${aim - 2}〜` : ''}`));
  { const q = fitRows(d), b = button('おすすめ装備', () => openRec(st, stHard), 'recb'); b.id = 'rec'; const v = (memOf(S).chal || {})[st] || 0, h = button(`挑戦 ${(v & 1) + (v >> 1 & 1) + (v >> 2)}/3`, () => openChal(st), 'recb'), two = el('div', 'rec2'); h.id = 'chal'; two.append(b, h); inf.append(q, two); } if (mv) inf.append(el('p', 'sub mv', `${mv.name}：${mv.text}。${SLOT_NAME[mv.need]}を壊すと止まる${tall && TURN_ST.includes(st) ? '。' + TURN_NOTE : ''}`)); else if (TURN_ST.includes(st)) inf.append(el('p', 'sub mv', TURN_NOTE));
  const own = el('div', 'own'); for (const s of SLOTS) { const id = s + '_0' + bossSer(st), a = S.items.filter(q => q.p === id && !!q.k === stHard), p = a.length || (stHard ? S.kai[id] : S.book[id]), x = el('div', p ? '' : 'no'), f = el('span'), ic = el('canvas'); f.append(ic); x.append(f, p ? `${a.length}個${a.length && Math.max(...a.map(q => q.t)) ? ' ★' + Math.max(...a.map(q => q.t)) : ''}` : '未入手'); partIcon(ic, id, 40); own.append(x); }
  const on = tripHere(st, stHard), hd = stHard, bt = el('div', 'btns'), dir = k >= DIRECT_AFTER;
  rt.append(own, dir ? roadTable(st, stHard, d) : el('p', 'sub cnt', `${stHard ? '「改」が落ちる　' : ''}ネジ${d.screws}・${matText(st, matGain(stHard, false))}`)); if (k && !(on && dir && mv)) rt.append(el('p', 'sub cnt', `ごほうびまで あと${PICK_EVERY - k % PICK_EVERY}回${dir ? '' : `　ボス直行まで ${DIRECT_AFTER - k}回`}`));
  if (on) bt.append(button(on.a >= areasOf(st) ? 'ボスの手前から' : `続きから（エリア${on.a + 1}）`, () => drawTrip(), 'main')); bt.append(button(on ? 'はじめから' : '出撃', () => startBattle(st, false, hd), on ? '' : 'main')); if (dir) bt.append(button('ボス直行', () => startBattle(st, true, hd)));
  if (on) bt.classList.add('trip', dir ? 'three' : 'duo'); rt.append(bt); card.append(inf, rt, setBar(() => openStages(stSel)));
  port = cardPort(card, cv, bg, inf, rt, { n: bossSer(st), scene: st, al: .8, h: ch2, say: INTRO[st], q: { tint: stHard ? HARD_TINT : null } });
}
// 「出撃」と「ボス直行」で、もらえる物をくらべる。道で変わる分は、いちばん少ないときの数に「〜」を付ける
function roadTable(st, hard, d) {
  const n = areasOf(st), t = button('', () => openRoads(hard), 'roads thin'), lo = Math.min(...Object.values(ROUTES).map(r => r.xp || 1)), row = (c, ...a) => { const r = el('span', 'r ' + c); for (const x of a) r.append(el('span', '', x)); t.append(r); }; t.setAttribute('aria-label', '出撃とボス直行のちがい');
  row('hd', '', 'ネジ', '経験値', 'パーツ'); row('on', '出撃', `${Math.round(d.screws * (1 + n * AREA_SCREWS))}〜`, `${Math.round(XP.boss + XP.area * (1 + (n - 1) * lo))}〜`, `${1 + ROAD.pick}個〜`); row('', 'ボス直行', `${Math.round(d.screws * DIRECT_SCREW)}`, `${XP.direct}`, '1個〜');
  if (tall) t.append(el('span', 'p', `出撃だけ：${S.cleared >= ROAD.from ? '宝箱・クセのもと・金のザコ' : '宝箱'}`)); return t;
}
function openRoads(hard) {
  modal('出撃と、ボス直行のちがい', d => {
    const ul = (h, a) => { const u = el('ul', 'roadls'); for (const x of a) u.append(el('li', '', x)); d.append(el('h3', '', h), u); }, x = S.cleared >= ROAD.from;
    ul('出撃（エリアを通ってボスへ）', ['エリアごとに、ネジと経験値がもらえる。道によっては、宝箱や資材も。', `ボスに勝つと「通しのごほうび」。壊した部位から1つ選ぶと、そのパーツを${ROAD.pick}個もらえる。`, ...(x ? [`エリアを${ROAD.moto}つ越えるごとに「クセのもと」が1個${hard ? `（ハードは${ROAD.hard}倍の速さ）` : ''}。${ROAD.use}個で、パーツのクセを選べる。いま${S.mo || 0}個。`, 'たまに「金のザコ」が出る。ネジがたくさんで、金のネジを持っていることもある。'] : [`ステージ${ROAD.from}をクリアすると、ほかのごほうびも増える。`])]);
    ul('ボス直行', ['ボスとだけ戦う。早く終わるので、ボスのパーツをくり返し集めるのに向いている。', `ネジは${Math.round(DIRECT_SCREW * 10)}割で、経験値は約半分。上のごほうびは、もらえない。`]);
  });
}
// いまの装備と、相手との相性
function fitRows(d) {
  const fit = el('dl'), row = (a, b, v) => { const r = el('div'); r.append(el('dt', '', a), el('dd', v > 1 ? 'up' : v < 1 ? 'down' : '', b)); fit.append(r); }, wd = v => v > 1 ? '有利' : v < 1 ? '不利' : 'ふつう';
  for (const a of ['armR', 'armL']) { const ty = PARTS[worn(a).p].type, v = AFF[ty][d.boss.armor]; row(`${SLOT_NAME[a]}の${ty}`, wd(v), v); }
  const l = PARTS[worn('legs').p].land[d.land], h = AFF[d.boss.type][PARTS[worn('body').p].armor]; row(`脚と${d.land}`, l, TERRAIN_UP[l]); row(`敵の${d.boss.type}`, h > 1 ? '痛い' : h < 1 ? '軽い' : 'ふつう', 2 - h); return fit;
}
// 章のタブ。クリアした章と、いまの章だけ出る
function drawChapters() {
  const box = $('chaps'), last = chapterOf(Math.min(LAST_STAGE, S.cleared + 1)); box.innerHTML = ''; box.hidden = last < 2;
  for (let i = 1; i <= last; i++) { const c = CHAPTERS[i], b = el('button', i === stCh ? 'sel' : '', (i === stCh && !(tall && last > 4)) || (W >= 840 && last < 4) || (tall && last < 3) ? `${i}章 ${c.name}` : `${i}章`); b.setAttribute('aria-label', `${i}章 ${c.name}`); if (KEYS.some(k => !isSp(k) && picksOwed(S, k) > 0 && chapterOf(stOf(k)) === i)) b.append(el('i', 'dot')); b.onclick = () => { audioOn(); SE.tap(); openStages(Math.min(c.to, S.cleared + 1)); }; box.append(b); }
}
// ステージ選択を、左右になぞって変える。カードが指についてきて、大きく動かすか、はやく払うと、となりへ移る（章もまたぐ）
const SWIPE = { need: 52, fast: .45 };   // 移るのに要る動き（画面の中の長さ）と、払う速さ（1ミリ秒あたり）
function bindSwipe() {
  const box = $('stage'), card = $('card'), peek = $('stpeek'); let d = null, end = -1e9, busy = 0;
  const pos = e => { const r = $('game').getBoundingClientRect(), k = (spin ? r.width / H : r.width / W) || 1, a = spin > 0 ? [e.clientY, -e.clientX] : spin < 0 ? [-e.clientY, e.clientX] : [e.clientX, e.clientY]; return [a[0] / k, a[1] / k]; };
  const near = q => stSel + q >= 1 && stSel + q <= LAST_STAGE ? stSel + q : 0, can = q => near(q) && unlocked(S, near(q));
  const put = (x, ms = 0) => { card.style.transition = ms ? `transform ${ms}ms ease-out,opacity ${ms}ms ease-out` : 'none'; card.style.transform = x ? `translateX(${x}px)` : ''; card.style.opacity = x ? Math.max(.25, 1 - Math.abs(x) / W * .75) : ''; if (!x && ms) setTimeout(() => { if (!d && !busy) card.style.transition = ''; }, ms); };
  const tip = q => { peek.hidden = !q; if (!q) return; const st = near(q); peek.className = q > 0 ? 'next' : 'prev'; peek.textContent = !st ? (q > 0 ? 'ここまで' : 'はじめのステージ') : can(q) ? `${st}\n${STAGES[st].name}` : `${st}\n${st - 1}クリアで開く`; };
  const drop = () => { if (d && d.on) { put(0, CALM ? 0 : 140); tip(0); } d = null; };
  box.addEventListener('pointerdown', e => { if (busy) return; if (d) { drop(); return; } if (e.button || !e.isPrimary || e.target.closest('.bar')) return; const [x, y] = pos(e); d = { id: e.pointerId, x, y, px: x, t: e.timeStamp, v: 0, on: false }; });
  addEventListener('pointermove', e => {
    if (!d || e.pointerId !== d.id) return; const [x, y] = pos(e), dx = x - d.x, dy = y - d.y;
    if (!d.on) { if (Math.hypot(dx, dy) < 9) return; if (Math.abs(dx) < Math.abs(dy) * 1.2) { d = null; return; } d.on = true; d.x += Math.sign(dx) * 9; }
    const q = x < d.x ? 1 : -1, m = x - d.x, dt = Math.max(1, e.timeStamp - d.t); d.v = d.v * .4 + (x - d.px) / dt * .6; d.px = x; d.t = e.timeStamp; d.m = m; tip(m ? q : 0); if (!CALM) put(can(q) ? m : m * .25);
  });
  const up = e => {
    if (!d || e.pointerId !== d.id) return; if (!d.on) { d = null; return; } end = e.timeStamp; const m = d.m || 0, q = m < 0 ? 1 : -1, v = e.timeStamp - d.t > 80 ? 0 : d.v, go = e.type === 'pointerup' && screen === 'stage' && can(q) && (Math.abs(m) > SWIPE.need || (Math.abs(m) > 14 && v * -q > SWIPE.fast));
    if (!go) { drop(); return; } d = null; tip(0); audioOn(); SE.tap(); guideHide(); const st = near(q);
    if (CALM) { put(0); openStages(st); return; }
    busy = 1; put(-q * W * .7, 110); setTimeout(() => { if (screen !== 'stage') { busy = 0; put(0); return; } openStages(st); put(q * W * .5); void card.offsetWidth; put(0, 170); setTimeout(() => { busy = 0; }, 170); }, 110);
  };
  addEventListener('pointerup', up); addEventListener('pointercancel', up);
  box.addEventListener('click', e => { if (e.timeStamp - end < 80) { e.stopPropagation(); e.preventDefault(); } }, true);   // なぞり終わりを、ボタンを押したことにしない
}
const HARD_TINT = Object.fromEntries(SLOTS.map(s => [s, '#7a2a86']));
function bindUI() {
  bindSwipe(); bindHold();
  const on = (id, fn) => { $(id).onclick = () => { audioOn(); SE.tap(); guideHide(); fn(); }; };
  on('t-go', openHome); on('t-opt', openOption); on('t-credit', openCredits);
  on('go', () => openStages()); on('togarage', () => openGarage()); for (const id of ['hcv', 'gcv']) $(id).onclick = () => { audioOn(); SE.tap(); const q = id === 'hcv' ? hbot : bot; if (q) pokeOf(q); }; on('totown', () => talkOnce('town', 1, openTown)); on('tower', () => talkOnce('tower', 5, () => { if (screen !== 'home') openHome(); openTower(); })); on('torival', () => openSpecial()); on('startgo', chooseStart); on('book', () => openMenu('book')); on('cfg', () => openMenu('set'));
  on('gback', () => gFrom ? drawTrip() : openHome()); for (const id of ['back', 'fromtown', 'mback', 'rback']) on(id, openHome); on('endback', () => { const ch = E ? E.ch : 1; talkOnce('c' + ch, CHAPTERS[ch].to, openHome); }); $('again').onclick = () => { audioOn(); SE.tap(); openStories(stCh); }; $('sptale').onclick = () => { audioOn(); SE.tap(); openSpStories(); }; $('hlulu').onclick = tapLulu; $('tkbox').onclick = $('tkcv').onclick = talkTap; $('tkskip').onclick = () => { audioOn(); SE.tap(); talkEnd(); }; on('hard', () => { stHard = !stHard; openStages(stSel); });
  on('daily', openDaily); on('tolook', () => openLook()); on('toreq', openReqs); on('fromhut', openTown); $('gacv').onclick = $('gshow').onclick = e => { if (GS && GS.play) { if (e.target.closest('button')) return; tapPlay(); } else if (GS) hutTalk(); };
  on('tune', () => openTune(itemOf(S, gSel))); on('more', () => openPart(itemOf(S, gSel))); on('stack', () => openFuse(itemOf(S, gSel))); on('tidy', openTidy); on('filter', openFilter); on('tostack', openStack);
  $('equip').onclick = () => { audioOn(); wear(itemOf(S, gSel)); drawGarage(gSlot); };
  on('lock', () => { const x = itemOf(S, gSel); if (x.l) delete x.l; else x.l = 1; save(); drawGarage(); }); on('sort', () => { S.opt.sort = ((S.opt.sort || 0) + 1) % SORTS.length; save(); drawGarage(); });
  $('modal').onclick = e => { if (e.target === $('modal')) closeModal(); };
  $('auto').onclick = () => { S.opt.auto = !S.opt.auto; save(); toggles(); refresh(); }; $('spd').onclick = () => { S.opt.speed = S.opt.speed > 1 ? 1 : 2; save(); toggles(); }; $('quit').onclick = $('skip').onclick = () => { audioOn(); SE.tap(); openPause(); }; $('game').addEventListener('pointerdown', coachMiss, true); $('game').addEventListener('click', tipTap, true);
  addEventListener('keydown', e => { const a = { j: 'armR', f: 'armL', k: 'head', l: 'body', ' ': 'guard' }[e.key.toLowerCase()]; if (a && screen === 'battle' && $('modal').hidden) { e.preventDefault(); $('a-' + a).click(); } });
}
