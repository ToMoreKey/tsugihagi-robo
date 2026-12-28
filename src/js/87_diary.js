// 遊びの記録（TEST版だけ）。難しさを直すために、進み具合ごとの時間・負けた回数・使った部位を端末に残す。通信はせず、設定の「遊びの記録」から文字で書き出す
//   st[n] = クリアした数が n-1 のあいだの記録 { t:開いていた秒, f:戦っていた秒, go:出撃, win, lose:ボスに負け, die:エリアで力尽きた, a:{部位:回数}, g:そのときのロボLv }
const DIARY_KEY = 'tsugihagi-diary', DY = { d: null, k: 0, on: false };
function diaryLoad() { const e = { v: 1, from: dayKey(), drill: 0, first: 0, all: 0, st: {} }; try { const r = JSON.parse(localStorage.getItem(DIARY_KEY)); return r && r.v === 1 ? { ...e, ...r } : e; } catch (x) { return e; } }
function diarySave() { try { localStorage.setItem(DIARY_KEY, JSON.stringify(DY.d)); } catch (e) { /* 残せなくても遊べる */ } }
function diaryRow() { const n = Math.min(LAST_STAGE + 1, S.cleared + 1); return DY.d.st[n] || (DY.d.st[n] = { t: 0, f: 0, go: 0, win: 0, lose: 0, die: 0, a: {}, g: S.rl }); }
// 毎コマ。画面を見ていないあいだと、30秒さわっていないあいだは数えない
let diaryTouch = 0;
function diaryTick(raw) {
  if (!DY.on || document.hidden || raw > .5 || performance.now() - diaryTouch > 3e4) return; const d = DY.d; d.all += raw; if (DR) d.drill += raw; else if (S.start != null) { const r = diaryRow(); r.t += raw; if (screen === 'battle') r.f += raw; }
  if ((DY.k += raw) > 10) { DY.k = 0; diarySave(); }
}
function diaryFight(win) {
  if (!DY.on || DR || !B || lastRun.ride || lastRun.shade) return; const r = diaryRow(), boss = B.isBoss; r.go++; r.g = S.rl; if (boss) r[win ? 'win' : 'lose']++; else if (!win) r.die++;
  for (const [k, n] of [['armR', V.cnt.R], ['armL', V.cnt.L], ['head', V.cnt.skill], ['body', V.cnt.sp], ['guard', V.cnt.guard]]) if (n) r.a[k] = (r.a[k] || 0) + n; if (win && boss && !DY.d.first) DY.d.first = Math.round(DY.d.all); diarySave();
}
const dMin = s => (s / 60).toFixed(1);
function diaryText() {
  const d = DY.d, L = [`ツギハギロボ！ 遊びの記録（${d.from}から） ${$('devBadge').firstChild.textContent.trim()}`, `端末 ${innerWidth}×${innerHeight} 密度${(devicePixelRatio || 1).toFixed(1)}${window.TGApp ? ' アプリ' : ''}`, `合計${dMin(d.all)}分 練習場${dMin(d.drill)}分 最初のボスに勝つまで${d.first ? dMin(d.first) + '分' : 'まだ'}`, '挑戦中のステージ：時間（うち戦い） 出撃 勝 負 途中で力尽き ロボLv 右/左/頭/胴/守'];
  for (const n in d.st) { const r = d.st[n], a = k => r.a[k] || 0; L.push(`${+n > LAST_STAGE ? 'クリア後' : n}：${dMin(r.t)}分（${dMin(r.f)}） ${r.go} ${r.win} ${r.lose} ${r.die} Lv${r.g} ${a('armR')}/${a('armL')}/${a('head')}/${a('body')}/${a('guard')}`); }
  const p = Object.entries(PERF.tab).filter(q => q[1].n > 60).sort((x, y) => y[1].sum / y[1].n - x[1].sum / x[1].n).slice(0, 8); if (p.length) L.push('重い場面（1コマの平均ミリ秒）：' + p.map(([k, v]) => `${k} ${(v.sum / v.n).toFixed(1)}`).join('、')); return L.join('\n');
}
function openDiary() {
  modal('遊びの記録', d => { const t = el('textarea', 'lkin'); t.readOnly = true; t.rows = 9; t.value = diaryText(); t.id = 'diary-text'; const r = el('div', 'opts'), cp = button('コピー', async () => { try { await navigator.clipboard.writeText(t.value); toast('コピーした'); } catch (e) { t.focus(); t.select(); } }, 'go2'); cp.id = 'diary-copy'; let arm = 0; const del = button('記録を消す', () => { if (!arm) { arm = 1; del.textContent = 'もう一度押すと消えます'; return; } DY.d = null; try { localStorage.removeItem(DIARY_KEY); } catch (e) { /* 使えない環境 */ } DY.d = diaryLoad(); openDiary(); }); r.append(cp, del); d.append(el('p', '', 'この端末の中だけに残る。どこにも送らない。難しさを直すために、文字をコピーして、作った人に送ってください。'), t, r); });
}
function diaryRows(d) { if (!DY.on) return; const b = button('遊びの記録を見る', openDiary); b.id = 'diary-open'; const r = el('div', 'opts'); r.append(b); d.append(el('h3', '', 'テスト用'), r); }
if ($('devBadge')) { DY.on = true; DY.d = diaryLoad(); addEventListener('pointerdown', () => { diaryTouch = performance.now(); }, true); document.addEventListener('visibilitychange', () => { if (document.hidden) diarySave(); }); }
