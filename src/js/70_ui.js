// 画面サイズ・画面切り替え・戦闘画面
const $ = id => document.getElementById(id);
const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
const pct = v => Math.round(v * 100) + '%';
let W = 844, H = 390, tall = false; const FLOOR = 304;   // tall は縦画面。W・H は画面の大きさ、FLOOR は背景の絵の地面の高さ
let ctx = null, ready = false, stale = false;
const screen0 = () => { const o = window.screen && window.screen.orientation; return o ? o.type === 'landscape-secondary' : window.orientation === -90; };   // 右に倒して持っているか
// 「縦」「横」に決めたら、スマホの向きそのものを固定する。できるのは Android のアプリ（ホーム画面から開いたとき）だけで、できないときは layout が画面を回して合わせる
function holdView() { if (NATIVE) { NATIVE.view(S.opt.view); return; } const o = window.screen && window.screen.orientation, v = S.opt.view; if (!o || !o.lock) return; try { if (v === 'tall' || v === 'wide') { const p = o.lock(v === 'tall' ? 'portrait' : 'landscape'); if (p) p.catch(() => {}); } else o.unlock(); } catch (e) { /* 固定できない環境 */ } }
let sized = '';
const sizeNow = () => `${innerWidth}x${innerHeight}${screen0()}`;
// 回した直後は、古い画面の大きさが返ることがある。落ち着くまで確かめて、ちがっていたら並べ直す
function watchSize() { const again = () => { if (sizeNow() !== sized) layout(); }; for (const e of ['resize', 'orientationchange', 'pageshow']) addEventListener(e, () => { layout(); for (const t of [120, 400, 900, 1600]) setTimeout(again, t); }); document.addEventListener('visibilitychange', () => { if (!document.hidden) { holdView(); again(); setTimeout(again, 400); } }); }
function layout() {
  if (document.activeElement && ['TEXTAREA', 'INPUT'].includes(document.activeElement.tagName) && !document.activeElement.readOnly) return; // 文字入力中は、キーボードで画面が縮んでも配置を変えない
  sized = sizeNow(); const cs = getComputedStyle($('safe')), pw = innerWidth, ph = innerHeight, portrait = ph > pw;
  const oldW = W; let w = pw - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight), h = ph - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
  // 画面の向き。オプションで縦か横に決めると、スマホでは持ち方と合わないときに画面を回して見せる（パソコンでは回さない）
  const oldH = H, was = tall, view = S.opt.view, touch = matchMedia('(pointer:coarse)').matches; tall = view === 'tall' || (view !== 'wide' && portrait);
  const rot = touch && tall !== portrait ? tall ? (screen0() ? 90 : -90) : 90 : 0; if (rot) [w, h] = [h, w];
  if (tall) { W = 390; H = Math.round(Math.max(600, Math.min(860, h / w * W))); } else { H = 390; W = Math.round(Math.max(700, Math.min(900, w / h * H))); }
  const k = Math.min(w / W, h / H), g = $('game');
  g.style.width = W + 'px'; g.style.height = H + 'px'; g.style.setProperty('--ex', cardEx() + 'px'); g.classList.toggle('tall', tall); g.classList.toggle('turned', !!rot); spin = rot; g.classList.toggle('low', tall && H < 720); g.classList.toggle('slim', !tall && W < 840); g.classList.toggle('tiny', !tall && W < 750); g.style.transform = `translate(-50%,-50%) ${rot ? `rotate(${rot}deg) ` : ''}scale(${k})`;
  easeApply(); if (tall) placeTall(); else { MEPOS[0] = W < 780 ? 134 : 156; MEPOS[1] = FLOOR + 4; MEPOS[2] = W < 780 ? 1.02 : 1.12; } // 敵との間をあけるため、左へ寄せる
  ctx = fitCanvas($('cv'), W, H);
  if (oldW !== W || oldH !== H || was !== tall) stale = true; if (stale && ready && $('modal').hidden) { stale = false; redraw(); } if (B) { placeTargets(); placeBar(); } if (E) E.c = null; if (T) placeTown(); if (DR && !DR.card && screen === 'battle' && was !== tall) { DR.key = ''; refresh(); } coachPlace();
}
const cardEx = () => tall ? Math.round(Math.max(-18, Math.min(80, (H - 690) * .53))) : 0;   // 背の高い画面で、相手のカードを上下に広げる分
// 画面を回して見せているときは、ブラウザのスクロールが指の向きと合わないので、自分で動かす
let spin = 0, drag = null, dragEnd = 0;
function bindScroll() {
  const at = e => { const t = e.touches[0]; return spin > 0 ? -t.clientX : t.clientX; }, zoom = () => $('game').getBoundingClientRect().width / H || 1;
  addEventListener('touchstart', e => { drag = null; if (!spin || e.touches.length > 1 || e.target.closest('textarea,input')) return; let b = e.target.closest('#plist,.mbody,#resbox'); while (b && b.scrollHeight <= b.clientHeight + 1) b = b.parentElement && b.parentElement.closest('.mbody,#resbox'); if (b) drag = { b, p: at(e), y0: at(e), v: 0, t: e.timeStamp, on: false }; }, { passive: true });
  addEventListener('touchmove', e => { const d = drag; if (!d || d.free) return; const p = at(e), dt = Math.max(1, e.timeStamp - d.t); if (!d.on && Math.abs(p - d.y0) < 7) return; d.on = true; if (e.cancelable) e.preventDefault(); const q = (d.p - p) / zoom(); d.b.scrollTop += q; d.v = d.v * .5 + q / dt * .5; d.p = p; d.t = e.timeStamp; }, { passive: false });
  const up = e => { const d = drag; if (!d || !d.on) { drag = null; return; } dragEnd = e.timeStamp; if (e.timeStamp - d.t > 80) d.v = 0; d.free = true; let last = performance.now(); const glide = now => { if (drag !== d || Math.abs(d.v) < .02) return; const dt = Math.min(40, now - last); last = now; d.b.scrollTop += d.v * dt; d.v *= Math.pow(.996, dt); requestAnimationFrame(glide); }; requestAnimationFrame(glide); };
  addEventListener('touchend', up); addEventListener('touchcancel', up);
  addEventListener('click', e => { if (dragEnd && e.timeStamp - dragEnd < 60) { e.stopPropagation(); e.preventDefault(); } }, true);   // スクロールの終わりを、押したことにしない
}
// 画面の幅や絵がそろったあとの描き直し
function redraw() { if (!$('modal').hidden) return; if (screen === 'title') putTitle(); if (screen === 'result' && S.trip && $('resbox').querySelector('.ways')) drawTrip(tripGain); if (screen === 'home') drawHome(); if (screen === 'gacha') { GS.c = null; if (!GS.play) drawHut(); } if (screen === 'start') drawStart(); if (screen === 'special') drawSpecial(); if (screen === 'battle' && DR && DR.card) DR.card(); if (screen === 'garage') { const y = $('plist').scrollTop; drawGarage(); $('plist').scrollTop = y; } if (screen === 'stage') openStages(stSel); if (screen === 'ending' && E) E.c = null; if (screen === 'menu' && $('mpane').dataset.tab === 'book') { const y = $('mpane').firstChild.scrollTop; openMenu('book'); $('mpane').firstChild.scrollTop = y; } }
function show(name) { for (const s of ['talk', 'title', 'start', 'special', 'home', 'garage', 'stage', 'battle', 'result', 'ending', 'town', 'gacha', 'menu']) $(s).hidden = s !== name; screen = name; setTimeout(toastShow, 60); }
const CALM = matchMedia('(prefers-reduced-motion:reduce)').matches; // 動きを減らす設定なら画面を揺らさない
let screen = 'home', B = null, V = null, E = null, T = null;

// ---- 戦闘 ----
const seriesOf = () => Object.fromEntries(SLOTS.map(s => [s, PARTS[shownId(s)].series]));   // 見えている姿。見た目だけ替えた部位も、ふくむ（76_long.js）
let lastRun = { stage: 1, direct: false };
// 出撃。通しはエリアを順に進み（63_trip.js）、ボス直行はボスだけ
function startBattle(stage = lastRun.stage, direct = lastRun.direct, hard = lastRun.hard) {
  hard = !!hard && hardOpen(S, stage); direct = direct && killsOf(S, keyOf(stage, hard)) >= DIRECT_AFTER;
  if (!direct) { S.trip = newTrip(stage, hard); startArea(); return; } lastRun = { stage, direct, hard }; enter({ stage, direct, def: areaDef({ st: stage, hard, a: areasOf(stage) }) });
}
const scn = () => B.def.scene || B.stage, foeSer = () => B.def.rival ?? bossSer(B.stage), foeBody = () => B.def.mix || serAll(foeSer());   // 背景の番号と、ボスのシリーズ（ライバルはステージと別）
function enter(o) {
  if (o.stage === 1 && !S.cleared && !o.up && EASE[S.start]) o.up = { cut: EASE[S.start] };
  setRobo(S); if (o.battle) ROBO.lv = 1; if (o.battle || lastRun.ride) ROBO.ms = null; if (TINTED.size > 90) TINTED.clear(); const { stage } = o, gone = {}; B = o.battle || new Battle(wornAll(), o); if (!o.battle) DR = null; $('battle').classList.toggle('drill', !!DR); $('battle').classList.remove('carded', 'titled', 'cutfull'); for (const s of SLOTS) if (B.hp[s] <= 0) gone[s] = true;
  V = { look: DR ? null : newLook(), shine: shinesOf(wornAll(), true), tint: tintsOf(wornAll()), kai: kaiSet(wornAll()), t: 0, scroll: 0, walk: 1.3, hold: 0, me: { gone }, foes: [], parts: [], txt: [], flies: [], z: 0, dim: 0, dimT: 0, cut: null, shake: 0, fx: [], later: [], puff: 0, plan: 'body', intro: 0, end: 0, warned: false, cnt: { guard: 0, skill: 0, sp: 0, R: 0, L: 0, bigOk: 0, bigNo: 0, at: {} } };
  bgm(B.isBoss ? stageSong('boss') : 's' + stage); newFoes(); cutReady(); $('bar').innerHTML = ''; $('mine').classList.remove('pass'); $('lusay').hidden = true; buildBar(); show('battle'); toggles(); refresh();
}
const stageSong = k => k === 'boss' && !lastRun.tower ? B.foes[0] && B.foes[0].two ? 'moon2' : B.stage === END_STAGE ? 'final' : B.stage === 25 ? 'moon1' : B.stage % 5 ? ['boss', 'boss', 'boss2', 'boss3', 'boss4', 'boss5'][chapterOf(B.stage)] : 'last' : k;
const foeMat = () => matOf(B.isBoss ? foeSer() : bossSer(B.stage)), myMat = p => matOf(B.robo[p || 'body'].part.series);   // 当たった所の材質（音に使う）
const isAuto = () => S.opt.auto && !DR, rateShown = () => B.isBoss && !lastRun.tower && !lastRun.ride && (!DR || !!DR.les.rate);   // 練習場では、AUTOと×2を使わない
const BOSS_HUSH = 1.5;   // ボスの曲が始まるまでの静けさ（秒）
function newFoes() { V.foes = B.foes.map(() => ({ gone: {}, fade: 1 })); V.plan = ''; if (B.foes.some(f => f.gold)) { toast('金のザコだ！　たおして越えると、ネジがたくさん'); SE.up(); } if (B.isBoss) { V.intro = entryOf() ? 1.1 : 1.6; bgm(stageSong('boss')); bgmHush(BOSS_HUSH); SE.omen(BOSS_HUSH); later(.5, () => SE.cry(foeSer())); entryFx(); } buildTargets(); }
// 縦画面の戦闘：上の段に敵、下の段に自分。間を斜めの帯で区切る。座標は1枚のままなので、弾や走りこみは帯をこえて届く
// 狙う札（ボスの部位・ザコ）は、親指が届くように帯のすぐ上へ横に並べる（CHIP。帯の傾きに合わせて少しずつ上げる）。そのぶん、敵の足もとを上げる（lift）
//   up=練習場で、帯の上に「みぎうで」などの印を出す課だけ、印のぶん上げる
const BAND = { y: 320, h: 23, tilt: .038 }, CHIP = { h: 42, w: 72, x: n => 7 + n * 76, get up() { return DR && DR.les.tallLine ? 22 : 0; }, y: (x, w) => BAND.y - BAND.h - CHIP.h - 6 - CHIP.up - (x + w - W / 2) * Math.tan(BAND.tilt) };
const TFLOOR = { base: 288, get foe() { return this.base - CHIP.h - 4 - CHIP.up; }, get k() { return Math.max(B && B.isBoss ? .8 : .96, Math.min(1.42, (this.foe - 60) / 156)); } };
function placeTall() {
  BAND.y = Math.round(H * (H < 660 ? .42 : .445)); $('battle').style.setProperty('--by', BAND.y + 'px'); TFLOOR.base = BAND.y - 32;
  MEPOS[0] = S.opt.hand === 'l' && !DR ? 282 : 100; MEPOS[1] = H - 164; MEPOS[2] = Math.max(.92, Math.min(1.34, (MEPOS[1] - BAND.y - 34) / 168));
}
function foeTall(i) {
  const n = B.foes.length, y = TFLOOR.foe; if (B.isBoss) return [252, y, Math.max(.72, Math.min(TFLOOR.k * (isGuest(foeSer()) ? 1.08 : 1), (y - 76) / (GROUND - zoneOf(foeBody(), 'head')[1])))];   // 頭が、上のボタンにかくれない大きさ
  if (B.foes[0].mid) return [246, y, TFLOOR.k * 1.62];
  return [n < 2 ? 236 : n < 3 ? 150 + i * 148 : W - 58 - (n - 1 - i) * (n < 4 ? 108 : 84), y - (i % 2) * 8, TFLOOR.k];
}
const foePos = i => { const q = foeAt(i); if (B.def.size) q[2] *= B.def.size; return drillTop() ? drillFoe(q) : q; }, foeAt = i => tall ? foeTall(i) : B.isBoss ? isGuest(foeSer()) ? [W - 252, FLOOR + 4, W < 780 ? 1.3 : 1.45] : W < 780 ? [W - 246, FLOOR + 4, 1.18] : [W - 262, FLOOR + 4, 1.32] : B.foes[0].mid ? [W - 270, FLOOR + 2, 2.2] : [W - 372 + i * 118 + [0, 90, 34, 0][Math.min(3, B.foes.length)], FLOOR - (i % 2) * 8, 1.2];
const serAll = n => Object.fromEntries(SLOTS.map(s => [s, n]));
function zone(i, p) { const [x, y, k] = foePos(i); if (!B.isBoss) return [x, y - 34 * k]; const z = zoneOf(foeBody(), p); return [x - z[0] * k, y - GROUND * k + z[1] * k]; }
const MEPOS = [156, FLOOR + 4, 1.12];
function meZone(p) { const z = zoneOf(seriesOf(), p); return [MEPOS[0] + z[0] * MEPOS[2], MEPOS[1] + (z[1] - GROUND) * MEPOS[2]]; }

