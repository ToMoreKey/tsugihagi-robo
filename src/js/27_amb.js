// 環境音：場所ごとの、風・波・雨・工場などの音を、音楽のうしろで小さく流す。音のファイルは tools/se/make_amb.py が作る。
//   大きいので、要るときに1つだけ読む（一度読んだものは、電波がなくても鳴る）。読めないときは、鳴らさない
const AMBF = {};   // tools/build.py が入れる。名前: ファイル
const AMB = { bus: null, now: null, src: null, g: null, buf: {}, bad: {} }, AMB_AMP = .3, AMB_SEC = 20;
const AMB_OF = { 1: 'wind', 2: 'sea', 3: 'forest', 4: 'rain', 5: 'base', 6: 'under', 7: 'ice', 8: 'blizzard', 9: 'cave', 10: 'night', 11: 'cave', 12: 'cave', 13: 'forge', 14: 'crystal', 15: 'forge', 16: 'mill', 17: 'sky', 18: 'clock', 19: 'hum', 20: 'factory', 21: 'moon', 22: 'moon', 23: 'garden', 24: 'hum', 25: 'moon', c24: 'night', c25: 'rain', c26: 'cave', c27: 'cave', c28: 'forge', c29: 'forest', week: 'town', drill: 'forest' };
// いまの場所で流す音。戦闘と、その結果・道のりの画面では、戦った場所の音を続ける
let ambAt = null;
function ambWant() {
  if (screen === 'town') return 'town'; if (screen === 'battle' && B) return ambAt = DR ? 'drill' : scn(); if (screen === 'result') return ambAt; ambAt = null; return null;
}
function ambLoad(k) {
  if (AMB.buf[k] !== undefined || AMB.bad[k] || !AMBF[k] || location.protocol === 'file:') return; AMB.buf[k] = null; for (const q in AMB.buf) if (q !== k && q !== AMB.now) delete AMB.buf[q];
  fetch(AMBF[k]).then(r => { if (!r.ok) throw r.status; return r.arrayBuffer(); }).then(b => AC.decodeAudioData(b)).then(b => { if (k in AMB.buf) AMB.buf[k] = b; }).catch(() => { delete AMB.buf[k]; AMB.bad[k] = 1; setTimeout(() => { delete AMB.bad[k]; }, 30000); });
}
function ambStop(now) { const s = AMB.src, g = AMB.g; AMB.now = AMB.src = null; if (!s) return; g.gain.cancelScheduledValues(now); g.gain.setTargetAtTime(0, now, .25); s.stop(now + 1.6); s.onended = () => g.disconnect(); }
function ambTick(now) {
  const at = ambWant(), k = at && volOf('amb') ? AMB_OF[at] || (AMBF[at] ? at : null) : null; if (!AMB.bus) { AMB.bus = AC.createGain(); AMB.bus.connect(soundOut()); } AMB.bus.gain.setTargetAtTime(VOL[volOf('amb')] * AMB_AMP, now, .08);
  if (AMB.now !== k && AMB.now) ambStop(now); if (!k || AMB.now === k) return; ambLoad(k); const b = AMB.buf[k]; if (!b) return;
  const s = AMB.src = AC.createBufferSource(), g = AMB.g = AC.createGain(); AMB.now = k; s.buffer = b; s.loop = true; s.loopStart = .05; s.loopEnd = .05 + AMB_SEC; g.gain.setValueAtTime(0, now); g.gain.setTargetAtTime(1, now, .5); s.connect(g).connect(AMB.bus); s.start(now, .05 + Math.random() * (AMB_SEC - 1));
}
