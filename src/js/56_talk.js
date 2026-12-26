// ルルの会話の画面と、ホームのルル。文は 15_story.js
let TK = null;   // 会話 { id, lines, i, n: 出した文字数, st: 場所, done }
const luluId = (ex = 'n') => `lulu_${LULU_LOOK[S.opt.lulu] ? S.opt.lulu : 1}${ex}`, luluSrc = ex => (ART[luluId(ex)] || [''])[0];
const talkNew = id => !!TALK[id] && !S.talk.all && !S.talk[id];
// まだ見ていない会話なら出して、終わったら next へ。見ていれば、すぐ next へ
function talkOnce(id, st, next, foe) { if (!talkNew(id)) { next(); return; } S.talk[id] = 1; if (S.start != null) save(); openTalk(id, st, next, foe); }
// 行を変えてよい所に、見えない印（U+200B）を入れる。「、。」などのあとと、ひらがなから漢字・カタカナ・数字・「 に変わる所だけ（お客・ご飯の「お・ご」は、後ろの字とつなげる。「思い出す」のような言葉も切らない）
const brk = t => t.replace(/([、。！？…　」])(?![、。！？…　」])/g, '$1\u200b').replace(/([ぁ-ん])(?=[一-龠々ァ-ヴ0-9「])/g, (m, a, i, s) => 'おご'.includes(a) && /[一-龠々]/.test(s[i + 1]) ? (/[ぁ-ん]/.test(s[i - 1] || '') ? '\u200b' : '') + a : /[出込返続直合切付始終]/.test(s[i + 1]) && /[一-龠]/.test(s[i - 1] || '') && !'をがはにでとのへも'.includes(a) ? a : a + '\u200b');
// st は背景（ステージの番号か 'town'）、foe は話し手 b のシリーズ（ふつうは、そのステージのボス）
const linesOf = (id, foe) => { const l = LATE[id] && S.cleared >= LATE[id][0] ? LATE[id][1] : TALK[id]; return id === `r${S.start}a` && foe === S.start ? [SAME, ...l] : l; };
const foeOf = who => who === 'b' ? TK.foe : typeof who === 'number' ? who : null, foeName = n => isSpSer(n) ? spName(n) : STAGES[stOfSer(n)].boss.name;
// スペシャルの相手の、会話の名前と場所。x は a（はじめての勝負の前）・z（はじめて勝ったあと）・q（思い出）
const spTalk = (n, x) => isGuest(n) ? `g${n}${x}` : x === 'q' ? 'q' + n : `r${n}${x}`, spScene = n => isWeek(n) ? 'week' : isGuest(n) ? 'c' + n : FIGURES[n].scene;
function openTalk(id, st, next, foe = isNaN(st) ? st : bossSer(st)) { const lines = linesOf(id, foe).map(([who, text, fx]) => [who, brk(text), fx]); TK = { id, lines, i: 0, n: 0, st, foe, next, t: 0, hop: 0 }; TK.foes = [...new Set(lines.map(l => foeOf(l[0])).filter(n => n != null))]; V = { scroll: 0 }; guideHide(); $('modal').hidden = true; if (E) E = null; show('talk'); putLine(); }
// いま映す相手。話している人、いなければ直前に話した人、それもいなければ次に話す人
function foeNow() { for (let i = TK.i; i >= 0; i--) { const n = foeOf(TK.lines[i][0]); if (n != null) return n; } return TK.foes[0]; }
function putLine() {
  Object.assign($('talk').dataset, { id: TK.id, i: TK.i });
  const [who, text] = TK.lines[TK.i], fo = foeOf(who), boss = fo != null; TK.n = CALM ? text.length : 0; TK.hop = 1; $('tk-name').textContent = boss ? foeName(fo) : 'ルル'; $('tkbox').classList.toggle('boss', boss); $('tkbox').setAttribute('aria-label', text.replace(/\u200b/g, '')); if (TK.lines[TK.i][2] !== (TK.lines[TK.i - 1] || [])[2]) TK.fx = 0; typeOut();
}
// 思い出。ボスはふつうとハードを合わせて、ライバルは勝った数で、同じ相手に10回勝つと聞ける
const MEMO_AT = 10, MEMOS = [...Object.keys(MEMO).filter(st => STAGES[st]).map(st => ({ key: st, id: 'o' + st, title: MEMO[st], st: +st, foe: bossSer(st), n: () => killsOf(S, st) + killsOf(S, 'h' + st), ch: () => chapterOf(+st) })), ...[...FIG, ...GUEST].map(n => ({ key: spKey(n), id: spTalk(n, 'q'), title: RMEMO[n], st: spScene(n), foe: n, sp: true, n: () => killsOf(S, spKey(n)) }))];
const memoOf = key => MEMOS.find(m => m.key === String(key)), memoNew = sp => S.talk.all ? null : MEMOS.find(m => !!m.sp === !!sp && m.n() >= MEMO_AT && !S.talk[m.id]) || null;
// クリアしたあとの話。ちがうハードのボスに勝った数で開く
const hardWon = () => { let n = 0; for (let st = 1; st <= END_STAGE; st++) if (killsOf(S, 'h' + st)) n++; return n; }, afterOpen = i => S.cleared >= END_STAGE && !!S.story[END_CH] && hardWon() >= AFTER[i][1], afterNew = () => S.talk.all ? -1 : AFTER.findIndex((a, i) => afterOpen(i) && !S.talk['e' + (i + 1)]);
const letterOpen = () => GUEST.every(n => killsOf(S, spKey(n))), spStoryNew = () => !!memoNew(true) || (letterOpen() && talkNew('letter'));
const storyNew = () => !!memoNew() || afterNew() >= 0;
const typeOut = () => { const t = TK.lines[TK.i][1], n = Math.floor(TK.n), p = $('tk-text'); if (p.dataset.n === n + t) return; p.dataset.n = n + t; p.textContent = t.slice(0, n); p.append(el('span', '', t.slice(n))); $('tk-next').hidden = n < t.length; };   // まだ出ていない字も場所はとり、改行が動かないようにする
function talkTap() { if (!TK) return; audioOn(); SE.tap(); const t = TK.lines[TK.i][1]; if (TK.n < t.length) { TK.n = t.length; typeOut(); return; } if (++TK.i < TK.lines.length) putLine(); else talkEnd(); }
function talkEnd() { if (!TK) return; const f = TK.next; TK = null; f(); }
// ルルは、いっしょに映るどのロボよりも小さくする（厳守）。背は、いちばん低いロボの7割
const LULU_H = .7, luluH = (...bots) => Math.round(LULU_H * Math.min(...bots.map(([ser, k]) => tallS(ser) * k)));
function drawLulu(c, x, y, h, ex, t) { const im = IMG[luluId(ex)]; if (!im) return; const w = h * im.width / im.height, b = CALM ? 0 : Math.sin(t * 2.6) * .012; c.save(); c.translate(x, y); c.scale(1 - b, 1 + b); c.drawImage(im, -w / 2, -h, w, h); c.restore(); }
function drawTalk(dt) {
  if (!TK) return; if (!TK.c || TK.w !== W || TK.h !== H) { TK.c = fitCanvas($('tkcv'), W, H); TK.w = W; TK.h = H; }
  const c = TK.c, t = TK.t += dt, [who] = TK.lines[TK.i], foe = foeNow(), says = foeOf(who) != null, fl = tall ? H - 236 : 256, z = Math.max(1, fl / FLOOR), hop = CALM ? 0 : Math.sin(Math.min(1, (TK.hop > 0 ? 1 - TK.hop : 1)) * 3.14) * 12; TK.hop -= dt * 4; TK.n += dt * 42; typeOut();
  const fx = TK.lines[TK.i][2], past = 'rpw'.includes(fx || '-'), st = fx === 'r' ? END_STAGE : past ? 1 : TK.st; TK.fx = fx ? Math.min(1, (TK.fx || 0) + dt * 2) : 0;
  c.save(); c.translate(-(z - 1) * W / 2, fl - FLOOR * z); c.scale(z, z); if (st === 'town') townBack(c, t); else { scene(c, st, t); if (!past) ambient(c, st, t, false); } c.restore();
  const g = c.createLinearGradient(0, fl + 6, 0, fl + 90); g.addColorStop(0, 'rgba(15,23,30,0)'); g.addColorStop(1, 'rgba(15,23,30,.8)'); c.fillStyle = g; c.fillRect(0, fl + 6, W, H);
  // 映るロボ。ルルの大きさが行ごとに変わらないように、この会話に出るロボぜんぶから決める
  const can = S.start != null && TK.id !== 'meet1', its = can && wornAll(), ser = seriesOf(), mk = 1.32 * fitS(ser, 182), bkOf = n => 1.36 * fitS(serAll(n), 182), hk = 1.36 * fitS(serAll(END_STAGE), 182), old = TK.lines.some(l => l[2] === 'r'), baby = TK.lines.some(l => l[2] === 'n'), nk = 1.2 * fitS(NEWBORN, 182);
  const bots = [...(can ? [[ser, mk]] : []), ...TK.foes.map(n => [serAll(n), bkOf(n)]), ...(old ? [[serAll(END_STAGE), hk]] : []), ...(baby ? [[NEWBORN, nk]] : [])], lh = bots.length ? luluH(...bots) : 150;
  $('talk').dataset.size = [lh, ...bots.map(([s, q]) => Math.round(tallS(s) * q))].join(); $('talk').dataset.fx = fx || '';
  const born = fx === 'n', boss = foe != null && !past && !(tall && fx === 'g'), me = can && fx !== 'r' && !(tall && boss), mx = tall ? W * .7 : boss ? W * .5 : W * .62, lx = tall ? 84 : W * .24;
  if (me && fx === 'p') { c.save(); c.translate(mx - tallS(ser) * mk * .45, fl - 40); c.rotate(1.42); drawRobot(c, 0, 0, mk, ser, { t: 0, pose: { gs: 0 }, shine: shinesOf(its), tint: tintsOf(its), kai: kaiSet(its) }, true); c.restore(); }   // たおれている
  else if (me) drawIdle(c, mx, fl + 4, mk, ser, { t, shine: shinesOf(its), tint: tintsOf(its), kai: kaiSet(its) }, true);
  if (born) { const x = tall ? W * .71 : W * .8, r = c.createRadialGradient(x, fl - 90, 0, x, fl - 90, 150); r.addColorStop(0, `rgba(255,232,150,${.75 * TK.fx})`); r.addColorStop(1, 'rgba(255,232,150,0)'); c.fillStyle = r; c.fillRect(x - 150, fl - 240, 300, 300); drawRobot(c, x, fl + 4, nk, NEWBORN, { t }, true); }
  else if (boss) drawIdle(c, tall ? W * .71 : W * .8, fl + 4 - (says ? hop : 0), bkOf(foe), serAll(foe), { t }, true, 1);
  if (fx === 'r') drawRobot(c, tall ? W * .71 : W * .62, fl + 4, hk, serAll(END_STAGE), { t: t * .6 }, true);
  drawLulu(c, lx, fl + 8 - (says ? 0 : hop), lh, says ? 'n' : who, t);
  if (past) { c.save(); c.globalAlpha = TK.fx; c.globalCompositeOperation = 'color'; c.fillStyle = '#b98d52'; c.fillRect(0, 0, W, H); c.globalCompositeOperation = 'source-over'; const v = c.createRadialGradient(W / 2, fl * .6, fl * .35, W / 2, fl * .6, Math.max(W, fl) * .75); v.addColorStop(0, 'rgba(255,236,190,.16)'); v.addColorStop(1, 'rgba(50,30,14,.72)'); c.fillStyle = v; c.fillRect(0, 0, W, H); c.restore(); }
  if ((fx === 'g' || fx === 'w') && me) goldThread(c, lx, fl - lh * .4, mx, fl - tallS(ser) * mk * .46, t, TK.fx);
}
// 町の景色。いまの町の建物を、道の向こうにならべる（まだ建てていないものは出さない）
function townBack(c, t) {
  const im = IMG.bg_town; if (im) { const h = 390 * FLOOR / 293, w = h * im.width / im.height; c.drawImage(im, (W - w) / 2, 0, w, h); if (h < H) { const sy = Math.round(im.height * .75); c.drawImage(im, 0, sy, im.width, im.height - sy, (W - w) / 2, h * .75, w, H - h * .75 + 2); } } else townBg(c);
  const have = LOTS.filter(k => lookOf(townLv(S, k))).slice(0, tall ? 2 : 6), gap = tall ? 118 : W / have.length; have.forEach((k, i) => { c.save(); c.translate(W / 2 + gap * (i - (have.length - 1) / 2), FLOOR - 22); c.scale(.7, .7); if (!drawArt(c, `bld_${k}_${lookOf(townLv(S, k))}`)) TOWN_ART[k](c, lookOf(townLv(S, k))); c.restore(); });
}
// 金の糸。ルルの胸の歯車から、自分のロボの胸へ、ゆれながらつながる
function goldThread(c, x1, y1, x2, y2, t, k) {
  const at = u => { const s = CALM ? 0 : Math.sin(u * 9 - t * 3) * 7; return [x1 + (x2 - x1) * u, y1 + (y2 - y1) * u + Math.sin(u * 3.14) * 26 + s * Math.sin(u * 3.14)]; };
  c.save(); c.lineCap = 'round'; c.lineJoin = 'round';
  for (const [x, y] of [[x1, y1], [x2, y2]]) { const g = c.createRadialGradient(x, y, 0, x, y, 46); g.addColorStop(0, `rgba(255,226,120,${.6 * k})`); g.addColorStop(1, 'rgba(255,226,120,0)'); c.fillStyle = g; c.fillRect(x - 46, y - 46, 92, 92); }
  for (const [w, col] of [[9, 'rgba(255,205,70,.28)'], [3.5, '#ffd34d'], [1.4, '#fff6cf']]) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); for (let i = 0; i <= 40 * k; i++) c.lineTo(...at(i / 40)); c.stroke(); }
  for (let i = 0; i < 7; i++) { const u = (i / 7 + (CALM ? 0 : t * .12)) % 1; if (u > k) continue; const [x, y] = at(u), r = 2 + 1.6 * Math.sin(t * 5 + i * 2); cc(c, x, y - 9 * Math.sin(i * 4), Math.max(.6, r), '#fff1b0', null); }
  c.restore();
}
// ---- ホームのルル。押すと、次のボスのヒントや雑談を話す
let hintN = 0, hintT = 0;
function luluHints() {
  const st = Math.min(LAST_STAGE, S.cleared + 1), d = stageDef(st, false), a = [], ty = Object.keys(AFF).find(k => AFF[k][d.boss.armor] > 1), has = ['armR', 'armL'].some(s => PARTS[worn(s).p].type === ty), leg = PARTS[worn('legs').p].land[d.land];
  if (KEYS.some(k => picksOwed(S, k) > 0)) a.push('ごほうびがとどいてます！　ガレージで、好きなパーツを1つ選べますよ。');
  if (afterNew() >= 0) a.push(`町の、あたらしいお話があります！　ステージを選ぶ画面の「お話」の4章に、入れておきました。`); const m = memoNew(); if (m) a.push(`${foeName(m.foe)}さんが、思い出を話してくれるそうです！　ステージを選ぶ画面の「お話」で聞けますよ。`); const q = memoNew(true); if (q) a.push(`${foeName(q.foe)}さんが、思い出を話してくれるそうです！　「スペシャル」の「お話」で聞けますよ。`); if (letterOpen() && talkNew('letter')) a.push('わたしあてに、手紙が来てるみたいです！　「スペシャル」の「お話」で、いっしょに読みませんか？');
  if (S.cleared < LAST_STAGE) { a.push(`次は${d.boss.name}さん。${d.boss.armor}なので、${ty}の腕がよく効きますよ！${has ? 'いまの腕、ばっちりです！' : ''}`); if (leg === '△') a.push(`${d.land}では、いまの脚は動きにくいです。ほかの脚も、ためしてみましょう！`); if (d.boss.move) a.push(`${d.boss.name}さんの「${d.boss.move.name}」は、${SLOT_NAME[d.boss.move.need]}を壊すと止まりますよ。`); }
  if (S.screws >= costOf(worn('armR')) && canGrow(worn('armR'))) a.push('ネジがたまってます。ガレージの「調整」で、好きな項目を伸ばせますよ。'); if (townOpen(S) && townHint()) a.push('街に、できることがあるみたいです。見にいきませんか？');
  const c = CHAT.filter(q => S.cleared >= q.from && S.cleared <= (q.to ?? 99)); a.push(c[(new Date().getDate() + Math.floor(hintN / 3)) % c.length].t); return a;
}
function luluSay(text) { const b = $('hsay'); b.textContent = brk(text); b.hidden = false; clearTimeout(hintT); hintT = setTimeout(() => { b.hidden = true; }, 7000); }
function putHomeLulu(bot) { const h = Math.min(tall ? 158 : W < 840 ? 131 : 148, luluH([bot.ser, bot.s * fitS(bot.ser, bot.max)])); $('hlulu').style.width = Math.round(h * .73) + 'px'; const lx = Math.round(h * .73) + (tall ? 20 : 14); $('game').style.setProperty('--lx', lx + 'px'); $('game').style.setProperty('--lw', bot.w - lx - 10 + 'px'); $('hbay').style.setProperty('--fy', bot.y + 'px'); $('hlulu').firstElementChild.src = luluSrc('n'); $('hsay').hidden = true; }
function tapLulu() { audioOn(); SE.tap(); guideHide(); const a = luluHints(), i = $('hlulu').firstElementChild; luluSay(a[hintN++ % a.length]); i.src = luluSrc('j'); i.classList.remove('hop'); void i.offsetWidth; i.classList.add('hop'); setTimeout(() => { i.src = luluSrc('n'); }, 1600); }
// 話の一覧の部品。聞ける話はボタン、まだの話は「？？？」と条件を出す。聞いていない話には印
function talkList(d, again) {
  const item = (box, id, bid, title, note, open, st, foe) => { const b = button(open ? title : '？？？', () => { $('modal').hidden = true; S.talk[id] = 1; save(); openTalk(id, st, again, foe); }); b.disabled = !open; b.id = bid; b.append(el('small', '', note)); if (open && !S.talk.all && !S.talk[id]) b.append(el('i', 'dot')); box.append(b); };
  const group = (name, cls) => { const o = el('div', 'opts tales memo ' + cls); d.append(el('h3', '', name), o); return o; }, memo = (o, m) => { const left = MEMO_AT - m.n(); item(o, m.id, 'memo-' + m.key, m.title, left > 0 ? `${foeName(m.foe)}・あと${left}回` : foeName(m.foe), left <= 0, m.st, m.foe); };
  return { item, group, memo };
}
// スペシャルの相手の話。勝った相手から、勝負の日の会話と思い出が並ぶ
function openSpStories() {
  modal(spTab === 'collab' ? 'コラボのお話' : 'ライバルのお話', d => {
    const again = () => { openSpecial(); openSpStories(); }, { group, item, memo } = talkList(d, again), won = spList(spTab).filter(n => killsOf(S, spKey(n)));
    if (spTab === 'collab') { const n = GUEST.length - won.length; item(group('手紙', 'mail'), 'letter', 'letter', LETTER, n ? `あと${n}人に勝つと` : '里のルルより', !n, 'town'); }
    if (!won.length) { d.append(el('p', 'sub', '勝負に勝つと、その相手の話が、ここで聞けるようになる。')); return; }
    const o = group('勝負の日', 'duel'), q = group('思い出（10回勝つと聞ける）', 'boss');
    for (const n of won) { const b = button(spName(n), () => { $('modal').hidden = true; openTalk(spTalk(n, 'a'), spScene(n), () => openTalk(spTalk(n, 'z'), spScene(n), again, n), n); }); b.id = 'duel-' + n; o.append(b); memo(q, memoOf(spKey(n))); }
  });
}
// ---- これまでのお話。ステージを選ぶ画面の「お話」から、章ごとに見直せる
function openStories(ch) {
  const { from, to } = CHAPTERS[ch], back = () => openStages(stSel);
  modal(`${ch}章のお話`, d => {
    const g = el('div', 'opts tales'), add = (name, fn) => g.append(button(name, () => { $('modal').hidden = true; fn(); }));
    if (ch === 1) add('ルルとの出会い', () => openTalk('meet1', 1, () => openTalk('meet2', 1, back)));
    for (let st = from; st <= Math.min(to, S.cleared + 1); st++) { const a = TALK['a' + st], z = S.cleared >= st && TALK['z' + st], end = () => z ? openTalk('z' + st, st, back) : back(); if (a || z) add(`${st} ${STAGES[st].name}`, () => a ? openTalk('a' + st, st, end) : end()); }
    if (S.cleared >= to) add(ch === END_CH ? 'エンディング' : '章の終わり', () => { delete S.talk['c' + ch]; openEnding(ch); }); d.append(el('h3', '', 'ルルとの旅'), g);
    const { group, item, memo } = talkList(d, () => { back(); openStories(ch); });
    if (ch === END_CH && S.cleared >= to) { const o = group('それからの町', 'after'), won = hardWon(); AFTER.forEach(([title, need], i) => item(o, 'e' + (i + 1), 'after-' + (i + 1), title, afterOpen(i) ? `その${i + 1}` : won < need ? `ハードのボス あと${need - won}体` : 'エンディングのあとで', afterOpen(i), 'town')); }
    const o = group('ボスの思い出', 'boss'); for (const m of MEMOS) if (!m.sp && m.ch() === ch && m.st <= S.cleared) memo(o, m); if (!o.children.length) o.append(el('p', 'sub', '同じボスを10回倒すと、聞けるようになる。'));
  });
}
// 見た目を選ぶ（オプション）
function luluRows(d) {
  const g = el('div', 'seg looks'), put = () => { for (const b of g.children) b.setAttribute('aria-pressed', +b.dataset.v === S.opt.lulu); };
  for (const k in LULU_LOOK) { const b = button('', () => { S.opt.lulu = +k; save(); put(); loadLulu(); }), i = el('img'); i.src = (ART[`lulu_${k}n`] || [''])[0]; i.alt = ''; b.append(i, el('span', '', LULU_LOOK[k])); b.dataset.v = k; b.id = 'lulu-' + k; g.append(b); } put(); d.append(el('h3', '', 'ルルの見た目'), g);
}
const loadLulu = () => loadSome(['n', 'j', 's'].map(luluId).filter(id => ART[id] && !IMG[id]), () => {});
