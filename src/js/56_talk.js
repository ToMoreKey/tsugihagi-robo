// ルルの会話の画面と、ホームのルル。文は 15_story.js
let TK = null;   // 会話 { id, lines, i, n: 出した文字数, st: 場所, done }
const luluId = (ex = 'n') => `lulu_${LULU_LOOK[S.opt.lulu] ? S.opt.lulu : 1}${ex}`, luluSrc = ex => (ART[luluId(ex)] || [''])[0];
const talkNew = id => !!TALK[id] && !S.talk.all && !S.talk[id];
// まだ見ていない会話なら出して、終わったら next へ。見ていれば、すぐ next へ
function talkOnce(id, st, next) { if (!talkNew(id)) { next(); return; } S.talk[id] = 1; if (S.start != null) save(); openTalk(id, st, next); }
function openTalk(id, st, next) { TK = { id, lines: TALK[id], i: 0, n: 0, st, next, t: 0, hop: 0, boss: TALK[id].some(l => l[0] === 'b') }; V = { scroll: 0 }; guideHide(); $('modal').hidden = true; if (E) E = null; show('talk'); putLine(); }
function putLine() {
  Object.assign($('talk').dataset, { id: TK.id, i: TK.i });
  const [who, text] = TK.lines[TK.i], boss = who === 'b'; TK.n = CALM ? text.length : 0; TK.hop = 1; $('tk-name').textContent = boss ? STAGES[TK.st].boss.name : 'ルル'; $('tkbox').classList.toggle('boss', boss); $('tkbox').setAttribute('aria-label', text); if (TK.lines[TK.i][2] !== (TK.lines[TK.i - 1] || [])[2]) TK.fx = 0; typeOut();
}
// ボスの思い出。ふつうとハードを合わせて、同じボスを10回倒すと聞ける
const MEMO_AT = 10, memoN = st => killsOf(S, st) + killsOf(S, 'h' + st), memoNew = () => S.talk.all ? 0 : +Object.keys(MEMO).find(st => memoN(st) >= MEMO_AT && !S.talk['o' + st]) || 0;
const typeOut = () => { const t = TK.lines[TK.i][1], n = Math.floor(TK.n), p = $('tk-text'); if (p.dataset.n === n + t) return; p.dataset.n = n + t; p.textContent = t.slice(0, n); p.append(el('span', '', t.slice(n))); $('tk-next').hidden = n < t.length; };   // まだ出ていない字も場所はとり、改行が動かないようにする
function talkTap() { if (!TK) return; audioOn(); SE.tap(); const t = TK.lines[TK.i][1]; if (TK.n < t.length) { TK.n = t.length; typeOut(); return; } if (++TK.i < TK.lines.length) putLine(); else talkEnd(); }
function talkEnd() { if (!TK) return; const f = TK.next; TK = null; f(); }
// ルルは、いっしょに映るどのロボよりも小さくする（厳守）。背は、いちばん低いロボの7割
const LULU_H = .7, luluH = (...bots) => Math.round(LULU_H * Math.min(...bots.map(([ser, k]) => tallS(ser) * k)));
function drawLulu(c, x, y, h, ex, t) { const im = IMG[luluId(ex)]; if (!im) return; const w = h * im.width / im.height, b = CALM ? 0 : Math.sin(t * 2.6) * .012; c.save(); c.translate(x, y); c.scale(1 - b, 1 + b); c.drawImage(im, -w / 2, -h, w, h); c.restore(); }
function drawTalk(dt) {
  if (!TK) return; if (!TK.c || TK.w !== W || TK.h !== H) { TK.c = fitCanvas($('tkcv'), W, H); TK.w = W; TK.h = H; }
  const c = TK.c, t = TK.t += dt, [who] = TK.lines[TK.i], fl = tall ? H - 236 : 256, z = Math.max(1, fl / FLOOR), hop = CALM ? 0 : Math.sin(Math.min(1, (TK.hop > 0 ? 1 - TK.hop : 1)) * 3.14) * 12; TK.hop -= dt * 4; TK.n += dt * 42; typeOut();
  const fx = TK.lines[TK.i][2], past = 'rpw'.includes(fx || '-'), st = fx === 'r' ? LAST_STAGE : past ? 1 : TK.st; TK.fx = fx ? Math.min(1, (TK.fx || 0) + dt * 2) : 0;
  c.save(); c.translate(-(z - 1) * W / 2, fl - FLOOR * z); c.scale(z, z); scene(c, st, t); if (!past) ambient(c, st, t, false); c.restore();
  const g = c.createLinearGradient(0, fl + 6, 0, fl + 90); g.addColorStop(0, 'rgba(15,23,30,0)'); g.addColorStop(1, 'rgba(15,23,30,.8)'); c.fillStyle = g; c.fillRect(0, fl + 6, W, H);
  // 映るロボ。ルルの大きさが行ごとに変わらないように、この会話に出るロボぜんぶから決める
  const can = S.start != null && TK.id !== 'meet1', its = can && wornAll(), ser = seriesOf(), mk = 1.32 * fitS(ser, 182), bk = 1.36 * fitS(serAll(TK.st), 182), hk = 1.36 * fitS(serAll(LAST_STAGE), 182), old = TK.lines.some(l => l[2] === 'r');
  const bots = [...(can ? [[ser, mk]] : []), ...(TK.boss ? [[serAll(TK.st), bk]] : []), ...(old ? [[serAll(LAST_STAGE), hk]] : [])], lh = bots.length ? luluH(...bots) : 150;
  $('talk').dataset.size = [lh, ...bots.map(([s, q]) => Math.round(tallS(s) * q))].join(); $('talk').dataset.fx = fx || '';
  const boss = TK.boss && !past && !(tall && fx === 'g'), me = can && fx !== 'r' && !(tall && boss), mx = tall ? W * .7 : boss ? W * .5 : W * .62, lx = tall ? 84 : W * .24;
  if (me && fx === 'p') { c.save(); c.translate(mx - tallS(ser) * mk * .45, fl - 40); c.rotate(1.42); drawRobot(c, 0, 0, mk, ser, { t: 0, pose: { gs: 0 }, gold: goldOf(its), tint: tintsOf(its), kai: kaiSet(its) }, true); c.restore(); }   // たおれている
  else if (me) drawRobot(c, mx, fl + 4, mk, ser, { t, gold: goldOf(its), tint: tintsOf(its), kai: kaiSet(its) }, true);
  if (boss) drawRobot(c, tall ? W * .71 : W * .8, fl + 4 - (who === 'b' ? hop : 0), bk, serAll(TK.st), { t }, true);
  if (fx === 'r') drawRobot(c, tall ? W * .71 : W * .62, fl + 4, hk, serAll(LAST_STAGE), { t: t * .6 }, true);
  drawLulu(c, lx, fl + 8 - (who === 'b' ? 0 : hop), lh, who === 'b' ? 'n' : who, t);
  if (past) { c.save(); c.globalAlpha = TK.fx; c.globalCompositeOperation = 'color'; c.fillStyle = '#b98d52'; c.fillRect(0, 0, W, H); c.globalCompositeOperation = 'source-over'; const v = c.createRadialGradient(W / 2, fl * .6, fl * .35, W / 2, fl * .6, Math.max(W, fl) * .75); v.addColorStop(0, 'rgba(255,236,190,.16)'); v.addColorStop(1, 'rgba(50,30,14,.72)'); c.fillStyle = v; c.fillRect(0, 0, W, H); c.restore(); }
  if ((fx === 'g' || fx === 'w') && me) goldThread(c, lx, fl - lh * .4, mx, fl - tallS(ser) * mk * .46, t, TK.fx);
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
  const m = memoNew(); if (m) a.push(`${STAGES[m].boss.name}さんが、思い出を話してくれるそうです！　ステージを選ぶ画面の「お話」で聞けますよ。`);
  if (S.cleared < LAST_STAGE) { a.push(`次は${d.boss.name}さん。${d.boss.armor}なので、${ty}の腕がよく効きますよ！${has ? 'いまの腕、ばっちりです！' : ''}`); if (leg === '△') a.push(`${d.land}では、いまの脚は動きにくいです。ほかの脚も、ためしてみましょう！`); if (d.boss.move) a.push(`${d.boss.name}さんの「${d.boss.move.name}」は、${SLOT_NAME[d.boss.move.need]}を壊すと止まりますよ。`); }
  if (S.screws >= costOf(worn('armR')) && canGrow(worn('armR'))) a.push('ネジがたまってます。ガレージの「調整」で、好きな項目を伸ばせますよ。'); if (townOpen(S) && townHint()) a.push('街に、できることがあるみたいです。見にいきませんか？');
  const c = CHAT.filter(q => S.cleared >= q.from && S.cleared <= (q.to ?? 99)); a.push(c[(new Date().getDate() + Math.floor(hintN / 3)) % c.length].t); return a;
}
function luluSay(text) { const b = $('hsay'); b.textContent = text; b.hidden = false; clearTimeout(hintT); hintT = setTimeout(() => { b.hidden = true; }, 7000); }
function putHomeLulu(bot) { const h = Math.min(tall ? 158 : W < 840 ? 131 : 148, luluH([bot.ser, bot.s * fitS(bot.ser, bot.max)])); $('hlulu').style.width = Math.round(h * .73) + 'px'; $('hlulu').firstElementChild.src = luluSrc('n'); $('hsay').hidden = true; }
function tapLulu() { audioOn(); SE.tap(); guideHide(); const a = luluHints(), i = $('hlulu').firstElementChild; luluSay(a[hintN++ % a.length]); i.src = luluSrc('j'); i.classList.remove('hop'); void i.offsetWidth; i.classList.add('hop'); setTimeout(() => { i.src = luluSrc('n'); }, 1600); }
// ---- これまでのお話。ステージを選ぶ画面の「お話」から、章ごとに見直せる
function openStories(ch) {
  const { from, to } = CHAPTERS[ch], back = () => openStages(stSel);
  modal(`${ch}章のお話`, d => {
    const g = el('div', 'opts tales'), add = (name, fn) => g.append(button(name, () => { $('modal').hidden = true; fn(); }));
    if (ch === 1) add('ルルとの出会い', () => openTalk('meet1', 1, () => openTalk('meet2', 1, back)));
    for (let st = from; st <= Math.min(to, S.cleared + 1); st++) { const a = TALK['a' + st], z = S.cleared >= st && TALK['z' + st], end = () => z ? openTalk('z' + st, st, back) : back(); if (a || z) add(`${st} ${STAGES[st].name}`, () => a ? openTalk('a' + st, st, end) : end()); }
    if (S.cleared >= to) add(ch === CHAPTERS.length - 1 ? 'エンディング' : '章の終わり', () => { delete S.talk['c' + ch]; openEnding(ch); }); d.append(el('h3', '', 'ルルとの旅'), g);
    const o = el('div', 'opts tales memo'); d.append(el('h3', '', 'ボスの思い出'), o);
    for (let st = from; st <= to; st++) { if (st > S.cleared) continue; const left = MEMO_AT - memoN(st), b = button(left > 0 ? '？？？' : MEMO[st], () => { $('modal').hidden = true; S.talk['o' + st] = 1; save(); openTalk('o' + st, st, () => { back(); openStories(ch); }); }); b.disabled = left > 0; b.id = 'memo-' + st; b.append(el('small', '', left > 0 ? `${STAGES[st].boss.name}・あと${left}回` : STAGES[st].boss.name)); if (left <= 0 && !S.talk.all && !S.talk['o' + st]) b.append(el('i', 'dot')); o.append(b); }
    if (!o.children.length) o.append(el('p', 'sub', '同じボスを10回倒すと、聞けるようになる。'));
  });
}
// 見た目を選ぶ（オプション）
function luluRows(d) {
  const g = el('div', 'seg looks'), put = () => { for (const b of g.children) b.setAttribute('aria-pressed', +b.dataset.v === S.opt.lulu); };
  for (const k in LULU_LOOK) { const b = button('', () => { S.opt.lulu = +k; save(); put(); loadLulu(); }), i = el('img'); i.src = (ART[`lulu_${k}n`] || [''])[0]; i.alt = ''; b.append(i, el('span', '', LULU_LOOK[k])); b.dataset.v = k; b.id = 'lulu-' + k; g.append(b); } put(); d.append(el('h3', '', 'ルルの見た目'), g);
}
const loadLulu = () => loadSome(['n', 'j', 's'].map(luluId).filter(id => ART[id] && !IMG[id]), () => {});