// ほしい部位：2=まだ持っていない、1=★が足りない（★5まで）、0=足りている。落とすパーツが決まっているボスだけ
function wishOf(p) { if (!B || !B.isBoss || lastRun.tower || lastRun.ride || DR) return null; const id = p + '_0' + foeSer(), a = S.items.filter(x => x.p === id && (!lastRun.hard || x.k)); if (!a.length) return { v: 2, t: 0 }; const t = Math.max(...a.map(x => x.t)); return { v: t < 5 ? 1 : 0, t }; }
// AUTOが狙う部位。1か所だけ壊すと、いちばん落ちやすい
function wishPlan() { const a = SLOTS.map(p => [p, wishOf(p)]).filter(x => x[1] && x[1].v).sort((x, y) => y[1].v - x[1].v || x[1].t - y[1].t); return a.length && a[0][0] !== 'body' ? [a[0][0]] : []; }
// AUTOの狙い：0=どうたい、1=ほしい部位、2=4か所を壊してから、どうたい。戦闘中に自分で選んだ部位（V.plan）が先
const BREAK_ALL = ['head', 'armR', 'armL', 'legs'];
function autoPlan() { const m = +S.opt.wish || 0; if (V.plan === 'body') return []; const a = m === 2 ? BREAK_ALL : m === 1 && !V.plan && !lastRun.tower ? wishPlan() : []; return V.plan ? [V.plan, ...a] : a; }
// 敵の部位チップ（狙いの選択）
function buildTargets() {
  const box = $('targets'); box.innerHTML = '';
  B.foes.forEach((f, i) => (f.boss ? SLOTS : ['body']).forEach(p => {
    const b = el('button', 'tg'); b.dataset.i = i; b.dataset.p = p;
    b.append(el('b', '', f.boss ? SLOT_NAME[p] : f.d.name), el('small'), el('i')); b.lastChild.append(el('u')); { const w = f.boss && wishOf(p); if (w && w.v) { b.append(el('em', w.v > 1 ? 'no' : '', w.v > 1 ? '未' : '★' + w.t)); b.title = w.v > 1 ? 'まだ持っていない' : '★が足りない'; } }
    b.onclick = () => { if (drillCanAim(p) && B.setTarget(i, p)) { guideTarget(i, p); V.plan = p; audioOn(); SE.tap(); refresh(); } }; box.append(b);
    { const h = el('button', 'hot'); h.dataset.i = i; h.dataset.p = p; h.tabIndex = -1; h.setAttribute('aria-label', (f.boss ? SLOT_NAME[p] : f.d.name) + 'を狙う'); h.onclick = b.onclick; box.append(h); }
  }));
  if (rateShown()) box.append(el('p', 'cap', '％は落ちる確率' + (SLOTS.some(s => (wishOf(s) || {}).v > 1) ? '　未＝未入手' : '')));
  placeTargets();
}
function placeTargets() {
  document.querySelectorAll('.hot').forEach(h => { const [x, y] = zone(+h.dataset.i, h.dataset.p); h.style.left = x - 24 + 'px'; h.style.top = y - 24 + 'px'; });
  // 横画面は、ガードと攻撃ボタンの間（下の中央）に横1列。縦画面は、帯のすぐ上
  const a = [...document.querySelectorAll('.tg')], L = 112, R = W - 206, step = Math.min(B.isBoss ? 96 : 126, (R - L + 4) / a.length);
  a.forEach((b, n) => {
    b.classList.toggle('sm', B.isBoss); let l, w; if (!tall) { w = step - 4; l = (L + R) / 2 - step * a.length / 2 + 2 + n * step; } else if (B.isBoss) { w = CHIP.w; l = CHIP.x(n); } else { w = B.foes.length > 2 ? 104 : 114; l = Math.min(W - w - 4, foePos(+b.dataset.i)[0] - w / 2); }
    b.style.left = l + 'px'; b.style.width = w + 'px'; b.style.top = (tall ? CHIP.y(l, w) : 326) + 'px';
  });
}
const ACTS = ['armR', 'armL', 'head', 'body', 'guard'];
// 行動ボタンの中心と半径。攻撃は右下に扇形、ガードは左下。xがマイナスなら右端から
const ACT_POS = { armR: [-60, 332, 46], armL: [-158, 341, 42], body: [-136, 255, 36], head: [-50, 236, 36], guard: [62, 334, 44] };
const ACT_TALL = { armR: [-62, -70, 52], armL: [-170, -58, 46], body: [-128, -156, 38], head: [-46, -172, 38], guard: [54, -56, 46] };   // 縦画面。yがマイナスなら下端から
function placeBar() { for (const a of ACTS) { const b = $('a-' + a), [x, y, r] = tall ? actTall(a) : ACT_POS[a]; if (!b) return; b.style.left = x < 0 ? `calc(100% - ${-x}px)` : x + 'px'; b.style.top = (y < 0 ? H + y : y) + 'px'; b.style.setProperty('--r', r + 'px'); } }
function buildBar() {
  for (const a of ACTS) {
    const b = el('button', 'act ' + a), r = ACT_POS[a][2]; b.id = 'a-' + a;
    b.setAttribute('aria-label', a === 'guard' ? 'ガード' : SLOT_NAME[a]); if (a === 'guard') b.innerHTML = '<svg width="28" height="30" viewBox="0 0 30 32" aria-hidden="true"><path d="M15 2l12 4v9c0 8-5 12-12 15C8 27 3 23 3 15V6z" fill="#2f7fb8" stroke="#8fd0ee" stroke-width="2.600" stroke-linejoin="round"/></svg>'; else { const cv = el('canvas'); b.append(cv); partIcon(cv, B.robo[a].it.p, r > 44 ? 46 : r > 40 ? 42 : 36, tintOf(B.robo[a].it)); } b.append(el('b'), el('span'), el('span'));
    b.onclick = () => { audioOn(); doCommand(a === 'armR' && B.can('struggle') ? 'struggle' : a); }; $('bar').append(b);
  }
  placeBar();
}
// 30番台からのわざの、たまり具合の表示
function notes5() {
  const N = B.N, has = k => B.own(k), bake = has('bake') && B.time - (B.last[has('bake')] ?? -99);
  return [N.bloom && '満開！ 次の腕が強い', N.boil && '沸とう中', N.dbl && '次の腕が2倍', N.sure && '次は必中・会心', has('bud') && N.bud > 0 && `つぼみ ${N.bud}/3`, has('chord') && N.chord > 0 && `和音×${N.chord}`, N.fest > 0 && `おはやし×${N.fest}`, bake !== '' && bake !== false && (bake < 4 ? `焼きあがりまで${Math.ceil(4 - bake)}秒` : bake <= 6 && '焼きごろ！'),
    has('score') && N.streak > 0 && `連続×${N.streak}`, has('north') && N.north && (B.isBoss ? `当たりは${SLOT_NAME[N.north]}` : '当たり！'), has('nail') && N.nail.n > 0 && `くぎ ${N.nail.n}/3`, has('lift') && (N.lift ? '次は「下り」' : '次は「上り」'), has('boil') && !N.boil && N.hurt > 0 && `温度 ${N.hurt}/5`, N.change >= 1 && `おつり ＋${Math.round(N.change)}`, N.bank >= 1 && `利息 ＋${Math.round(N.bank)}`];
}
function refresh() {
  if (!B) return; const cmd = B.state === 'command' && V.hold <= 0, boss = B.isBoss;
  $('stop').hidden = !(cmd && !isAuto());
  const guide = guideBattle(cmd && !isAuto()), only = guide && guide.allow; if (guide) $('stop').hidden = true;
  for (const a of ACTS) {
    const b = $('a-' + a), strug = a === 'armR' && B.can('struggle'), part = B.robo[a] && B.robo[a].part, arm = a === 'armR' || a === 'armL';
    b.disabled = !cmd || isAuto() || !(B.can(a) || strug) || (!!only && !only.includes(a)); const w = ((a === 'guard' ? B.guardWait() : strug ? RULE.struggleWait : B.waitOf(a) * (B.half > 0 && a !== 'head' ? .5 : 1) * (a === 'body' && B.pas('legs', 'sunset') ? 1 - B.fv.legs : 1)) / B.speed()).toFixed(1) + '秒'; let n, d = '', e = w;
    if (a === 'guard') { const j = cmd && justNow(); n = 'ガード'; d = j ? 'ぴったり！' : `${Math.round(100 - 100 * B.guardK())}%カット`; b.classList.toggle('just', j); } else if (strug) n = '体当たり'; else if (B.hp[a] <= 0) { n = '故障中'; e = ''; }
    else if (a === 'head') { n = part.act; if (B.cool > 0) e = `あと${Math.ceil(B.cool)}秒`; }
    else if (a === 'body') { n = part.act; const v = Math.min(100, B.sp / B.spNeed * 100); d = v < 100 ? `必殺 ${Math.floor(v)}%` : '必殺！'; b.style.setProperty('--sp', v + '%'); }
    else { const k = B.aff(a), wait = part.art === 'charge' && !B.charged[a]; n = (wait ? 'ためる' : ARTS[part.art].name) + (k > 1 ? '▲' : k < 1 ? '▼' : ''); if (wait) e = (B.waitOf(a) * .55 / B.speed()).toFixed(1) + '秒'; d = boss ? `狙い${Math.round((a === 'armR' && B.marked ? 1 : B.aimOf(a)) * 100)}%` : `命中${Math.round(B.hitOf(a) * 100)}%`; }
    if (DR && !(DR.set.art || DR.les.art) && a !== 'guard' && B.hp[a] > 0) n = SLOT_NAME[a] + (/[▲▼]$/.test(n) && DR.les.armor ? n.slice(-1) : ''); const t = b.querySelector('b'), sp = b.querySelectorAll('span'); t.textContent = n; t.classList.toggle('long', n.length > (a === 'head' || a === 'body' ? 4 : 5)); sp[0].textContent = d || e; sp[1].textContent = d ? e : ''; b.classList.toggle('full', a === 'body' && B.sp >= B.spNeed);
  }
  const rate = rateShown() ? dropChance(B.broken()) : null;
  document.querySelectorAll('.tg').forEach(b => {
    const f = B.foes[b.dataset.i], p = b.dataset.p, v = f.hp[p] / f.max[p]; b.classList.toggle('sel', B.target.e == b.dataset.i && B.target.p === p); b.classList.toggle('dead', v <= 0); b.hidden = !boss && v <= 0;
    b.children[1].textContent = rate ? pct(rate[p]) : ''; b.querySelector('u').style.width = Math.max(0, v * 100) + '%';
    if (boss && v <= 0) b.children[0].textContent = SLOT_NAME[p] + ' ✕';
  });
  SLOTS.forEach(s => { const v = B.hp[s] / B.max[s], u = $('hp-' + s); u.style.width = v * 100 + '%'; u.style.background = hpCol(v); u.parentNode.nextSibling.textContent = v <= 0 ? '故障' : Math.ceil(B.hp[s]); });
  const f0 = B.foes[0]; $('wave').textContent = (lastRun.tower ? `${floorsOf(S.run) + B.wave + 1}階　${f0.d.name}` : boss ? (lastRun.hard ? '★' : '') + B.def.boss.name : `${lastRun.trip ? `エリア${S.trip.a + 1}` : 'ザコ戦'} ${B.wave + 1}/${B.def.waves.length}`) + (DR && !DR.les.armor ? '' : `｜${f0.d.armor}`); if (DR) $('wave').textContent = f0.d.name + (DR.les.armor ? `｜${f0.d.armor}` : '');
  const T1 = v => Math.ceil(v), on = [...notes5(), B.boost > 0 && `速さ2倍 ${T1(B.boost)}秒`, B.smoke > 0 && `煙幕 ${T1(B.smoke)}秒`, B.sonar > 0 && `ソナー ${T1(B.sonar)}秒`, B.marked && '照準よし', B.sureCrit && '次は会心', B.combo.n > 1 && B.robo.armR.part.art === 'combo' && `コンボ${B.combo.n}`, B.slow > 0 && `敵がおそい ${T1(B.slow)}秒`, B.heavy > 0 && `速さ−${Math.round((1 - B.heavyK) * 100)}% ${T1(B.heavy)}秒`, ...BUFS.map(([k, n, m]) => B.on(k) > 0 && `${n}${m}${Math.round(B.K[k] * 100)}% ${T1(B.T[k])}秒`), B.wall > 0 && `石の壁 ${T1(B.wall)}`, B.ward > 0 && '受け身', B.crits > 0 && `必ず会心×${B.crits}`, B.dodge > 0 && `必ずよける×${B.dodge}`, B.drones.length > 0 && `子機×${B.drones.length}`].filter(Boolean);
  $('land').textContent = on.length ? on.slice(0, 2).join('・') + (on.length > 2 ? ` ほか${on.length - 2}` : '') : `${B.def.land}　脚 ${B.land}${B.load.k < 1 ? `　積みすぎ −${Math.round((1 - B.load.k) * 100)}%` : ''}`;
}
// 時間つきの効果の表示：[項目, 呼び名, 符号]
const BUFS = [['power', '威力', '＋'], ['haste', '速さ', '＋'], ['cut', '被ダメージ', '−'], ['weak', '敵の攻撃', '−'], ['vuln', '敵の守り', '−'], ['mirror', 'はね返し', ''], ['blind', '命中', '−'], ['tired', '威力', '−']];
function toggles() { $('auto').setAttribute('aria-pressed', S.opt.auto); $('spd').setAttribute('aria-pressed', S.opt.speed > 1); }
function doCommand(a) { if (V.hold > 0) return; const at = B.target.e + B.target.p; if (B.command(a)) { if (a === 'armR' || a === 'armL') V.cnt.at[at] = (V.cnt.at[at] || 0) + 1; guideAct(a); if (CO && CO.tip) { if (!CO.tip.go) tipEnd(); } else guideHide(); for (const k of ACTS) $('a-' + k).disabled = true; $('stop').hidden = true; consume(); if (DR) drillRun(); if (V.hold <= 0) refresh(); } }
const later = (sec, fn) => V.later.push({ t: sec, fn });
function spark(x, y, n, col, sp = 160) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.3, v = sp * (.3 + Math.random()); V.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, l: .3 + Math.random() * .35, l0: .6, col, r: 1.8 + Math.random() * 2.6, g: 560, dr: 1.4 }); } }
const label = (x, y, s, col = '#fff', z = 20) => { if (typeof s === 'number') { const n = V.txt.filter(p => p.num && p.l > .45 && Math.abs(p.x - x) < 120 && Math.abs(p.y - y) < 60).length; if (n) { x += [0, 62, -62, 34, -34][n % 5]; y += [0, -14, 10, 34, -36][n % 5]; } } V.txt.push({ x, y, s, col, z, l: .95, num: typeof s === 'number' }); };
const meLabel = (dx, y, ...a) => tall ? label(MEPOS[0] + 132, MEPOS[1] - 60 + (y - 146), ...a) : label(MEPOS[0] + dx, y, ...a);   // 自分の横に出す文字
const rise = (y0, y1, k) => tall ? (y0 - y1) / k : 0;   // 縦画面で、相手の段まで上がる高さ（ロボの座標）
// 発射口の位置（自分／敵）
function muzzle(slot, mine, i = 0) { const o = { armR: [46, 4], armL: [66, -4], head: [16, -56], body: [30, 0] }[slot] || [30, 0], sr = mine ? seriesOf() : (B.isBoss ? foeBody() : serAll(1)); if (JOINT[slot] && (CJ[sr.body] || CJ[sr.legs] || CJ[sr[slot]])) { const j = jointsOf(sr)[slot], q = CJ[sr[slot]] && CJ[sr[slot]].f && REACH[slot]; if (q) { o[0] = j[0] + q[0]; o[1] = j[1] + q[1]; } else { o[0] = j[0] + (CJ[sr[slot]] ? 26 : o[0] - JOINT[slot][0]); o[1] = j[1] + (CJ[sr[slot]] ? slot === 'head' ? -30 : 18 : o[1] - JOINT[slot][1]); } } if (mine) return [MEPOS[0] + o[0] * MEPOS[2], MEPOS[1] + (o[1] - GROUND) * MEPOS[2]]; const [x, y, k] = foePos(i); return B.isBoss ? [x - o[0] * k, y + (o[1] - GROUND) * k] : [x - 26 * k, y - 34 * k]; }
function consume() {
  let end = 0; // このまとまりで、最後に当たる時刻
  for (const e of B.ev.splice(0)) {
    if (DR) drillLog(e); else { fightLog(e); lookLog(e); } if (e.t === 'ready' && !isAuto()) SE.ready();
    if (e.t === 'act') {
      { const k = { guard: 'guard', head: 'skill', body: 'sp', armR: 'R', armL: 'L' }[e.a]; if (k) V.cnt[k]++; }
      if (e.a === 'guard') { V.gAt = B.time; SE.guard(); meLabel(135, 146, 'ガード！', '#9fdcff'); FX.ring(MEPOS[0] + 8, MEPOS[1] - 82, '#aee4ff', 110); V.hold = .25; continue; }
      const slot = e.a === 'struggle' ? 'body' : e.a, series = B.robo[slot].part.series, kind = e.a === 'struggle' ? 'tackle' : kindOf(slot, series), tos = e.hits.map(h => zone(h.i, h.p)), ti = e.hits[0] ? e.hits[0].i : 0;
      V.hs = series; if (slot === 'body' && e.a !== 'struggle') { cutIn(series, B.robo.body.part.act, true); V.dimT = 1.1; artAura(6, MEPOS[0], MEPOS[1] + 6, 92 * MEPOS[2], .5); } const act = V.me.act = makeAct(kind, slot, reach(ti), rise(MEPOS[1], foePos(ti)[1], MEPOS[2])), melee = MELEE.includes(kind), missed = e.hits.length > 0 && e.hits.every(h => h.miss); if (slot === 'body' && e.a !== 'struggle') ultOn(series, act.dur + .25); attackFx(act, series, muzzle(slot, true), tos, 1, missed); if (missed) for (const i of new Set(e.hits.map(h => h.i))) later(act.hit - .17, () => { V.foes[i].dodge = V.t; V.foes[i].dk = dodgeOf(melee || !B.isBoss); });
      if (slot !== 'body' && Math.random() < .5) later(Math.max(0, act.hit - .18), () => voiceOf(seriesOf().head, 'atk')); if (melee) dashFx(act, 1, MEPOS[0], MEPOS[1], MEPOS[2]); else if (e.hits.length) later(act.hit * (kind === 'laser' ? .7 : FIRE), () => ({ laser: SE.beam, bolt: SE.zap, thunder: SE.zap, orb: SE.zap }[kind] || SE.shot)()); if (kind === 'drill' || kind === 'saw' || kind === 'charge') later(act.hit * .8, SE.grind);
      if (e.say || e.foeSay) later(act.hit, () => { SE.up(); FX.ring(MEPOS[0], MEPOS[1] - 90, '#fff3b0', 90); if (e.say) meLabel(145, 146, e.say, '#fff3b0'); if (e.foeSay) V.foes.forEach((v, i) => { if (B.alive(i)) { const [x, y] = zone(i, 'body'); FX.ring(x, y, '#9fdcff', 80); label(x, y - (B.isBoss ? 40 : 4), e.foeSay, '#9fdcff', B.isBoss ? 20 : 14); v.recoil = 1; } }); refresh(); });
      e.hits.forEach((h, n) => { const at = act.hit + (kind === 'flurry' ? n * .075 : kind === 'thunder' ? n * .025 : n * .05); end = Math.max(end, at); later(at, () => hitFx(h, e.a === 'body', kind)); });
      if (e.self) later(act.hit + .1, () => { let [x, y] = meZone(e.self.p); if (V.me.act) { const q = poseOf(V.me.act); x += (q.x || 0) * MEPOS[2]; if (tall) y += (q.y || 0) * MEPOS[2]; } spark(x, y, 8, '#ff8a3c'); label(x - 20, y - 24, `反動 ${e.self.d}`, '#ffb08a', 16); refresh(); }); if (e.tag) later(act.hit + .05, () => { meLabel(145, 146, e.tag, '#9fe0b4', 19); if (e.tag === '煙幕！') FX.smoke(MEPOS[0], MEPOS[1] - 60, 14, '70,80,105', 70); }); if (e.foeTag && e.hits[0]) later(end + .1, () => { const [x, y] = zone(e.hits[0].i, 'body'); label(x, y - (B.isBoss ? 96 : 50), e.foeTag, e.foeTag === '炎上' ? '#ffb347' : e.foeTag === 'しびれ' ? '#59e0ff' : e.foeTag.startsWith('凍結') ? '#bfeaff' : '#b6f06a', 18); }); if (e.charge) FX.ring(MEPOS[0] + 30, MEPOS[1] - 80, '#ffe27a', 90);
      if (e.again) later(end + .1, () => meLabel(145, 122, 'すぐ動ける！', '#9fe0b4')); end = Math.max(end, act.hit); V.hold = Math.max(act.dur, end + .24); continue;
    }
    if (e.t === 'stall') { const v = V.foes[e.i]; v.act = makeAct('cast', 'head', 0); V.hold = .45; SE.warn(); const [x, y] = muzzle('head', false, e.i); FX.add(.4, (c, k) => { c.globalAlpha = 1 - k; FX.zig(c, x, y, MEPOS[0], MEPOS[1] - 90, 26, '#59e0ff', 6); glow(c, MEPOS[0], MEPOS[1] - 90, 100, '89,224,255', .7 * (1 - k)); }); meLabel(145, 146, `しびれた！ ＋${e.sec}秒`, '#59e0ff'); }
    if (e.t === 'note') { meLabel(145, 122, e.s, '#ffe27a', 20); SE.up(); }
    if (e.t === 'land' && e.k === 'echo') { e.hits.forEach(h => { const [x, y] = zone(h.i, h.p); FX.ring(x, y, '#ffe9b0', 110); FX.ring(x, y, '#ffe9b0', 70, .1); label(x - 40, y - 40, '余韻', '#ffe9b0', 15); later(.12, () => hitFx(h, false, 'orb')); }); V.hold = Math.max(V.hold, .3); end = Math.max(end, .12); }
    else if (e.t === 'land') { e.hits.forEach(h => { const [x, y] = zone(h.i, h.p); FX.fly(x - 150, -40, x, y, .22, 0, 0, c => torpedo(c)); later(.22, () => hitFx(h, false, 'rocket')); }); V.hold = Math.max(V.hold, .45); end = Math.max(end, .22); }
    if (e.t === 'burn') { const [x, y] = zone(e.i, 'body'); label(x - 34, y - 6, e.d, '#ffb347', 17); FX.boom(x - 20 + Math.random() * 40, y + 20 - Math.random() * 50, 16); if (e.broke) hitFx({ i: e.i, p: 'body', d: e.d, aff: 1, broke: true }, false, 'shot'); }
    if (e.t === 'drone') { e.hits.forEach(h => { const [x, y] = zone(h.i, h.p), q = B.drones.reduce((a, d, i, l) => d.k < l[a].k ? i : a, 0), [dx, dy] = dronePos(q, V.t), note = seriesOf().armL === 35, x0 = dx + 16, y0 = dy + 7; FX.add(.2, (c, k) => { c.globalAlpha = 1 - k; beamFx(c, x0, y0, x, y, 4, note ? '255,96,110' : '90,215,255', k); }); spark(x, y, 6, note ? '#ff8a96' : '#7cd8ff'); label(x + 20, y - 14, h.d, '#a8ffd8', 17); if (h.broke) hitFx(h, false, 'shot'); }); }
    if (e.t === 'back') later((V.foes[e.i].act || { hit: 0 }).hit + .12, () => { const h = e.hits[0], [x, y] = zone(h.i, 'body'); FX.ring(x, y, '#d9c2ff', 70); label(x - 30, y - 30, `反射 ${h.d}`, '#e2ccff', 18); if (h.broke) hitFx(h, false, 'shot'); refresh(); });
    if (e.t === 'burnme') { const [x, y] = meZone('body'); label(x + 34, y - 6, e.d, '#ff9a4a', 16); FX.boom(x + Math.random() * 30 - 15, y + 14, 14); }
    if (e.t === 'counter') { later((V.foes[e.hits[0].i].act || { hit: 0 }).hit + .12, () => { V.me.act = makeAct('tackle', 'body', reach(e.hits[0].i), rise(MEPOS[1], foePos(e.hits[0].i)[1], MEPOS[2])); dashFx(V.me.act, 1, ...MEPOS); meLabel(145, 170, 'はね返り！', '#9fe0b4', 20); later(HIT_AT.tackle, () => hitFx(e.hits[0], false, 'punch')); }); V.hold = Math.max(V.hold, (V.foes[e.hits[0].i].act || { hit: 0 }).hit + 1.1); }
    if (e.t === 'move') moveFx(e);
    if (e.t === 'extra') { later((V.foes[e.i].act ? V.foes[e.i].act.hit : 0) + .14, () => hurtFx(e, 'swing')); V.hold = Math.max(V.hold, .7); }
    if (e.t === 'two') later(end + .1, () => { V.two = { at: V.rt, title: e.title, name: e.name }; V.hold = Math.max(V.hold, 1.5); SE.big(); FX.boom(...zone(e.i, 'body'), 60); FX.ring(...zone(e.i, 'body'), '#e6c8ff', 200); bgm(stageSong('boss')); });
    if (e.t === 'turn') later(end + .1, () => { V.two = { at: V.rt, title: e.title, name: '', text: `${SLOT_NAME[e.p]}を壊した！ ${e.text}` }; V.hold = Math.max(V.hold, 1.5); SE.rage(); V.shake = Math.max(V.shake, 8); FX.ring(...zone(0, 'body'), '#ffcf4a', 190); });
    if (e.t === 'fire') later((B.foes[e.i].two ? 1.4 : 0) + end + .15, () => { SE.big(); V.shake = 10; const [x, y] = zone(e.i, 'body'); FX.boom(x, y, 90); spark(x, y, 40, '#ffb347', 300); label(x, y - 70, '点火！ 攻撃が速くなる', '#ffb347', 22); });
    if (e.t === 'foe') {
      e.just = isJust(e); if (e.just) V.cnt.just = (V.cnt.just || 0) + 1;
      const v = V.foes[e.i], f = B.foes[e.i], arms = ['armL', 'armR'].filter(s => f.hp[s] > 0), slot = !f.boss ? 'armL' : e.big ? 'body' : arms[f.n % Math.max(1, arms.length)] || 'body', to = meZone(e.p || 'body');
      const kind = f.boss ? (e.big && [5, 6, 12, 13].includes(foeSer()) ? 'missile' : slot === 'body' && !e.big ? 'tackle' : kindOf(slot, foeBody()[slot] ?? foeSer()).replace('homing', 'rocket')) : { 格闘: 'hop', 射撃: 'shot', ビーム: 'orb' }[f.d.type], k = foePos(e.i)[2];
      V.fs = f.boss ? foeSer() : ({ 格闘: 1, 射撃: 0, ビーム: 4 })[f.d.type]; if (f.boss && e.big) { cutIn(foeSer(), f.d.big, false); V.dimT = 1.1; } const act = v.act = makeAct(kind, slot, (foePos(e.i)[0] - MEPOS[0] - (f.boss ? 108 : f.mid ? 98 : 62)) / k, rise(foePos(e.i)[1], MEPOS[1], k)), at = act.hit; attackFx(act, f.boss ? foeSer() : 0, muzzle(slot, false, e.i), kind === 'thunder' || kind === 'missile' ? [to, ...['head', 'armR', 'legs', 'armL'].map(meZone)] : [to], -1, !!e.miss); if (e.miss) later(at - .17, () => { V.me.dodge = V.t; V.me.dk = dodgeOf(MELEE.includes(kind)); SE.dash(); FX.smoke(MEPOS[0], MEPOS[1] - 3, 5, '190,175,150', 34); });
      if (MELEE.includes(kind)) { dashFx(act, -1, ...foePos(e.i)); if (tall) { $('mine').classList.add('pass'); later(act.dur, () => $('mine').classList.remove('pass')); } } else later(at * (kind === 'laser' ? .7 : FIRE), () => ({ laser: SE.beam, bolt: SE.zap, thunder: SE.zap, orb: SE.zap }[kind] || SE.shot)()); if (e.big) V.shake = 4;
      end = Math.max(end, at); V.hold = Math.max(V.hold, act.dur, e.broke ? at + .4 : 0, e.miss ? at + .46 : 0); later(at, () => hurtFx(e, kind));
    }
    if (e.t === 'clear') V.next = .7;
    if (e.t === 'win') { V.end = 2.1; V.res = true; later(end + .9, () => { SE.win(chapterOf(B.stage), B.isBoss && !DR); V.me.joy = V.t; if (B.isBoss) luluCall('win'); later(.75, () => voiceOf(seriesOf().head, 'joy')); }); }
    if (e.t === 'lose') { V.end = 1.7; V.res = false; later(end + .1, () => { SE.lose(); V.me.down = V.t; const [x, y] = meZone('body'); FX.boom(x, y, 70); FX.boom(x - 30, y + 30, 40, .18); FX.boom(x + 34, y - 24, 44, .32); }); }
  }
}
// 近づける距離（ロボの座標）と、走り出し・踏みこみ・着地の土けむり
const reach = i => (foePos(i)[0] - MEPOS[0] - (B.isBoss ? 104 : B.foes[0].mid ? 92 : 68)) / MEPOS[2];
function dashFx(a, dir, x, y, k) {
  const col = B.def.land === '水辺' ? '226,226,222' : B.def.land === '空中' ? '244,226,234' : '196,178,148', puff = (sec, px, n, d, py = y, big = 1) => later(sec, () => FX.dust(px, py, d, n, col, big)), far = x + dir * a.dist * k, up = tall ? a.up * k : 0, e = a.hit + stayOf(a.kind);
  later(WIND, SE.dash); puff(WIND, x - dir * 12, 7, dir, y, 1.15); puff(a.hit - STRIKE, far - dir * 10, 4, dir, y - up); puff(a.hit, far + dir * 6, 4, 0, y - up); later(e, SE.dash); puff(e, far, 5, -dir, y - up); puff(a.dur - .06, x, 7, 0);
  if (CALM) return; const streak = (c, x0, y0, x1, y1, w, q) => { const g = c.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, `rgba(255,255,255,${.7 * (1 - q)})`); c.strokeStyle = g; c.lineWidth = w; c.lineCap = 'round'; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); };
  for (let i = 0; i < 9; i++) FX.add(.2, (c, q) => { const w = 1.5 + nHash(i, 8) * 3; if (tall) { const px = x + (far - x) * q - 50 + i * 13, py = y - 50 - up * (.1 + q * .7) + nHash(i, 9) * 50, s = Math.sign(up) || 1; streak(c, px, py + s * 90, px, py, w, q); } else { const yy = y - 14 - i * 17, px = x + dir * (a.dist * k * (.2 + q * .7) - nHash(i, 9) * 70); streak(c, px - dir * (70 + nHash(i, 7) * 70), yy, px, yy, w, q); } }, WIND + .01 + i * .01);
}
// ハードで増える動き
function moveFx(e) {
  const v = V.foes[e.i], [x, y] = zone(e.i, 'body'); v.act = makeAct('cast', 'body', 0); V.hold = .6; SE.warn(); label(x, y - 74, e.name + '！', '#e6a8ff', 22);
  artMove(e, x, y); const me = { heavy: '速さ −25%', glare: '命中ダウン', tired: '威力ダウン', gust: '必殺ゲージ 半分', lava: '燃えている！' }[e.k], foe = { reflect: 'はね返しのかまえ', grow: '攻撃力アップ', quick: '動きが速くなる', shift: `${e.armor}に変わった` }[e.k];
  if (me) { FX.ring(MEPOS[0], MEPOS[1] - 70, '#b98cff', 110); FX.smoke(MEPOS[0], MEPOS[1] - 4, 6, e.k === 'lava' ? '255,130,60' : '120,90,150', 40); meLabel(145, 146, me, '#e6a8ff', 18); } else if (foe) { FX.ring(x, y, '#ffd34d', 130); label(x, y - 40, foe, '#ffe27a', 18); } else if (e.k === 'shield') FX.ring(x, y, '#9fdcff', 130); else if (e.k === 'dive') { FX.smoke(x, y + 60, 12, '120,190,205', 70); label(x, y - 40, '命中が半分', '#8fe0ee', 18); } else { FX.ring(x, y, '#8ff0a8', 110); label(x, y - 40, 'コア回復', '#8ff0a8', 18); }
}
// 当たりの演出（自分・敵で共通）。dir＝たたいた向き
function impact(x, y, ser, kind, big, aff, dir, crit) {
  const many = V.rt - (V.impT ?? -9) < .3; V.impT = V.rt; if (many) { V.stop = Math.max(V.stop, .03); FX.star(x, y, 30); FX.boom(x, y, 25); spark(x, y, 7, '#ffc27a', 260); bits(x, y, 4, ser, 230); return; }   // 続けて当たるときは軽くして、白とびを防ぐ
  const melee = MELEE.includes(kind), rgb = elOf(ser)[0], k = big ? 1.65 : aff > 1 ? 1.2 : aff < 1 ? .8 : 1; V.stop = big ? .16 : melee ? .09 : .05; punchIn(x, y, big ? .13 : crit ? .075 : melee ? .045 : .022);
  FX.star(x, y, 34 * k, aff > 1 ? '#ffd257' : '#fff', ser, crit); artBurst(x, y, ser, k); FX.flash(x, y, 62 * k, rgb, .28); FX.ring(x, y, aff > 1 ? '#ffe27a' : '#fff', 62 * k); if (big) FX.ring(x, y, rgb.startsWith('255,206') ? '#ffe2b0' : `#${rgb.split(',').map(v => (+v).toString(16).padStart(2, '0')).join('')}`, 130, .06); spark(x, y, Math.round((melee ? 13 : 9) * k), aff > 1 ? '#ffd34d' : '#ffc27a', 250 * k); bits(x, y, Math.round((melee ? 6 : 8) * k), ser, 210 * k, dir > 0 ? -.5 : -2.6, 3.2);
  if (['rocket', 'missile', 'ball', 'charge'].includes(kind)) { FX.boom(x, y, kind === 'missile' ? 36 : kind === 'rocket' ? 62 : 58); } else if (big) FX.boom(x, y, 60);
  if (['orb', 'bolt', 'thunder'].includes(kind)) for (let i = 0; i < 3; i++) { const a = Math.random() * 6.3, l = 44 + Math.random() * 40, s0 = Math.random() * 99; FX.add(.2, (c, q) => { c.globalAlpha = 1 - q; drawBolt(c, x, y, x + Math.cos(a) * l, y + Math.sin(a) * l, 20, beamRgb(ser), 2.4, s0 + Math.floor(q * 5), 1); }); }
  if (['ice', 'snow'].includes(ELEM[ser])) FX.smoke(x, y, 4, '214,238,250', 40); if (ELEM[ser] === 'spore') FX.smoke(x, y, 6, '200,226,110', 46); if (ELEM[ser] === 'fire' && kind !== 'rocket') FX.boom(x, y, 25); if (ELEM[ser] === 'ink') FX.smoke(x, y, 6, '48,58,92', 42);
}
const flyOff = (slot, x, y, vx, vy) => V.flies.push({ slot, x, y, vx, vy, r: 0, vr: 6 + Math.random() * 7, l: 1.15, k: foePos(0)[2] });
// 自分の攻撃が当たった瞬間
function hitFx(h, big, kind) {
  const [x, y] = zone(h.i, h.p), v = V.foes[h.i], boss = B.isBoss; if (h.miss) { SE.miss(); label(boss ? x : x - 84, y - (boss ? 56 : 6), 'かわされた', '#c9d3da', 17); return; } V.stop = big ? .12 : MELEE.includes(kind) ? .07 : .04;
  big ? SE.big(foeMat()) : SE.hit(foeMat(), h.crit); impact(x, y, V.hs, kind, big, h.aff, 1, h.crit);
  if (h.shield) { const [q, r] = zone(h.i, 'body'); SE.guard(); FX.ring(q, r, '#9fdcff', 120); label(x, y - 16, h.shield > 1 ? 'バリア破壊！' : `バリア ${h.d}`, '#9fdcff', 20); refresh(); return; }
  label(x, y - 16, h.d, h.aff > 1 ? '#ffe27a' : h.aff < 1 ? '#b9c8d0' : '#fff', big ? 34 : h.aff > 1 ? 28 : 24); if (h.crit && !h.broke) { freeze(FEEL.crit); rays(x, y, 'rgba(255,214,120,.8)', 64); } if (h.crit) { label(x, y - 46, '会心！', '#ffb347', 22); FX.star(x, y, 60, '#ffb347'); FX.slash(x, y, 1, .03, 23, 84, .5); } if (h.aff !== 1) label(x + 6, y + 6, h.aff > 1 ? '有利！' : '不利…', h.aff > 1 ? '#ffe27a' : '#b9c8d0', 14); V.shake = Math.max(V.shake, big ? 13 : MELEE.includes(kind) ? 6 : 4);
  rageCheck(); v.flash = boss ? h.p : true; v.flashT = .13; v.ow = big ? .7 : .45; v.recoil = big ? 2 : 1.15;
  if (h.broke && h.p !== 'body') { v.gone[h.p] = true; buzz(60); SE.brk(foeMat()); V.stop = .2; freeze(FEEL.broke); rays(x, y, 'rgba(255,236,190,.85)'); punchIn(x, y, .14); spark(x, y, 26, '#ff9a3c', 380); bits(x, y, 14, 1, 330); FX.boom(x, y, 58); label(x, y - 44, SLOT_NAME[h.p] + ' 破壊！', '#ffd34d', 24); V.shake = 10; V.hold = Math.max(V.hold, .45); flyOff(h.p, x, y, 170, -290); if (boss) { voiceOf(foeSer(), 'hurt'); luluCall('broke'); } }
  if (h.broke && h.p === 'body') { SE.brk(foeMat()); V.stop = boss ? .3 : .12; if (boss) { lastBlow(x, y); punchIn(x, y, .2); V.dimT = 1.2; } spark(x, y, boss ? 34 : 18, '#ff9a3c', 380); bits(x, y, boss ? 18 : 10, 1, 340); FX.boom(x, y, boss ? 78 : 46); if (boss) for (let i = 1; i < 8; i++) { const q = zone(h.i, SLOTS[i % 5]), dx = Math.sin(i * 7) * 24; later(i * .13, () => { FX.boom(q[0] + dx, q[1] + dx * .5, 44 + i * 4); FX.smoke(q[0], q[1], 4, '80,82,90', 40); V.shake = 8; SE.hit(); }); } if (boss) later(1, () => { const [bx, by] = zone(h.i, 'body'); v.fade = 0; SE.brk(); V.shake = 20; punchIn(bx, by, .12); FX.add(.3, (c, k) => { if (!CALM) { c.fillStyle = `rgba(255,248,226,${.55 * (1 - k) * (1 - k)})`; c.fillRect(-60, -60, W + 120, H + 120); } }); FX.boom(bx, by, 112); FX.ring(bx, by, '#ffe0a0', 260); bits(bx, by, 26, 1, 460); SLOTS.forEach((p, i) => { if (!v.gone[p]) { const q = zone(h.i, p); flyOff(p, q[0], q[1], (i - 1.6) * 110 + Math.random() * 60, -300 - Math.random() * 190); } }); }); else FX.smoke(x, y, 6, '110,112,120', 44, 1.2); v.dying = true; if (!boss) mobFell(h.i); }
  refresh();
}
// 自分が攻撃を受けた瞬間
function hurtFx(e, kind) {
  const [x, y] = meZone(e.p || 'body'); if (e.miss) { SE.miss(); label(MEPOS[0] + 40, MEPOS[1] - (tall ? 140 : 178), 'よけた！', '#9fdcff', 22); return; } 
  if (e.just) justFx(); if (e.big) buzz(e.just ? 0 : e.guard ? 25 : 120); e.guard ? SE.guard() : e.big ? SE.big(myMat(e.p)) : SE.hit(myMat(e.p)); V.shake = e.big && !e.guard ? 18 : 6; if (e.guard) { V.stop = .06; FX.ring(MEPOS[0] + 40, y, '#aee4ff', 96); FX.flash(MEPOS[0] + 52, y, 80, '150,215,255', .24); spark(MEPOS[0] + 52, y, 12, '#9fdcff', 260); } else impact(x, y, V.fs, kind, e.big, 1, -1);
  pinchCheck(); if (e.broke && e.p !== 'body') voiceOf(seriesOf().head, 'hurt'); label(x, y - 18, e.d, e.guard ? '#9fdcff' : '#ff8d7a', e.big ? 32 : 22); V.me.flash = e.p; V.me.flashT = .13; if (!e.guard) V.me.ow = e.big ? .8 : .5; V.me.recoil = e.guard ? .4 : e.big ? 2.2 : 1.4;
  if (e.walled) label(x + 30, y - 40, `壁 ${e.walled}`, '#cbb57f', 16);
  if (e.save) { SE.up(); FX.ring(MEPOS[0], MEPOS[1] - 80, '#ffe27a', 130); meLabel(145, 122, 'ねばった！', '#ffe27a', 26); }
  if (e.broke && e.p !== 'body') { V.me.gone[e.p] = true; buzz(90); SE.brk(myMat(e.p)); V.stop = .18; freeze(FEEL.crit); bits(x, y, 12, 1, 300); FX.boom(x, y, 48); label(x, y - 46, SLOT_NAME[e.p] + ' 故障！', '#ff5a3c', 22); }
  refresh();
}
let last = 0;
function frame(now) {
  requestAnimationFrame(frame); const raw0 = (now - last) / 1000 || 0, raw = Math.max(0, Math.min(.05, raw0)); last = now;   /* 時計がもどっても、時間はもどさない */ perfTick(raw0); fineTick(raw); warmTick(); coachTick(raw); tipTick(raw); figTick(raw); diaryTick(raw0);
  if (screen === 'title') { drawTitle(raw); return; } if (screen === 'talk') { drawTalk(raw); return; }
  if (screen === 'start' || screen === 'special') { idleT += raw; for (const q of figs) idleDraw(raw, q); return; }
  if (screen === 'home' || screen === 'garage' || screen === 'stage') { idleT += raw; for (const q of screen === 'home' ? [hbot, hport] : [screen === 'garage' ? bot : port]) if (q) idleDraw(raw, q); return; }
  if (screen === 'result') { stealTick(raw); return; }
  if (screen === 'ending') { drawEnding(raw); return; } if (screen === 'town') { drawTown(raw); return; } if (screen === 'gacha') { drawHutScreen(raw); return; }
  if (screen !== 'battle' || !B || !$('modal').hidden) return; const dt = raw * (DR ? 1 : S.opt.speed); if (V.focus) V.focus.t += raw; tick(feelTime(raw, dt)); if (B && screen !== 'talk') render(); drillFrame(raw);
}
// 画面の寄り。当たった場所へ、いっしゅん近づいて戻る
const punchIn = (x, y, z) => { if (!CALM && z > (V.z || 0)) { V.z = z; V.zx = x; V.zy = y; } };
// 必殺のカットイン。流れる帯の中に、技を出すロボの顔と技の名前を出す
const CUT = CALM ? .4 : .62;
// 専用の絵（assets/cut/。cut_系列）がある必殺は、画面いっぱいの絵で見せる。自分のときは、あたまとどうたいが同じ系列で、塗装していないときだけ（絵と姿がちがってしまうため）
const cutArt = (ser, mine) => { const id = 'cut_' + ser; if (!ART[id]) return null; if (mine) { const q = seriesOf(); if (q.head !== q.body || q.body !== ser || ['head', 'body'].some(s => paintOf(worn(s)))) return null; } else if (B.def.mix || B.def.rage) return null; return IMG[id] || null; };
// この戦いで使いそうな、必殺の絵と音を読んでおく（相手のボスと、自分のどうたい）
function cutReady() { for (const n of [B.isBoss ? foeSer() : bossSer(B.stage), seriesOf().body]) if (ART['cut_' + n]) { void IMG['cut_' + n]; cutLoad(n); } }
const cutIn = (ser, name, mine) => { const im = cutArt(mine ? seriesOf().body : ser, mine); V.cut = { t: 0, ser, name, mine, im, dur: im && !CALM ? 1.05 : CUT }; $('battle').classList.toggle('cutfull', !!im); if (im && SE.special(mine ? seriesOf().body : ser)) return; SE.cut(); later(.12, () => SE.cry(mine ? seriesOf().head : ser)); };
const THEME = { 0: '#3f86c9', 1: '#d9822b', 2: '#c8412f', 3: '#4c8a45', 4: '#d9a520', 5: '#3d5fae', 6: '#1f7f86', 7: '#3a76b8', 8: '#8fa52c', 9: '#5ab4dc', 10: '#6a4bb0', 11: '#9a6a3a', 12: '#d0566e', 13: '#c8501e', 14: '#8a58cc', 15: '#a08050', 16: '#46a88c', 17: '#8a44a8', 18: '#2f7a55', 19: '#e0a020', 20: '#c8454f', 21: '#2f9a94', 22: '#2f4f94', 23: '#a03038' };
// 画面いっぱいの絵。画面に合わせて切りぬくと頭や手がはみ出すので、絵は「全体が入る大きさ」の1.36倍までにして、ななめの枠に出し、まわりは同じ絵を暗くして敷く。技の名前は下に出す
function drawCutArt(c) {
  const q = V.cut, k = Math.min(1, q.t / q.dur), im = q.im, cov = Math.max(W / im.width, H / im.height), z0 = Math.min(cov, Math.min(W / im.width, H / im.height) * 1.36), z = z0 * (CALM ? 1 : 1.08 - .06 * k), d = q.mine ? 1 : -1, a = Math.min(1, k / .1) * (k > .88 ? (1 - k) / .12 : 1);
  const pw = Math.min(W, im.width * z0), ph = Math.min(H, im.height * z0), px = (W - pw) / 2, py = (H - ph) * .44, iw = im.width * z, ih = im.height * z, sl = 26;
  const edge = tall ? [[[px - 20, py + sl], [px + pw + 20, py]], [[px - 20, py + ph], [px + pw + 20, py + ph - sl]]] : [[[px + sl, -20], [px, H + 20]], [[px + pw, -20], [px + pw - sl, H + 20]]];
  c.save(); c.globalAlpha = a; c.fillStyle = '#080b14'; c.fillRect(-60, -60, W + 120, H + 120); c.drawImage(im, (W - im.width * cov) / 2, (H - im.height * cov) / 2, im.width * cov, im.height * cov); c.fillStyle = 'rgba(8,11,20,.68)'; c.fillRect(-60, -60, W + 120, H + 120);
  c.save(); c.beginPath(); for (const [x, y] of [edge[0][0], edge[0][1], edge[1][1], edge[1][0]]) c.lineTo(x, y); c.closePath(); c.clip();
  c.drawImage(im, (W - iw) / 2 + (CALM ? 0 : d * (k - .5) * 10), tall ? py + (ph - ih) / 2 : Math.min(0, Math.max(H - ih, H / 2 - ih * .42)), iw, ih); c.restore();
  c.strokeStyle = '#ffcf4a'; c.lineWidth = 5; for (const [s, e] of edge) { c.beginPath(); c.moveTo(...s); c.lineTo(...e); c.stroke(); }
  if (!CALM) add(c, () => { for (let i = 0; i < 22; i++) { const y = nHash(i, 1) * H, l = 120 + nHash(i, 2) * 260, x = ((nHash(i, 3) * 1600 + q.t * (1700 + nHash(i, 4) * 1700)) % 1600 - 400) * d + (d < 0 ? W : 0); c.fillStyle = `rgba(255,255,255,${.05 + nHash(i, 5) * .12})`; c.fillRect(x, y, l, 1 + nHash(i, 6) * 3); } });
  const g = c.createLinearGradient(0, H * .66, 0, H); g.addColorStop(0, 'rgba(8,11,20,0)'); g.addColorStop(1, 'rgba(8,11,20,.86)'); c.fillStyle = g; c.fillRect(-60, H * .66, W + 120, H * .34 + 60);
  if (k > .16) { const u = Math.min(1, (k - .16) / .12), fz = Math.min(tall ? 46 : 58, W * .86 / Math.max(4, q.name.length)) * (1 + 1.2 * Math.pow(1 - u, 3)); c.globalAlpha = a * Math.min(1, u * 2); c.font = `900 ${fz}px ${FONT}`; c.textAlign = 'center'; c.lineJoin = 'round'; c.translate(W / 2, H * (tall ? .86 : .87)); c.transform(1, 0, -.14, 1, 0, 0); c.strokeStyle = '#10161f'; c.lineWidth = 11; c.strokeText(q.name, 0, 0); c.fillStyle = '#fff'; c.fillText(q.name, 0, 0); if (q.mine && S.name && !DR) { c.font = `900 ${tall ? 17 : 20}px ${FONT}`; c.lineWidth = 6; c.strokeText(S.name, 0, -fz); c.fillStyle = '#ffdf80'; c.fillText(S.name, 0, -fz); } }
  c.restore(); if (k < .1 && !CALM) { c.fillStyle = `rgba(255,255,255,${.8 * (1 - k / .1)})`; c.fillRect(-60, -60, W + 120, H + 120); }
}
function drawCut(c) {
  if (V.cut.im) { drawCutArt(c); return; } const q = V.cut, k = q.t / CUT, ser = q.mine ? seriesOf() : foeBody(), col = THEME[q.ser] || '#8a4a9a', open = Math.min(1, k / .16) * (k > .84 ? (1 - k) / .16 : 1), hh = (tall ? 82 : 74) * outB(open), cy = tall ? BAND.y + (q.mine ? 146 : -130) : H * .46, d = q.mine ? 1 : -1, slide = (1 - Math.pow(1 - Math.min(1, k / .3), 3));
  c.save(); c.fillStyle = `rgba(8,11,20,${.62 * open})`; c.fillRect(-60, -60, W + 120, H + 120); c.translate(W / 2, cy); c.rotate(-.07 * d); c.beginPath(); c.rect(-W, -hh, W * 2, hh * 2); c.save(); c.clip();
  const g = c.createLinearGradient(-W * .6, 0, W * .6, 0); g.addColorStop(q.mine ? 0 : 1, '#10161f'); g.addColorStop(.5, col); g.addColorStop(q.mine ? 1 : 0, '#10161f'); c.fillStyle = g; c.fillRect(-W, -hh, W * 2, hh * 2);
  artCut(c, col, hh, q.t, d); add(c, () => { for (let i = 0; i < (CALM ? 0 : 26); i++) { const y = (nHash(i, 1) * 2 - 1) * 80, l = 90 + nHash(i, 2) * 220, x = ((nHash(i, 3) * 1400 + q.t * (1500 + nHash(i, 4) * 1700)) % 1400 - 700) * -d; c.fillStyle = `rgba(255,255,255,${.06 + nHash(i, 5) * .16})`; c.fillRect(x, y, l, 1 + nHash(i, 6) * 4); } stampFx(c, tinted2('dot', hexRgb(col)), -d * W * .22, 0, 190); });
  const z = tall ? 2.7 : 3, x = -d * (W * (tall ? .24 : .26)) - d * (1 - slide) * 260 + d * k * 16, jh = jointsOf(ser).head[1]; drawRobot(c, x, (GROUND - jh + 18) * z, z, ser, { t: V.t + q.t, tint: q.mine ? V.tint : B.def.rage ? HARD_TINT : B.def.mixTint || null, pose: { rot: { armR: .1, armL: -.1 }, gs: 0 } }, !q.mine); c.restore();
  c.fillStyle = '#ffcf4a'; c.fillRect(-W, -hh - 3, W * 2, 4); c.fillRect(-W, hh - 1, W * 2, 4);
  if (k > .12) { const u = Math.min(1, (k - .12) / .16), fz = Math.min(tall ? 32 : 44, (tall ? W * .56 : W * .5) / Math.max(4, q.name.length) * 1.05) * (1 + 1.4 * Math.pow(1 - u, 3)); c.globalAlpha = Math.min(1, u * 2) * open; c.font = `900 ${fz}px ${FONT}`; c.textAlign = 'center'; c.lineJoin = 'round'; c.translate(d * W * .19 + d * k * -10, fz * .36 + (tall && q.mine ? 34 : 0)); c.transform(1, 0, -.14, 1, 0, 0); c.strokeStyle = '#10161f'; c.lineWidth = 9; c.strokeText(q.name, 0, 0); c.fillStyle = '#fff'; c.fillText(q.name, 0, 0); if (q.mine && S.name && !DR) { c.font = `900 ${tall ? 14 : 17}px ${FONT}`; c.lineWidth = 5; c.strokeText(S.name, 0, -fz); c.fillStyle = '#ffdf80'; c.fillText(S.name, 0, -fz); } }
  c.restore();
}
function tick(dt) {
  V.rt = (V.rt || 0) + dt;
  if (V.cut) { if ((V.cut.t += dt) < V.cut.dur) return; V.cut = null; $('battle').classList.remove('cutfull'); }
  if (V.stop > 0) { V.stop -= dt; dt *= CALM ? 1 : .15; }   // 当たった瞬間だけ、時間をゆっくりにして重さを出す
  V.t += dt; V.shake = Math.max(0, V.shake - dt * (12 + V.shake * 3)); V.z = Math.max(0, (V.z || 0) * Math.exp(-dt * 7) - dt * .02); V.dimT = Math.max(0, (V.dimT || 0) - dt); V.dim = (V.dim || 0) + ((V.dimT > 0 ? 1 : 0) - (V.dim || 0)) * Math.min(1, dt * 11); if (V.walk < .35 || !entryNow()) V.intro = Math.max(0, V.intro - dt);
  for (const a of [V.me, ...V.foes]) { if (a.flashT > 0 && (a.flashT -= dt) <= 0) a.flash = null; a.recoil = Math.max(0, (a.recoil || 0) - dt * 5); if (a.ow > 0) a.ow -= dt; if (a.act && (a.act.t += dt) >= a.act.dur) a.act = null; if (a.dying) a.fade = Math.max(0, a.fade - dt * (B.isBoss ? .75 : 2.2)); }
  for (const q of V.fx) q.t += dt; V.fx = V.fx.filter(q => q.t < q.dur); { const go = V.later.filter(q => (q.t -= dt) <= 0); V.later = V.later.filter(q => q.t > 0); for (const q of go) q.fn(); }
  V.parts = V.parts.filter(p => { p.l -= dt; p.x += p.vx * dt; p.y += p.vy * dt; const q = Math.exp(-(p.dr || 0) * dt); p.vx *= q; p.vy = p.vy * q + (p.g ?? 520) * dt; if (p.va) p.a += p.va * dt; return p.l > 0; }); V.txt = V.txt.filter(p => { p.l -= dt; p.y -= 26 * dt; return p.l > 0; });
  V.flies = V.flies.filter(f => { f.l -= dt; f.x += f.vx * dt; f.y += f.vy * dt; f.vy += 760 * dt; f.r += f.vr * dt; if ((f.s = (f.s || 0) - dt) <= 0) { f.s = .07; FX.smoke(f.x, f.y, 1, '84,80,84', 6, .7); if (Math.random() < .5) spark(f.x, f.y, 2, '#ffb347', 90); } return f.l > 0; });
  if (DR && DR.card) return; if (V.hold > 0) { V.hold -= dt; if (V.hold <= 0) refresh(); return; }
  if (DR && DR.fin > 0) { if ((DR.fin -= dt) <= 0) drillEnd(); return; }
  if (V.end > 0) { if ((V.end -= dt) <= 0) finish(V.res); return; }
  if (V.next > 0) { if ((V.next -= dt) <= 0) { B.nextWave(); V.walk = 1.3; newFoes(); refresh(); } return; }
  if (V.walk > 0) { V.walk -= dt; V.scroll += 190 * dt; if ((V.foot = (V.foot || 0) - dt) <= 0) { V.foot = .27; stepNow(); } if ((V.puff -= dt) <= 0) { V.puff = .16; FX.smoke(MEPOS[0] - 26, MEPOS[1] - 3, 2, B.def.land === '水辺' ? '215,240,250' : B.def.land === '空中' ? '255,225,235' : '190,170,140', 20); } if (V.walk <= 0) refresh(); return; }
  if (B.state === 'command') { if (isAuto()) { doCommand(B.autoPick(autoPlan())); } return; }
  const c0 = B.state, big = B.foes[0].big; B.step(dt); consume(); if (!big && B.foes[0] && B.foes[0].big) { SE.warn(); }
  V.acc = (V.acc || 0) + dt; if (V.hold <= 0 && (B.state !== c0 || V.acc > .1)) { V.acc = 0; refresh(); }
}
function heap(c, off, y, h, col, step, seed) { c.fillStyle = col; for (let i = -1; i < W / step + 2; i++) { const n = i + Math.floor(off / step), x = i * step - off % step, r = Math.abs(Math.sin(n * 12.9 + seed) * 43758.5) % 1; c.beginPath(); c.moveTo(x - step * .5, y); c.lineTo(x - step * .2, y - h * (.5 + r * .4)); c.lineTo(x + step * .1, y - h * (.7 + r * .5)); c.lineTo(x + step * .35, y - h * (.35 + r * .5)); c.lineTo(x + step * .8, y); c.fill(); if (r > .6) c.fillRect(x, y - h * (1.1 + r * .5), 7, h); } }
function sky(c, a, b, d, sun) { const g = c.createLinearGradient(0, 0, 0, FLOOR); g.addColorStop(0, a); g.addColorStop(.6, b); g.addColorStop(1, d); c.fillStyle = g; c.fillRect(-20, -20, W + 40, H + 40); cc(c, W * .52, 150, 44, sun, null); }
function scrapyard(c) {
  sky(c, '#3a6f8f', '#8fb7b0', '#f3d59a', 'rgba(255,240,200,.75)'); heap(c, V.scroll * .25, FLOOR - 12, 84, '#7fa09a', 150, 1); heap(c, V.scroll * .55, FLOOR - 8, 58, '#5f7c7c', 110, 5);
  c.fillStyle = '#8a6a4c'; c.fillRect(-20, FLOOR - 14, W + 40, H); c.fillStyle = '#6f523a'; c.fillRect(-20, FLOOR + 14, W + 40, H);
  for (let i = -1; i < W / 70 + 2; i++) { const x = i * 70 - V.scroll % 70, n = i + Math.floor(V.scroll / 70); c.fillStyle = n % 3 ? '#a08161' : '#5b6670'; c.beginPath(); c.roundRect(x, FLOOR - 8 + (Math.abs(n) % 4) * 9, 16 + (Math.abs(n) % 3) * 6, 5, 2); c.fill(); }
}
// さびた港：夕焼けの海、遠くのクレーン、積まれたコンテナ、足元は浅い水
function harbor(c, t) {
  sky(c, '#4b4a78', '#d98a7a', '#ffd79a', 'rgba(255,226,160,.9)'); const sea = FLOOR - 46; c.fillStyle = '#3f6f86'; c.fillRect(-20, sea, W + 40, 90); c.fillStyle = 'rgba(255,226,160,.45)'; for (let i = 0; i < 6; i++) { const w = 74 - i * 9 + Math.sin(t * 2 + i) * 6; c.fillRect(W * .52 - w / 2, sea + 3 + i * 6, w, 2.5); }
  loop(.2, 260, (x, n) => { c.strokeStyle = '#6b5a7c'; c.lineWidth = 7; c.beginPath(); c.moveTo(x + 40, sea); c.lineTo(x + 52, sea - 104); c.moveTo(x + 92, sea); c.lineTo(x + 80, sea - 104); c.moveTo(x - 34, sea - 96); c.lineTo(x + 136, sea - 104 - n % 2 * 8); c.moveTo(x + 66, sea - 136); c.lineTo(x - 30, sea - 97); c.moveTo(x + 66, sea - 136); c.lineTo(x + 66, sea - 100); c.stroke(); });
  loop(.5, 190, (x, n) => { const col = ['#8f4a52', '#4f7288', '#a07845', '#5c7a63']; for (let q = 0; q < 3; q++) { if (q === 2 && n % 2) continue; const cx = x + (q === 2 ? 26 : q * 58), cy = FLOOR - 36 - (q === 2 ? 26 : 0); c.fillStyle = col[(n + q) % 4]; c.fillRect(cx, cy, 55, 26); c.fillStyle = 'rgba(0,0,0,.18)'; for (let r = 0; r < 6; r++) c.fillRect(cx + 5 + r * 8.5, cy + 3, 3, 20); } });
  c.fillStyle = '#5d6b73'; c.fillRect(-20, FLOOR - 14, W + 40, H); c.fillStyle = '#4b90a3'; c.fillRect(-20, FLOOR + 2, W + 40, H); c.fillStyle = '#3a7488'; c.fillRect(-20, FLOOR + 40, W + 40, H);
  c.strokeStyle = 'rgba(225,245,250,.6)'; c.lineWidth = 2.5; loop(1, 96, (x, n) => { const y = FLOOR + 10 + n % 4 * 15, k = Math.sin(t * 2 + n) * 5; c.beginPath(); c.moveTo(x + k, y); c.quadraticCurveTo(x + 9 + k, y - 5, x + 18 + k, y); c.quadraticCurveTo(x + 27 + k, y + 5, x + 36 + k, y); c.stroke(); });
}
// 勝ったら跳びはね、よけたら下がり、負けたらくずれる
function mePose(t) {
  const m = V.me; if (m.down) { const k = Math.min(1, (t - m.down) * 1.6); return { lean: -k * .5, y: k * 18, shake: 2 * (1 - k), rot: { armR: .22 + k * .9, armL: .22 + k * .9, head: k * .5 } }; }
  if (m.act && !(m.dodge && t - m.dodge < DODGE)) return poseOf(m.act); if (m.joy) { const q = Math.abs(Math.sin((t - m.joy) * 6)); return { y: -q * 24, rot: { armR: -.75 - q * .3, armL: -1.9 - q * .4 } }; }
  const dg = m.dodge && dodgePose((t - m.dodge) / DODGE, m.dk); if (dg) return dg; return B.guard ? { rot: { armR: -.55, armL: -.75 }, lean: -.05, sq: 6 } : V.walk > 0 ? null : idleOf(t, seriesOf(), 0, { fight: true });
}
const foePose = (v, t) => (v.dodge && dodgePose((t - v.dodge) / DODGE, v.dk)) || poseOf(v.act) || (B.isBoss && !v.dying && V.walk <= 0 ? idleOf(t, foeBody(), 1, { fight: true }) : null);
// 速く動いているときは残像を重ね、よけたときは、もとの場所に消えていく影を残す。draw(姿勢) で1体を描く
function actor(c, v, t, k, pose, draw) {
  const a = v.act, al = c.globalAlpha, dq = v.dodge ? (t - v.dodge) / DODGE : 1; if (dq >= 0 && dq < .8) { c.globalAlpha = al * .5 * (1 - dq / .8); draw({ rot: {} }); }
  const old = a && dq >= 1 && MELEE.includes(a.kind) ? s => a.t > s ? poseOf({ ...a, t: a.t - s }) : null : dq >= 0 && dq < 1 ? s => dodgePose(dq - s / DODGE, v.dk) : null;
  if (old && pose && !CALM) for (const i of [3, 2, 1]) { const q = old(i * .035); if (q && Math.abs((q.x || 0) - (pose.x || 0)) * k > 7 * i) { c.globalAlpha = al * (.34 - i * .08); draw(q); } }
  c.globalAlpha = al; draw(pose);
}
// ホーム・ガレージ・ステージ選択でも、ロボを動かし続ける
let idleT = 0, bot = null, port = null;
function idleDraw(dt, q) {
  const { c, w, h } = q; c.clearRect(0, 0, w, h); if (q.back) q.back(c);
  if (q.pop && (q.pop.k += dt * 2.6) >= 1) q.pop = null; if (q.cheer > 0) q.cheer -= dt; if (q.sew && (q.sew.k += dt / SEW.sec) >= 1) { const g = { armR: 'swing', armL: 'aim', head: 'nod', body: 'guts', legs: 'hop' }[q.sew.slot]; q.sew = null; if (GEST[g] && !q.poke) q.poke = [g, 0]; }
  if (q.poke && (q.poke[1] += dt / GEST[q.poke[0]][0]) >= 1) q.poke = null;
  drawIdle(c, q.x, q.y, q.s * fitS(q.ser, q.max), q.ser, { t: idleT, shine: q.shine, tint: q.tint, kai: q.kai, pop: q.pop, sew: q.sew, flash: q.pop && q.pop.k < .3 ? q.pop.slot : null, pose: q.cheer > 0 ? { y: -Math.abs(Math.sin(q.cheer * 9)) * 12, rot: { armR: -.7, armL: -1.7 } } : null }, q.flip, q.flip ? 3 : 0, { act: q.poke });
}
const loop = (k, step, f) => { const o = V.scroll * k; for (let i = -1; i < W / step + 2; i++) f(i * step - o % step, Math.abs(i + Math.floor(o / step))); };
const ground = (c, a, b, y = 14) => { c.fillStyle = a; c.fillRect(-20, FLOOR - 14, W + 40, H); c.fillStyle = b; c.fillRect(-20, FLOOR + y, W + 40, H); };
// まよいの森：木もれ日と大きな木、でこぼこの根っこ道
function forest(c, t) {
  sky(c, '#1f5a4e', '#6fae6e', '#e6ee9c', 'rgba(255,255,210,.55)');
  c.fillStyle = 'rgba(255,255,200,.13)'; for (let i = 0; i < 4; i++) { const x = W * (.2 + i * .22); c.beginPath(); c.moveTo(x, -10); c.lineTo(x + 34, -10); c.lineTo(x - 60, FLOOR); c.lineTo(x - 130, FLOOR); c.fill(); }
  loop(.2, 120, (x, n) => { c.fillStyle = '#4d8f63'; const h = 120 + n % 3 * 26; for (let q = 0; q < 3; q++) { c.beginPath(); c.moveTo(x - 44 + q * 7, FLOOR - 12 - q * h * .27); c.lineTo(x, FLOOR - h * .5 - q * h * .27); c.lineTo(x + 44 - q * 7, FLOOR - 12 - q * h * .27); c.fill(); } });
  loop(.5, 230, (x, n) => { c.fillStyle = '#5a4028'; c.beginPath(); c.moveTo(x - 24, FLOOR - 8); c.quadraticCurveTo(x - 8, FLOOR - 70, x - 12, -10); c.lineTo(x + 18, -10); c.quadraticCurveTo(x + 14, FLOOR - 70, x + 34, FLOOR - 8); c.fill(); c.fillStyle = '#2c6b46'; for (const [a, b, r] of [[-40, 8, 40], [6, 0, 50], [54, 12, 36]]) { c.beginPath(); c.arc(x + a, b, r, 0, 7); c.fill(); } if (n % 2) { cc(c, x + 2, 150, 9, '#3a2817', null); cc(c, x + 4, 150, 2.5, '#ffe27a', null); } });
  ground(c, '#5f7f3c', '#4a3a24', 6); loop(1, 84, (x, n) => { c.fillStyle = n % 2 ? '#6b5434' : '#38522a'; c.beginPath(); c.ellipse(x, FLOOR + 6 + n % 3 * 17, 24, 8, 0, 3.14, 6.28); c.fill(); c.fillStyle = '#86b552'; pg(c, [[x + 30, FLOOR + 4], [x + 33, FLOOR - 9], [x + 37, FLOOR + 4]], '#86b552', null); });
}
// 雷鳴ダム：夜の雷雲、放水するダム、水路
function dam(c, t) {
  sky(c, '#1c2140', '#3c4a75', '#7f86a8', 'rgba(220,225,255,.25)'); const fl = !CALM && Math.sin(t * .9) > .985;
  if (fl) { c.fillStyle = 'rgba(230,235,255,.35)'; c.fillRect(-20, -20, W + 40, H); } if (Math.sin(t * .9) > .95) { c.strokeStyle = '#fff6b8'; c.lineWidth = 3; c.beginPath(); c.moveTo(W * .3, 20); c.lineTo(W * .27, 74); c.lineTo(W * .31, 80); c.lineTo(W * .26, 150); c.stroke(); }
  loop(.12, 170, (x, n) => { c.fillStyle = '#2a3055'; for (const [a, b, r] of [[0, 26, 40], [44, 14, 48], [92, 28, 38]]) { c.beginPath(); c.arc(x + a, b + n % 2 * 8, r, 0, 7); c.fill(); } });
  loop(.3, 330, x => { c.fillStyle = '#5b6480'; c.fillRect(x, 142, 330, FLOOR - 150); c.fillStyle = '#6f7996'; c.fillRect(x, 132, 330, 14); for (let i = 0; i < 3; i++) { const q = x + 30 + i * 104; c.fillStyle = '#454d68'; c.fillRect(q, 164, 50, FLOOR - 170); c.fillStyle = 'rgba(170,215,240,.75)'; c.fillRect(q + 9, 178, 32, FLOOR - 184); c.fillStyle = 'rgba(255,255,255,.55)'; for (let r = 0; r < 4; r++) c.fillRect(q + 12 + r * 8, 180 + (t * 120 + r * 37) % (FLOOR - 214), 3, 24); } });
  loop(.6, 260, x => { c.strokeStyle = '#23283f'; c.lineWidth = 5; c.beginPath(); c.moveTo(x, FLOOR - 10); c.lineTo(x + 14, 96); c.lineTo(x + 28, FLOOR - 10); c.moveTo(x - 22, 112); c.lineTo(x + 50, 112); c.stroke(); c.lineWidth = 1.5; c.beginPath(); c.moveTo(x + 50, 112); c.quadraticCurveTo(x + 144, 146, x + 238, 112); c.stroke(); });
  ground(c, '#4c5570', '#2f5d80', 2); c.strokeStyle = 'rgba(200,230,250,.55)'; c.lineWidth = 2.5; loop(1, 92, (x, n) => { const y = FLOOR + 12 + n % 4 * 15, k = Math.sin(t * 3 + n) * 6; c.beginPath(); c.moveTo(x + k, y); c.quadraticCurveTo(x + 10 + k, y - 6, x + 20 + k, y); c.quadraticCurveTo(x + 30 + k, y + 6, x + 40 + k, y); c.stroke(); });
}
// 天空ロケット基地：雲の上の星空、発射台のロケット、宙に浮く足場
function rocketBase(c, t) {
  sky(c, '#141a44', '#5a4f9c', '#f2a3b0', 'rgba(255,240,230,.85)'); for (let i = 0; i < 46; i++) { const x = (i * 97.3) % W, y = (i * 53.7) % 150; c.fillStyle = `rgba(255,255,255,${.35 + .45 * Math.abs(Math.sin(t + i))})`; c.fillRect(x, y, i % 5 ? 1.8 : 3, i % 5 ? 1.8 : 3); }
  loop(.3, 380, x => { c.strokeStyle = '#8b3f55'; c.lineWidth = 5; c.beginPath(); c.moveTo(x + 116, FLOOR); c.lineTo(x + 116, 84); c.moveTo(x + 142, FLOOR); c.lineTo(x + 142, 84); for (let i = 0; i < 7; i++) { c.moveTo(x + 116, 100 + i * 28); c.lineTo(x + 142, 114 + i * 28); } c.stroke(); pg(c, [[x + 60, 150], [x + 80, 92], [x + 100, 150], [x + 100, FLOOR], [x + 60, FLOOR]], '#d9deee', null); c.fillStyle = '#5b6cb0'; c.fillRect(x + 60, 206, 40, 12); pg(c, [[x + 60, 236], [x + 42, FLOOR], [x + 60, FLOOR]], '#b8495a', null); pg(c, [[x + 100, 236], [x + 118, FLOOR], [x + 100, FLOOR]], '#b8495a', null); cc(c, x + 80, 166, 9, '#5b6cb0', null); });
  for (const [k, y, col] of [[.4, FLOOR - 4, 'rgba(255,215,220,.6)'], [.8, FLOOR + 66, 'rgba(255,235,235,.85)']]) loop(k, 150, (x, n) => { c.fillStyle = col; for (const [a, b, r] of [[0, 0, 30], [40, -9, 38], [84, 2, 30]]) { c.beginPath(); c.arc(x + a, y + b + n % 2 * 6 + 12, r, 0, 7); c.fill(); } });
  c.fillStyle = '#55608a'; c.fillRect(-20, FLOOR - 10, W + 40, 34); c.fillStyle = '#7e8bb8'; c.fillRect(-20, FLOOR - 14, W + 40, 6); c.fillStyle = '#39426a'; c.fillRect(-20, FLOOR + 24, W + 40, 6); loop(1, 88, (x, n) => { c.fillStyle = n % 2 ? '#ffd34d' : '#39426a'; c.fillRect(x, FLOOR + 6, 38, 5); });
}
// 海底トンネル：ガラスの天井ごしに見える海と、壁の灯り
function seaTunnel(c, t) {
  sky(c, '#0d3550', '#1f7285', '#5fb3ad', 'rgba(0,0,0,0)'); c.fillStyle = 'rgba(190,250,240,.09)'; for (let i = 0; i < 5; i++) { const x = W * (.1 + i * .2); c.beginPath(); c.moveTo(x, -10); c.lineTo(x + 40, -10); c.lineTo(x - 30, FLOOR); c.lineTo(x - 110, FLOOR); c.fill(); }
  loop(.12, 210, (x, n) => { for (let q = 0; q < 3; q++) { const fx = x + 30 + q * 52, y = 74 + (n * 37 + q * 41) % 110; c.fillStyle = '#184f68'; c.beginPath(); c.ellipse(fx, y, 15, 6, 0, 0, 7); c.fill(); pg(c, [[fx + 12, y], [fx + 24, y - 7], [fx + 24, y + 7]], '#184f68', null); } });
  loop(.25, 160, (x, n) => { c.fillStyle = '#1a5a62'; for (let q = 0; q < 4; q++) { const h = 46 + (n * 29 + q * 23) % 62; c.beginPath(); c.moveTo(x + q * 34, FLOOR); c.quadraticCurveTo(x + q * 34 - 16, FLOOR - h * .5, x + q * 34 + 4, FLOOR - h); c.quadraticCurveTo(x + q * 34 + 20, FLOOR - h * .5, x + q * 34 + 14, FLOOR); c.fill(); } });
  loop(.6, 250, x => { c.strokeStyle = '#294457'; c.lineWidth = 15; c.beginPath(); c.moveTo(x, FLOOR); c.lineTo(x, 96); c.quadraticCurveTo(x + 6, 34, x + 125, 26); c.quadraticCurveTo(x + 244, 34, x + 250, 96); c.stroke(); c.strokeStyle = '#4c7186'; c.lineWidth = 4; c.beginPath(); c.moveTo(x - 3, FLOOR); c.lineTo(x - 3, 98); c.stroke(); for (let q = 0; q < 4; q++) cc(c, x, 130 + q * 44, 3.4, '#cda85c', null); rr(c, x - 9, 104, 18, 24, 6, '#ffe9a6', '#294457', 3); });
  c.fillStyle = '#35505f'; c.fillRect(-20, FLOOR - 30, W + 40, 18); ground(c, '#6b7f7c', '#4a5d5f', 4); loop(1, 90, (x, n) => { c.fillStyle = n % 2 ? '#5a6e6d' : '#3e5053'; c.beginPath(); c.ellipse(x, FLOOR + 10 + n % 3 * 18, 26, 7, 0, 3.14, 6.28); c.fill(); if (n % 3 === 0) { c.fillStyle = '#cda85c'; c.fillRect(x + 34, FLOOR - 12, 30, 4); } });
}
const SCENE = { ...SCENE2, 21: firstFactory, 22: firstFactory, 23: firstFactory, 24: firstFactory, 25: firstFactory, 6: seaTunnel, 1: scrapyard, 2: harbor, 3: forest, 4: dam, 5: rocketBase };
// 背景のイラストがあれば空と遠景を差し替え、地面はコードの絵を重ねる
function scene(c, st, t) {
  if (isNaN(st)) { const im = IMG['bg_' + st]; if (!im) { ground(c, '#3a3350', '#2a2440'); return; } const h = 503, w = h * im.width / im.height, o = V.scroll * .5, k = Math.floor(o / w); for (let i = 0; i * w < W + w; i++) { const x = i * w - (o - k * w); c.save(); if ((i + k) % 2) { c.translate(x + w + .5, -84); c.scale(-1, 1); } else c.translate(x, -84); c.drawImage(im, 0, 0, w + 1, h); c.restore(); } return; }   // コラボの背景は、地面までふくめて1枚の絵
  if (!IMG['bg_' + st]) { SCENE[st](c, t); return; }
  if (ART['bg_' + st][1] === 1) return drawBgFull(c, 'bg_' + st, V.scroll);
  drawBgArt(c, 'bg_' + st, V.scroll); c.save(); c.beginPath(); c.rect(-20, FLOOR - 14, W + 40, H); c.clip(); SCENE[st](c, t); c.restore();
}
// 守りの光：ふちが明るい玉に、六角のもようが流れる
// 子機の場所。縦画面は頭の左右、横画面は左上の表示にかくれないように、2機とも前
const dronePos = (q, t) => { const w = Math.sin(t * 2 + q * 2) * 10, b = Math.sin(t * 3 + q) * 6; return tall ? [MEPOS[0] + 54 - q * 98 + w, MEPOS[1] - 208 + b + q * 14] : [MEPOS[0] + 78 + q * 60 + w, MEPOS[1] - 208 + b + q * 18]; };
function shell(c, x, y, a, b, rgb, t) {
  if (artShell(c, x, y, a, b, t)) return;
  c.save(); c.translate(x, y); c.scale(a, b); const g = c.createRadialGradient(-.25, -.3, .1, 0, 0, 1); g.addColorStop(0, `rgba(${rgb},.04)`); g.addColorStop(.72, `rgba(${rgb},.14)`); g.addColorStop(.95, `rgba(${rgb},.55)`); g.addColorStop(1, `rgba(${rgb},0)`); c.fillStyle = g; c.beginPath(); c.arc(0, 0, 1, 0, 7); c.fill(); c.clip();
  add(c, () => { c.lineWidth = .014; for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) { const px = i * .3 + (j & 1) * .15, py = j * .26, r = Math.hypot(px, py), w = .5 + .5 * Math.sin(t * 5 - r * 7); if (r > 1.05) continue; c.strokeStyle = `rgba(${rgb},${(.1 + .45 * r) * w})`; c.beginPath(); for (let q = 0; q < 6; q++) c.lineTo(px + Math.sin(q * 1.047) * .165, py + Math.cos(q * 1.047) * .165); c.closePath(); c.stroke(); } c.fillStyle = 'rgba(255,255,255,.5)'; c.beginPath(); c.ellipse(-.45, -.55, .26, .1, -.75, 0, 7); c.fill(); }); c.restore();
}
const BACKLIT = new Set([4, 6, 11, 13, 18, 20, 24, 25]);   // 暗い背景では、ロボのうしろをほんのり明るくする
function render() {
  makeFxTex(); fxArtIn(); const c = ctx, t = V.t; c.save(); if (V.shake && !CALM) c.translate(Math.sin(V.rt * 71) * V.shake * .55, Math.sin(V.rt * 97 + 1) * V.shake * .5); if (V.z > .002) { const z = 1 + V.z, zx = Math.max(0, Math.min(W, V.zx)), zy = Math.max(0, Math.min(H, V.zy)); c.translate(zx, zy); c.scale(z, z); c.translate(-zx, -zy); }
  const fk = focusK(); if (fk > 0) { const z = 1 + FEEL.zoom * fk, q = V.focus; c.translate(q.x, q.y); c.scale(z, z); c.translate(-q.x, -q.y); }
  const en = entryNow();
  if (tall) { paneBg(c, t, false); band(c); } else { scene(c, scn(), t); ambient(c, scn(), t, false); }
  if (V.dim > .01) { c.fillStyle = `rgba(9,12,24,${.55 * V.dim})`; c.fillRect(-60, -60, W + 120, H + 120); }
  ultDraw(c); const enter = V.walk > 0 && !en ? V.walk * 260 : 0;
  B.foes.forEach((f, i) => { const v = V.foes[i]; if (!v || v.fade <= 0) return; const [x, y, k] = foePos(i); c.globalAlpha = v.fade; if (BACKLIT.has(scn()) && !enter) glow(c, x, y - (f.boss ? 84 : 34) * k, (f.boss ? 120 : 62) * k, '255,226,186', .3); if (!enter && !en) tellDraw(c, f, x, y, k, t, false); if (f.boss) actor(c, v, t, k, v.dying ? { shake: 3, lean: -(1 - v.fade) * .25, y: (1 - v.fade) * 14 } : tellPose(foePose(v, t), f, v, t), pose => { const go = () => drawRobot(c, x + enter, y, k, foeBody(), { rage: !!V.rage && !v.dying, ...v, t, walk: enter ? t : 0, pose, tired: f.hp.body < f.max.body * .3, tint: woundTint(B.def.rage ? HARD_TINT : B.def.mixTint, f.hp, f.max), hurt: hurtOf(f.hp, f.max) }, true); en ? entryDraw(c, x, y, k, go) : go(); }); else { if (B.def.scene && !enter) glow(c, x, y - 30 * k, 52 * k, '255,236,214', .42); if (f.gold) goldShine(c, x + enter, y, k, t); const mood = f.boss || enter ? '' : mobMood(i, t); actor(c, v, t, k, f.hide ? { y: 14 } : v.dying ? { y: -(1 - v.fade) * 60, lean: (1 - v.fade) * 3 } : foePose(v, t) || moodPose(mood, t, i), pose => drawMob(c, x + enter, y, k, { ...v, t: t + i, walk: enter, pose, wound: wounded(f.gold ? GOLD_TINT : null, f.hp.body / f.max.body) }, f.d.art || B.stage)); moodMark(c, mood, x, y, k * (f.mid ? 1.5 : 1), t); } c.globalAlpha = 1;
    if (f.hide && !enter && !en && f.hp.body > 0) for (let q = 0; q < 9; q++) { const a = (t * .7 + q / 9) % 1; artFog(c, x + Math.sin(q * 7) * 70, y - a * 150, 20 + a * 24, .85 * Math.min(1, a * 6) * (1 - a), '150,212,222', q) || cc(c, x + Math.sin(q * 7) * 70, y - a * 150, 12 + a * 16, `rgba(140,205,215,${.5 * (1 - a)})`, null); }
    if (f.burnT > 0 && f.hp.body > 0 && !enter && !en) for (let q = 0; q < 6; q++) { const a = (t * 1.5 + q / 6) % 1, r = f.boss ? 60 : f.mid ? 40 : 20; flameFx(c, x + (q - 2) * r * .42 + Math.sin(q * 9) * 5, y - 4, 52 + 22 * nHash(q, 1), t, q); }
    if (f.acid > 0 && f.hp.body > 0 && !enter && !en) { const yy = y - (f.boss ? 192 : f.mid ? 175 : 92); rr(c, x - 27, yy - 12, 54, 18, 9, '#4d7a1e', '#cdf58a', 2); c.fillStyle = '#efffd0'; c.font = `900 12px ${FONT}`; c.textAlign = 'center'; c.fillText(`酸 ×${f.acid}`, x, yy + 1.5); }
    if (f.coldT > 0 && f.hp.body > 0 && !enter && !en) for (let q = 0; q < 6; q++) { const a = (t * .5 + q / 6) % 1, r = f.boss ? 66 : f.mid ? 44 : 24; artChill(c, x + Math.sin(q * 9) * r, y - a * r * 2, 8 + nHash(q, 3) * 4, Math.min(1, (1 - a) * 1.6)) || pg(c, [[x + Math.sin(q * 9) * r, y - a * r * 2 - 5], [x + Math.sin(q * 9) * r + 5, y - a * r * 2], [x + Math.sin(q * 9) * r, y - a * r * 2 + 5], [x + Math.sin(q * 9) * r - 5, y - a * r * 2]], `rgba(220,245,255,${.9 * (1 - a)})`, null); }
    if (f.mirT > 0 && !enter && !en && !artShell(c, x, y - 108, 98, 112, t, '214,176,255')) { c.strokeStyle = `rgba(210,180,255,${.6 + .3 * Math.sin(t * 9)})`; c.lineWidth = 6; c.setLineDash([16, 8]); c.beginPath(); c.ellipse(x, y - 108, 98, 112, 0, 0, 7); c.stroke(); c.setLineDash([]); }
    if (f.shield > 0 && !enter && !en) { shell(c, x, y - 108, 96, 112, '140,212,255', t); }
    if (!enter && !en) tellDraw(c, f, x, y, k, t, true); });
  if (B.isBoss && !enter && !en && V.hold <= 0 && B.foes[0].hp.body > 0) { const [x, y] = zone(0, B.target.p), r = 25 + Math.sin(t * 5) * 2; c.strokeStyle = INK; c.lineWidth = 6; c.beginPath(); c.arc(x, y, r, 0, 7); c.stroke(); c.strokeStyle = '#fff3b0'; c.lineWidth = 3; c.setLineDash([9, 6]); c.stroke(); c.setLineDash([]); }
  if (BACKLIT.has(scn())) glow(c, MEPOS[0], MEPOS[1] - 84 * MEPOS[2], 120 * MEPOS[2], '255,226,186', .3);
  tellMe(c, t); const ser = seriesOf(); actor(c, V.me, t, MEPOS[2], mePose(t), pose => drawRobot(c, ...MEPOS, ser, { ...V.me, t, walk: V.walk > 0 ? t : 0, pose, tired: B.hp.body < B.max.body * .3, shine: V.shine, tint: woundTint(V.tint, B.hp, B.max), hurt: hurtOf(B.hp, B.max), kai: V.kai }));
  if (B.smoke > 0) for (let q = 0; q < 10; q++) { const a = (t * .5 + q / 10) % 1; artFog(c, MEPOS[0] + Math.cos(q * 2.4 + t) * 62, MEPOS[1] - 30 - (q * 37 % 120) + Math.sin(t * 2 + q) * 6, 24 + a * 24, .78 * Math.min(1, a * 6) * (1 - a), '112,122,158', q) || cc(c, MEPOS[0] + Math.cos(q * 2.4 + t) * 62, MEPOS[1] - 30 - (q * 37 % 120) + Math.sin(t * 2 + q) * 6, 15 + a * 14, `rgba(60,70,98,${.42 * (1 - a)})`, null); }
  for (let q = 0; q < B.drones.length; q++) { const [x, y] = dronePos(q, t); if (artDrone(c, x, y, ser.armL, t)) continue; rr(c, x - 12, y - 5, 24, 11, 5, '#eef2fb', INK, 2.5); cc(c, x + 6, y, 3, '#7cf0c0', INK, 1.5); }
  if (B.wall > 0 && !artOne(c, 'props', 2, MEPOS[0] + 88, MEPOS[1] - 62, 70)) { c.globalAlpha = .82; for (let q = 0; q < 4; q++) rr(c, MEPOS[0] + 66, MEPOS[1] - 34 - q * 33, 24, 31, 4, q % 2 ? '#cbb57f' : '#b8a169', INK, 2.5); c.globalAlpha = 1; }
  if (B.guard) { shell(c, MEPOS[0] + 8, MEPOS[1] - 82, 86, 98, '150,218,255', t); }
  if (B.foes[0].fire && B.foes[0].hp.body > 0) { const [x, y] = foePos(0); for (let q = 0; q < 7; q++) { const a = (t * 1.6 + q / 7) % 1; flameFx(c, x + Math.sin(q * 9) * 58, y - 6 - nHash(q, 2) * 60, 60 + 40 * nHash(q, 1), t, q); } }
  if (B.boost > 0) { c.strokeStyle = 'rgba(255,240,180,.8)'; c.lineWidth = 3; for (let q = 0; q < 5; q++) { const x = MEPOS[0] - 70 - (t * 260 + q * 40) % 90, y = MEPOS[1] - 138 + q * 28; c.beginPath(); c.moveTo(x, y); c.lineTo(x - 34, y); c.stroke(); } }
  for (const q of V.fx) if (q.t >= 0) { c.save(); q.draw(c, Math.min(1, q.t / q.dur)); c.restore(); }
  if (tall) paneBg(c, t, true); else { ambient(c, scn(), t, true); foreground(c, scn(), H + 12, 78); }
  for (const f of V.flies) { c.save(); c.globalAlpha = Math.min(1, f.l * 3); c.translate(f.x, f.y); c.rotate(f.r); c.scale(-f.k, f.k); drawPart(c, f.slot, foeBody()[f.slot], V.t, 0, B.def.rage && HARD_TINT ? HARD_TINT[f.slot] : B.def.mixTint ? B.def.mixTint[f.slot] : null); c.restore(); }
  { const m = S.opt.light ? 50 : 170; if (V.parts.length > m) V.parts.splice(0, V.parts.length - m); } for (const p of V.parts) drawBit(c, p); c.globalAlpha = 1;
  c.textAlign = 'center'; c.lineJoin = 'round'; for (const p of V.txt) { const age = .95 - p.l, pop = CALM ? 1 : p.num ? 1 + 1.1 * Math.exp(-age * 17) * Math.cos(age * 24) : Math.min(1, .5 + age * 6); c.globalAlpha = Math.min(1, p.l * 3); c.font = `900 ${Math.round(p.z * (S.opt.big && !p.num ? 1.18 : 1) * pop * (p.num ? 1.12 : 1))}px ${FONT}`; let x = p.x; const y = tall ? Math.max(52 + p.z, p.y) : p.y; if (tall) { const m = c.measureText(p.s).width / 2 + 6; x = Math.max(m, Math.min(W - m, x)); } c.strokeStyle = INK; c.lineWidth = p.num ? 6 : 5; c.strokeText(p.s, x, y); if (p.num) { const g = c.createLinearGradient(0, y - p.z, 0, y); g.addColorStop(0, '#fff'); g.addColorStop(.75, p.col); c.fillStyle = g; } else c.fillStyle = p.col; c.fillText(p.s, x, y); } c.globalAlpha = 1; c.restore(); focusBars(c, fk);
  if (V.cut) { drawCut(c); return; } if (V.walk <= 0) timeline(c); if (DR) drillDraw(c);
  if (V.two && V.rt - V.two.at < 1.6) { const k = V.rt - V.two.at; c.globalAlpha = Math.min(1, k * 6, (1.6 - k) * 4); c.fillStyle = 'rgba(40,24,66,.9)'; c.fillRect(0, 120, W, 74); c.fillStyle = '#ffd98a'; c.font = `900 34px ${FONT}`; c.textAlign = 'center'; c.fillText(V.two.title, W / 2, 158); c.fillStyle = '#fff'; c.font = `700 14px ${FONT}`; c.fillText(V.two.text || `曲と動きが変わる。「${V.two.name}」に注意`, W / 2, 182, W - 16); c.globalAlpha = 1; }
  if (V.intro > 0 && B.isBoss && !(en && V.walk >= .35)) { const ix = W / 2; c.globalAlpha = Math.min(1, V.intro * 2); c.fillStyle = 'rgba(26,29,36,.86)'; c.fillRect(0, 120, W, 74); c.fillStyle = '#ffb347'; c.font = `900 34px ${FONT}`; c.textAlign = 'center'; c.fillText(B.def.boss.name, ix, 158); c.fillStyle = '#fff'; c.font = `700 14px ${FONT}`; c.fillText(B.def.boss.move && !isGuest(foeSer()) ? `${B.def.boss.move.name}に注意。${SLOT_NAME[B.def.boss.move.need]}を壊すと止まる` : lastRun.tower ? `${floorsOf(S.run) + TOWER.step}階のボス` : isGuest(foeSer()) ? `「${GUESTS[foeSer()].say}」` : '欲しいパーツを狙って壊そう', ix, 181, W - 20); c.globalAlpha = 1; }
}
const FONT = '"Hiragino Maru Gothic ProN","Yu Gothic UI",Meiryo,sans-serif';
// 縦画面の背景。上の段と下の段に、同じ場所の別のところを映す
// いちばん手前の飾り。背景より速く流す。ロボの足もとより下にだけ置く（ボタンや体力は、この絵より手前にある）
function foreground(c, st, base, max) {
  if (!ART[`front_${st}_0`]) return; const step = 460, o = V.scroll * 1.7 + 190, n = Math.floor(o / step); for (let i = -1; i < W / step + 1; i++) { const j = i + n, id = `front_${st}_${Math.abs(j) % 2}`, im = IMG[id]; if (!im) continue; const [, w, h] = ART[id], k = Math.min(1, max / h), x = i * step - (o - n * step) + nHash(j, 4) * 90; if (x > W || x + w * k < 0) continue; c.drawImage(im, x, base - h * k, w * k, h * k); }
}
function paneBg(c, t, front) {
  const e = Math.tan(BAND.tilt) * W / 2, s0 = V.scroll;
  for (const up of [true, false]) {
    const fl = up ? TFLOOR.foe - 4 : MEPOS[1] - 4, top = up ? 0 : BAND.y, z = Math.max(1, (fl - top + 12) / FLOOR); c.save(); c.beginPath();
    if (up) { c.moveTo(-20, -20); c.lineTo(W + 20, -20); c.lineTo(W, BAND.y - e); c.lineTo(0, BAND.y + e); } else { c.moveTo(0, BAND.y + e); c.lineTo(W, BAND.y - e); c.lineTo(W + 20, H + 20); c.lineTo(-20, H + 20); } c.clip();
    c.save(); c.translate(-(z - 1) * W / 2, fl - FLOOR * z); c.scale(z, z); V.scroll = s0 + (up ? 300 : 0); if (!front) scene(c, scn(), t); ambient(c, scn(), t, front); c.restore(); if (!up && front) foreground(c, scn(), MEPOS[1] + 84, 68);
    if (!up && !front) { const g = c.createLinearGradient(0, fl + 6, 0, fl + 108); g.addColorStop(0, 'rgba(15,23,30,0)'); g.addColorStop(.6, 'rgba(15,23,30,.72)'); g.addColorStop(1, 'rgba(15,23,30,1)'); c.fillStyle = g; c.fillRect(-20, fl + 6, W + 40, H); } c.restore();
  } V.scroll = s0;
}
// 上下を区切る帯。中に行動順を出す
function band(c) {
  c.save(); c.translate(W / 2, BAND.y); c.rotate(-BAND.tilt); c.fillStyle = '#16212b'; c.fillRect(-W, -BAND.h, W * 2, BAND.h * 2); c.fillStyle = '#ffcf4a'; c.fillRect(-W, -BAND.h, W * 2, 4); c.fillRect(-W, BAND.h - 4, W * 2, 4);
  if (V.walk <= 0) { c.translate(-W / 2, 0); timeAxis(c, 58, W - 86, 0); } c.restore();
}
// 行動順の表示。左端が「いま」、右へ5秒ぶん
const axisW = () => { const L = 212, R = W - (DR ? 180 : 232), w = Math.min(270, R - L - 72); return [tall ? 40 : (L + R) / 2 - w / 2 + 10, w]; }, axisBox = () => { const [x0, w] = axisW(); return [x0 - 48, 8, w + 76, axisH() + 4]; }, axisH = () => DR && DR.les.tallLine ? 60 : 46;   // 線の上に印を残す課では、箱を高くする
function timeline(c) {
  const [x0, w] = axisW(), by = drillTop() ? DR_TEXT + 8 : !tall && CO ? 136 : 108; if (!tall) { c.fillStyle = 'rgba(26,29,36,.82)'; c.beginPath(); c.roundRect(x0 - 46, 10, w + 72, axisH(), 12); c.fill(); timeAxis(c, x0, w, axisH() - 12); }
  const f = B.foes[0]; if (f.big) { c.fillStyle = '#c42616'; c.beginPath(); c.roundRect(x0 - 30, by, 160, 24, 8); c.fill(); c.fillStyle = '#fff'; c.textAlign = 'center'; c.font = `900 14px ${FONT}`; c.fillText(`${f.d.big.length > 5 ? '大技' : f.d.big}まで ${Math.max(0, f.left).toFixed(1)}秒`, x0 + 50, by + 17); }
}
function timeAxis(c, x0, w, y) {
  const X = s => x0 + Math.min(1, s / 5) * w;
  c.fillStyle = '#c9d3da'; c.font = `700 12px ${FONT}`; c.textAlign = 'center'; c.fillText('いま', x0 - (tall ? 32 : 25), y + 4); c.strokeStyle = '#5b6670'; c.lineWidth = 4; c.beginPath(); c.moveTo(x0, y); c.lineTo(x0 + w, y); c.stroke(); for (let i = 1; i <= 5; i++) { c.fillStyle = '#5b6670'; c.fillRect(X(i) - 1, y - 6, 2, 12); }
  if (DR && !tall) drillFlags(c, X, y); const mark = (s, col, txt, r) => { if (S.opt.cvd && txt !== '自') { const q = X(Math.max(0, s)), z = r * .92; c.save(); c.translate(q, y); if (txt === '大') c.rotate(.785); rr(c, -z, -z, z * 2, z * 2, 3, txt === '大' ? '#111' : col, txt === '大' ? '#ffd84a' : '#fff', 2.5); c.restore(); } else cc(c, X(Math.max(0, s)), y, r, col, '#fff', 2); c.fillStyle = '#fff'; c.font = `900 11px ${FONT}`; c.fillText(txt, X(Math.max(0, s)), y + 4); };
  B.foes.forEach(f => { if (f.hp.body > 0 && f.left < 50) mark(f.left, f.big ? '#e0301e' : '#b5622a', f.big ? '大' : '敵', f.big ? 15 : 11); }); mark(B.left / B.speed(), '#2f7fb8', '自', 12);
}
// 金のザコ。絵に金色を重ね、まわりに光の粒を出す
const GOLD_TINT = '#e9a90b|0|.1';
function goldShine(c, x, y, k, t) { glow(c, x, y - 32 * k, 62 * k, '255,214,90', .45 + .12 * Math.sin(t * 4)); if (CALM) return; for (let i = 0; i < 5; i++) { const a = (t * .55 + i / 5) % 1, r = (3.2 - a * 2) * k, px = x + Math.sin(i * 2.4 + t * .6) * 36 * k, py = y - (8 + a * 78) * k; pg(c, [[px, py - r * 2], [px + r * .6, py], [px, py + r * 2], [px - r * .6, py]], `rgba(255,240,170,${.95 * (1 - a)})`, null); } }
// ---- 結果 ----
const button = (t, fn, c) => { const b = el('button', c, t); b.onclick = () => { audioOn(); SE.tap(); fn(); }; return b; };
// 結果の箱を用意する。うしろには、戦った場所の絵を敷く
function resBox(st, cls = '') { const b = $('resbox'), im = IMG['bg_' + st]; b.innerHTML = ''; b.className = cls; $('result').style.backgroundImage = im ? `linear-gradient(rgba(15,23,30,.5),rgba(15,23,30,.62)),url("${im.src}")` : ''; show('result'); return b; }
function openPause() {
  if (!B || B.state === 'win' || B.state === 'lose') return; if (DR) { openSkip(); return; } const tw = lastRun.tower;
  modal('一時停止', d => { d.append(el('p', '', tw ? '途中でやめると、ごほうびは半分になる。' : lastRun.trip ? '越えたエリアまでは保存ずみ。このエリアの最初から、また始められる。' : lastRun.ride ? 'ためし乗りは、いつやめても損はない。' : 'やめると、このボス戦は最初からになる。')); const r = el('div', 'opts'), q = button(tw ? '塔をおりる' : lastRun.ride ? 'ためし乗りをやめる' : 'やめてホームへ', () => { $('modal').hidden = true; if (!B) return; if (lastRun.shade) { openLook('share'); return; } if (lastRun.ride) { openHut('gold'); return; } if (tw) { B.state = 'lose'; endTower(false, true); } else openHome(); }); q.id = 'quit-go'; r.append(pauseOpt(), q, button('続ける', closeModal, 'go2')); d.append(r); });
}
function finish(win) {
  diaryFight(win); if (DR) { drillEnd(); return; } guideHide(); bgm('garage'); if (lastRun.shade) { endShade(win); return; } if (lastRun.ride) { endRide(win); return; } msGot = addMs(S, B); if (lastRun.tower) { if (win) restTower(); else endTower(false); return; } lookKeep(); if (lastRun.trip && win && !B.isBoss) { areaClear(); return; }
  if (S.road) roadTake(S, 0); const broken = B.broken(), st = B.stage, rv = lastRun.rival, isR = rv != null, box = resBox(scn(), win ? 'win' : ''), key = isR ? spKey(rv) : keyOf(st, lastRun.hard), def = B.def, bt = el('div', 'btns'); let to = box, wg = 0;
  const screws = Math.round(def.screws * (win ? 1 : B.isBoss ? .5 : 0) * (lastRun.direct ? DIRECT_SCREW : 1)); S.screws += screws; const xp = addXp(S, win ? lastRun.direct ? XP.direct : XP.boss : B.isBoss ? XP.boss * XP.lose * (1 - B.foes[0].hp.body / B.foes[0].max.body) : 0, st, lastRun.hard); const tr = !win && !!lastRun.trip; if ((win && !isR) || tr) S.trip = null; rollShop(S); /* 負けたら、ステージの最初から */ const mats = win ? matGain(lastRun.hard, lastRun.direct) : 0; if (mats) addMats(S, st, mats);
  if (win) {
    if (!isR && !lastRun.direct && roadOn(S, key)) S.road = { p: lootSlots(broken).map(s => s + '_0' + bossSer(st)), k: lastRun.hard ? 1 : 0 };
    S.kills[key] = killsOf(S, key) + 1; const first = S.cleared < st; if (first) { S.cleared = st; stSel = 0; } const got = rollDrops(broken, isR ? rv : bossSer(st)).map(id => { const o = gainPart(S, id, Math.random, lastRun.hard); return { ...o, alt: labAlt(S, o.it) }; }); autoStack(got); reqNews(reqUp(S, reqCtx('boss', { st, hard: !!lastRun.hard, direct: !!lastRun.direct, broke: broken }))); if (isR && +rv === weekNow() && weekOpen(S)) wg = weekGold(S); longWin(first && !isR, isR, st, broken); goalNews([...goalUp(S, 'boss'), ...goalUp(S, 'brk', broken.length), ...(isR && isWeek(rv) ? goalUp(S, 'week') : []), ...(swapped(S) >= 3 ? goalUp(S, 'swap') : [])]); save(); // 演出の前に保存する
    const { pz, own, lab } = prizeBox(got), g = to = el('div', 'gain'), row = (a, b) => { const r = el('p', 'row'); r.append(el('span', '', a), el('b', '', b)); return r; }, pair = (...x) => { const r = el('div', 'pair'); r.append(...x); return r; }, ownRow = row('持っている数', ''); ownRow.lastChild.replaceWith(own);
    const hd = el('h3', '', `${def.boss.name}を倒した`); if (LOOK) hd.append(lookBtn()); g.append(hd, xpLine(xp), msRow(), pair(row('ネジ', `＋${screws}`), row('資材', matText(st, mats))), pair(ownRow, picksOwed(S, key) ? row('撃破', `${killsOf(S, key)}回　ごほうび！`) : row('ごほうびまで', `あと${PICK_EVERY - killsOf(S, key) % PICK_EVERY}回`)), lab);
    if (first) g.append(el('p', 'news', st < LAST_STAGE ? `ステージ${st + 1}「${STAGES[st + 1].name}」${st === 1 ? 'と「街」' : st === HUT_AT && OPEN.gacha ? 'と「ガチャ小屋」' : st === CHAPTER1 ? '、ハード、「塔」' : st % 5 === 0 ? `と、${chapterOf(st)}章のハード` : ''}が開いた！${CHAPTERS[chapterOf(st)].to === st && st <= END_STAGE ? st === CHAPTER1 ? ' スペシャルステージも開いた！' : ' ライバルも現れた！' : ''}` : st === END_STAGE ? 'さいごのボスを倒した！　4章のハードが開いた！ ライバルも現れた！' : '月のうら側の、みんなの目を覚ました！　5章のハードが開いた！')); setTimeout(SE.up, 250); box.append(pz, g); if (!openSteal(got)) setTimeout(SE.drop, 60);
    const mm = memoOf(isR ? key : st); if (mm && mm.n() === MEMO_AT) g.append(el('p', 'news', `${def.boss.name}の思い出「${mm.title}」が、${isR ? '「スペシャル」の' : ''}「お話」で聞けるようになった！`));
    if (wg) g.append(el('p', 'news', `きょうの相手に、はじめて勝った！　金のネジ ＋${wg}`)); if (isR && isGuest(rv) && S.kills[key] === 1 && letterOpen()) g.append(el('p', 'news', `6人全員に勝った！　ルルあての手紙「${LETTER}」が、「スペシャル」の「お話」に届いた！`));
    const af = lastRun.hard && S.kills[key] === 1 ? AFTER.findIndex((a, i) => a[1] === hardWon() && afterOpen(i)) : -1; if (af >= 0) g.append(el('p', 'news', `それからの町の話「${AFTER[af][0]}」が、「お話」で聞けるようになった！`));
    const cEnd = CHAPTERS[chapterOf(st)].to === st; if (first) bt.append(button(!cEnd ? 'つぎへ' : st === END_STAGE ? 'エンディングへ' : `${chapterOf(st)}章のお話へ`, cEnd ? () => openEnding(chapterOf(st)) : () => { stSel = 0; openStages(); }, 'main'));
  } else {
    const adv = adviceRow(), grow = Object.values(wornAll()).filter(canGrow).map(costOf), need = grow.length ? Math.min(...grow) : null, f = B.foes[0]; box.append(el('h2', '', 'どうたいが壊れた…'), el('p', '', B.isBoss ? `ボスの残りは${Math.max(1, Math.round(f.hp.body / f.max.body * 100))}%だった。` : 'ザコ戦で力尽きた。'), adv);
    box.append(el('p', 'news', `${screws ? `ネジ${screws}個を持ち帰った。` : '越えたエリアでもらった物は、手元に残っている。'}${need == null ? '' : S.screws >= need ? 'ガレージで、装備中のパーツを強化できる！' : `あと${need - S.screws}個で、装備中のパーツを強化できる。`}`), xpLine(xp), msRow());
  }
  if (S.road) bt.append(button(`あと${ROAD.pick}個もらう`, () => roadScreen(key), 'main')); else if (picksOwed(S, key)) bt.append(button('ごほうびを選ぶ', () => pickScreen(key), 'main')); else bt.append(button(tr ? 'ステージの最初から' : 'もう一度', () => isR ? startSpecial(rv) : startBattle(), 'main'));
  const g1 = !seen('equip') && win; if (g1) { bt.innerHTML = ''; bt.append(button('ガレージで付けてみよう', () => openGarage(), 'main')); } else { const h = button('ホームへ', () => openHome()); h.id = 'res-home'; bt.append(button('ガレージへ', () => openGarage()), h); } if (!win && LOOK) bt.append(lookBtn()); to.append(bt);
  if (win && !isR && S.kills[key] === 1 && !lastRun.hard) talkOnce('z' + st, st, () => show('result')); if (win && isR && S.kills[key] === 1) talkOnce(spTalk(rv, 'z'), spScene(rv), () => show('result'), +rv);   // 目を覚ましたボスと話してから、結果を見せる
}
// うばったパーツ。2個以上のときは、下の小さい絵を押すと、大きく見られる。はじめてのもの、クセを選べるもの、新しいクセの順に、先に見せる
function prizeBox(got) {
  let cv = el('canvas'); const pz = el('div', 'prize'), own = el('b'), lab = el('div', 'labbox'), many = got.length > 1, h2 = el('h2'), qp = el('p'), sub = el('p', 'sub'), row = el('div', 'loot'), v = o => o.first * 4 + !!o.alt * 2 + o.newQ, list = [...got].sort((a, b) => v(b) - v(a));
  const big = many ? tall ? H < 640 ? 70 : H < 720 ? 84 : 116 : H < 385 ? 100 : 116 : tall ? H < 720 ? 108 : 140 : W < 840 ? 148 : 168;
  const see = o => {
    const { it } = o, c = el('canvas'); cv.replaceWith(c); cv = c; pz.classList.toggle('kai', !!it.k); partIcon(cv, it.p, big); h2.textContent = partName(it); qp.textContent = `${SLOT_NAME[PARTS[it.p].slot]}・クセ「${quirkName(it)}」`; if (o.newQ) qp.append(el('em', 'fresh', o.first ? 'はじめて！' : '新しいクセ！')); sub.textContent = o.auto ? autoText(o) : modText(it); sub.classList.toggle('stk', !!o.auto);
    own.textContent = S.items.filter(x => x.p === it.p).length + '個'; lab.innerHTML = ''; if (o.alt) lab.append(o.pick = o.pick || quirkPick(it, o.alt)); lab.hidden = !o.alt; for (const b of row.children) b.setAttribute('aria-pressed', b === o.b);
  };
  pz.append(el('p', '', many ? `${got.length}個 うばった！` : 'うばった！'), cv, h2, qp, sub);
  if (many) { for (const o of list) { const b = o.b = el('button'), c = el('canvas'); b.append(c); partIcon(c, o.it.p, 40); if (o.first || o.alt || o.auto) b.append(el('em', '', o.alt ? '選' : o.auto ? '重' : '新')); b.setAttribute('aria-label', partName(o.it)); b.onclick = () => { audioOn(); SE.tap(); see(o); }; row.append(b); } pz.append(row); }
  see(list[0]); return { pz, own, lab };
}
// クセ研究所：2つの候補から選ぶ。選ばずに進むと、最初のほうになる
function quirkPick(it, alt) {
  const r = el('div', 'qpick'), a = { q: it.q, r: it.r }; r.append(el('p', 'sub hi', 'クセ研究所：好きなほうを選べる'));
  for (const o of [a, alt]) { const x = { ...it, ...o }, b = el('button'); b.append(el('b', '', quirkName(x)), el('small', '', modText(x))); b.setAttribute('aria-pressed', o === a); b.onclick = () => { audioOn(); SE.equip(); if (!itemOf(S, it.u)) return; it.q = o.q; if (o.r) it.r = o.r; note(S, it); save(); for (const e of r.querySelectorAll('button')) e.setAttribute('aria-pressed', e === b); }; r.append(b); } return r;
}
// 通しのごほうび：壊した部位から1つ選ぶ。選ぶまで S.road に残り、次にホームへもどったときにも出る
const roadKey = () => { const p = PARTS[S.road.p[0]]; return keyOf(stOfSer(p.series), !!S.road.k); };
function roadScreen(key = roadKey()) {
  const st = stOf(key), kai = !!S.road.k, box = resBox(st), r = el('div', 'picks'); box.append(el('h2', '', '通しのごほうび'), el('p', '', S.road.p.length > 1 ? `1つ選ぶと、そのパーツを${ROAD.pick}個もらえます` : `このパーツを、あと${ROAD.pick}個どうぞ`));
  S.road.p.forEach((id, i) => { const n = S.items.filter(x => x.p === id && !!x.k === kai).length, b = el('button'), cv = el('canvas'); b.append(cv, el('b', '', PARTS[id].name + (kai ? '改' : '')), el('small', '', n ? `${n}個持っている` : '未入手')); partIcon(cv, id, 72); b.onclick = () => { if (!S.road) return; audioOn(); const got = roadTake(S, i); for (const o of got) o.alt = labAlt(S, o.it); autoStack(got); save(); SE.up(); roadGot(key, got); }; r.append(b); }); r.id = 'roadpick'; box.append(r);
}
function roadGot(key, got) {
  const st = stOf(key), box = resBox(st, 'win'), { pz, own, lab } = prizeBox(got), g = el('div', 'gain'), bt = el('div', 'btns'), p = el('p', 'row'); p.append(el('span', '', '持っている数'), own); g.append(el('h3', '', '通しのごほうび'), p, lab);
  if (picksOwed(S, key)) bt.append(button('ごほうびを選ぶ', () => pickScreen(key), 'main')); else bt.append(button('もう一度', () => startBattle(st, false, isHard(key)), 'main')); const h = button('ホームへ', () => openHome()); h.id = 'res-home'; bt.append(button('ガレージへ', () => openGarage()), h); g.append(bt); box.append(pz, g);
}
function pickScreen(key) {
  const st = stOf(key), kai = isHard(key), rv = isSp(key), box = resBox(rv ? spBg(st) : st), ser = rv ? st : bossSer(st); box.append(el('h2', '', `${kai ? 'ハード ' : ''}${rv ? spName(st) : STAGES[st].boss.name} ${PICK_EVERY}回撃破のごほうび`), el('p', '', '好きなパーツを1個選んでね')); const r = el('div', 'picks');
  for (const s of SLOTS) { const id = s + '_0' + ser, n = S.items.filter(x => x.p === id && !!x.k === kai).length, b = el('button'), cv = el('canvas'); b.append(cv, el('b', '', PARTS[id].name + (kai ? '改' : '')), el('small', '', n ? `${n}個持っている` : (kai ? S.kai : S.book)[id] ? '0個' : '未入手')); partIcon(cv, id, 72); b.onclick = () => { if (!picksOwed(S, key)) return; S.picked[key] = (S.picked[key] || 0) + 1; const { it } = gainPart(S, id, Math.random, kai); save(); audioOn(); SE.up(); if (picksOwed(S, key)) pickScreen(key); else { openGarage(s); gSel = it.u; drawGarage(); } }; r.append(b); } box.append(r);
}
// ---- エンディング ----
const END_TEXT = [null,
  ['スターブースターの点火が止まり、', '空にひびいていた警報も、しずかになった。', '', '目を覚ました機械たちは、', 'ひとつ、またひとつと、持ち場へ帰っていく。', '', '小さなつぎはぎのロボは、自分の体を見る。', 'この腕も、この足も、みんなからもらったものだ。', '', 'そのとき、空の上から見えた。', '暗い海の底で、だれかが光を点滅させている。', '', '──タスケテ。', '', '', '1章　おわり', '', '海の底へ つづく'],
  ['オーロラの下で、キョッコーンが目を覚ました。', '光を点滅させていたのは、この観測所だった。', '', '「ずっと、見ていたんだ。', '　地の底から、ふしぎな力がのぼってくるのを。', '　その力にふれると、みんな、われをわすれてしまう」', '', 'つぎはぎのロボは、氷の下をのぞきこむ。', '黒いトンネルが、どこまでも続いていた。', '', '海と雪のなかまたちが、手をふっている。', 'もう、ひとりではない。', '', '', '2章　おわり', '', '地の底へ つづく'],
  ['古い炉の光が、ゆっくりと弱くなる。', '石の体のオオイニシエが、口をひらいた。', '', '「わたしは、力をおくっていただけだ。', '　あの子が、空の上でさみしがっていたから。', '　みんなをよべば、来てくれると思ったのだ」', '', '空の上には、はじまりの工場がある。', 'この星のロボは、みんなそこで生まれた。', '', '最後の1体だけを、残して。', '', '', '3章　おわり', '', '天空へ つづく'],
  ['ハジマリの体から、金の糸がほどけていく。', '集めたパーツが、きらきらと空にうかんだ。', '', '「ぜんぶ集めれば、さみしくないと思ったんだ。', '　でも、つなげても、つなげても、ひとりだった」', '', 'つぎはぎのロボは、自分の腕をさしだした。', '傷だらけで、色もばらばらの、つぎはぎの腕。', '', 'この腕は、ドリルのともだちにもらった。', 'この足は、海の底のともだちにもらった。', 'どこを取っても、ともだちがいる。', '', '「きみのパーツも、ひとつ、くれないか」', '「かわりに、ぼくのを、ひとつあげる」', '', 'ルルが、針を手にとる。', '金の糸が、ふたりの腕を、ひと針ずつつないでいく。', '', '「あなたがくれた糸です。', '　こんどは、わたしが、ぬいますね」', '', '1つだった糸は、2つに分かれ、', 'いま、3つの心をつないだ。', '', 'ハジマリは、はじめて笑った。', '', '工場に、また明かりがともる。', 'きょうも、どこかで、新しいロボが生まれる。', 'つぎはぎの街は、今日もにぎやかだ。', '', '', 'おしまい', '', 'あそんでくれて、ありがとう'],
  ['オルゴールの、さいごの音が、', '月のうら側に、しずかにひびいた。', '', 'ながい夢から、みんなが目を覚ます。', '探査員は、地図に、新しい足あとをかいた。', '温室では、名前のない花がひらいた。', '', '「おわるのが、こわかったの。', '　おわったら、だれも、いなくなると思って」', '', 'つぎはぎのロボが、手をたたいた。', 'ぱち、ぱち、ぱち。', '掃除機も、執事も、花の子も、手をたたいた。', '', '「おわったら、また、はじめればいいんです。', '　わたしたち、何度でも、聞きにきますから」', '', 'その夜、町の人たちは、空を見あげた。', '月から、聞いたことのない曲が、ふってきた。', '', '', '5章　おわり', '', 'またね、月のみんな']];
