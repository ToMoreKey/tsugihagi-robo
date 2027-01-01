// 戦闘の計算だけを行う（描画なし）。画面とBOT（tools/bot_battle.js）の両方が使う
class Battle {
  // items: { slot: 個体 }, def: ハードや塔の敵, keep: 持ちこす耐久とゲージ（割合）, up: 塔の助け
  constructor(items, { stage = 1, direct = false, rng = Math.random, def = null, keep = null, up = null } = {}) {
    this.rng = rng; this.stage = stage; this.def = def || STAGES[stage]; this.up = { atk: 1, cut: 1, spd: 1, ...up }; this.heavy = 0; this.st = {}; const robo = this.robo = {};
    for (const s of SLOTS) { const it = items[s]; this.st[s] = statsOf(it); robo[s] = { part: PARTS[it.p], t: it.t || 0, it }; }
    this.use = {};   // 熟練の点
    this.fv = {}; for (const s of SLOTS) { const d = featDef(robo[s].part); this.fv[s] = d ? featV(d, items[s]) : 0; }  // わざと特徴の強さ
    this.load = loadOf(this.st); this.G = lvMul();
    // わざの状態：つながり・ため・照準・煙幕・飛んでいる弾 など
    this.combo = { p: '', n: 0 }; this.charged = {}; this.marked = 0; this.smoke = 0; this.sonar = 0; this.pend = []; this.heat = 0; this.film = 0; this.deep = 0; this.gritted = false; this.sureCrit = false; this.fight = 0;
    this.T = {}; this.K = {}; this.drones = []; this.last = {}; this.ward = 0; this.rolls = { a: '', n: 0 }; this.heat2 = 0; this.snow = 0; this.next = 0; this.quick = false; this.wall = 0; this.dodge = 0; this.crits = 0; this.acts = 0; this.wound = 0;
    this.sets = {}; for (const s of SLOTS) { const n = robo[s].part.series; this.sets[n] = (this.sets[n] || 0) + 1; }
    this.kinds = Object.keys(this.sets).length;
    this.m3 = { hp: 0, spd: 0, cut: 0, sp: 0, cool: 0, crit: 0, aim: 0, hit: 0, pow: 0, part: 0, eva: 0, def: 0 }; for (const n in this.sets) if (this.sets[n] >= 3 && SET3[n]) for (const k in SET3[n]) this.m3[k] += SET3[n][k];
    if (this.set(52, 5)) this.load.k = Math.max(1, this.load.k);
    // 30番台からのわざの状態：つぼみ・満開・上り下り・和音・おはやし・受けた回数・沸とう・カプセル・おつり・連続・当たりの部位・くぎ・利息・直前の腕 など
    this.N = { bud: 0, bloom: 0, lift: 0, chord: 0, chordA: '', fest: 0, hurt: 0, boil: 0, caps: {}, dbl: 0, change: 0, streak: 0, best: 0, sure: false, north: '', nail: { p: '', n: 0 }, bank: 0, prev: '', twice: false, brk: 0, rest: 0 };
    this.hp = {}; this.max = {};
    for (const s of SLOTS) { this.max[s] = this.st[s].hp * (this.setN(0) >= 3 || this.setN(8) >= 3 || this.setN(21) >= 3 || this.setN(28) >= 3 ? 1.08 : this.setN(15) >= 3 ? 1.09 : 1) * (1 + this.m3.hp); this.hp[s] = this.max[s] * (keep ? keep.hp[s] : 1); }
    this.spNeed = this.st.body.need;
    this.sp = keep ? keep.sp * this.spNeed : 0; this.cool = 0; this.sure = 0; this.half = 0; this.slow = 0; this.slowK = 1; this.boost = 0; this.guard = false;
    this.wait = 2; this.left = 2 * (1 - RULE.startGauge);
    this.time = 0; this.turns = 0; this.state = 'run'; this.ev = [];
    this.land = robo.legs.part.land[this.def.land]; if (robo.legs.part.pas === 'spike') this.land = this.land === '△' ? '○' : '◎'; this.wave = direct ? this.def.waves.length : 0; this.spawn();
  }
  own(k) { return ['armR', 'armL'].find(a => this.robo[a].part.art === k && this.hp[a] > 0) || ''; }  // そのわざを持つ、動く腕
  pas(slot, k) { return this.robo[slot].part.pas === k && this.hp[slot] > 0; }  // 部位の特徴が働いているか
  // 時間つきの効果。項目は 11_data2.js の buf と、敵がかけてくる blind（命中）・tired（威力）
  on(k) { return this.T[k] > 0 ? this.K[k] : 0; }
  put(k, sec, v) { if (this.on(k) > v) return; this.T[k] = sec; this.K[k] = v; }
  puts(buf, sec) { for (const k in buf) this.put(k, sec, buf[k]); }
  setN(series) { return this.sets[series] || 0; }
  set(series, n) { return (this.sets[series] || 0) >= n; }        // シリーズ効果が付いているか
  trait(slot) { return this.robo[slot].t >= TRAIT_AT; }            // ★3の特性が付いているか
  guardK() { return RULE.guardCut * (1 - msOf('ガード')); }
  used(k, more) { this.use[k] = (this.use[k] || 0) + (MASTER.use[k] || 1) + (more ? 1 : 0); }
  guardWait() { return RULE.guardWait * (this.set(2, 5) ? .5 : 1); }
  aimOf(slot) { return this.sure > 0 ? 1 : Math.min(1, this.st[slot].aim / 100 + (this.pas('legs', 'steady') ? this.fv.legs : 0) + (this.set(14, 3) || this.set(29, 3) ? .08 : 0) + this.m3.aim); }
  critOf(slot) { const wet = this.robo[slot].part.art === 'drip' && this.foes[this.target.e] ? (this.foes[this.target.e].wet || 0) * this.fv[slot] : 0; return wet + this.st[slot].crit / 100 + (this.pas('body', 'fang') ? this.fv.body : 0) + (this.set(9, 3) || this.set(17, 3) || this.set(27, 3) ? .08 : 0) + this.m3.crit + (this.robo[slot].part.art === 'snipe' && this.aimed && this.aimed.p === this.target.e + this.target.p ? this.aimed.n * this.fv[slot] : 0) + this.extra; }
  hitOf(slot) { return this.sure > 0 ? 1 : Math.max(.3, Math.min(1, (this.st[slot].hit + (this.hp.head > 0 ? this.st.head.sens : -RULE.noHead)) / 100 + (this.pas('legs', 'steady') ? this.fv.legs : 0) + (this.sonar > 0 ? .15 : 0) + (this.set(14, 3) || this.set(29, 3) ? .08 : 0) + this.m3.aim + this.m3.hit - this.on('blind') - (this.def.mist || 0))); }
  // いまの回避
  evade() { return this.hp.legs > 0 ? Math.min(.75, this.st.legs.eva / 100 + (this.smoke > 0 ? this.smokeV : 0) + this.deep + (this.set(6, 3) || this.set(22, 3) ? .06 : 0) + this.m3.eva + (this.set(16, 5) ? .1 : 0) + (this.pas('body', 'shade') ? this.fv.body : 0) + (this.pas('legs', 'updraft') ? Math.min(4, Math.floor(this.fight / 10)) * this.fv.legs : 0)) : 0; }
  waitOf(slot) { return this.st[slot].wait || this.robo[slot].part.wait; }
  times(n) { return Math.floor(n) + (this.rng() < n % 1 ? 1 : 0); }  // 3.4回 → 40%で4回
  get isBoss() { return this.wave >= this.def.waves.length; }
  spawn() {
    const { boss: b, mob: m } = this.def;
    this.fight = 0; this.pend = []; this.drones = []; this.after2 = this.pas('legs', 'after') ? Math.round(this.fv.legs) : 0;
    if (this.isBoss) {
      const hp = {}; for (const s of SLOTS) hp[s] = s === 'body' ? b.core : b.part;
      this.foes = [{ boss: true, d: b, hp, max: { ...hp }, n: 0, left: b.interval, big: false }];
    } else {
      this.foes = Array.from({ length: this.def.waves[this.wave] }, (_, i) => ({ d: m, hp: { body: m.hp }, max: { body: m.hp }, n: 0, left: m.interval * (0.7 + 0.5 * i), big: false })); if (this.def.mob2 && this.foes[1]) this.foes[1].d = this.def.mob2; if (this.def.gold === this.wave) { const f = this.foes[this.foes.length - 1]; f.gold = true; f.d = { ...f.d, name: '金の' + f.d.name }; }
      const c = this.def.mid; if (c && this.wave >= this.def.waves.length - (this.def.mids || 1)) this.foes = [{ mid: true, d: c, hp: { body: c.hp }, max: { body: c.hp }, n: 0, left: c.interval, big: false }];
    }
    this.target = { e: 0, p: 'body' }; this.turnNorth();
    this.left = Math.min(this.left, 1); this.guard = false;
  }
  // 北むき：次の「当たりの部位」を決める。ザコには、2回に1回だけ当たりがある
  turnNorth() { if (!this.own('north')) return; const f = this.foes[this.target.e] && this.foes[this.target.e].hp.body > 0 ? this.foes[this.target.e] : this.foes.find(q => q.hp.body > 0); if (!f) return; const a = f.boss ? SLOTS.filter(s => f.hp[s] > 0) : ['body', '']; this.N.north = a[Math.floor(this.rng() * a.length)]; }
  // 敵にかかっている異常の種類
  ills(f) { return [f.burnT > 0, f.acid > 0, f.cold > 0, f.sap > 0, f.wet > 0, f.foam > 0, f.flat > 0, this.slow > 0].filter(Boolean).length; }
  alive(i) { return this.foes[i] && this.foes[i].hp.body > 0; }
  speed() { return TERRAIN_UP[this.land] * this.st.legs.spd / 100 * this.load.k * this.up.spd * (this.heavy > 0 ? this.heavyK : 1) * (this.hp.legs > 0 ? 1 : RULE.legBroken) * (this.set(3, 3) ? 1.08 : 1) * (this.boost > 0 ? 2 : 1) * (1 + (this.pas('body', 'heat') ? this.heat * this.fv.body : 0)) * (this.pas('legs', 'rush') && this.fight < 12 ? 1 + this.fv.legs : 1)
    * (1 + this.on('haste')) * (this.set(16, 3) ? 1.06 : 1) * (this.set(20, 3) ? 1.04 : 1) * this.legK() * (1 + this.m3.spd) * (1 + (this.N.fest && this.own('fest') ? this.N.fest * this.fv[this.own('fest')] : 0)); }
  // 新しいきゃくぶの特徴による速さ
  legK() {
    const v = this.fv.legs, k = this.hp.legs > 0 && this.robo.legs.part.pas; if (!k) return 1;
    if (k === 'spike') return 1 + v; if (k === 'hurry') return this.foes.some(f => f.big && f.hp.body > 0) ? 1 + v : 1; if (k === 'runaway') return 1 + v * (1 - this.hp.body / this.max.body);
    if (k === 'dart') return this.T.dart > 0 ? 1 + v : 1; if (k === 'windup') return 1 + v * Math.min(5, Math.floor(this.fight / 10)); if (k === 'step') return 1 + v * this.kinds; return 1;
  }
  setTarget(e, p) { if (this.alive(e) && this.foes[e].hp[p] > 0) { this.target = { e, p }; return true; } return false; }
  fixTarget() {
    if (!this.alive(this.target.e)) this.target = { e: Math.max(0, this.foes.findIndex(f => f.hp.body > 0)), p: 'body' };
    else if (!(this.foes[this.target.e].hp[this.target.p] > 0)) this.target.p = 'body';
  }
  broken() { const f = this.foes[0]; return f && f.boss ? SLOTS.filter(s => s !== 'body' && f.hp[s] <= 0) : []; }
  // 進める。コマンド待ちになったら state が 'command' になり、時間は進まない
  step(dt) {
    if (this.state !== 'run') return;
    this.time += dt; this.fight += dt; for (const k of ['smoke', 'sonar', 'film']) this[k] = Math.max(0, this[k] - dt); for (const k in this.T) this.T[k] = Math.max(0, this.T[k] - dt); if (this.pas('body', 'wind')) this.addSp(this.fv.body * dt); this.burnMe(dt); if (this.state !== 'run') return; this.tick(dt); if (this.state !== 'run') return; this.cool = Math.max(0, this.cool - dt); this.left -= dt * this.speed();
    const fdt = dt * (this.slow > 0 ? this.slowK : 1) * (this.set(10, 5) ? .9 : 1) * (1 + .04 * this.N.fest); this.slow = Math.max(0, this.slow - dt); this.heavy = Math.max(0, this.heavy - dt); this.boost = Math.max(0, this.boost - dt);
    for (const f of this.foes) {
      if (f.hp.body <= 0) continue;
      f.left -= fdt * (f.coldT > 0 ? 1 - f.cold * f.coldV : 1) * (f.quickT > 0 ? 1 / f.quickV : 1); for (const k of ['coldT', 'quickT', 'mirT', 'sapT']) if (f[k] > 0 && (f[k] -= dt) <= 0) { if (k === 'coldT') f.cold = 0; if (k === 'sapT') f.sap = 0; } if (f.left <= 0) { this.foeAct(f); if (this.state !== 'run') return; }
    }
    if (this.left <= 0) { this.left = 0; this.guard = false; this.state = 'command'; this.ev.push({ t: 'ready' }); }
  }
  // 飛んでいるミサイルの着弾と、燃えているダメージ
  tick(dt) {
    for (const q of this.drones) { q.t -= dt; if ((q.k += dt) < 2 || !this.foes.some(f => f.hp.body > 0)) continue; q.k -= 2; const e = { t: 'drone', hits: [] }; let i = q.i; if (!this.alive(i)) i = this.foes.findIndex(f => f.hp.body > 0); const p = this.foes[i].hp[q.p] > 0 ? q.p : 'body'; this.hit(e, i, p, q.pow, q.aff); this.ev.push(e); this.after(e); if (this.state !== 'run') return; } this.drones = this.drones.filter(q => q.t > .01);
    for (const q of this.pend) q.t -= dt; const hit = this.pend.filter(q => q.t <= 0); if (hit.length) this.pend = this.pend.filter(q => q.t > 0);
    for (const q of hit) { const e = { t: 'land', a: q.a, k: q.k, hits: [] }; if (q.k === 'cargo') { if (!this.foes.some(f => f.hp.body > 0)) continue; this.strikeAll(e, q.pow); this.ev.push(e); this.after(e); if (this.state !== 'run') return; continue; } let i = q.i; if (!this.alive(i)) i = this.foes.findIndex(f => f.hp.body > 0); if (i < 0) continue; const f = this.foes[i], p = f.hp[q.p] > 0 ? q.p : 'body', sh = f.shield; f.shield = 0; this.hit(e, i, p, q.pow * (p === 'body' || !f.boss ? 1 : q.brk), q.aff, q.crit); f.shield = sh; this.ev.push(e); this.after(e); if (this.state !== 'run') return; }
    this.foes.forEach((f, i) => { if (f.acidT > 0 && (f.acidT -= dt) <= 0) f.acid = 0; if (!(f.burnT > 0) || f.hp.body <= 0) return; f.burnT -= dt; f.burnK = (f.burnK || 0) + dt; if (f.burnK >= 1 || f.burnT <= 0) { const d = Math.min(f.burn, f.burn / Math.max(1, f.burnT + f.burnK) * f.burnK); f.burnK = 0; f.burn -= d; if (f.burnT <= 0) f.burn = 0; if (f.shield > 0) f.shield -= d; else f.hp.body = Math.max(0, f.hp.body - d); this.ev.push({ t: 'burn', i, d: Math.round(d), broke: f.hp.body <= 0 }); } });
    this.check();
  }
  // 溶岩ながし：自分が燃える
  burnMe(dt) { if (!(this.lavaT > 0)) return; this.lavaT -= dt; this.lavaK = (this.lavaK || 0) + dt; if (this.lavaK < 1 && this.lavaT > 0) return; const d = Math.min(this.hp.body - 1, this.lava * this.lavaK / 6); this.lavaK = 0; if (d > 0) { this.hp.body -= d; this.ev.push({ t: 'burnme', d: Math.round(d) }); } }
  // 敵を燃やす
  ignite(f, n) { const k = this.set(39, 5) ? 1.4 : 1; f.burn = (f.burn || 0) + n * (this.set(12, 5) ? 1.5 : 1) * k; f.burnT = 6 * k; }
  // 自分のどうたいを使う攻撃
  hurtSelf(e, rate) { const d = Math.min(this.hp.body - 1, this.max.body * rate * (this.set(13, 3) ? .5 : 1)); if (d > 0) { this.hp.body -= d; e.self = { p: 'body', d: Math.round(d) }; } }
  foeMove(f, mv) {
    let k = mv.k; if (k === 'party') k = ['glare', 'tired', 'heavy', 'gust'][Math.floor(this.rng() * 4)];
    if (k === 'dive') f.hide = true; else if (k === 'heavy') { this.heavy = mv.sec; this.heavyK = mv.slow; } else if (k === 'shield') f.shield = f.max.body * mv.rate;
    else if (k === 'glare') this.put('blind', mv.sec, mv.rate); else if (k === 'tired') this.put('tired', mv.sec, mv.rate); else if (k === 'gust') this.sp *= .5;
    else if (k === 'lava') { this.lava = f.d.atk * mv.rate * this.up.cut; this.lavaT = 6; this.lavaK = 0; } else if (k === 'reflect') { f.mirT = mv.sec; f.mirV = mv.rate; } else if (k === 'grow') f.grow = (f.grow || 0) + mv.rate;
    else if (k === 'quick') { f.quickT = mv.sec; f.quickV = mv.rate; } else if (k === 'shift') f.d = { ...f.d, armor: { 軽装: '重装', 重装: 'バリア', バリア: '軽装' }[f.d.armor] };
    else f.hp.body = Math.min(f.max.body, f.hp.body + f.max.body * mv.rate); return k;
  }
  foeAct(f) {
    const i = this.foes.indexOf(f), big = f.big; f.n++; f.hide = false;
    if (f.boss || f.mid) {
      f.big = (f.n + 1) % f.d.bigEvery === 0;
      f.left = f.big ? f.d.bigCharge : f.mid || f.hp.legs > 0 ? f.d.interval : f.d.intervalNoLegs;
      if (f.fire) f.left *= f.d.fire; if (f.turn && !f.big) f.left *= f.turn.i;
    } else f.left = f.d.interval;
    // ハードで増える動き
    const mv = f.d.move, on = mv && f.hp[mv.need] > 0, again = f.again; f.again = false;
    if (on && mv.k === 'chain' && big && !again) { f.again = true; f.big = true; f.left = 1.9; }
    if (on && mv.when && !big && f.n % mv.when[0] === mv.when[1]) {
      const k = this.foeMove(f, mv); this.ev.push({ t: 'move', i, k, name: mv.name, armor: f.d.armor }); return;
    }
    if (f.d.stall && !big && f.n % 3 === 2 && f.hp.head > 0) { this.left += f.d.stall * this.speed(); this.ev.push({ t: 'stall', i, sec: f.d.stall }); return; }
    const ev = this.evade() + (f.foam || 0) * (f.foamV || 0) + (this.N.boil && this.set(40, 5) ? .1 : 0), force = !big && (this.dodge > 0 || this.after2 > 0); if (force) { if (this.dodge > 0) this.dodge--; else this.after2--; }
    if (force || (!big ? this.rng() < ev : this.pas('legs', 'fluffy') && this.rng() < ev * this.fv.legs)) {
      const e = { t: 'foe', i, big, miss: true }; this.ev.push(e); this.deep = 0; if (this.set(6, 5)) this.sureCrit = true;
      if (this.pas('legs', 'slip')) this.addSp(this.fv.legs); if (this.pas('legs', 'float')) this.left *= this.fv.legs; if (this.pas('legs', 'tread')) this.ignite(f, this.fv.legs * this.G * mul(this.robo.legs.t) * this.up.atk);
      if (this.pas('legs', 'bounce')) { const c = { t: 'counter', hits: [] }; this.hit(c, i, 'body', this.fv.legs * this.G * mul(this.robo.legs.t) * this.up.atk, 1); this.ev.push(c); this.after(c); }
      if (this.pas('body', 'tail')) this.tail = Math.min(5, (this.tail || 0) + 1); if (this.pas('legs', 'dart')) this.T.dart = 4; this.T.sneak = 6; if (big) this.brave = Math.min(4, (this.brave || 0) + 1); if (this.set(22, 5)) this.T.dance = 5; if (this.set(49, 5)) { if (f.burnT > 0) { f.burn *= (f.burnT + 2) / f.burnT; f.burnT += 2; } for (const k of ['acidT', 'coldT', 'sapT']) if (f[k] > 0) f[k] += 2; } return;
    }
    let d = f.d.atk * (f.turn ? f.turn.a : 1) * (1 + (AFF[f.d.type][this.robo.body.part.armor] - 1) * DEF_SOFT) * (0.9 + 0.2 * this.rng());
    if (f.mid && big) d *= f.d.bigMul;
    if (f.boss) {
      d *= 1 - (f.hp.armR <= 0 ? f.d.armCut.armR : 0) - (f.hp.armL <= 0 ? f.d.armCut.armL : 0);
      if (big) d *= f.hp.head > 0 ? f.d.bigMul : f.d.bigMulNoHead; if (again) d *= .6;
    }
    if (f.grow) d *= 1 + Math.min(.6, f.grow); if (f.sap) d *= 1 - f.sap * f.sapV; if (f.cloud) d *= 1 - f.cloud * this.fv.body;
    const flat = f.flat > 0; if (flat) { d *= 1 - f.flat; f.flat = 0; if (this.guard && this.set(47, 5)) this.addSp(20); } d *= 1 - this.m3.cut; if (this.T.bloom > 0 && this.set(32, 5)) d *= .8; if (big && this.set(44, 5)) d *= .7; if (this.set(46, 5) && SLOTS.every(s => this.hp[s] > 0)) d *= .85;
    d *= (1 - this.on('cut')) * (1 - this.on('weak')); if (this.set(23, 3)) d *= .93; if (this.pas('body', 'vow') && this.T.vow > 0) d *= 1 - this.fv.body; if (this.pas('legs', 'beacon') && this.fight < 12) d *= 1 - this.fv.legs; if (big && (this.set(8, 5) || this.set(28, 5))) d *= .65; if (this.set(7, 3)) d *= .93; if (this.set(12, 3)) d *= .94; if (this.set(20, 5)) d *= .92; if (this.set(25, 5)) d *= .9; if (this.set(26, 3)) d *= .93;
    if (this.pas('legs', 'firm')) d *= 1 - this.fv.legs; if (this.pas('body', 'bond')) d *= 1 - this.fv.body * this.kinds; if (this.pas('body', 'last') && this.hp.body < this.max.body * .4) d *= 1 - this.fv.body;
    let rip = 0; if (this.parry) { rip = d * this.parry; d *= .8; this.parry = 0; } if (this.ward) { d *= 1 - this.ward; this.ward = 0; } if (this.pas('body', 'lucky') && this.rng() < this.fv.body) d = 0;
    if (big && this.pas('legs', 'plant')) d *= 1 - this.fv.legs;
    if (this.pas('body', 'film') && this.film <= 0) { d *= .5; this.film = this.fv.body; }
    if (this.guard) { d *= this.guardK(); this.used('ガード', big); if (this.pas('legs', 'dig')) { d *= 1 - this.fv.legs; this.addSp(15); } if (this.pas('body', 'brace')) this.addSp(this.fv.body); }
    if (this.set(2, 3)) d *= .92; d *= (1 - (this.st.body.def + this.m3.def) / 100) * this.up.cut;
    const r = this.rng(); let p = r < 0.4 ? 'body' : ['head', 'armR', 'armL', 'legs'][Math.min(3, Math.floor((r - 0.4) / 0.15))];
    if (this.hp[p] <= 0) p = 'body'; if (p !== 'body' && this.pas('legs', 'root')) d *= 1 - this.fv.legs;
    let walled = 0; if (this.wall > 0 && d > 0) { walled = Math.min(this.wall, d); this.wall -= walled; d -= walled; }
    if (this.pas('legs', 'dive')) this.deep = Math.min(.35, this.deep + this.fv.legs); if (this.pas('body', 'static')) f.left += this.fv.body; if (this.pas('body', 'cloud')) f.cloud = Math.min(6, (f.cloud || 0) + 1); if (this.pas('body', 'lava')) this.ignite(f, this.fv.body * this.G * mul(this.robo.body.t) * this.up.atk);
    const back = rip + d * (this.on('mirror') + (this.pas('body', 'glass') ? this.fv.body : 0) + (this.set(14, 5) ? .2 : 0));
    const save = p === 'body' && d >= this.hp.body && !this.gritted && this.pas('body', 'grit');
    if (save) { this.gritted = true; this.hp.body = this.max.body * this.fv.body; } else this.hp[p] = Math.max(0, this.hp[p] - d); this.addSp(RULE.spHurt);
    this.ev.push({ t: 'foe', i, big, p, d: Math.round(d), guard: this.guard, broke: this.hp[p] <= 0, save, walled: Math.round(walled) });
    if (on && mv.k === 'twin' && !big && this.hp.body > 0) { // 2か所目
      const a = SLOTS.filter(s => s !== p && this.hp[s] > 0), q = a[Math.floor(this.rng() * a.length)], x = d * mv.rate; if (q) { this.hp[q] = Math.max(0, this.hp[q] - x); this.ev.push({ t: 'extra', i, p: q, d: Math.round(x), guard: this.guard, broke: this.hp[q] <= 0 }); }
    }
    { const N = this.N, bk = this.own('bank'), bo = this.own('boil'); if (bk) N.bank = Math.min(this.power(bk) * 1.5, N.bank + d * this.fv[bk] * (this.set(51, 5) ? 1.5 : 1)); if (bo && !N.boil && ++N.hurt >= 5) { N.hurt = 0; N.boil = this.fv[bo]; this.ev.push({ t: 'note', s: '沸とう！' }); } }
    this.hurts = Math.min(8, (this.hurts || 0) + 1); if (big) this.brave = Math.min(4, (this.brave || 0) + 1);
    if (this.hp.body <= 0) { this.state = 'lose'; this.ev.push({ t: 'lose' }); return; }
    if (back > 0 && f.hp.body > 0) { const e = { t: 'back', i, hits: [] }; this.hit(e, i, 'body', back, 1); this.ev.push(e); this.after(e); }
  }
  addSp(n) { if (this.set(5, 3)) n *= 1.15; if (this.set(18, 3)) n *= 1.13; n *= 1 + this.m3.sp; this.sp = Math.min(this.spNeed, this.sp + n); }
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
  power(slot) { return this.st[slot].power * this.up.atk * (this.pas('body', 'rage') ? 1 + this.fv.body * (1 - this.hp.body / this.max.body) : 1) * (this.set(0, 5) || this.set(29, 5) ? 1.12 : 1) * this.powK(); }
  // 2章からの、威力がのびる効果
  powK() {
    const b = this.hp.body / this.max.body, v = this.fv.body, k = this.hp.body > 0 && this.robo.body.part.pas; let m = (1 + this.on('power')) * (1 - this.on('tired'));
    if (k === 'snow') m *= 1 + v * this.snow; if (k === 'mine') m *= 1 + v * SLOTS.filter(s => this.hp[s] <= 0).length; if (k === 'solar' && this.T.solar > 0) m *= 1 + v; if (k === 'rhythm' && this.fresh) m *= 1 + v; if (k === 'tail') m *= 1 + v * (this.tail || 0); if (this.T.dance > 0) m *= 1.25; if (this.set(21, 5)) m *= 1.06; if (this.set(23, 5) && this.foes.some(f => f.big && f.hp.body > 0)) m *= 1.3; if (k === 'icy' && this.next) m *= 1 + v;
    if (this.set(7, 5) && b >= .7) m *= 1.2; if (this.set(11, 3) || this.set(25, 3)) m *= 1.06; if (k === 'brave') m *= 1 + v * (this.brave || 0); if (k === 'endure') m *= 1 + v * (this.hurts || 0); if (this.set(11, 5) && b <= .5) m *= 1.3; if (this.set(13, 5)) m *= 1.13; if (this.set(15, 5)) m *= 1 + .04 * Math.min(6, Math.floor(this.fight / 10)); if (this.set(19, 3)) m *= 1.06; if (this.set(20, 3)) m *= 1.04; if (this.set(20, 5)) m *= 1.08; m *= 1 + this.m3.pow; if (this.set(30, 5) && this.fight < 10) m *= 1.25; if (this.set(36, 5) && (this.N.fest || this.on('haste'))) m *= 1.12; if (this.set(42, 5)) m *= 1 + .1 * this.N.brk; if (this.set(48, 5) && this.foes.some(f => f.big && f.hp.body > 0)) m *= 1.3; if (this.set(53, 5)) m *= 1 + .08 * this.N.rest; return m;
  }
  command(a) {
    if (this.state !== 'command' || !this.can(a)) return false;
    this.fixTarget(); this.turns++; this.state = 'run'; this.fresh = !!this.lastAct && this.lastAct !== a; this.lastAct = a;
    const part = this.robo[a] && this.robo[a].part, e = { t: 'act', a, hits: [] };
    let wait;
    if (a === 'guard') { this.guard = true; wait = this.guardWait(); this.next = 1; this.quick = true; if (this.pas('body', 'vow')) this.T.vow = 5; if (this.set(21, 5)) this.addSp(20); this.N.rest = Math.min(3, this.N.rest + 1); }
    else if (a === 'struggle') { wait = RULE.struggleWait; this.strike(e, RULE.struggle * this.G, 0.5, false); }
    else if (a === 'head') {
      wait = part.wait; this.cool = this.st.head.cool - (this.set(4, 3) || this.set(10, 3) || this.set(24, 3) ? 2 : 0) - this.m3.cool; if (this.set(34, 5)) this.N.twice = true; if (this.pas('body', 'fount')) this.addSp(this.fv.body); if (this.pas('body', 'prayer')) this.ward = Math.max(this.ward, this.fv.body); if (this.pas('body', 'aurora')) this.put('cut', 6, this.fv.body); const eff = this.st.head.eff; if (this.set(4, 5) || this.set(26, 5)) this.addSp(20);
      if (part.skill === 'search') { this.sure = this.times(5 * eff); e.say = `次の${this.sure}回 必中・会心＋25%！`; }
      else if (part.skill === 'buf') { this.puts(part.buf, part.sec * eff); e.say = part.act + '！'; }
      else if (part.skill === 'crit') { this.crits = this.times(part.times * eff); e.say = `次の${this.crits}回 必ず会心！`; }
      else if (part.skill === 'dodge') { this.dodge = this.times(part.times * eff); e.say = `次の${this.dodge}回 必ずよける！`; }
      else if (part.skill === 'wall') { this.wall = this.power('head'); e.say = '石の壁！'; }
      else if (part.skill === 'blood') { this.hurtSelf(e, part.self); this.addSp(part.gain * eff); e.say = '必殺ゲージ アップ！'; }
      else if (part.skill === 'burnall') { for (const f of this.foes) if (f.hp.body > 0) this.ignite(f, this.power('head')); e.foeSay = '胞子がついた！'; }
      else if (part.skill === 'random') { const sec = part.sec * eff, r = Math.floor(this.rng() * 5); if (r === 0) { this.put('power', sec, .45); e.say = '威力アップ！'; } else if (r === 1) { this.put('haste', sec, .45); e.say = '速さアップ！'; } else if (r === 2) { this.put('cut', sec, .45); e.say = '守りアップ！'; } else if (r === 3) { this.addSp(50); e.say = '必殺ゲージ アップ！'; } else { this.crits = 3; e.say = '次の3回 必ず会心！'; } }
      else if (part.skill === 'shine') { this.puts(part.buf, part.sec); this.strike(e, this.power('head'), 1, true); }
      else if (part.skill === 'sonar') { this.sonar = part.sec * eff; e.say = '命中＋15%・会心＋30%！'; }
      else if (part.skill === 'half') { this.half = this.times(part.times * eff); e.say = `次の${this.half}回 待ち半分！`; }
      else if (part.skill === 'slow') { this.slow = part.sec * eff; this.slowK = part.slow; e.foeSay = 'おそくなった！'; }
      else if (part.skill === 'stun') { for (const f of this.foes) f.left += part.stun * eff; e.foeSay = `${(part.stun * eff).toFixed(1)}秒おくれた！`; }
      else if (part.all) this.strikeAll(e, this.power('head'));
      else this.strike(e, this.power('head'), 1, true);
    } else if (a === 'body') {
      const up = (this.set(5, 5) || this.set(24, 5) ? 1.3 : 1) * (this.set(19, 5) ? 1.35 : 1), pow = this.power('body') * up; wait = part.wait * (this.pas('legs', 'sunset') ? 1 - this.fv.legs : 1); this.sp = 0; if (this.pas('body', 'solar')) this.T.solar = 8;
      if (part.boost) { this.boost = part.boost * up * this.st.body.sp; e.say = 'ゲージの速さ2倍！'; }
      else if (part.all) this.strikeAll(e, pow);
      else if (part.multi) { for (let i = 0; i < part.multi && this.foes[this.target.e].hp.body > 0; i++) this.strike(e, pow, 0, true); }
      else if (part.volley) { this.extra = 1; for (let i = 0; i < part.volley && this.foes[this.target.e].hp.body > 0; i++) this.strike(e, pow, 1, true, 1, 1, 'armR', true); this.extra = 0; }
      else this.strike(e, pow * (part.luck ? part.luck[0] + this.rng() * (part.luck[1] - part.luck[0]) : 1), 1, true, 1, part.partMul || 1);
      if (part.self) this.hurtSelf(e, part.self); if (part.buf) this.puts(part.buf, part.sec); if (part.burn) for (const f of part.all ? this.foes : [this.foes[this.target.e]]) if (f.hp.body > 0) { this.ignite(f, part.burn * this.G * mul(this.robo.body.t) * this.up.atk * this.st.body.sp * up); e.foeTag = '炎上'; }
      if (part.push) { this.foes[this.target.e].left += part.push; e.foeSay = `${part.push}秒おくれた！`; }
    } else if (part.art === 'charge' && !this.charged[a]) { this.charged[a] = true; wait = this.waitOf(a) * .55; e.charge = true; e.say = 'ためた！'; }
    else {
      wait = this.waitOf(a); const n = (this.set(3, 5) && this.rng() < .15) || ((this.set(17, 5) || this.set(27, 5)) && this.rng() < .13) || (part.art === 'swift' && this.rng() < this.fv[a]) || this.N.twice ? 2 : 1, mk = a === 'armR' && this.marked > 0, N = this.N, tk = this.target.e + this.target.p, nail3 = part.art === 'nail' && N.nail.p === tk && N.nail.n >= 2, s = this.sure > 0 || mk || N.sure || (nail3 && this.set(50, 5)), aim = s ? 1 : this.aimOf(a); if (this.sure > 0) this.sure--;
      this.extra = (this.sure > 0 || s && !mk && !N.sure && !nail3 ? .25 : 0) + (mk ? this.marked : 0) + (this.sonar > 0 ? .3 : 0) + (this.sureCrit || this.crits > 0 || N.boil || N.sure ? 1 : 0); N.twice = N.sure = false; this.sureCrit = false; if (this.crits > 0) this.crits--; if (mk) this.marked = 0;
      for (let i = 0; i < n && this.foes[this.target.e].hp.body > 0; i++) this.shoot(e, a, aim, s);
      if (part.art === 'roll') { wait *= 1 - this.fv[a] * (this.rolls.a === a ? this.rolls.n : 0); this.rolls = { a, n: this.rolls.a === a ? Math.min(4, this.rolls.n + 1) : 1 }; } else this.rolls = { a: '', n: 0 };
      this.armNote(e, a, part.art); if (part.art === 'lift') { if (N.lift) { wait *= 1 - this.fv[a]; e.tag = '下り：すばやい！'; } N.lift ^= 1; } if (part.art === 'rest' && this.back1) { wait *= 1 - this.fv[a]; e.tag = 'ひと休み！'; }
      this.next = 0; if (e.hits.some(h => h.d)) this.snow = Math.min(12, this.snow + 1);
      if (e.hits.some(h => h.d)) this.addSp(RULE.spHit + (a === 'armL' && this.trait('armL') ? 5 : 0) + (this.pas('body', 'flow') ? this.fv.body : 0));
    }
    if (a !== 'guard' && a !== 'struggle' && !e.charge) this.used(msKey(part));
    this.back1 = a === 'guard' || (this.back1 && (a === 'head' || a === 'body'));
    if (this.haste && a !== 'guard' && a !== 'head') { wait *= 1 - this.haste; this.haste = 0; } if (e.hits.some(h => h.d) && part && part.art === 'express') this.haste = this.fv[a];
    if (a !== 'guard') { this.acts++; if (this.pas('legs', 'waltz') && this.acts % 3 === 0) { wait *= 1 - this.fv.legs; e.tag = e.tag || 'ワルツ！'; } if (this.quick && this.pas('legs', 'glide')) wait *= 1 - this.fv.legs; this.quick = false; if (this.acts % 5 === 0) { if (this.pas('body', 'bell')) { wait *= 1 - this.fv.body; e.tag = e.tag || '正時の鐘！'; } if (this.set(18, 5)) wait = Math.min(wait, .15); } }
    if (this.half > 0 && a !== 'head' && a !== 'guard') { this.half--; wait /= 2; }
    if (this.set(1, 5) && e.hits.some(h => h.broke && h.p !== 'body')) { wait = .1; e.again = true; }
    this.heat = a === 'guard' ? 0 : Math.min(8, this.heat + 1);
    this.wait = this.left = wait; this.ev.push(e); this.after(e); return true;
  }
  after(e) {
    // 章の最後のボス：最初に壊された部位で、戦い方が変わる
    if (this.isBoss && !this.turned && TURN_ST.includes(this.stage) && this.def.rival == null && !this.def.mix) { const f = this.foes[0], h = (e.hits || []).find(q => q.broke && TURN[q.p]); if (f && h && f.hp.body > 0) { const q = TURN[h.p]; this.turned = h.p; f.turn = q; f.left *= q.i; this.ev.push({ t: 'turn', i: 0, p: h.p, title: q.name, text: q.text }); } }
    // 残り半分で2段階目に入るボス
    for (const f of this.foes) if (f.boss && f.d.two && !f.two && f.hp.body > 0 && f.hp.body <= f.max.body / 2) { f.two = true; f.d = { ...f.d, ...f.d.two }; f.big = false; f.again = false; f.n = 0; f.left = Math.max(f.left, 1.8); this.ev.push({ t: 'two', i: this.foes.indexOf(f), title: f.d.title, name: f.d.move ? f.d.move.name : '' }); }
    for (const f of this.foes) if (f.boss && f.d.fire && !f.fire && f.hp.body > 0 && f.hp.body <= f.max.body / 2) { f.fire = true; f.left *= f.d.fire; this.ev.push({ t: 'fire', i: this.foes.indexOf(f) }); }
    this.check();
  }
  check() {
    if (this.state !== 'run' || !this.foes.every(f => f.hp.body <= 0)) return; this.pend = [];
    if (this.isBoss || (this.def.end && this.wave >= this.def.waves.length - 1)) { this.state = 'win'; this.ev.push({ t: 'win' }); } else { this.state = 'clear'; this.ev.push({ t: 'clear' }); }
  }
  // 腕を使ったあとの記録：和音・連続・あまったダメージ・壊した数・当たりの部位
  armNote(e, a, art) {
    const N = this.N, ok = e.hits.some(h => h.d), cut = e.hits.filter(h => h.broke), north = N.north;
    if (this.own('chord') && ok) { if (N.chordA && N.chordA !== a) { if (N.chord < 5 && ++N.chord === 5 && this.set(35, 5)) this.addSp(30); } else if (N.chordA === a) N.chord = 0; N.chordA = a; }
    if (this.own('score')) { if (ok) { N.streak = Math.min(8, N.streak + 1); if (++N.best >= 8 && this.set(43, 5)) { N.best = 0; N.sure = true; e.tag = e.tag || '最高記録！'; } } else if (e.hits.length) N.streak = N.best = 0; }
    const ch = this.own('change'); if (ch) { const over = e.hits.reduce((s, h) => s + (h.over || 0), 0); if (over > 0) { N.change = Math.min(this.power(ch) * 1.5, over * this.fv[ch]); e.tag = e.tag || 'おつり！'; } }
    N.brk = Math.min(3, N.brk + cut.filter(h => h.p !== 'body').length);
    if (this.own('north')) { if (this.set(45, 5) && north && cut.some(h => h.p === north && h.p !== 'body')) this.haste = Math.max(this.haste || 0, .97); this.turnNorth(); } N.prev = a;
  }
  // 腕の攻撃1回。わざごとの効果を付ける
  shoot(e, a, aim, sure) {
    const { art } = this.robo[a].part, v = this.fv[a], it = this.robo[a].it, t = this.target, f = this.foes[t.e], key = t.e + t.p, brk = this.st[a].brk / 100 + (art === 'crush' ? v : 0); let pow = this.power(a); const N = this.N;
    // 次の腕の攻撃に乗る分：満開・沸とう・2倍・和音・おつり・利息
    if (N.bloom) { pow *= 1 + N.bloom; N.bloom = 0; e.tag = '満開の一撃！'; } if (N.boil) { pow *= 1 + N.boil; N.boil = 0; e.tag = 'あつあつ！'; } if (N.dbl) { pow *= 2; N.dbl = 0; e.tag = '大当たり！'; } if (N.chord && this.own('chord')) pow *= 1 + this.fv[this.own('chord')] * N.chord; if (this.set(33, 5) && N.prev && N.prev !== a) pow *= 1.15;
    if (N.change || N.bank) { pow += (N.change + N.bank) / hitsOf(it) / this.aff(a); N.change = N.bank = 0; }
    if (art === 'vacuum') { const k = f.shield > 0 ? 'shield' : f.mirT > 0 ? 'mirT' : f.quickT > 0 ? 'quickT' : f.grow > 0 ? 'grow' : ''; if (k) { f[k] = 0; pow *= 1 + v; e.tag = '強化を吸いこんだ！'; if (this.set(31, 5)) this.addSp(15); } }
    if (art === 'lift' && !N.lift) { pow *= 1 + v; e.tag = '上り：力強い！'; } if (art === 'bake') { const s = this.time - (this.last[a] ?? -99); if (s >= 4 && s <= 6) { pow *= 1 + v; e.tag = 'こんがり！'; if (this.set(38, 5)) this.ward = Math.max(this.ward, .3); } this.last[a] = this.time; }
    if (art === 'mix') pow *= 1 + v * this.ills(f); if (art === 'score') pow *= 1 + v * N.streak; if (art === 'salvo') pow *= 1 + v * SLOTS.filter(s => this.hp[s] > 0).length; if (art === 'weigh') pow *= 1 + v * Math.max(0, Math.min(1, (this.load.w - 45) / 40));
    if (art === 'north' && N.north === t.p) { pow *= 1 + v; e.tag = '当たりの部位！'; } if (art === 'nail') { if (N.nail.p !== key) N.nail = { p: key, n: 0 }; if (N.nail.n >= 2) { pow *= v; e.tag = 'くぎが決まった！'; } }
    if (art === 'combo') { pow *= 1 + v * (this.combo.p === key ? this.combo.n : 0); }
    if (art === 'charge') { pow *= v; this.charged[a] = false; }
    if (art === 'luck') pow *= .5 + this.rng() * (v - .5);
    if (art === 'exec') pow *= 1 + v * (1 - f.hp[t.p] / f.max[t.p]);
    if (art === 'spring') { pow *= 1 + v * Math.min(8, this.time - (this.last[a] || 0)); this.last[a] = this.time; }
    if (art === 'over') { pow *= 1 + v * this.heat2; this.heat2 = Math.min(5, this.heat2 + 1); this.hurtSelf(e, .015); }
    if (art === 'bash') pow *= 1 + v * this.hp.body / this.max.body;
    if (art === 'riposte' && this.back1) { pow *= 1 + v; e.tag = '反撃！'; } if (art === 'sneak' && this.T.sneak > 0) { pow *= 1 + v; e.tag = '不意打ち！'; }
    if (art === 'chance' && f.big) pow *= 1 + v; if (art === 'sun') pow *= 1 + v * this.sp / this.spNeed; if (art === 'patch') pow *= 1 + v * this.kinds;
    if (art === 'homing') { const p = sure || this.rng() < Math.max(aim, .8) ? t.p : SLOTS[Math.floor(this.rng() * 5)]; this.pend.push({ t: v, a, i: t.e, p, pow, brk, aff: this.aff(a), crit: this.rng() < this.critOf(a) }); e.shot = { i: t.e, p, t: v }; this.addSp(RULE.spHit); return; }
    const hits = hitsOf(it), from = e.hits.length;
    for (let i = 0; i < hits && f.hp.body > 0; i++) this.strike(e, pow, aim, sure, this.aff(a), brk, a);
    const ok = e.hits.slice(from).filter(h => h.d); if (art === 'combo') { if (ok.length) this.combo = { p: key, n: this.combo.p === key ? Math.min(5, this.combo.n + 1) : 1 }; }
    if (art === 'reck') { const d = Math.min(this.hp[a] - 1, this.max[a] * v * (this.set(13, 3) ? .5 : 1)); if (d > 0) { this.hp[a] -= d; e.self = { p: a, d: Math.round(d) }; } }
    if (art === 'fest') { N.fest = Math.min(5, N.fest + 1); e.tag = `おはやし ×${N.fest}`; } if (art === 'again') { const q = N.prev && this.hp[N.prev] > 0 ? N.prev : a; if (this.foes[this.target.e].hp.body > 0) this.strike(e, this.power(q) * hitsOf(this.robo[q].it) * v, this.aimOf(q), sure, this.aff(q), this.st[q].brk / 100, q); }
    if (art === 'nail') { if (N.nail.n >= 2) N.nail.n = 0; else if (ok.length) N.nail.n++; }
    if (!ok.length) return;
    const long = this.set(39, 5) ? 1.4 : 1;
    if (art === 'lowg') { const h = ok[0], more = f.boss ? SLOTS.filter(s => s !== h.p && f.hp[s] > 0).map(s => [t.e, s]) : this.foes.map((q, i) => [i, 'body']).filter(([i]) => i !== t.e && this.alive(i)); if (more.length) { const [i, p] = more[Math.floor(this.rng() * more.length)]; this.hit(e, i, p, pow * this.aff(a) * v * (p === 'body' ? 1 : brk), 1); this.fixTarget(); } }
    if (art === 'bud' && ++N.bud >= 3) { N.bud = 0; N.bloom = v; this.T.bloom = 6; e.tag = '花が咲いた！'; }
    if (art === 'reverb') this.pend.push({ t: 3, k: 'echo', a, i: t.e, p: ok[0].p, pow: pow * v * this.aff(a) * (this.set(37, 5) && this.rng() < this.critOf(a) ? RULE.critMul : 1), brk, aff: 1 });
    if (art === 'cargo') this.pend.push({ t: 5, k: 'cargo', a, i: t.e, p: 'body', pow: pow * v * this.aff(a), brk: 1, aff: 1 });
    if (art === 'capsule') { const r = Math.floor(this.rng() * 3); if (r === 0) { this.ignite(f, pow * this.aff(a) * v); e.foeTag = '炎上'; } else if (r === 1) { f.cold = Math.min(4, (f.cold || 0) + 1); f.coldV = .13 * v; f.coldT = 8 * long; e.foeTag = `凍結 ×${f.cold}`; } else { f.left += .75 * v; e.foeTag = 'しびれ'; } N.caps[r] = 1; if (Object.keys(N.caps).length > 2) { N.caps = {}; if (this.set(41, 5)) { N.dbl = 1; e.tag = '3種類そろった！'; } } }
    if (art === 'press') { f.flat = v; e.foeTag = 'ぺたんこ'; } if (art === 'foam') { f.foam = Math.min(4, (f.foam || 0) + 1); f.foamV = v; e.foeTag = `泡まみれ ×${f.foam}`; }
    if (art === 'hose') { if (this.lavaT > 0) { this.lavaT = 0; e.tag = '火を消した！'; } if (f.big) { f.left += v; e.foeTag = `大技が${v.toFixed(1)}秒おくれた`; } }
    if (art === 'snipe') this.aimed = { p: key, n: this.aimed && this.aimed.p === key ? Math.min(5, this.aimed.n + 1) : 1 };
    if (art === 'quake') { const x = f.big ? v * 2 : v; f.left += x; e.foeTag = `${x.toFixed(1)}秒おくれた`; } if (art === 'chime') { this.slow = Math.max(this.slow, 5); this.slowK = Math.min(this.slow > 5 ? this.slowK : 1, 1 - v); e.foeTag = 'おそくなった'; }
    if (art === 'stardust') { this.stars = (this.stars || 0) + 1; if (this.stars >= 3) { this.stars = 0; e.tag = '星くず！'; this.strikeAll(e, pow * v); } else e.tag = `星 ${'★'.repeat(this.stars)}`; }
    if (art === 'drip') { f.wet = Math.min(5, (f.wet || 0) + 1); e.foeTag = `あまだれ ×${f.wet}`; } if (art === 'parry') { this.parry = v; e.tag = '受け流し！'; } if (art === 'dazzle' && this.dodge < 1 && this.rng() < v) { this.dodge = 1; e.foeTag = '目がくらんだ'; }
    if (art === 'stun') { f.left += v; e.foeTag = 'しびれ'; }
    if (art === 'burn') { this.ignite(f, pow * this.aff(a) * v); e.foeTag = '炎上'; }
    if (art === 'freeze') { f.cold = Math.min(4, (f.cold || 0) + 1); f.coldV = v; f.coldT = 8 * long; e.foeTag = `凍結 ×${f.cold}`; }
    if (art === 'spore') { f.sap = Math.min(5, (f.sap || 0) + 1); f.sapV = v; f.sapT = 12; e.foeTag = `攻撃ダウン ×${f.sap}`; }
    if (art === 'ward') { this.ward = v; e.tag = '受け身！'; } if (art === 'tick') this.cool = Math.max(0, this.cool - v); if (art === 'mirror') { this.put('mirror', 5, v); e.tag = '反射！'; }
    if (art === 'pierce') { const h = ok[0]; if (h.p !== 'body') this.hit(e, h.i, 'body', pow * this.aff(a) * v, 1); else if (f.boss) { const q = SLOTS.filter(s => s !== 'body' && f.hp[s] > 0); if (q.length) this.hit(e, h.i, q[Math.floor(this.rng() * q.length)], pow * this.aff(a) * v * brk, 1); } else pow *= 1; }
    if (art === 'drone') { if (this.drones.length > 1) this.drones.shift(); this.drones.push({ t: 8, k: 0, i: t.e, p: ok[0].p, pow: pow * this.aff(a) * v, aff: this.aff(a) }); e.tag = '子機が飛んだ！'; }
    if (art === 'acid') { f.acid = Math.min(4, (f.acid || 0) + 1); f.acidV = v * (this.set(12, 5) ? 1.5 : 1); f.acidT = 10 * long; e.foeTag = `酸 ×${f.acid}`; }
    if (art === 'mark') { this.marked = v; e.tag = '照準よし！'; }
    if (art === 'smoke') { this.smoke = 5; this.smokeV = v; e.tag = '煙幕！'; }
    if (art === 'blast') { const h = ok[0], more = f.boss ? SLOTS.filter(s => s !== h.p && f.hp[s] > 0).map(s => [t.e, s]) : this.foes.map((q, i) => [i, 'body']).filter(([i]) => i !== t.e && this.alive(i)); for (let n = 0; n < 2 && more.length; n++) { const [i, p] = more.splice(Math.floor(this.rng() * more.length), 1)[0]; this.hit(e, i, p, pow * this.aff(a) * v * (p === 'body' ? 1 : brk), 1); } this.fixTarget(); }
  }
  strike(e, pow, aim, sure, aff = 1, partMul = 1, arm = null, always = false) {
    const { e: i } = this.target, f = this.foes[i]; let { p } = this.target;
    if (!sure && this.rng() >= (arm ? this.hitOf(arm) : this.hp.head > 0 ? .92 : .75) * (f.hide && arm && this.robo[arm].part.art !== 'sure' ? .5 : 1)) { e.hits.push({ i, p, miss: true }); return; }
    if (f.boss && this.rng() >= aim) p = SLOTS[Math.floor(this.rng() * 5)];
    const crit = always || (!!arm && this.rng() < this.critOf(arm));
    this.hit(e, i, p, pow * aff * (crit ? RULE.critMul + (this.set(9, 5) ? .4 : 0) : 1) * (p === 'body' || !f.boss ? 1 : partMul), aff, crit); this.fixTarget();
  }
  // 敵すべての、残っている部位すべてに当てる
  strikeAll(e, pow) { this.foes.forEach((f, i) => { if (f.hp.body > 0) for (const p of Object.keys(f.hp).filter(q => f.hp[q] > 0)) this.hit(e, i, p, pow, 1); }); this.fixTarget(); }
  hit(e, i, p, pow, aff, crit) {
    const f = this.foes[i]; if (!(f.hp[p] > 0)) p = 'body';
    const d = pow * (this.pas('body', 'hunter') && f.hp[p] < f.max[p] / 2 ? 1 + this.fv.body : 1) * (1 + (f.acid || 0) * (f.acidV || 0)) * (1 + this.on('vuln')) * (p === 'body' && f.turn && f.turn.t || 1) * (p !== 'body' && this.set(1, 3) ? 1.1 : 1) * (p !== 'body' ? 1 + this.m3.part : 1) * (0.9 + 0.2 * this.rng());
    if (f.shield > 0) { f.shield -= d; e.hits.push({ i, p, d: Math.round(d), aff, crit, shield: f.shield > 0 ? 1 : 2 }); return; }
    const over = d - f.hp[p]; f.hp[p] = Math.max(0, f.hp[p] - d); if (f.mirT > 0) { const r = Math.min(this.hp.body - 1, d * f.mirV); if (r > 0) { this.hp.body -= r; e.self = { p: 'body', d: Math.round(r + (e.self && e.self.mir || 0)), mir: r + (e.self && e.self.mir || 0) }; } }
    e.hits.push({ i, p, d: Math.round(d), aff, crit, broke: f.hp[p] <= 0, ...(over > 0 ? { over } : {}) });
  }
  nextWave() {
    this.wave++;
    this.state = 'run'; this.spawn();
  }
  // 1回の攻撃の、わざをふくめた見こみダメージ（AUTOの判断用）
  worth(a) { const f = this.foes[this.target.e] || this.foes[0], { art } = this.robo[a].part, v = this.fv[a], k = this.power(a) * this.aff(a) * hitsOf(this.robo[a].it); return k * (art === 'burn' ? 1 + v : art === 'blast' ? 1 + v * Math.min(2, this.foes[0].boss ? 2 : this.foes.length - 1) : art === 'charge' ? v : art === 'combo' ? 1 + v * 2.5 : art === 'crush' && this.target.p !== 'body' ? 1 + v : art === 'luck' ? (.5 + v) / 2 : art === 'pierce' ? 1 + v : art === 'exec' ? 1 + v * .45 : art === 'spring' ? 1 + v * Math.min(8, this.time - (this.last[a] || 0)) : art === 'over' ? 1 + v * 3 : art === 'drone' ? 1 + v * 4 : art === 'chance' && f.big ? 1 + v : art === 'sun' ? 1 + v * this.sp / this.spNeed : art === 'patch' ? 1 + v * this.kinds : art === 'swift' ? 1 + v : art === 'riposte' && this.back1 || art === 'sneak' && this.T.sneak > 0 ? 1 + v : art === 'stardust' ? 1 + v * 1.4 : art === 'snipe' ? 1 + v * 2 : art === 'bash' ? 1 + v * this.hp.body / this.max.body : this.worth5(a, art, v, f)); }
  worth5(a, art, v, f) {
    const N = this.N; if (art === 'bake') { const s = this.time - (this.last[a] ?? -99); return s >= 4 && s <= 6 ? 1 + v : s < 4 ? .7 : 1; }
    return art === 'lowg' || art === 'reverb' || art === 'again' ? 1 + v : art === 'bud' ? 1 + v / 3 : art === 'lift' ? 1 + v * .7 : art === 'mix' ? 1 + v * this.ills(f) : art === 'capsule' ? 1 + v * .4 : art === 'score' ? 1 + v * N.streak : art === 'cargo' ? 1 + v * (f.boss ? 3 : 1) : art === 'north' ? N.north === this.target.p ? 1 + v : 1 : art === 'salvo' ? 1 + v * 4 : art === 'nail' ? N.nail.n >= 2 ? v : 1.2 : art === 'weigh' ? 1 + v * Math.max(0, Math.min(1, (this.load.w - 45) / 40)) : art === 'rest' && this.back1 ? 1 + v : 1;
  }
  // AUTOの判断。plan = 先に壊したい部位の順
  autoPick(plan, guardRate = 0.7) {
    const f = this.foes.find(q => q.big && q.hp.body > 0) || this.foes[0];
    if (plan && f.boss) { const p = plan.find(s => f.hp[s] > 0) || 'body'; this.setTarget(0, p); }
    this.fixTarget();
    const sp = this.speed();
    if (f.big && f.left < 0.1 + this.guardWait() / sp) { if (this.rng() < guardRate) return 'guard'; }
    if (this.can('body')) return 'body';
    if (this.can('head') && (f.boss || this.robo.head.part.power > 0) && !(this.robo.head.part.skill === 'blood' && (this.sp > this.spNeed * .45 || this.hp.body < this.max.body * .3))) return 'head';
    const R = this.can('armR'), L = this.can('armL');
    if (!R && !L) return 'struggle';
    if (R && L) {
      const pw = a => this.worth(a), wt = a => this.waitOf(a) * (this.robo[a].part.art === 'charge' ? this.charged[a] ? 1 : 1.55 : 1), left = this.foes[this.target.e].hp[this.target.p];
      if (this.marked > 0) return 'armR'; if (this.robo.armL.part.art === 'smoke' && this.smoke < 1) return 'armL'; if (this.robo.armL.part.art === 'mark' && !this.marked) return 'armL'; if (this.robo.armL.part.art === 'ward' && !this.ward && f.left < 2.5) return 'armL'; if (this.robo.armL.part.art === 'drone' && this.drones.length < 2) return 'armL'; if (this.robo.armL.part.art === 'freeze' && (f.boss || f.mid) && ((f.cold || 0) < 3 || f.coldT < 3)) return 'armL'; const ac = this.robo.armL.part.art === 'acid', tf = this.foes[this.target.e]; if (ac && (tf.boss || tf.mid) && ((tf.acid || 0) < 3 || tf.acidT < 4)) return 'armL';
      // 重いほうを使うと大技のガードが間に合わないなら、軽いほうにする
      if (f.big && f.left < wt('armR') / sp && f.left > wt('armL') / sp) return 'armL';
      if (left <= pw('armL') * 0.9) return 'armL';
      return pw('armR') / wt('armR') >= pw('armL') / wt('armL') * 0.95 ? 'armR' : 'armL';
    }
    return R ? 'armR' : 'armL';
  }
}
