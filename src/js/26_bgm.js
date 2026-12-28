// BGM。BGMF にある曲は音声ファイル（tools/bgm/make_bgm.py が作る）、ない曲と、まだ読みこめていない曲は、WebAudioで合成する
// 曲名: [ファイル, くり返しの頭（秒）, くり返しの終わり（秒）]。tools/build.py が assets/bgm.json の中身を入れる
const BGMF = {};
// 1曲＝8小節のくり返し。lead は1小節8文字（8分音符）で、0〜9とa〜dが音階の何番目か、-は伸ばす、.は休み
const SCALES = { maj: [0, 2, 4, 5, 7, 9, 11], min: [0, 2, 3, 5, 7, 8, 10], dor: [0, 2, 3, 5, 7, 9, 10] };
const SONGS = {
  garage: { bpm: 92, root: 60, scale: 'maj', chords: '05340514', lead: ['4-24--5-', '7-5-4-2-', '5--4 5-7'.replace(' ', '.'), '8---.4-.', '9-87--5-', '7-5-4-7-', '8-6-5-3-', '4-----..'], wave: 'triangle', drum: 1, bass: 'slow', swing: .16 },
  s1: { bpm: 124, root: 62, scale: 'maj', chords: '00340054', lead: ['4.45-4.2', '4---7-4-', '5.57-5.3', '4---8-6-', '7.78-7.4', '9-7-4---', '9.97-5.7', '8---4-6-'], wave: 'square', drum: 2, bass: 'run' },
  s2: { bpm: 112, root: 57, scale: 'dor', chords: '03036340', lead: ['7--6-4--', '5---3---', '7--8-9--', 'a---7---', '8--6-8--', '7--5-3--', '4--5-6--', '7-----4-'], wave: 'triangle', drum: 2, bass: 'run', swing: .1 },
  s3: { bpm: 132, root: 60, scale: 'dor', chords: '00330046', lead: ['4.7.4.2.', '4-7-8---', '5.7.5.3.', '5-7-a---', '9.7.4.7.', '9-8-7-4-', '8.6.4.6.', '8-6-5-6-'], wave: 'square', drum: 2, bass: 'hop' },
  s4: { bpm: 126, root: 62, scale: 'min', chords: '05620536', lead: ['7---9-8-', '7-5-9---', '8---6-4-', '6-4-2---', '4---7-9-', 'a-9-7-5-', '7---5-3-', '6-8-6---'], wave: 'sawtooth', drum: 2, bass: 'run' },
  s5: { bpm: 138, root: 65, scale: 'maj', chords: '04530413', lead: ['4-7-9---', '8-7-6-4-', '7-9-a-9-', '7-5-7---', '9-b-9-7-', '8-a-8-6-', '8--7-5--', '5-7-8-7-'], wave: 'square', drum: 2, bass: 'run' },
  s6: { bpm: 108, root: 55, scale: 'dor', chords: '03046340', lead: ['4---7---', '6-5-4---', '8---7-5-', '4-------', '7---a-9-', '8-6-5---', '6-5-3-5-', '4---2---'], wave: 'triangle', drum: 2, bass: 'run' },
  s7: { bpm: 104, root: 59, scale: 'dor', chords: '03063034', lead: ['7---4---', '8-7-5---', '9---7-5-', '6---4---', '7-9-b---', 'a-9-7-5-', '6-7-8-6-', '7-------'], wave: 'triangle', drum: 2, bass: 'run', swing: .08 },
  s8: { bpm: 140, root: 62, scale: 'min', chords: '05630546', lead: ['7.7-9.7.', '5-7-9---', '8.8-a.8.', '7-6-5---', '7.9-b.9.', 'c-b-9---', '8-7-8-a-', '9-8-6---'], wave: 'square', drum: 2, bass: 'run' },
  s9: { bpm: 116, root: 64, scale: 'dor', chords: '04306430', lead: ['b.9.7.4.', '8-b-8---', 'a.7.5.3.', '7-9-7---', 'd.b.a.8.', 'b-8-6---', '7.a.9.7.', '7---4---'], wave: 'triangle', drum: 2, bass: 'hop' },
  s10: { bpm: 96, root: 61, scale: 'maj', chords: '03514350', lead: ['4---9---', '8-7-5---', '9---6-4-', '5-------', '8---b---', 'a-9-7---', '9-8-6-5-', '7-------'], wave: 'triangle', drum: 1, bass: 'run' },
  s11: { bpm: 144, root: 57, scale: 'min', chords: '00430064', lead: ['4.4.7.4.', '9-7-4---', '6.6.8.6.', '5-7-5---', '7.7.9.7.', 'b-9-7---', '8.6.a.8.', '6-8-9-6-'], wave: 'square', drum: 2, bass: 'hop' },
  s12: { bpm: 110, root: 58, scale: 'dor', chords: '03036434', lead: ['4..6..7.', '8-7-5---', '7..6..4.', '3-5-7---', '9..8..7.', 'a-8-6---', '5..7..8.', '6---4---'], wave: 'triangle', drum: 2, bass: 'hop', swing: .2 },
  s13: { bpm: 134, root: 55, scale: 'min', chords: '05460564', lead: ['7-7-6-7-', '9---5---', '8-8-7-8-', '6-8-a---', '7-9-b-9-', 'c---9-7-', 'a-8-6-8-', '8-6-4---'], wave: 'sawtooth', drum: 2, bass: 'run' },
  s14: { bpm: 122, root: 66, scale: 'maj', chords: '05340534', lead: ['9.7.4.7.', 'c-9-7---', 'a.7.5.7.', 'b-8-6---', 'b.9.7.9.', 'e-c-9---', 'c.a.7.5.', '8-9-b---'], wave: 'triangle', drum: 2, bass: 'run' },
  s15: { bpm: 100, root: 53, scale: 'dor', chords: '00336644', lead: ['4---7---', '9---7-4-', 'a---7---', '5-7-5-3-', 'b---9---', 'd-b-9-8-', '8---b---', '8-6-4---'], wave: 'sawtooth', drum: 2, bass: 'drive' },
  s16: { bpm: 128, root: 67, scale: 'maj', chords: '04350434', lead: ['4-5-7-9-', '8---6-4-', '7-6-5-3-', '5---7---', '9-b-9-7-', '8-6-8-b-', 'a-9-7-5-', '8---9-b-'], wave: 'square', drum: 2, bass: 'run' },
  s17: { bpm: 150, root: 65, scale: 'maj', chords: '04040354', lead: ['4.6.7.9.', '8.6.4.6.', '7.9.b.9.', 'b-8-4---', '9.7.9.b.', 'a.8.6.8.', 'c-9-7-5-', '8-9-b---'], wave: 'square', drum: 2, bass: 'hop', swing: .12 },
  s18: { bpm: 120, root: 60, scale: 'min', chords: '05230463', lead: ['7.9.7.9.', 'c-9-7---', '6.9.6.9.', '7-5-3---', '7.b.7.b.', 'b-8-6---', 'a-8-6-8-', '7-5-7---'], wave: 'square', drum: 2, bass: 'hop' },
  s19: { bpm: 132, root: 62, scale: 'maj', chords: '03540354', lead: ['7---b---', 'a-9-7-5-', '9---c---', 'b-a-8---', 'd---b-9-', 'c-a-7-9-', '8-9-b-c-', 'b-------'], wave: 'sawtooth', drum: 2, bass: 'run' },
  s20: { bpm: 118, root: 60, scale: 'maj', chords: '04530534', lead: ['4-24--5-', '6---8---', '7-5-4-2-', '5---7---', '9-87--5-', 'c---9---', '8-6-5-3-', '8---b---'], wave: 'triangle', drum: 2, bass: 'run' },
  s21: { bpm: 100, root: 64, scale: 'maj', chords: '03540334', lead: ['4---9---', '8---b---', 'a---7-9-', '8-------', 'b---d---', 'c-b-9---', 'a---8-b-', '9-------'], wave: 'triangle', drum: 1, bass: 'run' },
  s22: { bpm: 136, root: 58, scale: 'dor', chords: '00330464', lead: ['4.7.4.8.', '7-6-4---', '5.8.5.9.', '8-7-5---', 'b.9.7.9.', 'a-8-6---', '6.8.6.b.', 'a-8-6-7-'], wave: 'square', drum: 2, bass: 'hop' },
  s23: { bpm: 104, root: 65, scale: 'maj', chords: '05340514', lead: ['7-9-b---', '9-7-9---', '8---a-9-', '7---4---', '7-9-b-c-', 'd---9---', 'a-9-8-6-', '7-------'], wave: 'triangle', drum: 1, bass: 'run', swing: .12 },
  s24: { bpm: 130, root: 60, scale: 'min', chords: '05620564', lead: ['4-7-b---', 'a-9-7-9-', '9-c-e---', 'd-c-b---', '7-9-b-d-', 'c-9-7---', '6-9-d-c-', 'b---8---'], wave: 'sawtooth', drum: 2, bass: 'run' },
  s25: { bpm: 92, root: 62, scale: 'min', chords: '05340536', lead: ['b.9.b.9.', 'b-9-7---', 'a.8.a.8.', 'a-8-6---', 'b.9.b.9.', 'd-b-9---', 'a-8-6-8-', '9-------'], wave: 'triangle', drum: 1, bass: 'slow' },
  moon1: { bpm: 126, root: 62, scale: 'min', chords: '05340536', lead: ['b.9.b.9.', 'b-9-7---', 'a.8.a.8.', 'a-8-6---', 'b.9.b.9.', 'd-b-9---', 'a-8-6-8-', '9-------'], wave: 'triangle', drum: 2, bass: 'run' },
  moon2: { bpm: 170, root: 62, scale: 'min', chords: '05360546', lead: ['b.9.b.d.', 'b-9-7-9-', 'c.a.c.e.', 'd-a-8-a-', 'b.d.e.d.', 'e-d-b-9-', 'c-a-8-a-', 'b-9-8-9-'], wave: 'sawtooth', drum: 3, bass: 'drive' },
  final: { bpm: 172, root: 60, scale: 'min', chords: '05630564', lead: ['b-9-b-d-', 'c---9-7-', 'd-b-9-8-', 'a---7---', 'e-d-b-9-', 'c-e-c-9-', 'd---b-d-', 'b-8-9-b-'], wave: 'sawtooth', drum: 3, bass: 'drive' },
  boss: { bpm: 152, root: 57, scale: 'min', chords: '00560034', lead: ['7.7.9.7.', '4-6-7---', '9.9.7.5.', '8-6-8---', '7.7.b.9.', 'a-9-7-4-', '5.7.a.7.', '8-7-6-4-'], wave: 'sawtooth', drum: 3, bass: 'drive' },
  boss2: { bpm: 144, root: 62, scale: 'dor', chords: '00330664', lead: ['7-7.9-7.', 'b-9-7-4-', '8-8.a-8.', 'c-a-8-6-', 'd-b-9-b-', 'a-9-8-6-', '6.6.8.a.', '8-6-5-4-'], wave: 'triangle', drum: 3, bass: 'drive' },
  boss3: { bpm: 148, root: 55, scale: 'min', chords: '00440563', lead: ['4.4.4-7.', '9-8-7---', '8.8.8-b.', 'a-9-8---', '7-9-b-e-', 'd-c-b-9-', 'a.8.6.8.', 'a-b-c-b-'], wave: 'sawtooth', drum: 3, bass: 'drive' },
  boss4: { bpm: 158, root: 64, scale: 'maj', chords: '05430534', lead: ['b-9-7-9-', 'c---b-9-', '8-a-c-a-', 'b---9-7-', 'b-d-b-9-', 'c-e-c-a-', '9-b-9-7-', '8-9-a-b-'], wave: 'square', drum: 3, bass: 'drive' },
  boss5: { bpm: 140, root: 63, scale: 'min', chords: '05340643', lead: ['b---9-b-', 'c-b-9-7-', '9---7-9-', 'a-9-7-4-', 'e---d-b-', 'c-b-c-9-', 'd---c-a-', 'b-a-8---'], wave: 'triangle', drum: 3, bass: 'drive' },
  last: { bpm: 164, root: 59, scale: 'min', chords: '05360536', lead: ['b---9-7-', '9-a-9-5-', '7---a-9-', '8-6-8-a-', 'b-9-b-d-', 'c---9-7-', 'a-c-a-7-', 'd---a-8-'], wave: 'sawtooth', drum: 3, bass: 'drive' },
  end: { bpm: 80, root: 60, scale: 'maj', chords: '04532013', lead: ['4---2-4-', '6---4---', '7---5-7-', '5---3---', '4-6-9---', '9-8-7-4-', '8---5-8-', '7-5-3-5-'], wave: 'triangle', drum: 0, bass: 'slow' },
};
const BGM = { want: null, now: null, step: 0, next: 0, bus: null, low: null, buf: null, vol: null, hot: 0, src: null, amp: null, at: 0, seen: 0, wait: 0, pos: {}, raw: {}, dec: {}, bad: {}, hush: 0 };
const degMidi = (s, d) => { const sc = SCALES[s.scale], n = sc.length; return s.root + sc[(d % n + n) % n] + 12 * Math.floor(d / n); };
const hz = m => 440 * 2 ** ((m - 69) / 12);
function bgm(name) { BGM.want = name; }
// ボスの前の静けさ：音楽を sec 秒だけ休ませてから、次の曲を始める。環境音は続く
function bgmHush(sec) { if (AC) BGM.hush = AC.currentTime + sec; }
function bgmSetup(ctx) {
  BGM.bus = ctx.createGain(); BGM.bus.gain.value = 0; BGM.low = ctx.createBiquadFilter(); BGM.low.type = 'lowpass'; BGM.low.frequency.value = 9000; BGM.vol = ctx.createGain(); BGM.vol.gain.value = VOL[volOf('bgm')]; BGM.bus.connect(BGM.low).connect(BGM.vol).connect(soundOut());
  const n = ctx.sampleRate * .3 | 0; BGM.buf = ctx.createBuffer(1, n, ctx.sampleRate); const d = BGM.buf.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
}
function voice(ctx, t, f, len, wave, vol, cut = 0) {
  const o = ctx.createOscillator(), g = ctx.createGain(); o.type = wave; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .012); g.gain.setTargetAtTime(vol * .55, t + .02, .12); g.gain.setTargetAtTime(0, t + len * .86, .035);
  if (cut) { const q = ctx.createBiquadFilter(); q.type = 'lowpass'; q.frequency.value = cut; o.connect(q).connect(g); } else o.connect(g); g.connect(BGM.bus); o.start(t); o.stop(t + len + .2);
}
function drum(ctx, t, kind) {
  const g = ctx.createGain(); g.connect(BGM.bus);
  if (kind === 'k') { const o = ctx.createOscillator(); o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(42, t + .1); g.gain.setValueAtTime(.5, t); g.gain.exponentialRampToValueAtTime(.001, t + .16); o.connect(g); o.start(t); o.stop(t + .18); return; }
  const s = ctx.createBufferSource(), q = ctx.createBiquadFilter(), len = kind === 's' ? .13 : .035; s.buffer = BGM.buf; q.type = kind === 's' ? 'bandpass' : 'highpass'; q.frequency.value = kind === 's' ? 1900 : 7500; g.gain.setValueAtTime(kind === 's' ? .3 : .09, t); g.gain.exponentialRampToValueAtTime(.001, t + len); s.connect(q).connect(g); s.start(t); s.stop(t + len + .02);
}
// 8分音符1つぶんを予約する
function bgmStep(ctx, s, i, t) {
  const e = 30 / s.bpm, bar = i >> 3 & 7, k = i & 7, c = +s.chords[bar], tt = t + (k % 2 ? e * (s.swing || 0) : 0), line = s.lead[bar], ch = line[k];
  // 4周で1まとまり：1 そのまま、2 こだま付き、3 メロディを休んで分散和音、4 高い音を重ねる
  const lap = i >> 6 & 3, loud = s.drum === 3 ? 1.35 : 1;
  if (lap === 2) voice(ctx, tt, hz(degMidi(s, c + [0, 2, 4, 7, 4, 2, 4, 2][k]) + 12), e * .9, 'triangle', .13 * loud);
  else if (ch !== '-' && ch !== '.') { let len = 1; while (k + len < 8 && line[k + len] === '-') len++; const f = hz(degMidi(s, parseInt(ch, 16)) + 12), v = s.wave === 'triangle' ? .2 : (s.wave === 'square' ? .085 : .08) * loud; voice(ctx, tt, f, e * len, s.wave, v, s.wave === 'triangle' ? 0 : 3200); if (lap === 1) voice(ctx, tt + e * .75, f, e * len * .7, 'triangle', v * .3); if (lap === 3) voice(ctx, tt, f * 2, e * len * .8, 'sine', v * .35); }
  if (k === 0 || (s.bass !== 'slow' && k === 4)) for (const d of [0, 2, 4]) voice(ctx, tt, hz(degMidi(s, c + d)), e * (s.bass === 'slow' ? 7.4 : 3.4), 'triangle', .055); // 和音
  if (s.drum < 2 && k % 2 === 0) voice(ctx, tt, hz(degMidi(s, c + [0, 2, 4, 2][k / 2]) + 12), e * 1.6, 'sine', .05);
  // ボスが弱るほど、楽器がふえる。1（残り半分）細かくきざむ高い音　2（残り30%。怒り）低い音の連打と、メロディの厚み　3（残り12%）鐘と、細かい太鼓
  const heat = BGM.hot; if (heat >= 2) { voice(ctx, tt, hz(degMidi(s, c) - 12), e * .5, 'sawtooth', .07, 900); if (ch !== '-' && ch !== '.' && lap !== 2) voice(ctx, tt, hz(degMidi(s, parseInt(ch, 16))), e * 1.2, 'triangle', .11); }
  if (heat >= 3) { if (k === 0) voice(ctx, tt, hz(degMidi(s, c + 7) + 12), e * 5, 'sine', .1); drum(ctx, tt + e / 2, 'h'); if (k === 3 || k === 7) drum(ctx, tt, 's'); }
  if (heat) voice(ctx, tt, hz(degMidi(s, c + [7, 4, 9, 4, 7, 4, 11, 9][k]) + 12), e * .55, 'square', .034, 2600);
  const b = { slow: [0, , , , 4, , , ,], run: [0, , 0, , 4, , 2, ,], hop: [0, , , 0, , , 4, ,], drive: [0, 0, 7, 0, 0, 0, 7, 4] }[s.bass][k]; if (b != null) voice(ctx, tt, hz(degMidi(s, c + b) - 24), e * (s.bass === 'slow' ? 3.4 : s.bass === 'drive' ? .85 : 1.6), s.bass === 'drive' ? 'sawtooth' : 'triangle', s.bass === 'drive' ? .15 : .26, s.bass === 'drive' ? 620 : 0);
  if (s.drum && (k === 0 || (s.drum === 3 && k % 4 === 0) || (s.drum >= 2 && (k === 4 || (bar % 2 && k === 7))))) if (!(s.drum === 2 && k === 4)) drum(ctx, tt, 'k');
  if (s.drum >= 2 && (k === 2 || k === 6)) drum(ctx, tt, 's'); if (s.drum === 1 && k === 4) drum(ctx, tt, 's'); if (s.drum >= 2 ? true : s.drum && k % 2) drum(ctx, tt, 'h');
  return e;
}
// ---- 音声ファイルの曲
const BGM_AMP = .9, BGM_KEEP = 2, bgmFile = n => location.protocol !== 'file:' && BGMF[n] && !BGM.bad[n] ? BGMF[n] : null;
// 中身を取ってくる（まだ音にはしない）。先に取っておくときにも使う
function bgmRaw(n) { const f = bgmFile(n); if (!f || BGM.raw[n] || BGM.dec[n]) return; BGM.raw[n] = fetch(f[0]).then(r => { if (!r.ok) throw r.status; return r.arrayBuffer(); }); BGM.raw[n].catch(() => { delete BGM.raw[n]; BGM.bad[n] = 1; setTimeout(() => { delete BGM.bad[n]; }, 30000); }); }   // 電波がないときは、30秒おいてもう一度
// 音にする。1曲で20MBほど使うので、2曲ぶんだけ残す
function bgmLoad(n) {
  if (BGM.dec[n]) return; bgmRaw(n); if (!BGM.raw[n]) return; const d = BGM.dec[n] = { buf: null, t: performance.now() };
  BGM.raw[n].then(b => AC.decodeAudioData(b)).then(b => { d.buf = b; const ks = Object.keys(BGM.dec).filter(k => k !== BGM.now && k !== BGM.want && k !== n).sort((x, y) => BGM.dec[y].t - BGM.dec[x].t); for (const k of ks.slice(BGM_KEEP - 1)) delete BGM.dec[k]; }).catch(() => { delete BGM.dec[n]; BGM.bad[n] = 1; }).finally(() => { delete BGM.raw[n]; });
}
const bgmResume = n => /^(garage|town|gacha|s\d+)$/.test(n);   // もどってきたときに、続きから鳴らす曲
function bgmPlay(n, now) {
  const [, a, b] = BGMF[n], d = BGM.dec[n], s = BGM.src = AC.createBufferSource(); d.t = performance.now(); BGM.amp = AC.createGain(); BGM.amp.gain.value = BGM_AMP; s.buffer = d.buf; s.loop = true; s.loopStart = a; s.loopEnd = b;
  BGM.at = bgmResume(n) && BGM.pos[n] || 0; BGM.seen = now; s.connect(BGM.amp).connect(BGM.bus); s.start(now + .03, BGM.at);
}
function bgmStop() { const s = BGM.src; if (!s) return; BGM.pos[BGM.now] = BGM.at; BGM.src = null; s.stop(); s.disconnect(); }
// ---- ボスに勝ったときの曲。章ごとに1つ。音量は効果音に合わせる。鳴っているあいだは音楽を休ませ、終わったら、または次の画面へ進んだら、音楽にもどす
const WINF = {};   // tools/build.py が入れる。章の番号: ファイル
const WT = { buf: {}, src: null, g: null, end: 0 }, WIN_AMP = .6;
function winLoad(ch) { if (!AC || !WINF[ch] || WT.buf[ch] !== undefined || location.protocol === 'file:') return; WT.buf[ch] = null; fetch(WINF[ch]).then(r => { if (!r.ok) throw r.status; return r.arrayBuffer(); }).then(b => AC.decodeAudioData(b)).then(b => { WT.buf[ch] = b; }).catch(() => { setTimeout(() => { delete WT.buf[ch]; }, 30000); }); }
// 鳴らせたら true。読めていないときは、合成の短い曲にまかせる
function winPlay(ch) {
  const b = WT.buf[ch]; if (!b || !seOn()) return false; winStop(); soundOut(); SB.bus.gain.value = VOL[volOf('se')]; const s = WT.src = AC.createBufferSource(), g = WT.g = AC.createGain(); s.buffer = b; g.gain.value = WIN_AMP; s.connect(g).connect(SB.bus);
  s.onended = () => { g.disconnect(); if (WT.src === s) WT.src = null; }; s.start(); WT.end = AC.currentTime + b.duration; return true;
}
function winStop() { const s = WT.src; if (!s) return; WT.src = null; WT.g.gain.setTargetAtTime(0, AC.currentTime, .08); s.stop(AC.currentTime + .5); }
const winOver = () => !(screen === 'result' || (screen === 'battle' && B && B.state === 'win'));   // 勝った場面を離れたか
function bgmTick() {
  if (!AC && screen === 'title' && performance.now() > 5000 && volOf('bgm')) bgmRaw('garage');   // タイトルのあいだに、ホームの曲を取っておく
  if (!AC || AC.state !== 'running') return; if (!BGM.bus) bgmSetup(AC); const now = AC.currentTime; if (B && B.isBoss && screen === 'battle' && !DR) winLoad(chapterOf(B.stage)); if (WT.src && winOver()) winStop(); const next = volOf('bgm') ? BGM.want : null, want = (WT.src && now < WT.end - .4) || now < BGM.hush ? null : next; ambTick(now); BGM.vol.gain.setTargetAtTime(VOL[volOf('bgm')], now, .05); { const f = screen === 'battle' && B && B.isBoss && B.foes[0], r = f ? f.hp.body / f.max.body : 1; BGM.hot = r <= 0 ? 0 : r <= .12 ? 3 : r <= RAGE_AT ? 2 : r <= .5 ? 1 : 0; }
  if (next && bgmFile(next)) bgmLoad(next); const d = want && BGM.dec[want], ready = !!(d && d.buf);
  // 曲が変わったとき、または、合成の曲を鳴らしているあいだに音声ファイルがそろったとき
  if (BGM.now !== want || (want && ready && !BGM.src && !BGM.wait)) {
    BGM.bus.gain.cancelScheduledValues(now); BGM.bus.gain.setTargetAtTime(0, now, .12); if (!BGM.fade) BGM.fade = now + .45;
    if (now >= BGM.fade || !BGM.now) { BGM.fade = 0; bgmStop(); BGM.now = want; BGM.step = 0; BGM.next = now + .08; BGM.wait = want && bgmFile(want) ? now + 2.5 : 0; if (want) { BGM.bus.gain.cancelScheduledValues(now); BGM.bus.gain.setTargetAtTime(.5, now, .1); } }
  } else if (BGM.fade) { BGM.fade = 0; BGM.bus.gain.cancelScheduledValues(now); BGM.bus.gain.setTargetAtTime(.5, now, .1); }   // 消えきる前に、元の曲へもどった
  BGM.low.frequency.setTargetAtTime(BGM.src ? 20000 : 9000, now, .05);   // 合成の曲だけ、高い音を少しやわらげる。行動を選んでいる間も、曲はそのまま流す
  if (!BGM.now || BGM.fade) return;
  if (BGM.wait) { if (ready) { BGM.wait = 0; bgmPlay(want, now); } else if (now < BGM.wait && bgmFile(want)) return; else { BGM.wait = 0; BGM.next = now + .05; } }   // 2.5秒待ってもそろわなければ、先に合成の曲を鳴らす
  if (BGM.src) {
    // ボスが弱ると、曲が少し速くなる（残り30%で4%、12%で8%）
    const [, a, b] = BGMF[BGM.now], p = BGM.src.playbackRate; BGM.at += (now - BGM.seen) * p.value; BGM.seen = now; if (BGM.at >= b) BGM.at -= b - a; p.setTargetAtTime([1, 1, 1.04, 1.08][BGM.hot], now, .4);
    if (B && screen === 'battle' && lastRun && !lastRun.tower && !DR) { bgmRaw(stageSong('boss')); if (BGM.now === 'moon1') bgmRaw('moon2'); } return;   // ボスの曲を、道中で取っておく
  }
  const s = SONGS[BGM.now] || SONGS.garage; if (BGM.next < now - .3) BGM.next = now + .05; while (BGM.next < now + .35) BGM.next += bgmStep(AC, s, BGM.step++, BGM.next);
}
setInterval(bgmTick, 90);
document.addEventListener('visibilitychange', () => { if (AC) document.hidden ? AC.suspend().catch(() => {}) : AC.resume().catch(() => {}); });
