// ホーム。ロボを大きく見せて、出撃・ガレージ・街・塔・図鑑への入口をまとめる
let hbot = null, hport = null;
const SAY = 116;   // 縦画面で、ロボの足もとに空ける高さ。ルルのセリフの枠が、真横に入る
const lvLine = box => { box.innerHTML = ''; const i = el('i'), u = el('u'); u.style.width = (S.rl >= LEVEL.max ? 100 : S.xp / LEVEL.need * 100) + '%'; i.append(u); box.append(el('span', '', `${roboName(S)} Lv${S.rl}`), i); };
const putScrews = () => document.querySelectorAll('.nj').forEach(e => { e.textContent = `ネジ ${S.screws.toLocaleString()}`; });
// 背景の絵を、枠いっぱいに切りぬいて描く。絵がまだ無いときは、うすい色だけ
function thumbBg(cv, w, h, st, al = 1) { const c = fitCanvas(cv, w, h), im = IMG['bg_' + st]; if (!im) { c.fillStyle = '#2c4a58'; c.fillRect(0, 0, w, h); return; } const k = Math.max(w / im.width, h / im.height); c.globalAlpha = al; c.drawImage(im, 0, (h - im.height * k) * .6, im.width * k, im.height * k); }
// 建物の絵を、枠におさめて描く
function thumbBld(cv, w, h, id) { const c = fitCanvas(cv, w, h), im = IMG[`bld_${id}_2`]; if (im) { const k = Math.min(w / im.width, h / im.height); c.drawImage(im, (w - im.width * k) / 2, h - im.height * k, im.width * k, im.height * k); } else { c.translate(w / 2, h - 2); c.scale(.5, .5); TOWN_ART[id](c, 2); } }
const BOOK_ICON = '<svg width="58" height="54" viewBox="0 0 58 54" aria-hidden="true"><g stroke="#16212b" stroke-width="4" stroke-linejoin="round"><path d="M7 10q11-6 22 2v36q-11-8-22-2z" fill="#3f93cf"/><path d="M51 10q-11-6-22 2v36q11-8 22-2z" fill="#2f7fb8"/><path d="M12 9q9-4 17 3v31q-8-6-17-3zM46 9q-9-4-17 3v31q8-6 17-3z" fill="#fff3d6"/></g><circle cx="20.500" cy="25" r="4.500" fill="#d8431f"/><path d="M35 21h7M35 28h7" stroke="#8fa0aa" stroke-width="3" stroke-linecap="round"/></svg>';
function openHome() {
  if (S.start == null) { openStart(); return; } if (drillDue(S)) { openDrill(); return; } if (talkNew('hello')) { S.talk.more = S.talk.more2 = 1; talkOnce('hello', 1, openHome); return; } if (S.cleared && talkNew('more')) { talkOnce('more', 1, openHome); return; } if (S.cleared < CHAPTER1) S.talk.more2 = 1; else if (talkNew('more2')) { talkOnce('more2', 1, openHome); return; }
  ROBO.lv = S.rl; B = null; bgm('garage'); show('home'); drawHome(); guideHome(); achNews(); if (S.refund != null) openNews(); else if (S.reborn) openReborn(); else if (homeGift()) return; else if (drillNews()) openDrillNews(); else if (expDue()) openExpAsk();
}
function drawHome() {
  const its = wornAll(), slim = W < 840, rw = tall ? W - 24 : slim ? 374 : 416, bw = tall ? W : W - rw - 20, bh = tall ? H - 306 : H, on = S.trip && S.trip.a ? S.trip : null, st = on ? on.st : Math.min(LAST_STAGE, S.cleared + 1), d = stageDef(st, on && on.hard), done = S.cleared >= LAST_STAGE;
  hbot = { c: fitCanvas($('hcv'), bw, bh), w: bw, h: bh, x: tall ? bw / 2 + 36 : bw / 2 + 22, y: tall ? bh - SAY : 296, s: tall ? Math.min(2.1, (bh - 56 - SAY) / 162) : slim ? 1.46 : 1.6, ser: seriesOf(), gold: goldOf(its), tint: tintsOf(its), kai: kaiSet(its) };
  thumbBg($('gbg'), rw, 176, st, .8); $('gbg').style.left = 0; hport = { c: fitCanvas($('gport'), 180, 176), w: 180, h: 176, x: 92, y: 170, s: 1.02, ser: serAll(bossSer(st)), flip: true, tint: on && on.hard ? HARD_TINT : null };
  putHomeLulu(hbot); lvLine($('hlv')); $('htitle').textContent = S.title && ACHS[S.title] ? `「${ACHS[S.title].title}」` : ''; $('home').classList.toggle('ttl', !!S.title); putScrews(); putDaily(); const t = $('gtext'); t.innerHTML = ''; t.append(el('span', '', on ? `とちゅう　ステージ${st}・${on.a >= areasOf(st) ? 'ボスの手前' : `エリア${on.a + 1}`}` : done ? `ステージ${st}　全部クリア！` : `つぎの目標　ステージ${st}`), el('b', '', STAGES[st].name), `ボス ${d.boss.name}${lvAim(st, false) > S.rl ? `・目安 Lv${Math.max(1, lvAim(st, false) - 2)}` : ''}`);
  const fresh = S.items.filter(x => x.w).length, owed = KEYS.some(k => picksOwed(S, k) > 0), tw = townOpen(S), ex = extraOpen(S), run = S.run && S.run.b, got = Object.keys(S.book).filter(partOn).length, rv = spSeen(), rn = rv.filter(n => !killsOf(S, spKey(n))).length, rk = GUEST[new Date().getDate() % 6];
  const tile = (id, name, note, isNew, open, art) => { const b = $(id); b.innerHTML = ''; b.disabled = !open; b.classList.toggle('new', !!isNew); if (typeof art === 'string') b.innerHTML = art; else { const cv = el('canvas'); b.append(cv); art(cv); } b.append(el('b', '', name), el('small', '', note)); if (isNew) b.append(el('i', 'dot')); };
  tile('togarage', 'ガレージ', owed ? 'ごほうびあり' : fresh ? `新しい ${fresh}個` : `パーツ ${S.items.length}個`, owed || fresh, true, cv => partIcon(cv, worn('armR').p, 60, tintOf(worn('armR'))));
  tile('totown', '街', !tw ? 'ステージ1で' : millFull(S) || (townLv(S, 'mill') && millNow(S)) ? `ネジ ＋${millNow(S)}` : townHint() ? '建てられる' : `建物 ${townSum(S)}`, tw && townHint(), tw, cv => thumbBld(cv, tall ? 58 : W < 840 ? 64 : 74, 60, 'mill'));
  tile('tower', '塔', !ex ? '1章クリアで' : run ? `つづき ${floorsOf(S.run)}階` : S.tower ? `最高 ${S.tower}階` : '挑戦できる', run, ex, cv => thumbBld(cv, 60, 62, 'gate'));
  tile('torival', 'スペシャル', !rv.length ? '1章クリアで' : rn ? `新しい ${rn}人` : spStoryNew() ? 'お話あり' : 'コラボ・勝負', rn || spStoryNew(), rv.length, cv => { const c = fitCanvas(cv, 60, 62); drawRobot(c, 28, 60, .345, serAll(rk), { t: 0 }, true); });
  tile('book', '図鑑', `${got}/${serOn.length * SLOTS.length}`, false, true, BOOK_ICON);
}
function guideHome() {
  guideHide(); const got = S.items.some(x => PARTS[x.p].series !== S.start);
  if (!seen('start')) guideShow('start'); else if (!seen('equip') && got && newPart()) guideShow('fit'); else if (seen('equip') && !seen('again')) guideShow('again'); else if (!seen('town') && seen('again') && townOpen(S) && townHint()) guideShow('town'); else if (!seen('rival') && seen('again') && rivalSeen().length) guideShow('rival');
}
