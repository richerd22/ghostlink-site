'use strict';
/*
 * #303 JAM part 2 pages (core/JamKit + web/JamRoutes). GHOST LINK's own black / mono look: the signal goes left to
 * right, big knobs with their values, drag a source onto a knob and watch its ring move.
 *   Jam2.page('sound')  jam-sound.html: SIMPLE (BRIGHT DIRT SPACE MOVE PUNCH WIDE + MACRO 1-4), DEEP (every setting in
 *                       groups, a long press explains it), ROOM MOVES (source, amount, setting, curve), presets.
 *   Jam2.page('pads')   jam-pads.html: SYNTH / BASS / DRUMS / FX pads, only notes in the track's key, put on the 16th
 *                       by the box. Opened by the owner, or by a PADS LINK (#t=...): name + part first.
 *   Jam2.page('drums')  jam-drums.html: GHOST DRUMMER's switches and your own 16-step grooves.
 *   Jam2.page('takes')  jam-takes.html: HOLD ON, THAT WAS GOOD; the takes; PLAY / KEEP / RENAME / .MID / DELETE.
 * ?jam=test on any of them shows a pretend synth (made-up values) on that screen only and sends nothing.
 * Text nodes only. Own file: if it fails, every other page carries on. Pure parts run under Node (src/test/js/jam303.test.js).
 */
