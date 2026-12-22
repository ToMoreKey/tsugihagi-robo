// 戦闘の計算だけを行う（描画なし）。画面とBOT（tools/bot_battle.js）の両方が使う
class Battle {
  // items: { slot: 個体 }, def: ハードや塔の敵, keep: 持ちこす耐久とゲージ（割合）, up: 塔の助け
  constructor(items, { stage = 1, direct = false, rng = Math.random, def = null, keep = null, up = null } = {}) {
    this.rng = rng; this.stage = stage; this.def = def || STAGES[stage]; this.up = { atk: 1, cut: 1, spd: 1, ...up }; this.heavy = 0; this.st = {}; const robo = this.robo = {};
    for (const s of SLOTS) { const it = items[s]; this.st[s] = statsOf(it); robo[s] = { part: PARTS[it.p], t: it.t || 0, it }; }
    this.fv = {}; for (const s of SLOTS) { const d = featDef(robo[s].part); this.fv[s] = d ? featV(d, items[s]) : 0; }  // わざと特徴の強さ
    this.load = loadOf(this.st); this.G = lvMul();
    // わざの状態：つながり・ため・照準・煙幕・飛んでいる弾 など
    this.combo = { p: '', n: 0 }; this.charged = {}; this.marked = 0; this.smoke = 0; this.sonar = 0; this.pend = []; this.heat = 0; this.film = 0; this.deep = 0; this.gritted = false; this.sureCrit = false; this.fight = 0;
    this.sets = {}; for (const s of SLOTS) { const n = robo[s].part.series; this.sets[n] = (this.sets[n] || 0) + 1; }
    this.hp = {}; this.max = {};
    for (const s of SLOTS) { this.max[s] = this.st[s].hp * (this.setN(0) >= 3 ? 1.08 : 1); this.hp[s] = this.max[s] * (keep ? keep.hp[s] : 1); }
    this.spNeed = this.st.body.need;
    this.sp = keep ? keep.sp * this.spNeed : 0; this.cool = 0; this.sure = 0; this.half = 0; this.slow = 0; this.slowK = 1; this.boost = 0; this.guard = false;
    this.wait = 2; this.left = 2 * (1 - RULE.startGauge);
    this.time = 0; this.turns = 0; this.state = 'run'; this.ev = [];
    this.land = robo.legs.part.land[this.def.land]; this.wave = direct ? this.def.waves.length : 0; this.spawn();
  }
  pas(slot, k) { return this.robo[slot].part.pas === k && this.hp[slot] > 0; }  // 部位の特徴が働いているか
  setN(series) { return this.sets[series] || 0; }
  set(series, n) { return (this.sets[series] || 0) >= n; }        // シリーズ効果が付いているか
  trait(slot) { return this.robo[slot].t >= TRAIT_AT; }            // 3凸の特性が付いているか
  guardWait() { return RULE.guardWait * (this.set(2, 5) ? .5 : 1); }
  aimOf(slot) { return this.sure > 0 ? 1 : Math.min(1, this.st[slot].aim / 100 + (this.pas('legs', 'steady') ? this.fv.legs : 0)); }
  hitOf(slot) { return this.sure > 0 ? 1 : Math.max(.3, Math.min(1, (this.st[slot].hit + (this.hp.head > 0 ? this.st.head.sens : -RULE.noHead)) / 100 + (this.pas('legs', 'steady') ? this.fv.legs : 0) + (this.sonar > 0 ? .15 : 0))); }
  // いまの回避
  evade() { return this.hp.legs > 0 ? Math.min(.75, this.st.legs.eva / 100 + (this.smoke > 0 ? this.smokeV : 0) + this.deep + (this.set(6, 3) ? .06 : 0)) : 0; }
  waitOf(slot) { return this.st[slot].wait || this.robo[slot].part.wait; }
  times(n) { return Math.floor(n) + (this.rng() < n % 1 ? 1 : 0); }  // 3.4回 → 40%で4回
  get isBoss() { return this.wave >= this.def.waves.length; }
  spawn() {
    const { boss: b, mob: m } = this.def;
    this.fight = 0; this.pend = [];
    if (this.isBoss) {
      const hp = {}; for (const s of SLOTS) hp[s] = s === 'body' ? b.core : b.part;
      this.foes = [{ boss: true, d: b, hp, max: { ...hp }, n: 0, left: b.interval, big: false }];
    } else {
      this.foes = Array.from({ length: this.def.waves[this.wave] }, (_, i) => ({ d: m, hp: { body: m.hp }, max: { body: m.hp }, n: 0, left: m.interval * (0.7 + 0.5 * i), big: false }));
      const c = this.def.mid; if (c && this.wave === this.def.waves.length - 1) this.foes = [{ mid: true, d: c, hp: { body: c.hp }, max: { body: c.hp }, n: 0, left: c.interval, big: false }];
    }
    this.target = { e: 0, p: 'body' };
    this.left = Math.min(this.left, 1); this.guard = false;
  }
  alive(i) { return this.foes[i] && this.foes[i].hp.body > 0; }
  speed() { return TERRAIN_UP[this.land] * this.st.legs.spd / 100 * this.load.k * this.up.spd * (this.heavy > 0 ? this.heavyK : 1) * (this.hp.legs > 0 ? 1 : RULE.legBroken) * (this.set(3, 3) ? 1.08 : 1) * (this.boost > 0 ? 2 : 1) * (1 + (this.pas('body', 'heat') ? this.heat * this.fv.body : 0)) * (this.pas('legs', 'rush') && this.fight < 12 ? 1 + this.fv.legs : 1); }
  setTarget(e, p) { if (this.alive(e) && this.foes[e].hp[p] > 0) { this.target = { e, p }; return true; } return false; }
  fixTarget() {
    if (!this.alive(this.target.e)) this.target = { e: Math.max(0, this.foes.findIndex(f => f.hp.body > 0)), p: 'body' };
    else if (!(this.foes[this.target.e].hp[this.target.p] > 0)) this.target.p = 'body';
  }
  broken() { const f = this.foes[0]; return f && f.boss ? SLOTS.filter(s => s !== 'body' && f.hp[s] <= 0) : []; }
  // 進める。コマンド待ちになったら state が 'command' になり、時間は進まない
  step(dt) {
    if (this.state !== 'run') return;
    this.time += dt; this.fight += dt; for (const k of ['smoke', 'sonar', 'film']) this[k] = Math.max(0, this[k] - dt); this.tick(dt); if (this.state !== 'run') return; this.cool = Math.max(0, this.cool - dt); this.left -= dt * this.speed();
    const fdt = dt * (this.slow > 0 ? this.slowK : 1); this.slow = Math.max(0, this.slow - dt); this.heavy = Math.max(0, this.heavy - dt); this.boost = Math.max(0, this.boost - dt);
    for (const f of this.foes) {
      if (f.hp.body <= 0) continue;
      f.left -= fdt; if (f.left <= 0) { this.foeAct(f); if (this.state !== 'run') return; }
    }
    if (this.left <= 0) { this.left = 0; this.guard = false; this.state = 'command'; this.ev.push({ t: 'ready' }); }
  }
  // 飛んでいるミサイルの着弾と、燃えているダメージ
  tick(dt) {
    for (const q of this.pend) q.t -= dt; const hit = this.pend.filter(q => q.t <= 0); if (hit.length) this.pend = this.pend.filter(q => q.t > 0);
    for (const q of hit) { const e = { t: 'land', a: q.a, hits: [] }; let i = q.i; if (!this.alive(i)) i = this.foes.findIndex(f => f.hp.body > 0); if (i < 0) continue; const f = this.foes[i], p = f.hp[q.p] > 0 ? q.p : 'body', sh = f.shield; f.shield = 0; this.hit(e, i, p, q.pow * (p === 'body' || !f.boss ? 1 : q.brk), q.aff, q.crit); f.shield = sh; this.ev.push(e); this.after(e); if (this.state !== 'run') return; }
    this.foes.forEach((f, i) => { if (f.acidT > 0 && (f.acidT -= dt) <= 0) f.acid = 0; if (!(f.burnT > 0) || f.hp.body <= 0) return; f.burnT -= dt; f.burnK = (f.burnK || 0) + dt; if (f.burnK >= 1 || f.burnT <= 0) { const d = Math.min(f.burn, f.burn / Math.max(1, f.burnT + f.burnK) * f.burnK); f.burnK = 0; f.burn -= d; if (f.burnT <= 0) f.burn = 0; if (f.shield > 0) f.shield -= d; else f.hp.body = Math.max(0, f.hp.body - d); this.ev.push({ t: 'burn', i, d: Math.round(d), broke: f.hp.body <= 0 }); } });
    this.check();
  }
  foeAct(f) {
    const i = this.foes.indexOf(f), big = f.big; f.n++; f.hide = false;
    if (f.boss || f.mid) {
      f.big = (f.n + 1) % f.d.bigEvery === 0;
      f.left = f.big ? f.d.bigCharge : f.mid || f.hp.legs > 0 ? f.d.interval : f.d.intervalNoLegs;
      if (f.fire) f.left *= f.d.fire;
    } else f.left = f.d.interval;
    // ハードで増える動き
    const mv = f.d.move, on = mv && f.hp[mv.need] > 0, again = f.again; f.again = false;
    if (on && mv.k === 'chain' && big && !again) { f.again = true; f.big = true; f.left = 1.9; }
    if (on && mv.when && !big && f.n % mv.when[0] === mv.when[1]) {
      if (mv.k === 'dive') f.hide = true; else if (mv.k === 'heavy') { this.heavy = mv.sec; this.heavyK = mv.slow; } else if (mv.k === 'shield') f.shield = f.max.body * mv.rate; else f.hp.body = Math.min(f.max.body, f.hp.body + f.max.body * mv.rate);
      this.ev.push({ t: 'move', i, k: mv.k, name: mv.name }); return;
    }
    if (f.d.stall && !big && f.n % 3 === 2 && f.hp.head > 0) { this.left += f.d.stall * this.speed(); this.ev.push({ t: 'stall', i, sec: f.d.stall }); return; }
    if (!big && this.rng() < this.evade()) {
      const e = { t: 'foe', i, big, miss: true }; this.ev.push(e); this.deep = 0; if (this.set(6, 5)) this.sureCrit = true;
      if (this.pas('legs', 'slip')) this.addSp(this.fv.legs); if (this.pas('legs', 'float')) this.left *= this.fv.legs;
      if (this.pas('legs', 'bounce')) { const c = { t: 'counter', hits: [] }; this.hit(c, i, 'body', this.fv.legs * this.G * mul(this.robo.legs.t) * this.up.atk, 1); this.ev.push(c); this.after(c); } return;
    }
    let d = f.d.atk * (1 + (AFF[f.d.type][this.robo.body.part.armor] - 1) * DEF_SOFT) * (0.9 + 0.2 * this.rng());
    if (f.mid && big) d *= f.d.bigMul;
    if (f.boss) {
      d *= 1 - (f.hp.armR <= 0 ? f.d.armCut.armR : 0) - (f.hp.armL <= 0 ? f.d.armCut.armL : 0);
      if (big) d *= f.hp.head > 0 ? f.d.bigMul : f.d.bigMulNoHead; if (again) d *= .6;
    }
    if (big && this.pas('legs', 'plant')) d *= 1 - this.fv.legs;
    if (this.pas('body', 'film') && this.film <= 0) { d *= .5; this.film = this.fv.body; }
    if (this.guard) { d *= RULE.guardCut; if (this.pas('body', 'brace')) this.addSp(this.fv.body); }
    if (this.set(2, 3)) d *= .92; d *= (1 - this.st.body.def / 100) * this.up.cut;
    const r = this.rng(); let p = r < 0.4 ? 'body' : ['head', 'armR', 'armL', 'legs'][Math.min(3, Math.floor((r - 0.4) / 0.15))];
    if (this.hp[p] <= 0) p = 'body';
    if (this.pas('legs', 'dive')) this.deep = Math.min(.35, this.deep + this.fv.legs); if (this.pas('body', 'static')) f.left += this.fv.body;
    const save = p === 'body' && d >= this.hp.body && !this.gritted && this.pas('body', 'grit');
    if (save) { this.gritted = true; this.hp.body = this.max.body * this.fv.body; } else this.hp[p] = Math.max(0, this.hp[p] - d); this.addSp(RULE.spHurt);
    this.ev.push({ t: 'foe', i, big, p, d: Math.round(d), guard: this.guard, broke: this.hp[p] <= 0, save });
    if (on && mv.k === 'twin' && !big && this.hp.body > 0) { // 2か所目
      const a = SLOTS.filter(s => s !== p && this.hp[s] > 0), q = a[Math.floor(this.rng() * a.length)], x = d * mv.rate; if (q) { this.hp[q] = Math.max(0, this.hp[q] - x); this.ev.push({ t: 'extra', i, p: q, d: Math.round(x), guard: this.guard, broke: this.hp[q] <= 0 }); }
    }
    if (this.hp.body <= 0) { this.state = 'lose'; this.ev.push({ t: 'lose' }); }
  }
  addSp(n) { if (this.set(5, 3)) n *= 1.15; this.sp = Math.min(this.spNeed, this.sp + n); }
  can(a) {
    if (a === 'guard') return true;
    if (a === 'struggle') return this.hp.armR <= 0 && this.hp.armL <= 0;
    if (this.hp[a] <= 0) return false;
    if (a === 'head') return this.cool <= 0;
    if (a === 'body') return this.sp >= this.spNeed;
    return a === 'armR' || a === 'armL';
  }
  // 今の相手に対する相性の倍率（腕の攻撃だけにかかる）
  aff(slot) { const f = this.foes[this.target.e] || this.foes[0], k = AFF[this.robo[slot].part.type][f.d.armor]; return this.robo[slot].part.art === 'sure' ? Math.max(1, k) + this.fv[slot] : k; }
  power(slot) { return this.st[slot].power * this.up.atk * (this.pas('body', 'rage') ? 1 + this.fv.body * (1 - this.hp.body / this.max.body) : 1) * (this.set(0, 5) ? 1.12 : 1); }
  command(a) {
    if (this.state !== 'command' || !this.can(a)) return false;
    this.fixTarget(); this.turns++; this.state = 'run';
    const part = this.robo[a] && this.robo[a].part, e = { t: 'act', a, hits: [] };
    let wait;
    if (a === 'guard') { this.guard = true; wait = this.guardWait(); }
    else if (a === 'struggle') { wait = RULE.struggleWait; this.strike(e, RULE.struggle * this.G, 0.5, false); }
    else if (a === 'head') {
      wait = part.wait; this.cool = this.st.head.cool - (this.set(4, 3) ? 2 : 0); const eff = this.st.head.eff; if (this.set(4, 5)) this.addSp(20);
      if (part.skill === 'search') { this.sure = this.times(4 * eff); e.say = `次の${this.sure}回 必ず命中！`; }
      else if (part.skill === 'sonar') { this.sonar = part.sec * eff; e.say = '命中＋15%・会心＋30%！'; }
      else if (part.skill === 'half') { this.half = this.times(part.times * eff); e.say = `次の${this.half}回 待ち半分！`; }
      else if (part.skill === 'slow') { this.slow = part.sec * eff; this.slowK = part.slow; e.foeSay = 'おそくなった！'; }
      else if (part.skill === 'stun') { for (const f of this.foes) f.left += part.stun * eff; e.foeSay = `${(part.stun * eff).toFixed(1)}秒おくれた！`; }
      else if (part.all) this.strikeAll(e, this.power('head'));
      else this.strike(e, this.power('head'), 1, true);
    } else if (a === 'body') {
      const up = this.set(5, 5) ? 1.3 : 1, pow = this.power('body') * up; wait = part.wait; this.sp = 0;
      if (part.boost) { this.boost = part.boost * up * this.st.body.sp; e.say = 'ゲージの速さ2倍！'; }
      else if (part.all) this.strikeAll(e, pow);
      else if (part.multi) { for (let i = 0; i < part.multi && this.foes[this.target.e].hp.body > 0; i++) this.strike(e, pow, 0, true); }
      else this.strike(e, pow, 1, true, 1, part.partMul || 1);
      if (part.push) { this.foes[this.target.e].left += part.push; e.foeSay = `${part.push}秒おくれた！`; }
    } else if (part.art === 'charge' && !this.charged[a]) { this.charged[a] = true; wait = this.waitOf(a) * .55; e.charge = true; e.say = 'ためた！'; }
    else {
      wait = this.waitOf(a); const n = this.set(3, 5) && this.rng() < .15 ? 2 : 1, mk = a === 'armR' && this.marked > 0, s = this.sure > 0 || mk, aim = s ? 1 : this.aimOf(a); if (this.sure > 0) this.sure--;
      this.extra = (mk ? this.marked : 0) + (this.sonar > 0 ? .3 : 0) + (this.sureCrit ? 1 : 0); this.sureCrit = false; if (mk) this.marked = 0;
      for (let i = 0; i < n && this.foes[this.target.e].hp.body > 0; i++) this.shoot(e, a, aim, s);
      if (e.hits.some(h => h.d)) this.addSp(RULE.spHit + (a === 'armL' && this.trait('armL') ? 5 : 0) + (this.pas('body', 'flow') ? this.fv.body : 0));
    }
    if (this.half > 0 && a !== 'head' && a !== 'guard') { this.half--; wait /= 2; }
    if (this.set(1, 5) && e.hits.some(h => h.broke && h.p !== 'body')) { wait = .1; e.again = true; }
    this.heat = a === 'guard' ? 0 : Math.min(8, this.heat + 1);
    this.wait = this.left = wait; this.ev.push(e); this.after(e); return true;
  }
  after(e) { for (const f of this.foes) if (f.boss && f.d.fire && !f.fire && f.hp.body > 0 && f.hp.body <= f.max.body / 2) { f.fire = true; f.left *= f.d.fire; this.ev.push({ t: 'fire', i: this.foes.indexOf(f) }); } this.check(); }
  check() {
    if (this.state !== 'run' || !this.foes.every(f => f.hp.body <= 0)) return; this.pend = [];
    if (this.isBoss || (this.def.end && this.wave >= this.def.waves.length - 1)) { this.state = 'win'; this.ev.push({ t: 'win' }); } else { this.state = 'clear'; this.ev.push({ t: 'clear' }); }
  }
  // 腕の攻撃1回。わざごとの効果を付ける
  shoot(e, a, aim, sure) {
    const { art } = this.robo[a].part, v = this.fv[a], it = this.robo[a].it, t = this.target, f = this.foes[t.e], key = t.e + t.p, brk = this.st[a].brk / 100 + (art === 'crush' ? v : 0); let pow = this.power(a);
    if (art === 'combo') { pow *= 1 + v * (this.combo.p === key ? this.combo.n : 0); }
    if (art === 'charge') { pow *= v; this.charged[a] = false; }
    if (art === 'homing') { const p = sure || this.rng() < Math.max(aim, .8) ? t.p : SLOTS[Math.floor(this.rng() * 5)]; this.pend.push({ t: v, a, i: t.e, p, pow, brk, aff: this.aff(a), crit: this.rng() < this.st[a].crit / 100 + this.extra }); e.shot = { i: t.e, p, t: v }; this.addSp(RULE.spHit); return; }
    const hits = hitsOf(it), from = e.hits.length;
    for (let i = 0; i < hits && f.hp.body > 0; i++) this.strike(e, pow, aim, sure, this.aff(a), brk, a);
    const ok = e.hits.slice(from).filter(h => h.d); if (art === 'combo') { if (ok.length) this.combo = { p: key, n: this.combo.p === key ? Math.min(5, this.combo.n + 1) : 1 }; }
    if (art === 'reck') { const d = Math.min(this.hp[a] - 1, this.max[a] * v); if (d > 0) { this.hp[a] -= d; e.self = { p: a, d: Math.round(d) }; } }
    if (!ok.length) return;
    if (art === 'stun') { f.left += v; e.foeTag = 'しびれ'; }
    if (art === 'burn') { f.burn = (f.burn || 0) + pow * this.aff(a) * v; f.burnT = 6; e.foeTag = '炎上'; }
    if (art === 'acid') { f.acid = Math.min(4, (f.acid || 0) + 1); f.acidV = v; f.acidT = 10; e.foeTag = `酸 ×${f.acid}`; }
    if (art === 'mark') { this.marked = v; e.tag = '照準よし！'; }
    if (art === 'smoke') { this.smoke = 5; this.smokeV = v; e.tag = '煙幕！'; }
    if (art === 'blast') { const h = ok[0], more = f.boss ? SLOTS.filter(s => s !== h.p && f.hp[s] > 0).map(s => [t.e, s]) : this.foes.map((q, i) => [i, 'body']).filter(([i]) => i !== t.e && this.alive(i)); for (let n = 0; n < 2 && more.length; n++) { const [i, p] = more.splice(Math.floor(this.rng() * more.length), 1)[0]; this.hit(e, i, p, pow * this.aff(a) * v * (p === 'body' ? 1 : brk), 1); } this.fixTarget(); }
  }
  strike(e, pow, aim, sure, aff = 1, partMul = 1, arm = null) {
    const { e: i } = this.target, f = this.foes[i]; let { p } = this.target;
    if (!sure && this.rng() >= (arm ? this.hitOf(arm) : this.hp.head > 0 ? .92 : .75) * (f.hide && arm && this.robo[arm].part.art !== 'sure' ? .5 : 1)) { e.hits.push({ i, p, miss: true }); return; }
    if (f.boss && this.rng() >= aim) p = SLOTS[Math.floor(this.rng() * 5)];
    const crit = !!arm && this.rng() < this.st[arm].crit / 100 + this.extra;
    this.hit(e, i, p, pow * aff * (crit ? RULE.critMul : 1) * (p === 'body' || !f.boss ? 1 : partMul), aff, crit); this.fixTarget();
  }
  // 敵すべての、残っている部位すべてに当てる
  strikeAll(e, pow) { this.foes.forEach((f, i) => { if (f.hp.body > 0) for (const p of Object.keys(f.hp).filter(q => f.hp[q] > 0)) this.hit(e, i, p, pow, 1); }); this.fixTarget(); }
  hit(e, i, p, pow, aff, crit) {
    const f = this.foes[i]; if (!(f.hp[p] > 0)) p = 'body';
    const d = pow * (1 + (f.acid || 0) * (f.acidV || 0)) * (p !== 'body' && this.set(1, 3) ? 1.1 : 1) * (0.9 + 0.2 * this.rng());
    if (f.shield > 0) { f.shield -= d; e.hits.push({ i, p, d: Math.round(d), aff, crit, shield: f.shield > 0 ? 1 : 2 }); return; }
    f.hp[p] = Math.max(0, f.hp[p] - d);
    e.hits.push({ i, p, d: Math.round(d), aff, crit, broke: f.hp[p] <= 0 });
  }
  nextWave() {
    this.wave++;
    this.state = 'run'; this.spawn();
  }
  // 1回の攻撃の、わざをふくめた見こみダメージ（AUTOの判断用）
  worth(a) { const { art } = this.robo[a].part, v = this.fv[a], k = this.power(a) * this.aff(a) * hitsOf(this.robo[a].it); return k * (art === 'burn' ? 1 + v : art === 'blast' ? 1 + v * Math.min(2, this.foes[0].boss ? 2 : this.foes.length - 1) : art === 'charge' ? v : art === 'combo' ? 1 + v * 2.5 : art === 'crush' && this.target.p !== 'body' ? 1 + v : 1); }
  // AUTOの判断。plan = 先に壊したい部位の順
  autoPick(plan, guardRate = 0.7) {
    const f = this.foes.find(q => q.big && q.hp.body > 0) || this.foes[0];
    if (plan && f.boss) { const p = plan.find(s => f.hp[s] > 0) || 'body'; this.setTarget(0, p); }
    this.fixTarget();
    const sp = this.speed();
    if (f.big && f.left < 0.1 + this.guardWait() / sp) { if (this.rng() < guardRate) return 'guard'; }
    if (this.can('body')) return 'body';
    if (this.can('head') && (f.boss || this.robo.head.part.power > 0)) return 'head';
    const R = this.can('armR'), L = this.can('armL');
    if (!R && !L) return 'struggle';
    if (R && L) {
      const pw = a => this.worth(a), wt = a => this.waitOf(a) * (this.robo[a].part.art === 'charge' ? this.charged[a] ? 1 : 1.55 : 1), left = this.foes[this.target.e].hp[this.target.p];
      if (this.marked > 0) return 'armR'; if (this.robo.armL.part.art === 'smoke' && this.smoke < 1) return 'armL'; if (this.robo.armL.part.art === 'mark' && !this.marked) return 'armL'; const ac = this.robo.armL.part.art === 'acid', tf = this.foes[this.target.e]; if (ac && (tf.boss || tf.mid) && ((tf.acid || 0) < 3 || tf.acidT < 4)) return 'armL';
      // 重いほうを使うと大技のガードが間に合わないなら、軽いほうにする
      if (f.big && f.left < wt('armR') / sp && f.left > wt('armL') / sp) return 'armL';
      if (left <= pw('armL') * 0.9) return 'armL';
      return pw('armR') / wt('armR') >= pw('armL') / wt('armL') * 0.95 ? 'armR' : 'armL';
    }
    return R ? 'armR' : 'armL';
  }
}
