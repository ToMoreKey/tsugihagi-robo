// 画面サイズ・画面切り替え・戦闘画面
const $ = id => document.getElementById(id);
const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
const pct = v => Math.round(v * 100) + '%';
let W = 844; const H = 390, FLOOR = 304;
let forceRotate = false, ctx = null;
function layout() {
  const cs = getComputedStyle($('safe')), pw = innerWidth, ph = innerHeight, portrait = ph > pw;
  let w = pw - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight), h = ph - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
  $('turn').hidden = !(portrait && !forceRotate);
  const rot = portrait && forceRotate; if (rot) [w, h] = [h, w];
  W = Math.round(Math.max(700, Math.min(900, w / h * H))); const k = Math.min(w / W, h / H), g = $('game');
  g.style.width = W + 'px'; g.classList.toggle('slim', W < 840); g.style.transform = `translate(-50%,-50%) ${rot ? 'rotate(90deg) ' : ''}scale(${k})`;
  MEPOS[0] = Math.max(150, 205 - Math.max(0, 844 - W) * .38); // 幅のせまい画面では、自分のロボを左へ寄せる
  ctx = fitCanvas($('cv'), W, H);
  if (B) placeTargets();
}
function show(name) { for (const s of ['garage', 'stage', 'battle', 'result']) $(s).hidden = s !== name; screen = name; }
const CALM = matchMedia('(prefers-reduced-motion:reduce)').matches; // 動きを減らす設定なら画面を揺らさない
let screen = 'garage', B = null, V = null;

// ---- 戦闘 ----
const seriesOf = () => Object.fromEntries(SLOTS.map(s => [s, PARTS[S.equip[s]].series]));
const roboOf = () => Object.fromEntries(SLOTS.map(s => [s, { part: PARTS[S.equip[s]], t: S.parts[S.equip[s]].t }]));
let lastRun = { stage: 1, direct: false };
function startBattle(stage = lastRun.stage, direct = lastRun.direct) {
  direct = direct && killsOf(S, stage) >= DIRECT_AFTER; lastRun = { stage, direct };
  B = new Battle(roboOf(), { stage, direct, lv: S.lv });
  V = { t: 0, scroll: 0, walk: 1.3, hold: 0, me: { gone: {} }, foes: [], parts: [], txt: [], shake: 0, plan: 'body', intro: 0, end: 0, warned: false };
  newFoes(); $('bar').innerHTML = ''; buildBar(); show('battle'); toggles(); refresh();
}
function newFoes() { V.foes = B.foes.map(() => ({ gone: {}, fade: 1 })); V.plan = 'body'; if (B.isBoss) V.intro = 1.6; buildTargets(); }
const foePos = i => B.isBoss ? [W - 334, FLOOR + 4, 1.52] : [W - 372 + i * 118, FLOOR - (i % 2) * 8, 1.3];
function zone(i, p) { const [x, y, k] = foePos(i); if (!B.isBoss) return [x, y - 34 * k]; const z = ZONE[p]; return [x - z[0] * k, y - GROUND * k + z[1] * k]; }
const MEPOS = [205, FLOOR + 4, 1.24];
function meZone(p) { const z = ZONE[p]; return [MEPOS[0] + z[0] * MEPOS[2], MEPOS[1] + (z[1] - GROUND) * MEPOS[2]]; }

