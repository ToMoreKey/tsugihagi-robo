// 戦闘の計算だけを行う（描画なし）。画面とBOT（tools/bot_battle.js）の両方が使う
class Battle {
  // items: { slot: 個体 }, def: ハードや塔の敵, keep: 持ちこす耐久とゲージ（割合）, up: 塔の助け
  constructor(items, { stage = 1, direct = false, rng = Math.random, def = null, keep = null, up = null } = {}) {
    this.rng = rng; this.stage = stage; this.def = def || STAGES[stage]; this.up = { atk: 1, cut: 1, spd: 1, ...up }; this.heavy = 0; this.st = {}; const robo = this.robo = {};
    for (const s of SLOTS) { const it = items[s]; this.st[s] = statsOf(it); robo[s] = { part: PARTS[it.p], t: it.t || 0, it }; }
    this.load = loadOf(this.st);
    this.hp = {}; this.max = {};
    for (const s of SLOTS) { this.max[s] = this.st[s].hp; this.hp[s] = this.max[s] * (keep ? keep.hp[s] : 1); }
    this.sets = {}; for (const s of SLOTS) { const n = robo[s].part.series; this.sets[n] = (this.sets[n] || 0) + 1; }
    this.spNeed = this.st.body.need;
    this.sp = keep ? keep.sp * this.spNeed : 0; this.cool = 0; this.sure = 0; this.half = 0; this.slow = 0; this.slowK = 1; this.boost = 0; this.guard = false;
    this.wait = 2; this.left = 2 * (1 - RULE.startGauge);
    this.time = 0; this.turns = 0; this.state = 'run'; this.ev = [];
    this.land = robo.legs.part.land[this.def.land]; this.wave = direct ? this.def.waves.length : 0; this.spawn();
  }
  set(series, n) { return (this.sets[series] || 0) >= n; }        // シリーズ効果が付いているか
  trait(slot) { return this.robo[slot].t >= TRAIT_AT; }            // 3凸の特性が付いているか
  guardWait() { return RULE.guardWait * (this.set(2, 5) ? .5 : 1); }
  aimOf(slot) { return this.sure > 0 ? 1 : this.st[slot].aim / 100; }
  hitOf(slot) { return this.sure > 0 ? 1 : Math.max(.3, Math.min(1, (this.st[slot].hit + (this.hp.head > 0 ? this.st.head.sens : -RULE.noHead)) / 100)); }
  waitOf(slot) { return this.st[slot].wait || this.robo[slot].part.wait; }
  times(n) { return Math.floor(n) + (this.rng() < n % 1 ? 1 : 0); }  // 3.4回 → 40%で4回
  get isBoss() { return this.wave >= this.def.waves.length; }
  spawn() {
    const { boss: b, mob: m } = this.def;
    if (this.isBoss) {
      const hp = {}; for (const s of SLOTS) hp[s] = s === 'body' ? b.core : b.part;
      this.foes = [{ boss: true, d: b, hp, max: { ...hp }, n: 0, left: b.interval, big: false }];
    } else {
      this.foes = Array.from({ length: this.def.waves[this.wave] }, (_, i) => ({ d: m, hp: { body: m.hp }, max: { body: m.hp }, n: 0, left: m.interval * (0.7 + 0.5 * i), big: false }));
    }
    this.target = { e: 0, p: 'body' };
    this.left = Math.min(this.left, 1); this.guard = false;
  }
  alive(i) { return this.foes[i] && this.foes[i].hp.body > 0; }
  speed() { return TERRAIN_UP[this.land] * this.st.legs.spd / 100 * this.load.k * this.up.spd * (this.heavy > 0 ? this.heavyK : 1) * (this.hp.legs > 0 ? 1 : RULE.legBroken) * (this.set(3, 3) ? 1.08 : 1) * (this.boost > 0 ? 2 : 1); }
  setTarget(e, p) { if (this.alive(e) && this.foes[e].hp[p] > 0) { this.target = { e, p }; return true; } return false; }
  fixTarget() {
    if (!this.alive(this.target.e)) this.target = { e: Math.max(0, this.foes.findIndex(f => f.hp.body > 0)), p: 'body' };
    else if (!(this.foes[this.target.e].hp[this.target.p] > 0)) this.target.p = 'body';
  }
  broken() { const f = this.foes[0]; return f && f.boss ? SLOTS.filter(s => s !== 'body' && f.hp[s] <= 0) : []; }
  // 進める。コマンド待ちになったら state が 'command' になり、時間は進まない
  step(dt) {
    if (this.state !== 'run') return;
    this.time += dt; this.cool = Math.max(0, this.cool - dt); this.left -= dt * this.speed();
    const fdt = dt * (this.slow > 0 ? this.slowK : 1); this.slow = Math.max(0, this.slow - dt); this.heavy = Math.max(0, this.heavy - dt); this.boost = Math.max(0, this.boost - dt);
    for (const f of this.foes) {
      if (f.hp.body <= 0) continue;
      f.left -= fdt; if (f.left <= 0) { this.foeAct(f); if (this.state !== 'run') return; }
    }
    if (this.left <= 0) { this.left = 0; this.guard = false; this.state = 'command'; this.ev.push({ t: 'ready' }); }
  }
  foeAct(f) {
    const i = this.foes.indexOf(f), big = f.big; f.n++;
    if (f.boss) {
      f.big = (f.n + 1) % f.d.bigEvery === 0;
      f.left = f.big ? f.d.bigCharge : f.hp.legs > 0 ? f.d.interval : f.d.intervalNoLegs;
      if (f.fire) f.left *= f.d.fire;
    } else f.left = f.d.interval;
    // ハードで増える動き
    const mv = f.d.move, on = mv && f.hp[mv.need] > 0, again = f.again; f.again = false;
    if (on && mv.k === 'chain' && big && !again) { f.again = true; f.big = true; f.left = 1.9; }
    if (on && mv.when && !big && f.n % mv.when[0] === mv.when[1]) {
      if (mv.k === 'heavy') { this.heavy = mv.sec; this.heavyK = mv.slow; } else if (mv.k === 'shield') f.shield = f.max.body * mv.rate; else f.hp.body = Math.min(f.max.body, f.hp.body + f.max.body * mv.rate);
      this.ev.push({ t: 'move', i, k: mv.k, name: mv.name }); return;
    }
    if (f.d.stall && !big && f.n % 3 === 2 && f.hp.head > 0) { this.left += f.d.stall * this.speed(); this.ev.push({ t: 'stall', i, sec: f.d.stall }); return; }
    const evade = this.hp.legs > 0 ? this.st.legs.eva / 100 : 0;
    if (!big && this.rng() < evade) { this.ev.push({ t: 'foe', i, big, miss: true }); return; }
    let d = f.d.atk * AFF[f.d.type][this.robo.body.part.armor] * (0.9 + 0.2 * this.rng());
    if (f.boss) {
      d *= 1 - (f.hp.armR <= 0 ? f.d.armCut.armR : 0) - (f.hp.armL <= 0 ? f.d.armCut.armL : 0);
      if (big) d *= f.hp.head > 0 ? f.d.bigMul : f.d.bigMulNoHead; if (again) d *= .6;
    }
    if (this.guard) d *= RULE.guardCut;
    if (this.set(2, 3)) d *= .92; d *= (1 - this.st.body.def / 100) * this.up.cut;
    const r = this.rng(); let p = r < 0.4 ? 'body' : ['head', 'armR', 'armL', 'legs'][Math.min(3, Math.floor((r - 0.4) / 0.15))];
    if (this.hp[p] <= 0) p = 'body';
    this.hp[p] = Math.max(0, this.hp[p] - d); this.addSp(RULE.spHurt);
    this.ev.push({ t: 'foe', i, big, p, d: Math.round(d), guard: this.guard, broke: this.hp[p] <= 0 });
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
  aff(slot) { const f = this.foes[this.target.e] || this.foes[0]; return AFF[this.robo[slot].part.type][f.d.armor]; }
  power(slot) { return this.st[slot].power * this.up.atk; }
  command(a) {
    if (this.state !== 'command' || !this.can(a)) return false;
    this.fixTarget(); this.turns++; this.state = 'run';
    const part = this.robo[a] && this.robo[a].part, e = { t: 'act', a, hits: [] };
    let wait;
    if (a === 'guard') { this.guard = true; wait = this.guardWait(); }
    else if (a === 'struggle') { wait = RULE.struggleWait; this.strike(e, RULE.struggle * SERIES_UP ** this.robo.body.part.series, 0.5, false); }
    else if (a === 'head') {
      wait = part.wait; this.cool = this.st.head.cool - (this.set(4, 3) ? 2 : 0); const eff = this.st.head.eff; if (this.set(4, 5)) this.addSp(20);
      if (part.skill === 'search') { this.sure = this.times(3 * eff); e.say = `次の${this.sure}回 必ず命中！`; }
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
    } else {
      wait = this.waitOf(a); const n = this.set(3, 5) && this.rng() < .15 ? 2 : 1, aim = this.aimOf(a), s = this.sure > 0; if (s) this.sure--;
      for (let i = 0; i < n && this.foes[this.target.e].hp.body > 0; i++) this.strike(e, this.power(a), aim, s, this.aff(a), this.st[a].brk / 100, a);
      if (e.hits.some(h => h.d)) this.addSp(RULE.spHit + (a === 'armL' && this.trait('armL') ? 5 : 0));
    }
    if (this.half > 0 && a !== 'head' && a !== 'guard') { this.half--; wait /= 2; }
    if (this.set(1, 5) && e.hits.some(h => h.broke && h.p !== 'body')) { wait = .1; e.again = true; }
    for (const f of this.foes) if (f.boss && f.d.fire && !f.fire && f.hp.body > 0 && f.hp.body <= f.max.body / 2) { f.fire = true; f.left *= f.d.fire; this.ev.push({ t: 'fire', i: this.foes.indexOf(f) }); }
    this.wait = this.left = wait; this.ev.push(e);
    if (this.foes.every(f => f.hp.body <= 0)) {
      if (this.isBoss) { this.state = 'win'; this.ev.push({ t: 'win' }); }
      else { this.state = 'clear'; this.ev.push({ t: 'clear' }); }
    }
    return true;
  }
  strike(e, pow, aim, sure, aff = 1, partMul = 1, arm = null) {
    const { e: i } = this.target, f = this.foes[i]; let { p } = this.target;
    if (!sure && this.rng() >= (arm ? this.hitOf(arm) : this.hp.head > 0 ? .92 : .75)) { e.hits.push({ i, p, miss: true }); return; }
    if (f.boss && this.rng() >= aim) p = SLOTS[Math.floor(this.rng() * 5)];
    const crit = !!arm && this.rng() < this.st[arm].crit / 100;
    this.hit(e, i, p, pow * aff * (crit ? RULE.critMul : 1) * (p === 'body' || !f.boss ? 1 : partMul), aff, crit); this.fixTarget();
  }
  // 敵すべての、残っている部位すべてに当てる
  strikeAll(e, pow) { this.foes.forEach((f, i) => { if (f.hp.body > 0) for (const p of Object.keys(f.hp).filter(q => f.hp[q] > 0)) this.hit(e, i, p, pow, 1); }); this.fixTarget(); }
  hit(e, i, p, pow, aff, crit) {
    const f = this.foes[i]; if (!(f.hp[p] > 0)) p = 'body';
    const d = pow * (p !== 'body' && this.set(1, 3) ? 1.1 : 1) * (0.9 + 0.2 * this.rng());
    if (f.shield > 0) { f.shield -= d; e.hits.push({ i, p, d: Math.round(d), aff, crit, shield: f.shield > 0 ? 1 : 2 }); return; }
    f.hp[p] = Math.max(0, f.hp[p] - d);
    e.hits.push({ i, p, d: Math.round(d), aff, crit, broke: f.hp[p] <= 0 });
  }
  nextWave() {
    this.wave++;
    this.state = 'run'; this.spawn();
  }
  // AUTOの判断。plan = 先に壊したい部位の順
  autoPick(plan, guardRate = 0.7) {
    const f = this.foes[0];
    if (plan && f.boss) { const p = plan.find(s => f.hp[s] > 0) || 'body'; this.setTarget(0, p); }
    this.fixTarget();
    const sp = this.speed();
    if (f.boss && f.big && f.left < 0.1 + this.guardWait() / sp) { if (this.rng() < guardRate) return 'guard'; }
    if (this.can('body')) return 'body';
    if (this.can('head') && (f.boss || this.robo.head.part.power > 0)) return 'head';
    const R = this.can('armR'), L = this.can('armL');
    if (!R && !L) return 'struggle';
    if (R && L) {
      const pw = a => this.power(a) * this.aff(a), wt = a => this.waitOf(a), left = this.foes[this.target.e].hp[this.target.p];
      // 重いほうを使うと大技のガードが間に合わないなら、軽いほうにする
      if (f.boss && f.big && f.left < wt('armR') / sp && f.left > wt('armL') / sp) return 'armL';
      if (left <= pw('armL') * 0.9) return 'armL';
      return pw('armR') / wt('armR') >= pw('armL') / wt('armL') * 0.95 ? 'armR' : 'armL';
    }
    return R ? 'armR' : 'armL';
  }
}
