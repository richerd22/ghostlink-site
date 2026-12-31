'use strict';
/*
 * #308 JAM round 3 pages (core/JamChecks, JamGames, JamControl; web/Jam308Routes). Our own black / mono look.
 *   Jam308.page('fm1')      jam-fm1.html: the FM-1 as a plain line drawing with the button to press lit, one step at a
 *                           time (KEY, KNOBS, BASS, SWITCH, PLAY), each ending in a check the box can hear.
 *   Jam308.page('games')    jam-games.html: HIT THE ONE, CALL AND RESPONSE, SCENES, the night's board.
 *   Jam308.page('control')  jam-controller.html: ANY MIDI CONTROLLER: pick it, tap a knob here, turn one there.
 *   Jam308.big(host)        jam.js's big view: KEY ON THE FM-1, NEW KEY, the board line.
 *   Jam308.page('scenes')   #309 SETUP's SCENES: what A-D do (band parts, busy, the drummer, a SCENE on the synth).
 * #309: jam.html mounts these as its GAMES and SETUP tabs (page(which, host, {embedded: true})); the old pages redirect.
 *   Jam308.trail(host)      jam2.js's SOUND page: FM-1 KNOBS LEAVE A TRAIL (hand moves solid, the room's dotted).
 * ?jam=test on any page pretends (made-up values) on that screen only and sends nothing. Text nodes only. Own file: if
 * it fails, every other page carries on. Pure parts run under Node (src/test/js/jam308.test.js).
 */