const END_SCENE = [0, 5, 10, 15, 20, 25];
function openEnding(ch = 1) { B = null; bgm('end'); E = { ch, t: 0, tint: tintsOf(wornAll()) }; if (!S.story[ch]) { S.story[ch] = 1; save(); } V = { scroll: 0 }; show('ending'); const k = Object.values(S.kills).reduce((a, b) => a + b, 0); $('endstat').textContent = `ロボLv${S.rl}　ボス撃破 ${k}回　集めたパーツ ${Object.keys(S.book).length}/${Object.keys(PARTS).length}種　見つけたクセ ${bookNow(S)}/${bookAll}`; }
function drawEnding(dt) {
  E.t += dt; V.scroll += dt * 42; const c = E.c || (E.c = fitCanvas($('ecv'), W, H)), t = E.t, fl = tall ? H * .74 : FLOOR, q = tall ? .5 : .74, mk = tall ? .8 : 1.02, gap = tall ? 54 : 92, low = tall ? H * .5 : 186, { from } = CHAPTERS[E.ch], fin = E.ch === END_CH, text = END_TEXT[E.ch];
  const z = tall ? fl / FLOOR : 1; c.save(); c.translate(-(z - 1) * W / 2, 0); c.scale(z, z); scene(c, fin && t > 16 ? [16, 7, 14, 5, 12, 17, 3, 20][Math.floor((t - 16) / 7) % 8] : END_SCENE[E.ch], t); c.restore();
  // さいごは、20体のボスが順番に歩いてくる
  if (fin) for (let i = 0; i < 20; i++) { const x = W + 60 + i * 104 - (t * 46) % (20 * 104 + W * .7); if (x > W * (tall ? .38 : .3) && x < W + 60) { c.globalAlpha = Math.min(1, (x - W * (tall ? .38 : .3)) / 50); drawRobot(c, x, fl + 3, q, Object.fromEntries(SLOTS.map(s => [s, i + 1])), { t: t + i, walk: t + i * .3 }); c.globalAlpha = 1; } }
  else for (let i = 0; i < 5; i++) drawRobot(c, W * .33 + i * gap + (tall ? 28 : 72), fl + 3, q, serAll(bossSer(from + i)), { t: t + i, walk: t + i * .3 });
  drawRobot(c, W * .2, fl + 4, mk, seriesOf(), { t, walk: t, tint: E.tint }); drawLulu(c, W * .2 - (tall ? 52 : 92), fl + 6, luluH([seriesOf(), mk], ...Array.from({ length: fin ? 20 : 5 }, (_, i) => [serAll(fin ? i + 1 : bossSer(from + i)), q])), 'j', t); const y0 = low + 4 - t * 22;
  c.textAlign = 'center'; c.lineJoin = 'round'; const end = text.length - 3, stop = (tall ? H * .3 : 104) - end * 27; const y = Math.max(stop, y0);
  text.forEach((s, i) => { const yy = y + i * 27, a = Math.min(1, Math.max(0, (yy - 16) / 30), Math.max(0, (low - yy) / 26)); if (!s || a <= 0) return; c.globalAlpha = a; c.font = `900 ${i === end ? 34 : tall ? 15.5 : 17}px ${FONT}`; c.strokeStyle = 'rgba(20,26,68,.85)'; c.lineWidth = 5; c.strokeText(s, W / 2, yy); c.fillStyle = i === end ? '#ffd34d' : '#fff'; c.fillText(s, W / 2, yy); }); c.globalAlpha = 1;
  $('endstat').hidden = y > stop + 1;
}
