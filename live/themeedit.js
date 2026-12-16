'use strict';
/*
 * THEMES: the picker and MAKE YOUR OWN (DECISIONS #181). HELP → DISPLAY → THEMES.
 *  - Every theme as a small card (its own colours in the swatch), FOLLOW THE BOX, this phone's accent.
 *  - MAKE YOUR OWN: start from any theme, five colours and one slider, tried on the real page as you go, a check in
 *    plain words that won't save text nobody can read, SAVE ON THIS PHONE (anyone) or ON THE BOX (the owner: every
 *    phone can then pick it), EXPORT / IMPORT as a small text.
 * Everything a theme carries goes through Themes.clean (seven colours and a name, nothing else). Built with text
 * nodes only. Own file: without it the three old buttons still work; if it throws, the dashboard carries on.
 */
(() => {
  if (typeof Themes === 'undefined' || typeof document === 'undefined') return;
  const panel = document.getElementById('go-themes'), opener = document.getElementById('themesOpen');
  if (!panel || !opener) return;
  const mk = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const btn = (text, fn) => { const b = mk('button', '', text); b.type = 'button'; b.addEventListener('click', fn); return b; };
  const why = (r, j) => (j && j.error) || (typeof glWhy === 'function' ? glWhy(r && r.status, j) : 'the box did not take it.');
  let owner = false, editing = null, built = false;
  const say = mk('div', 'th-say'); say.setAttribute('role', 'status');
  function tell(t, warn) { say.textContent = t || ''; say.classList.toggle('warn', !!warn); }
  async function send(method, path, body) {
    try {
      const r = await fetch(path, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) });
      let j = null; try { j = await r.json(); } catch (e) {}
      return { ok: r.ok, r, j };
    } catch (e) { return { ok: false, r: null, j: { error: 'No answer from the box. Check this phone is on its Wi-Fi.' } }; }
  }
  async function whoAmI() { try { const a = await (await fetch('/api/auth', { cache: 'no-store' })).json(); owner = !!(a && a.unlocked && a.owner !== false && !a.crew); } catch (e) { owner = false; } }

  // ---------- the cards ----------
  const grid = mk('div', 'th-grid'), ownGrid = mk('div', 'th-grid'), boxRow = mk('div', 'th-row'), accRow = mk('div', 'th-row'), liveRow = mk('div', 'th-live');
  function card(id, name, sayText, colors, on) {
    const b = mk('button', 'th-card' + (on ? ' on' : '')); b.type = 'button'; b.dataset.themePick = id;
    const sw = mk('i'); sw.style.background = colors.bg; sw.style.setProperty('--sw-fg', colors.fg); sw.style.setProperty('--sw-accent', colors.accent === colors.fg ? colors.grey : colors.accent);
    b.append(sw, mk('b', '', name), mk('small', '', sayText));
    b.addEventListener('click', () => { closeEdit(); Themes.pick(id); render(); });
    return b;
  }
  function render() {
    const cur = Themes.current || { key: 'night', from: 'default' };
    const mine = (() => { try { return localStorage.getItem('theme'); } catch (e) { return null; } })();
    grid.textContent = '';
    for (const t of Themes.LIST) grid.append(card(t.id, t.name, t.say, t.colors, cur.key === t.id));
    ownGrid.textContent = '';
    const look = Themes.look;
    for (const t of look.themes) ownGrid.append(extra(t, 'ON THE BOX', cur.key === t.id));
    for (const t of Themes.own) ownGrid.append(extra(t, 'ON THIS PHONE', cur.key === t.id));
    ownGrid.hidden = !ownGrid.children.length;
    // who decided
    const from = { link: 'This window\'s link sets its look (' + cur.key.toUpperCase() + '). Picks here are kept for later.', phone: 'Picked on this phone.', venue: 'Tonight\'s venue look. Pick any theme here to keep your own.', box: 'The box\'s default. Pick any theme here to keep your own.', default: '' }[cur.from] || '';
    boxRow.textContent = '';
    if (from) boxRow.append(mk('label', '', from));
    if (mine) boxRow.append(btn('FOLLOW THE BOX', () => { closeEdit(); Themes.pick(null); render(); }));
    if (owner) boxRow.append(btn('SET AS THE BOX\'S DEFAULT', async () => {
      const x = await send('POST', '/api/look/default', { theme: cur.key === 'preview' ? 'night' : cur.key });
      tell(x.ok ? 'Every phone that has not picked its own now opens in this theme.' : 'Not saved: ' + why(x.r, x.j), !x.ok);
      if (x.ok) Themes.refresh(true).then(render);
    }));
    renderLive(cur);
    // the accent alone
    accRow.textContent = '';
    const acc = (() => { try { return localStorage.getItem('accent'); } catch (e) { return null; } })();
    const inp = mk('input'); inp.type = 'color'; inp.value = acc || '#6fb1ff'; inp.setAttribute('aria-label', 'Accent colour');
    inp.addEventListener('change', () => {
      const c = Themes.current, bg = Themes.bgOf(c || { id: 'night' });
      if (Themes.contrast(inp.value, bg) < 3) { tell('That accent hardly shows on this background. Pick a stronger one.', true); return; }
      Themes.pickAccent(inp.value); tell('Accent set on this phone: tabs, picked buttons and the box you type in.'); render();
    });
    accRow.append(mk('label', '', 'ACCENT ALONE'), inp);
    if (acc) accRow.append(btn('NO ACCENT', () => { Themes.pickAccent(null); tell(''); render(); }));
    document.querySelectorAll('[data-theme-set]').forEach(b => b.classList.toggle('on', cur.key === b.dataset.themeSet));
  }
  /*
   * LIVE GRADIENT's settings (#185, #190): only while that theme is on. HOW STRONG (a slider from OFF to BOLD, the
   * four marked stops as buttons too), HOW FAST, COLOURS (the music, the accent, or two or three of your own: the
   * same colour picker as MAKE YOUR OWN). Saved on this phone; the owner can SET FOR THE BOX. Whatever is picked,
   * livegradient.js keeps the #185 limits: a setting chooses inside them.
   */
  const STOP_WORDS = [[0, 'OFF'], [40, 'SOFT'], [70, 'MEDIUM'], [100, 'BOLD']];
  const nameOf = n => { const w = STOP_WORDS.find(s => s[0] === n); return w ? w[1] : String(n); };
  function liveNow() {
    const o = Themes.liveSettings && Themes.liveSettings();
    return o || Object.assign({}, Themes.LIVE_DEFAULT, { colors: [], from: 'default' });
  }
  function setLive(change, line) {
    const o = Object.assign(liveNow(), change);
    if (o.mode === 'own' && !(o.colors && o.colors.length >= 2)) o.colors = ['#ff3366', '#3366ff'];
    if (o.mode !== 'own') o.colors = [];
    if (!Themes.pickLive(o)) { tell('That setting does not read. Nothing changed.', true); return; }
    const linked = /[?&]live=/.test(location.search);
    tell(linked ? 'This window\'s link sets the gradient. Your pick is kept for later.' : line || '');
  }
  function renderLive(cur) {
    liveRow.textContent = '';
    liveRow.hidden = !(cur.key === 'live' && Themes.pickLive && Themes.liveSettings);
    if (liveRow.hidden) return;
    const o = liveNow();
    // HOW STRONG
    const r1 = mk('div', 'th-row'), val = mk('b', 'th-live-n', nameOf(o.n));
    const sl = mk('input'); sl.type = 'range'; sl.min = '0'; sl.max = '100'; sl.step = '5'; sl.value = String(o.n);
    sl.setAttribute('aria-label', 'How strong: off to bold'); sl.dataset.liveN = '1';
    sl.addEventListener('input', () => { val.textContent = nameOf(+sl.value); setLive({ n: +sl.value }); });
    sl.addEventListener('change', () => render());
    r1.append(mk('label', '', 'HOW STRONG'), sl, val);
    const r1b = mk('div', 'th-row th-stops');
    for (const [n, w] of STOP_WORDS) {
      const b = btn(w, () => { setLive({ n }, n === 0 ? 'OFF: plain black, the second text stays bright.' : n === 40 ? 'SOFT: the quiet one.' : n === 70 ? 'MEDIUM: more colour, still dark.' : 'BOLD: as much colour as stays readable.'); render(); });
      b.classList.toggle('on', o.n === n); b.setAttribute('aria-pressed', o.n === n ? 'true' : 'false'); b.dataset.liveSet = w.toLowerCase();
      r1b.append(b);
    }
    // HOW FAST
    const r2 = mk('div', 'th-row');
    r2.append(mk('label', '', 'HOW FAST'));
    for (const [id, w, line] of [['slow', 'SLOW', 'SLOW: half the music\'s pace.'], ['normal', 'NORMAL', 'NORMAL: one turn every 8 bars.'], ['lively', 'LIVELY', 'LIVELY: a bit quicker, never fast.']]) {
      const b = btn(w, () => { setLive({ speed: id }, line); render(); });
      b.classList.toggle('on', o.speed === id); b.setAttribute('aria-pressed', o.speed === id ? 'true' : 'false'); b.dataset.liveSpeed = id;
      r2.append(b);
    }
    // COLOURS
    const r3 = mk('div', 'th-row');
    r3.append(mk('label', '', 'COLOURS'));
    for (const [id, w, line] of [['music', 'THE MUSIC', 'THE MUSIC: the playing track\'s own colours and key.'], ['accent', 'THE ACCENT', 'THE ACCENT: your accent (or tonight\'s venue colour) in a few shades. No accent: the house blues.'], ['own', 'MY OWN', 'MY OWN: pick two or three. Any colour works: the box keeps it dark enough to read.']]) {
      const b = btn(w, () => { setLive({ mode: id }, line); render(); });
      b.classList.toggle('on', o.mode === id); b.setAttribute('aria-pressed', o.mode === id ? 'true' : 'false'); b.dataset.liveMode = id;
      r3.append(b);
    }
    liveRow.append(r1, r1b, r2, r3);
    if (o.mode === 'own') {
      const r4 = mk('div', 'th-row th-colors');
      const cs = o.colors.slice(0, 3);
      const third = mk('input'); third.type = 'checkbox'; third.checked = cs.length > 2; third.setAttribute('aria-label', 'A third colour');
      const pickers = [0, 1, 2].map(i => {
        const inp = mk('input'); inp.type = 'color'; inp.value = cs[i] || '#33ffaa'; inp.setAttribute('aria-label', 'Gradient colour ' + (i + 1));
        inp.addEventListener('input', () => setLive({ mode: 'own', colors: pickers.slice(0, third.checked ? 3 : 2).map(p => p.value.toLowerCase()) }));
        return inp;
      });
      third.addEventListener('change', () => { setLive({ mode: 'own', colors: pickers.slice(0, third.checked ? 3 : 2).map(p => p.value.toLowerCase()) }); render(); });
      const l3 = mk('label'); l3.append(third, document.createTextNode('A THIRD'));
      pickers[2].hidden = !third.checked;
      r4.append(pickers[0], pickers[1], l3, pickers[2]);
      liveRow.append(r4);
    }
    // whose settings, and the box's default
    const r5 = mk('div', 'th-row');
    const from = { link: 'Gradient: this window\'s link.', phone: 'Gradient: this phone\'s.', box: 'Gradient: the box\'s.', default: '' }[o.from] || '';
    if (from) r5.append(mk('label', '', from));
    if (Themes.liveMine && Themes.liveMine()) r5.append(btn('USE THE BOX\'S', () => { Themes.pickLive(null); tell('The gradient follows the box again.'); render(); }));
    if (owner) r5.append(btn('SET FOR THE BOX', async () => {
      const x = await send('POST', '/api/look/default', { live: Themes.liveText(liveNow()) });
      tell(x.ok ? 'Every phone that has not set its own gradient now opens with this one.' : 'Not saved: ' + why(x.r, x.j), !x.ok);
      if (x.ok) Themes.refresh(true).then(render);
    }));
    if (r5.children.length) liveRow.append(r5);
  }
  function extra(t, where, on) {
    const b = card(t.id, t.name, where, t.colors, on);
    const row = mk('span', 'th-x th-row');
    const ed = mk('a', '', 'EDIT'); ed.href = '#'; ed.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); openEdit(t); });
    const del = mk('a', '', 'DELETE'); del.href = '#'; del.addEventListener('click', e => {
      e.preventDefault(); e.stopPropagation();
      const ask = (b, w, go) => typeof glSure === 'function' ? glSure(b, w, go) : (confirm(w) && go()); // #233: one SURE? everywhere
      ask(del, 'Deletes the theme ' + t.name + '.', async () => {
        if (t.id[0] === 'p') Themes.dropOwn(t.id);
        else { const x = await send('DELETE', '/api/look/themes/' + encodeURIComponent(t.id)); if (!x.ok) { tell('Not deleted: ' + why(x.r, x.j), true); return; } await Themes.refresh(true); }
        if (typeof glDone === 'function') glDone('DELETED · the theme ' + t.name);
        render();
      });
    });
    if (t.id[0] === 'p' || owner) row.append(ed, del);
    b.append(row);
    return b;
  }

  // ---------- MAKE YOUR OWN ----------
  const edit = mk('div', 'th-edit'); edit.hidden = true;
  const LABELS = { bg: 'BACKGROUND', surface: 'SURFACE', fg: 'TEXT', line: 'LINES', accent: 'ACCENT' };
  const inputs = {}, base = mk('select'), name = mk('input'), second = mk('input'), proof = mk('div', 'th-proof'), verdict = mk('div', 'th-say'), io = mk('textarea');
  let ioMode = '';
  /** The theme the editor holds right now (grey and dim are mixed from text and background by the slider). */
  function draft() {
    const c = {};
    for (const k of Object.keys(LABELS)) c[k] = inputs[k].value.toLowerCase();
    const t = +second.value / 100;
    c.grey = Themes.mix(c.bg, c.fg, t); c.dim = Themes.mix(c.bg, c.fg, Math.max(0.2, t * 0.52));
    const o = { name: Themes.cleanName(name.value) || 'MY THEME', base: base.value, colors: Themes.KEYS.reduce((m, k) => { m[k] = c[k]; return m; }, {}) };
    if (editing && editing.id) o.id = editing.id;
    return o;
  }
  function fill(t) {
    for (const k of Object.keys(LABELS)) inputs[k].value = t.colors[k];
    // where the second text sits between background and text, as the slider reads it
    const lb = Themes.lum(t.colors.bg), lf = Themes.lum(t.colors.fg), lg = Themes.lum(t.colors.grey);
    let best = 60, gap = 9;
    for (let p = 35; p <= 90; p++) { const d = Math.abs(Themes.lum(Themes.mix(t.colors.bg, t.colors.fg, p / 100)) - lg); if (d < gap) { gap = d; best = p; } }
    second.value = String(lb === lf ? 60 : best);
  }
  function changed() {
    const d = draft(), c = d.colors, k = Themes.check(c);
    proof.style.setProperty('--pv-bg', c.bg); proof.style.setProperty('--pv-fg', c.fg); proof.style.setProperty('--pv-grey', c.grey);
    proof.style.setProperty('--pv-line', c.line); proof.style.setProperty('--pv-surface', c.surface); proof.style.setProperty('--pv-accent', c.accent);
    proof.style.setProperty('--pv-ink', Themes.contrast(c.bg, c.accent) >= 4.5 ? c.bg : Themes.inkOn(c.accent));
    verdict.textContent = k.ok ? 'Reads well: text ' + k.text.toFixed(1) + ' to 1, second text ' + k.grey.toFixed(1) + ' to 1.' + (k.warn.length ? ' ' + k.warn.join(' ') : '') : k.stop;
    verdict.classList.toggle('warn', !k.ok);
    saveHere.disabled = saveBox.disabled = !k.ok;
    if (k.ok) Themes.tryOn(d); // an unreadable one is never tried on the real page
    return k.ok ? d : null;
  }
  const saveHere = btn('SAVE ON THIS PHONE', () => {
    const d = changed(); if (!d) return;
    if (d.id && d.id[0] !== 'p') delete d.id;
    const r = Themes.saveOwn(d);
    if (!r.ok) { tell(r.error, true); return; }
    Themes.tryOn(null); Themes.pick(r.theme.id); closeEdit(true); tell(r.theme.name + ' is saved on this phone.'); render();
  });
  const saveBox = btn('SAVE ON THE BOX', async () => {
    const d = changed(); if (!d) return;
    const x = await send('POST', '/api/look/themes', { name: d.name, base: d.base, colors: d.colors });
    if (!x.ok) { tell('Not saved: ' + why(x.r, x.j), true); return; }
    await Themes.refresh(true);
    Themes.tryOn(null); if (x.j && x.j.id) Themes.pick(x.j.id); closeEdit(true); tell(d.name + ' is on the box. Every phone can pick it.'); render();
  });
  function buildEdit() {
    edit.append(mk('p', 'th-h', 'MAKE YOUR OWN'));
    const r1 = mk('div', 'th-row');
    for (const t of Themes.LIST) { if (t.id === 'live') continue; const o = mk('option', '', t.name); o.value = t.id; base.append(o); }
    base.setAttribute('aria-label', 'Start from'); base.addEventListener('change', () => { fill(Themes.BY[base.value]); changed(); });
    name.maxLength = 24; name.placeholder = 'NAME'; name.setAttribute('aria-label', 'Theme name'); name.autocapitalize = 'characters'; name.autocomplete = 'off';
    name.addEventListener('input', changed);
    r1.append(mk('label', '', 'START FROM'), base, name);
    const cols = mk('div', 'th-colors');
    for (const [k, l] of Object.entries(LABELS)) {
      const i = mk('input'); i.type = 'color'; inputs[k] = i; i.addEventListener('input', changed);
      const lab = mk('label'); lab.append(i, document.createTextNode(l)); cols.append(lab);
    }
    const r2 = mk('div', 'th-row');
    second.type = 'range'; second.min = '35'; second.max = '90'; second.step = '1'; second.setAttribute('aria-label', 'Second text: fainter or stronger');
    second.addEventListener('input', changed);
    r2.append(mk('label', '', 'SECOND TEXT'), second);
    proof.append(document.createTextNode('128.0 BPM  2:41 LEFT'), mk('span', '', 'second text: deck 2 · 8A · next up'), mk('u', '', 'PICKED'), mk('em', '', 'a surface'));
    const r3 = mk('div', 'buttons');
    r3.append(saveHere, saveBox, btn('EXPORT', () => {
      const d = changed(); if (!d) { tell('Fix the colours first, then EXPORT.', true); return; }
      ioMode = 'out'; io.hidden = false; io.readOnly = true; io.value = Themes.exportText(d); useIt.hidden = true; copyIt.hidden = false; io.select();
    }), btn('IMPORT', () => { ioMode = 'in'; io.hidden = false; io.readOnly = false; io.value = ''; io.placeholder = 'Paste a theme here'; useIt.hidden = false; copyIt.hidden = true; io.focus(); }),
      btn('CLOSE', () => closeEdit()));
    io.hidden = true; io.rows = 4; io.maxLength = 2048; io.setAttribute('aria-label', 'Theme text'); io.spellcheck = false;
    const r4 = mk('div', 'buttons');
    r4.append(copyIt, useIt);
    edit.append(r1, cols, r2, proof, verdict, r3, io, r4);
  }
  const copyIt = btn('COPY', async () => { try { await navigator.clipboard.writeText(io.value); tell('Copied. Paste it into IMPORT on another box or phone.'); } catch (e) { io.select(); tell('Select the text and copy it.'); } });
  const useIt = btn('USE IT', () => {
    const r = Themes.clean(io.value.trim());
    if (!r.ok) { tell(r.error, true); return; }
    const k = Themes.check(r.theme.colors);
    if (!k.ok) { tell('That theme can\'t be read: ' + k.stop, true); return; }
    editing = null; base.value = r.theme.base === 'live' ? 'night' : r.theme.base; name.value = r.theme.name; fill(r.theme);
    inputs.bg.value = r.theme.colors.bg; io.hidden = true; useIt.hidden = true; changed();
    tell('Imported ' + r.theme.name + '. Look it over, then SAVE.');
  });
  copyIt.hidden = useIt.hidden = true;
  function openEdit(t) {
    if (!edit.children.length) buildEdit();
    editing = t || null;
    const from = t || Themes.BY[(Themes.current && Themes.BY[Themes.current.id] && Themes.current.id !== 'live') ? Themes.current.id : 'night'];
    base.value = t ? (t.base === 'live' ? 'night' : t.base) : from.id; name.value = t ? t.name : '';
    fill(from); io.hidden = true; copyIt.hidden = useIt.hidden = true;
    saveBox.hidden = !owner;
    edit.hidden = false; changed(); tell('');
    try { edit.scrollIntoView({ block: 'nearest' }); } catch (e) {}
  }
  function closeEdit(kept) { if (edit.hidden) return; edit.hidden = true; editing = null; if (!kept) Themes.tryOn(null); }

  // ---------- the panel ----------
  function build() {
    if (built) return; built = true;
    panel.append(mk('p', 'th-h', 'THEMES (THIS PHONE)'), grid, ownGrid, liveRow, boxRow, accRow);
    const r = mk('div', 'buttons'); r.append(btn('MAKE YOUR OWN', () => openEdit(null)));
    panel.append(r, say, edit);
  }
  async function open() {
    try {
      build(); panel.hidden = false; opener.classList.add('on');
      render();
      await whoAmI(); await Themes.refresh(true); render();
    } catch (e) { panel.hidden = true; }
  }
  function close() { closeEdit(); panel.hidden = true; opener.classList.remove('on'); }
  opener.hidden = false;
  opener.addEventListener('click', () => { if (panel.hidden) open(); else close(); });
  const routed = () => { if (/^#help\/themes\b/.test(location.hash) && panel.hidden) open(); };
  addEventListener('hashchange', routed); routed();
  Themes.onChange(() => { if (!panel.hidden && built) { try { document.querySelectorAll('.th-card').forEach(b => b.classList.toggle('on', !!Themes.current && Themes.current.key === b.dataset.themePick)); } catch (e) {} } });
})();
