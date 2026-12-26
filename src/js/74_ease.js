// 遊びやすさ。装備のおすすめ・戦いのふり返り・見やすさと操作の設定
// ---- 装備のおすすめ。手持ちのパーツで、そのボスとAUTOで何回か戦わせて（画面には出さない）、いちばん良かった組み合わせを出す
//   セーブも本番の戦いも動かさない。乱数は毎回同じ列を使い、運の差で選ばないようにする
const seedRng = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
function trialFight(its, st, hard, seed) {
  const b = new Battle(its, { stage: st, direct: true, def: areaDef({ st, hard, a: areasOf(st) }), rng: seedRng(seed) }); let n = 0; while (b.state !== 'win' && b.state !== 'lose' && b.time < 400 && n++ < 9000) { if (b.state === 'command') b.command(b.autoPick(['armR', 'armL'], .7)); else if (b.state === 'clear') b.nextWave(); else b.step(.08); b.ev.length = 0; }
  const f = b.foes[0]; return b.state === 'win' ? 1 + b.hp.body / b.max.body * .5 : .9 * (1 - f.hp.body / f.max.body);
}
const trialScore = (its, st, hard, n = 3) => { let a = 0; for (let i = 0; i < n; i++) a += trialFight(its, st, hard, 7919 * (i + 1)); return a / n; };
// ためす前の、おおまかな良さ。候補をしぼるためのもの
function roughOf(x, d) {
  const p = PARTS[x.p], s = statsOf(x); if (p.slot === 'armR' || p.slot === 'armL') return s.power / Math.max(.4, s.wait) * AFF[p.type][d.boss.armor] * (s.aim || 60);
  if (p.slot === 'legs') return s.spd * TERRAIN_UP[p.land[d.land]] ** 2 * Math.sqrt(s.hp); if (p.slot === 'body') return s.hp / AFF[d.boss.type][p.armor] / Math.max(.3, 1 - (s.def || 0) / 100); return (s.power || 1) / Math.max(2, s.cool) * Math.sqrt(s.hp) + x.t;
}
function recommend(st, hard) {
  const d = stageDef(st, hard), now = wornAll(), its = { ...now }; const lv = ROBO.lv; ROBO.lv = S.rl; let best = trialScore(its, st, hard); const from = best;
  for (const s of ['armR', 'armL', 'legs', 'body', 'head']) { const c = S.items.filter(x => PARTS[x.p].slot === s && x.u !== its[s].u).map(x => [roughOf(x, d), x]).sort((a, b) => b[0] - a[0]).filter(([, x], i, a) => a.findIndex(q => q[1].p === x.p) === i).slice(0, 3); for (const [, x] of c) { const v = trialScore({ ...its, [s]: x }, st, hard); if (v > best + .02) { best = v; its[s] = x; } } }
  ROBO.lv = lv; return { its, from, best, d };
}
const recWhy = (x, d) => { const p = PARTS[x.p]; if (p.type && p.art) return AFF[p.type][d.boss.armor] > 1 ? `${p.type}は、${d.boss.armor}に有利` : `わざ「${ARTS[p.art].name}」`; if (p.land) return `${d.land}は「${p.land[d.land]}」`; if (p.armor) return AFF[d.boss.type][p.armor] < 1 ? `${d.boss.type}の攻撃に強い` : `${p.armor}で受ける`; return `スキル「${p.act}」`; };
function openRec(st, hard) {
  const back = Object.fromEntries(SLOTS.map(s => [s, S.equip[s]])); modal(`${stageDef(st, hard).boss.name}へのおすすめ`, d => {
    const box = el('div', 'rec'); box.append(el('p', 'msg', '手持ちのパーツを、ためしています…')); d.append(box);
    setTimeout(() => {
      if (!box.isConnected) return; const r = recommend(st, hard), diff = SLOTS.filter(s => r.its[s].u !== back[s]); box.innerHTML = ''; box.dataset.n = diff.length;
      if (!diff.length) { box.append(el('p', 'msg', 'いまの装備が、いちばん合っています！'), el('p', 'sub', '★を上げるか、「調整」で伸ばすと、もっと戦いやすくなる。')); return; }
      for (const s of SLOTS) { const x = r.its[s], on = diff.includes(s), a = el('div', on ? 'new' : ''), cv = el('canvas'), t = el('div'); partIcon(cv, x.p, 44, tintOf(x)); t.append(el('b', '', nameOf(x)), el('small', '', on ? recWhy(x, r.d) : 'いまのまま')); a.append(cv, t, el('em', '', on ? '替える' : '')); box.append(a); }
      const wear = q => { for (const s of SLOTS) S.equip[s] = q[s]; save(); buzz(30); }, bt = el('div', 'opts'), go = button('この装備にする', () => { wear(Object.fromEntries(SLOTS.map(s => [s, r.its[s].u]))); SE.sew(); go.hidden = true; un.hidden = false; toast('おすすめの装備に替えた'); if (screen === 'stage') openStages(st); }, 'go2'), un = button('もとの装備にもどす', () => { wear(back); SE.equip(); un.hidden = true; go.hidden = false; toast('もとの装備にもどした'); if (screen === 'stage') openStages(st); }); go.id = 'rec-go'; un.id = 'rec-un'; un.hidden = true; bt.append(un, go); box.append(el('p', 'sub', `いま選んでいる装備セット（${setName(S.set)}）の中身が変わる。AUTOでためした結果なので、自分で戦うと合わないこともある。`), bt);
    }, 60);
  });
}
// ---- 戦いのふり返り。最後の1戦の、技ごとのダメージと、受けたダメージ
const newLook = () => ({ out: {}, in: {}, crit: 0, n: 0, t: 0 }); let LOOK = null;
function lookLog(e) {
  if (DR || !V.look) return; const L = V.look, put = (o, k, d, x = 1) => { if (!(d > 0)) return; const r = o[k] || (o[k] = { d: 0, n: 0 }); r.d += d; r.n += x; };
  if (e.t === 'act' && e.a !== 'guard') { const p = B.robo[e.a] && B.robo[e.a].part, k = !p ? '体当たり' : p.art && (e.a === 'armR' || e.a === 'armL') ? `${SLOT_NAME[e.a]}「${ARTS[p.art].name}」` : `${SLOT_NAME[e.a]}「${p.act}」`; put(L.out, k, e.hits.reduce((a, h) => a + (h.d || 0), 0)); L.n++; L.crit += e.hits.some(h => h.crit) ? 1 : 0; }
  else if (['land', 'drone', 'back', 'counter'].includes(e.t)) put(L.out, '追加の攻撃', e.hits.reduce((a, h) => a + (h.d || 0), 0)); else if (e.t === 'burn') put(L.out, '炎などの、つづくダメージ', e.d); else if ((e.t === 'foe' || e.t === 'extra') && !e.miss) put(L.in, e.big ? e.guard ? '大技（ガードした）' : '大技' : '敵の攻撃', e.d); else if (e.t === 'burnme') put(L.in, '燃えたダメージ', e.d);
}
// 結果の画面へ。B があるうちに呼ぶ
function lookKeep() { LOOK = V.look && Object.keys(V.look.out).length + Object.keys(V.look.in).length ? { ...V.look, t: B.time, win: B.state === 'win', name: B.isBoss ? B.def.boss.name : 'ザコ戦', guard: V.cnt.guard, ok: V.cnt.bigOk, no: V.cnt.bigNo } : null; }
const lookBtn = () => { const b = button('ふり返り', openLookBack, 'lookb'); b.id = 'look-back'; return b; };
function openLookBack() {
  const L = LOOK; if (!L) return; modal('戦いのふり返り', d => {
    const bars = (t, o, c) => { const a = Object.entries(o).sort((x, y) => y[1].d - x[1].d), all = a.reduce((s, x) => s + x[1].d, 0); if (!a.length) return; d.append(el('h3', '', `${t}　合計 ${Math.round(all).toLocaleString()}`)); const g = el('div', 'lbars'); for (const [k, v] of a) { const r = el('div'), i = el('i'), u = el('u', c); u.style.width = Math.max(2, v.d / a[0][1].d * 100) + '%'; i.append(u); r.append(el('span', '', k), el('b', '', `${Math.round(v.d).toLocaleString()}`), i, el('small', '', `${v.n}回　${Math.round(v.d / all * 100)}%`)); g.append(r); } d.append(g); };
    d.append(el('p', 'sub', `${L.name}　${Math.round(L.t)}秒　行動 ${L.n}回${L.crit ? `　会心 ${L.crit}回` : ''}${L.ok + L.no ? `　大技のガード ${L.ok}/${L.ok + L.no}` : ''}`)); bars('与えたダメージ', L.out, ''); bars('受けたダメージ', L.in, 'bad');
  });
}
// ---- 見やすさと操作。big=説明の文字を大きく cvd=色のちがいを見分けやすく hand=縦画面の片手（r・l） light=動きを軽く
const HAND = [['', '両手'], ['r', '右手'], ['l', '左手']];
function easeApply() { const g = $('game'), o = S.opt; g.classList.toggle('bigt', !!o.big); g.classList.toggle('cvd', !!o.cvd); g.classList.toggle('lefty', tall && o.hand === 'l'); }
const hpCol = v => S.opt.cvd ? v > .5 ? '#5fb4ff' : v > .25 ? '#ffd84a' : '#ff8a1f' : v > .5 ? '#6fd08c' : v > .25 ? '#ffc247' : '#ff5a3c';
// 片手のときの、縦画面のボタンの場所
const actTall = a => { const h = S.opt.hand; if (!h || DR) return ACT_TALL[a]; const [x, y, r] = a === 'guard' ? [-212, -142, 40] : ACT_TALL[a]; return h === 'l' ? [-x, y, r] : [x, y, r]; };
function easeRows(d) {
  const tog = (k, name) => { const b = button('', () => { S.opt[k] = !S.opt[k]; save(); put(); layout(); }), put = () => { b.textContent = `${name}　${S.opt[k] ? 'ON' : 'OFF'}`; b.setAttribute('aria-pressed', !!S.opt[k]); }; b.id = 'ease-' + k; put(); return b; }, g = el('div', 'opts snd'); g.append(tog('big', '大きい文字'), tog('cvd', '色の区別'), tog('light', '動きを軽く')); d.append(el('h3', '', '見やすさ'), g, el('p', 'sub', '「大きい文字」は、説明とルルの言葉に効く。「色の区別」は、緑と赤を、青とだいだいに替え、行動順の「敵」を四角、「大」をひし形にする。「動きを軽く」は、煙やキラキラをへらして、古いスマホでもなめらかにする。'));
  const h = el('div', 'seg'), put = () => { for (const b of h.children) b.setAttribute('aria-pressed', b.dataset.v === (S.opt.hand || '')); }; for (const [v, t] of HAND) { const b = button(t, () => { S.opt.hand = v; save(); put(); layout(); }); b.dataset.v = v; b.id = 'hand-' + (v || 'n'); h.append(b); } put(); d.append(el('h3', '', '縦画面の持ち方'), h, el('p', 'sub', '片手にすると、戦闘のボタンが、親指のとどく側に集まる。'));
}
