'use strict';
/*
 * #302 JAM WITH THE DECKS (core/Jam.java, GET /api/jam). Off until the owner turns it on (STATUS → JAM WITH THE DECKS).
 *   Jam.start('dash')  the dashboard: one calm line while JAM is on (the key, the bar counter, the bar of the loop, the
 *                      section, DROP IN n, the synth's health), folded by THE LINE RULE (lines.js); a tap opens
 *                      jam.html. + the owner's card in STATUS (JAM ON / OFF, the synth, the loop, EARLY BY, PATTERNS
 *                      FOLLOW THE TRACK, FOLLOW KNOBS with LEARN). JAM off = no line anywhere.
 *   Jam.start('page')  jam.html: the same, big, for a phone or tablet beside the synth in a dark booth.
 * The box's own clock counts: each answer carries the box's `now`, the page keeps the skew and moves the beat on at
 * the deck's tempo between answers (1 a second). ?jam=test on these pages shows a pretend jam (made-up keys) on that
 * screen only; ?jam=0 = never here. Text nodes only. Own file: if it fails, every page carries on without it.
 * Pure parts run under Node (src/test/js/jam302.test.js).
 */
const Jam = (() => {
  /** Beats into the loop's count at box time `now` (moved on at the deck's tempo while it plays), or null. Pure. */
  function beatsNow(v, now) {
    if (!v || typeof v.beat !== 'number' || typeof v.now !== 'number') return null;
    const moving = v.deckPlaying && typeof v.bpm === 'number' && v.bpm > 0;
    return v.beat + (moving ? Math.max(0, now - v.now) * v.bpm / 60000 : 0);
  }
  /** {beat: 1-4, bar: 1..loop, loop} for beats into the count. Pure. */
  function counter(b, loop) {
    if (typeof b !== 'number' || !isFinite(b)) return null;
    const n = Math.max(1, loop || 16) * 4, w = Math.floor(b + 1e-6), i = ((w % n) + n) % n;
    return { beat: (i % 4) + 1, bar: Math.floor(i / 4) + 1, loop: n / 4 };
  }
  /** "BAR 3 OF 16". Pure. */
  function barLine(c) { return c ? 'BAR ' + c.bar + ' OF ' + c.loop : ''; }
  /** The key in words, or a calm word when unknown. Pure. */
  function keyWords(v) { return v && v.key && v.key.words ? v.key.words : (v && v.deck ? 'KEY NOT KNOWN' : ''); }
  /** The keys that sit well with it, in the synth's terms: "FITS: KEY C# MINOR · KEY F# MAJOR". Pure. */
  function fitsLine(v) {
    const f = v && v.key && Array.isArray(v.key.fits) ? v.key.fits.slice(1) : [];
    return f.length ? 'ALSO FITS: ' + f.map(x => 'KEY ' + x.knob + ' ' + x.scale).join(' · ') : '';
  }
  /** The synth's KEY setting for the track now: "KEY E (MAJOR)" style: "SET KEY: E MAJOR". Pure. */
  function setLine(v, fm1) {
    if (!v || !v.key) return '';
    // #324: on the FM-1 the box's notes are in key already; its own KEY only matters for its own keys (Jan 1 read as a contradiction)
    return fm1 ? 'PLAYING THE FM-1\'S OWN KEYS TOO? SET ITS KEY TO ' + v.key.knob + ', ' + v.key.scale : 'SET THE SYNTH TO KEY ' + v.key.knob + ', ' + v.key.scale;
  }
  /** #311 follow-up KEYS SHOWN AS: AS BEFORE / BOTH = "C MINOR (5A)", CAMELOT = "5A", MUSICAL = "C MINOR". Pure. */
  function jamKey(k) {
    const m = typeof KeyShow !== 'undefined' ? KeyShow.mode() : 'before';
    return m === 'camelot' && k.camelot ? k.camelot : m === 'musical' ? k.words : k.words + ' (' + k.camelot + ')';
  }
  /** The one-line strip for the dashboard. Pure. */
  function strip(v, now) {
    if (!v || !v.on) return '';
    const parts = ['JAM'];
    if (v.key) parts.push(jamKey(v.key));
    const c = counter(beatsNow(v, now), v.loop);
    if (c && v.deckPlaying) parts.push(c.beat + '/4 · BAR ' + c.bar + '/' + c.loop);
    if (v.health) parts.push(v.health); // the corner window cuts the end: the synth's health before the extras
    if (v.section) parts.push(v.section);
    if (v.dropIn) parts.push('DROP IN ' + v.dropIn);
    if (v.next && v.next.line) parts.push(v.next.line);
    return parts.join(' · ');
  }
  const DONT = "Don't press PLAY on the synth: GHOST LINK starts and stops it with the deck.";
  /** A pretend jam (?jam=test): made-up keys, 124 BPM, the beat moving. Pure. */
  function demo(now, t0) {
    return { on: true, now, health: 'FM-1 FOLLOWING 124.0', playing: true, loop: 16, deck: 1, deckPlaying: true, bpm: 124,
      beat: (now - t0) * 124 / 60000 + 18.5, section: 'BUILD', dropIn: 8,
      key: { raw: '9A', words: 'E MINOR', camelot: '9A', knob: 'E', scale: 'MINOR',
        fits: [{ words: 'E MINOR', knob: 'E', scale: 'MINOR', camelot: '9A' }, { words: 'G MAJOR', knob: 'G', scale: 'MAJOR', camelot: '9B' },
          { words: 'A MINOR', knob: 'A', scale: 'MINOR', camelot: '8A' }, { words: 'B MINOR', knob: 'B', scale: 'MINOR', camelot: '10A' }] },
      next: { deck: 2, line: 'NEXT: D MINOR - TURN KEY TO D', fits: false, key: { words: 'D MINOR', camelot: '7A', knob: 'D', scale: 'MINOR' } },
      layers: ['DRUMMER', 'ROOM MOVES'], phones: 'SAM ON DRUMS', lastTime: 'LAST TIME: DARK STAB', try: 'TRY THIS: TWO NOTES. NO MORE.',
      fm1Key: 'KEY E, SCALE MINOR', board: [{ game: 'HIT THE ONE', initials: 'AB', score: 93 }] }; // #308
  }
  /** #303: what's playing besides the clock, in a line: "DRUMMER, DRONE / SAM ON DRUMS / PAUSED". Pure. */
  function extrasLine(v) {
    if (!v || !v.on) return '';
    const p = [];
    if (v.paused) p.push('PANIC: ALL QUIET');
    if (Array.isArray(v.layers) && v.layers.length) p.push(v.layers.join(', '));
    if (v.factor) p.push(v.factor + ' TIME CLOCK');
    if (v.phones) p.push('PADS: ' + v.phones);
    return p.join(' / ');
  }
  /** #303: the one-tap clock cycle NORMAL, HALF, DOUBLE. Pure. */
  function nextFactor(f) { return f === 1 ? 0.5 : f === 0.5 ? 2 : 1; }
  function factorWord(f) { return f === 0.5 ? 'HALF' : f === 2 ? 'DOUBLE' : 'NORMAL'; }
  /** #303: the FM-1 setup steps in plain words. */
  const SETUP = { bass: 'On the FM-1: GLOBAL, set BASS CH to 2 (then hold SEQ + GLO on a lane to make it BASS).',
    cc: 'GLOBAL > MIDI OUT > CC: ON, so the page shows the knobs you turn.',
    switch: 'On the SEQ page, set SWITCH to BAR (patterns change on the bar line).',
    play: 'Leave PLAY alone: pressing it takes the clock lead from GHOST LINK.' };
  // #307 GHOST BAND: the band's one line ("GHOST BAND: HOUSE, DROP"), '' when it's off. Pure.
  const BAND_PARTS = [['bass', 'BASS'], ['chords', 'CHORDS'], ['arp', 'ARP'], ['drums', 'DRUMS'], ['fx', 'FX']];
  function bandLine(b) {
    if (!b || !b.on) return '';
    const held = (b.held || []).map(x => String(x).toUpperCase());
    return 'GHOST BAND: ' + (b.style || 'HOUSE') + (b.section ? ', ' + b.section : '') + (held.length ? ' (YOURS: ' + held.join(', ') + ')' : '');
  }
  const PURE = { beatsNow, counter, barLine, keyWords, fitsLine, setLine, strip, demo, DONT, extrasLine, nextFactor, factorWord, SETUP, bandLine, BAND_PARTS };
  if (typeof document === 'undefined') return PURE;

  const q = location.search;
  if (/[?&]jam=0\b/.test(q)) return Object.assign({ start() {} }, PURE);
  const testing = /[?&]jam=test\b/.test(q), t0 = Date.now();
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const set = (e, t) => { if (e && e.textContent !== t) e.textContent = t; };
  const css = document.createElement('style');
  css.textContent = `
    .jam-line[hidden], .jam-big [hidden], .jam-card [hidden] { display: none !important; }
    .jam-line { display: block; margin: 8px 16px 0; padding: 4px 10px; border-left: 3px solid var(--fg, #fff); font-weight: 600; letter-spacing: .06em;
      font-variant-numeric: tabular-nums; color: var(--fg, #fff); text-decoration: none; overflow-wrap: anywhere; }
    body.ln-small .jam-line { margin: 3px 10px 0; padding: 1px 8px; font-size: 12px; line-height: 16px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .jam-big { display: grid; gap: 6px; font-variant-numeric: tabular-nums; }
    .jam-big .jk { font-size: 34px; font-weight: 700; letter-spacing: .06em; line-height: 1.1; overflow-wrap: anywhere; }
    .jam-big .jc { color: var(--grey, #9a9a9a); font-size: 14px; letter-spacing: .1em; }
    .jam-big .jbeats { display: flex; gap: 6px; }
    .jam-big .jbeats span { flex: 1; text-align: center; border: 2px solid var(--line, #333); padding: 4px 0; font-size: 22px; font-weight: 700; color: var(--grey, #9a9a9a); }
    .jam-big .jbeats span.on { border-color: var(--fg, #fff); color: var(--bg, #000); background: var(--fg, #fff); }
    .jam-big .jrow { display: flex; flex-wrap: wrap; gap: 4px 24px; font-weight: 600; letter-spacing: .06em; }
    .jam-big .jnext { font-weight: 600; letter-spacing: .04em; overflow-wrap: anywhere; }
    .jam-big .jfits, .jam-big .jset, .jam-big .jdont { color: var(--grey, #9a9a9a); font-size: 13px; letter-spacing: .02em; overflow-wrap: anywhere; }
    .jam-big .jhealth { font-weight: 600; letter-spacing: .06em; overflow-wrap: anywhere; }
    .jam-card .jam-row { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; margin: 6px 0; }
    .jam-card label { font-size: 11px; letter-spacing: .08em; color: var(--grey, #9a9a9a); }
    .jam-card .jam-map { display: grid; grid-template-columns: max-content 5em 5em; gap: 4px 8px; align-items: center; margin: 6px 0; }
    .jam-card .jam-map input, .jam-card .jam-knob input { width: 4.5em; }
    .jam-card .jam-knob { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; margin: 4px 0; }
    .jam-card .jam-knob span { min-width: 6.5em; font-size: 12px; letter-spacing: .06em; }
    .jam-card select { max-width: 100%; }
    .jam-first { border: 2px solid var(--fg, #fff); padding: 8px 10px; margin: 6px 0; }
    .jam-first .jf-t, .jam-first-dash .jf-t { font-weight: 700; letter-spacing: .06em; }
    .jam-first-dash { white-space: normal !important; }
    .jam-first-dash .jam-row { display: flex; flex-wrap: wrap; gap: 6px; margin: 4px 0; }
    .jam-first-dash .note { font-size: 12px; font-weight: 400; }
    .jam-card .jam-warn { color: var(--warn, #ffb000); }
    .jam-card .jam-step { flex: 1 1 16em; font-size: 12px; letter-spacing: .02em; }
    .jam-card .jam-res { font-size: 12px; font-weight: 700; letter-spacing: .06em; }
    .jam-card .jam-link { font-size: 12px; overflow-wrap: anywhere; user-select: all; }
    .jam-booth { display: grid; grid-template-columns: repeat(auto-fill, minmax(120px, 1fr)); gap: 8px; }
    .jam-booth button, .jam-booth a { min-height: 56px; font-size: 16px; font-weight: 700; letter-spacing: .06em; display: flex; align-items: center; justify-content: center; text-align: center; }
    .jam-booth .on { background: var(--fg, #fff); color: var(--bg, #000); }`;
  document.head.appendChild(css);
  // #308 JAM round 3 (jam308.js): KEY ON THE FM-1, NEW KEY, the board line, links to FM-1 SETUP / GAMES / CONTROLLER
  if (!window.Jam308) { const s308 = document.createElement('script'); s308.src = 'jam308.js'; s308.async = true; document.head.appendChild(s308); }
  const with308 = (fn, n) => { if (window.Jam308) fn(window.Jam308); else if ((n || 0) < 20) setTimeout(() => with308(fn, (n || 0) + 1), 300); };

  let v = null, ov = null, skew = 0;
  const boxNow = () => Date.now() - skew;
  async function load(owner) {
    if (testing && !owner) { v = demo(Date.now(), t0); return; }
    const t1 = Date.now();
    try {
      const r = await fetch('/api/jam' + (owner ? '?owner=1' : ''), { cache: 'no-store' });
      if (!r.ok) return;
      const j = await r.json(), t2 = Date.now();
      if (typeof j.now === 'number') skew = (t1 + t2) / 2 - j.now;
      if (owner) ov = j;
      if (!testing) v = j; else v = demo(Date.now(), t0);
      if (j.keysShown && typeof KeyShow !== 'undefined' && !(typeof S !== 'undefined' && S.status)) KeyShow.set(j.keysShown); // #311 follow-up: a JAM page of its own
    } catch (e) { /* keep the last reading */ }
  }

  /** The big view (STATUS card's top and jam.html). */
  function bigView(host) {
    const box = el('div', 'jam-big'); box.setAttribute('aria-live', 'polite');
    const k = el('div', 'jk'), c = el('div', 'jc'), beats = el('div', 'jbeats'), row = el('div', 'jrow');
    const bar = el('span'), sec = el('span'), drop = el('span');
    row.append(bar, sec, drop);
    const b4 = [1, 2, 3, 4].map(i => { const s = el('span', null, String(i)); beats.appendChild(s); return s; });
    const set1 = el('div', 'jset'), fits = el('div', 'jfits'), next = el('div', 'jnext'), health = el('div', 'jhealth'), dont = el('div', 'jdont', DONT);
    const extra = el('div', 'jhealth'), tryL = el('div', 'jfits'), last = el('div', 'jfits'); // #303
    box.append(k, c, beats, row, set1, fits, next, health, extra, last, tryL, dont);
    host.appendChild(box);
    let d308 = null; with308(J3 => { d308 = J3.big(box); }); // #308
    return () => {
      const on = !!(v && v.on);
      box.hidden = !on;
      if (!on) return;
      if (d308) d308(v); // #308
      // #311 follow-up KEYS SHOWN AS: CAMELOT = 5A big, the words under it (the synth's KEY needs them); MUSICAL = the
      // words only; AS BEFORE / BOTH = the words big, Camelot and the player's own under them
      const km = typeof KeyShow !== 'undefined' ? KeyShow.mode() : 'before';
      set(k, (km === 'camelot' && v.key && v.key.camelot) || keyWords(v) || 'PLAY A DECK');
      set(c, !v.key ? '' : km === 'camelot' ? v.key.words : v.key.camelot + (v.key.raw && v.key.raw !== v.key.camelot ? ' · ' + v.key.raw : ''));
      c.hidden = !v.key || km === 'musical';
      const ct = v.deckPlaying ? counter(beatsNow(v, boxNow()), v.loop) : null;
      b4.forEach((s, i) => s.classList.toggle('on', !!ct && ct.beat === i + 1));
      beats.hidden = !v.deck;
      set(bar, ct ? barLine(ct) : (v.deck ? 'DECK ' + v.deck + ' PAUSED' : ''));
      set(sec, v.section || ''); sec.hidden = !v.section;
      set(drop, v.dropIn ? 'DROP IN ' + v.dropIn : ''); drop.hidden = !v.dropIn;
      set(set1, setLine(v, document.body.classList.contains('jam-out-fm1'))); set1.hidden = !v.key;
      set(fits, fitsLine(v)); fits.hidden = !fitsLine(v);
      set(next, v.next && v.next.line ? v.next.line : ''); next.hidden = !(v.next && v.next.line);
      set(health, v.health || ''); health.hidden = !v.health;
      const ex = extrasLine(v); set(extra, ex); extra.hidden = !ex;
      set(last, v.lastTime || ''); last.hidden = !v.lastTime;
      set(tryL, v.try || ''); tryL.hidden = !v.try;
    };
  }


  // ---------- #303 part 2 on the owner's card: first run, setup CHECKs, layers, PADS LINK, PANIC ----------
  /** A calm card when a synth is plugged in and JAM is off (owner only; one tap turns JAM on, never by itself). */
  function firstRunCard(host, send) {
    const box = el('div', 'jam-first'); box.hidden = true; box.setAttribute('role', 'status');
    const t = el('div', 'jf-t', ''), yes = el('button', null, 'YES, TURN JAM ON'), no = el('button', 'mini', 'NOT NOW');
    yes.type = 'button'; no.type = 'button'; yes.id = 'jamFirstYes';
    yes.addEventListener('click', () => send({ on: true }));
    no.addEventListener('click', () => send({}, '/api/jam/firstrun'));
    const r = el('div', 'jam-row'); r.append(yes, no);
    box.append(t, r, el('div', 'note', 'It follows the deck the room hears: tempo, start / stop, the bar. Nothing else plays until you turn it on.'));
    host.appendChild(box);
    return j => { const seen = j && j.firstRun; box.hidden = !seen; if (seen) set(t, 'A SYNTH (' + seen + '). JAM WITH THE DECKS?'); };
  }
  function kitCard(host, send) {
    const wrap = el('div', 'jam-kit');
    const clash = el('div', 'note jam-warn'); clash.hidden = true; wrap.appendChild(clash);
    // #309 one way in: OPEN BIG (jam.html) has SOUND, PADS, DRUMS, TAKES, GAMES and SETUP as tabs; the card keeps PANIC
    const links = el('div', 'jam-row');
    const panic = el('button', 'mini', 'PANIC'); panic.type = 'button'; panic.id = 'jamPanic';
    links.appendChild(panic);
    wrap.appendChild(links);
    bandRow(wrap); // #307 GHOST BAND: PLAY ALONG
    wrap.appendChild(el('div', 'note', 'Each of these is off until you turn it on. OPEN BIG has the rest as tabs: SOUND moves the synth\'s knobs (and lets the room move them), PADS plays notes that are always in the key, DRUMS plays its drum machine from the track, TAKES writes down what you play.'));
    // setup
    const setup = el('div', 'jam-setup'); wrap.appendChild(setup);
    const rows = {};
    Object.keys(SETUP).forEach(k => {
      const r = el('div', 'jam-knob'), w = el('span', 'jam-step', SETUP[k]), res = el('span', 'jam-res', ''), b = el('button', 'mini', 'CHECK');
      b.type = 'button'; b.addEventListener('click', () => send({ step: k }, '/api/jam/check'));
      r.append(w, b, res); setup.appendChild(r); rows[k] = res;
    });
    // switches
    const sw = el('div', 'jam-row'); wrap.appendChild(sw);
    const tg = {};
    [['drummer', 'DRUMMER'], ['drone', 'DRONE'], ['impact', 'IMPACT ON THE DROP'], ['riser', 'RISER'], ['takes', 'GHOST TAKES'],
      ['autoRecall', 'TRACK MEMORY: LOAD BY ITSELF'], ['sectionScenes', 'SCENES ON SECTIONS'], ['tryThis', 'TRY THIS'], ['challenges', 'CHALLENGES']].forEach(x => {
      const b = el('button', 'mini', x[1] + ': OFF'); b.type = 'button'; b.dataset.k = x[0]; b.dataset.w = x[1];
      b.addEventListener('click', () => send({ [x[0]]: !(b.dataset.on === '1') }, '/api/jam/kit'));
      tg[x[0]] = b; sw.appendChild(b);
    });
    const sel = (label, opts, key, num) => {
      const l = el('label', null, label + ' '), s1 = el('select'); s1.setAttribute('aria-label', label);
      opts.forEach(o => { const x = el('option', null, o[1]); x.value = String(o[0]); s1.appendChild(x); });
      s1.addEventListener('change', () => send({ [key]: num ? Number(s1.value) : s1.value }, '/api/jam/kit'));
      l.appendChild(s1); return [l, s1];
    };
    const r2 = el('div', 'jam-row'); wrap.appendChild(r2);
    const chs = []; for (let n = 1; n <= 16; n++) chs.push([n, String(n)]);
    const [fl, fs] = sel('CLOCK', [[1, 'NORMAL'], [0.5, 'HALF'], [2, 'DOUBLE']], 'factor', true);
    const [ql, qs] = sel('PADS SNAP', [[16, '16THS'], [8, '8THS'], [0, 'OFF']], 'quantize', true);
    const [ml, ms] = sel('PADS PLAY', [['key', "THE TRACK'S SCALE"], ['penta', 'PENTATONIC'], ['safe', 'SAFE NOTES']], 'padMode', false);
    const [bl, bs] = sel('BASS CH', chs, 'bassCh', true);
    const [dl, ds] = sel('DRUM CH', chs, 'drumCh', true);
    r2.append(fl, ql, ml, bl, dl);
    // scenes on sections
    const scn = el('div', 'jam-map'); scn.hidden = true; wrap.appendChild(scn);
    // PADS LINK
    const pl = el('div', 'jam-row'); wrap.appendChild(pl);
    const plb = el('button', 'mini', 'PADS LINK: CLOSED'); plb.type = 'button'; plb.id = 'jamPadLink';
    const plu = el('span', 'jam-link', '');
    plb.addEventListener('click', () => send({ open: plb.dataset.on !== '1' }, '/api/jam/padlink'));
    pl.append(plb, plu);
    wrap.appendChild(el('div', 'note', 'PADS LINK: up to 4 phones each take a part (SYNTH, BASS, DRUMS, FX) and play pads in the key. They can\'t change anything else. Closes at END OF NIGHT.'));
    host.appendChild(wrap);
    let paused = false;
    panic.addEventListener('click', () => send(paused ? { resume: true } : {}, '/api/jam/panic'));
    return (j, linkPath) => {
      const o = j && j.owner; if (!o) return;
      const k = o.kit || {};
      wrap.hidden = !o.on;
      const cl = (o.knobClash || []).join(' / ');
      clash.hidden = !cl; set(clash, cl ? 'FOLLOW KNOBS: ' + cl + '. Pick other CCs (3, 9 and 52 are free on the FM-1), or use SOUND\'s room moves instead.' : '');
      setup.hidden = o.map !== 'FM-1 / SHRUB';
      const done = (o.setup && o.setup.done) || {};
      Object.keys(rows).forEach(x => set(rows[x], o.setup && o.setup.listening === x ? 'LISTENING...' : (done[x] || '')));
      Object.keys(tg).forEach(x => { const on = !!k[x]; tg[x].dataset.on = on ? '1' : '0'; set(tg[x], tg[x].dataset.w + ': ' + (on ? 'ON' : 'OFF')); tg[x].classList.toggle('on', on); });
      [[fs, k.factor], [qs, k.quantize], [ms, k.padMode], [bs, k.bassCh], [ds, k.drumCh]].forEach(x => { if (document.activeElement !== x[0] && x[1] != null) x[0].value = String(x[1]); });
      paused = !!j.paused;
      set(panic, paused ? 'RESUME' : 'PANIC'); panic.classList.toggle('on', paused);
      plb.dataset.on = o.padLink ? '1' : '0';
      set(plb, 'PADS LINK: ' + (o.padLink ? 'OPEN (CLOSE)' : 'CLOSED (OPEN)'));
      if (linkPath) plu.dataset.path = linkPath;
      set(plu, o.padLink && plu.dataset.path ? location.origin + plu.dataset.path + (j.phones ? '  ' + j.phones : '') : '');
      // scenes on sections: a scene per part of the song
      scn.hidden = !k.sectionScenes;
      const sig = (o.scenes || []).join('|') + '#' + (o.sections || []).join('|');
      if (scn.dataset.sig !== sig) {
        scn.dataset.sig = sig; scn.textContent = '';
        scn.append(el('label', null, 'PART'), el('label', null, 'SCENE'), el('span'));
        (o.sections || []).forEach(sec => {
          const s1 = el('select'); s1.dataset.sec = sec; s1.setAttribute('aria-label', 'Scene for ' + ((o.sectionWords || {})[sec] || sec));
          const z = el('option', null, 'LEAVE IT'); z.value = ''; s1.appendChild(z);
          (o.scenes || []).forEach(n => { const x = el('option', null, n); x.value = n; s1.appendChild(x); });
          s1.addEventListener('change', () => send({ sceneFor: { [sec]: s1.value } }, '/api/jam/kit'));
          scn.append(el('span', null, (o.sectionWords || {})[sec] || sec), s1, el('span'));
        });
      }
      scn.querySelectorAll('select').forEach(s1 => { if (document.activeElement !== s1) s1.value = (k.sceneFor || {})[s1.dataset.sec] || ''; });
    };
  }

  // ---------- #307 GHOST BAND: a small PLAY ALONG row (GET / POST /api/jam/band). The start screen's big button is
  // GHOST SYNTH's (builder A); this is the card's switch, style and parts. ----------
  function bandRow(host, opt) {
    const o9 = opt || {}; // #309 {noGo: the big PLAY ALONG is jam.html's own; onState(b): it hears the band's state}
    const wrap = el('div', 'jam-band'); wrap.hidden = true;
    const r1 = el('div', 'jam-row');
    const go = el('button', null, 'PLAY ALONG: OFF'); go.type = 'button'; go.id = 'jamBand';
    const lab = el('label', null, 'STYLE '), sel = el('select'); sel.id = 'jamBandStyle'; sel.setAttribute('aria-label', 'Style');
    lab.appendChild(sel);
    const rnd = el('button', 'mini', 'RANDOMIZE'); rnd.type = 'button';
    r1.append(go, lab, rnd);
    if (o9.noGo) go.hidden = true;
    const r2 = el('div', 'jam-row'), pt = {};
    BAND_PARTS.forEach(x => { const b = el('button', 'mini', x[1]); b.type = 'button'; b.dataset.k = x[0]; pt[x[0]] = b; r2.appendChild(b); });
    const line = el('div', 'note'); line.setAttribute('role', 'status');
    wrap.append(r1, r2, line, el('div', 'note jhelp', 'PLAY ALONG: the box plays with the track, in key and on the beat, quiet in the intro and all in on the drop. Tap a part to leave it out.'));
    host.appendChild(wrap);
    let b = {};
    const send = async body => {
      if (testing) return;
      try {
        const res = await fetch('/api/jam/band', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
        const j = await res.json().catch(() => ({}));
        if (res.ok) b = j;
        line.dataset.auto = '0';
        set(line, res.ok ? (j.said || '') : (j.error || "That needs the owner's password."));
        setTimeout(() => { line.dataset.auto = '1'; draw(); }, 6000);
        draw();
      } catch (e) { set(line, 'No answer from the box.'); }
    };
    go.addEventListener('click', () => send({ on: !b.on }));
    rnd.addEventListener('click', () => send({ randomize: true }));
    sel.addEventListener('change', () => send({ style: sel.value }));
    Object.keys(pt).forEach(k => pt[k].addEventListener('click', () => send({ parts: { [k]: !(b.parts && b.parts[k]) } })));
    function draw() {
      wrap.hidden = !b.jam;
      set(go, 'PLAY ALONG: ' + (b.on ? 'ON' : 'OFF')); go.classList.toggle('on', !!b.on);
      const styles = b.styles || [];
      if (sel.dataset.k !== styles.join('|')) { sel.dataset.k = styles.join('|'); sel.textContent = ''; styles.forEach(x => { const o = el('option', null, x); o.value = x; sel.appendChild(o); }); }
      if (document.activeElement !== sel && b.style) sel.value = b.style;
      Object.keys(pt).forEach(k => { const on = !!(b.parts && b.parts[k]); pt[k].classList.toggle('on', on); pt[k].setAttribute('aria-pressed', on ? 'true' : 'false'); });
      if (line.dataset.auto !== '0') set(line, bandLine(b));
      if (o9.onState) { try { o9.onState(b); } catch (e) {} }
    }
    const look = async () => {
      if (testing) { b = { jam: true, on: true, style: 'HOUSE', section: 'DROP', styles: ['MINIMAL', 'HOUSE', 'TECHNO', 'DISCO', 'TRANCE', 'HALFTIME', 'BREAKS', 'WEIRD'], parts: { bass: true, chords: true, arp: false, drums: true, fx: true }, held: [] }; draw(); return; }
      try { b = await (await fetch('/api/jam/band', { cache: 'no-store' })).json(); draw(); } catch (e) {}
    };
    look();
    setInterval(() => { if (!document.hidden && wrap.isConnected) look(); }, 3000);
  }

  // ---------- the owner's card: STATUS → JAM WITH THE DECKS ----------
  function card() {
    const host = document.getElementById('jamBox');
    if (!host) return;
    host.classList.add('jam-card');
    let built = false, note = null, sw = null, devSel = null, loopSel = null, earlySel = null, chan = null, pat = null, kn = null, drawKit = null, drawFirst = null, linkPath = '';
    const seqIn = {}, drumIn = {}, ccIn = {};
    async function send(body, path) {
      let r;
      try { r = typeof post === 'function' ? await post(path || '/api/jam', body) : await fetch(path || '/api/jam', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); }
      catch (e) { if (note) note.textContent = 'No answer from the box.'; return; }
      if (!r || r.status === 401) return; // the lock opened; tap again once it's in
      const j = await r.json().catch(() => ({}));
      if (note) { note.textContent = r.ok ? (j.said || 'Saved.') : (j.error || "That needs the owner's password."); setTimeout(() => { if (note) note.textContent = ''; }, 8000); }
      if (r.ok) { if (j.link) linkPath = j.link; if (j.owner) { ov = j; if (!testing) v = j; } draw(); }
    }
    const num = s => s.value.trim() === '' ? '' : s.value.trim();
    function build() {
      if (built || !ov || !ov.owner) return;
      built = true;
      const o = ov.owner;
      drawFirst = firstRunCard(host, send); // #303
      host.appendChild(el('div', 'note', 'Plug a synth or drum machine into the box\'s USB. With JAM on it follows the deck the room hears: it starts when the deck starts, already in the right bar, keeps time, and stops when the deck pauses. Clock only, unless you turn on more below. Off until you turn it on.'));
      const draw1 = bigView(host);
      host._big = draw1;
      const r1 = el('div', 'jam-row');
      sw = el('button', null, 'JAM: OFF'); sw.type = 'button'; sw.id = 'jamSwitch';
      sw.addEventListener('click', () => send({ on: !(ov.owner && ov.owner.on) }));
      const open = el('a', 'btn mini', 'OPEN BIG'); open.href = 'jam.html'; open.target = '_blank'; open.rel = 'noopener';
      const tryIt = el('a', 'btn mini', 'TRY IT'); tryIt.href = 'jam.html?jam=test'; tryIt.target = '_blank'; tryIt.rel = 'noopener';
      r1.append(sw, open, tryIt); host.appendChild(r1);
      const r2 = el('div', 'jam-row');
      const l1 = el('label', null, 'SYNTH '); devSel = el('select'); devSel.id = 'jamDevice'; devSel.setAttribute('aria-label', 'Synth');
      devSel.addEventListener('change', () => send({ device: devSel.value }));
      l1.appendChild(devSel);
      const l2 = el('label', null, 'LOOP '); loopSel = el('select'); loopSel.id = 'jamLoop'; loopSel.setAttribute('aria-label', 'Loop length');
      (o.loops || [4, 8, 16]).forEach(n => { const x = el('option', null, n + ' BARS'); x.value = String(n); loopSel.appendChild(x); });
      loopSel.addEventListener('change', () => send({ loop: Number(loopSel.value) }));
      l2.appendChild(loopSel);
      const l3 = el('label', null, 'EARLY BY '); earlySel = el('select'); earlySel.id = 'jamEarly'; earlySel.setAttribute('aria-label', 'Early by');
      [0, 5, 10, 15, 20, 25, 30, 40, 50].forEach(n => { const x = el('option', null, n + ' MS'); x.value = String(n); earlySel.appendChild(x); });
      earlySel.addEventListener('change', () => send({ early: Number(earlySel.value) }));
      l3.appendChild(earlySel);
      r2.append(l1, l2, l3); host.appendChild(r2);
      host.appendChild(el('div', 'note', 'EARLY BY: if the synth sounds a little late against the decks, send its clock earlier. The synth\'s own SYNC DELAY can only make it later.'));
      // PATTERNS FOLLOW THE TRACK
      const r3 = el('div', 'jam-row');
      pat = el('button', 'mini', 'PATTERNS FOLLOW THE TRACK: OFF'); pat.type = 'button'; pat.id = 'jamPatterns';
      pat.addEventListener('click', () => send({ patterns: !(ov.owner && ov.owner.config.patterns) }));
      const l4 = el('label', null, 'MIDI CHANNEL '); chan = el('select'); chan.id = 'jamChannel'; chan.setAttribute('aria-label', 'MIDI channel');
      for (let n = 1; n <= 16; n++) { const x = el('option', null, String(n)); x.value = String(n); chan.appendChild(x); }
      chan.addEventListener('change', () => send({ channel: Number(chan.value) }));
      l4.appendChild(chan);
      r3.append(pat, l4); host.appendChild(r3);
      host.appendChild(el('div', 'note', 'The synth\'s sequence (CC 14) and drum pattern (CC 15) change with the song\'s part, just before the bar line. Set SWITCH to BAR on the synth. 0 = off, blank = leave it. Needs the song\'s parts from rekordbox.'));
      const map = el('div', 'jam-map');
      map.append(el('label', null, 'PART'), el('label', null, 'SEQUENCE'), el('label', null, 'DRUMS'));
      (o.sections || []).forEach(s => {
        const name = (o.sectionWords || {})[s] || s.toUpperCase();
        const a = el('input'); a.inputMode = 'numeric'; a.maxLength = 2; a.setAttribute('aria-label', name + ' sequence');
        const b = el('input'); b.inputMode = 'numeric'; b.maxLength = 1; b.setAttribute('aria-label', name + ' drum pattern');
        a.addEventListener('change', () => send({ seq: { [s]: num(a) } }));
        b.addEventListener('change', () => send({ drums: { [s]: num(b) } }));
        seqIn[s] = a; drumIn[s] = b;
        map.append(el('span', null, name), a, b);
      });
      host.appendChild(map);
      // FOLLOW KNOBS
      const r4 = el('div', 'jam-row');
      kn = el('button', 'mini', 'FOLLOW KNOBS: OFF'); kn.type = 'button'; kn.id = 'jamKnobs';
      kn.addEventListener('click', () => send({ knobs: !(ov.owner && ov.owner.config.knobs) }));
      r4.appendChild(kn); host.appendChild(r4);
      host.appendChild(el('div', 'note', 'Three controls that move with the music: ENERGY (how loud this part is), THE BUILD (rises over the 8 bars before a drop, back to 0 at it) and the PART. Tap LEARN, then MIDI-learn the knob you want on the synth.'));
      const words = { energy: 'ENERGY', build: 'THE BUILD', section: 'PART' };
      (o.knobs || []).forEach(k => {
        const row = el('div', 'jam-knob');
        const i = el('input'); i.inputMode = 'numeric'; i.maxLength = 3; i.setAttribute('aria-label', (words[k] || k) + ' CC number');
        i.addEventListener('change', () => send({ cc: { [k]: num(i) } }));
        const lb = el('button', 'mini', 'LEARN'); lb.type = 'button';
        lb.addEventListener('click', () => send({ knob: k }, '/api/jam/learn'));
        ccIn[k] = i;
        row.append(el('span', null, (words[k] || k) + ' CC'), i, lb);
        host.appendChild(row);
      });
      drawKit = kitCard(host, send); // #303 part 2
      note = el('div', 'note'); note.id = 'jamNote'; note.setAttribute('role', 'status'); host.appendChild(note);
    }
    function draw() {
      build();
      if (!built || !ov || !ov.owner) return;
      const o = ov.owner, c = o.config || {};
      set(sw, 'JAM: ' + (o.on ? 'ON' : 'OFF'));
      sw.classList.toggle('on', !!o.on);
      // the synth picker: AUTO + what's plugged in (one someone else holds says who)
      const want = ['auto'].concat((o.ports || []).map(p => p.id)).join('|') + '#' + (o.ports || []).map(p => p.held || '').join('|');
      if (devSel.dataset.k !== want) {
        devSel.dataset.k = want; devSel.textContent = '';
        const a = el('option', null, 'AUTO (the synth plugged in)'); a.value = 'auto'; devSel.appendChild(a);
        (o.ports || []).forEach(p => { const x = el('option', null, p.name + (p.held ? ' (ON ' + p.held.toUpperCase() + ')' : '')); x.value = p.id; devSel.appendChild(x); });
      }
      if (document.activeElement !== devSel) devSel.value = c.device || 'auto';
      if (document.activeElement !== loopSel) loopSel.value = String(c.loop || 16);
      if (document.activeElement !== earlySel) earlySel.value = String(c.early || 0);
      if (document.activeElement !== chan) chan.value = String(c.channel || 1);
      set(pat, 'PATTERNS FOLLOW THE TRACK: ' + (c.patterns ? 'ON' : 'OFF'));
      set(kn, 'FOLLOW KNOBS: ' + (c.knobs ? 'ON' : 'OFF'));
      const show = x => (x == null || x < 0) ? '' : String(x);
      Object.keys(seqIn).forEach(s => {
        if (document.activeElement !== seqIn[s]) seqIn[s].value = show((c.seq || {})[s]);
        if (document.activeElement !== drumIn[s]) drumIn[s].value = show((c.drums || {})[s]);
      });
      Object.keys(ccIn).forEach(k => { if (document.activeElement !== ccIn[k]) ccIn[k].value = show((c.cc || {})[k]); });
      if (host._big) host._big();
      if (testing) { // ?jam=test: the first-run card and part 2's switches as they'd look with an FM-1 in
        if (drawFirst) drawFirst({ firstRun: 'FM-1' });
        if (drawKit) drawKit(Object.assign({}, ov, { owner: Object.assign({}, ov.owner, { on: true, map: 'FM-1 / SHRUB', padLink: true,
          setup: { done: { bass: 'BASS ON 2', cc: 'GOT IT, CC IS ON' } }, kit: { drummer: true, drone: false, takes: true, factor: 1, quantize: 16, padMode: 'key', bassCh: 2, drumCh: 10 } }), phones: 'SAM ON DRUMS' }), '/jam-pads.html#t=0123');
        return;
      }
      if (drawFirst) drawFirst(ov);
      if (drawKit) drawKit(ov, linkPath);
    }
    load(true).then(draw);
    setInterval(() => { if (!document.hidden && host.offsetParent !== null) load(true).then(draw); }, 3000);
    setInterval(() => { try { if (host._big && host.offsetParent !== null) host._big(); } catch (e) {} }, 100);
  }

  /** #303 the big one-thumb booth row on jam.html (the owner's phone; ?jam=test pretends). */
  async function booth(host) {
    let mine = testing;
    if (!mine) { try { const a = await (await fetch('/api/auth', { cache: 'no-store' })).json(); mine = !!(a && a.owner); } catch (e) {} }
    if (!mine) return;
    const row = el('div', 'jam-booth'); row.setAttribute('aria-label', 'JAM controls'); row.hidden = true;
    const said = el('div', 'note'); said.setAttribute('role', 'status');
    const b = (t, id) => { const x = el('button', null, t); x.type = 'button'; if (id) x.id = id; row.appendChild(x); return x; };
    const drum = b('DRUMMER', 'jamBoothDrums'), clock = b('CLOCK: NORMAL'), drone = b('DRONE'), hold = b('HOLD ON, THAT WAS GOOD'), last = b('LAST TIME'), panic = b('PANIC', 'jamBoothPanic');
    // #309 SOUND / PADS / DRUMS / TAKES are tabs now, and PLAY ALONG's band row sits with the big PLAY ALONG (jam3.js)
    host.after(row); row.after(said);
    let k = testing ? { drummer: true, factor: 1, drone: false } : {}, j0 = testing ? demo(Date.now(), t0) : {};
    const go = async (path, body) => {
      if (testing) return;
      try {
        const r = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
        const j = await r.json().catch(() => ({}));
        said.textContent = r.ok ? (j.said || '') : (j.error || "That needs the owner's password.");
        if (j.owner) { k = j.owner.kit || k; j0 = j; draw(); }
      } catch (e) { said.textContent = 'No answer from the box.'; }
    };
    drum.addEventListener('click', () => go('/api/jam/kit', { drummer: !k.drummer }));
    clock.addEventListener('click', () => go('/api/jam/kit', { factor: nextFactor(k.factor || 1) }));
    drone.addEventListener('click', () => go('/api/jam/kit', { drone: !k.drone }));
    hold.addEventListener('click', () => go('/api/jam/takes', { op: 'hold' }));
    last.addEventListener('click', () => go('/api/jam/memory', {}));
    panic.addEventListener('click', () => go('/api/jam/panic', j0.paused ? { resume: true } : {}));
    function draw() {
      row.hidden = !(j0 && j0.on);
      drum.classList.toggle('on', !!k.drummer); set(drum, 'DRUMMER: ' + (k.drummer ? 'ON' : 'OFF'));
      set(clock, 'CLOCK: ' + factorWord(k.factor || 1)); clock.classList.toggle('on', (k.factor || 1) !== 1);
      drone.classList.toggle('on', !!k.drone); set(drone, 'DRONE: ' + (k.drone ? 'ON' : 'OFF'));
      last.hidden = !j0.lastTime; set(last, j0.lastTime || 'LAST TIME');
      set(panic, j0.paused ? 'RESUME' : 'PANIC'); panic.classList.toggle('on', !!j0.paused);
    }
    const look = async () => { if (testing) { draw(); return; } try { const j = await (await fetch('/api/jam?owner=1', { cache: 'no-store' })).json(); j0 = j; k = (j.owner && j.owner.kit) || {}; draw(); } catch (e) {} };
    look();
    setInterval(() => { if (!document.hidden) look(); }, 2000);
  }

  /** #322: with {@code idle} (the dashboard's line), JAM off asks only every {@code idle} ms (was every second all night);
   *  JAM on (here or turned on elsewhere, seen at the next slow ask) asks every {@code ms} again. */
  function every(fn, ms, idle) {
    let asked = Date.now();
    load(false).then(() => { try { fn(); } catch (e) {} });
    setInterval(() => {
      if (document.hidden) return;
      if (idle && !(v && v.on) && Date.now() - asked < idle) return;
      asked = Date.now(); load(false);
    }, ms);
    setInterval(() => { try { fn(); } catch (e) {} }, 100);
  }

  function start(mode) {
    try {
      if (mode === 'dash') {
        const line = el('a', 'jam-line'); line.id = 'jamNow'; line.href = 'jam.html'; line.hidden = true; line.setAttribute('role', 'status');
        line.title = 'JAM WITH THE DECKS: tap for the big view';
        const at = document.getElementById('countdownNow') || document.getElementById('momentNow') || document.getElementById('boothAsks');
        if (at) at.after(line); else document.body.appendChild(line);
        every(() => {
          const t = strip(v, boxNow()); line.hidden = !t; set(line, t);
          // #303: the ghost wears headphones and nods while the synth plays (fun.js / surprises.js, GHOST SURPRISES only)
          const b = v && v.on && v.playing && v.deckPlaying ? beatsNow(v, boxNow()) : null;
          window.GLJam = b != null && v.bpm > 0 ? { bpm: v.bpm, beat: b } : null;
        }, 1000, 30000);
        card();
        // #303 the first-run card on the dashboard: only the owner sees it, only while JAM is off and a synth is in
        if (!testing) (async () => {
          try {
            const a = await (await fetch('/api/auth', { cache: 'no-store' })).json();
            if (!a || !a.owner) return;
            const host = el('div', 'jam-line jam-first-dash'); host.hidden = true;
            line.after(host);
            const sendFirst = async (body, path) => {
              try { await fetch(path || '/api/jam', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); } catch (e) {}
              look();
            };
            const draw1 = firstRunCard(host, sendFirst);
            const look = async () => {
              try { const j = await (await fetch('/api/jam?owner=1', { cache: 'no-store' })).json(); draw1(j); host.hidden = !j.firstRun; } catch (e) {}
            };
            look();
            setInterval(() => { if (!document.hidden) look(); }, 10000);
          } catch (e) { /* not the owner's phone */ }
        })();
      } else if (mode === 'page') {
        const host = document.getElementById('jamPage');
        if (!host) return;
        const off = document.getElementById('jamOff');
        const draw = bigView(host);
        every(() => { if (off) off.hidden = !!(v && v.on); draw(); }, 1000);
        booth(host);
      }
    } catch (e) { /* the page carries on */ }
  }
  return Object.assign({ start, bandRow }, PURE);
})();
if (typeof module !== 'undefined') module.exports = Jam;