const Jam308 = (() => {
  // ---------- pure ----------
  /** The FM-1 drawing's parts: id, kind, x, y, w, h, label. Our own simple layout, labelled by name. Pure. */
  function layout() {
    const p = [{ id: 'SCREEN', kind: 'screen', x: 22, y: 22, w: 132, h: 48 }];
    [1, 2, 3, 4].forEach((n, i) => p.push({ id: 'K' + n, kind: 'knob', x: 168 + i * 46, y: 46, w: 32, h: 32, label: String(n) }));
    ['SEL', 'GLO', 'SEQ'].forEach((b, i) => p.push({ id: b, kind: 'button', x: 22 + i * 108, y: 90, w: 100, h: 24, label: b }));
    ['PLAY', 'ALGORITHM', 'SELECT'].forEach((b, i) => p.push({ id: b, kind: 'button', x: 22 + i * 108, y: 120, w: 100, h: 24, label: b }));
    p.push({ id: 'KEYS', kind: 'keys', x: 22, y: 152, w: 316, h: 34 });
    return p;
  }
  /** Which parts a step lights: {id: 'on' | 'no'}; "!PLAY" = lit as don't-touch. Pure. */
  function lit(step) {
    const m = {};
    ((step && step.lit) || []).forEach(x => { if (x.charAt(0) === '!') m[x.slice(1)] = 'no'; else m[x] = 'on'; });
    return m;
  }
  /** A HIT THE ONE bar's miss in ms as a place -1 (150 ms early) .. 1 (150 ms late); null = no tap. Pure. */
  function place(ms) { return ms == null ? null : Math.max(-1, Math.min(1, ms / 150)); }
  /** WHAT THE GHOST HEARD for a call: 16 cells {call, ans}. Pure. */
  function crCells(notes, answer) {
    const c = [];
    for (let i = 0; i < 16; i++) c.push({ call: false, ans: false });
    (notes || []).forEach(n => { if (c[n.step]) c[n.step].call = true; });
    (answer || []).forEach(a => { const s = Array.isArray(a) ? a[0] : a.step; if (c[s]) c[s].ans = true; });
    return c;
  }
  /** The trail as an SVG path (points [ms ago, value 0-127], newest on the right), or ''. Pure. */
  function trailPath(pts, span, w, h) {
    const l = (pts || []).slice().sort((a, b) => b[0] - a[0]);
    if (!l.length) return '';
    return l.map((p, i) => (i ? 'L' : 'M') + (w - w * Math.min(span, p[0]) / span).toFixed(1) + ' ' + (h - h * Math.max(0, Math.min(127, p[1])) / 127).toFixed(1)).join(' ');
  }
  /** The board in a line: "HIT THE ONE: AB 93, CD 80". Pure. */
  function boardLine(b) {
    const by = {};
    (b || []).forEach(e => { (by[e.game] = by[e.game] || []).push(e.initials + ' ' + e.score); });
    return Object.keys(by).map(g => g + ': ' + by[g].join(', ')).join(' / ');
  }
  /** Where a HIT THE ONE game is at `now` (box ms): count-in beats left, the bar playing, done. Pure. */
  function hitPhase(startAt, beatMs, bars, now) {
    const d = now - startAt;
    if (d < -beatMs * 4 - 1) return { phase: 'wait' };
    if (d < 0) return { phase: 'count', left: Math.ceil(-d / beatMs - 1e-6) };
    const bar = Math.floor(d / (beatMs * 4)) + 1;
    if (bar > bars) return { phase: 'done' };
    return { phase: 'play', bar, beat: Math.floor((d % (beatMs * 4)) / beatMs) + 1 };
  }
  /** Pretend data (?jam=test). Made-up values only. Pure. */
  function demoFm1() {
    const k = (say, l, screen, check) => Object.assign({ say, lit: l, screen }, check ? { check } : {});
    const knobs = ['K1', 'K2', 'K3', 'K4'];
    return { on: true, synth: 'FM-1', map: 'FM-1 / SHRUB', chip: 'KEY D, SCALE MINOR', keyWords: 'D MINOR', listening: null, heardKey: null, asking: false, newKey: null,
      done: { cc: 'GOT IT, CC IS ON', key: 'IN KEY' },
      flows: {
        key: { name: 'KEY', steps: [k('PRESS SEL. THE SCALE PAGE OPENS: KEY, SCALE, CHORD.', ['SEL'], 'KEY  SCALE  CHORD'), k('TURN A KNOB UNTIL THE SCREEN SHOWS KEY D.', knobs, 'KEY D'),
          k('THEN TURN A KNOB UNTIL IT SHOWS SCALE MINOR. (KEY -- MEANS THE SCALE IS OFF.)', knobs, 'SCALE MINOR'), k('PLAY 3 NOTES ON THE FM-1.', ['KEYS'], '', 'key')] },
        cc: { name: 'KNOBS', steps: [k('PRESS GLO. THAT\'S VOICING.', ['GLO'], 'VOICING'), k('PRESS GLO AGAIN. NOW IT\'S GLOBAL.', ['GLO'], 'GLOBAL'), k('PRESS SELECT UNTIL THE PAGE SAYS MIDI OUT.', ['SELECT'], 'MIDI OUT'),
          k('PRESS ALGORITHM UNTIL CC IS MARKED.', ['ALGORITHM'], '> CC'), k('TURN A KNOB UNTIL THE SCREEN SHOWS CC ON.', knobs, 'CC  ON'), k('TURN ANY KNOB.', knobs, '', 'cc')] },
        bass: { name: 'BASS', steps: [k('TAP PLAY A LOW NOTE. GHOST LINK SENDS ONE QUIET BASS NOTE ON CHANNEL 2.', [], '', 'bass'), k('NO LOW NOTE? PRESS GLO, THEN GLO AGAIN: GLOBAL.', ['GLO'], 'GLOBAL'),
          k('PRESS SELECT UNTIL THE PAGE SAYS MIDI IN.', ['SELECT'], 'MIDI IN'), k('PRESS ALGORITHM UNTIL BASS CH IS MARKED. IT\'S OFF AS IT COMES.', ['ALGORITHM'], '> BASS CH  OFF'),
          k('TURN A KNOB UNTIL THE SCREEN SHOWS BASS CH 2. THEN TRY THE LOW NOTE AGAIN.', knobs, 'BASS CH  2', 'bass')] },
        switch: { name: 'SWITCH', steps: [k('HOLD SEQ AND TURN KNOB 4 UNTIL THE SCREEN SHOWS SWITCH BAR. PATTERNS THEN CHANGE ON THE BAR LINE.', ['SEQ', 'K4'], 'SWITCH  BAR', 'switch')] },
        play: { name: 'PLAY', steps: [k('DON\'T PRESS PLAY ON THE FM-1. GHOST LINK STARTS AND STOPS IT WITH THE DECK. PRESSING PLAY TAKES THE CLOCK LEAD.', ['!PLAY'], '', 'play')] } } };
  }
  function demoGames() {
    return { on: true, owner: true, playing: true, key: 'D MINOR', now: Date.now(),
      board: [{ game: 'HIT THE ONE', initials: 'AB', score: 93, ms: 10 }, { game: 'HIT THE ONE', initials: 'ZK', score: 81, ms: 28 }, { game: 'CALL AND RESPONSE', initials: 'SAM', score: 88, ms: 0 }],
      call: { phase: 'done', out: 'synth', notes: [{ step: 0, len: 2, note: 62, vel: 110 }, { step: 3, len: 2, note: 65, vel: 90 }, { step: 6, len: 2, note: 69, vel: 90 }, { step: 10, len: 1, note: 65, vel: 90 }, { step: 12, len: 2, note: 62, vel: 90 }],
        answer: [[0, 62], [3, 65], [7, 69], [10, 65], [12, 60]], result: { rhythm: 90, inKey: 100, score: 94, line: 'THE GHOST WANTS THAT ONE ON A RECORD.', kept: true } },
      moment: { holding: false }, slots: ['PEAK TIME', 'DARK STAB', null, 'BREAK'],
      sceneNames: ['A WARM', 'B ACID', 'C FLOAT', 'D PEAK'],
      settings: { slots: ['PEAK TIME', 'DARK STAB', null, 'BREAK'], momentSlot: 1, momentImpact: true, keepBoard: false, callOut: 'synth',
        mixes: [{ name: 'A WARM', density: 0.6, parts: { bass: true, chords: true, arp: true, drums: true, fx: true }, drummer: null },
          { name: 'B ACID', density: 0.7, parts: { bass: true, chords: true, arp: false, drums: true, fx: true }, drummer: true },
          { name: 'C FLOAT', density: 0.45, parts: { bass: true, chords: true, arp: true, drums: false, fx: true }, drummer: false },
          { name: 'D PEAK', density: 1, parts: { bass: true, chords: true, arp: true, drums: true, fx: true }, drummer: null }] },
      scenes: ['PEAK TIME', 'DARK STAB', 'BREAK'] };
  }
  function demoControl() {
    return { device: 'auto', quantize: 16, part: 'synth', open: 'LAUNCH KEYS MINI', problem: null, learning: null,
      ports: [{ id: 'raw:midiC1D0', name: 'M-VAVE FM-1 MIDI 1', held: "JAM's synth" }, { id: 'raw:midiC2D0', name: 'Launch Keys Mini' }],
      targets: { 'macro:bright': 'BRIGHT', 'macro:dirt': 'DIRT', 'macro:space': 'SPACE', 'macro:move': 'MOVE', 'macro:punch': 'PUNCH', 'macro:wide': 'WIDE', 'param:m1': 'MACRO 1', 'param:m2': 'MACRO 2', 'param:m3': 'MACRO 3', 'param:m4': 'MACRO 4' },
      knobs: { 21: 'BRIGHT', 22: 'SPACE' } };
  }
  /** A pretend trail (?jam=test): a hand sweep and a slow room move. Pure. */
  function demoTrail() {
    const hand = [], room = [];
    for (let i = 0; i < 12; i++) hand.push([26000 - i * 900, 30 + i * 7]);
    for (let i = 0; i < 20; i++) room.push([29000 - i * 1500, 64 + Math.round(30 * Math.sin(i / 3))]);
    return { span: 30000, hand, room };
  }
  /** #309 KEY ON THE FM-1 / NEW KEY show only when the FM-1 is the output (no pick yet: when the box has an FM-1). Pure. */
  function fm1Shown(out, v) { return out === 'fm1' || (out == null && !!(v && v.fm1Key)); }
  const PURE = { fm1Shown, layout, lit, place, crCells, trailPath, boardLine, hitPhase, demoFm1, demoGames, demoControl, demoTrail };
  if (typeof document === 'undefined') return PURE;

  // ---------- the page ----------
  const testing = /[?&]jam=test\b/.test(location.search);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const btn = (text, cls) => { const b = el('button', cls || 'mini', text); b.type = 'button'; return b; };
  const set = (e, t) => { if (e && e.textContent !== t) e.textContent = t; };
  const SVG = 'http://www.w3.org/2000/svg';
  const svg = (tag, attrs, text) => { const e = document.createElementNS(SVG, tag); Object.keys(attrs || {}).forEach(k => e.setAttribute(k, attrs[k])); if (text != null) e.textContent = text; return e; };
  let noteEl = null, noteT = 0, embedded = false;
  // #309 the pages can sit together as tabs in jam.html: a line goes to the page on show (each has its own note)
  const seen = e => !!e && e.offsetParent !== null;
  function say(t, bad) {
    const all = Array.from(document.querySelectorAll('.j8-note')).filter(seen);
    const to = all.length ? all : (noteEl ? [noteEl] : []);
    to.forEach(n => { n.textContent = t || ''; n.classList.toggle('bad', !!bad); });
    clearTimeout(noteT);
    if (t) noteT = setTimeout(() => to.forEach(n => { n.textContent = ''; }), 7000);
  }
  /** #309 I KNOW THIS: one key on every page (glJamIKnow, '1' / '0'), else the box's default (jam.iknow). */
  function iknow(v) {
    let x = null;
    try { x = localStorage.getItem('glJamIKnow'); } catch (e) {}
    if (x === '1' || x === 'true') return true;
    if (x === '0' || x === 'false') return false;
    return !!(v && v.iknow);
  }
  /** #309 What this phone plays on (the start screen's pick): 'phone', 'fm1', 'synth', or null. */
  function output() { try { const v = localStorage.getItem('glJamOn'); return v ? JSON.parse(v) : null; } catch (e) { return null; } }
  async function getJ(path) {
    try { const r = await fetch(path, { cache: 'no-store' }); return r.ok ? await r.json() : { error: (await r.json().catch(() => ({}))).error || 'Not now.', status: r.status }; }
    catch (e) { return { error: 'No answer from the box.' }; }
  }
  async function send(path, body) {
    if (testing) { say('Pretend: nothing sent.'); return null; }
    try {
      const r = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) { say(j.error || (r.status === 401 ? "That needs the owner's password." : 'Not now.'), true); return null; }
      if (j.said) say(j.said);
      return j;
    } catch (e) { say('No answer from the box.', true); return null; }
  }
  const css = document.createElement('style');
  css.textContent = `
    .j8 { max-width: 760px; margin: 0 auto; padding: 10px 12px 24px; display: grid; gap: 10px; grid-template-columns: minmax(0, 1fr); font-variant-numeric: tabular-nums; }
    .j8 [hidden] { display: none !important; }
    .j8 > * { min-width: 0; }
    .j8-head { display: flex; flex-wrap: wrap; gap: 4px 12px; align-items: baseline; }
    .j8-head h1 { margin: 0; font-size: 18px; letter-spacing: .08em; }
    .j8-head .sub { color: var(--grey); font-size: 13px; letter-spacing: .06em; }
    .j8-row { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
    .j8-nav a { padding: 4px 8px; font-size: 12px; min-height: 0; }
    .j8 button.on { background: var(--fg); color: var(--bg); border-color: var(--fg); }
    .j8-note { min-height: 1.3em; font-size: 14px; letter-spacing: .02em; overflow-wrap: anywhere; }
    .j8-note.bad { color: var(--warn); }
    .j8-chip { display: inline-block; border: 2px solid var(--fg); padding: 4px 10px; font-weight: 700; letter-spacing: .08em; }
    .j8-fm1 { width: 100%; max-width: 520px; height: auto; max-height: 62vh; display: block; }
    .j8-fmw, .j8-side { display: grid; gap: 8px; min-width: 0; }
    .j8-fm1 text { font-family: inherit; letter-spacing: .06em; }
    .j8-fm1 .lit-on { animation: j8pulse 1.1s ease-in-out 6; }
    @keyframes j8pulse { 50% { opacity: .45; } }
    @media (prefers-reduced-motion: reduce) { .j8-fm1 .lit-on { animation: none; } }
    .j8-step { font-size: 20px; font-weight: 700; letter-spacing: .04em; line-height: 1.25; overflow-wrap: anywhere; }
    .j8-res { font-weight: 700; letter-spacing: .06em; overflow-wrap: anywhere; }
    .j8-big { min-height: 56px; font-size: 18px; font-weight: 700; letter-spacing: .08em; padding: 10px 16px; }
    .j8-tap { min-height: 34vh; width: 100%; font-size: 28px; font-weight: 700; letter-spacing: .1em; border: 3px solid var(--fg); background: var(--bg); color: var(--fg); touch-action: manipulation; user-select: none; -webkit-user-select: none; }
    .j8-tap.down { background: var(--fg); color: var(--bg); }
    .j8 section { border-top: 1px solid var(--line); padding-top: 8px; display: grid; gap: 8px; }
    .j8 h2 { margin: 0; font-size: 14px; letter-spacing: .12em; }
    .j8-strip { display: grid; gap: 2px; }
    .j8-strip svg { width: 100%; height: 44px; display: block; }
    .j8-pads { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; }
    .j8-pads button { min-height: 60px; font-size: 16px; font-weight: 700; touch-action: none; user-select: none; -webkit-user-select: none; }
    .j8-scenes { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; }
    .j8-scenes button { min-height: 56px; font-weight: 700; letter-spacing: .06em; overflow-wrap: anywhere; font-size: 14px; }
    .j8-board div { font-weight: 600; letter-spacing: .06em; overflow-wrap: anywhere; }
    .j8-targets { display: grid; grid-template-columns: repeat(auto-fill, minmax(110px, 1fr)); gap: 8px; }
    .j8-targets button { min-height: 56px; display: grid; gap: 2px; font-weight: 700; letter-spacing: .06em; }
    .j8-targets small { font-weight: 400; color: var(--grey); font-size: 11px; }
    .j8 select, .j8 input[type=text] { max-width: 100%; font: inherit; }
    .j8-trail { display: grid; gap: 2px; }
    .j8-trail svg { width: 100%; height: 36px; display: block; border-bottom: 1px solid var(--line); }
    .j8-pic.open, .j8-pic { display: block; }
    .j8-picbtn { display: none; justify-self: start; }
    body.jam-iknow .j8-pic:not(.open) { display: none; }
    body.jam-iknow .j8-picbtn { display: inline-flex; }
    .j8-mixes { display: grid; gap: 10px; }
    .j8-mix { display: grid; gap: 6px; border-left: 2px solid var(--line); padding-left: 8px; }
    .j8-small { font-size: 12px; color: var(--grey); letter-spacing: .04em; overflow-wrap: anywhere; }
    .jam-big .j8-chip { justify-self: start; font-size: 14px; }
    .jam-big .j8-newkey { font-weight: 700; letter-spacing: .06em; color: var(--warn, #ffb000); overflow-wrap: anywhere; }
    .jam-big .j8-newkey.chip { font-size: 12px; font-weight: 600; }
    @media (min-aspect-ratio: 4/3) and (max-height: 560px) {
      .j8-fmw { grid-template-columns: minmax(0, 3fr) minmax(0, 2fr); align-items: start; }
      .j8-fm1 { max-height: 70vh; }
      .j8-step { font-size: 15px; line-height: 1.2; }
      .j8-fmw .j8-big { min-height: 44px; font-size: 15px; padding: 6px 12px; }
    }`;
  document.head.appendChild(css);

  function header(host, title, sub) {
    const h = el('div', 'j8-head');
    const s = el('span', 'sub', sub || '');
    h.appendChild(el(embedded ? 'h2' : 'h1', null, title)); // #309 in a tab: a section title, as the other tabs
    h.appendChild(s);
    host.appendChild(h);
    noteEl = el('div', 'j8-note'); noteEl.setAttribute('role', 'status');
    if (embedded) return s; // #309 jam.html's tabs are the way around
    const r = el('div', 'j8-row j8-nav');
    [['JAM', 'jam.html']].forEach(x => { // #309 the other pages are tabs on the JAM page
      const a = el('a', 'btn mini', x[0]); a.href = x[1] + (testing ? '?jam=test' : ''); r.appendChild(a);
    });
    host.appendChild(r);
    return s;
  }

  // ================= the FM-1 drawing =================
  /** The FM-1 as a line drawing. Returns draw(step) that lights the step's parts and puts its screen text up. */
  function drawing(host) {
    const s = svg('svg', { viewBox: '0 0 360 200', class: 'j8-fm1', role: 'img', 'aria-label': 'The FM-1 with the part to use lit' });
    s.appendChild(svg('rect', { x: 6, y: 6, width: 348, height: 188, rx: 14, fill: 'none', stroke: 'currentColor', 'stroke-width': 2 }));
    const parts = {};
    layout().forEach(p => {
      const g = svg('g', { 'data-id': p.id });
      if (p.kind === 'screen') {
        g.appendChild(svg('rect', { x: p.x, y: p.y, width: p.w, height: p.h, rx: 3, fill: 'none', stroke: 'currentColor', 'stroke-width': 1.5 }));
        const t = svg('text', { x: p.x + 7, y: p.y + p.h / 2 + 4, 'font-size': 11, 'font-weight': 700, fill: 'currentColor' }, '');
        g.appendChild(t);
        parts[p.id] = { g, t };
      } else if (p.kind === 'knob') {
        const cx = p.x + p.w / 2, cy = p.y;
        const c = svg('circle', { cx, cy, r: 14, fill: 'none', stroke: 'currentColor', 'stroke-width': 2 });
        g.appendChild(c);
        g.appendChild(svg('line', { x1: cx, y1: cy, x2: cx, y2: cy - 10, stroke: 'currentColor', 'stroke-width': 2 }));
        g.appendChild(svg('text', { x: cx, y: cy + 29, 'font-size': 12, 'font-weight': 700, 'text-anchor': 'middle', fill: 'currentColor' }, p.label));
        parts[p.id] = { g, c };
      } else if (p.kind === 'button') {
        const r = svg('rect', { x: p.x, y: p.y, width: p.w, height: p.h, rx: 4, fill: 'none', stroke: 'currentColor', 'stroke-width': 1.5 });
        const t = svg('text', { x: p.x + p.w / 2, y: p.y + p.h / 2 + 4, 'font-size': 12, 'font-weight': 700, 'text-anchor': 'middle', fill: 'currentColor' }, p.label);
        const x1 = svg('line', { x1: p.x + 4, y1: p.y + 3, x2: p.x + p.w - 4, y2: p.y + p.h - 3, stroke: 'currentColor', 'stroke-width': 2 });
        const x2 = svg('line', { x1: p.x + p.w - 4, y1: p.y + 3, x2: p.x + 4, y2: p.y + p.h - 3, stroke: 'currentColor', 'stroke-width': 2 });
        g.append(r, t, x1, x2);
        parts[p.id] = { g, r, t, x1, x2 };
      } else if (p.kind === 'keys') {
        const n = 14, w = p.w / n;
        for (let i = 0; i < n; i++) g.appendChild(svg('rect', { x: p.x + i * w, y: p.y, width: w - 2, height: p.h, rx: 2, fill: 'none', stroke: 'currentColor', 'stroke-width': 1.2 }));
        parts[p.id] = { g };
      }
      s.appendChild(g);
    });
    host.appendChild(s);
    return step => {
      const L = lit(step);
      Object.keys(parts).forEach(id => {
        const p = parts[id], how = L[id];
        p.g.classList.toggle('lit-on', how === 'on');
        if (p.r) { p.r.setAttribute('fill', how === 'on' ? 'currentColor' : 'none'); p.t.setAttribute('fill', how === 'on' ? 'var(--bg, #000)' : 'currentColor'); }
        if (p.x1) { p.x1.style.display = how === 'no' ? '' : 'none'; p.x2.style.display = how === 'no' ? '' : 'none'; }
        if (p.c) p.c.setAttribute('stroke-width', how === 'on' ? 5 : 2);
        if (id === 'KEYS') p.g.querySelectorAll('rect').forEach(r => r.setAttribute('fill', how === 'on' ? 'currentColor' : 'none'));
        if (id === 'SCREEN') {
          p.t.textContent = (step && step.screen) || '';
          if (p.t.textContent.length > 17) p.t.setAttribute('textLength', '118'); else p.t.removeAttribute('textLength'); // stays inside the screen
        }
      });
    };
  }

  function fm1Page(host) {
    const sub = header(host, 'FM-1 SETUP', '');
    const chip = el('div', 'j8-chip', ''); chip.hidden = true;
    host.appendChild(chip);
    const tabs = el('div', 'j8-row'); host.appendChild(tabs);
    const wrap = el('div', 'j8-fmw'); host.appendChild(wrap);
    const drawHost = el('div', 'j8-pic'); wrap.appendChild(drawHost);
    const picB = btn('SHOW THE PICTURE', 'j8-picbtn'); // #309 I KNOW THIS: the steps only, the picture one tap away
    picB.addEventListener('click', () => { drawHost.classList.toggle('open'); set(picB, drawHost.classList.contains('open') ? 'HIDE THE PICTURE' : 'SHOW THE PICTURE'); });
    const draw = drawing(drawHost);
    const side = el('div', 'j8-side'); wrap.appendChild(side);
    const stepT = el('div', 'j8-step', ''); stepT.setAttribute('aria-live', 'polite');
    const count = el('div', 'j8-small', '');
    const nav = el('div', 'j8-row');
    const back = btn('PREVIOUS', 'j8-big'), next = btn('NEXT', 'j8-big'), check = btn('CHECK', 'j8-big');
    nav.append(back, check, next);
    const ask = el('div', 'j8-row'); ask.hidden = true;
    const yes = btn('YES, I HEARD IT', 'j8-big'), no = btn('NO', 'j8-big');
    ask.append(el('span', 'j8-res', 'DID YOU HEAR A LOW NOTE?'), yes, no);
    const res = el('div', 'j8-res', '');
    side.append(picB, stepT, count, nav, ask, res);
    host.appendChild(noteEl);
    host.appendChild(el('div', 'j8-small jhelp', 'The picture is ours, not a photo: find each button by its name. GHOST LINK can hear the FM-1\'s keys and knobs over the USB cable, so most steps end with a check. Only the low-note check makes a sound, and only when you tap it.'));
    let fv = testing ? demoFm1() : null, flow = 'key', i = 0;
    const tabB = {};
    function draw1() {
      if (!fv || !fv.flows) return;
      if (!Object.keys(tabB).length) Object.keys(fv.flows).forEach(k => {
        const b = btn(fv.flows[k].name); b.addEventListener('click', () => { flow = k; i = 0; draw1(); });
        tabB[k] = b; tabs.appendChild(b);
      });
      Object.keys(tabB).forEach(k => { tabB[k].classList.toggle('on', k === flow); set(tabB[k], fv.flows[k].name + (fv.done && fv.done[k] ? ' *' : '')); });
      const steps = fv.flows[flow].steps;
      i = Math.max(0, Math.min(steps.length - 1, i));
      const st = steps[i];
      draw(st);
      set(stepT, st.say);
      set(count, 'STEP ' + (i + 1) + ' OF ' + steps.length);
      back.disabled = i === 0; next.disabled = i === steps.length - 1;
      check.hidden = !st.check;
      set(check, st.check === 'bass' ? 'PLAY A LOW NOTE' : st.check === 'switch' ? 'DONE' : 'CHECK');
      ask.hidden = !(flow === 'bass' && fv.asking);
      const listening = fv.listening === flow || (flow === 'key' && fv.listening === 'key');
      const r = listening ? 'LISTENING...' + (flow === 'key' && fv.heardKey ? ' ' + fv.heardKey : '') : ((fv.done || {})[flow] || '');
      set(res, r);
      set(chip, fv.chip ? 'KEY ON THE FM-1: ' + fv.chip : ''); chip.hidden = !fv.chip;
      set(sub, (fv.synth || 'NO SYNTH YET') + (fv.on ? '' : ' / JAM IS OFF: the checks wait until it\'s on'));
    }
    back.addEventListener('click', () => { i--; draw1(); });
    next.addEventListener('click', () => { i++; draw1(); });
    check.addEventListener('click', async () => {
      const st = fv.flows[flow].steps[i];
      if (testing) { if (st.check === 'bass') { fv.asking = true; draw1(); } else say('Pretend: nothing sent.'); return; }
      const j = await send('/api/jam/fm1', { check: st.check });
      if (j && j.flows) { fv = j; draw1(); }
    });
    const answer = async a => {
      if (testing) { fv.asking = false; if (a === 'no') i = 1; draw1(); return; }
      const j = await send('/api/jam/fm1', { answer: a });
      if (j && j.flows) { fv = j; if (a === 'no') i = 1; draw1(); }
    };
    yes.addEventListener('click', () => answer('yes'));
    no.addEventListener('click', () => answer('no'));
    async function refresh() {
      if (testing) { draw1(); return; }
      const j = await getJ('/api/jam/fm1');
      if (j && j.flows) { fv = j; draw1(); } else if (j && j.error) say(j.error, true);
    }
    refresh();
    setInterval(() => { if (!document.hidden && seen(host)) refresh(); }, 1000);
  }

  // ================= WHAT THE GHOST HEARD =================
  function hitStrip(host) {
    const box = el('div', 'j8-strip'); box.hidden = true;
    const t = el('div', 'j8-small jhelp', 'WHAT THE GHOST HEARD: each bar\'s one is the middle line; your tap early (left) or late (right).');
    const s = svg('svg', { viewBox: '0 0 320 44', preserveAspectRatio: 'none', role: 'img', 'aria-label': 'Your taps against the one' });
    box.append(t, s); host.appendChild(box);
    return bars => {
      box.hidden = !bars;
      if (!bars) return;
      s.textContent = '';
      const w = 320 / bars.length;
      bars.forEach((ms, i) => {
        const x0 = i * w, mid = x0 + w / 2, p = place(ms);
        s.appendChild(svg('rect', { x: x0 + 1, y: 2, width: w - 2, height: 40, fill: 'none', stroke: 'currentColor', 'stroke-opacity': 0.35 }));
        s.appendChild(svg('line', { x1: mid, y1: 2, x2: mid, y2: 42, stroke: 'currentColor', 'stroke-opacity': 0.5 }));
        if (p == null) s.appendChild(svg('text', { x: mid, y: 27, 'font-size': 11, 'text-anchor': 'middle', fill: 'currentColor' }, '-'));
        else s.appendChild(svg('rect', { x: mid + p * (w / 2 - 3) - 2, y: 8, width: 4, height: 28, fill: 'currentColor' }));
      });
    };
  }
  function crStrip(host) {
    const box = el('div', 'j8-strip'); box.hidden = true;
    const t = el('div', 'j8-small jhelp', 'WHAT THE GHOST HEARD: the call on top, your answer under, one box per 16th.');
    const s = svg('svg', { viewBox: '0 0 320 44', preserveAspectRatio: 'none', role: 'img', 'aria-label': 'The call and your answer' });
    box.append(t, s); host.appendChild(box);
    return (notes, answer) => {
      const cells = crCells(notes, answer);
      box.hidden = !(notes && notes.length);
      s.textContent = '';
      cells.forEach((c, i) => {
        const x = i * 20;
        s.appendChild(svg('rect', { x: x + 1, y: 2, width: 18, height: 18, fill: c.call ? 'currentColor' : 'none', stroke: 'currentColor', 'stroke-opacity': i % 4 ? 0.3 : 0.8 }));
        s.appendChild(svg('rect', { x: x + 1, y: 24, width: 18, height: 18, fill: c.ans ? 'currentColor' : 'none', stroke: 'currentColor', 'stroke-opacity': i % 4 ? 0.3 : 0.8 }));
      });
    };
  }

  // ================= GAMES =================
  function phoneId() {
    let p = '';
    try { p = localStorage.getItem('glJamPhone') || localStorage.getItem('glJamGamePhone') || ''; if (!p) { p = Math.random().toString(36).slice(2, 12); localStorage.setItem('glJamGamePhone', p); } } catch (e) {}
    return p;
  }

  function gamesPage(host) {
    const sub = header(host, 'GAMES', 'ON THE BEAT');
    host.appendChild(noteEl);
    const tok = (location.hash.match(/[#&]t=([0-9a-f]{32})/) || [])[1] || '';
    const me = phoneId();
    let gv = testing ? demoGames() : null, skew = 0;
    const boxNow = () => Date.now() - skew;
    const ini = el('input'); ini.type = 'text'; ini.maxLength = 3; ini.size = 4; ini.placeholder = 'ABC'; ini.setAttribute('aria-label', 'Your initials for the board');
    try { ini.value = localStorage.getItem('glJamInitials') || ''; } catch (e) {}
    ini.addEventListener('change', () => { try { localStorage.setItem('glJamInitials', ini.value); } catch (e) {} });
    const ir = el('div', 'j8-row'); ir.append(el('label', 'j8-small', 'INITIALS FOR THE BOARD '), ini, el('span', 'j8-small', '(kept for tonight only)'));
    host.appendChild(ir);

    // ---- HIT THE ONE ----
    const s1 = el('section'); host.appendChild(s1);
    s1.appendChild(el('h2', null, 'HIT THE ONE'));
    s1.appendChild(el('div', 'j8-small jhelp', 'Tap the big square on the first beat of every bar, for 8 bars. One bar to count in. No sound: just you and the beat.'));
    const go1 = btn('START', 'j8-big'); s1.appendChild(go1);
    const tap = el('button', 'j8-tap', 'TAP ON THE 1'); tap.type = 'button'; tap.hidden = true; s1.appendChild(tap);
    const r1 = el('div', 'j8-res', ''); s1.appendChild(r1);
    const strip1 = hitStrip(s1);
    let game = null;
    go1.addEventListener('click', async () => {
      if (testing) { r1.textContent = 'SCORE 93. 10 MS OFF. TIGHT. THE GHOST NODDED ONCE.'; strip1([4, -12, 9, 22, -3, 15, null, 8]); return; }
      const j = await send('/api/jam/games/hit', { op: 'start', phone: me });
      if (!j || !j.id) return;
      game = { id: j.id, startAt: j.startAt, beatMs: j.beatMs, bars: j.bars, taps: [] };
      tap.hidden = false; go1.hidden = true; strip1(null); set(r1, '');
    });
    const hit = e => { e.preventDefault(); if (!game) return; game.taps.push(Math.round(boxNow())); tap.classList.add('down'); setTimeout(() => tap.classList.remove('down'), 90); };
    tap.addEventListener('pointerdown', hit);
    async function hitTick() {
      if (!game) return;
      const p = hitPhase(game.startAt, game.beatMs, game.bars, boxNow());
      set(tap, p.phase === 'count' ? 'GET READY: ' + p.left : p.phase === 'play' ? 'BAR ' + p.bar + ' OF ' + game.bars + (p.beat === 1 ? ' . 1 .' : '') : p.phase === 'wait' ? 'WAIT FOR IT' : 'DONE');
      if (p.phase === 'done' && boxNow() > game.startAt + game.bars * 4 * game.beatMs + game.beatMs) {
        const g = game; game = null;
        tap.hidden = true; go1.hidden = false;
        const j = await send('/api/jam/games/hit', { op: 'score', id: g.id, taps: g.taps, initials: ini.value });
        if (!j) return;
        set(r1, 'SCORE ' + j.score + '. ' + j.ms + ' MS OFF. ' + j.line + (j.newBest ? ' A NEW BEST FOR THIS PHONE.' : (j.best != null ? ' BEST TONIGHT: ' + j.best + '.' : '')));
        strip1(j.bars);
      }
    }

    // ---- CALL AND RESPONSE ----
    // #309 with THIS PHONE as the output, the call plays on this phone (GHOST SYNTH) and so do the answer pads; the
    // box still hears every answer (the pads post {heard:true}: scored, nothing to the synth)
    const onPhone = () => output() === 'phone' && !!window.GhostPlay;
    const s2 = el('section'); host.appendChild(s2);
    s2.appendChild(el('h2', null, 'CALL AND RESPONSE'));
    const crHelp = el('div', 'j8-small jhelp', ''); s2.appendChild(crHelp);
    const go2 = btn('PLAY ME A CALL', 'j8-big'); s2.appendChild(go2);
    const phase = el('div', 'j8-res', ''); s2.appendChild(phase);
    const pads = el('div', 'j8-pads'); s2.appendChild(pads);
    const r2 = el('div', 'j8-res', ''); s2.appendChild(r2);
    const strip2 = crStrip(s2);
    let padNotes = [], callSig = '';
    go2.addEventListener('click', async () => {
      const ph = onPhone();
      if (ph) window.GhostPlay.wake(); // the tap unlocks the phone's sound
      if (testing && ph) { const t = Date.now() + 600; window.GhostPlay.call(demoCall(), t, 484); set(phase, 'LISTEN...'); return; }
      const j = await send('/api/jam/games/call', { t: tok, phone: me, initials: ini.value, out: ph ? 'phone' : undefined });
      if (j && j.phase && gv) { gv.call = j; drawGames(); }
    });
    async function loadPads() {
      if (testing) { padNotes = [62, 64, 65, 67, 69, 70, 72, 74]; return; }
      const j = await getJ('/api/jam/pads' + (tok ? '?t=' + tok + '&phone=' + encodeURIComponent(me) : ''));
      if (j && Array.isArray(j.scale)) {
        const out = [], base = 12 * 5 + (j.root || 0);
        for (let i = 0; i < 8; i++) out.push(base + 12 * Math.floor(i / j.scale.length) + j.scale[i % j.scale.length]);
        padNotes = out;
      }
    }
    const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
    const padPost = b => { if (!testing) fetch('/api/jam/pad', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.assign({ t: tok, phone: me, part: 'synth' }, b)) }).catch(() => {}); };
    function buildPads() {
      const sig = padNotes.join(',');
      if (pads.dataset.sig === sig) return;
      pads.dataset.sig = sig; pads.textContent = '';
      padNotes.forEach(n => {
        const b = btn(NAMES[n % 12], null);
        const down = e => {
          e.preventDefault(); b.classList.add('on');
          if (onPhone()) { window.GhostPlay.note(n, true); padPost({ note: n, on: true, heard: true }); }
          else padPost({ note: n, on: true, vel: 0.7 });
        };
        const up = () => {
          if (!b.classList.contains('on')) return; b.classList.remove('on');
          if (onPhone()) window.GhostPlay.note(n, false); else padPost({ note: n, on: false });
        };
        b.addEventListener('pointerdown', down); b.addEventListener('pointerup', up); b.addEventListener('pointerleave', up); b.addEventListener('pointercancel', up);
        pads.appendChild(b);
      });
    }

    // ---- the board ----
    const s4 = el('section'); host.appendChild(s4);
    s4.appendChild(el('h2', null, 'TONIGHT\'S BOARD'));
    const board = el('div', 'j8-board'); s4.appendChild(board);
    const bo = el('div', 'j8-row'); s4.appendChild(bo);
    const keep = btn('KEEP THE BOARD AFTER TONIGHT: OFF');
    keep.addEventListener('click', () => send('/api/jam/games/settings', { keepBoard: !(gv && gv.settings && gv.settings.keepBoard) }).then(j => { if (j) { gv = j; drawGames(); } }));
    const clear = btn('CLEAR THE BOARD');
    clear.addEventListener('click', () => { if (confirm('Clear tonight\'s board?')) send('/api/jam/games/settings', { clearBoard: true }).then(j => { if (j) { gv = j; drawGames(); } }); });
    bo.append(keep, clear);

    function drawGames() {
      if (!gv) return;
      set(sub, gv.on ? (gv.key ? gv.key : 'KEY NOT KNOWN') + (gv.playing ? '' : ' / PLAY A DECK') : 'JAM IS OFF');
      set(crHelp, onPhone()
        ? 'The box makes a short riff in the key and this phone plays it. Answer it in the next bar on these pads. A good answer is kept as a GHOST TAKE.'
        : 'The box plays a short riff in the key on the synth. Answer it in the next bar on these pads (or the FM-1\'s keys). A good answer is kept as a GHOST TAKE.');
      const c = gv.call || {};
      const ph = c.phase === 'ready' ? 'LISTEN: THE CALL IS COMING' : c.phase === 'call' ? 'LISTEN...' : c.phase === 'answer' ? 'YOUR TURN: ANSWER NOW' : '';
      set(phase, ph);
      go2.disabled = c.phase === 'ready' || c.phase === 'call' || c.phase === 'answer';
      // #309 the call on this phone: once per call, on the box's beat
      const sigC = c.phase === 'ready' && c.out === 'phone' && c.callAt ? c.callAt + '|' + (c.notes || []).length : '';
      if (sigC && sigC !== callSig && onPhone()) { callSig = sigC; window.GhostPlay.call(c.notes || [], c.callAt, c.beatMs || 500); }
      const r = c.result;
      set(r2, r ? 'SCORE ' + r.score + ' (RHYTHM ' + r.rhythm + ', IN KEY ' + r.inKey + '). ' + r.line + (r.kept ? ' KEPT IN GHOST TAKES.' : '') : '');
      strip2(r || c.phase === 'answer' ? c.notes : null, c.answer);
      buildPads();
      const own = !!gv.owner;
      bo.hidden = !own;
      if (own) { const st = gv.settings || {}; set(keep, 'KEEP THE BOARD AFTER TONIGHT: ' + (st.keepBoard ? 'ON' : 'OFF')); keep.classList.toggle('on', !!st.keepBoard); }
      const bl = gv.board || [];
      board.textContent = '';
      if (!bl.length) board.appendChild(el('div', 'j8-small', 'Nobody yet. Initials only, gone after tonight.'));
      bl.forEach(e => board.appendChild(el('div', null, e.game + ': ' + e.initials + ' ' + e.score + (e.ms ? ' (' + e.ms + ' MS)' : ''))));
    }
    async function refresh() {
      if (testing) { await loadPads(); drawGames(); return; }
      const t1 = Date.now();
      const j = await getJ('/api/jam/games');
      if (j && j.call) { if (typeof j.now === 'number') skew = (t1 + Date.now()) / 2 - j.now; gv = j; if (!padNotes.length) await loadPads(); drawGames(); }
      else if (j && j.error) set(sub, j.error);
    }
    refresh();
    setInterval(() => { if (!document.hidden && seen(host)) refresh(); }, testing ? 1000 : 700);
    setInterval(() => { if (game || seen(host)) hitTick(); }, 50);
    if (testing) { set(r1, 'SCORE 93. 10 MS OFF. TIGHT. THE GHOST NODDED ONCE.'); strip1([4, -12, 9, 22, -3, 15, null, 8]); }
  }

  // ================= #309 SCENES (SETUP): what each of A-D does, whatever plays =================
  const demoCall = () => demoGames().call.notes;
  function scenesPage(host) {
    const sub = header(host, 'SCENES', 'A TO D');
    host.appendChild(noteEl);
    host.appendChild(el('div', 'j8-small jhelp', 'Each scene sets which parts the band plays, how busy it is and the drummer, and (on a synth) a SCENE saved on the SOUND page. A tap on the PLAY tab switches it on the next bar, on every phone and the synth together.'));
    const list = el('div', 'j8-mixes'); host.appendChild(list);
    const mom = el('div', 'j8-row'); host.appendChild(mom);
    const momS = el('select'); momS.setAttribute('aria-label', 'DROP MOMENT loads');
    const ml = el('label', 'j8-small', 'DROP MOMENT LOADS '); ml.appendChild(momS); mom.appendChild(ml);
    momS.addEventListener('change', () => send('/api/jam/games/settings', { momentSlot: Number(momS.value) }));
    let gv = testing ? demoGames() : null;
    const rows = [];
    const PARTS = [['bass', 'BASS'], ['chords', 'CHORDS'], ['arp', 'ARP'], ['drums', 'DRUMS'], ['fx', 'FX']];
    const post = async b => { const j = await send('/api/jam/scenes', b); if (j && j.slots) { gv = Object.assign(gv || {}, j); draw(); } };
    for (let n = 1; n <= 4; n++) {
      const r = el('div', 'j8-mix');
      const t = el('div', 'j8-res', '');
      const pr = el('div', 'j8-row'), pb = {};
      PARTS.forEach(x => { const b = btn(x[1]); b.addEventListener('click', () => { const m = mixOf(n); const parts = Object.assign({}, m.parts || {}); parts[x[0]] = !parts[x[0]]; post({ slot: n, mix: { parts } }); }); pb[x[0]] = b; pr.appendChild(b); });
      const dr = el('div', 'j8-row');
      const dens = el('select'); dens.setAttribute('aria-label', 'Scene ' + n + ' busy');
      [[0.3, 'SPARSE'], [0.45, 'LIGHT'], [0.6, 'MEDIUM'], [0.7, 'BUSY'], [1, 'ALL IN']].forEach(x => { const o = el('option', null, x[1]); o.value = String(x[0]); dens.appendChild(o); });
      dens.addEventListener('change', () => post({ slot: n, mix: { density: Number(dens.value) } }));
      const drum = el('select'); drum.setAttribute('aria-label', 'Scene ' + n + ' drummer');
      [['', 'LEAVE IT'], ['on', 'ON'], ['off', 'OFF']].forEach(x => { const o = el('option', null, x[1]); o.value = x[0]; drum.appendChild(o); });
      drum.addEventListener('change', () => post({ slot: n, mix: { drummer: drum.value === '' ? null : drum.value === 'on' } }));
      const snd = el('select'); snd.setAttribute('aria-label', 'Scene ' + n + ' sound on the synth');
      snd.addEventListener('change', () => post({ slot: n, name: snd.value }));
      const l1 = el('label', 'j8-small', 'BUSY '), l2 = el('label', 'j8-small', 'DRUMMER '), l3 = el('label', 'j8-small', 'SYNTH SOUND ');
      l1.appendChild(dens); l2.appendChild(drum); l3.appendChild(snd);
      dr.append(l1, l2, l3);
      r.append(t, pr, dr); list.appendChild(r);
      rows.push({ t, pb, dens, drum, snd });
    }
    function mixOf(n) { return ((gv && gv.settings && gv.settings.mixes) || [])[n - 1] || {}; }
    function draw() {
      if (!gv) return;
      set(sub, gv.owner ? 'A TO D' : 'THE OWNER SETS THESE');
      list.hidden = !gv.owner; mom.hidden = !gv.owner;
      const names = gv.scenes || [], sig = names.join('|');
      const sn = gv.sceneNames || ['A', 'B', 'C', 'D'];
      if (momS.dataset.sig !== sn.join('|')) { momS.dataset.sig = sn.join('|'); momS.textContent = ''; [['0', 'NO SCENE']].concat(sn.map((x, i) => [String(i + 1), x])).forEach(x => { const o = el('option', null, x[1]); o.value = x[0]; momS.appendChild(o); }); }
      if (document.activeElement !== momS) momS.value = String((gv.settings || {}).momentSlot || 0);
      rows.forEach((r, i) => {
        const m = mixOf(i + 1);
        set(r.t, 'SCENE ' + (m.name || sn[i] || ''));
        Object.keys(r.pb).forEach(k => r.pb[k].classList.toggle('on', !!(m.parts && m.parts[k])));
        if (document.activeElement !== r.dens) r.dens.value = String(m.density == null ? 0.6 : m.density);
        if (document.activeElement !== r.drum) r.drum.value = m.drummer == null ? '' : m.drummer ? 'on' : 'off';
        if (r.snd.dataset.sig !== sig) { r.snd.dataset.sig = sig; r.snd.textContent = ''; const z = el('option', null, 'AS IT IS'); z.value = ''; r.snd.appendChild(z); names.forEach(x => { const o = el('option', null, x); o.value = x; r.snd.appendChild(o); }); }
        if (document.activeElement !== r.snd) r.snd.value = (gv.slots || [])[i] || '';
      });
    }
    async function refresh() {
      if (testing) { draw(); return; }
      const j = await getJ('/api/jam/games');
      if (j && j.call) { gv = j; draw(); } else if (j && j.error) set(sub, j.error);
    }
    refresh();
    setInterval(() => { if (!document.hidden && seen(host)) refresh(); }, 3000);
  }

  // ================= ANY MIDI CONTROLLER =================
  function controlPage(host) {
    const sub = header(host, 'CONTROLLER', 'ANY MIDI CONTROLLER');
    host.appendChild(noteEl);
    host.appendChild(el('div', 'j8-small jhelp', 'Plug a MIDI keyboard or pad controller into the box as well as the synth. Its keys play the pads, always in the key. Its knobs move the SOUND knobs: tap a knob below, then turn one on the controller. Remembered for that controller.'));
    const r = el('div', 'j8-row'); host.appendChild(r);
    const dev = el('select'); dev.setAttribute('aria-label', 'Controller');
    const q = el('select'); q.setAttribute('aria-label', 'Snap');
    [[16, '16THS'], [8, '8THS'], [0, 'OFF']].forEach(x => { const o = el('option', null, x[1]); o.value = String(x[0]); q.appendChild(o); });
    const part = el('select'); part.setAttribute('aria-label', 'Keys play');
    [['synth', 'SYNTH'], ['bass', 'BASS'], ['drums', 'DRUMS']].forEach(x => { const o = el('option', null, x[1]); o.value = x[0]; part.appendChild(o); });
    const l1 = el('label', 'j8-small', 'CONTROLLER '); l1.appendChild(dev);
    const l2 = el('label', 'j8-small', 'SNAP '); l2.appendChild(q);
    const l3 = el('label', 'j8-small', 'KEYS PLAY '); l3.appendChild(part);
    r.append(l1, l2, l3);
    const state = el('div', 'j8-res', ''); host.appendChild(state);
    const tg = el('div', 'j8-targets'); host.appendChild(tg);
    let cv = testing ? demoControl() : null;
    const post = async b => { const j = await send('/api/jam/control', b); if (j && j.ports) { cv = j; draw(); } };
    dev.addEventListener('change', () => post({ device: dev.value }));
    q.addEventListener('change', () => post({ quantize: Number(q.value) }));
    part.addEventListener('change', () => post({ part: part.value }));
    function draw() {
      if (!cv) return;
      const sig = (cv.ports || []).map(p => p.id + (p.held || '')).join('|');
      if (dev.dataset.sig !== sig) {
        dev.dataset.sig = sig; dev.textContent = '';
        [['off', 'OFF'], ['auto', 'AUTO (the one that isn\'t the synth)']].forEach(x => { const o = el('option', null, x[1]); o.value = x[0]; dev.appendChild(o); });
        (cv.ports || []).forEach(p => { const o = el('option', null, p.name + (p.held ? ' (' + p.held.toUpperCase() + ')' : '')); o.value = p.id; o.disabled = !!p.held; dev.appendChild(o); });
      }
      if (document.activeElement !== dev) dev.value = cv.device;
      if (document.activeElement !== q) q.value = String(cv.quantize);
      if (document.activeElement !== part) part.value = cv.part;
      set(state, cv.device === 'off' ? 'OFF' : cv.open ? 'LISTENING TO ' + cv.open + (cv.learning ? ': TURN A KNOB ON IT NOW' : '') : 'PLUG IN A CONTROLLER (JAM must be on)');
      set(sub, cv.open || 'ANY MIDI CONTROLLER');
      const mapped = {};
      Object.keys(cv.knobs || {}).forEach(cc => { (mapped[cv.knobs[cc]] = mapped[cv.knobs[cc]] || []).push(cc); });
      const sigT = Object.keys(cv.targets || {}).join('|');
      if (tg.dataset.sig !== sigT) {
        tg.dataset.sig = sigT; tg.textContent = '';
        Object.keys(cv.targets || {}).forEach(id => {
          const b = btn('', null); b.dataset.id = id;
          b.append(el('span', null, cv.targets[id]), el('small', null, ''));
          b.addEventListener('click', () => post({ learn: id }));
          tg.appendChild(b);
        });
      }
      tg.querySelectorAll('button').forEach(b => {
        const lb = cv.targets[b.dataset.id], m = mapped[lb];
        b.classList.toggle('on', cv.learning === b.dataset.id);
        set(b.lastChild, cv.learning === b.dataset.id ? 'TURN A KNOB NOW' : m ? 'CC ' + m.join(', ') : 'TAP, THEN TURN');
      });
    }
    async function refresh() {
      if (testing) { draw(); return; }
      const j = await getJ('/api/jam/control');
      if (j && j.ports) { cv = j; draw(); } else if (j && j.error) say(j.error, true);
    }
    refresh();
    setInterval(() => { if (!document.hidden && seen(host)) refresh(); }, 1500);
  }

  // ================= hooks for jam.js and jam2.js =================
  /** jam.js's big view: KEY ON THE FM-1 (all the time with an FM-1), NEW KEY (a chip with I KNOW THIS), the board. */
  function big(host) {
    const chip = el('div', 'j8-chip', ''), nk = el('div', 'j8-newkey', ''), bl = el('div', 'jfits', '');
    chip.hidden = true; nk.hidden = true; bl.hidden = true;
    nk.setAttribute('role', 'status');
    host.insertBefore(nk, host.children[2] || null); // right under the key: what to turn
    host.insertBefore(chip, nk);
    host.append(bl);
    return v => {
      const on = !!(v && v.on);
      const fm = fm1Shown(output(), v); // #309 only when the FM-1 is what this phone plays on
      const c = on && fm && v.fm1Key ? 'KEY ON THE FM-1: ' + v.fm1Key : '';
      set(chip, c); chip.hidden = !c;
      // I KNOW THIS keeps NEW KEY a small chip
      set(nk, on && fm && v.newKey ? v.newKey : ''); nk.hidden = !(on && fm && v.newKey); nk.classList.toggle('chip', iknow(v));
      const b = on ? boardLine(v.board) : '';
      set(bl, b ? 'TONIGHT: ' + b : ''); bl.hidden = !b;
    };
  }
  /** jam2.js's SOUND page: the trail. Returns draw(trail). */
  function trail(host) {
    const box = el('div', 'j8-trail');
    const t = el('div', 'j8-small jhelp', 'THE LAST 30 S OF KNOB MOVES: yours solid, the room\'s dotted.');
    const s = svg('svg', { viewBox: '0 0 300 36', preserveAspectRatio: 'none', role: 'img', 'aria-label': 'Knob moves in the last 30 seconds' });
    const hand = svg('path', { d: '', fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'vector-effect': 'non-scaling-stroke' });
    const room = svg('path', { d: '', fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-dasharray': '2 4', 'vector-effect': 'non-scaling-stroke' });
    s.append(room, hand); box.append(t, s); host.appendChild(box);
    return tr => {
      if (!tr) { box.hidden = true; return; }
      const span = tr.span || 30000;
      hand.setAttribute('d', trailPath(tr.hand, span, 300, 36));
      room.setAttribute('d', trailPath(tr.room, span, 300, 36));
      box.hidden = !((tr.hand && tr.hand.length) || (tr.room && tr.room.length));
    };
  }

  /**
   * Draws a round 3 page into `host` (default #j3). Builder A's JAM start screen can mount these as tabs inside
   * jam.html: Jam308.page('games', someDiv). Each page is self-contained (its own polling, its own status line).
   */
  function page(which, host0, opts) {
    try {
      const host = host0 || document.getElementById('j3');
      if (!host) return;
      embedded = !!(opts && opts.embedded);
      host.classList.add('j8');
      if (which === 'fm1') fm1Page(host);
      else if (which === 'games') gamesPage(host);
      else if (which === 'control') controlPage(host);
      else if (which === 'scenes') scenesPage(host);
    } catch (e) { /* the page carries on */ }
  }
  return Object.assign({ page, big, trail, iknow, output }, PURE);
})();
if (typeof window !== 'undefined') window.Jam308 = Jam308;
if (typeof module !== 'undefined') module.exports = Jam308;
