// 速さ。重いときだけ絵の細かさを自動で下げ、戦闘中に作る絵を前もって用意する。TEST版では、コマ数と記録も出す
// ---- 戦闘の画面が重いとき（毎秒45コマを切る状態が続くとき）、絵の細かさを1段ずつ下げる。上げるのは、次に開いたとき
const FINE = { k: 1, a: [], low: 0 }, FINE_MIN = .55;
function fineTick(raw) {
  if (screen !== 'battle' || !B || document.hidden || !$('modal').hidden || raw >= .05) return; FINE.a.push(raw); if (FINE.a.length < 60) return;
  const m = FINE.a.sort((a, b) => a - b)[30]; FINE.a = []; FINE.low = m > 1 / 45 ? FINE.low + 1 : 0; if (FINE.low < 2 || FINE.k <= FINE_MIN) return;
  FINE.low = 0; FINE.k = Math.max(FINE_MIN, FINE.k * .82); ctx = fitCanvas($('cv'), W, H);
}
// ---- 傷の付いた絵は作るのに時間がかかる。いまの絵を作ったときに予約し、歩いている間や時間が止まっている間に、1コマに1枚ずつ作る
const WARM = [];
function warmLater(id, col) {
  if (screen !== 'battle' || S.opt.light || WARM.length > 60) return; if (/^head_\d+$/.test(id)) for (const k of [1, 0]) { const v = faceId(id, k); if (v !== id && !TINTED.has(v + col)) WARM.push([v, col]); }   // 痛がる顔も、先に作っておく
  const [mid, lk] = col.split('^'), [base, dm] = mid.split('~'), lv = +dm || 0; if (lv > 1) return; const next = `${base}~${lv + 1}${lk ? '^' + lk : ''}`; if (!TINTED.has(id + next)) WARM.push([id, next]);
}
function warmTick() { if (!WARM.length) return; if (screen !== 'battle' || !B) { WARM.length = 0; return; } if (V.walk > 0 || V.hold > 0 || B.state === 'command') { const [id, col] = WARM.shift(); if (IMG[id]) tinted(id, col); } }
// ---- TEST版だけ：上の印にコマ数を出し、場面ごとの速さをためる
const PERF = { on: null, n: 0, t: 0, worst: 0, tab: {} };
function perfTick(raw0) {
  if (PERF.on == null) PERF.on = !!$('devBadge'); if (!PERF.on || document.hidden || raw0 > .5) return; const ms = raw0 * 1000, key = screen === 'battle' && B ? `戦い ${scn()}${B.isBoss ? ' ボス' : ''}` : { home: 'ホーム', garage: 'ガレージ', stage: 'ステージ', town: '街', gacha: 'ガチャ', special: 'スペシャル', result: '結果', title: 'タイトル', talk: '会話' }[screen];
  if (key && $('modal').hidden) { const q = PERF.tab[key] = PERF.tab[key] || { n: 0, sum: 0, slow: 0, max: 0 }; q.n++; q.sum += ms; if (ms > 34) q.slow++; if (ms > q.max) q.max = ms; }
  PERF.n++; PERF.t += ms; PERF.worst = Math.max(PERF.worst, ms); if (PERF.t < 1000) return;
  let e = $('devFps'); if (!e) { e = el('span'); e.id = 'devFps'; $('devBadge').append(e); } e.textContent = `　${Math.round(PERF.n * 1000 / PERF.t)}コマ 最長${Math.round(PERF.worst)}ms${FINE.k < 1 ? ` 細かさ${Math.round(FINE.k * 100)}%` : ''}`; PERF.n = PERF.t = PERF.worst = 0;
}
// 設定のいちばん下（TEST版だけ）。遅い場面から順にならべる
function perfRows(d) {
  if (!$('devBadge')) return; const a = Object.entries(PERF.tab).filter(q => q[1].n > 60).sort((x, y) => y[1].sum / y[1].n - x[1].sum / x[1].n), t = el('table', 'odds'), row = (tag, ...c) => { const r = el('tr'); for (const q of c) r.append(el(tag, '', q)); t.append(r); };
  d.append(el('h3', '', 'テスト用：場面ごとの速さ')); if (!a.length) { d.append(el('p', 'sub', 'しばらく遊ぶと、ここに出る。')); return; }
  row('th', '場面', 'コマ/秒', 'おそいコマ', '最長'); for (const [k, q] of a) row('td', k, String(Math.round(1000 * q.n / q.sum)), `${(q.slow / q.n * 100).toFixed(1)}%`, `${Math.round(q.max)}ms`);
  d.append(t, el('p', 'sub', `画面 ${innerWidth}×${innerHeight}・密度 ${(window.devicePixelRatio || 1).toFixed(2)}・絵の細かさ ${Math.round(FINE.k * 100)}%。重いときは、この表の写真を送ってください。`));
}
