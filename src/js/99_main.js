for (const s of SLOTS) { const r = el('div', 'hp'), i = el('i'), u = el('u'); u.id = 'hp-' + s; i.append(u); r.append(el('b', '', SLOT_NAME[s]), i, el('span')); $('mine').append(r); }
bindUI(); addEventListener('resize', layout); layout(); ready = true; openHome(); loadArt(redraw); requestAnimationFrame(frame);
for (const ms of [300, 1200]) setTimeout(() => { if ((screen === 'home' || screen === 'start') && recover()) openHome(); }, ms);
