// LIGHTS FEED (DECISIONS #229, was FOR LUMA #226): STATUS → MORE → LIGHTS FEED. GHOST LINK is the brain, other gear
// listens: each OSC OUT computer gets a profile (STANDARD, FOR LUMA, RESOLUME, LIGHTING DESK), plus TIMECODE and MIDI OUT.
// Loaded after app.js; uses its globals: $, post(), unlocked, pending, needUnlock(). Built with createElement +
// textContent only (the box's answers are data). Only the owner changes anything or taps LEARN.
(() => {
  const root = $('lightsFeed');
  if (!root) return;
  let F = null, L = null; // /api/osc/feed, /api/osc/luma
  const dirty = new Set(); // forms being typed in: the 1 s refresh leaves them alone
  const open = new Set();  // computers whose SETTINGS are open
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const button = (text, cls, fn) => { const b = el('button', cls, text); b.type = 'button'; b.addEventListener('click', fn); return b; };
  const NAMES = { standard: 'STANDARD', luma: 'FOR LUMA', resolume: 'RESOLUME', desk: 'LIGHTING DESK' };
  const PRESETS = { generic: 'GENERIC', eos: 'ETC EOS (untested)', magicq: 'CHAMSYS MAGICQ (untested)', grandma3: 'GRANDMA3 (untested)' };
  const select = (opts, value, label) => {
    const s = el('select'); if (label) s.setAttribute('aria-label', label);
    opts.forEach(([v, t]) => { const o = el('option', null, t); o.value = v; s.append(o); });
    s.value = value; return s;
  };
  const field = (label, input) => { const l = el('label', 'lf-f', label); l.append(input); return l; };
  const input = (value, ph, label, form) => {
    const i = el('input'); i.autocomplete = 'off'; i.value = value == null ? '' : value; if (ph) i.placeholder = ph; i.setAttribute('aria-label', label || ph || '');
    if (form) i.addEventListener('input', () => dirty.add(form));
    return i;
  };
  const check = (label, on, form) => {
    const l = el('label', 'lf-c'); const c = el('input'); c.type = 'checkbox'; c.checked = !!on;
    if (form) c.addEventListener('change', () => dirty.add(form));
    l.append(c, ' ' + label); l.box = c; return l;
  };

  // ---- the card's frame ----
  const head = el('div', 'sc-head');
  const name = el('div', 'sc-name');
  const dot = el('span', 'sc-dot'); const state = el('small', null, 'OFF');
  name.append(dot, 'LIGHTS FEED', state);
  const copy = button('COPY THE LIST', 'mini', async () => {
    const txt = (F && F.list || []).join('\n');
    try { await navigator.clipboard.writeText(txt); say('Copied ' + (F.list || []).length + ' lines.'); }
    catch (e) { say('Couldn\'t copy here.', true); }
  });
  head.append(name, copy);
  const help = el('div', 'note');
  help.append('GHOST LINK is the brain; your visuals, lighting desk and MIDI gear listen. Each one is off until you set it up here. ');
  const q = el('button', 'q', '?'); q.type = 'button'; q.setAttribute('data-tip', ''); q.setAttribute('aria-label', 'More'); help.append(q);
  const tip = el('div', 'note tip'); tip.hidden = true;
  tip.textContent = 'Each computer in OSC OUT gets one kind: STANDARD (the raw /ghostlink/... messages), FOR LUMA (0 to 1 controls), '
    + 'RESOLUME (tempo, the drop, the DJ\'s name, a safe column on HOLD) or LIGHTING DESK (a cue GO at the drop, set start, changeover, HOLD). '
    + 'TIMECODE runs a clock a desk\'s cue list can follow. MIDI OUT sends clock, notes and CC to a USB MIDI device. '
    + 'LEARN sends one control alone so the other app can map it. Never sent to the players or the mixer; never straight to house lights or effects.';
  const said = el('div', 'note');
  const say = (t, warn) => { said.textContent = t || ''; said.classList.toggle('warn', !!warn); };

  const comps = el('div', 'lf-sec');
  const tcBox = el('div', 'lf-sec');
  const midiBox = el('div', 'lf-sec');
  const lumaBox = el('details', 'lf-sec lu'); lumaBox.id = 'luma'; // #status/luma still lands here
  root.append(head, help, tip, said, comps, lumaBox, tcBox, midiBox);

  async function call(url, body, btn) {
    if (!unlocked) { pending = btn; needUnlock(); return null; }
    const r = await post(url, body);
    if (r.status === 401) return null;
    const j = await r.json().catch(() => ({}));
    if (r.status === 403) { say('Only the owner can change LIGHTS FEED.', true); return null; }
    if (!r.ok) { say(j.error || 'Not saved.', true); return null; }
    if (j.targets && j.midi) { F = j; }
    if (j.said) say(j.said);
    return j;
  }

  // ---- computers ----
  function profile(target, p, btn) {
    return call('/api/osc/profile', { target, profile: p }, btn).then(j => {
      if (!j) return false;
      say(target + ' gets ' + NAMES[p] + (p === 'standard' ? ' (the raw OSC).' : ' now.'));
      if (p === 'resolume' || p === 'desk') open.add(target);
      load(true); return true;
    });
  }

  const addTarget = input('', '192.168.1.30:7000', 'Computer address and port');
  addTarget.addEventListener('input', () => dirty.add('add'));
  const addKind = select([['resolume', 'RESOLUME'], ['desk', 'LIGHTING DESK'], ['luma', 'FOR LUMA']], 'resolume', 'What it is');
  const addRow = el('div', 'lf-add');
  addRow.append(field('ADD A COMPUTER (ADDRESS:PORT)', addTarget), field('IT IS', addKind),
    button('ADD', 'mini', e => profile(addTarget.value.trim(), addKind.value, e.currentTarget).then(ok => { if (ok) { addTarget.value = ''; dirty.delete('add'); } })));

  function settings(t) {
    const form = 'opts:' + t.target;
    const box = el('div', 'lf-set');
    const o = Object.assign({}, t.opts || {});
    const inputs = {};
    const num = (k, label, ph) => { inputs[k] = input(o[k], ph || 'off', label, form); inputs[k].inputMode = 'numeric'; return field(label, inputs[k]); };
    if (t.profile === 'resolume') {
      const tempo = check('SEND TEMPO + RESYNC (leave off if Resolume follows Ableton Link)', o.tempo !== 'off', form);
      const resync = select([['', 'NEVER'], ['1', 'EVERY BAR'], ['4', 'EVERY 4 BARS'], ['8', 'EVERY 8 BARS'], ['16', 'EVERY 16 BARS']], o.resync || '', 'Resync');
      resync.addEventListener('change', () => dirty.add(form));
      const nameShow = check('SHOW THAT CLIP TOO', o.nameShow !== 'off', form);
      inputs.textPath = input(o.textPath, F.textPath, 'Text path', form);
      const g1 = el('div', 'lf-grid'); g1.append(field('RESYNC', resync), num('dropColumn', 'DROP: COLUMN'), num('dropLayer', 'OR LAYER'), num('dropClip', 'AND CLIP'));
      const g2 = el('div', 'lf-grid'); g2.append(num('nameLayer', 'DJ NAME: LAYER'), num('nameClip', 'CLIP'), num('trackLayer', 'ON AIR TRACK: LAYER'), num('trackClip', 'CLIP'), num('singLayer', 'NOW SINGING: LAYER'), num('singClip', 'CLIP'), num('countLayer', 'COUNTDOWN: LAYER'), num('countClip', 'CLIP')); // #246 KARAOKE's singer
      const g3 = el('div', 'lf-grid'); g3.append(num('holdColumn', 'HOLD: COLUMN', 'a black one'), num('afterHoldColumn', 'HOLD ENDS: COLUMN'), num('changeoverColumn', 'CHANGEOVER: COLUMN'));
      box.append(tempo, g1, g2, nameShow, field('TEXT PATH ({layer} {clip}: check it in Resolume\'s Edit OSC)', inputs.textPath), g3,
        el('div', 'note', 'The track line follows HIDE IDS (an unreleased track goes as ID - ID).'));
      box.collect = () => {
        const r = { tempo: tempo.box.checked ? 'on' : 'off', resync: resync.value, nameShow: nameShow.box.checked ? 'on' : 'off' };
        Object.keys(inputs).forEach(k => { r[k] = inputs[k].value.trim(); });
        return r;
      };
    } else {
      const preset = select(Object.keys(F.deskPresets || {}).map(k => [k, PRESETS[k] || k.toUpperCase()]), o.preset || 'generic', 'Desk');
      const g = el('div', 'lf-lines');
      Object.keys(F.deskNames || {}).sort((a, b) => ['drop', 'soon', 'start', 'changeover', 'hold', 'holdEnd'].indexOf(a) - ['drop', 'soon', 'start', 'changeover', 'hold', 'holdEnd'].indexOf(b))
        .forEach(k => { inputs[k] = input(o[k], 'nothing', F.deskNames[k], form); g.append(field(F.deskNames[k], inputs[k])); });
      preset.addEventListener('change', () => {
        dirty.add(form);
        const p = (F.deskPresets || {})[preset.value] || {};
        Object.keys(p).forEach(k => { if (inputs[k]) inputs[k].value = p[k]; });
      });
      box.append(field('DESK', preset), g, el('div', 'note', 'One line each: /address then values (5 = whole number, 0.5 = decimal, "words" = text, {bpm} = the tempo). Blank = nothing. Presets follow each maker\'s manual; not tried on a real desk.'));
      box.collect = () => { const r = { preset: preset.value }; Object.keys(inputs).forEach(k => { r[k] = inputs[k].value.trim(); }); return r; };
    }
    const save = button('SAVE', 'mini', e => call('/api/osc/options', { target: t.target, opts: box.collect() }, e.currentTarget).then(j => { if (j) { dirty.delete(form); render(); } }));
    box.append(el('div', 'row'), save);
    // LEARN rows: what goes now, one tap sends it alone
    const lr = el('div', 'lf-learn');
    (t.controls || []).forEach(c => {
      const r = el('div', 'lf-lrow');
      const txt = el('span', 'lf-txt'); txt.append(el('span', null, c.name), el('small', null, c.msgs.length ? c.msgs.join('  ·  ') : 'off (fill it in and SAVE)'));
      const b = button(t.learning === c.key ? 'SENT' : 'LEARN', 'mini' + (t.learning === c.key ? ' on' : ''), e => call('/api/osc/feed/learn', { target: t.target, control: c.key }, e.currentTarget).then(() => render()));
      b.disabled = !c.msgs.length; b.title = 'Send this one alone now';
      r.append(txt, b); lr.append(r);
    });
    box.append(el('div', 'lt-sub', 'LEARN · EACH ONE ALONE'), lr);
    return box;
  }

  function renderComputers() {
    const rows = (F.targets || []).map(t => {
      const r = el('div', 'lf-comp');
      const top = el('div', 'lf-top');
      const kind = select(Object.keys(NAMES).map(k => [k, NAMES[k]]), t.profile, 'Profile for ' + t.target);
      kind.addEventListener('change', e => { const v = kind.value; kind.value = t.profile; profile(t.target, v, e.currentTarget); });
      top.append(el('span', 'lf-addr', t.target), kind);
      r.append(top);
      if (t.status) r.append(el('small', 'lf-status', t.status));
      if (t.profile === 'resolume' || t.profile === 'desk') {
        const d = el('details', 'lf-more'); d.open = open.has(t.target);
        d.addEventListener('toggle', () => { if (d.open) open.add(t.target); else open.delete(t.target); });
        d.append(el('summary', null, 'SETTINGS + LEARN'), settings(t));
        r.append(d);
      }
      return r;
    });
    const editing = [...dirty].some(k => k.startsWith('opts:')) || comps.contains(document.activeElement) && document.activeElement !== null && document.activeElement.tagName !== 'BUTTON';
    if (editing && comps.childElementCount) { // keep the form; refresh only the status lines
      const st = comps.querySelectorAll('.lf-status');
      (F.targets || []).filter(t => t.status).forEach((t, i) => { if (st[i]) st[i].textContent = t.status; });
      return;
    }
    comps.replaceChildren(el('div', 'lt-sub', 'COMPUTERS (FROM OSC OUT)'), ...(rows.length ? rows : [el('div', 'note', 'No computers yet: add one below, or in OSC OUT.')]), addRow);
  }

  // ---- FOR LUMA (as #226) ----
  function renderLuma() {
    const live = !!(L && L.on);
    const sum = el('summary', null, 'FOR LUMA CONTROLS · ALL 0 TO 1' + (live ? '' : ' (no FOR LUMA computer yet)'));
    const list = el('div', 'lu-list');
    (L && L.controls || []).forEach(c => {
      const r = el('div', 'lu-row');
      const v = typeof c.value === 'number' ? c.value : null;
      const meter = el('span', 'lu-meter'); const fill = el('span', null); fill.style.width = (v == null ? 0 : Math.round(v * 100)) + '%'; meter.append(fill);
      const txt = el('span', 'lu-txt');
      txt.append(el('span', 'lu-addr', '/' + c.address.slice(1).replace(/\//g, '/​')), el('small', null, c.means));
      const learn = button(L.learning === c.key ? 'SENDING' : 'LEARN', 'mini' + (L.learning === c.key ? ' on' : ''), e => {
        call('/api/osc/luma/learn', { control: c.key }, e.currentTarget).then(j => { if (j) { L = j; renderLuma(); } });
      });
      learn.disabled = !live;
      learn.title = live ? 'Send ' + c.address + ' alone, 1 then 0, three times' : 'Pick FOR LUMA on a computer first';
      r.append(meter, txt, learn);
      list.append(r);
    });
    lumaBox.replaceChildren(sum, list);
  }

  // ---- TIMECODE ----
  function renderTimecode() {
    const T = F.timecode, c = T.config, form = 'tc';
    const status = el('small', 'lf-status', T.status);
    if (dirty.has(form) || tcBox.contains(document.activeElement) && document.activeElement.tagName !== 'BUTTON') {
      const s = tcBox.querySelector('.lf-status'); if (s) s.textContent = T.status; return;
    }
    const on = check('ON', c.on, form);
    const nets = select([['', 'ANY BUT THE DJ CABLE']].concat((T.networks || []).map(n => [n.name, n.name + ' · ' + n.address + (n.dj ? ' (DJ CABLE)' : '')])), c.iface || '', 'Network');
    nets.addEventListener('change', () => dirty.add(form));
    const to = input(c.to === 'broadcast' ? '' : c.to, 'everyone on it (broadcast)', 'Send to', form);
    const dj = check('USE THE DJ CABLE (only if the desk is on it)', c.allowDj, form);
    const fps = select([['25', '25 FPS'], ['30', '30 FPS']], String(c.fps), 'Frames a second'); fps.addEventListener('change', () => dirty.add(form));
    const start = select([['set', '00:00:00:00 AT EACH SET START'], ['day', 'TIME OF DAY']], c.start, 'Runs from'); start.addEventListener('change', () => dirty.add(form));
    const mtc = check('MIDI TIMECODE ON MIDI OUT TOO', c.mtc, form);
    const save = button('SAVE', 'mini', e => call('/api/osc/timecode', { on: on.box.checked, iface: nets.value, to: to.value.trim() || 'broadcast', allowDj: dj.box.checked, fps: +fps.value, start: start.value, mtc: mtc.box.checked }, e.currentTarget)
      .then(j => { if (j) { dirty.delete(form); render(); } }));
    const g = el('div', 'lf-grid'); g.append(field('NETWORK', nets), field('SEND TO', to), field('SPEED', fps), field('RUNS FROM', start));
    tcBox.replaceChildren(el('div', 'lt-sub', 'TIMECODE · ART-NET (AND MIDI)'), status, on, g, dj, mtc, save,
      el('div', 'note', 'Art-Net timecode, once a frame, for a desk\'s cue list to follow. Never on the DJ cable unless you tick it.'));
  }

  // ---- MIDI OUT ----
  function renderMidi() {
    const M = F.midi, c = M.config, form = 'midi';
    if (dirty.has(form) || midiBox.contains(document.activeElement) && document.activeElement.tagName !== 'BUTTON') {
      const s = midiBox.querySelector('.lf-status'); if (s) s.textContent = M.status; return;
    }
    const status = el('small', 'lf-status', M.status);
    const on = check('ON', c.on, form);
    const devs = (M.devices || []).filter(d => !d.never);
    const dev = select([['auto', devs.length ? 'FIRST ONE PLUGGED IN' : 'NONE PLUGGED IN']].concat(devs.map(d => [d.id, d.name])), c.device || 'auto', 'MIDI device');
    dev.addEventListener('change', () => dirty.add(form));
    const ch = input(c.channel, '1', 'Channel', form); ch.inputMode = 'numeric';
    const clock = check('MIDI CLOCK (24 a beat, starts and stops with the music)', c.clock, form);
    const notes = {}, ccs = {};
    const rows = el('div', 'lf-learn');
    Object.keys(c.notes || {}).forEach(k => {
      notes[k] = input(c.notes[k] < 0 ? '' : c.notes[k], 'off', 'Note for ' + k, form); notes[k].inputMode = 'numeric';
      const r = el('div', 'lf-nrow');
      r.append(el('span', null, (M.noteNames && M.noteNames[k]) || k), notes[k], button('LEARN', 'mini', e => call('/api/osc/midi/learn', { control: 'note:' + k }, e.currentTarget)));
      rows.append(r);
    });
    Object.keys(c.cc || {}).forEach(k => {
      ccs[k] = input(c.cc[k] < 0 ? '' : c.cc[k], 'off', 'CC for ' + k, form); ccs[k].inputMode = 'numeric';
      const r = el('div', 'lf-nrow');
      r.append(el('span', null, k === 'energy' ? 'ENERGY CC (0-127)' : 'SECTION CC (intro 0 … outro 127)'), ccs[k], button('LEARN', 'mini', e => call('/api/osc/midi/learn', { control: 'cc:' + k }, e.currentTarget)));
      rows.append(r);
    });
    const save = button('SAVE', 'mini', e => {
      const n = {}, k = {};
      Object.keys(notes).forEach(x => { n[x] = notes[x].value.trim(); });
      Object.keys(ccs).forEach(x => { k[x] = ccs[x].value.trim(); });
      call('/api/osc/midi', { on: on.box.checked, device: dev.value, channel: +ch.value || 0, clock: clock.box.checked, notes: n, cc: k }, e.currentTarget)
        .then(j => { if (j) { dirty.delete(form); render(); } });
    });
    const g = el('div', 'lf-grid'); g.append(field('DEVICE', dev), field('CHANNEL', ch));
    midiBox.replaceChildren(el('div', 'lt-sub', 'MIDI OUT · USB MIDI'), status, on, g, clock, el('div', 'lt-sub', 'NOTES (100 MS, VELOCITY 127) AND CC'), rows, save,
      el('div', 'note', 'DJ gear is never listed: GHOST LINK never sends MIDI to the players or the mixer.'));
  }

  function render() {
    if (!F) return;
    const on = (F.targets || []).filter(t => t.profile !== 'standard').map(t => NAMES[t.profile]);
    if (F.timecode && F.timecode.config.on) on.push('TIMECODE');
    if (F.midi && F.midi.config.on) on.push('MIDI');
    state.textContent = on.length ? 'ON · ' + [...new Set(on)].join(', ') : 'OFF';
    dot.classList.toggle('live', on.length > 0);
    renderComputers();
    renderTimecode();
    renderMidi();
  }

  async function load(force) {
    try {
      const [a, b] = await Promise.all([fetch('/api/osc/feed', { cache: 'no-store' }), fetch('/api/osc/luma', { cache: 'no-store' })]);
      if (a.ok) F = await a.json();
      if (b.ok) L = await b.json();
      if (force) dirty.clear();
      render();
      if (lumaBox.open || !lumaBox.childElementCount || force) renderLuma();
    } catch (e) { /* offline */ }
  }
  load();
  setInterval(() => { if (!document.hidden && root.offsetParent !== null) load(); }, 1000);
})();