const Jam2 = (() => {
  /** A knob's angle for a value 0-127: -135 (0) to +135 degrees (127). Pure. */
  function angle(v) { return -135 + 270 * Math.max(0, Math.min(127, Number(v) || 0)) / 127; }
  /** An SVG arc from angle a0 to a1 (degrees, 0 = up, clockwise). Pure. */
  function arc(cx, cy, r, a0, a1) {
    const p = a => { const t = (a - 90) * Math.PI / 180; return [cx + r * Math.cos(t), cy + r * Math.sin(t)]; };
    if (a1 < a0) { const x = a0; a0 = a1; a1 = x; }
    if (a1 - a0 < 0.5) a1 = a0 + 0.5;
    const s = p(a0), e = p(a1), big = a1 - a0 > 180 ? 1 : 0;
    return 'M' + s[0].toFixed(2) + ' ' + s[1].toFixed(2) + ' A' + r + ' ' + r + ' 0 ' + big + ' 1 ' + e[0].toFixed(2) + ' ' + e[1].toFixed(2);
  }
  /** A drag of dy pixels (up = more) from value v: 160 px = the whole range. Pure. */
  function drag(v, dy) { return Math.max(0, Math.min(127, Math.round(v - dy * 127 / 160))); }
  /** The pads' notes (the box checks them again): root pitch class, scale steps, MIDI octave, how many. Pure. */
  function padNotes(root, scale, octave, count) {
    const out = [], sc = Array.isArray(scale) && scale.length ? scale : [0, 3, 5, 7, 10];
    const base = 12 * (Math.max(0, Math.min(8, octave)) + 1) + (root || 0);
    for (let i = 0; i < count; i++) out.push(Math.min(127, base + 12 * Math.floor(i / sc.length) + sc[i % sc.length]));
    return out;
  }
  const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  /** 57 = "A3". Pure. */
  function noteName(n) { return NAMES[((n % 12) + 12) % 12] + (Math.floor(n / 12) - 1); }
  /** Where a tap landed on a pad: 0 (bottom, soft) .. 1 (top, hard). Pure. */
  function velY(clientY, top, height) { return height > 0 ? Math.max(0, Math.min(1, 1 - (clientY - top) / height)) : 0.6; }
  /** A groove step tapped: off, soft, mid, hard, off. Pure. */
  function nextStep(v) { return ((Number(v) || 0) + 1) % 4; }
  /** An empty groove: each voice 16 zeros. Pure. */
  function emptyGroove(voices) { const g = {}; (voices || []).forEach(v => { g[v] = new Array(16).fill(0); }); return g; }
  /** "+40" / "-25" / "0". Pure. */
  function amt(a) { return (a > 0 ? '+' : '') + a; }
  /** "2 MIN AGO" / "AT 23:14". Pure. */
  function when(at, now) {
    const d = Math.max(0, now - at), m = Math.floor(d / 60000);
    if (m < 1) return 'JUST NOW';
    if (m < 60) return m + ' MIN AGO';
    const t = new Date(at);
    return 'AT ' + String(t.getHours()).padStart(2, '0') + ':' + String(t.getMinutes()).padStart(2, '0');
  }

  /** Pretend data for ?jam=test (made-up values, never a real track). Pure. */
  function demoSound() {
    const P = (id, cc, group, label, help, def) => ({ id, cc, group, label, help, lo: 0, hi: 127, max: 127, def });
    const params = [
      P('wtA', 20, 'OSC', 'WAVE A', 'WAVE A: which shape oscillator A plays.', 30), P('levA', 24, 'OSC', 'LEVEL A', 'LEVEL A: how loud oscillator A is.', 100),
      P('sub', 26, 'OSC', 'SUB', 'SUB: a low tone under the sound.', 40), P('detA', 28, 'OSC', 'DETUNE A', 'DETUNE A: voices spread apart.', 20),
      P('level', 7, 'OSC', 'LEVEL', 'LEVEL: never above your LEVEL CAP.', 100),
      P('cutoff', 74, 'FILTER', 'CUTOFF', 'CUTOFF: how bright. Lower = darker.', 70), P('res', 71, 'FILTER', 'RES', 'RES: a ring at the cutoff.', 30),
      P('drive', 70, 'FILTER', 'DRIVE', 'DRIVE: pushes the filter harder.', 10),
      P('att', 73, 'ENVELOPES', 'ATTACK', 'ATTACK: how fast a note starts.', 0), P('dec', 75, 'ENVELOPES', 'DECAY', 'DECAY: how fast it drops.', 64),
      P('sus', 78, 'ENVELOPES', 'SUSTAIN', 'SUSTAIN: how loud it stays.', 100), P('rel', 72, 'ENVELOPES', 'RELEASE', 'RELEASE: how long it rings.', 20),
      P('lfo1', 76, 'LFO', 'LFO 1 RATE', 'LFO 1 RATE: how fast the wobble goes.', 40), P('m1', 16, 'LFO', 'MACRO 1', 'MACRO 1: the preset\'s first macro.', 0),
      P('m2', 17, 'LFO', 'MACRO 2', 'MACRO 2.', 0), P('m3', 18, 'LFO', 'MACRO 3', 'MACRO 3.', 0), P('m4', 19, 'LFO', 'MACRO 4', 'MACRO 4.', 0),
      P('rvb', 91, 'FX', 'REVERB', 'REVERB: the room around the sound.', 30), P('dly', 94, 'FX', 'DELAY', 'DELAY: echoes.', 10),
      P('dist', 92, 'FX', 'DISTORTION', 'DISTORTION: how much is dirtied.', 0), P('chorus', 93, 'FX', 'CHORUS', 'CHORUS: a soft doubling.', 0),
      P('bassLvl', 12, 'BASS', 'BASS LEVEL', 'BASS LEVEL: the bass lane.', 100), P('bassCut', 115, 'BASS', 'BASS CUTOFF', 'BASS CUTOFF: how bright the bass is.', 64),
      P('arpRate', 113, 'ARP', 'ARP RATE', 'ARP RATE: how fast held notes run.', 64), P('arpGate', 114, 'ARP', 'ARP GATE', 'ARP GATE: short or long.', 64)];
    const values = {}; params.forEach(p => { values[p.id] = p.def; });
    return { map: 'fm1', mapLabel: 'FM-1 / SHRUB', mapChoice: 'auto', groups: ['OSC', 'FILTER', 'ENVELOPES', 'LFO', 'FX', 'BASS', 'ARP'], params,
      macros: [['bright', 'BRIGHT'], ['dirt', 'DIRT'], ['space', 'SPACE'], ['move', 'MOVE'], ['punch', 'PUNCH'], ['wide', 'WIDE']].map(x => ({ id: x[0], label: x[1], help: x[1] + ': moves a few settings together.', targets: [] })),
      values, out: Object.assign({}, values, { cutoff: 96 }), macroValues: { bright: 70, dirt: 10, space: 40, move: 30, punch: 60, wide: 20 },
      routings: [{ src: 'build', amount: 40, param: 'cutoff', curve: 'smooth', rate: 1, words: 'THE FILTER OPENS WITH THE BUILD' },
        { src: 'drop', amount: 30, param: 'rvb', curve: 'smooth', rate: 1, words: 'MORE REVERB ON THE DROP' }],
      sources: { energy: 'ENERGY', build: 'BUILD', drop: 'DROP', bar: 'BAR', beat: 'BEAT', section: 'SECTION', lfo: 'LFO', random: 'RANDOM', key: 'KEY CHANGE' },
      curves: ['smooth', 'step', 'bar'], levelCap: 100, roomMoves: true, loadOnBar: false, riser: false, learning: false,
      presets: { sounds: ['DARK STAB', 'WIDE PAD'], scenes: ['PEAK TIME'] }, undo: 2, on: true, health: 'FM-1 FOLLOWING 124.0' };
  }
  function demoPads() {
    return { key: 'E MINOR', root: 4, scale: [0, 2, 3, 5, 7, 8, 10], mode: 'key', modeWords: "THE TRACK'S SCALE", quantize: 16,
      drums: ['KICK', 'SNARE', 'CLAP', 'CL HAT', 'OP HAT', 'RIM', 'TOM', 'PERC'], phones: 'SAM ON DRUMS', open: true, playing: true, owner: true };
  }
  function demoTakes(now) {
    return { on: true, recording: true, holdBars: 16, playing: null, takes: [
      { id: 't3', name: 'TAKE 3, BARS 33-48', kept: true, at: now - 120000, notes: 41, bars: '33-48', key: '9A', bpm: 124, onDeck: true, title: 'A Made Up Track' },
      { id: 't2', name: 'TAKE 2, BARS 1-64', kept: false, at: now - 1500000, notes: 212, bars: '1-64', key: '4A', bpm: 128, onDeck: false }] };
  }
  function demoKit() {
    return { drummer: true, kick: true, hats: true, clap: true, fills: true, roll: true, drumsOut: false, shuffle: false, fillEvery: 8, groove: null,
      grooves: [], factor: 1, drone: false, impact: false, riser: false, takes: true, holdBars: 16, quantize: 16, padMode: 'key' };
  }
  const PURE = { angle, arc, drag, padNotes, noteName, velY, nextStep, emptyGroove, amt, when, demoSound, demoPads, demoTakes, demoKit };
  if (typeof document === 'undefined') return PURE;

  const q = location.search;
  const testing = /[?&]jam=test\b/.test(q);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const btn = (text, cls) => { const b = el('button', cls || 'mini', text); b.type = 'button'; return b; };
  const set = (e, t) => { if (e && e.textContent !== t) e.textContent = t; };
  const SVG = 'http://www.w3.org/2000/svg';
  const svg = (tag, attrs) => { const e = document.createElementNS(SVG, tag); Object.keys(attrs || {}).forEach(k => e.setAttribute(k, attrs[k])); return e; };
  let noteEl = null, noteT = 0, embedded = false;
  // #309 the pages can sit together as tabs in jam.html: a line goes to the page on show (each has its own note)
  const seen = e => !!e && e.offsetParent !== null;
  function say(t, bad) {
    const all = Array.from(document.querySelectorAll('.j2-note')).filter(seen);
    const to = all.length ? all : (noteEl ? [noteEl] : []);
    to.forEach(n => { n.textContent = t || ''; n.classList.toggle('bad', !!bad); });
    clearTimeout(noteT);
    if (t) noteT = setTimeout(() => to.forEach(n => { n.textContent = ''; }), 7000);
  }
  async function getJ(path) {
    try { const r = await fetch(path, { cache: 'no-store' }); return r.ok ? await r.json() : { error: (await r.json().catch(() => ({}))).error || 'Not now.', status: r.status }; }
    catch (e) { return { error: 'No answer from the box.' }; }
  }
  async function send(path, body) {
    if (testing) return { ok: true, testing: true };
    try {
      const r = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) { say(r.status === 401 || r.status === 403 ? (j.error || "That needs the owner's password.") : (j.error || 'Not saved.'), true); return null; }
      if (j.said) say(j.said);
      return j;
    } catch (e) { say('No answer from the box.', true); return null; }
  }
  const css = document.createElement('style');
  css.textContent = `
    .j2 { max-width: 1100px; margin: 0 auto; padding: 10px 12px 24px; display: grid; gap: 10px; font-variant-numeric: tabular-nums; }
    .j2 > *, .j2 section { min-width: 0; }
    .j2 { grid-template-columns: minmax(0, 1fr); }
    .j2 [hidden] { display: none !important; }
    .j2-head { display: flex; flex-wrap: wrap; gap: 6px 12px; align-items: baseline; }
    .j2-head h1 { margin: 0; font-size: 18px; letter-spacing: .08em; }
    .j2-head .sub { color: var(--grey); font-size: 13px; letter-spacing: .06em; }
    .j2-tabs { display: flex; gap: 6px; flex-wrap: wrap; }
    .j2-tabs button.on, .j2 button.on { background: var(--fg); color: var(--bg); border-color: var(--fg); }
    .j2-row { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
    .j2-nav a { padding: 4px 8px; font-size: 12px; min-height: 0; }
    .j2-sep { border-top: 1px solid var(--line); }
    .j2-row label { font-size: 12px; letter-spacing: .08em; color: var(--grey); }
    .j2-note { min-height: 1.3em; font-size: 14px; letter-spacing: .02em; overflow-wrap: anywhere; }
    .j2-note.bad { color: var(--warn); }
    .j2-flow { display: flex; gap: 10px; overflow-x: auto; padding-bottom: 6px; scroll-snap-type: x proximity; }
    .j2-col { flex: 0 0 auto; border-left: 2px solid var(--line); padding: 0 0 0 10px; scroll-snap-align: start; min-width: 150px; }
    .j2-col h2 { font-size: 12px; letter-spacing: .14em; color: var(--grey); margin: 0 0 6px; }
    .j2-col .j2-knobs { display: grid; grid-template-columns: repeat(2, 72px); gap: 6px 8px; }
    .j2-simple { display: grid; grid-template-columns: repeat(auto-fill, minmax(104px, 1fr)); gap: 8px; }
    .j2-k { display: grid; justify-items: center; gap: 2px; padding: 4px 0; touch-action: none; user-select: none; -webkit-user-select: none; cursor: ns-resize; border: 1px solid transparent; }
    .j2-k:focus-visible { outline: 2px solid var(--fg); }
    .j2-k.drop { border-color: var(--fg); }
    .j2-k.pick { border-style: dashed; border-color: var(--grey); }
    .j2-k svg { display: block; overflow: visible; }
    .j2-k .lb { font-size: 11px; letter-spacing: .08em; text-align: center; line-height: 1.15; max-width: 100%; overflow-wrap: anywhere; }
    .j2-k.big .lb { font-size: 14px; font-weight: 700; letter-spacing: .1em; }
    .j2-k .rt { font-size: 10px; color: var(--grey); letter-spacing: .04em; text-align: center; max-width: 100%; overflow-wrap: anywhere; line-height: 1.15; }
    .j2-src { display: flex; flex-wrap: wrap; gap: 6px; }
    .j2-chip { border: 1px solid var(--fg); padding: 6px 10px; font-size: 12px; letter-spacing: .1em; touch-action: none; user-select: none; -webkit-user-select: none; cursor: grab; background: var(--bg); color: var(--fg); }
    .j2-chip.on { background: var(--fg); color: var(--bg); }
    .j2-float { position: fixed; z-index: 50; pointer-events: none; border: 1px solid var(--fg); background: var(--bg); padding: 6px 10px; font-size: 12px; letter-spacing: .1em; }
    .j2-route { display: grid; grid-template-columns: 1fr; gap: 4px; border-top: 1px solid var(--line); padding: 6px 0; }
    .j2-route .w { font-weight: 600; letter-spacing: .05em; overflow-wrap: anywhere; }
    .j2-route input[type=range] { width: 160px; max-width: 45vw; }
    .j2-pads { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; }
    .j2-pad { min-height: 64px; border: 2px solid var(--fg); background: var(--bg); color: var(--fg); font-size: 16px; font-weight: 700; letter-spacing: .06em;
      touch-action: none; user-select: none; -webkit-user-select: none; display: flex; align-items: center; justify-content: center; }
    .j2-pad.root { border-width: 4px; }
    .j2-pad.down { background: var(--fg); color: var(--bg); }
    .j2-xy { height: 52vh; min-height: 180px; border: 2px solid var(--fg); position: relative; touch-action: none; user-select: none; -webkit-user-select: none; }
    .j2-xy span { position: absolute; font-size: 12px; letter-spacing: .1em; color: var(--grey); }
    .j2-xy .dot { width: 26px; height: 26px; border: 2px solid var(--fg); position: absolute; transform: translate(-50%, -50%); }
    .j2-grid { display: grid; grid-template-columns: 6em repeat(16, minmax(14px, 1fr)); gap: 3px; align-items: center; }
    .j2-grid .v { font-size: 11px; letter-spacing: .06em; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .j2-grid button { min-height: 26px; padding: 0; border: 1px solid var(--line); background: var(--bg); }
    .j2-grid button.beat { border-color: var(--dim); }
    .j2-grid button[data-v="1"] { background: var(--dim); }
    .j2-grid button[data-v="2"] { background: var(--grey); }
    .j2-grid button[data-v="3"] { background: var(--fg); }
    .j2-take { border-top: 1px solid var(--line); padding: 8px 0; display: grid; gap: 4px; }
    .j2-take .n { font-weight: 700; letter-spacing: .06em; overflow-wrap: anywhere; }
    .j2-take .m { color: var(--grey); font-size: 13px; letter-spacing: .04em; overflow-wrap: anywhere; }
    .j2-hold { font-size: 20px; font-weight: 700; letter-spacing: .08em; padding: 14px 16px; border: 3px solid var(--fg); background: var(--bg); color: var(--fg); }
    .j2 input[type=text] { font: inherit; background: var(--bg); color: var(--fg); border: 1px solid var(--grey); padding: 6px 8px; max-width: 100%; }
    .j2 select { max-width: 100%; }
    @media (max-width: 520px) {
      .j2-simple { grid-template-columns: repeat(3, 1fr); }
      .j2-flow { flex-direction: column; overflow: visible; }
      .j2-col { border-left: 0; border-top: 2px solid var(--line); padding: 6px 0 0; }
      .j2-col .j2-knobs { grid-template-columns: repeat(4, 1fr); }
      .j2-pads { grid-template-columns: repeat(4, 1fr); }
      .j2-grid { grid-template-columns: 4.2em repeat(16, 1fr); gap: 2px; }
      .j2-grid button { min-height: 22px; }
    }
    @media (max-height: 460px) { .j2-pad { min-height: 48px; } .j2-xy { height: 60vh; } }`;
  document.head.appendChild(css);

  function header(host, title, sub) {
    const h = el('div', 'j2-head');
    const h1 = el('h1', null, title), s = el('span', 'sub', sub || '');
    if (embedded) h.append(s); else h.append(h1, s); // #309 in jam.html the tab says the name
    host.appendChild(h);
    return s;
  }
  function backRow(host) {
    if (embedded) return; // #309 jam.html's tabs are the way around
    const r = el('div', 'j2-row');
    [['JAM', 'jam.html']].forEach(x => { // #309 the other pages are tabs on the JAM page
      const a = el('a', 'btn mini', x[0]); a.href = x[1] + (testing ? '?jam=test' : ''); r.appendChild(a);
    });
    r.classList.add('j2-nav');
    host.appendChild(r);
  }

  // ---------- a knob ----------
  /**
   * A big knob: the value arc, a thin outer ring for what's really going out (the room moves it), the value in the
   * middle, the label under. Drag up / down, arrow keys, a long press explains it. onDrop(src) when a source chip
   * lands on it; onPick() when tapped while a chip is picked.
   */
  function knob(o) {
    const size = o.big ? 92 : 64, r = size / 2 - 8, c = size / 2;
    const k = el('div', 'j2-k' + (o.big ? ' big' : ''));
    k.tabIndex = 0;
    k.setAttribute('role', 'slider');
    k.setAttribute('aria-label', o.label);
    k.setAttribute('aria-valuemin', '0'); k.setAttribute('aria-valuemax', '127');
    k.dataset.param = o.id;
    const s = svg('svg', { width: size, height: size, viewBox: '0 0 ' + size + ' ' + size, 'aria-hidden': 'true' });
    const track = svg('path', { d: arc(c, c, r, -135, 135), fill: 'none', stroke: 'var(--line)', 'stroke-width': o.big ? 7 : 5, 'stroke-linecap': 'butt' });
    const val = svg('path', { fill: 'none', stroke: 'var(--fg)', 'stroke-width': o.big ? 7 : 5 });
    const ring = svg('path', { fill: 'none', stroke: 'var(--grey)', 'stroke-width': 2 });
    const txt = svg('text', { x: c, y: c + (o.big ? 7 : 5), 'text-anchor': 'middle', fill: 'var(--fg)', 'font-size': o.big ? 20 : 15, 'font-family': 'inherit', 'font-weight': 700 });
    s.append(track, ring, val, txt);
    const lb = el('div', 'lb', o.label), rt = el('div', 'rt');
    k.append(s, lb, rt);
    let v = o.value == null ? null : o.value, live = null, dragging = false;
    function draw() {
      const x = v == null ? 0 : v;
      val.setAttribute('d', v == null ? '' : arc(c, c, r, -135, angle(x)));
      txt.textContent = v == null ? '--' : String(Math.round(live != null && live !== x ? live : x));
      const showRing = live != null && v != null && Math.abs(live - x) >= 1;
      ring.setAttribute('d', showRing ? arc(c, c, r + (o.big ? 7 : 6), Math.min(angle(x), angle(live)), Math.max(angle(x), angle(live))) : '');
      k.setAttribute('aria-valuenow', String(v == null ? 0 : v));
    }
    draw();
    let y0 = 0, v0 = 0, moved = false, press = 0, sentAt = 0, pending = null;
    function commit(nv, now) {
      v = nv; draw();
      pending = nv;
      if (now - sentAt > 70) { sentAt = now; o.onChange(nv); pending = null; }
    }
    k.addEventListener('pointerdown', e => {
      if (k.classList.contains('pick') && o.onPick) { o.onPick(); return; }
      dragging = true; moved = false; y0 = e.clientY; v0 = v == null ? (o.def || 64) : v;
      try { k.setPointerCapture(e.pointerId); } catch (x) {}
      clearTimeout(press);
      press = setTimeout(() => { if (!moved && o.help) say(o.help); }, 500);
    });
    k.addEventListener('pointermove', e => {
      if (!dragging) return;
      const dy = e.clientY - y0;
      if (Math.abs(dy) > 3) { moved = true; clearTimeout(press); }
      if (moved) commit(drag(v0, dy), Date.now());
    });
    const end = () => { if (!dragging) return; dragging = false; clearTimeout(press); if (pending != null) { o.onChange(pending); pending = null; } };
    k.addEventListener('pointerup', end); k.addEventListener('pointercancel', end);
    k.addEventListener('keydown', e => {
      const d = e.key === 'ArrowUp' || e.key === 'ArrowRight' ? 1 : e.key === 'ArrowDown' || e.key === 'ArrowLeft' ? -1 : 0;
      if (!d) { if (e.key === 'Enter' && o.help) say(o.help); return; }
      e.preventDefault();
      v = Math.max(0, Math.min(127, (v == null ? (o.def || 64) : v) + d * (e.shiftKey ? 10 : 1)));
      draw(); o.onChange(v);
    });
    k.addEventListener('contextmenu', e => { e.preventDefault(); if (o.help) say(o.help); });
    return {
      el: k,
      update(nv, nl, routeText) { if (!dragging) { v = nv == null ? null : nv; } live = nl == null ? null : nl; draw(); set(rt, routeText || ''); rt.hidden = !routeText; },
    };
  }

  // ================= SOUND =================
  function soundPage(host) {
    const sub = header(host, 'SOUND', '');
    backRow(host);
    const tabs = el('div', 'j2-tabs');
    const tSimple = btn('SIMPLE'), tDeep = btn('DEEP'), tRoom = btn('ROOM MOVES');
    tabs.append(tSimple, tDeep, tRoom);
    host.appendChild(tabs);
    // presets row
    const pr = el('div', 'j2-row');
    const pick = el('select'); pick.setAttribute('aria-label', 'Presets');
    const load = btn('LOAD'), saveB = btn('SAVE'), rnd = btn('RANDOMIZE'), undo = btn('UNDO');
    const nameIn = el('input'); nameIn.type = 'text'; nameIn.placeholder = 'NAME'; nameIn.maxLength = 32; nameIn.setAttribute('aria-label', 'Preset name'); nameIn.size = 12;
    const kind = el('select'); kind.setAttribute('aria-label', 'Sound or scene');
    [['sound', 'SOUND'], ['scene', 'SCENE']].forEach(x => { const op = el('option', null, x[1]); op.value = x[0]; kind.appendChild(op); });
    pr.append(pick, load, nameIn, kind, saveB, rnd, undo);
    const pr2 = el('div', 'j2-row');
    const locks = el('label', null, 'RANDOMIZE KEEPS: ');
    const lockBox = el('span', 'j2-row');
    const ren = btn('RENAME'), del = btn('DELETE');
    const exp = el('a', 'btn mini', 'EXPORT'); exp.href = '/api/jam/presets/export';
    const impIn = el('input'); impIn.type = 'file'; impIn.accept = 'application/json,.json'; impIn.hidden = true;
    const imp = btn('IMPORT');
    pr2.append(locks, lockBox, ren, del, exp, imp, impIn);
    noteEl = el('div', 'j2-note'); noteEl.setAttribute('role', 'status'); host.appendChild(noteEl);
    const simple = el('section'), deep = el('section'), room = el('section');
    simple.setAttribute('aria-label', 'Simple'); deep.setAttribute('aria-label', 'Deep'); room.setAttribute('aria-label', 'Room moves');
    host.append(simple, deep, room);
    const t308 = window.Jam308 ? window.Jam308.trail(host) : null; // #308 FM-1 KNOBS LEAVE A TRAIL (jam308.js)
    host.append(el('div', 'j2-sep'), pr, pr2); // the knobs first, presets under them
    // the sources (drag one onto a knob, or tap one then tap a knob)
    const srcBar = el('div', 'j2-src');
    const srcNote = el('div', 'note jhelp', 'Drag a source onto any knob (or tap one, then tap a knob): the room moves that setting. Long-press a knob to see what it does.');
    let sv = testing ? demoSound() : null, view = 'simple', picked = null, locked = new Set(['OSC']);
    const knobs = {};
    function routeTextFor(id) {
      const rs = (sv && sv.routings || []).filter(r => r.param === id);
      return rs.length ? rs.map(r => r.words).join(' / ') : '';
    }
    function post(body) {
      if (testing) { applyLocal(body); return Promise.resolve(sv); }
      return send('/api/jam/sound', body).then(j => { if (j && j.params) { sv = j; draw(); } return j; });
    }
    function applyLocal(b) {
      if (b.set) Object.keys(b.set).forEach(k => { sv.values[k] = b.set[k]; sv.out[k] = b.set[k]; });
      if (b.macro) Object.keys(b.macro).forEach(k => { sv.macroValues[k] = b.macro[k]; });
      if (b.routings) { sv.routings = b.routings.map(r => Object.assign({ words: (sv.sources[r.src] || r.src) + ' ' + amt(r.amount) + ' ' + r.param.toUpperCase() }, r)); }
      draw();
    }
    function addRouting(src, param) {
      const rs = (sv.routings || []).map(r => ({ src: r.src, amount: r.amount, param: r.param, curve: r.curve, rate: r.rate }));
      rs.push({ src, amount: 40, param, curve: 'smooth', rate: 1 });
      picked = null;
      post({ routings: rs, roomMoves: true });
      drawPick();
    }
    function drawPick() {
      srcBar.querySelectorAll('.j2-chip').forEach(c => c.classList.toggle('on', c.dataset.src === picked));
      Object.values(knobs).forEach(k => k.el.classList.toggle('pick', !!picked));
    }
    function buildSources() {
      srcBar.textContent = '';
      Object.keys(sv.sources || {}).forEach(s => {
        const c = el('button', 'j2-chip', sv.sources[s]); c.type = 'button'; c.dataset.src = s;
        let fl = null, x0 = 0, y0 = 0, dragged = false;
        c.addEventListener('pointerdown', e => { x0 = e.clientX; y0 = e.clientY; dragged = false; try { c.setPointerCapture(e.pointerId); } catch (x) {} });
        c.addEventListener('pointermove', e => {
          if (!c.hasPointerCapture || !c.hasPointerCapture(e.pointerId)) return;
          if (!dragged && Math.hypot(e.clientX - x0, e.clientY - y0) > 8) { dragged = true; fl = el('div', 'j2-float', sv.sources[s]); document.body.appendChild(fl); }
          if (fl) {
            fl.style.left = (e.clientX + 8) + 'px'; fl.style.top = (e.clientY + 8) + 'px';
            const at = document.elementFromPoint(e.clientX, e.clientY), k = at && at.closest ? at.closest('.j2-k') : null;
            Object.values(knobs).forEach(x => x.el.classList.toggle('drop', x.el === k));
          }
        });
        c.addEventListener('pointerup', e => {
          if (fl) {
            fl.remove(); fl = null;
            const at = document.elementFromPoint(e.clientX, e.clientY), k = at && at.closest ? at.closest('.j2-k') : null;
            Object.values(knobs).forEach(x => x.el.classList.remove('drop'));
            if (k && k.dataset.param) addRouting(s, k.dataset.param);
          } else { picked = picked === s ? null : s; drawPick(); if (picked) say('Now tap the knob ' + sv.sources[s] + ' should move.'); }
        });
        c.addEventListener('pointercancel', () => { if (fl) { fl.remove(); fl = null; } });
        srcBar.appendChild(c);
      });
    }
    function mk(id, label, help, big, isMacro, def) {
      const k = knob({ id, label, help, big, def,
        onChange: v => post(isMacro ? { macro: { [id]: v } } : { set: { [id]: v } }),
        onPick: () => { if (picked && !isMacro) addRouting(picked, id); else if (picked) say('Room moves go on a setting, not a SIMPLE move: use DEEP.'); } });
      knobs[(isMacro ? 'macro:' : '') + id] = k;
      return k;
    }
    function build() {
      simple.textContent = ''; deep.textContent = ''; room.textContent = '';
      Object.keys(knobs).forEach(k => delete knobs[k]);
      const sg = el('div', 'j2-simple');
      (sv.macros || []).forEach(m => sg.appendChild(mk(m.id, m.label, m.help, true, true, 0).el));
      ['m1', 'm2', 'm3', 'm4'].forEach(id => { const p = (sv.params || []).find(x => x.id === id); if (p) sg.appendChild(mk(p.id, p.label, p.help, true, false, p.def).el); });
      simple.appendChild(sg);
      if (!(sv.macros || []).length) simple.appendChild(el('div', 'note', 'ANY SYNTH: no SIMPLE moves. Open DEEP and teach GHOST LINK a knob (LEARN), then route the room onto it.'));
      simple.appendChild(srcNote.cloneNode(true));
      const flow = el('div', 'j2-flow');
      (sv.groups || []).forEach(g => {
        const ps = (sv.params || []).filter(p => p.group === g);
        if (!ps.length) return;
        const col = el('div', 'j2-col'); col.appendChild(el('h2', null, g));
        const kk = el('div', 'j2-knobs');
        ps.forEach(p => kk.appendChild(mk(p.id, p.label, p.help, false, false, p.def).el));
        col.appendChild(kk); flow.appendChild(col);
      });
      deep.appendChild(srcBar);
      deep.appendChild(flow);
      const lr = el('div', 'j2-row');
      const mapSel = el('select'); mapSel.setAttribute('aria-label', 'Synth map');
      [['auto', 'MAP: AUTO'], ['fm1', 'MAP: FM-1 / SHRUB'], ['generic', 'MAP: ANY SYNTH']].forEach(x => { const op = el('option', null, x[1]); op.value = x[0]; mapSel.appendChild(op); });
      mapSel.value = sv.mapChoice || 'auto';
      mapSel.addEventListener('change', () => post({ map: mapSel.value }).then(() => build()));
      const lname = el('input'); lname.type = 'text'; lname.placeholder = 'KNOB NAME'; lname.maxLength = 16; lname.size = 10; lname.setAttribute('aria-label', 'Knob name to learn');
      const lb = btn('LEARN A KNOB');
      lb.addEventListener('click', () => post({ learn: lname.value }));
      lr.append(mapSel, lname, lb);
      deep.appendChild(lr);
      deep.appendChild(el('div', 'note jhelp', 'LEARN: type a name, tap LEARN A KNOB, then turn that knob on the synth (its MIDI OUT CC must be on). Two-way: knobs you turn on the synth show here.'));
      // ROOM MOVES
      const top = el('div', 'j2-row');
      const rm = btn('ROOM MOVES: OFF'); rm.id = 'j2RoomMoves';
      rm.addEventListener('click', () => post({ roomMoves: !sv.roomMoves }));
      const ri = btn('RISER: OFF');
      ri.addEventListener('click', () => post({ riser: !sv.riser }));
      const lob = btn('LOAD ON THE BAR: OFF');
      lob.addEventListener('click', () => post({ loadOnBar: !sv.loadOnBar }));
      const capL = el('label', null, 'LEVEL CAP ');
      const cap = el('input'); cap.type = 'range'; cap.min = '0'; cap.max = '127'; cap.setAttribute('aria-label', 'Level cap');
      const capV = el('span', null, '');
      cap.addEventListener('change', () => post({ levelCap: Number(cap.value) }));
      cap.addEventListener('input', () => set(capV, cap.value));
      capL.append(cap, capV);
      top.append(rm, ri, lob, capL);
      room.appendChild(top);
      room.appendChild(el('div', 'note jhelp', 'Each room move: a source, how far (+ or -), a setting, and how it moves (SMOOTH, BEAT BY BEAT, or ON THE BAR). Several on one setting add up. LEVEL CAP: the synth\'s level never goes above it, whatever asks.'));
      const list = el('div'); list.id = 'j2Routes';
      room.appendChild(list);
      host._top = { rm, ri, lob, cap, capV, list, mapSel };
      buildSources();
      drawRoutes();
      draw();
    }
    function drawRoutes() {
      const t = host._top; if (!t) return;
      t.list.textContent = '';
      const rs = sv.routings || [];
      if (!rs.length) t.list.appendChild(el('div', 'note', 'No room moves yet. Open DEEP and drag BUILD onto CUTOFF to start.'));
      rs.forEach((r, i) => {
        const row = el('div', 'j2-route');
        row.appendChild(el('div', 'w', r.words));
        const ctl = el('div', 'j2-row');
        const a = el('input'); a.type = 'range'; a.min = '-100'; a.max = '100'; a.value = String(r.amount); a.setAttribute('aria-label', 'Amount for ' + r.words);
        const av = el('span', null, amt(r.amount));
        a.addEventListener('input', () => set(av, amt(Number(a.value))));
        const cs = el('select'); cs.setAttribute('aria-label', 'How it moves');
        [['smooth', 'SMOOTH'], ['step', 'BEAT BY BEAT'], ['bar', 'ON THE BAR']].forEach(x => { const op = el('option', null, x[1]); op.value = x[0]; cs.appendChild(op); });
        cs.value = r.curve;
        const rate = el('select'); rate.setAttribute('aria-label', 'LFO rate in bars'); rate.hidden = r.src !== 'lfo';
        [0.25, 0.5, 1, 2, 4, 8, 16].forEach(n => { const op = el('option', null, n + (n === 1 ? ' BAR' : ' BARS')); op.value = String(n); rate.appendChild(op); });
        rate.value = String(r.rate);
        const rmv = btn('REMOVE');
        const all = () => rs.map(x => ({ src: x.src, amount: x.amount, param: x.param, curve: x.curve, rate: x.rate }));
        const upd = () => { const x = all(); x[i].amount = Number(a.value); x[i].curve = cs.value; x[i].rate = Number(rate.value); post({ routings: x }); };
        a.addEventListener('change', upd); cs.addEventListener('change', upd); rate.addEventListener('change', upd);
        rmv.addEventListener('click', () => { const x = all(); x.splice(i, 1); post({ routings: x }); });
        ctl.append(a, av, cs, rate, rmv);
        row.appendChild(ctl);
        t.list.appendChild(row);
      });
    }
    let builtFor = '';
    function draw() {
      if (!sv) return;
      const sig = (sv.map || '') + '|' + (sv.params || []).map(p => p.id).join(',');
      if (sig !== builtFor) { builtFor = sig; build(); return; }
      set(sub, (sv.mapLabel || '') + (sv.health ? ' / ' + sv.health : '') + (sv.on ? '' : ' / JAM IS OFF: knobs wait until it\'s on'));
      if (t308) t308(sv.trail || (testing ? window.Jam308.demoTrail() : null)); // #308
      [tSimple, tDeep, tRoom].forEach((b, i) => b.classList.toggle('on', ['simple', 'deep', 'room'][i] === view));
      simple.hidden = view !== 'simple'; deep.hidden = view !== 'deep'; room.hidden = view !== 'room';
      Object.keys(knobs).forEach(key => {
        const isM = key.startsWith('macro:'), id = isM ? key.slice(6) : key;
        const v = isM ? (sv.macroValues || {})[id] : (sv.values || {})[id];
        knobs[key].update(v == null ? null : v, isM ? null : (sv.out || {})[id], isM ? '' : routeTextFor(id));
      });
      const t = host._top;
      if (t) {
        set(t.rm, 'ROOM MOVES: ' + (sv.roomMoves ? 'ON' : 'OFF')); t.rm.classList.toggle('on', !!sv.roomMoves);
        set(t.ri, 'RISER: ' + (sv.riser ? 'ON' : 'OFF')); t.ri.classList.toggle('on', !!sv.riser);
        set(t.lob, 'LOAD ON THE BAR: ' + (sv.loadOnBar ? 'ON' : 'OFF')); t.lob.classList.toggle('on', !!sv.loadOnBar);
        if (document.activeElement !== t.cap) { t.cap.value = String(sv.levelCap); set(t.capV, String(sv.levelCap)); }
        const sigR = JSON.stringify(sv.routings || []);
        if (t.list.dataset.sig !== sigR) { t.list.dataset.sig = sigR; drawRoutes(); }
      }
      const names = [].concat((sv.presets.sounds || []).map(n => 'sound:' + n), (sv.presets.scenes || []).map(n => 'scene:' + n));
      if (pick.dataset.k !== names.join('|')) {
        pick.dataset.k = names.join('|'); pick.textContent = '';
        const z = el('option', null, names.length ? 'PRESETS' : 'NO PRESETS YET'); z.value = ''; pick.appendChild(z);
        names.forEach(n => { const op = el('option', null, (n.startsWith('scene:') ? 'SCENE: ' : 'SOUND: ') + n.slice(6)); op.value = n; pick.appendChild(op); });
      }
      undo.disabled = !sv.undo;
      if (!lockBox.childElementCount) (sv.groups || []).forEach(g => {
        const b = btn(g); b.dataset.g = g;
        b.addEventListener('click', () => { if (locked.has(g)) locked.delete(g); else locked.add(g); b.classList.toggle('on', locked.has(g)); });
        b.classList.toggle('on', locked.has(g));
        lockBox.appendChild(b);
      });
    }
    const pickParts = () => { const v = pick.value; return v ? { kind: v.slice(0, 5), name: v.slice(6) } : null; };
    tSimple.addEventListener('click', () => { view = 'simple'; draw(); });
    tDeep.addEventListener('click', () => { view = 'deep'; draw(); });
    tRoom.addEventListener('click', () => { view = 'room'; draw(); });
    load.addEventListener('click', () => { const p = pickParts(); if (!p) return say('Pick a preset first.'); presets({ op: 'load', kind: p.kind, name: p.name }); });
    saveB.addEventListener('click', () => presets({ op: 'save', kind: kind.value, name: nameIn.value }));
    ren.addEventListener('click', () => { const p = pickParts(); if (!p) return say('Pick a preset first.'); presets({ op: 'rename', kind: p.kind, name: p.name, to: nameIn.value }); });
    del.addEventListener('click', () => { const p = pickParts(); if (!p) return say('Pick a preset first.'); if (confirm('Delete ' + p.name + '?')) presets({ op: 'delete', kind: p.kind, name: p.name }); });
    rnd.addEventListener('click', () => post({ randomize: { locks: Array.from(locked) } }));
    undo.addEventListener('click', () => post({ undo: true }));
    imp.addEventListener('click', () => impIn.click());
    impIn.addEventListener('change', async () => {
      const f = impIn.files && impIn.files[0]; if (!f) return;
      try { const j = JSON.parse(await f.text()); const r = await send('/api/jam/presets/import', j); if (r && r.params) { sv = r; draw(); } }
      catch (e) { say("That isn't a GHOST LINK presets file.", true); }
      impIn.value = '';
    });
    function presets(b) {
      if (testing) { say('Pretend: nothing saved.'); return; }
      send('/api/jam/presets', b).then(j => { if (j && j.params) { sv = j; draw(); } });
    }
    async function refresh() {
      if (testing) { sv.out.cutoff = 70 + Math.round(30 * (0.5 + 0.5 * Math.sin(Date.now() / 900))); draw(); return; }
      const j = await getJ('/api/jam/sound');
      if (j && j.params) { sv = j; draw(); } else if (j && j.error) say(j.error, true);
    }
    refresh();
    setInterval(() => { if (!document.hidden && seen(host)) refresh(); }, testing ? 200 : 700);
  }

  // ================= PADS =================
  function padsPage(host) {
    const sub = header(host, 'PADS', '');
    const tok = (location.hash.match(/[#&]t=([0-9a-f]{32})/) || [])[1] || '';
    if (!tok) backRow(host);
    const who = el('div', 'j2-row'); host.appendChild(who);
    const tabs = el('div', 'j2-tabs'); host.appendChild(tabs);
    const oct = el('div', 'j2-row'); host.appendChild(oct);
    noteEl = el('div', 'j2-note'); noteEl.setAttribute('role', 'status'); host.appendChild(noteEl);
    const stage = el('section'); stage.setAttribute('aria-label', 'Pads'); host.appendChild(stage);
    let pv = testing ? demoPads() : null, part = 'synth', octave = { synth: 4, bass: 2 }, phone = '', joined = false;
    try { phone = localStorage.getItem('glJamPhone') || ''; } catch (e) {}
    const parts = [['synth', 'SYNTH'], ['bass', 'BASS'], ['drums', 'DRUMS'], ['fx', 'FX']];
    const tabB = {};
    parts.forEach(p => { const b = btn(p[1]); b.addEventListener('click', () => { if (pv && (pv.owner || testing)) { part = p[0]; build(); } }); tabB[p[0]] = b; tabs.appendChild(b); });
    const down = btn('OCTAVE -'), up = btn('OCTAVE +'), octV = el('span', null, '');
    down.addEventListener('click', () => { octave[part] = Math.max(0, octave[part] - 1); build(); });
    up.addEventListener('click', () => { octave[part] = Math.min(7, octave[part] + 1); build(); });
    oct.append(down, octV, up);
    function hit(body) {
      // #306 GHOST SYNTH: the pads can play on this phone (jam3.js); 'phone' = played here only, nothing sent to the box
      try { if (window.GhostPads && window.GhostPads.hit(part, body, pv) === 'phone') return; } catch (e) {}
      if (testing) return;
      const b = Object.assign({ part, t: tok, phone }, body);
      fetch('/api/jam/pad', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) })
        .then(r => { if (!r.ok) r.json().then(j => say(j.error || 'Not now.', true)).catch(() => {}); }).catch(() => say('No answer from the box.', true));
    }
    function padEl(label, onDown, onUp, isRoot) {
      const p = el('button', 'j2-pad' + (isRoot ? ' root' : ''), label); p.type = 'button';
      const ids = new Set();
      p.addEventListener('pointerdown', e => { e.preventDefault(); ids.add(e.pointerId); try { p.setPointerCapture(e.pointerId); } catch (x) {} p.classList.add('down'); const r = p.getBoundingClientRect(); onDown(velY(e.clientY, r.top, r.height)); });
      const end = e => { if (!ids.has(e.pointerId)) return; ids.delete(e.pointerId); if (!ids.size) { p.classList.remove('down'); if (onUp) onUp(); } };
      p.addEventListener('pointerup', end); p.addEventListener('pointercancel', end);
      p.addEventListener('keydown', e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (!e.repeat) { p.classList.add('down'); onDown(0.7); } } });
      p.addEventListener('keyup', e => { if (e.key === ' ' || e.key === 'Enter') { p.classList.remove('down'); if (onUp) onUp(); } });
      return p;
    }
    function build() {
      stage.textContent = '';
      Object.keys(tabB).forEach(k => { tabB[k].classList.toggle('on', k === part); tabB[k].hidden = !(pv && (pv.owner || testing)) && k !== part; });
      oct.hidden = !(part === 'synth' || part === 'bass');
      set(octV, 'OCTAVE ' + (octave[part] || 0));
      if (!pv) return;
      if (part === 'synth' || part === 'bass') {
        const g = el('div', 'j2-pads');
        const ns = padNotes(pv.root, pv.scale, octave[part], 16);
        ns.forEach((n, i) => g.appendChild(padEl(noteName(n), y => hit({ note: n, on: true, vel: y }), () => hit({ note: n, on: false }), i % (pv.scale || [1]).length === 0)));
        stage.appendChild(g);
      } else if (part === 'drums') {
        const g = el('div', 'j2-pads');
        (pv.drums || []).forEach(d => g.appendChild(padEl(d, y => hit({ drum: d, on: true, vel: y }), null, d === 'KICK')));
        stage.appendChild(g);
      } else {
        const xy = el('div', 'j2-xy'); xy.setAttribute('role', 'application'); xy.setAttribute('aria-label', 'Hold and move: left darker, right brighter, up more space');
        const l1 = el('span', null, 'DARKER'), l2 = el('span', null, 'BRIGHTER'), l3 = el('span', null, 'MORE SPACE'), dot = el('div', 'dot');
        l1.style.left = '6px'; l1.style.bottom = '6px'; l2.style.right = '6px'; l2.style.bottom = '6px'; l3.style.left = '6px'; l3.style.top = '6px';
        dot.hidden = true;
        xy.append(l1, l2, l3, dot);
        let last = 0;
        const at = e => { const r = xy.getBoundingClientRect(); return [Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)), Math.max(0, Math.min(1, 1 - (e.clientY - r.top) / r.height)), r]; };
        const move = (e, force) => { const [x, y, r] = at(e); dot.hidden = false; dot.style.left = (x * r.width) + 'px'; dot.style.top = ((1 - y) * r.height) + 'px'; if (force || Date.now() - last > 60) { last = Date.now(); hit({ on: true, x, y }); } };
        xy.addEventListener('pointerdown', e => { e.preventDefault(); try { xy.setPointerCapture(e.pointerId); } catch (x) {} move(e, true); });
        xy.addEventListener('pointermove', e => { if (xy.hasPointerCapture && xy.hasPointerCapture(e.pointerId)) move(e, false); });
        const end = () => { dot.hidden = true; hit({ on: false }); };
        xy.addEventListener('pointerup', end); xy.addEventListener('pointercancel', end);
        stage.appendChild(xy);
        stage.appendChild(el('div', 'note jhelp', 'Hold and move. Let go and the sound goes back. Never changes the level.'));
      }
    }
    function joinForm() {
      who.textContent = '';
      const n = el('input'); n.type = 'text'; n.placeholder = 'YOUR NAME'; n.maxLength = 12; n.size = 10; n.setAttribute('aria-label', 'Your name');
      try { n.value = localStorage.getItem('glJamName') || ''; } catch (e) {}
      who.appendChild(n);
      parts.forEach(p => {
        const b = btn(p[1]);
        b.addEventListener('click', async () => {
          try { localStorage.setItem('glJamName', n.value); } catch (e) {}
          const r = await fetch('/api/jam/pads/join', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ t: tok, phone, name: n.value, part: p[0] }) }).catch(() => null);
          const j = r ? await r.json().catch(() => ({})) : {};
          if (!r || !r.ok) return say(j.error || 'No answer from the box.', true);
          phone = j.phone; part = j.part; joined = true;
          try { localStorage.setItem('glJamPhone', phone); } catch (e) {}
          who.textContent = ''; who.appendChild(el('span', null, j.name + ' ON ' + j.part.toUpperCase()));
          build();
        });
        who.appendChild(b);
      });
      who.appendChild(el('div', 'note', 'Type your name, pick a part. Every note you play is in the key and lands on the beat.'));
    }
    let built = false;
    async function refresh() {
      if (testing) { pv = demoPads(); }
      else {
        const j = await getJ('/api/jam/pads?t=' + encodeURIComponent(tok) + '&phone=' + encodeURIComponent(phone));
        if (j.error) { set(sub, j.error); stage.textContent = ''; return; }
        pv = j;
        if (j.part && !joined) { joined = true; part = j.part; who.textContent = ''; who.appendChild(el('span', null, j.me + ' ON ' + j.part.toUpperCase())); }
      }
      const kTxt = (pv.key || 'KEY NOT KNOWN: A MINOR PENTATONIC') + ' / ' + (pv.modeWords || '') + ' / ' + (pv.quantize ? 'SNAPS TO ' + pv.quantize + 'THS' : 'NO SNAP') + (pv.phones ? ' / ' + pv.phones : '');
      set(sub, kTxt);
      const sig = pv.root + '|' + (pv.scale || []).join(',');
      if (!pv.owner && !testing && !joined && !who.childElementCount) joinForm();
      if (!built || host.dataset.sig !== sig) { host.dataset.sig = sig; built = true; if (pv.owner || testing || joined) build(); }
    }
    refresh();
    setInterval(() => { if (!document.hidden && seen(host)) refresh(); }, 2000);
  }

  // ================= GHOST DRUMMER =================
  function drumsPage(host) {
    const sub = header(host, 'GHOST DRUMMER', '');
    backRow(host);
    noteEl = el('div', 'j2-note'); noteEl.setAttribute('role', 'status');
    const main = el('div', 'j2-row'); host.appendChild(main);
    const opts = el('div', 'j2-row'); host.appendChild(opts);
    host.appendChild(el('div', 'note jhelp', 'The box plays the synth\'s drum machine from the track: kick on the beat, hats on the off-beat, clap on 2 and 4, a fill at the end of each loop, a roll over the build, quiet in a break. DRUMS OUT stops them the bar before a known drop; everything comes back on it.'));
    host.appendChild(noteEl);
    const gHead = el('div', 'j2-row'); host.appendChild(gHead);
    const grid = el('div', 'j2-grid'); host.appendChild(grid);
    const gFoot = el('div', 'j2-row'); host.appendChild(gFoot);
    host.appendChild(el('div', 'note jhelp', 'Your own groove: tap a step to go soft, mid, hard, off. Save it and pick it: it takes over the kick, hats and clap; fills, the roll and DRUMS OUT still work.'));
    let k = testing ? demoKit() : null, voices = ['KICK', 'SNARE', 'CLAP', 'CL HAT', 'OP HAT', 'RIM', 'TOM', 'PERC'], g = emptyGroove(voices);
    function post(b) {
      if (testing) { Object.assign(k, b); draw(); return; }
      send('/api/jam/kit', b).then(j => { if (j && j.owner) { k = j.owner.kit; voices = j.owner.grooveVoices || voices; draw(); } });
    }
    const sw = btn('DRUMMER: OFF', 'j2-hold'); sw.id = 'j2Drummer';
    sw.addEventListener('click', () => post({ drummer: !k.drummer }));
    main.appendChild(sw);
    const tg = {};
    [['kick', '+ KICK'], ['hats', '+ HATS'], ['clap', '+ CLAP'], ['fills', '+ FILLS'], ['roll', 'ROLL'], ['drumsOut', 'DRUMS OUT'], ['shuffle', 'SHUFFLE']].forEach(x => {
      const b = btn(x[1]); b.addEventListener('click', () => post({ [x[0]]: !k[x[0]] })); tg[x[0]] = b; opts.appendChild(b);
    });
    const fe = el('select'); fe.setAttribute('aria-label', 'Fills every');
    [8, 16].forEach(n => { const op = el('option', null, 'FILL EVERY ' + n); op.value = String(n); fe.appendChild(op); });
    fe.addEventListener('change', () => post({ fillEvery: Number(fe.value) }));
    opts.appendChild(fe);
    const gSel = el('select'); gSel.setAttribute('aria-label', 'Groove');
    gSel.addEventListener('change', () => { post({ groove: gSel.value || null }); const x = (k.grooves || []).find(y => y.name === gSel.value); if (x) { g = Object.assign(emptyGroove(voices), JSON.parse(JSON.stringify(x.steps))); drawGrid(); } });
    gHead.append(el('label', null, 'GROOVE '), gSel);
    const gName = el('input'); gName.type = 'text'; gName.placeholder = 'GROOVE NAME'; gName.maxLength = 32; gName.size = 12; gName.setAttribute('aria-label', 'Groove name');
    const gSave = btn('SAVE GROOVE'), gDel = btn('DELETE GROOVE'), gClear = btn('CLEAR');
    gSave.addEventListener('click', () => post({ saveGroove: { name: gName.value, steps: g } }));
    gDel.addEventListener('click', () => { if (gSel.value && confirm('Delete ' + gSel.value + '?')) post({ deleteGroove: gSel.value }); });
    gClear.addEventListener('click', () => { g = emptyGroove(voices); drawGrid(); });
    gFoot.append(gName, gSave, gDel, gClear);
    function drawGrid() {
      grid.textContent = '';
      voices.forEach(v => {
        grid.appendChild(el('span', 'v', v));
        for (let s = 0; s < 16; s++) {
          const b = el('button', s % 4 === 0 ? 'beat' : null); b.type = 'button';
          b.dataset.v = String((g[v] || [])[s] || 0);
          b.setAttribute('aria-label', v + ' step ' + (s + 1));
          b.addEventListener('click', () => { g[v] = g[v] || new Array(16).fill(0); g[v][s] = nextStep(g[v][s]); b.dataset.v = String(g[v][s]); });
          grid.appendChild(b);
        }
      });
    }
    function draw() {
      if (!k) return;
      set(sw, 'DRUMMER: ' + (k.drummer ? 'ON' : 'OFF')); sw.classList.toggle('on', !!k.drummer);
      Object.keys(tg).forEach(x => tg[x].classList.toggle('on', !!k[x]));
      if (document.activeElement !== fe) fe.value = String(k.fillEvery || 8);
      const names = (k.grooves || []).map(x => x.name);
      if (gSel.dataset.k !== names.join('|')) {
        gSel.dataset.k = names.join('|'); gSel.textContent = '';
        const z = el('option', null, 'THE BOX\'S OWN'); z.value = ''; gSel.appendChild(z);
        names.forEach(n => { const op = el('option', null, n); op.value = n; gSel.appendChild(op); });
      }
      if (document.activeElement !== gSel) gSel.value = k.groove || '';
      set(sub, k.drummer ? 'PLAYING ON THE DRUM CHANNEL' : 'OFF: NOTHING IS PLAYED');
    }
    drawGrid();
    async function refresh() {
      if (testing) { draw(); return; }
      const j = await getJ('/api/jam?owner=1');
      if (j && j.owner) { k = j.owner.kit; voices = j.owner.grooveVoices || voices; draw(); }
    }
    refresh();
    setInterval(() => { if (!document.hidden && seen(host)) refresh(); }, 3000);
  }

  // ================= GHOST TAKES =================
  function takesPage(host) {
    const sub = header(host, 'GHOST TAKES', '');
    backRow(host);
    const top = el('div', 'j2-row'); host.appendChild(top);
    noteEl = el('div', 'j2-note'); noteEl.setAttribute('role', 'status'); host.appendChild(noteEl);
    host.appendChild(el('div', 'note jhelp', 'Every note you play on the synth is written down against the track\'s own bars. HOLD ON, THAT WAS GOOD keeps the last bars after the fact. PLAY sends a take back to the synth, in time, whenever its track plays. .MID drops into a DAW on the same bars.'));
    const list = el('section'); list.setAttribute('aria-label', 'Takes'); host.appendChild(list);
    let tv = testing ? demoTakes(Date.now()) : null;
    const hold = btn('HOLD ON, THAT WAS GOOD', 'j2-hold'); hold.id = 'j2Hold';
    const rec = btn('GHOST TAKES: OFF');
    const bars = el('select'); bars.setAttribute('aria-label', 'Bars to keep');
    [8, 16, 32].forEach(n => { const op = el('option', null, 'LAST ' + n + ' BARS'); op.value = String(n); bars.appendChild(op); });
    top.append(hold, bars, rec);
    function act(b) {
      if (testing) { say('Pretend: nothing saved.'); return; }
      send('/api/jam/takes', b).then(j => { if (j && j.takes) { tv = j; draw(); } });
    }
    hold.addEventListener('click', () => act({ op: 'hold' }));
    rec.addEventListener('click', () => { if (testing) return; send('/api/jam/kit', { takes: !tv.recording }).then(refresh); });
    bars.addEventListener('change', () => { if (!testing) send('/api/jam/kit', { holdBars: Number(bars.value) }).then(refresh); });
    function draw() {
      if (!tv) return;
      set(rec, 'GHOST TAKES: ' + (tv.recording ? 'ON' : 'OFF')); rec.classList.toggle('on', !!tv.recording);
      if (document.activeElement !== bars) bars.value = String(tv.holdBars || 16);
      set(sub, (tv.takes || []).length + ' TAKES' + (tv.recording ? ' / WRITING DOWN WHAT YOU PLAY' : ' / NOT WRITING: TURN GHOST TAKES ON'));
      const sig = JSON.stringify(tv.takes) + tv.playing;
      if (list.dataset.sig === sig) return;
      list.dataset.sig = sig;
      list.textContent = '';
      if (!(tv.takes || []).length) list.appendChild(el('div', 'note', 'No takes yet. Turn GHOST TAKES on and play along.'));
      (tv.takes || []).forEach(t => {
        const row = el('div', 'j2-take');
        row.appendChild(el('div', 'n', t.name + (t.kept ? ' / KEPT' : '')));
        row.appendChild(el('div', 'm', (t.title ? t.title + ' / ' : 'TRACK NOT ON A DECK / ') + 'BARS ' + t.bars + ' / ' + t.notes + ' NOTES / ' + (t.key || '') + ' ' + t.bpm + ' BPM / ' + when(t.at, Date.now())));
        const r = el('div', 'j2-row');
        const play = btn(tv.playing === t.id ? 'STOP' : 'PLAY'); if (tv.playing === t.id) play.classList.add('on');
        play.addEventListener('click', () => act(tv.playing === t.id ? { op: 'stop' } : { op: 'play', id: t.id }));
        const keep = btn(t.kept ? 'KEPT' : 'KEEP'); if (t.kept) keep.classList.add('on');
        keep.addEventListener('click', () => act({ op: 'keep', id: t.id, keep: !t.kept }));
        const nm = el('input'); nm.type = 'text'; nm.maxLength = 40; nm.size = 12; nm.placeholder = 'NEW NAME'; nm.setAttribute('aria-label', 'New name for ' + t.name);
        const ren = btn('RENAME'); ren.addEventListener('click', () => act({ op: 'rename', id: t.id, name: nm.value }));
        const mid = el('a', 'btn mini', '.MID'); mid.href = '/api/jam/takes/' + encodeURIComponent(t.id) + '.mid';
        const del = btn('DELETE'); del.addEventListener('click', () => { if (confirm('Delete ' + t.name + '?')) act({ op: 'delete', id: t.id }); });
        r.append(play, keep, nm, ren, mid, del);
        row.appendChild(r);
        list.appendChild(row);
      });
    }
    async function refresh() {
      if (testing) { draw(); return; }
      const j = await getJ('/api/jam/takes');
      if (j && j.takes) { tv = j; draw(); } else if (j && j.error) say(j.error, true);
    }
    refresh();
    setInterval(() => { if (!document.hidden && seen(host)) refresh(); }, 3000);
  }

  function page(which, host0, opts) {
    try {
      const host = host0 || document.getElementById('j2');
      if (!host) return;
      embedded = !!(opts && opts.embedded); // #309 a tab inside jam.html
      host.classList.add('j2');
      if (which === 'sound') soundPage(host);
      else if (which === 'pads') padsPage(host);
      else if (which === 'drums') drumsPage(host);
      else if (which === 'takes') takesPage(host);
    } catch (e) { /* the page carries on */ }
  }
  return Object.assign({ page }, PURE);
})();
if (typeof module !== 'undefined') module.exports = Jam2;
