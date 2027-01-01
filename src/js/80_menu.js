// 設定・セーブの書き出しと読み込み（「遊び方」の中身は 82_note.js）
let modalBack = null;   // 閉じたときに、前の窓へもどる（一時停止のオプション）
function modal(title, fill) { modalBack = null; const b = $('mbox'); b.innerHTML = ''; b.append(el('h2', '', title)); const body = el('div', 'mbody'); const foot = fill(body); b.append(body); if (foot instanceof HTMLElement) b.append(foot); b.append(button('とじる', closeModal, 'close')); $('modal').hidden = false; }
function closeModal() { if (modalBack) { const f = modalBack; modalBack = null; f(); return; } if (document.activeElement) document.activeElement.blur(); $('modal').hidden = true; layout(); const a = $('modal').dataset.after; $('modal').dataset.after = ''; if (screen === 'home') drawHome(); if (screen === 'garage') drawGarage(a || null); if (screen === 'town') drawTownInfo(); if (screen === 'special') drawSpecial(); tipNow(); }
// メニュー：図鑑・遊び方・設定・セーブ・アプリを、左のタブで切り替える
const MENU = [['book', '図鑑', d => bookPane(d)], ['ach', '実績', d => achPane(d)], ['help', '遊び方', d => notePane(d)], ['set', '設定', d => setPane(d)], ['save', 'セーブ', d => savePane(d)], ['app', 'アプリ', d => appPane(d)]];
function openMenu(tab) {
  $('modal').hidden = true; const old = screen === 'menu' && $('mpane').dataset.tab === tab && $('mpane').firstChild ? $('mpane').firstChild.scrollTop : 0, box = $('mtabs'), body = el('div', 'mbody'); box.innerHTML = ''; show('menu');
  for (const [k, name] of MENU) { const b = button(name, () => openMenu(k), k === tab ? 'sel' : ''); b.dataset.tab = k; box.append(b); }
  $('mpane').innerHTML = ''; $('mpane').dataset.tab = tab; $('mpane').append(body); MENU.find(m => m[0] === tab)[2](body); body.scrollTop = tab === 'book' ? 0 : old;
}
function setPane(d) {
    viewRows(d); easeRows(d); luluRows(d); soundRows(d); wishRows(d); stackRows(d); openRows(d); perfRows(d); diaryRows(d);
    const r = el('div', 'opts'); r.append(button('案内をもう一度見る', () => { S.seen = {}; save(); openHome(); }), button('タイトルへもどる', openTitle), button('クレジット', openCredits)); d.append(el('h3', '', 'そのほか'));
    let arm = 0; const del = el('button', 'danger', 'データを消す'); del.id = 'reset'; del.onclick = () => { if (Date.now() - arm < 4000) { S = ensureTown(JSON.parse(JSON.stringify(DEF))); fresh = false; save(); openHome(); } else { arm = Date.now(); del.textContent = 'もう一度押すと、すべて消えます'; setTimeout(() => { del.textContent = 'データを消す'; }, 4000); } }; r.append(del);
    if ($('devBadge') && S.cleared < END_STAGE - 1) { const t = button('テスト用：全ステージと全パーツ（Lv80）', () => { S.cleared = END_STAGE - 1; S.rl = ROBO.lv = Math.max(S.rl, 80); S.seen = { all: 1 }; S.screws += 20000; for (const i of serOn) for (const id of partIdsOf(i)) if (!S.items.some(x => x.p === id)) addItem(S, id, rollQuirk(PARTS[id].slot), { t: 2 }); save(); openHome(); }); t.id = 'test-open'; r.append(t); } // テスト版だけ
    d.append(r);
}
// ---- セーブの書き出し：中身を文字にして、写しまちがいを見つける合い印を付ける
const sumOf = s => { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h.toString(36); };
function exportSave() { const u = new TextEncoder().encode(JSON.stringify(S)); let b = ''; for (const c of u) b += String.fromCharCode(c); b = btoa(b); return `TSUGIHAGI.${sumOf(b)}.${b}`; }
function importSave(text) {
  const m = text.replace(/\s/g, '').match(/^TSUGIHAGI\.([0-9a-z]+)\.([A-Za-z0-9+/=]+)$/); if (!m) return { err: 'セーブの文字ではないようです。最初の「TSUGIHAGI」から全部を貼り付けてください。' }; if (sumOf(m[2]) !== m[1]) return { err: '文字が途中で切れているか、変わっています。もう一度コピーしてください。' };
  try {
    const raw = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(m[2]), c => c.charCodeAt(0)))), n = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.floor(+v) || 0)), d = JSON.parse(JSON.stringify(DEF));
    // 知らない項目や、ありえない値は受け取らない
    migrate(raw); const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k), its = []; d.book = {}; d.kai = {}; d.nid = 0; const nu = {}; d.start = isFig(raw.start) && raw.start !== null ? +raw.start : 0;
    for (const r of [...(Array.isArray(raw.items) ? raw.items : []), ...(Array.isArray(raw.away) ? raw.away : [])].slice(0, 5000)) {
      if (!r || !has(PARTS, r.p)) continue; const slot = PARTS[r.p].slot, it = { u: ++d.nid, p: r.p, q: quirksOf(slot).includes(r.q) ? r.q : 'plain', ...(r.k && !isSpSer(PARTS[r.p].series) ? { k: 1, ...(quirksOf(slot).includes(r.r) && r.r !== r.q ? { r: r.r } : {}) } : {}), t: n(r.t, 0, 5), f: 0, n: {} }; it.f = it.t < 5 ? n(r.f, 0, TOTSU_COST[it.t] - 1) : 0;
      for (const k of SLOT_STATS[slot]) { const v = n((r.n || {})[k], 0, tuneMax(it) - tuneLv(it)); if (v) it.n[k] = v; } if (r.c && paintOf(r) && canPaint(it)) it.c = r.c; if (r.l) it.l = 1; if (r.h) it.h = 1; { const m = n(r.m, 0, 99999); if (m) it.m = m; } if (r.w) it.w = 1; { const z = n(r.z, 0, 99); if (z) it.z = z; } its.push(it); nu[r.u] = it; note(d, it); if ((raw.equip || {})[slot] === r.u) d.equip[slot] = it.u; else if (!its.some(x => x.u === d.equip[slot] && PARTS[x.p].slot === slot)) d.equip[slot] = it.u;
    }
    d.gold = cleanInt(raw.gold, 0, 1e6); d.gacha = cleanGacha(raw.gacha); d.daily = cleanDaily(raw.daily); d.goldGot = cleanGot(raw.goldGot); fixDrill(raw); d.drill = raw.drill; d.expAt = Date.now(); cleanExtra(d, raw); if (SLOTS.some(s => !its.some(x => PARTS[x.p].slot === s))) return { err: '中身が足りないため、読み込めませんでした。' };
    d.set = n(raw.set, 0, d.sets.length - 1); d.sets = d.sets.map((_, i) => { const e = (Array.isArray(raw.sets) ? raw.sets : [])[i]; return i !== d.set && e && SLOTS.every(s => nu[e[s]] && PARTS[nu[e[s]].p].slot === s) ? Object.fromEntries(SLOTS.map(s => [s, nu[e[s]].u])) : null; });
    d.names = d.names.map((_, i) => i === d.set || d.sets[i] ? setNameOk((Array.isArray(raw.names) ? raw.names : [])[i]) : '');
    d.items = its; for (const id in raw.book || {}) if (has(PARTS, id) && Array.isArray(raw.book[id])) for (const q of quirksOf(PARTS[id].slot)) if (raw.book[id].includes(q)) note(d, { p: id, q });
    d.screws = n(raw.screws, 0, 1e7); d.rl = raw.rl ? n(raw.rl, 1, 115) : 0; d.xp = n(raw.xp, 0, LEVEL.need - 1); if (raw.ms && typeof raw.ms === 'object') d.ms = Object.fromEntries(MASTER.kinds.map(k => [k, n(raw.ms[k], 0, MS_AT[MASTER.max - 1])])); d.cleared = Math.max(n(raw.cleared, 0, 25), n(raw.moonAt, 0, 25)); for (const id in raw.kai || {}) if (has(PARTS, id) && !isSpSer(PARTS[id].series)) d.kai[id] = 1; for (const id in raw.stk || {}) if (has(PARTS, id) && (raw.stk[id] === 1 || raw.stk[id] === 0)) d.stk[id] = raw.stk[id]; d.tower = n(raw.tower, 0, 9999); for (let i = 1; i <= 5; i++) if ((raw.story || {})[i]) d.story[i] = 1; if (raw.mats) { d.mats = {}; for (const m in MATS) if (m in raw.mats) d.mats[m] = n(raw.mats[m], 0, 1e6); for (const k in TOWN) { const v = n((raw.town || {})[k], 0, BUILD.max); if (v) d.town[k] = v; } d.millAt = n(raw.millAt, 0, Date.now()); }
    for (const i of ALL_KEYS) { const k = n((raw.kills || {})[i], 0, 1e6); if (k) { d.kills[i] = k; d.picked[i] = n((raw.picked || {})[i], 0, Math.floor(k / PICK_EVERY)); } }
    for (const id of ['all', ...Object.keys(GUIDE), ...TIPS.map(t => t.id)]) if ((raw.seen || {})[id]) d.seen[id] = 1; for (const id of ['all', ...Object.keys(TALK)]) if ((raw.talk || {})[id]) d.talk[id] = 1; d.opt = { ...d.opt, ...S.opt }; ensureTown(d); stow(d); ensureLv(d); setRobo(S); rollShop(d); return { save: d };
  } catch (e) { return { err: '読み込めませんでした。もう一度コピーしてください。' }; }
}
const about = s => `ロボLv${s.rl}／ステージ${s.cleared}までクリア／ボス撃破 ${Object.values(s.kills).reduce((a, b) => a + b, 0)}回／パーツ ${s.items.length}個／クセ ${bookNow(s)}種${s.tower ? `／塔 ${s.tower}階` : ''}${townSum(s) ? `／${rankName(s)}（建物Lv合計${townSum(s)}）` : ''}${s.gold ? `／金のネジ ${s.gold}個` : ''}`;
// AUTOの狙い
const WISH_NOTE = ['どうたいだけを狙う。いちばん早く終わる。', 'まだ持っていないパーツ、★の少ないパーツの順に、1か所だけ狙う。', 'あたま・みぎうで・ひだりうで・きゃくぶを全部壊してから、どうたいを狙う。時間はかかるが、もらえるパーツが増える。'];
function wishRows(d) {
  const g = el('div', 'seg'), put = () => { for (const b of g.children) b.setAttribute('aria-pressed', +b.dataset.v === (+S.opt.wish || 0)); n.textContent = WISH_NOTE[+S.opt.wish || 0] + '戦闘中に自分で狙いを選んだときは、そちらを先に狙う。'; }, n = el('p', 'sub', '');
  for (const [v, t] of [[0, 'どうたい優先'], [2, '4か所を先に'], [1, 'ほしい部位']]) { const b = button(t, () => { S.opt.wish = v; save(); put(); }); b.dataset.v = v; b.id = 'wish-' + v; g.append(b); } put();
  d.append(el('h3', '', 'AUTOがボスを狙う場所'), g, n);
}
// 作りかけの機能のためし見。テスト版だけ
const OPEN_NAME = { gacha: 'ガチャ', week: '曜日のロボ', moon: '5章', se: '新しい効果音' };
function openRows(d) {
  if (!$('devBadge')) return; const g = el('div', 'opts snd');
  for (const k in OPEN) { const b = button(`${OPEN_NAME[k]}　${OPEN[k] ? 'ON' : 'OFF'}`, () => { try { localStorage.setItem(OPEN_KEY, JSON.stringify({ ...OPEN, [k]: !OPEN[k] })); } catch (e) { return; } save(); location.reload(); }); b.setAttribute('aria-pressed', OPEN[k]); b.id = 'open-' + k; g.append(b); }
  d.append(el('h3', '', 'テスト用：新しい機能の切り替え'), g, el('p', 'sub', '押すと、画面を開きなおして切り替わる。オフにしても、手に入れたパーツは消えない。'));
}
// 書き出しのおすすめ（1日1回）
function openExpAsk() {
  modal('セーブの写しを取りませんか？', d => {
    d.append(el('p', '', 'データは、このブラウザの中だけにあります。書き出した文字をメモ帳などに残しておくと、消えてしまったときに戻せます。')); const b = button('書き出す', () => { $('modal').hidden = true; openMenu('save'); }, 'go2'); b.id = 'exp-go'; d.append(b, el('p', 'sub', `前の書き出しから${EXP_DAYS}日たつと、1日1回だけお知らせします。`));
  });
}
// 端末の中の控え
function bakRows(d) {
  const a = backups(); d.append(el('h3', '', '自動の控え')); if (!a.length) { d.append(el('p', 'sub', 'まだありません。日をまたいで開くと、その日の始めのデータを、3日ぶんまで残します。')); return; }
  d.append(el('p', 'sub', 'その日はじめて開いたときのデータです。選ぶと、中身を見てから戻せます。'));
  for (const x of a) { const r = readBak(x.text), b = button('', () => modal('この控えに戻しますか？', q => {
      q.append(el('p', '', `戻す控え（${x.day}）：${about(r)}`), el('p', '', 'いまのデータ：' + about(S)), el('p', 'msg', 'いまのデータは消えます。心配なときは、先に書き出してください。'));
      const go = button('いまのデータを消して、控えに戻す', () => { r.opt = { ...r.opt, ...S.opt }; r.expAt = S.expAt; S = r; setRobo(S); fresh = false; save(); $('modal').hidden = true; SE.up(); layout(); openHome(); }, 'danger'); go.id = 'bak-go'; q.append(go);
    }), 'bak'); b.append(el('b', '', x.day.replace(/^\d+-0?(\d+)-0?(\d+)$/, '$1月$2日')), el('small', '', r ? about(r) : '読めません')); b.disabled = !r; d.append(b); }
}
function savePane(d) {
    d.append(el('p', 'sub', 'データはこのブラウザの中だけに保存されています。機種変更の前や、ときどき、下の文字をメモ帳などに保存しておくと安心です。'));
    const out = el('textarea'); out.id = 'save-out'; out.readOnly = true; out.rows = 2; out.value = exportSave(); const wrote = () => { S.expAt = Date.now(); save(); }; out.onfocus = () => out.select(); const msg = el('p', 'msg', '');
    const cp = button('書き出した文字をコピー', async () => { try { await navigator.clipboard.writeText(out.value); wrote(); msg.textContent = 'コピーしました。メモ帳などに貼り付けて、保存してください。'; } catch (e) { out.focus(); out.select(); wrote(); msg.textContent = '自動でコピーできませんでした。選択された文字を、長押しでコピーしてください。'; } }); cp.id = 'save-copy';
    const inp = el('textarea'); inp.id = 'save-in'; inp.rows = 2; inp.placeholder = '読み込むときは、保存しておいた文字をここに貼り付け'; let ready = null; const go = button('読み込む', () => {
      if (ready) { S = ready; fresh = false; save(); SE.up(); layout(); openHome(); return; } const r = importSave(inp.value); if (r.err) { msg.textContent = r.err; return; } ready = r.save; go.textContent = 'いまのデータを消して、これに入れかえる'; go.className = 'danger'; msg.textContent = '読み込むデータ：' + about(r.save); }); go.id = 'save-go'; inp.oninput = () => { ready = null; go.textContent = '読み込む'; go.className = ''; };
    d.append(el('p', '', 'いまのデータ：' + about(S)), out, cp, inp, go, msg); bakRows(d);
}
const artText = d => d.text.replace('{v}', +(d.pc ? d.v * 100 : d.v).toFixed(2)).replace('{n}回当たる', '1回の攻撃で何度も当たる');
const featOn = (T, k) => { const on = new Set(Object.values(PARTS).filter(p => openSer(p.series)).map(p => p[k])); return Object.keys(T).filter(x => on.has(x)).map(x => T[x]); };   // いまの版に出てよいわざだけ
function buzz(ms) { if (S.opt.vib && navigator.vibrate) try { navigator.vibrate(ms); } catch (e) { /* 非対応 */ } }
