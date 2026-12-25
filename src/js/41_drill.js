// 練習場の戦い（描画なし）。本編の Battle を使い回し、数と敵の動きだけを、課の表（19_drill.js）のとおりに固定する
//   乱数は、いつも同じ値。攻撃は必ず当たり、狙った部位に当たり、会心は出ず、敵は「どうたい」を狙う
const DR_RND = .39, DR_K = .9 + .2 * DR_RND;   // DR_K は、この乱数のときのダメージの倍率。表に書いた数が、そのまま画面に出るように割っておく
// 貸し出しのパーツ。u がマイナスのものは、手持ちには入らない
const drillItems = (swap = {}) => Object.fromEntries(SLOTS.map((s, i) => { const p = swap[s] || DRILL_BOT[s]; return [s, { u: -50 - i, p, q: 'plain', t: 0, f: 0, n: {}, hit: 1 }]; }));
// 課の表から、敵の組み立て（STAGES と同じ形）を作る
function drillDef(les) {
  const f = les.foe, boss = f.ser != null, free = les.free, d = STAGES[1], atk = (f.hurt || 0) / DR_K, armor = f.armor || '軽装';
  return { ...d, name: '練習場', screws: 0, waves: boss ? [] : [1], end: true, size: f.size || 1, ...(boss ? { rival: f.ser, mix: Object.fromEntries(SLOTS.map(s => [s, f.ser])), mixTint: Object.fromEntries(SLOTS.map(s => [s, DRILL_FOE_TINT])) } : {}),
    boss: { ...BOSS_BASE, name: f.name || 'まとロボ', armor, type: '格闘', core: f.hp, part: f.part || 1, atk, big: '大パンチ', bigMul: f.big ? f.big / f.hurt : BOSS_BASE.bigMul, ...(free || {}) },
    mob: { ...d.mob, name: f.name || d.mob.name, armor, hp: f.hp, atk, interval: 99 } };
}
const DRILL_FOE_TINT = '#c98f4e|1|0.06';   // まとロボ。木の人形のような色
class DrillBattle extends Battle {
  constructor(les, items) {
    const def = drillDef(les); super(items, { stage: 1, direct: les.foe.ser != null, rng: () => DR_RND, def });
    const me = { ...DRILL_ME, ...les.me }, pow = { ...DRILL_ME.power, ...(les.me || {}).power }, wt = { ...DRILL_ME.wait, ...(les.me || {}).wait };
    // わざ・特徴・そろえた効果は止める。数は、表に書いたものだけにする
    for (const s of SLOTS) { this.fv[s] = 0; if (pow[s]) this.st[s].power = pow[s] / DR_K; this.max[s] = this.hp[s] = s === 'body' ? me.hp : 60; } for (const a of ['armR', 'armL']) this.st[a].wait = wt[a];
    for (const s of ['head', 'body']) this.robo[s] = { ...this.robo[s], part: { ...this.robo[s].part, wait: wt[s] } };
    this.sets = {}; this.kinds = 1; for (const k in this.m3) this.m3[k] = 0; this.gritted = true; this.sp = me.sp; this.les = les; this.fixes = 0;
    if (!les.free) { this.todo = []; for (const f of this.foes) f.left = 99; this.plan(les.start.foe); } this.left = les.start.me;
  }
  speed() { return this.hp.legs > 0 ? 1 : RULE.legBroken; }
  aff(slot) { return this.les.armor ? super.aff(slot) : 1; }   // 相性を習うまでは、有利・不利を出さない
  // 敵の予定を入れる。[[何秒後, 大技か], …]
  plan(a) { if (!a) return; this.todo = [...a]; this.nextFoe(); }
  nextFoe() { const f = this.foes[0], q = this.todo.shift(); f.left = q ? q[0] : 99; f.big = !!(q && q[1]); }
  foeAct(f) {
    super.foeAct(f); if (!this.les.free) this.nextFoe();
    if (this.state === 'lose') {   // 練習場では負けない。ルルが、その場で直す
      this.state = 'run'; this.ev = this.ev.filter(e => e.t !== 'lose'); for (const s of SLOTS) this.hp[s] = this.max[s]; this.fixes++; this.ev.push({ t: 'fixed' });
    }
  }
}
