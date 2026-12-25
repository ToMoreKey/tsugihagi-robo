// 設定・遊び方・セーブの書き出しと読み込み
function modal(title, fill) { const b = $('mbox'); b.innerHTML = ''; b.append(el('h2', '', title)); const body = el('div', 'mbody'); const foot = fill(body); b.append(body); if (foot instanceof HTMLElement) b.append(foot); b.append(button('とじる', closeModal, 'close')); $('modal').hidden = false; }
function closeModal() { if (document.activeElement) document.activeElement.blur(); $('modal').hidden = true; layout(); const a = $('modal').dataset.after; $('modal').dataset.after = ''; if (screen === 'home') drawHome(); if (screen === 'garage') drawGarage(a || null); if (screen === 'town') drawTownInfo(); if (screen === 'special') drawSpecial(); tipNow(); }
// メニュー：図鑑・遊び方・設定・セーブ・アプリを、左のタブで切り替える
const MENU = [['book', '図鑑', d => bookPane(d)], ['ach', '実績', d => achPane(d)], ['help', '遊び方', d => helpPane(d)], ['set', '設定', d => setPane(d)], ['save', 'セーブ', d => savePane(d)], ['app', 'アプリ', d => appPane(d)]];
function openMenu(tab) {
  $('modal').hidden = true; const old = screen === 'menu' && $('mpane').dataset.tab === tab && $('mpane').firstChild ? $('mpane').firstChild.scrollTop : 0, box = $('mtabs'), body = el('div', 'mbody'); box.innerHTML = ''; show('menu');
  for (const [k, name] of MENU) { const b = button(name, () => openMenu(k), k === tab ? 'sel' : ''); b.dataset.tab = k; box.append(b); }
  $('mpane').innerHTML = ''; $('mpane').dataset.tab = tab; $('mpane').append(body); MENU.find(m => m[0] === tab)[2](body); body.scrollTop = tab === 'book' ? 0 : old;
}
function setPane(d) {
    viewRows(d); luluRows(d); soundRows(d); wishRows(d); openRows(d);
    const r = el('div', 'opts'); r.append(button('案内をもう一度見る', () => { S.seen = {}; save(); openHome(); }), button('タイトルへもどる', openTitle)); d.append(el('h3', '', 'そのほか'));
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
      for (const k of SLOT_STATS[slot]) { const v = n((r.n || {})[k], 0, tuneMax(it) - tuneLv(it)); if (v) it.n[k] = v; } if (r.c && paintOf(r) && canPaint(it)) it.c = r.c; if (r.l) it.l = 1; if (r.h) it.h = 1; if (r.w) it.w = 1; its.push(it); nu[r.u] = it; note(d, it); if ((raw.equip || {})[slot] === r.u) d.equip[slot] = it.u; else if (!its.some(x => x.u === d.equip[slot] && PARTS[x.p].slot === slot)) d.equip[slot] = it.u;
    }
    d.gold = cleanInt(raw.gold, 0, 1e6); d.gacha = cleanGacha(raw.gacha); d.daily = cleanDaily(raw.daily); d.goldGot = cleanGot(raw.goldGot); fixDrill(raw); d.drill = raw.drill; d.expAt = Date.now(); cleanExtra(d, raw); if (SLOTS.some(s => !its.some(x => PARTS[x.p].slot === s))) return { err: '中身が足りないため、読み込めませんでした。' };
    d.set = n(raw.set, 0, d.sets.length - 1); d.sets = d.sets.map((_, i) => { const e = (Array.isArray(raw.sets) ? raw.sets : [])[i]; return i !== d.set && e && SLOTS.every(s => nu[e[s]] && PARTS[nu[e[s]].p].slot === s) ? Object.fromEntries(SLOTS.map(s => [s, nu[e[s]].u])) : null; });
    d.names = d.names.map((_, i) => i === d.set || d.sets[i] ? setNameOk((Array.isArray(raw.names) ? raw.names : [])[i]) : '');
    d.items = its; for (const id in raw.book || {}) if (has(PARTS, id) && Array.isArray(raw.book[id])) for (const q of quirksOf(PARTS[id].slot)) if (raw.book[id].includes(q)) note(d, { p: id, q });
    d.screws = n(raw.screws, 0, 1e7); d.rl = raw.rl ? n(raw.rl, 1, 115) : 0; d.xp = n(raw.xp, 0, LEVEL.need - 1); d.cleared = Math.max(n(raw.cleared, 0, 25), n(raw.moonAt, 0, 25)); for (const id in raw.kai || {}) if (has(PARTS, id) && !isSpSer(PARTS[id].series)) d.kai[id] = 1; d.tower = n(raw.tower, 0, 9999); for (let i = 1; i <= 5; i++) if ((raw.story || {})[i]) d.story[i] = 1; if (raw.mats) { d.mats = {}; for (const m in MATS) if (m in raw.mats) d.mats[m] = n(raw.mats[m], 0, 1e6); for (const k in TOWN) { const v = n((raw.town || {})[k], 0, BUILD.max); if (v) d.town[k] = v; } d.millAt = n(raw.millAt, 0, Date.now()); }
    for (const i of ALL_KEYS) { const k = n((raw.kills || {})[i], 0, 1e6); if (k) { d.kills[i] = k; d.picked[i] = n((raw.picked || {})[i], 0, Math.floor(k / PICK_EVERY)); } }
    for (const id of ['all', ...Object.keys(GUIDE), ...TIPS.map(t => t.id)]) if ((raw.seen || {})[id]) d.seen[id] = 1; for (const id of ['all', ...Object.keys(TALK)]) if ((raw.talk || {})[id]) d.talk[id] = 1; d.opt = { ...d.opt, ...S.opt }; ensureTown(d); stow(d); ensureLv(d); ROBO.lv = S.rl; rollShop(d); return { save: d };
  } catch (e) { return { err: '読み込めませんでした。もう一度コピーしてください。' }; }
}
const about = s => `ロボLv${s.rl}／ステージ${s.cleared}までクリア／ボス撃破 ${Object.values(s.kills).reduce((a, b) => a + b, 0)}回／パーツ ${s.items.length}個／クセ ${bookNow(s)}種${s.tower ? `／塔 ${s.tower}階` : ''}${townSum(s) ? `／${rankName(s)}（建物Lv合計${townSum(s)}）` : ''}${s.gold ? `／金のネジ ${s.gold}個` : ''}`;
// AUTOの狙い
function wishRows(d) {
  const g = el('div', 'seg duo'), put = () => { for (const b of g.children) b.setAttribute('aria-pressed', !!+b.dataset.v === !!S.opt.wish); };
  for (const [v, t] of [[0, 'どうたい'], [1, 'ほしい部位']]) { const b = button(t, () => { S.opt.wish = !!v; save(); put(); }); b.dataset.v = v; b.id = 'wish-' + v; g.append(b); } put();
  d.append(el('h3', '', 'AUTOがボスを狙う場所'), g, el('p', 'sub', '「ほしい部位」は、まだ持っていないパーツ、★の少ないパーツの順に、1か所だけ狙う。戦闘中に自分で狙いを選んだときは、そちらを優先する。'));
}
// 作りかけの機能のためし見。テスト版だけ
const OPEN_NAME = { gacha: 'ガチャ', week: '曜日のロボ', moon: '5章' };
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
      const go = button('いまのデータを消して、控えに戻す', () => { r.opt = { ...r.opt, ...S.opt }; r.expAt = S.expAt; S = r; ROBO.lv = S.rl; fresh = false; save(); $('modal').hidden = true; SE.up(); layout(); openHome(); }, 'danger'); go.id = 'bak-go'; q.append(go);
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
function helpPane(d) {
    const h = (t, ...ps) => { d.append(el('h3', '', t)); for (const p of ps) d.append(el('p', '', p)); };
    h('目的', 'ボスの欲しい部位を狙って壊し、パーツをうばって自分のロボに付ける。ステージは「3〜5つのエリア＋ボス」。エリアの間で道を選び、ガレージで付け替えもできる。閉じても続きから遊べる。');
    h('ルル', 'スクラップ置き場の、ぬいもの係。ステージの前や、ボスに勝ったあとに話しかけてくれる。ホームにいるルルを押すと、次のボスのヒントを話す。見たお話は、ステージを選ぶ画面の「お話」で見直せる。見た目は「設定」で変えられる。');
    h('ロボLv', 'エリアやボスを越えると上がる。付けているパーツすべての威力と耐久に、同じだけ効く。負けても、少し上がる。パーツの基礎の強さは全部同じなので、昔のパーツも、拾ったばかりのパーツも、すぐ使える。');
    h('章', `全部で4章、20ステージ。${OPEN.moon ? 'エンディングのあとに、5章「月のうら側」が開く。' : ''}章が進むと、エリアの数と、道の種類がふえる。2章からは、同じ章のほかのザコもまざって出る。`);
    h('わざと特徴', ...featOn(ARTS, 'art').map(a => `${a.name}：${artText(a)}`), ...featOn(TRAITS, 'pas').map(a => `${a.name}：${artText(a)}`));
    h('戦い方', 'ゲージがたまると時間が止まる。行動を1つ選ぶと、時間が動く。強い攻撃ほど、次に動けるまでが長い。', '上の「いま」の線は、自分と敵がいつ動くかの予定。赤い「大」はボスの大技なので、直前にガードを合わせる。', 'どうたいが壊れると負け。ステージの途中では回復しない。');
    h('ドロップ', 'ボスを倒すと、必ずパーツが1個落ちる。壊した部位は3倍落ちやすい。', `さらに、壊した部位ごとに${pct(EXTRA_DROP)}で、もう1個ずつ落ちる。1か所だけ壊すと狙いやすく、たくさん壊すと数が増える。何も壊さずに倒すと、どうたいが落ちやすい。`, '同じボスを10回倒すごとに、好きなパーツを1個選べる。');
    h('パーツは1個ずつ別もの', '落ちたパーツには「クセ」が1つ付く。同じ名前でも、得意と苦手が少しちがう。見つけたクセは図鑑に残る。', '同じ名前のパーツを材料にして重ねると「★」が増える（必要な数は 1・2・3・5・10個）。★1つごとに威力や耐久が伸び、★3で特性が付く。★の付いたパーツを材料にすると、それまでに重ねた数もまるごと足される（★3なら7個分）。材料はなくなり、クセは残した側のものが続く。', '「調整」は、ネジで好きな項目を1つずつ伸ばす。上限は5＋★の数。やり直しはできない。同じ項目を3回伸ばすと、呼び名と色が変わる。', '残したいパーツは「鍵」をかけると、材料や分解に出てこない。いらないパーツは「分解」でネジにできる。');
    h('重さと積載', '合計の重さが、きゃくぶの「積載」をこえると、こえたぶんだけ動きが遅くなる。余裕があると、少し速くなる。強くて重いパーツを使うなら、力のある脚を選ぶ。');
    h('ステータス', '狙い：ボスの、狙った部位に当たる確率。命中：攻撃が当たる確率（あたまの「索敵」が足される）。会心：1.75倍になる確率。破壊力：どうたい以外の部位への強さ。防御：受けるダメージを減らす。必要ゲージ：少ないほど必殺が早くたまる。');
    h('1章のあと', 'ハード：章をクリアすると、その章で選べる。ステージを選ぶ画面の「ふつう」を押すと切り替わる。ボスに新しい動きが1つ増え、「改」パーツが落ちる。', '改：クセが2つ付き、わざや特徴が強い。ふつうの同じパーツを重ねて、★を増やせる。', 'はてなしの塔：5階ごとにボスが出る、終わりのない塔。ボスのあとに助けを1つ選び、続けるか帰るかを決める。記録がのびると、途中の階からも始められる。');
    h('コラボ', '1章をクリアすると「スペシャル」で開く。「鐘鳴りのダンジョン」の6人のステージで、ザコ、中ボス、本人の順に続けて戦う。勝つと、本人のパーツがもらえる。何度でも挑める。強さは、クリアしたステージに合わせて変わる。');
    h('ライバル', '「スペシャル」で戦える。はじめに選ばなかった姿のロボが、章をクリアするたびに1体ずつ現れる。4章のあとは、はじめに選んだ姿も出る。1対1の勝負で、倒すと、そのロボのパーツがもらえる。');
    if (OPEN.week) h('曜日のロボ', '「スペシャル」の「曜日」で戦える。曜日ごとに、相手が変わる。一度勝った相手とは、いつでも戦える。「きょうの相手」に、その日はじめて勝つと、金のネジがもらえる。');
    if (OPEN.gacha) h('ガチャ小屋', '1章をクリアすると、街に建つ。「金のネジ」で回すと、限定ロボのパーツが出ることがある。お金で回すことはできない。確率は、ガチャの画面の「確率」で見られる。', '金のネジは、毎日はじめて開いたとき、「きょうの目標」、はじめてのステージクリアなどでもらえる。1回まわすと設計図が1枚たまり、30枚で好きなパーツと交換できる。', 'ガラクタガチャは、ふつうのネジで回す。1日10回まで。');
    h('見た目', 'ガレージの「見た目」で、パーツの塗装、ロボの名前、写真、組み合わせの文字が使える。塗装は、強さに関係しない。組み合わせの文字を友だちに送ると、そのロボの「影」と1戦だけ勝負できる。');
    h('依頼と実績', '街の「依頼」に、住民のたのみごとが、いつでも3件まで届く。期限はない。かなえると、ネジと資材がもらえる。10件ごとに、塗装の色がふえる。', 'メニューの「実績」を達成すると、ロボの称号が選べる。');
    h('街', 'ステージ1をクリアすると開く。ボスを倒すと手に入る資材とネジで、建物を建てて育てる。資材はステージごとに違い、2章からは章ごとの資材も落ちる。建物のLvの上限は、章が進むと上がる。ハードは2倍、塔でも手に入る。', '建物は、ネジの節約や、パーツ集めを助けてくれる。ロボの強さは変わらない。', '倒したザコは、住民として街に引っ越してくる。');
    h('装備セット', 'ガレージの右の「1〜5」で、5か所の装備をまとめて切り替えられる。空のセットを押すと、いまの装備を写して始まる。付け替えは、選んでいるセットに自動で残る。もう一度押すと、名前を付けたり、中身を見たり、空にしたりできる。セットは、ステージや道、ライバルを選ぶ画面でも切り替えられる。');
    h('シリーズ', '同じシリーズを3つ、5つとそろえると効果が付く。');
    d.append(el('h3', '', '相性（攻撃 → 相手の装甲）')); const t = el('table'), row = (...c) => { const r = el('tr'); c.forEach((x, i) => r.append(el(i ? 'td' : 'th', x === '有利' ? 'up' : x === '不利' ? 'down' : '', x))); t.append(r); }; row('', '軽装', '重装', 'バリア'); for (const a in AFF) row(a, ...['軽装', '重装', 'バリア'].map(k => AFF[a][k] > 1 ? '有利' : AFF[a][k] < 1 ? '不利' : '―')); d.append(t);
    h('地形', '脚には得意な地形がある（◎ 速い ／ ○ ふつう ／ △ 遅い）。ステージ選択の画面で、今の装備が合っているか分かる。');
    h('イラストについて', 'ロボ、街の人、背景などのイラストに、画像生成AI（Gemini）を使っています。');
}
function buzz(ms) { if (S.opt.vib && navigator.vibrate) try { navigator.vibrate(ms); } catch (e) { /* 非対応 */ } }
