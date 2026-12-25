// 絵がまだない系列（30〜53）は、いまのロボの絵に色を付けて代わりに使う。
//   本物の絵（assets/art.json の head_030 など）が入った系列は、自動でそちらに切り替わる
// 番号: [借りる系列, 色]
const BORROW = {
  30: [9, '#c9d6ff'], 31: [1, '#6f9fb4'], 32: [12, '#63b85f'], 33: [15, '#46557e'], 34: [14, '#f2cf55'], 35: [21, '#3a3550'], 36: [11, '#d43a26'], 37: [22, '#95602f'], 38: [2, '#b8743c'], 39: [3, '#ff8f45'], 40: [5, '#c9d4dc'], 41: [17, '#ff4f78'],
  42: [0, '#ffce3d'], 43: [4, '#7d4dff'], 44: [10, '#4f9be0'], 45: [16, '#e23b3b'], 46: [13, '#2c4f96'], 47: [18, '#71809a'], 48: [19, '#e2321c'], 49: [6, '#7fe2ea'], 50: [20, '#a97b48'], 51: [7, '#cda32c'], 52: [8, '#626c74'], 53: [23, '#cf9c66'],
};
// 攻撃の見せ方。絵とちがって、わざに合わせて決めておく [みぎうで, ひだりうで, どうたい, あたま]
const KIND5 = {
  30: ['shot', 'drill', 'flurry'], 31: ['punch', 'punch', 'missile'], 32: ['orb', 'swing', 'thunder'], 33: ['rocket', 'punch', 'laser'], 34: ['laser', 'orb', 'thunder'], 35: ['laser', 'laser', 'flurry'], 36: ['swing', 'punch', 'flurry'], 37: ['shot', 'shot', 'flurry'],
  38: ['swing', 'punch', 'charge'], 39: ['drill', 'shot', 'missile', 'missile'], 40: ['laser', 'laser', 'laser', 'headbutt'], 41: ['rocket', 'shot', 'charge'], 42: ['shot', 'laser', 'charge'], 43: ['bolt', 'bolt', 'flurry'], 44: ['rocket', 'shot', 'missile', 'missile'], 45: ['swing', 'laser', 'charge'],
  46: ['rocket', 'swing', 'missile'], 47: ['punch', 'shot', 'ball'], 48: ['shot', 'swing', 'missile'], 49: ['orb', 'shot', 'flurry'], 50: ['swing', 'shot', 'flurry'], 51: ['laser', 'orb', 'laser'], 52: ['punch', 'shot', 'tackle'], 53: ['orb', 'homing', 'cast'],
};
const THEME5 = { 30: '#6f86c9', 31: '#4f7f94', 32: '#3f9a4c', 33: '#3d4a72', 34: '#c9a02c', 35: '#5a4a80', 36: '#c23a24', 37: '#8a5a30', 38: '#a8642e', 39: '#e0752c', 40: '#7f95a5', 41: '#e0486c', 42: '#d9a520', 43: '#6a3fe0', 44: '#3f86c9', 45: '#c43434', 46: '#2f4f94', 47: '#5f6f8a', 48: '#d0341e', 49: '#3aa9b4', 50: '#96683a', 51: '#b38a1e', 52: '#5a646c', 53: '#b5814c' };
const ELEM5 = { 30: 'light', 31: 'wind', 32: 'feather', 33: 'light', 34: 'magic', 35: 'light', 36: 'paper', 37: 'feather', 38: 'fire', 39: 'fire', 40: 'water', 41: 'paper', 42: 'gold', 43: 'elec', 44: 'water', 45: 'feather', 46: 'fire', 47: 'wind', 48: 'water', 49: 'water', 50: 'wood', 51: 'gold', 52: 'stone', 53: 'snow' };
// 弾と光線の色
Object.assign(SHOT_COL, { 30: '#fff0c2', 33: '#d8e4ff', 37: '#ffe2b0', 39: '#ff8a4a', 41: '#ff6f8f', 42: '#ffd34d', 44: '#bfe6ff', 46: '#4a4a58', 47: '#e8edf0', 48: '#8fd8ff', 49: '#e0fbff', 50: '#cfd6dc', 52: '#ffffff', 53: '#fff3d6' }); Object.assign(BEAM_COL, { 32: '#ffe48a', 34: '#cfe0ff', 35: '#ffd27a', 40: '#eaf6ff', 42: '#fff3d6', 43: '#ff6fc4', 45: '#ffd86b', 49: '#a8f2ff', 51: '#ffcf4a', 53: '#ffd9a8' });
for (const k in BORROW) {
  const n = +k, [b, col] = BORROW[n], own = !!ART['head_0' + n];
  if (!own) for (const id of Object.keys(ART)) if (!/^(bg|mob)/.test(id) && id.endsWith('_0' + b)) { const to = id.slice(0, -String(b).length) + n; ART[to] = ART[id]; ALIAS[to] = [id, col]; }
  for (const T of own ? [PAL, SHOT_COL, BEAM_COL] : [CJ, LIMB, PAL, NECK, LEGS_OF, WAYS, SHOT_COL, BEAM_COL]) if (!(n in T) && b in T) T[n] = T[b];
  for (const s of SLOTS) if (!(n in DRAW[s])) DRAW[s][n] = DRAW[s][b];
  if (!own) for (const T of [GLOWS, PUFF, SPIN]) for (const s of SLOTS) if (T[`${s}_0${b}`] && !T[`${s}_0${n}`]) T[`${s}_0${n}`] = T[`${s}_0${b}`];
  THEME[n] = THEME5[n]; ELEM[n] = ELEM5[n]; const q = KIND5[n]; ['armR', 'armL', 'body', 'head'].forEach((s, i) => { if (q[i]) KIND[`${s}_0${n}`] = q[i]; });
}
