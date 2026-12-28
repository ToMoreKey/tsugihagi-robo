for (const s of SLOTS) { const r = el('div', 'hp'), i = el('i'), u = el('u'); u.id = 'hp-' + s; i.append(u); r.append(el('b', '', SLOT_NAME[s]), i, el('span')); $('mine').append(r); }
backup(); bindUI(); bindNote(); bindScroll(); watchSize(); holdView(); layout(); ready = true; openTitle(); if (NATIVE) audioOn(); newsBack(); loadArt(redraw); requestAnimationFrame(frame); setTimeout(warmFxTex, 900);
for (const ms of [300, 1200]) setTimeout(() => { if ((screen === 'title' || screen === 'start') && recover()) openTitle(); }, ms);
