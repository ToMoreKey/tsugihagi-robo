// 戦闘の計算だけを行う（描画なし）。画面とBOT（tools/bot_battle.js）の両方が使う
const mul = t => 1 + TOTSU_UP * t;
class Battle {
  // robo: { slot: {part, t} }, lv: チューニングLv
  constructor(robo, { stage = 1, direct = false, lv = 0, rng = Math.random } = {}) {
    this.rng = rng; this.stage = stage; this.def = STAGES[stage]; this.k = 1 + TUNE_UP * lv; this.robo = robo;
    this.hp = {}; this.max = {};
    for (const s of SLOTS) this.hp[s] = this.max[s] = robo[s].part.hp * mul(robo[s].t) * this.k;
    this.sp = 0; this.cool = 0; this.sure = 0; this.guard = false;
    this.wait = 2; this.left = 2 * (1 - RULE.startGauge);
    this.time = 0; this.turns = 0; this.state = 'run'; this.ev = [];
    this.land = robo.legs.part.land[this.def.land]; this.wave = direct ? this.def.waves.length : 0; this.spawn();
  }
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
  speed() { return TERRAIN_UP[this.land] * (this.hp.legs > 0 ? 1 : RULE.legBroken); }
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
    for (const f of this.foes) {
      if (f.hp.body <= 0) continue;
      f.left -= dt; if (f.left <= 0) { this.foeAct(f); if (this.state !== 'run') return; }
    }
    if (this.left <= 0) { this.left = 0; this.guard = false; this.state = 'command'; this.ev.push({ t: 'ready' }); }
  }
  foeAct(f) {
    const i = this.foes.indexOf(f), big = f.big; f.n++;
    if (f.boss) {
      f.big = (f.n + 1) % f.d.bigEvery === 0;
      f.left = f.big ? f.d.bigCharge : f.hp.legs > 0 ? f.d.interval : f.d.intervalNoLegs;
    } else f.left = f.d.interval;
    const evade = this.hp.legs > 0 ? RULE.evade : 0;
    if (!big && this.rng() < evade) { this.ev.push({ t: 'foe', i, big, miss: true }); return; }
    let d = f.d.atk * AFF[f.d.type][this.robo.body.part.armor] * (0.9 + 0.2 * this.rng());
    if (f.boss) {
      d *= 1 - (f.hp.armR <= 0 ? f.d.armCut.armR : 0) - (f.hp.armL <= 0 ? f.d.armCut.armL : 0);
      if (big) d *= f.hp.head > 0 ? f.d.bigMul : f.d.bigMulNoHead;
    }
    if (this.guard) d *= RULE.guardCut;
    const r = this.rng(); let p = r < 0.4 ? 'body' : ['head', 'armR', 'armL', 'legs'][Math.min(3, Math.floor((r - 0.4) / 0.15))];
    if (this.hp[p] <= 0) p = 'body';
    this.hp[p] = Math.max(0, this.hp[p] - d); this.addSp(RULE.spHurt);
    this.ev.push({ t: 'foe', i, big, p, d: Math.round(d), guard: this.guard, broke: this.hp[p] <= 0 });
    if (this.hp.body <= 0) { this.state = 'lose'; this.ev.push({ t: 'lose' }); }
  }
  addSp(n) { this.sp = Math.min(RULE.spMax, this.sp + n); }
  can(a) {
    if (a === 'guard') return true;
    if (a === 'struggle') return this.hp.armR <= 0 && this.hp.armL <= 0;
    if (this.hp[a] <= 0) return false;
    if (a === 'head') return this.cool <= 0;
    if (a === 'body') return this.sp >= RULE.spMax;
    return a === 'armR' || a === 'armL';
  }
  // 今の相手に対する相性の倍率（腕の攻撃だけにかかる）
  aff(slot) { const f = this.foes[this.target.e] || this.foes[0]; return AFF[this.robo[slot].part.type][f.d.armor]; }
  power(slot) { const r = this.robo[slot]; return r.part.power * mul(r.t) * this.k; }
  command(a) {
    if (this.state !== 'command' || !this.can(a)) return false;
    this.fixTarget(); this.turns++; this.state = 'run';
    const part = this.robo[a] && this.robo[a].part, e = { t: 'act', a, hits: [] };
    let wait;
    if (a === 'guard') { this.guard = true; wait = RULE.guardWait; }
    else if (a === 'struggle') { wait = RULE.struggleWait; this.strike(e, RULE.struggle * this.k * SERIES_UP ** this.robo.body.part.series, 0.5, false); }
    else if (a === 'head') {
      wait = part.wait; this.cool = part.cool;
      if (part.skill === 'search') this.sure = 3;
      else if (part.skill === 'stun') { for (const f of this.foes) f.left += part.stun; e.stun = part.stun; }
      else this.strike(e, this.power('head'), 1, true);
    } else if (a === 'body') { wait = part.wait; this.sp = 0; this.strike(e, this.power('body'), 1, true, 1, part.partMul || 1); }
    else { wait = part.wait; const s = this.sure > 0; if (s) this.sure--; this.strike(e, this.power(a), s ? 1 : part.aim, s, this.aff(a)); if (e.hits[0].d) this.addSp(RULE.spHit); }
    this.wait = this.left = wait; this.ev.push(e);
    if (this.foes.every(f => f.hp.body <= 0)) {
      if (this.isBoss) { this.state = 'win'; this.ev.push({ t: 'win' }); }
      else { this.state = 'clear'; this.ev.push({ t: 'clear' }); }
    }
    return true;
  }
  strike(e, pow, aim, sure, aff = 1, partMul = 1) {
    const { e: i } = this.target, f = this.foes[i]; let { p } = this.target;
    if (!sure && this.rng() >= (this.hp.head > 0 ? RULE.acc : RULE.accNoHead)) { e.hits.push({ i, p, miss: true }); return; }
    if (f.boss && this.rng() >= aim) p = SLOTS[Math.floor(this.rng() * 5)];
    if (!(f.hp[p] > 0)) p = 'body';
    const d = pow * aff * (p === 'body' ? 1 : partMul) * (0.9 + 0.2 * this.rng());
    f.hp[p] = Math.max(0, f.hp[p] - d);
    e.hits.push({ i, p, d: Math.round(d), aff, broke: f.hp[p] <= 0 });
    this.fixTarget();
  }
  nextWave() {
    this.wave++;
    for (const s of SLOTS) if (this.hp[s] > 0) this.hp[s] = Math.min(this.max[s], this.hp[s] + this.max[s] * RULE.waveHeal);
    this.state = 'run'; this.spawn();
  }
  // AUTOの判断。plan = 先に壊したい部位の順
  autoPick(plan, guardRate = 0.7) {
    const f = this.foes[0];
    if (plan && f.boss) { const p = plan.find(s => f.hp[s] > 0) || 'body'; this.setTarget(0, p); }
    this.fixTarget();
    const sp = this.speed();
    if (f.boss && f.big && f.left < 0.1 + RULE.guardWait / sp) { if (this.rng() < guardRate) return 'guard'; }
    if (this.can('body')) return 'body';
    if (this.can('head') && (f.boss || this.robo.head.part.skill === 'headbutt')) return 'head';
    const R = this.can('armR'), L = this.can('armL');
    if (!R && !L) return 'struggle';
    if (R && L) {
      const pw = a => this.power(a) * this.aff(a), wt = a => this.robo[a].part.wait, left = this.foes[this.target.e].hp[this.target.p];
      // 重いほうを使うと大技のガードが間に合わないなら、軽いほうにする
      if (f.boss && f.big && f.left < wt('armR') / sp && f.left > wt('armL') / sp) return 'armL';
      if (left <= pw('armL') * 0.9) return 'armL';
      return pw('armR') / wt('armR') >= pw('armL') / wt('armL') * 0.95 ? 'armR' : 'armL';
    }
    return R ? 'armR' : 'armL';
  }
}