// 敵の部位チップ（狙いの選択）
function buildTargets() {
  const box = $('targets'); box.innerHTML = '';
  B.foes.forEach((f, i) => (f.boss ? SLOTS : ['body']).forEach(p => {
    const b = el('button', 'tg'); b.dataset.i = i; b.dataset.p = p;
    b.append(el('b', '', f.boss ? SLOT_NAME[p] : f.d.name), el('small'), el('i')); b.lastChild.append(el('u'));
    b.onclick = () => { if (B.setTarget(i, p)) { V.plan = p; audioOn(); SE.tap(); refresh(); } }; box.append(b);
    { const h = el('button', 'hot'); h.dataset.i = i; h.dataset.p = p; h.tabIndex = -1; h.setAttribute('aria-label', (f.boss ? SLOT_NAME[p] : f.d.name) + 'を狙う'); h.onclick = b.onclick; box.append(h); }
  }));
  if (B.isBoss) box.append(el('p', 'cap', '％は落ちる確率'));
  placeTargets();
}
function placeTargets() {
  document.querySelectorAll('.hot').forEach(h => { const [x, y] = zone(+h.dataset.i, h.dataset.p); h.style.left = x - 24 + 'px'; h.style.top = y - 24 + 'px'; });
  document.querySelectorAll('.tg').forEach((b, n) => { if (B.isBoss) { b.style.left = W - 242 + (n % 2) * 118 + 'px'; b.style.top = 54 + (n >> 1) * 44 + 'px'; } else { const [x] = foePos(+b.dataset.i); b.style.left = x - 57 + 'px'; b.style.top = FLOOR - 146 + 'px'; } });
}
const ACTS = ['armR', 'armL', 'head', 'body', 'guard'];
// 行動ボタンの中心と半径。攻撃は右下に扇形、ガードは左下。xがマイナスなら右端から
const ACT_POS = { armR: [-60, 332, 46], armL: [-158, 341, 42], body: [-136, 255, 36], head: [-50, 236, 36], guard: [62, 334, 44] };
function buildBar() {
  for (const a of ACTS) {
    const b = el('button', 'act ' + a), [x, y, r] = ACT_POS[a]; b.id = 'a-' + a; b.style.cssText = `left:${x < 0 ? `calc(100% - ${-x}px)` : x + 'px'};top:${y}px;--r:${r}px`;
    b.append(el('b', '', a === 'guard' ? 'ガード' : SLOT_NAME[a]), el('span'), el('span'), el('span'));
    b.onclick = () => { audioOn(); doCommand(a === 'armR' && B.can('struggle') ? 'struggle' : a); }; $('bar').append(b);
  }
}
function refresh() {
  if (!B) return; const cmd = B.state === 'command' && V.hold <= 0, boss = B.isBoss;
  $('stop').hidden = !(cmd && !S.opt.auto);
  for (const a of ACTS) {
    const b = $('a-' + a), strug = a === 'armR' && B.can('struggle'), part = B.robo[a] && B.robo[a].part, arm = a === 'armR' || a === 'armL';
    b.disabled = !cmd || S.opt.auto || !(B.can(a) || strug); let d, w = ((a === 'guard' ? RULE.guardWait : strug ? RULE.struggleWait : part.wait) / B.speed()).toFixed(1) + '秒';
    if (a === 'guard') d = '70%カット'; else if (strug) d = '体当たり'; else if (B.hp[a] <= 0) { d = '故障中'; w = ''; }
    else if (a === 'head') { d = part.act; if (B.cool > 0) w = `あと${Math.ceil(B.cool)}秒`; }
    else if (a === 'body') { d = '必殺'; if (B.sp < 100) w = `${Math.round(B.sp)}%`; b.style.setProperty('--sp', B.sp + '%'); }
    else { const k = B.aff(a); d = `威力${Math.round(B.power(a) * k)}${k > 1 ? '▲' : k < 1 ? '▼' : ''}`; }
    b.children[1].textContent = d; b.children[2].textContent = arm && B.hp[a] > 0 ? `狙い${B.sure > 0 ? 100 : Math.round(part.aim * 100)}%` : ''; b.children[3].textContent = w; b.classList.toggle('full', a === 'body' && B.sp >= 100);
  }
  const rate = boss ? dropRates(B.broken()) : null;
  document.querySelectorAll('.tg').forEach(b => {
    const f = B.foes[b.dataset.i], p = b.dataset.p, v = f.hp[p] / f.max[p]; b.classList.toggle('sel', B.target.e == b.dataset.i && B.target.p === p); b.classList.toggle('dead', v <= 0); b.hidden = !boss && v <= 0;
    b.children[1].textContent = boss ? pct(rate[p]) : ''; b.querySelector('u').style.width = Math.max(0, v * 100) + '%';
    if (boss && v <= 0) b.children[0].textContent = SLOT_NAME[p] + ' ✕';
  });
  SLOTS.forEach(s => { const v = B.hp[s] / B.max[s], u = $('hp-' + s); u.style.width = v * 100 + '%'; u.style.background = v > .5 ? '#6fd08c' : v > .25 ? '#ffc247' : '#ff5a3c'; u.parentNode.nextSibling.textContent = v <= 0 ? '故障' : Math.ceil(B.hp[s]); });
  $('wave').textContent = (boss ? B.def.boss.name : `ザコ戦 ${B.wave + 1}/${B.def.waves.length}`) + `｜${B.foes[0].d.armor}`; $('land').textContent = `${B.def.land}　脚 ${B.land}`;
}
function toggles() { $('auto').setAttribute('aria-pressed', S.opt.auto); $('spd').setAttribute('aria-pressed', S.opt.speed > 1); }
function doCommand(a) { if (V.hold > 0) return; if (B.command(a)) { consume(); refresh(); } }
function spark(x, y, n, col, sp = 160) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.3, v = sp * (.3 + Math.random()); V.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, l: .5 + Math.random() * .4, col, r: 2 + Math.random() * 3 }); } }
const label = (x, y, s, col = '#fff', z = 20) => V.txt.push({ x, y, s, col, z, l: .95 });
function consume() {
  for (const e of B.ev.splice(0)) {
    if (e.t === 'ready' && !S.opt.auto) SE.ready();
    if (e.t === 'act') {
      if (e.a === 'guard') { SE.guard(); label(MEPOS[0], 130, 'ガード！', '#9fdcff'); V.hold = .25; continue; }
      V.me.lunge = { slot: e.a === 'struggle' ? 'body' : e.a, k: 1 }; V.hold = .5; if (!e.hits.length) { SE.up(); if (e.stun) { V.foes.forEach((v, i) => { if (B.alive(i)) { const [x, y] = zone(i, 'body'); label(x, y - 40, `${e.stun}秒おくれた！`, '#9fdcff'); v.recoil = 1; } }); } else label(MEPOS[0], 110, '狙い 100%！', '#fff3b0'); }
      for (const h of e.hits) {
        const [x, y] = zone(h.i, h.p);
        if (h.miss) { SE.miss(); label(x, y - 20, 'はずれ', '#c9d3da', 17); continue; }
        const big = e.a === 'body'; big ? SE.big() : SE.hit(); spark(x, y, big ? 26 : 10, '#ffd34d', big ? 260 : 160); label(x, y - 16, h.d, h.aff > 1 ? '#ffe27a' : h.aff < 1 ? '#b9c8d0' : '#fff', big ? 34 : h.aff > 1 ? 28 : 24); if (h.aff !== 1) label(x + 6, y + 6, h.aff > 1 ? '有利！' : '不利…', h.aff > 1 ? '#ffe27a' : '#b9c8d0', 14); V.shake = big ? 9 : 3;
        const v = V.foes[h.i]; v.flash = B.foes[h.i].boss ? h.p : true; v.flashT = .13; v.recoil = 1;
        if (h.broke && h.p !== 'body') { v.gone[h.p] = true; SE.brk(); spark(x, y, 34, '#ff8a3c', 300); label(x, y - 44, SLOT_NAME[h.p] + ' 破壊！', '#ffd34d', 24); V.shake = 10; V.hold = .75; V.fly = { slot: h.p, x, y, vx: 160, vy: -260, r: 0, l: 1.1 }; }
        if (h.broke && h.p === 'body') { SE.brk(); spark(x, y, 40, '#ff8a3c', 320); v.dying = true; }
      }
    }
    if (e.t === 'foe') {
      V.foes[e.i].lunge = { slot: e.big ? 'armR' : 'armL', k: 1 }; V.hold = Math.max(V.hold, e.big ? .55 : .3); const [x, y] = meZone(e.p || 'body');
      if (e.miss) { SE.miss(); label(x, y - 60, 'よけた！', '#9fdcff', 18); continue; }
      e.guard ? SE.guard() : e.big ? SE.big() : SE.hit(); V.shake = e.big && !e.guard ? 12 : 3; spark(x, y, e.big ? 22 : 8, e.guard ? '#9fdcff' : '#ff6b57'); label(x, y - 18, e.d, e.guard ? '#9fdcff' : '#ff8d7a', e.big ? 32 : 22);
      V.me.flash = e.p; V.me.flashT = .13; V.me.recoil = 1;
      if (e.broke && e.p !== 'body') { V.me.gone[e.p] = true; SE.brk(); label(x, y - 46, SLOT_NAME[e.p] + ' 故障！', '#ff5a3c', 22); V.hold = .7; }
    }
    if (e.t === 'clear') V.next = .7;
    if (e.t === 'win') { V.end = 1.5; V.res = true; SE.win(); }
    if (e.t === 'lose') { V.end = 1.4; V.res = false; SE.lose(); }
  }
}
let last = 0;
function frame(now) {
  requestAnimationFrame(frame); const raw = Math.min(.05, (now - last) / 1000 || 0); last = now;
  if (screen !== 'battle' || !B || !$('turn').hidden) return; const dt = raw * S.opt.speed; tick(dt); render();
}
function tick(dt) {
  V.t += dt; V.shake = Math.max(0, V.shake - dt * 30); V.intro = Math.max(0, V.intro - dt);
  for (const a of [V.me, ...V.foes]) { if (a.flashT > 0 && (a.flashT -= dt) <= 0) a.flash = null; a.recoil = Math.max(0, (a.recoil || 0) - dt * 5); if (a.lunge) { a.lunge.k -= dt * 2.6; if (a.lunge.k <= 0) a.lunge = null; } if (a.dying) a.fade = Math.max(0, a.fade - dt * 1.4); }
  V.parts = V.parts.filter(p => { p.l -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 520 * dt; return p.l > 0; }); V.txt = V.txt.filter(p => { p.l -= dt; p.y -= 26 * dt; return p.l > 0; });
  if (V.fly) { const f = V.fly; f.l -= dt; f.x += f.vx * dt; f.y += f.vy * dt; f.vy += 700 * dt; f.r += 9 * dt; if (f.l <= 0) V.fly = null; }
  if (V.hold > 0) { V.hold -= dt; if (V.hold <= 0) refresh(); return; }
  if (V.end > 0) { if ((V.end -= dt) <= 0) finish(V.res); return; }
  if (V.next > 0) { if ((V.next -= dt) <= 0) { B.nextWave(); V.walk = 1.3; newFoes(); refresh(); } return; }
  if (V.walk > 0) { V.walk -= dt; V.scroll += 190 * dt; if (V.walk <= 0) refresh(); return; }
  if (B.state === 'command') { if (S.opt.auto) { doCommand(B.autoPick(V.plan !== 'body' ? [V.plan] : [])); } return; }
  const c0 = B.state, big = B.foes[0].big; B.step(dt); consume(); if (!big && B.foes[0].big) { SE.warn(); }
  V.acc = (V.acc || 0) + dt; if (B.state !== c0 || V.acc > .1) { V.acc = 0; refresh(); }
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
  const loop = (k, step, f) => { const o = V.scroll * k; for (let i = -1; i < W / step + 2; i++) f(i * step - o % step, Math.abs(i + Math.floor(o / step))); };
  loop(.2, 260, (x, n) => { c.strokeStyle = '#6b5a7c'; c.lineWidth = 7; c.beginPath(); c.moveTo(x + 40, sea); c.lineTo(x + 52, sea - 104); c.moveTo(x + 92, sea); c.lineTo(x + 80, sea - 104); c.moveTo(x - 34, sea - 96); c.lineTo(x + 136, sea - 104 - n % 2 * 8); c.moveTo(x + 66, sea - 136); c.lineTo(x - 30, sea - 97); c.moveTo(x + 66, sea - 136); c.lineTo(x + 66, sea - 100); c.stroke(); });
  loop(.5, 190, (x, n) => { const col = ['#8f4a52', '#4f7288', '#a07845', '#5c7a63']; for (let q = 0; q < 3; q++) { if (q === 2 && n % 2) continue; const cx = x + (q === 2 ? 26 : q * 58), cy = FLOOR - 36 - (q === 2 ? 26 : 0); c.fillStyle = col[(n + q) % 4]; c.fillRect(cx, cy, 55, 26); c.fillStyle = 'rgba(0,0,0,.18)'; for (let r = 0; r < 6; r++) c.fillRect(cx + 5 + r * 8.5, cy + 3, 3, 20); } });
  c.fillStyle = '#5d6b73'; c.fillRect(-20, FLOOR - 14, W + 40, H); c.fillStyle = '#4b90a3'; c.fillRect(-20, FLOOR + 2, W + 40, H); c.fillStyle = '#3a7488'; c.fillRect(-20, FLOOR + 40, W + 40, H);
  c.strokeStyle = 'rgba(225,245,250,.6)'; c.lineWidth = 2.5; loop(1, 96, (x, n) => { const y = FLOOR + 10 + n % 4 * 15, k = Math.sin(t * 2 + n) * 5; c.beginPath(); c.moveTo(x + k, y); c.quadraticCurveTo(x + 9 + k, y - 5, x + 18 + k, y); c.quadraticCurveTo(x + 27 + k, y + 5, x + 36 + k, y); c.stroke(); });
}
function render() {
  const c = ctx, t = V.t; c.save(); if (V.shake && !CALM) c.translate((Math.random() - .5) * V.shake, (Math.random() - .5) * V.shake);
  (B.stage === 2 ? harbor : scrapyard)(c, t);
  const enter = V.walk > 0 ? V.walk * 260 : 0;
  B.foes.forEach((f, i) => { const v = V.foes[i]; if (!v || v.fade <= 0) return; const [x, y, k] = foePos(i); c.globalAlpha = v.fade; if (f.boss) drawRobot(c, x + enter, y, k, Object.fromEntries(SLOTS.map(s => [s, B.stage])), { ...v, t, walk: enter ? t : 0 }, true); else drawMob(c, x + enter, y, k, { ...v, t: t + i, lunge: v.lunge ? v.lunge.k : 0 }, B.stage); c.globalAlpha = 1;
    if (f.big && !enter && f.hp.body > 0) { c.strokeStyle = `rgba(255,70,40,${.55 + .4 * Math.sin(t * 12)})`; c.lineWidth = 5; c.beginPath(); c.ellipse(x, y - 108, 104, 116, 0, 0, 7); c.stroke(); } });
  if (B.isBoss && !enter && B.foes[0].hp.body > 0) { const [x, y] = zone(0, B.target.p), r = 25 + Math.sin(t * 5) * 2; c.strokeStyle = INK; c.lineWidth = 6; c.beginPath(); c.arc(x, y, r, 0, 7); c.stroke(); c.strokeStyle = '#fff3b0'; c.lineWidth = 3; c.setLineDash([9, 6]); c.stroke(); c.setLineDash([]); }
  drawRobot(c, ...MEPOS, seriesOf(), { ...V.me, t, walk: V.walk > 0 ? t : 0, gold: Object.fromEntries(SLOTS.map(s => [s, B.robo[s].t >= 5])) });
  if (B.guard) { c.strokeStyle = 'rgba(170,225,255,.9)'; c.lineWidth = 4; c.fillStyle = 'rgba(140,210,255,.22)'; c.beginPath(); c.ellipse(MEPOS[0] + 8, MEPOS[1] - 82, 86, 98, 0, 0, 7); c.fill(); c.stroke(); }
  if (V.fly) { const f = V.fly; c.save(); c.translate(f.x, f.y); c.rotate(f.r); c.scale(-1.3, 1.3); drawPart(c, f.slot, B.stage); c.restore(); }
  for (const p of V.parts) { c.globalAlpha = Math.min(1, p.l * 2.5); c.fillStyle = p.col; c.fillRect(p.x - p.r, p.y - p.r, p.r * 2, p.r * 2); } c.globalAlpha = 1;
  c.textAlign = 'center'; c.lineJoin = 'round'; for (const p of V.txt) { c.globalAlpha = Math.min(1, p.l * 3); c.font = `900 ${p.z}px ${FONT}`; c.strokeStyle = INK; c.lineWidth = 5; c.strokeText(p.s, p.x, p.y); c.fillStyle = p.col; c.fillText(p.s, p.x, p.y); } c.globalAlpha = 1; c.restore();
  if (V.walk <= 0) timeline(c);
  if (V.intro > 0 && B.isBoss) { c.globalAlpha = Math.min(1, V.intro * 2); c.fillStyle = 'rgba(26,29,36,.86)'; c.fillRect(0, 120, W, 74); c.fillStyle = '#ffb347'; c.font = `900 34px ${FONT}`; c.textAlign = 'center'; c.fillText(B.def.boss.name, W / 2, 158); c.fillStyle = '#fff'; c.font = `700 14px ${FONT}`; c.fillText('欲しいパーツを狙って壊そう', W / 2, 181); c.globalAlpha = 1; }
}
const FONT = '"Hiragino Maru Gothic ProN","Yu Gothic UI",Meiryo,sans-serif';
// 行動順の表示。左端が「いま」、右へ5秒ぶん
function timeline(c) {
  const L = 212, R = W - 180, w = Math.min(270, R - L - 72), x0 = (L + R) / 2 - w / 2 + 10, y = 34, X = s => x0 + Math.min(1, s / 5) * w; c.fillStyle = 'rgba(26,29,36,.82)'; c.beginPath(); c.roundRect(x0 - 46, 10, w + 72, 46, 12); c.fill();
  c.fillStyle = '#c9d3da'; c.font = `700 12px ${FONT}`; c.textAlign = 'center'; c.fillText('いま', x0 - 25, y + 4); c.strokeStyle = '#5b6670'; c.lineWidth = 4; c.beginPath(); c.moveTo(x0, y); c.lineTo(x0 + w, y); c.stroke(); for (let i = 1; i <= 5; i++) { c.fillStyle = '#5b6670'; c.fillRect(X(i) - 1, y - 6, 2, 12); }
  const mark = (s, col, txt, r) => { cc(c, X(Math.max(0, s)), y, r, col, '#fff', 2); c.fillStyle = '#fff'; c.font = `900 11px ${FONT}`; c.fillText(txt, X(Math.max(0, s)), y + 4); };
  B.foes.forEach(f => { if (f.hp.body > 0) mark(f.left, f.big ? '#e0301e' : '#b5622a', f.big ? '大' : '敵', f.big ? 15 : 11); }); mark(B.left / B.speed(), '#2f7fb8', '自', 12);
  const f = B.foes[0]; if (f.big) { c.fillStyle = '#c42616'; c.beginPath(); c.roundRect(x0 - 30, 62, 160, 24, 8); c.fill(); c.fillStyle = '#fff'; c.font = `900 14px ${FONT}`; c.fillText(`${f.d.big.length > 5 ? '大技' : f.d.big}まで ${Math.max(0, f.left).toFixed(1)}秒`, x0 + 50, 79); }
}
// ---- 結果 ----
const button = (t, fn, c) => { const b = el('button', c, t); b.onclick = () => { audioOn(); SE.tap(); fn(); }; return b; };
function finish(win) {
  const box = $('resbox'), broken = B.broken(), st = B.stage, def = B.def, bt = el('div', 'btns'); box.innerHTML = ''; show('result');
  const screws = Math.round(def.screws * (win ? 1 : .5) * (lastRun.direct ? .6 : 1)); S.screws += screws;
  if (win) {
    S.kills[st] = killsOf(S, st) + 1; const first = S.cleared < st; if (first) S.cleared = st; const id = rollDrop(broken, st), how = gainPart(S, id); save(); // 演出の前に保存する
    box.append(el('h2', '', PARTS[id].name + ' を手に入れた！')); const row = el('div', 'got'), cv = el('canvas'); row.append(cv); partIcon(cv, id, 120);
    const inf = el('div'), p = S.parts[id], n = stackPreview(p); inf.append(el('p', 'big', `${SLOT_NAME[PARTS[id].slot]}　＋ネジ${screws}`));
    inf.append(el('p', '', how === 'new' ? 'はじめて手に入れたパーツ。ガレージで付けられる。' : how === 'max' ? `5凸なので、ネジ${OVER_SCREW}個になった。` : n.t > p.t ? `重ねると ${p.t}凸 → ${n.t}凸 に上がる！` : `いま${p.t}凸。${p.t + 1}凸まであと${TOTSU_COST[p.t] - n.fill}個。`));
    inf.append(el('p', 'sub', `壊した部位：${broken.length ? broken.map(s => SLOT_NAME[s]).join('・') : 'なし（どうたいが落ちやすい）'}`));
    inf.append(el('p', 'sub', `${def.boss.name}を撃破 ${killsOf(S, st)}回。${picksOwed(S, st) ? '好きなパーツを1個選べる！' : `あと${PICK_EVERY - killsOf(S, st) % PICK_EVERY}回で、好きなパーツを1個選べる。`}`)); row.append(inf); box.append(row);
    if (first) box.append(el('p', 'news', st < LAST_STAGE ? `ステージ${st + 1}「${STAGES[st + 1].name}」が開いた！` : 'ここまでクリア！ 続きのステージは準備中')); setTimeout(SE.up, 250);
    if (first && st < LAST_STAGE) bt.append(button('ステージ選択へ', openStages, 'main'));
  } else {
    save(); box.append(el('h2', '', 'どうたいが壊れた…')); const f = B.foes[0], v = f.hp.body / f.max.body, bad = ['armR', 'armL'].every(a => AFF[PARTS[S.equip[a]].type][def.boss.armor] < 1);
    box.append(el('p', '', B.isBoss ? `ボスの残りは${Math.max(1, Math.round(v * 100))}%だった。` + (bad ? 'どちらの腕も相性が不利。付け替えると、ぐっと楽になる。' : B.land === '△' ? `今の脚は${def.land}が苦手。付け替えると、早く動ける。` : '大技の直前にガードを合わせると、ぐっと楽になる。') : 'ザコ戦で力尽きた。先に倒す敵をしぼってみよう。'));
    box.append(el('p', 'news', `ネジ${screws}個を持ち帰った。${S.screws >= tuneCost(S.lv) ? 'ガレージでチューニングできる！' : `あと${tuneCost(S.lv) - S.screws}個でチューニングできる。`}`));
  }
  if (picksOwed(S, st)) bt.append(button('好きなパーツを選ぶ', () => pickScreen(st), 'main')); else bt.append(button('もう一度', () => startBattle(), bt.children.length ? '' : 'main'));
  bt.append(button('ガレージへ', openGarage)); box.append(bt);
}
function pickScreen(st) {
  const box = $('resbox'); show('result'); box.innerHTML = ''; box.append(el('h2', '', `${STAGES[st].boss.name} ${PICK_EVERY}回撃破のごほうび`), el('p', '', '好きなパーツを1個選んでね')); const r = el('div', 'picks');
  for (const s of SLOTS) { const id = s + '_0' + st, p = S.parts[id], b = el('button'), cv = el('canvas'); b.append(cv, el('b', '', PARTS[id].name), el('small', '', p ? `${stackPreview(p).t}凸ぶん` : '未入手')); partIcon(cv, id, 72); b.onclick = () => { if (!picksOwed(S, st)) return; S.picked[st] = (S.picked[st] || 0) + 1; gainPart(S, id); save(); audioOn(); SE.up(); picksOwed(S, st) ? pickScreen(st) : openGarage(s); }; r.append(b); } box.append(r);
}
