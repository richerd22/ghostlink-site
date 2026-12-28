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
  function setLine(v) { return v && v.key ? 'SET THE SYNTH TO KEY ' + v.key.knob + ', ' + v.key.scale : ''; }
  /** The one-line strip for the dashboard. Pure. */
  function strip(v, now) {
    if (!v || !v.on) return '';
    const parts = ['JAM'];
    if (v.key) parts.push(v.key.words + ' (' + v.key.camelot + ')');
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
      next: { deck: 2, line: 'NEXT: D MINOR - TURN KEY TO D', fits: false, key: { words: 'D MINOR', camelot: '7A', knob: 'D', scale: 'MINOR' } } };
  }
  const PURE = { beatsNow, counter, barLine, keyWords, fitsLine, setLine, strip, demo, DONT };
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
    .jam-card select { max-width: 100%; }`;
  document.head.appendChild(css);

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
    box.append(k, c, beats, row, set1, fits, next, health, dont);
    host.appendChild(box);
    return () => {
      const on = !!(v && v.on);
      box.hidden = !on;
      if (!on) return;
      set(k, keyWords(v) || 'PLAY A DECK');
      set(c, v.key ? v.key.camelot + (v.key.raw && v.key.raw !== v.key.camelot ? ' · ' + v.key.raw : '') : '');
      c.hidden = !v.key;
      const ct = v.deckPlaying ? counter(beatsNow(v, boxNow()), v.loop) : null;
      b4.forEach((s, i) => s.classList.toggle('on', !!ct && ct.beat === i + 1));
      beats.hidden = !v.deck;
      set(bar, ct ? barLine(ct) : (v.deck ? 'DECK ' + v.deck + ' PAUSED' : ''));
      set(sec, v.section || ''); sec.hidden = !v.section;
      set(drop, v.dropIn ? 'DROP IN ' + v.dropIn : ''); drop.hidden = !v.dropIn;
      set(set1, setLine(v)); set1.hidden = !v.key;
      set(fits, fitsLine(v)); fits.hidden = !fitsLine(v);
      set(next, v.next && v.next.line ? v.next.line : ''); next.hidden = !(v.next && v.next.line);
      set(health, v.health || ''); health.hidden = !v.health;
    };
  }

  // ---------- the owner's card: STATUS → JAM WITH THE DECKS ----------
  function card() {
    const host = document.getElementById('jamBox');
    if (!host) return;
    host.classList.add('jam-card');
    let built = false, note = null, sw = null, devSel = null, loopSel = null, earlySel = null, chan = null, pat = null, kn = null;
    const seqIn = {}, drumIn = {}, ccIn = {};
    async function send(body, path) {
      let r;
      try { r = typeof post === 'function' ? await post(path || '/api/jam', body) : await fetch(path || '/api/jam', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); }
      catch (e) { if (note) note.textContent = 'No answer from the box.'; return; }
      if (!r || r.status === 401) return; // the lock opened; tap again once it's in
      const j = await r.json().catch(() => ({}));
      if (note) { note.textContent = r.ok ? (j.said || 'Saved.') : (j.error || "That needs the owner's password."); setTimeout(() => { if (note) note.textContent = ''; }, 8000); }
      if (r.ok) { ov = j; if (!testing) v = j; draw(); }
    }
    const num = s => s.value.trim() === '' ? '' : s.value.trim();
    function build() {
      if (built || !ov || !ov.owner) return;
      built = true;
      const o = ov.owner;
      host.appendChild(el('div', 'note', 'Plug a synth or drum machine into the box\'s USB. With JAM on it follows the deck the room hears: it starts when the deck starts, already in the right bar, keeps time, and stops when the deck pauses. Clock only: never a note. Off until you turn it on.'));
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
    }
    load(true).then(draw);
    setInterval(() => { if (!document.hidden && host.offsetParent !== null) load(true).then(draw); }, 3000);
    setInterval(() => { try { if (host._big && host.offsetParent !== null) host._big(); } catch (e) {} }, 100);
  }

  function every(fn, ms) {
    load(false).then(() => { try { fn(); } catch (e) {} });
    setInterval(() => { if (!document.hidden) load(false); }, ms);
    setInterval(() => { try { fn(); } catch (e) {} }, 100);
  }

  function start(mode) {
    try {
      if (mode === 'dash') {
        const line = el('a', 'jam-line'); line.id = 'jamNow'; line.href = 'jam.html'; line.hidden = true; line.setAttribute('role', 'status');
        line.title = 'JAM WITH THE DECKS: tap for the big view';
        const at = document.getElementById('countdownNow') || document.getElementById('momentNow') || document.getElementById('boothAsks');
        if (at) at.after(line); else document.body.appendChild(line);
        every(() => { const t = strip(v, boxNow()); line.hidden = !t; set(line, t); }, 1000);
        card();
      } else if (mode === 'page') {
        const host = document.getElementById('jamPage');
        if (!host) return;
        const off = document.getElementById('jamOff');
        const draw = bigView(host);
        every(() => { if (off) off.hidden = !!(v && v.on); draw(); }, 1000);
      }
    } catch (e) { /* the page carries on */ }
  }
  return Object.assign({ start }, PURE);
})();
if (typeof module !== 'undefined') module.exports = Jam;
