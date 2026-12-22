for (const s of SLOTS) { const r = el('div', 'hp'), i = el('i'), u = el('u'); u.id = 'hp-' + s; i.append(u); r.append(el('b', '', SLOT_NAME[s]), i, el('span')); $('mine').append(r); }
bindUI(); addEventListener('resize', layout); layout(); openGarage('armR'); loadArt(() => { if (screen === 'garage') drawGarage(); }); requestAnimationFrame(frame);
for (const ms of [300, 1200]) setTimeout(() => { if (screen === 'garage' && recover()) openGarage('armR'); }, ms);
