'use strict';
/*
 * #306 JAM round 3 on the phone (ghostsynth.js is the engine). Off with JAM: nothing shows, nothing plays.
 *   Jam3.start('page')  jam.html: WHAT ARE YOU PLAYING ON? (THIS PHONE / FM-1 / ANOTHER SYNTH / THE BOX #312), then
 *                       one big PLAY ALONG. On THIS PHONE: the GHOST BAND's plan (or the phone's own band until the box
 *                       has one) through GHOST SYNTH, parts with mute / solo / level, TAKE OVER, pads always in key,
 *                       the six knobs + MACRO 1-4, sounds, SCENES on the next bar, DROP MOMENT, TAP 4 TIMES ON THE
 *                       KICK, a small live picture with the ghost nodding, one TRY THIS line at a time, I KNOW THIS.
 *   Jam3.pads()         jam-pads.html: PLAY ON THE BOX / THIS PHONE / BOTH, each phone its own sound (jam2.js asks
 *                       window.GhostPads before it sends a pad).
 * Laptop keys: A-L pads, 1-6 knobs, space PLAY ALONG, ? the list. ?jam=test pretends (made-up key and tempo).
 * Text nodes only. Own file: if it fails, the page carries on. Pure parts run under Node (src/test/js/jam306.test.js).
 */
const Jam3 = (() => {
  const G = typeof GhostSynth !== 'undefined' ? GhostSynth : (typeof require === 'function' ? require('./ghostsynth.js') : null);
  const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  /**
   * Where to start. #324 (Jan 1: JAM opened on THIS PHONE with the FM-1 plugged in and ready): the FM-1 when the box
   * says one is plugged in, unless this phone picked THIS PHONE while an FM-1 was there (pickedWithFm1), or picked
   * ANOTHER SYNTH / THE BOX; else this phone's last pick; else the pads on THIS PHONE (no question first). Pure.
   */
  function fm1Ready(health) { const h = String(health || ''); return /FM-1/.test(h) && !/PLUG IN|CAN'T SEND|IS ON /.test(h); }
  function pickStart(saved, health, pickedWithFm1) {
    if (fm1Ready(health) && (saved == null || saved === 'fm1' || (saved === 'phone' && !pickedWithFm1))) return 'fm1';
    if (saved === 'phone' || saved === 'fm1' || saved === 'synth' || saved === 'box') return saved; // #312 THE BOX too
    return 'phone';
  }
  /**
   * #324 SOUND PRESETS over the pads: one tap = a sound + its knobs. WARM / ACID / FLOAT / PEAK are SCENES A-D (Richard
   * played them as presets on Jan 1): they also switch the scene, on the next bar, for the band and the box. Pure data.
   */
  const PRESETS = [
    { id: 'warm', name: 'WARM', sound: 'NIGHT PAD', scene: 0 }, { id: 'acid', name: 'ACID', sound: 'RAVE STAB', scene: 1 },
    { id: 'float', name: 'FLOAT', sound: 'CHOIR-ISH', scene: 2 }, { id: 'peak', name: 'PEAK', sound: 'HOOVER-ISH', scene: 3 },
    { id: 'keys', name: 'KEYS', sound: 'GLASS KEYS' }, { id: 'pluck', name: 'PLUCK', sound: 'PLUCK' },
    { id: 'bell', name: 'BELL', sound: 'BELL' }, { id: 'lead', name: 'LEAD', sound: 'SOFT LEAD' },
  ];
  /** #324 The DRUM MACHINE's sounds (GHOST SYNTH's drums) and its beat presets: 16 steps, x = hit, o = soft, . = rest. */
  const DM_SOUNDS = [['kick', 'KICK'], ['snare', 'SNARE'], ['clap', 'CLAP'], ['chat', 'HAT'], ['ohat', 'OPEN HAT'], ['perc', 'PERC']];
  const E16 = '................';
  const BEATS = {
    HOUSE: { kick: 'x...x...x...x...', clap: '....x.......x...', chat: 'o.x.o.x.o.x.o.x.', ohat: '..x...x...x...x.', snare: E16, perc: E16 },
    TECHNO: { kick: 'x...x...x...x...', clap: E16, snare: '....o.......o...', chat: 'xoxoxoxoxoxoxoxo', ohat: '..x...x...x...x.', perc: '...o.....o....o.' },
    GARAGE: { kick: 'x......x..x.....', snare: '....x.......x...', clap: E16, chat: 'o.x.o.xo..x.o.xx', ohat: E16, perc: '......o.......o.' },
    BREAKS: { kick: 'x.x.......x..x..', snare: '....x.......x...', clap: E16, chat: 'x.x.x.x.x.x.x.x.', ohat: E16, perc: '.......o.o......' },
    'HALF-TIME': { kick: 'x.........x.....', snare: '........x.......', clap: E16, chat: 'x.o.x.o.x.o.x.o.', ohat: E16, perc: E16 },
    EMPTY: { kick: E16, snare: E16, clap: E16, chat: E16, ohat: E16, perc: E16 },
  };
  /** A drum machine pattern, every sound 16 steps of x / o / . (a broken or missing row = rests). Pure. */
  function cleanBeat(p) {
    const out = {};
    DM_SOUNDS.forEach(d => { const r = String((p && p[d[0]]) || ''); out[d[0]] = /^[xo.]{16}$/.test(r) ? r : E16; });
    return out;
  }
  /** One step tapped: rest = hit, hit = rest (soft = rest). Pure. */
  function toggleStep(row, i) { const r = String(row || E16).padEnd(16, '.').slice(0, 16); return r.slice(0, i) + (r[i] === '.' ? 'x' : '.') + r.slice(i + 1); }
  /** What the drum machine plays on 16th number s (from bar 1): [[sound, velocity 0-127]]. vols 0-100 per sound. Pure. */
  function stepHits(beat, s, vols) {
    const i = ((s % 16) + 16) % 16, out = [];
    DM_SOUNDS.forEach(d => {
      const c = (beat[d[0]] || E16)[i], v = vols && vols[d[0]] != null ? vols[d[0]] : 80;
      if ((c === 'x' || c === 'o') && v > 0) out.push([d[0], Math.max(1, Math.round((c === 'x' ? 118 : 72) * v / 100))]);
    });
    return out;
  }
  /** Which BEATS preset this pattern is (or null: changed by hand). Pure. */
  function beatName(beat) { const b = cleanBeat(beat); return Object.keys(BEATS).find(n => DM_SOUNDS.every(d => cleanBeat(BEATS[n])[d[0]] === b[d[0]])) || null; }
  /** #324 The pads' height: what's left of the screen under them, never tiny, never huge. Pure. */
  function padsHeight(viewH, top, min, max) { return Math.round(Math.max(min || 180, Math.min(max || 560, (viewH || 0) - (top || 0) - 12))); }
  /** #324 The parts a band starts with over a playing track: the track has the bass, the chords and the kick. Pure. */
  function lightStart(light) { return light ? { mute: { bass: true, chords: true }, kickOff: true } : { mute: {}, kickOff: false }; }
  /** #324 Every part of the box's band off while it plays (the FM-1 then gets nothing). Pure. */
  function allOff(b) { return !!(b && b.on && b.parts && Object.keys(b.parts).length && Object.values(b.parts).every(v => !v)); }
  /** A laptop key: A-L = pads 0-8, 1-6 = knobs, space = PLAY ALONG, ? = the list. Null = not ours. Pure. */
  function keyAction(k) {
    const pads = 'asdfghjkl', i = pads.indexOf(String(k).toLowerCase());
    if (k && k.length === 1 && i >= 0) return { pad: i };
    if (/^[1-6]$/.test(k)) return { knob: Number(k) - 1 };
    if (k === ' ' || k === 'Spacebar') return { play: true };
    if (k === '?') return { help: true };
    return null;
  }
  /** A chord's name from its notes: "F#m", "C", "Bdim". Pure. */
  function chordName(ns) {
    const r = ns[0], t = ns[1] - r, f = ns[2] - r;
    return NAMES[((r % 12) + 12) % 12] + (t === 3 && f === 6 ? 'dim' : t === 3 ? 'm' : '');
  }
  /** The pads for a part: notes in the key (chords = the key's own triads), drums by name, fx moments. Pure. */
  function takePads(part, key) {
    const k = G.keyOf(key), sc = k.minor ? G.MINOR : G.MAJOR, out = [];
    if (part === 'drums') return [['KICK', 'kick'], ['SNARE', 'snare'], ['CLAP', 'clap'], ['CL HAT', 'chat'], ['OP HAT', 'ohat'], ['RIM', 'rim'], ['PERC', 'perc'], ['TOM', 'tom'], ['CRASH', 'crash']].map(x => ({ label: x[0], drum: x[1] }));
    if (part === 'fx') return [{ label: 'IMPACT', fx: 'impact' }, { label: 'RISER 1 BAR', fx: 'riser1' }, { label: 'RISER 2 BARS', fx: 'riser2' }, { label: 'CRASH', drum: 'crash' }];
    for (let i = 0; i < 9; i++) {
      if (part === 'chords') { const ns = G.triad(k, i % 7, 48 + 12 * Math.floor(i / 7)); out.push({ label: chordName(ns), notes: ns, root: i % 7 === 0 }); continue; }
      const base = part === 'bass' ? 36 : part === 'arp' ? 72 : 60;
      const n = base + k.root + sc[i % 7] + 12 * Math.floor(i / 7);
      out.push({ label: NAMES[n % 12] + (Math.floor(n / 12) - 1), notes: [n], root: i % 7 === 0 });
    }
    return out;
  }
  /** A knob's angle 0-127 and an SVG arc (as the SOUND page's). Pure. */
  function angle(v) { return -135 + 270 * Math.max(0, Math.min(127, Number(v) || 0)) / 127; }
  function arc(cx, cy, r, a0, a1) {
    const p = a => { const t = (a - 90) * Math.PI / 180; return [cx + r * Math.cos(t), cy + r * Math.sin(t)]; };
    if (a1 - a0 < 0.5) a1 = a0 + 0.5;
    const s = p(a0), e = p(a1);
    return 'M' + s[0].toFixed(2) + ' ' + s[1].toFixed(2) + ' A' + r + ' ' + r + ' 0 ' + (a1 - a0 > 180 ? 1 : 0) + ' 1 ' + e[0].toFixed(2) + ' ' + e[1].toFixed(2);
  }
  /** "PHONE DELAY +40 MS". Pure. */
  function delayWords(ms) { return 'PHONE DELAY ' + (ms > 0 ? '+' : '') + Math.round(ms || 0) + ' MS'; }
  /** The line under PLAY ALONG: who's writing the notes, the tempo, the key. Pure. */
  function statusLine(o) {
    if (!o.jamOn) return 'JAM IS OFF';
    if (!o.playing) return o.deck ? 'WAITING FOR THE DECK TO PLAY' : 'PLAY A DECK';
    const who = o.band ? 'GHOST BAND (THE BOX)' : 'PHONE BAND (MADE HERE)';
    return [who, o.bpm ? o.bpm.toFixed(1) : '', o.key || ''].filter(Boolean).join(' / ');
  }
  /**
   * #309 An fx note from a plan: 'riser' (8+ steps), 'impact' (a low short one: the phone band's), else 'note' (the
   * GHOST BAND's riser climbs in short pitched notes; each is a note, never a burst of impacts). Pure.
   */
  function fxKind(e, bpm) {
    const stepMs = 15000 / (bpm || 124);
    if (e.dur >= stepMs * 8 - 1) return 'riser';
    return e.note < 48 ? 'impact' : 'note';
  }
  /** #309 One impact per drop on this phone: the plan's crash / low hit on a beat this phone already hit (or a crash within a bar of it). Pure. */
  function dupImpact(e, beats) {
    if (!e || e.part !== 'drums' || !(e.note === 49 || e.note === 36) || !beats || !beats.length) return false;
    const b = e.bar * 4 + (e.step || 0) / 4;
    return beats.some(x => Math.abs(x - b) < 0.01 || (e.note === 49 && Math.abs(x - b) < 4));
  }
  /** #309 The box's scene as a signature (slot + bar). Pure. */
  function sceneSig(bar, slot) { return slot ? slot + '@' + (bar == null ? 'now' : bar) : ''; }
  /** #309 The box switched a scene ({slot 1-4, bar}): this phone's scene (0-3) and the bar to land on (null = now). Pure. */
  function sceneFromBox(bs, curBar) {
    if (!bs || !(bs.slot >= 1 && bs.slot <= 4)) return null;
    const bar = bs.bar == null || curBar == null || bs.bar <= curBar ? null : bs.bar;
    return { i: bs.slot - 1, bar };
  }
  /** #309 I KNOW THIS from the one key (glJamIKnow: '1' / '0', or an older 'true' / 'false'), else the box's default. Pure. */
  function iknowOf(raw, boxDefault) {
    if (raw === '1' || raw === 'true' || raw === 1 || raw === true) return true;
    if (raw === '0' || raw === 'false' || raw === 0 || raw === false) return false;
    return !!boxDefault;
  }
  const PURE = { fm1Ready, PRESETS, DM_SOUNDS, BEATS, cleanBeat, toggleStep, stepHits, beatName, padsHeight, lightStart, allOff, pickStart, keyAction, chordName, takePads, angle, arc, delayWords, statusLine, fxKind, dupImpact, sceneSig, sceneFromBox, iknowOf };
  if (typeof document === 'undefined' || !G) return PURE;

  // ================= browser =================
  const q = location.search;
  const testing = /[?&]jam=test\b/.test(q), t0 = Date.now();
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const btn = (text, cls, id) => { const b = el('button', cls || null, text); b.type = 'button'; if (id) b.id = id; return b; };
  const set = (e, t) => { if (e && e.textContent !== t) e.textContent = t; };
  const mem = {}; // ?jam=test pretends: nothing kept on the phone
  const store = {
    get(k, d) { if (testing) return k in mem ? mem[k] : d; try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { if (testing) { mem[k] = v; return; } try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
  };
  const still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const css = document.createElement('style');
  css.textContent = `
    .j3 { display: grid; gap: 10px; font-variant-numeric: tabular-nums; min-width: 0; }
    .j3 [hidden], .j3[hidden] { display: none !important; }
    .j3 h2 { margin: 0; font-size: 13px; letter-spacing: .14em; color: var(--grey, #9a9a9a); font-weight: 700; }
    .j3-ask { font-size: clamp(18px, 5vw, 26px); font-weight: 700; letter-spacing: .06em; }
    .j3-pick { display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: 8px; }
    .j3-pick button { min-height: 64px; font-size: 17px; font-weight: 700; letter-spacing: .06em; display: grid; gap: 2px; place-items: center; text-align: center; padding: 6px; }
    .j3-pick button small { font-size: 11px; font-weight: 400; letter-spacing: .04em; color: var(--grey, #9a9a9a); }
    .j3-pick button.on { background: var(--fg, #fff); color: var(--bg, #000); }
    .j3-pick button.on small { color: var(--bg, #000); }
    .j3-pick button:disabled { opacity: .45; }
    .j3-row { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; min-width: 0; }
    .j3-row label { font-size: 12px; letter-spacing: .08em; color: var(--grey, #9a9a9a); display: inline-flex; align-items: center; gap: 6px; }
    .j3 button.on { background: var(--fg, #fff); color: var(--bg, #000); border-color: var(--fg, #fff); }
    .j3-play { min-height: 76px; font-size: clamp(22px, 7vw, 34px); font-weight: 700; letter-spacing: .1em; border: 3px solid var(--fg, #fff); width: 100%; }
    .j3-line { font-size: 13px; letter-spacing: .06em; color: var(--grey, #9a9a9a); overflow-wrap: anywhere; min-height: 1.2em; }
    .j3-tip { font-size: 15px; font-weight: 700; letter-spacing: .06em; border-left: 3px solid var(--fg, #fff); padding: 2px 8px; overflow-wrap: anywhere; }
    .j3-lit { outline: 2px dashed var(--fg, #fff); outline-offset: 3px; }
    .j3-viz { display: grid; grid-template-columns: 1fr auto; gap: 8px; align-items: end; }
    .j3-viz canvas { width: 100%; height: 72px; display: block; border: 1px solid var(--line, #333); background: #000; }
    .j3-ghost { margin: 0; font-size: 11px; line-height: 12px; white-space: pre; color: var(--fg, #fff); }
    .j3-parts { display: grid; grid-template-columns: repeat(5, 1fr); gap: 6px; }
    .j3-parts button { min-height: 52px; font-size: 14px; font-weight: 700; letter-spacing: .06em; padding: 4px 2px; }
    .j3-parts button.muted { text-decoration: line-through; color: var(--grey, #9a9a9a); }
    .j3-parts button.solo { outline: 3px solid var(--fg, #fff); outline-offset: -6px; }
    .j3-parts button.taken { border-style: dashed; }
    .j3-mix { display: grid; grid-template-columns: max-content 1fr; gap: 4px 10px; align-items: center; }
    .j3-mix input[type=range] { width: 100%; }
    .j3-pads { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
    @media (min-width: 600px) { .j3-pads { grid-template-columns: repeat(9, 1fr); } }
    .j3-pad { min-height: 60px; border: 2px solid var(--fg, #fff); background: var(--bg, #000); color: var(--fg, #fff); font-size: 15px; font-weight: 700; letter-spacing: .04em;
      touch-action: none; user-select: none; -webkit-user-select: none; display: grid; place-items: center; position: relative; }
    .j3-pad.root { border-width: 4px; }
    .j3-pad.down { background: var(--fg, #fff); color: var(--bg, #000); }
    .j3-pad kbd { position: absolute; top: 2px; right: 4px; font-size: 10px; font-weight: 400; color: var(--grey, #9a9a9a); }
    .j3-knobs { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; }
    @media (min-width: 600px) { .j3-knobs { grid-template-columns: repeat(6, 1fr); } }
    .j3-k { display: grid; justify-items: center; gap: 2px; touch-action: none; user-select: none; -webkit-user-select: none; cursor: ns-resize; padding: 2px 0; border: 1px solid transparent; }
    .j3-k:focus-visible { outline: 2px solid var(--fg, #fff); }
    .j3-k svg { display: block; overflow: visible; }
    .j3-k .lb { font-size: 12px; font-weight: 700; letter-spacing: .08em; text-align: center; }
    .j3-scenes { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; }
    .j3-scenes button { min-height: 52px; font-weight: 700; letter-spacing: .06em; display: grid; place-items: center; gap: 0; padding: 4px; }
    .j3-scenes button small { font-size: 11px; font-weight: 400; }
    .j3-scenes button.next { border-style: dashed; }
    .j3-drop { min-height: 68px; width: 100%; font-size: 20px; font-weight: 700; letter-spacing: .1em; border: 3px solid var(--fg, #fff); touch-action: none; user-select: none; -webkit-user-select: none; }
    .j3-drop.down { background: var(--fg, #fff); color: var(--bg, #000); }
    .j3-help { font-size: 13px; color: var(--grey, #9a9a9a); letter-spacing: .02em; overflow-wrap: anywhere; }
    .j3-keys { font-size: 12px; letter-spacing: .04em; color: var(--grey, #9a9a9a); border: 1px solid var(--line, #333); padding: 6px 8px; }
    .j3 select { max-width: 100%; }
    .j3-sep { border-top: 1px solid var(--line, #333); }
    body.jam-iknow .j3-help, body.jam-iknow .jam-big .jset, body.jam-iknow .jam-big .jdont, body.j3-phone .jam-big .jdont, body.j3-phone .jam-big .jset { display: none !important; }
    @media (max-height: 460px) { .j3-play { min-height: 52px; } .j3-pad { min-height: 46px; } .j3-parts button { min-height: 42px; } .j3-viz canvas { height: 52px; } }
    /* #324 the play surface: pads first, always in the same place. Nothing above them changes height while playing
       (the tip has a fixed one-line slot), iOS never selects a word or opens Copy / Look Up on it */
    .j3-surface, .j3-surface * { -webkit-user-select: none; user-select: none; -webkit-touch-callout: none; }
    .j3-surface { touch-action: manipulation; gap: 8px; }
    .j3-surface select, .j3-surface input { -webkit-user-select: auto; user-select: auto; }
    .j3-top { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)) minmax(0, 1.5fr); gap: 6px; height: 44px; }
    .j3-top button { min-height: 0; height: 44px; font-size: 13px; font-weight: 700; letter-spacing: .04em; padding: 2px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .j3-slot { height: 32px; line-height: 16px; font-size: 12px; letter-spacing: .04em; color: var(--grey, #9a9a9a); overflow: hidden; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow-wrap: anywhere; }
    .j3-slot.tip { color: var(--fg, #fff); font-weight: 700; }
    .j3-presets { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 6px; }
    @media (min-width: 640px) { .j3-presets { grid-template-columns: repeat(8, minmax(0, 1fr)); } }
    .j3-presets button { height: 40px; min-height: 0; font-size: 13px; font-weight: 700; letter-spacing: .06em; padding: 2px; white-space: nowrap; overflow: hidden; }
    .j3-surface .j3-pads.big { grid-template-columns: repeat(3, minmax(0, 1fr)); grid-template-rows: repeat(3, minmax(0, 1fr)); height: 300px; }
    .j3-surface .j3-pads.big .j3-pad { min-height: 0; height: 100%; font-size: clamp(15px, 4.6vw, 24px); }
    .j3-dm { display: grid; gap: 8px; scroll-margin-top: 64px; }
    .j3-dm-grid { display: grid; grid-template-columns: 58px repeat(16, minmax(0, 1fr)); gap: 2px; align-items: stretch; }
    .j3-dm-grid .lb { font-size: 11px; font-weight: 700; letter-spacing: .04em; align-self: center; white-space: nowrap; overflow: hidden; }
    .j3-dm-grid button { min-height: 0; height: 34px; padding: 0; border: 1px solid var(--line, #444); background: #000; }
    .j3-dm-grid button.b4 { border-left: 2px solid var(--grey, #9a9a9a); }
    .j3-dm-grid button.x { background: var(--fg, #fff); }
    .j3-dm-grid button.o { background: var(--grey, #9a9a9a); }
    .j3-dm-grid button.now { outline: 2px solid var(--fg, #fff); outline-offset: -4px; }
    .j3-dm-beats { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px; }
    @media (min-width: 640px) { .j3-dm-beats { grid-template-columns: repeat(6, minmax(0, 1fr)); } }
    .j3-dm-beats button { min-height: 44px; font-weight: 700; letter-spacing: .04em; font-size: 13px; }
    .j3-dm-vol { display: grid; grid-template-columns: max-content 1fr; gap: 4px 10px; align-items: center; }
    .j3-dm-vol input[type=range] { width: 100%; }
    .j3-fm-out { font-size: clamp(18px, 5.4vw, 26px); font-weight: 700; letter-spacing: .06em; border: 2px solid var(--fg, #fff); padding: 8px 10px; }
    .j3-fm-out small { display: block; font-size: 12px; font-weight: 400; letter-spacing: .02em; color: var(--grey, #9a9a9a); margin-top: 4px; }
    .j3-live { display: inline-flex; align-items: center; gap: 8px; font-size: 14px; font-weight: 700; letter-spacing: .08em; }
    .j3-live i { width: 14px; height: 14px; border-radius: 50%; border: 2px solid var(--fg, #fff); display: inline-block; }
    .j3-live.on i { background: var(--fg, #fff); }
    @media (max-height: 460px) { .j3-top, .j3-top button { height: 36px; } .j3-presets { grid-template-columns: repeat(8, minmax(0, 1fr)); } .j3-presets button { height: 34px; font-size: 11px; letter-spacing: 0; } .j3-slot { height: 16px; -webkit-line-clamp: 1; } }
    .j3-warn { border: 2px dashed var(--fg, #fff); padding: 8px 10px; font-weight: 700; letter-spacing: .04em; display: grid; gap: 8px; }`;
  document.head.appendChild(css);

  // ---------- the box's state, the clock ----------
  let jv = null, offsetSamples = [], nowRoute = true;
  async function syncClock(n) {
    if (testing) return;
    for (let i = 0; i < (n || 1); i++) {
      const t1 = Date.now();
      try {
        const r = await fetch(nowRoute ? '/api/jam/now' : '/api/jam', { cache: 'no-store' });
        if (r.status === 404 && nowRoute) { nowRoute = false; i--; continue; } // an older box: /api/jam carries `now` too
        const j = await r.json(), t2 = Date.now();
        if (typeof j.now === 'number') offsetSamples.push(G.clockSample(t1, j.now, t2));
      } catch (e) { return; }
      if (n > 1) await new Promise(res => setTimeout(res, 120));
    }
    offsetSamples = offsetSamples.slice(-8);
  }
  const offset = () => (testing ? 0 : (G.bestOffset(offsetSamples) || 0));
  const boxNow = () => Date.now() + offset();
  function demoJam(now) { // ?jam=test: a pretend track at 124, E minor, a build every 32 bars
    const beat = (now - t0) * 124 / 60000 + 15.2, bar = Math.floor(beat / 4) % 32;
    return { on: true, now, deck: 1, deckPlaying: true, playing: true, bpm: 124, beat, health: 'PRETEND 124.0', key: { knob: 'E', scale: 'MINOR', words: 'E MINOR', camelot: '9A' },
      section: bar < 8 ? 'VERSE' : bar < 16 ? 'BUILD' : bar < 28 ? 'CHORUS' : 'BREAK', dropIn: bar >= 8 && bar < 16 ? 16 - bar : undefined, iknow: false };
  }
  let jvAt = 0; // #313 when the box last answered
  async function readJam() {
    if (testing) { jv = demoJam(Date.now()); return jv; }
    try { const r = await fetch('/api/jam', { cache: 'no-store' }); if (r.ok) { jv = await r.json(); jvAt = Date.now(); } } catch (e) {}
    return jv;
  }
  const reading = j => j && j.on && typeof j.beat === 'number' && typeof j.now === 'number' && j.bpm > 0
    ? { at: j.now, beat: j.beat, bpm: j.bpm, playing: !!(j.deckPlaying && !j.paused), deck: j.deck } : null;

  // ---------- one engine per page, made on the first tap ----------
  let eng = null;
  function engine() {
    if (!eng) {
      eng = G.create({ cores: navigator.hardwareConcurrency || 0, cap: store.get('glGsCap', 80) / 100 });
      if (eng) { eng.setLevel(store.get('glGsLevel', 80) / 100); eng.clk.delay = store.get('glGsDelay', 0); G.PARTS.forEach(p => { eng.bus[p].level = store.get('glGsLvl-' + p, Math.round(G.BUS_LEVEL[p] * 100)) / 100; }); eng.mixNow(); }
    }
    if (eng) eng.unlock();
    return eng;
  }

  // ---------- a knob ----------
  function knob(id, label, help, get, onChange) {
    const size = 64, r = 24, c = 32;
    const k = el('div', 'j3-k'); k.tabIndex = 0; k.id = 'j3Knob-' + id;
    k.setAttribute('role', 'slider'); k.setAttribute('aria-label', label); k.setAttribute('aria-valuemin', '0'); k.setAttribute('aria-valuemax', '127');
    const NS = 'http://www.w3.org/2000/svg', s = document.createElementNS(NS, 'svg');
    s.setAttribute('width', size); s.setAttribute('height', size); s.setAttribute('viewBox', '0 0 64 64'); s.setAttribute('aria-hidden', 'true');
    const tr = document.createElementNS(NS, 'path'), val = document.createElementNS(NS, 'path'), tx = document.createElementNS(NS, 'text');
    tr.setAttribute('d', arc(c, c, r, -135, 135)); tr.setAttribute('fill', 'none'); tr.setAttribute('stroke', 'var(--line, #333)'); tr.setAttribute('stroke-width', '6');
    val.setAttribute('fill', 'none'); val.setAttribute('stroke', 'var(--fg, #fff)'); val.setAttribute('stroke-width', '6');
    tx.setAttribute('x', c); tx.setAttribute('y', c + 5); tx.setAttribute('text-anchor', 'middle'); tx.setAttribute('fill', 'var(--fg, #fff)'); tx.setAttribute('font-size', '15'); tx.setAttribute('font-weight', '700'); tx.setAttribute('font-family', 'inherit');
    s.append(tr, val, tx);
    k.append(s, el('div', 'lb', label));
    k.title = help;
    const draw = () => { const v = get(); val.setAttribute('d', arc(c, c, r, -135, angle(v))); tx.textContent = String(Math.round(v)); k.setAttribute('aria-valuenow', String(Math.round(v))); };
    let y0 = 0, v0 = 0, drag = false;
    k.addEventListener('pointerdown', e => { drag = true; y0 = e.clientY; v0 = get(); try { k.setPointerCapture(e.pointerId); } catch (x) {} });
    k.addEventListener('pointermove', e => { if (!drag) return; const nv = Math.max(0, Math.min(127, Math.round(v0 - (e.clientY - y0) * 127 / 160))); if (nv !== get()) { onChange(nv); draw(); } });
    const end = () => { drag = false; };
    k.addEventListener('pointerup', end); k.addEventListener('pointercancel', end);
    k.addEventListener('keydown', e => {
      const d = e.key === 'ArrowUp' || e.key === 'ArrowRight' ? 1 : e.key === 'ArrowDown' || e.key === 'ArrowLeft' ? -1 : 0;
      if (!d) return; e.preventDefault(); onChange(Math.max(0, Math.min(127, get() + d * (e.shiftKey ? 10 : 3)))); draw();
    });
    draw();
    return { el: k, draw };
  }

  // ---------- a pad (pointer, many fingers) ----------
  function pad(label, onDown, onUp, isRoot, kbd) {
    const p = btn(label, 'j3-pad' + (isRoot ? ' root' : ''));
    if (kbd) p.appendChild(el('kbd', null, kbd.toUpperCase()));
    const ids = new Set();
    p.addEventListener('pointerdown', e => { e.preventDefault(); ids.add(e.pointerId); try { p.setPointerCapture(e.pointerId); } catch (x) {} p.classList.add('down'); const r = p.getBoundingClientRect(); onDown(Math.max(0.15, Math.min(1, 1 - (e.clientY - r.top) / Math.max(1, r.height)))); });
    const end = e => { if (!ids.has(e.pointerId)) return; ids.delete(e.pointerId); if (!ids.size) { p.classList.remove('down'); if (onUp) onUp(); } };
    p.addEventListener('pointerup', end); p.addEventListener('pointercancel', end);
    p._down = () => { p.classList.add('down'); onDown(0.75); };
    p._up = () => { p.classList.remove('down'); if (onUp) onUp(); };
    return p;
  }

  // ================= jam.html =================
  let ctl = null; // #309 jam.html's header CHANGE and the tabs ask through this
  function page(slots) {
    const host = document.getElementById('j3');
    if (!host) return;
    // #309 one JAM page with tabs: jam.html hands over where each part goes (the start screen, PLAY, SOUND, SETUP)
    const S = Object.assign({ start: host, play: host, sound: host, setup: host }, slots || {});
    ['start', 'play', 'sound', 'setup'].forEach(k => S[k].classList.add('j3'));
    let iknow = store.get('glJamIKnow', null), choice = store.get('glJamOn', null), choiceAuto = false;
    const applyIknow = () => document.body.classList.toggle('jam-iknow', !!iknow); // #309 one class for every tab

    // ----- start screen -----
    const start = el('section'); start.setAttribute('aria-label', 'What are you playing on');
    const ask = el('div', 'j3-ask', 'WHAT ARE YOU PLAYING ON?');
    const picks = el('div', 'j3-pick');
    const mk = (id, t, sub) => { const b = btn('', null, 'j3On-' + id); b.append(el('span', null, t), el('small', null, sub)); picks.appendChild(b); return b; };
    const bPhone = mk('phone', 'THIS PHONE', 'NO GEAR: IT PLAYS HERE'), bFm = mk('fm1', 'FM-1', 'ON THE BOX\'S USB'), bSyn = mk('synth', 'ANOTHER SYNTH', 'ON THE BOX\'S USB');
    const hasBox = typeof JamBoxUI !== 'undefined'; // #312 THE BOX: the box itself plays along (jambox.js, owner only)
    const bBox = mk('box', 'THE BOX', hasBox ? 'ITS OWN SOUND CARD, ON THE PA' : 'SOON'); bBox.disabled = !hasBox;
    const ikRow = el('div', 'j3-row'), ik = btn('I KNOW THIS: OFF', null, 'j3IKnow');
    ikRow.append(ik, el('span', 'j3-help', 'Hides every tip and setup picture on this phone.'));
    start.append(ask, picks, ikRow);
    S.start.appendChild(start);

    // ----- THIS PHONE -----
    const ph = el('section', 'j3-sec j3-surface'); ph.setAttribute('aria-label', 'GHOST SYNTH on this phone'); ph.hidden = true;
    const phSound = el('section', 'j3-sec'); phSound.setAttribute('aria-label', 'This phone\'s sound'); phSound.hidden = true;
    const phSetup = el('section', 'j3-sec'); phSetup.setAttribute('aria-label', 'This phone\'s timing'); phSetup.hidden = true;
    const top = el('div', 'j3-row');
    const help = btn('KEYS', 'mini', 'j3Keys'); help.setAttribute('aria-label', 'Keyboard keys');
    top.append(el('h2', null, 'GHOST SYNTH ON THIS PHONE'), help);
    // #324 the play surface (Richard, Jan 1: "It's the pads n that stuff ya want mostly"): a fixed top row (what the
    // pads play + THE BAND), one fixed line (the key and beat, or a tip), SOUND PRESETS, then the nine pads, sized to
    // what's left of the screen. The drum machine, the band's parts, scenes and the rest are under them.
    const topRow = el('div', 'j3-top'), modeB = {};
    [['keys', 'NOTES'], ['chords', 'CHORDS'], ['drums', 'DRUMS']].forEach(x => { const b = btn(x[1], null, 'j3Mode-' + x[0]); modeB[x[0]] = b; topRow.appendChild(b); });
    const play = btn('THE BAND: OFF', null, 'j3Play'); play.setAttribute('aria-label', 'The band plays along');
    topRow.appendChild(play);
    const line = el('div', 'j3-slot'); line.setAttribute('role', 'status'); line.id = 'j3Slot'; // the key and the beat, or TRY THIS
    const tip = line; // #324 the tip lives in the same fixed line: it never moves the pads
    const presetRow = el('div', 'j3-presets'), presetB = {};
    PRESETS.forEach(x => { const b = btn(x.name, null, 'j3Preset-' + x.id); presetB[x.id] = b; presetRow.appendChild(b); });
    const dm = el('section', 'j3-dm'); dm.setAttribute('aria-label', 'Drum machine');
    const dmH = el('div', 'j3-row'), dmGo = btn('DRUM MACHINE: OFF', null, 'j3DmGo'), dmVolB = btn('VOLUMES', 'mini', 'j3DmVol');
    dmH.append(dmGo, dmVolB);
    const dmBeats = el('div', 'j3-dm-beats'), dmBeatB = {};
    Object.keys(BEATS).forEach(n => { const b = btn(n, null, 'j3Beat-' + n.replace(/[^A-Z]/g, '')); dmBeatB[n] = b; dmBeats.appendChild(b); });
    const dmGrid = el('div', 'j3-dm-grid'), dmCells = {};
    const dmVol = el('div', 'j3-dm-vol'); dmVol.hidden = true;
    const dmSay = el('div', 'j3-line'); dmSay.setAttribute('role', 'status');
    const dmHelp = el('div', 'j3-help', 'Tap a square to add or take out a hit. It plays on the deck\'s beat, bar by bar, on this phone. The beat presets are starting points: change any square.');
    dm.append(dmH, dmBeats, dmGrid, dmVol, dmSay, dmHelp);
    const keys = el('div', 'j3-keys', 'KEYS: A S D F G H J K L = PADS / 1-6 = KNOBS (THEN ARROWS) / SPACE = PLAY ALONG / ? = THIS LIST'); keys.hidden = true;
    const viz = el('div', 'j3-viz'), cv = el('canvas'), ghost = el('pre', 'j3-ghost');
    cv.setAttribute('aria-hidden', 'true'); ghost.setAttribute('aria-hidden', 'true');
    viz.append(cv, ghost);
    // parts
    const partsH = el('div', 'j3-row'), take = btn('TAKE OVER', 'mini', 'j3Take'), mixB = btn('MIX', 'mini');
    partsH.append(el('h2', null, 'THE BAND'), take, mixB);
    const parts = el('div', 'j3-parts'), partB = {};
    G.PARTS.forEach(p => { const b = btn(G.PART_WORDS[p], null, 'j3Part-' + p); partB[p] = b; parts.appendChild(b); });
    const mix = el('div', 'j3-mix'); mix.hidden = true;
    const partsHelp = el('div', 'j3-help', 'Tap a part to mute it, hold it for SOLO. TAKE OVER: the pads play that part and the band leaves it to you (it comes back 2 bars after you let go).');
    // #324 over a playing track the band starts without bass, chords and kick (the track has them): KICK is its own switch
    const kickB = btn('KICK', null, 'j3Kick');
    const lightRow = el('div', 'j3-row'), lightB = btn('', 'mini', 'j3Light');
    lightRow.append(lightB, el('span', 'j3-help', 'Over a track: the band starts without BASS, CHORDS and KICK. Tap them to add them.'));
    // pads
    const padsH = el('div', 'j3-row'), padsT = el('h2', null, 'PADS: ALWAYS IN KEY'), letGo = btn('LET GO', 'mini', 'j3LetGo'); letGo.hidden = true;
    padsH.append(padsT, letGo);
    const pads = el('div', 'j3-pads big'); pads.id = 'j3Pads';
    // sound + knobs
    const sndRow = el('div', 'j3-row'), sndL = el('label', null, 'YOUR SOUND '), snd = el('select'); snd.id = 'j3Sound'; snd.setAttribute('aria-label', 'Your sound');
    sndL.appendChild(snd);
    const saveMine = btn('SAVE AS MINE', 'mini'), more = btn('MACROS', 'mini');
    sndRow.append(sndL, saveMine, more);
    const knobsBox = el('div', 'j3-knobs'), macrosBox = el('div', 'j3-knobs'); macrosBox.hidden = true;
    // scenes, drop
    // #309 one scene row and one DROP button for every output (moved to whichever PLAY shows)
    const sceneBox = el('div', 'j3-scbox');
    const scenes = el('div', 'j3-scenes'), sceneB = [];
    G.SCENES.forEach((s, i) => { const b = btn('', null, 'j3Scene-' + i); b.append(el('span', null, 'SCENE ' + s.name), el('small', null, s.words)); sceneB.push(b); scenes.appendChild(b); });
    const drop = btn('HOLD FOR THE DROP', 'j3-drop', 'j3Drop');
    sceneBox.append(el('h2', null, 'SCENES (ON THE NEXT BAR)'), scenes, drop);
    // style (the phone's own band) + timing + level
    const tRow = el('div', 'j3-row');
    const styL = el('label', null, 'STYLE '), sty = el('select'); sty.setAttribute('aria-label', 'Style'); styL.appendChild(sty); styL.id = 'j3StyleL';
    G.STYLES.forEach(s => { const o = el('option', null, s); o.value = s; sty.appendChild(o); });
    const tap = btn('TAP 4 TIMES ON THE KICK', null, 'j3Tap'), dl = el('span', 'j3-line'), minus = btn('-10 MS', 'mini'), plus = btn('+10 MS', 'mini');
    const lvL = el('label', null, 'LEVEL '), lv = el('input'); lv.type = 'range'; lv.min = '0'; lv.max = '100'; lv.setAttribute('aria-label', 'Level'); lvL.appendChild(lv);
    const capL = el('label', null, 'LEVEL CAP '), capS = el('select'); capS.setAttribute('aria-label', 'Level cap'); capL.appendChild(capS);
    [50, 60, 70, 80, 90, 100].forEach(n => { const o = el('option', null, n + '%'); o.value = String(n); capS.appendChild(o); });
    tRow.append(tap, minus, plus, dl);
    const lRow = el('div', 'j3-row'); lRow.append(lvL, capL);
    const tapHelp = el('div', 'j3-help', 'Sounds late or early against the room? Tap 4 times with the kick you hear. It\'s kept on this phone. Headphones on Bluetooth add their own delay: tap again with them on.');
    const note = el('div', 'j3-line'); note.setAttribute('role', 'status');
    partsH.appendChild(styL);
    parts.style.gridTemplateColumns = 'repeat(6, minmax(0, 1fr))'; parts.appendChild(kickB);
    const bandSec = el('section', 'j3-sec'); bandSec.setAttribute('aria-label', 'The band');
    bandSec.append(partsH, parts, mix, lightRow, partsHelp);
    const moreH = el('h2', null, 'MORE');
    // pads first; the rest one scroll down, nothing removed
    ph.append(topRow, line, presetRow, pads, padsH, note, dm, bandSec, moreH, sceneBox, top, keys, viz);
    phSound.append(el('h2', null, 'YOUR SOUND ON THIS PHONE'), sndRow, knobsBox, macrosBox, lRow);
    phSetup.append(el('h2', null, 'TIMING ON THIS PHONE'), tRow, tapHelp);
    S.play.appendChild(ph); S.sound.appendChild(phSound); S.setup.appendChild(phSetup);

    // ----- FM-1 / ANOTHER SYNTH -----
    const hw = el('section', 'j3-sec'); hw.hidden = true; hw.setAttribute('aria-label', 'Play along on a synth');
    const hwTop = el('div', 'j3-row'), hwT = el('h2');
    hwTop.append(hwT);
    const hwPlay = btn('PLAY ALONG', 'j3-play', 'j3HwPlay'), hwSay = el('div', 'j3-line'), hwHelp = el('div', 'j3-help');
    hwSay.setAttribute('role', 'status');
    const hwBand = el('div', 'j3-hwband'); // #309 the GHOST BAND's style, RANDOMIZE and parts (jam.js's row, without its own switch)
    // #324 (Jan 1 on the FM-1: "Huh what am I doin"): where the sound comes out, a live sign, TEST NOTE, SETUP in reach,
    // and a plain warning when nothing can play (every part off, the synth's keys held, no synth)
    const hwOut = el('div', 'j3-fm-out'), hwOutT = el('span'), hwOutS = el('small');
    hwOut.append(hwOutT, hwOutS);
    const hwLiveRow = el('div', 'j3-row'), hwLive = el('span', 'j3-live'), hwLiveT = el('span');
    hwLive.append(el('i'), hwLiveT); hwLive.id = 'j3Live'; hwLive.setAttribute('role', 'status');
    const hwTest = btn('TEST NOTE', null, 'j3TestNote'), hwSetup = btn('FM-1 SETUP', null, 'j3FmSetup');
    hwLiveRow.append(hwLive, hwTest, hwSetup);
    const hwWarn = el('div', 'j3-warn'), hwWarnT = el('span'), hwOnAll = btn('TURN THEM ON', null, 'j3AllOn');
    hwWarn.append(hwWarnT, hwOnAll); hwWarn.hidden = true; hwWarn.setAttribute('role', 'alert');
    hw.append(hwTop, hwWarn, hwOut, hwPlay, hwLiveRow, hwSay, hwHelp, hwBand);
    hwTest.addEventListener('click', async () => {
      if (testing) { set(hwSay, 'Pretend: nothing sent.'); return; }
      try {
        const r = await fetch('/api/jam/test-note', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
        const j = await r.json().catch(() => ({}));
        set(hwSay, r.ok ? (j.said || 'Sent.') : (j.error || "That needs the owner's password."));
      } catch (e) { set(hwSay, 'No answer from the box.'); }
    });
    hwSetup.addEventListener('click', () => { location.hash = '#setup/fm1'; });
    hwOnAll.addEventListener('click', async () => {
      if (testing) { hwB = Object.assign({}, hwB, { parts: { bass: true, chords: true, arp: true, drums: true, fx: true } }); draw(); return; }
      try {
        const r = await fetch('/api/jam/band', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ parts: { bass: true, chords: true, arp: true, drums: true, fx: true } }) });
        const j = await r.json().catch(() => ({}));
        if (r.ok) hwB = j;
        set(hwSay, r.ok ? 'Every part is on again.' : (j.error || "That needs the owner's password."));
        draw();
      } catch (e) { set(hwSay, 'No answer from the box.'); }
    });
    S.play.appendChild(hw);
    let hwB = {}; // the box band's state (GET /api/jam/band)
    try { if (typeof Jam !== 'undefined' && Jam.bandRow) Jam.bandRow(hwBand, { noGo: true, onState: b => { hwB = b || {}; draw(); } }); } catch (e) {}
    // #312 THE BOX: its own controls (JamBoxUI.render), mounted the first time it's picked
    const bx = el('section'); bx.hidden = true; bx.setAttribute('aria-label', 'THE BOX plays along');
    const bxTop = el('div', 'j3-row'), bxChange = btn('CHANGE', 'mini'), bxHost = el('div'); let bxUi = null;
    bxTop.append(el('h2', null, 'PLAY ALONG ON THE BOX'), bxChange); bx.append(bxTop, bxHost); S.play.appendChild(bx);

    // ---------- state ----------
    let knobs = Object.assign({}, G.DEF_KNOBS, store.get('glGsKnobs', {}));
    let yourSound = store.get('glGsSound', 'GLASS KEYS'), mine = store.get('glGsMine', []), fm1Sound = null;
    let scene = Math.max(0, Math.min(3, store.get('glGsScene', 0))), pendingScene = null; // {i, bar}
    let style = store.get('glGsStyle', 'HOUSE');
    const userMute = {}, userSolo = {};
    let taking = null, takeUntil = null, picking = false, bandUp = null; // bandUp: the band's parts all back (DROP MOMENT) from a bar
    let playing = false, anchor = null, jamAnchor = null, hold = null, plan = null, band = false, bandChecked = 0, bandAnswered = false;
    let planAgain = false, planAt = 0, planBusy = false, fbCache = new Map(), lastSec = '', energyUp = null, lastDropIn = 0, lastDropBeat = null;
    const tips = G.tipState(store.get('glGsTipsDone', [])); tips.lastNew = Date.now() - 20000;
    // #324: the band is one switch (off as it comes); the pads play NOTES / CHORDS / DRUMS; the drum machine (off as it comes)
    let bandOn = false, kickOff = false, bandLight = store.get('glGsBandLight', true) !== false;
    let padMode = ['keys', 'chords', 'drums'].includes(store.get('glGsPadMode', 'keys')) ? store.get('glGsPadMode', 'keys') : 'keys';
    let preset = store.get('glGsPreset', null), tipText = '';
    let dmOn = false, dmNext = null, dmBeat = cleanBeat(store.get('glDmBeat', BEATS.HOUSE)), dmVols = Object.assign({}, store.get('glDmVols', {}));
    let taps = [], vizEv = [];
    const paramCache = new Map();
    const params = (name, part) => {
      const kk = JSON.stringify(knobs) + '|' + name + (name === 'SOUND PAGE' && fm1Sound ? JSON.stringify(fm1Sound.values) : '');
      if (!paramCache.has(kk)) {
        if (paramCache.size > 40) paramCache.clear();
        const base = name === 'SOUND PAGE' && fm1Sound ? G.fromFm1(fm1Sound.values, G.sound(part === 'bass' ? 'WARM BASS' : 'PLUCK')) : (mine.find(m => 'MINE: ' + m.name === name) ? G.sound(mine.find(m => 'MINE: ' + m.name === name).base) : G.sound(name));
        paramCache.set(kk, G.voiceParams(base, knobs));
      }
      return paramCache.get(kk);
    };
    const said = (t) => { set(note, t || ''); clearTimeout(said.t); if (t) said.t = setTimeout(() => set(note, ''), 6000); };
    const did = id => { if (!tips.done.has(id)) { G.tipDone(tips, id, Date.now()); store.set('glGsTipsDone', Array.from(tips.done)); } else tips.lastNew = Date.now(); };

    // ---------- scheduler ----------
    const beatNow = () => (anchor ? G.beatAt(anchor, boxNow()) : null);
    const curBar = () => { const b = beatNow(); return b == null ? null : Math.floor(b / 4); };
    const effScene = bar => (pendingScene && bar >= pendingScene.bar ? pendingScene.i : scene);
    // #309 one scene system: A-D play the parts the box's scenes say (the owner sets them in SETUP), else the starters
    const scenePart = (i, part) => { const m = jv && Array.isArray(jv.scenes) ? jv.scenes[i] : null; return m && m.parts && part in m.parts ? !!m.parts[part] : !!G.SCENES[i].parts[part]; };
    function playEvent(e) {
      const en = eng; if (!en || !bandOn) return; // #324 the band only while THE BAND is on
      if (kickOff && e.part === 'drums' && e.note === 36) return; // #324 the track has the kick
      const t = en.toAudio(e.t);
      if (t < en.ctx.currentTime - 0.005) { return; }
      const beat = e.bar * 4 + e.step / 4;
      if (taking === e.part || (takeUntil && takeUntil.part === e.part && beat < takeUntil.beat)) return;
      const sc = G.SCENES[effScene(e.bar)];
      const full = bandUp != null && e.bar >= bandUp;
      if (!full && !scenePart(effScene(e.bar), e.part)) return;
      const dur = Math.max(0.03, e.dur / 1000);
      if (e.part === 'drums') { if (dupImpact(e, impacts)) return; const d = G.DRUM_NOTES[e.note]; if (d) en.drum(d, e.vel, t); }
      else if (e.part === 'fx') { // #309 fx: a long note = a riser; a low short one = an impact; the band's riser steps are pitched notes
        const kind = fxKind(e, anchor.bpm);
        if (kind === 'riser') en.riser(t, dur, e.vel);
        else if (kind === 'impact') { if (dupImpact({ part: 'drums', note: 49, bar: e.bar, step: e.step }, impacts)) return; en.drum('impact', e.vel, t, 'fx'); }
        else en.note('fx', params('BELL', 'fx'), e.note, Math.round(e.vel * 0.8), t, dur);
      }
      else en.note(e.part, params(sc.sounds[e.part] || yourSound, e.part), e.note, e.vel, t, dur);
      vizEv.push({ t, part: e.part, note: e.note, dur });
      if (vizEv.length > 160) vizEv.splice(0, vizEv.length - 160);
    }
    // #309 impacts this phone already played (by beat): the plan's own impact on the same drop plays no second one
    const impacts = [];
    const sched = G.makeScheduler({
      ahead: () => (document.hidden ? 1500 : 100),
      state: () => {
        if (!playing || !anchor) return null;
        const bars = band && plan ? plan.bars : fallbackBars();
        return { anchor, bars, holdUntil: hold, mute: new Set() };
      },
      play: playEvent,
    });
    function fallbackBars() {
      const b = curBar(); if (b == null) return [];
      const out = [];
      for (let i = b; i < b + 3; i++) {
        if (!fbCache.has(i)) {
          const j = jv || {}, sec = j.section || 'VERSE', first = sec !== lastSec;
          lastSec = sec;
          const up = energyUp != null && i >= energyUp && i < energyUp + 8;
          fbCache.set(i, G.fallbackBar(i, { key: j.key || {}, style, section: up ? 'CHORUS' : sec, energy: up ? 1 : undefined, seed: 7, dropIn: j.dropIn ? Math.max(0, j.dropIn - (i - b)) : 0, first: first || (up && i === energyUp) }));
        }
        out.push(fbCache.get(i));
      }
      for (const k of fbCache.keys()) if (k < b - 2) fbCache.delete(k);
      return out;
    }
    // the plan from the box (GHOST BAND), every bar, the next 2 bars
    async function fetchPlan(force, any) {
      if (testing || (!bandOn && !any)) return; // #324 the box's plan only while THE BAND is on (the FM-1 screen asks with any)
      if (planBusy) { if (force) planAgain = true; return; }
      const now = Date.now();
      const barMs = anchor ? 240000 / anchor.bpm : 2000;
      if (!force && now - planAt < barMs * 0.9) return;
      if (!band && bandChecked && now - bandChecked < barMs * 8 && !force) return; // no band yet: look again every 8 bars
      planBusy = true; planAt = now;
      try {
        const b = band && anchor ? curBar() : null;
        const r = await fetch('/api/jam/band/plan?' + (b != null ? 'from=' + b + '&' : '') + 'bars=3', { cache: 'no-store' });
        bandChecked = Date.now();
        const j = r.ok ? await r.json().catch(() => null) : null;
        bandAnswered = !!(j && typeof j.on === 'boolean');
        const p = G.parsePlan(j);
        if (p) {
          const fresh = !band || !plan;
          band = true; plan = p;
          const na = G.planAnchor(p);
          if (fresh || !anchor) { anchor = na; hold = Math.ceil(G.beatAt(na, boxNow()) / 4) * 4; sched.reset(false); }
          else anchor = Object.assign({}, na); // the box's own clock for its bars
        } else if (band) { band = false; plan = null; if (jamAnchor) { anchor = jamAnchor; hold = Math.ceil(G.beatAt(anchor, boxNow()) / 4) * 4; sched.reset(false); } }
      } catch (e) { /* keep what we have */ }
      planBusy = false;
      if (planAgain) { planAgain = false; fetchPlan(true); }
    }
    // the deck: start, stop, tempo, jumps
    function onReading(j) {
      const rd = reading(j), now = boxNow();
      // drops: remember the last one (8 bars of quiet for tips after it)
      const din = j && j.dropIn ? j.dropIn : 0, bn = rd ? G.beatAt(rd, now) : null;
      if (lastDropIn && lastDropIn <= 1 && !din && bn != null) lastDropBeat = Math.floor(bn / 4) * 4;
      lastDropIn = din;
      const r = G.resync(jamAnchor, rd, now);
      if (r.action === 'stop') { if (anchor && eng) eng.hush(); jamAnchor = null; anchor = null; plan = null; sched.reset(true); return; }
      jamAnchor = r.anchor;
      if (!playing) return;
      if (r.action === 'start' || r.action === 'reanchor') {
        if (r.action === 'reanchor' && eng) eng.hush();
        fbCache.clear(); sched.reset(true);
        if (band) { plan = null; anchor = null; fetchPlan(true).then(() => { if (!anchor && jamAnchor) { anchor = jamAnchor; hold = r.holdUntil; } }); }
        else { anchor = jamAnchor; hold = r.holdUntil; fetchPlan(true); }
      } else if (r.action === 'retime' || r.action === 'nudge') {
        if (band && anchor) { const b = G.beatAt(anchor, now); anchor = { at: now, beat: b, bpm: rd.bpm, playing: true }; }
        else anchor = jamAnchor;
      }
    }
    let lastTick = 0;
    function tick() {
      const n = performance.now();
      if (lastTick && !document.hidden && n - lastTick > 70 && eng && playing) eng.lateTick(n - lastTick);
      lastTick = n;
      if (!eng || !playing) return;
      if (eng.ctx && eng.ctx.state !== 'running') { sched.reset(false); return; } // #313 locked / a call: nothing piles up to play at once on the way back
      if (Math.random() < 0.05) eng.measureCtx();
      // scenes land on the bar
      const b = curBar();
      if (pendingScene && b != null && b >= pendingScene.bar) { scene = pendingScene.i; pendingScene = null; store.set('glGsScene', scene); draw(); }
      if (bandUp != null && b != null && b >= bandUp + 8) bandUp = null;
      sched.tick(boxNow());
      dmTick();
      if (bandOn && (band || bandChecked === 0 || Date.now() - bandChecked > 20000)) fetchPlan(false);
    }
    // #324 the DRUM MACHINE: each 16th of the deck's grid (bar 1 = step 0), 100 ms ahead, on its own bus
    function dmTick() {
      const en = eng;
      if (!dmOn || !en || !anchor || !playing) { dmNext = null; return; }
      const now = boxNow(), b = G.beatAt(anchor, now), ahead = (document.hidden ? 1500 : 100) / (60000 / anchor.bpm);
      let st = dmNext;
      if (st == null || st < Math.floor(b * 4) - 1 || st > Math.ceil(b * 4) + 8) st = Math.ceil(b * 4 - 1e-6); // a jump: from here
      const end = (b + ahead) * 4;
      for (; st < end; st++) {
        const beat = st / 4;
        if (hold != null && beat < hold) continue; // starts on the 1, like the band
        const t = en.toAudio(G.msOfBeat(anchor, beat));
        stepHits(dmBeat, st, dmVols).forEach(h => en.drum(h[0], h[1], t, 'beat'));
      }
      dmNext = st;
    }

    // ---------- PLAY ALONG ----------
    async function startPlay() {
      const en = engine();
      if (!en) { said('This browser has no Web Audio. Try Safari or Chrome.'); return; }
      en.measureCtx();
      playing = true; applyMix(); applyKnobsToEngine();
      await syncClock(5);
      fbCache.clear(); sched.reset(true);
      anchor = null; jamAnchor = null;
      await readJam();
      onReading(jv);
      if (bandOn && !band) fetchPlan(true);
      draw();
    }
    function stopPlay() { playing = false; bandOn = false; dmOn = false; dmNext = null; anchor = null; jamAnchor = null; plan = null; band = false; if (eng) eng.hush(); sched.reset(true); draw(); }
    // #324 the clock runs as soon as anything on the surface is played (pads snap to it, the drum machine needs it)
    let starting = null;
    const ensureClock = () => { if (!playing && !starting) starting = startPlay().finally(() => { starting = null; }); };
    function bandStart() {
      bandOn = true; did('play');
      const ls = lightStart(bandLight && !!(jv && jv.deckPlaying));
      G.PARTS.forEach(p => { userMute[p] = !!ls.mute[p]; });
      kickOff = ls.kickOff;
      said(ls.kickOff ? 'THE BAND LEAVES OUT BASS, CHORDS AND KICK: THE TRACK HAS THEM. TAP ONE TO ADD IT.' : '');
      if (!playing) ensureClock(); else { fbCache.clear(); hold = anchor ? Math.ceil(G.beatAt(anchor, boxNow()) / 4) * 4 : hold; sched.reset(false); fetchPlan(true); }
      applyMix();
    }
    function bandOff() {
      bandOn = false;
      if (band) { band = false; plan = null; if (jamAnchor) anchor = jamAnchor; }
      sched.reset(false); draw();
    }
    play.addEventListener('click', () => { engine(); if (bandOn) bandOff(); else bandStart(); });
    kickB.addEventListener('click', () => { kickOff = !kickOff; draw(); });
    lightB.addEventListener('click', () => { bandLight = !bandLight; store.set('glGsBandLight', bandLight); draw(); });
    Object.keys(modeB).forEach(m => modeB[m].addEventListener('click', () => { padMode = m; store.set('glGsPadMode', m); buildPads(); draw(); }));
    // #324 SOUND PRESETS: one tap = a sound and its knobs (WARM / ACID / FLOAT / PEAK also switch the scene on the next bar)
    PRESETS.forEach(x => presetB[x.id].addEventListener('click', () => {
      const en = engine(); ensureClock();
      yourSound = x.sound; store.set('glGsSound', yourSound); snd.value = yourSound;
      knobs = Object.assign({}, G.DEF_KNOBS, x.scene != null ? G.SCENES[x.scene].knobs : {}); store.set('glGsKnobs', knobs);
      knobEls.forEach(k => k.draw()); paramCache.clear(); applyKnobsToEngine();
      preset = x.id; store.set('glGsPreset', preset); did('sound');
      if (x.scene != null) sceneB[x.scene].click();
      if (en && !held.size) { const k = G.keyOf((band && plan ? plan.key : jv && jv.key) || {}); en.note('pads', params(yourSound, 'pads'), 60 + k.root, 80, snapT(), 0.35); } // a short taste of it
      draw();
    }));
    // #324 the DRUM MACHINE's controls
    DM_SOUNDS.forEach(d => {
      dmGrid.appendChild(el('div', 'lb', d[1]));
      dmCells[d[0]] = [];
      for (let i = 0; i < 16; i++) {
        const b = btn('', i % 4 === 0 ? 'b4' : null); b.setAttribute('aria-label', d[1] + ' STEP ' + (i + 1));
        b.addEventListener('click', () => {
          dmBeat[d[0]] = toggleStep(dmBeat[d[0]], i); store.set('glDmBeat', dmBeat);
          if (!dmOn && dmBeat[d[0]][i] !== '.') { const en = engine(); if (en) en.drum(d[0], 100, en.ctx.currentTime, 'beat'); }
          drawDm();
        });
        dmCells[d[0]].push(b); dmGrid.appendChild(b);
      }
      const r = el('input'); r.type = 'range'; r.min = '0'; r.max = '100'; r.value = String(dmVols[d[0]] != null ? dmVols[d[0]] : 80); r.setAttribute('aria-label', d[1] + ' volume');
      r.addEventListener('input', () => { dmVols[d[0]] = Number(r.value); store.set('glDmVols', dmVols); });
      dmVol.append(el('label', null, d[1]), r);
    });
    const dmStart = () => { engine(); dmOn = true; dmNext = null; ensureClock(); };
    dmGo.addEventListener('click', () => { if (dmOn) { dmOn = false; dmNext = null; } else dmStart(); drawDm(); });
    dmVolB.addEventListener('click', () => { dmVol.hidden = !dmVol.hidden; dmVolB.classList.toggle('on', !dmVol.hidden); });
    Object.keys(BEATS).forEach(n => dmBeatB[n].addEventListener('click', () => {
      dmBeat = cleanBeat(BEATS[n]); store.set('glDmBeat', dmBeat);
      if (n === 'EMPTY') { drawDm(); return; }
      if (!dmOn) dmStart(); // one tap plays it
      drawDm();
    }));
    let dmLit = -1;
    function drawDm() {
      const nm = beatName(dmBeat);
      Object.keys(dmBeatB).forEach(n => dmBeatB[n].classList.toggle('on', n === nm));
      DM_SOUNDS.forEach(d => dmCells[d[0]].forEach((b, i) => { const c = dmBeat[d[0]][i]; b.classList.toggle('x', c === 'x'); b.classList.toggle('o', c === 'o'); }));
      set(dmGo, 'DRUM MACHINE: ' + (dmOn ? 'ON' : 'OFF')); dmGo.classList.toggle('on', dmOn);
      const rd = reading(jv);
      set(dmSay, !dmOn ? '' : !rd || !rd.playing ? 'IT WAITS FOR A DECK TO PLAY: IT FOLLOWS ITS BEAT' : 'ON THE DECK\'S BEAT' + (anchor ? ' / ' + anchor.bpm.toFixed(1) : ''));
    }
    function drawDmStep() { // the step playing now, outlined
      const b = dmOn && anchor && playing ? beatNow() : null;
      const i = b == null || (hold != null && b < hold) ? -1 : ((Math.floor(b * 4) % 16) + 16) % 16;
      if (i === dmLit) return;
      DM_SOUNDS.forEach(d => { if (dmLit >= 0) dmCells[d[0]][dmLit].classList.remove('now'); if (i >= 0) dmCells[d[0]][i].classList.add('now'); });
      dmLit = i;
    }
    // #324 the pads take what's left of the screen under them, measured once per width (never while playing)
    let fitW = 0;
    function fitPads(force) {
      if (ph.hidden || ph.offsetParent === null) return;
      if (!force && innerWidth === fitW) return;
      fitW = innerWidth;
      const top = pads.getBoundingClientRect().top + (window.scrollY || window.pageYOffset || 0);
      const mn = innerHeight < 500 ? 120 : 180;
      pads.style.height = 'max(' + mn + 'px, calc(' + padsHeight(innerHeight, top, mn, 560) + 'px - env(safe-area-inset-bottom, 0px)))';
    }
    window.addEventListener('orientationchange', () => setTimeout(() => fitPads(true), 300));
    window.addEventListener('resize', () => fitPads(false));

    // ---------- parts: mute (tap), solo (hold), TAKE OVER ----------
    G.PARTS.forEach(p => {
      const b = partB[p]; let t = 0, held = false;
      b.addEventListener('pointerdown', () => { held = false; clearTimeout(t); t = setTimeout(() => { held = true; userSolo[p] = !userSolo[p]; applyMix(); }, 500); });
      b.addEventListener('pointerup', () => clearTimeout(t));
      b.addEventListener('pointerleave', () => clearTimeout(t));
      b.addEventListener('click', () => {
        if (held) return;
        if (picking) { takeOver(p); return; }
        userMute[p] = !userMute[p]; if (p === 'bass') did('mute'); applyMix();
      });
      b.addEventListener('contextmenu', e => e.preventDefault());
    });
    function applyMix() {
      if (eng) { G.PARTS.forEach(p => { eng.bus[p].mute = !!userMute[p]; eng.bus[p].solo = !!userSolo[p]; }); eng.mixNow(); }
      draw();
    }
    const lvls = {};
    G.PARTS.forEach(p => {
      const r = el('input'); r.type = 'range'; r.min = '0'; r.max = '100'; r.value = String(store.get('glGsLvl-' + p, Math.round(G.BUS_LEVEL[p] * 100))); r.setAttribute('aria-label', G.PART_WORDS[p] + ' level');
      r.addEventListener('input', () => { store.set('glGsLvl-' + p, Number(r.value)); if (eng) { eng.bus[p].level = Number(r.value) / 100; eng.mixNow(); } });
      lvls[p] = r; mix.append(el('label', null, G.PART_WORDS[p]), r);
    });
    mixB.addEventListener('click', () => { mix.hidden = !mix.hidden; mixB.classList.toggle('on', !mix.hidden); });
    take.addEventListener('click', () => { if (taking) { letGoNow(); return; } picking = !picking; said(picking ? 'Tap the part you take over.' : ''); draw(); });
    async function bandTake(part, holdIt) {
      if (testing || !band) return;
      try { await fetch('/api/jam/band/take', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ part, hold: holdIt }) }); } catch (e) {}
    }
    function takeOver(p) {
      picking = false; taking = p; takeUntil = null;
      bandTake(p, true);
      said('You play ' + G.PART_WORDS[p] + '. The band leaves it to you.');
      buildPads(); draw();
    }
    function letGoNow() {
      if (!taking) return;
      const b = beatNow();
      takeUntil = { part: taking, beat: b == null ? 0 : (Math.floor(b / 4) + 3) * 4 }; // back on the 1, 2 bars after
      bandTake(taking, false);
      said(G.PART_WORDS[taking] + ' comes back in 2 bars.');
      taking = null; buildPads(); draw();
    }
    letGo.addEventListener('click', letGoNow);

    // ---------- pads ----------
    let padEls = [];
    const held = new Map();
    function snapT() { // the next 16th on the box's beat, as audio time (now when nothing is playing)
      const en = eng; if (!en) return 0;
      if (!anchor) return en.ctx.currentTime;
      const now = boxNow(), b = G.beatAt(anchor, now), nb = Math.ceil(b * 4 - 0.15) / 4;
      return Math.max(en.ctx.currentTime, en.toAudio(G.msOfBeat(anchor, nb)));
    }
    function heardPost(part, x) {
      if (testing) return;
      const p = part === 'bass' ? 'bass' : part === 'drums' ? 'drums' : 'synth';
      const n = x.notes ? x.notes[0] : 36;
      fetch('/api/jam/pad', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ part: p, note: n, on: true, heard: true }) }).catch(() => {});
    }
    function buildPads() {
      pads.textContent = ''; padEls = [];
      const part = taking || padMode; // #324 NOTES / CHORDS / DRUMS (TAKE OVER's part wins while held)
      set(padsT, taking ? 'PADS: YOU PLAY ' + G.PART_WORDS[taking] : padMode === 'drums' ? 'PADS: DRUMS' : padMode === 'chords' ? 'PADS: CHORDS, ALWAYS IN KEY' : 'PADS: ALWAYS IN KEY');
      letGo.hidden = !taking;
      const list = takePads(part, (band && plan ? plan.key : (jv && jv.key)) || {});
      list.forEach((x, i) => {
        const kb = 'asdfghjkl'[i];
        const p = pad(x.label, vel => {
          const en = engine(); if (!en) return;
          ensureClock(); // #324 the first pad starts the clock: the next ones snap to the beat
          if (taking) did('take');
          const t = snapT(), v = Math.round(40 + 87 * vel);
          if (band) heardPost(taking || 'pads', x); // #309 THE BAND LISTENS to this phone's pads too
          if (x.drum) en.drum(x.drum, v, t, taking === 'drums' ? 'drums' : 'pads');
          else if (x.fx) { if (x.fx === 'impact') en.drum('impact', v, t, 'fx'); else en.riser(t, (x.fx === 'riser2' ? 8 : 4) * 60 / ((anchor && anchor.bpm) || 124), v); }
          else {
            const busName = taking || 'pads', snd = taking ? yourSound : yourSound;
            held.set(i, x.notes.map(n => en.note(busName, params(snd, busName), n, v, t, 8)));
          }
          vizEv.push({ t, part: taking || 'pads', note: x.notes ? x.notes[0] : 36, dur: 0.2 });
        }, () => { const vs = held.get(i); if (vs && eng) { const at = snapT(); vs.forEach(v => v.release(at)); } held.delete(i); }, x.root, kb);
        padEls.push(p); pads.appendChild(p);
      });
    }

    // ---------- sound + knobs ----------
    function fillSounds() {
      snd.textContent = '';
      const g1 = el('optgroup'); g1.label = 'STARTERS';
      G.SOUNDS.forEach(s => { const o = el('option', null, s.name); o.value = s.name; g1.appendChild(o); });
      snd.appendChild(g1);
      if (mine.length) { const g2 = el('optgroup'); g2.label = 'MINE'; mine.forEach(m => { const o = el('option', null, 'MINE: ' + m.name); o.value = 'MINE: ' + m.name; g2.appendChild(o); }); snd.appendChild(g2); }
      if (fm1Sound) { const o = el('option', null, 'THE SOUND PAGE\'S SOUND'); o.value = 'SOUND PAGE'; snd.appendChild(o); }
      snd.value = yourSound;
      if (snd.value !== yourSound) { yourSound = 'GLASS KEYS'; snd.value = yourSound; }
    }
    snd.addEventListener('change', () => {
      yourSound = snd.value; store.set('glGsSound', yourSound); did('sound');
      const m = mine.find(x => 'MINE: ' + x.name === yourSound);
      if (m) { knobs = Object.assign({}, G.DEF_KNOBS, m.knobs); store.set('glGsKnobs', knobs); knobEls.forEach(k => k.draw()); }
      if (yourSound === 'SOUND PAGE' && fm1Sound) { knobs = Object.assign({}, G.DEF_KNOBS, fm1Sound.macros); knobEls.forEach(k => k.draw()); }
      const en = engine(); if (en && !playing) { const t = en.ctx.currentTime + 0.02; [0, 4, 7].forEach(i => en.note('pads', params(yourSound, 'pads'), 60 + i + (jv && jv.key ? G.keyOf(jv.key).root : 9) - 9 + (i === 4 && G.keyOf((jv && jv.key) || {}).minor ? -1 : 0), 90, t, 0.5)); }
    });
    saveMine.addEventListener('click', () => {
      const base = mine.find(x => 'MINE: ' + x.name === yourSound) ? mine.find(x => 'MINE: ' + x.name === yourSound).base : (yourSound === 'SOUND PAGE' ? 'PLUCK' : yourSound);
      const name = (base.split(' ')[0] + ' ' + (mine.length + 1)).slice(0, 16);
      mine = mine.concat([{ name, base, knobs: Object.assign({}, knobs) }]).slice(-12);
      store.set('glGsMine', mine); yourSound = 'MINE: ' + name; store.set('glGsSound', yourSound); fillSounds(); said('Kept on this phone as ' + name + '.');
    });
    more.addEventListener('click', () => { macrosBox.hidden = !macrosBox.hidden; more.classList.toggle('on', !macrosBox.hidden); });
    const knobEls = [];
    G.KNOBS.forEach((kx, i) => {
      const k = knob(kx[0], kx[1], G.KNOB_HELP[kx[0]], () => knobs[kx[0]], v => { knobs[kx[0]] = v; store.set('glGsKnobs', knobs); if (kx[0] === 'bright') did('knob'); applyKnobsToEngine(); });
      knobEls.push(k); (i < 6 ? knobsBox : macrosBox).appendChild(k.el);
    });
    function applyKnobsToEngine() { if (!eng) return; const p = params(yourSound, 'pads'); eng.setEcho(p.dly.fb); if (anchor) eng.setDelayBeats(p.dly.beats, anchor.bpm); }

    // ---------- scenes ----------
    // #309 one scene system: A-D are the box's scenes too (the band's parts + density + the drummer + a synth SCENE).
    // A tap here asks the box when it plays (the owner), and every output switches on the bar the box says.
    let boxScene = '', hwScene = 0;
    function drawScenes() {
      const phone = choice === 'phone';
      sceneB.forEach((b, i) => {
        b.classList.toggle('on', phone ? i === scene && !pendingScene : hwScene === i + 1);
        b.classList.toggle('next', phone && !!pendingScene && pendingScene.i === i);
      });
    }
    function sceneLocal(i, bar) {
      const s = G.SCENES[i];
      if (bar == null) { scene = i; pendingScene = null; store.set('glGsScene', i); }
      else pendingScene = { i, bar };
      knobs = Object.assign({}, knobs, s.knobs); store.set('glGsKnobs', knobs); knobEls.forEach(k => k.draw());
      drawScenes();
    }
    sceneB.forEach((b, i) => b.addEventListener('click', async () => {
      const bar = curBar();
      did('scene');
      if (choice === 'phone') sceneLocal(i, bar == null || !playing ? null : bar + 1);
      if (testing) { hwScene = i + 1; drawScenes(); return; }
      if (choice !== 'phone' || band) { // the box plays: it picks the bar, the phone lands with it
        try {
          const r = await fetch('/api/jam/scenes', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ go: i + 1 }) });
          const j = await r.json().catch(() => ({}));
          if (r.ok) { hwScene = i + 1; boxScene = sceneSig(j.sceneBar, i + 1); if (choice === 'phone' && j.sceneBar != null && playing) sceneLocal(i, j.sceneBar); said(j.said || ''); }
          else if (choice !== 'phone') said(j.error || "That needs the owner's password.");
        } catch (e) { if (choice !== 'phone') said('No answer from the box.'); }
        drawScenes();
      }
    }));

    // ---------- DROP MOMENT ----------
    // #309 DROP MOMENT: on THIS PHONE it plays here; when the box plays (the GHOST BAND, the FM-1 or another synth) it
    // also tells the box (POST /api/jam/moment), so the band goes all in on the same 1, with one impact
    let dropHeld = false, riserT = 0;
    const boxPlays = () => choice !== 'phone' || band;
    async function momentPost(holdIt) {
      if (testing || !boxPlays()) return null;
      try {
        const r = await fetch('/api/jam/moment', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ hold: holdIt }) });
        const j = await r.json().catch(() => ({}));
        if (choice !== 'phone') { said(r.ok ? (j.said || '') : (j.error || "That needs the owner's password.")); set(hwSay, r.ok ? (j.said || '') : (j.error || '')); }
        return r.ok ? j : null;
      } catch (e) { return null; /* the phone's own drop still lands */ }
    }
    drop.addEventListener('pointerdown', e => {
      e.preventDefault();
      if (choice !== 'phone') {
        try { drop.setPointerCapture(e.pointerId); } catch (x) {}
        dropHeld = true; drop.classList.add('down'); set(drop, 'LET GO ON THE DROP'); momentPost(true); return;
      }
      const en = engine(); if (!en || !playing || !anchor) { said('PLAY ALONG first.'); return; }
      try { drop.setPointerCapture(e.pointerId); } catch (x) {}
      dropHeld = true; drop.classList.add('down'); set(drop, 'LET GO ON THE DROP');
      const barS = 240 / anchor.bpm; riserT = en.ctx.currentTime;
      en.riser(riserT + 0.02, barS * 8, 90); // up to 8 bars of build; let go any time
      momentPost(true);
    });
    const dropUp = async () => {
      if (!dropHeld) return; dropHeld = false; drop.classList.remove('down'); set(drop, 'HOLD FOR THE DROP');
      if (choice !== 'phone') { momentPost(false); return; }
      const en = eng; if (!en || !anchor) return;
      en.hush(); // the riser stops; the band comes back with the impact
      if (band) { // the box's band lands it: its plan carries the one impact and all the parts, on the box's 1
        const j = await momentPost(false);
        if (j) {
          const b = beatNow(), go = j.beatsToGo != null ? Number(j.beatsToGo) : 0;
          if (b != null) { bandUp = Math.floor((b + go) / 4 + 1e-6); Object.keys(userMute).forEach(p => { userMute[p] = false; }); applyMix(); }
          fetchPlan(true); did('drop'); said('DROP: the band lands it on the 1.');
          return;
        }
      }
      const land = G.dropLanding(anchor, boxNow()), t = en.toAudio(G.msOfBeat(anchor, land));
      en.drum('impact', 120, t, 'fx'); en.drum('crash', 110, t); en.drum('kick', 127, t);
      impacts.push(land); if (impacts.length > 8) impacts.shift();
      bandUp = Math.floor(land / 4); energyUp = bandUp;
      Object.keys(userMute).forEach(p => { userMute[p] = false; }); applyMix();
      for (const k of fbCache.keys()) if (k >= bandUp) fbCache.delete(k);
      did('drop'); said('DROP on the next 1.');
    };
    drop.addEventListener('pointerup', dropUp); drop.addEventListener('pointercancel', dropUp);

    // ---------- timing ----------
    function drawDelay() { set(dl, delayWords(eng ? eng.clk.delay : store.get('glGsDelay', 0))); }
    const setDelay = ms => { ms = Math.max(-250, Math.min(400, Math.round(ms))); store.set('glGsDelay', ms); if (eng) eng.clk.delay = ms; drawDelay(); };
    tap.addEventListener('pointerdown', e => {
      engine();
      const ra = jamAnchor || reading(jv);
      if (!ra || !ra.playing) { said('Play a deck first, then tap with its kick.'); return; }
      const ms = (performance.timeOrigin || (Date.now() - performance.now())) + e.timeStamp + offset();
      taps = taps.filter(x => ms - x < 4000).concat(ms);
      if (taps.length < 4) { set(tap, 'TAP ' + (4 - taps.length) + ' MORE'); return; }
      const c = G.calibrate(taps, ra);
      if (!c.ok) { set(tap, c.why); taps = []; return; }
      setDelay(c.ms); taps = []; set(tap, 'GOT IT: TAP AGAIN TO REDO'); did('tap');
    });
    minus.addEventListener('click', () => setDelay((eng ? eng.clk.delay : store.get('glGsDelay', 0)) - 10));
    plus.addEventListener('click', () => setDelay((eng ? eng.clk.delay : store.get('glGsDelay', 0)) + 10));
    lv.value = String(store.get('glGsLevel', 80));
    lv.addEventListener('input', () => { store.set('glGsLevel', Number(lv.value)); if (eng) eng.setLevel(Number(lv.value) / 100, null); });
    capS.value = String(store.get('glGsCap', 80));
    capS.addEventListener('change', () => { store.set('glGsCap', Number(capS.value)); if (eng) eng.setLevel(null, Number(capS.value) / 100); });
    sty.value = style;
    sty.addEventListener('change', () => { style = sty.value; store.set('glGsStyle', style); const b = curBar(); for (const k of fbCache.keys()) if (b == null || k > b) fbCache.delete(k); });

    // ---------- the picture: notes falling onto the key's strip, the ghost nodding ----------
    function drawViz() {
      const en = eng, w = cv.clientWidth || 300, h = cv.clientHeight || 72, dpr = Math.min(2, window.devicePixelRatio || 1);
      if (cv.width !== Math.round(w * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
      const g = cv.getContext('2d'); if (!g) return;
      g.setTransform(dpr, 0, 0, dpr, 0, 0); g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
      const k = G.keyOf((band && plan ? plan.key : jv && jv.key) || {}), col = w / 12, floor = h - 10;
      for (let i = 0; i < 12; i++) { const n = k.root + i; g.fillStyle = i === 0 ? '#3a3a3a' : G.inKey(n, k) ? '#1c1c1c' : '#000'; g.fillRect(i * col + 1, floor, col - 2, 10); }
      if (!en) return;
      const now = en.ctx.currentTime, span = still ? 0 : 1.6;
      for (const e of vizEv) {
        const dt = e.t - now; if (dt > span || dt + e.dur < -0.35) continue;
        const i = ((e.note - k.root) % 12 + 12) % 12, y = still ? floor - 14 : floor - (dt / Math.max(0.1, span)) * floor;
        const hh = Math.max(4, Math.min(floor, (e.dur / Math.max(0.1, span || 1)) * floor));
        g.fillStyle = e.part === 'drums' ? '#7a7a7a' : e.part === 'bass' ? '#bdbdbd' : e.part === 'pads' || e.part === taking ? '#ffffff' : '#9a9a9a';
        if (e.part === 'drums') g.fillRect(0, floor + 3, Math.max(2, w * 0.02), 4);
        g.fillRect(i * col + 3, y - hh, col - 6, hh);
      }
    }
    function drawGhost() {
      const b = beatNow(), on = playing && b != null && b >= (hold || -1e9);
      const nod = on && !still ? Math.floor(b) % 2 : 0;
      const eyes = !on ? '--' : dropHeld ? 'OO' : bandUp != null ? '^^' : 'oo';
      const L = ['  .--.  ', ' [ ' + eyes + ' ] ', ' |    | ', ' \\/\\/\\/ ']; // the ghost in headphones, a nod on the beat
      if (nod) L.unshift(''); else L.push('');
      set(ghost, L.join('\n'));
    }

    // ---------- TRY THIS ----------
    let lit = null;
    function drawTip() {
      const b = beatNow();
      const quiet = G.nearDrop(jv && jv.dropIn, lastDropBeat, b);
      const t = G.tipNow(tips, Date.now(), { iknow: !!iknow, quiet, can: id => (id === 'play' ? !bandOn : id === 'mute' || id === 'take' ? bandOn : playing) });
      const target = t ? document.getElementById(t.target) : null;
      if (lit && lit !== target) lit.classList.remove('j3-lit');
      lit = target; if (lit) lit.classList.add('j3-lit');
      tipText = t ? 'TRY THIS: ' + t.words : ''; // #324 in the one fixed line: it never moves the pads
      drawSlot();
    }
    function drawSlot() {
      line.classList.toggle('tip', !!tipText);
      if (tipText) { set(line, tipText); return; }
      const rd = reading(jv), kw = (jv && jv.key && jv.key.words) || 'KEY NOT KNOWN';
      set(line, !rd ? kw + ' / PLAY A DECK' : kw + ' / ' + rd.bpm.toFixed(1) + (rd.playing ? '' : ' / DECK PAUSED') + (bandOn ? ' / ' + (band && plan ? 'GHOST BAND' : 'PHONE BAND') : ''));
    }

    // ---------- draw ----------
    let shown = null;
    const TITLES = { fm1: 'PLAY ALONG ON THE FM-1', synth: 'PLAY ALONG ON ANOTHER SYNTH', box: 'PLAY ALONG ON THE BOX' };
    function show(which) {
      if (which === 'box' && !hasBox) which = null; // #312
      shown = which;
      const phone = which === 'phone', isBox = which === 'box', hard = !!which && !phone && !isBox;
      start.hidden = which != null; ph.hidden = !phone; phSound.hidden = !phone; phSetup.hidden = !phone; hw.hidden = !hard;
      bx.hidden = !isBox; if (isBox && !bxUi) bxUi = JamBoxUI.render(bxHost); // #312 THE BOX
      ['phone', 'fm1', 'synth', 'box'].forEach(x => document.body.classList.toggle('jam-out-' + x, x === which));
      document.body.classList.toggle('j3-phone', phone);
      [[bPhone, 'phone'], [bFm, 'fm1'], [bSyn, 'synth'], [bBox, 'box']].forEach(x => x[0].classList.toggle('on', x[1] === which));
      if (!isBox) { if (phone) moreH.after(sceneBox); else hw.appendChild(sceneBox); } // the one scene row + DROP, under whichever PLAY shows
      if (phone) { fitW = 0; setTimeout(() => fitPads(true), 0); }
      if (hard) {
        set(hwT, TITLES[which] || TITLES.synth);
        set(hwHelp, which === 'fm1'
          ? 'The box sends the FM-1 notes already in the track\'s key, and starts and stops it with the deck. The FM-1\'s own KEY only matters when you play its own keys too.'
          : which === 'synth' ? 'Set the synth to listen on MIDI channel 1 (bass on 2, drums on 10). For its knobs: SOUND, then DEEP, then LEARN A KNOB.' : '');
        const nm = which === 'fm1' ? 'THE FM-1' : 'THE SYNTH';
        set(hwOutT, 'SOUND COMES OUT OF ' + nm);
        set(hwOutS, 'Not this phone: plug ' + (which === 'fm1' ? 'the FM-1\'s' : 'the synth\'s') + ' headphone or line out into a spare mixer channel, and bring that channel up.');
        hwSetup.hidden = which !== 'fm1';
      }
      if (S.onOutput) { try { S.onOutput(which); } catch (e) {} }
      drawScenes();
    }
    function draw() {
      const on = testing || !!(jv && jv.on);
      if (!on) { if (playing) stopPlay(); [start, ph, phSound, phSetup, hw, bx].forEach(x => { x.hidden = true; }); return; }
      if (start.hidden && ph.hidden && hw.hidden && bx.hidden) show(shown);
      applyIknow();
      set(ik, 'I KNOW THIS: ' + (iknow ? 'ON' : 'OFF')); ik.classList.toggle('on', !!iknow);
      keys.hidden = !(iknow || keys.dataset.open === '1');
      set(play, 'THE BAND: ' + (bandOn ? 'ON' : 'OFF')); play.classList.toggle('on', bandOn);
      Object.keys(modeB).forEach(m => { modeB[m].classList.toggle('on', padMode === m && !taking); modeB[m].setAttribute('aria-pressed', padMode === m ? 'true' : 'false'); });
      PRESETS.forEach(x => presetB[x.id].classList.toggle('on', preset === x.id));
      bandSec.hidden = !bandOn;
      kickB.classList.toggle('muted', kickOff); kickB.classList.toggle('on', !kickOff);
      set(lightB, 'OVER A TRACK, START LIGHT: ' + (bandLight ? 'ON' : 'OFF')); lightB.classList.toggle('on', bandLight);
      drawSlot(); drawDm();
      G.PARTS.forEach(p => { const b = partB[p]; b.classList.toggle('muted', !!userMute[p]); b.classList.toggle('solo', !!userSolo[p]); b.classList.toggle('taken', taking === p); b.classList.toggle('on', !userMute[p] && scenePart(effScene(curBar() || 0), p)); });
      take.classList.toggle('on', picking || !!taking); set(take, taking ? 'LET GO OF ' + G.PART_WORDS[taking] : picking ? 'TAP A PART' : 'TAKE OVER');
      styL.hidden = band && !!plan; // the box's band has its own STYLE (owner)
      const bOn = testing ? hwPretend : !!hwB.on;
      set(hwPlay, bOn ? 'STOP' : 'PLAY ALONG'); hwPlay.classList.toggle('on', bOn);
      // #324 the live sign, and what stops any sound
      const sending = testing ? bOn : !!(jv && jv.sending);
      hwLive.classList.toggle('on', sending);
      set(hwLiveT, sending ? 'SENDING TO ' + (shown === 'fm1' ? 'THE FM-1' : 'THE SYNTH') : 'NOT SENDING NOW');
      const off = allOff(testing ? Object.assign({ on: hwPretend }, hwB) : hwB);
      const w = off ? 'ALL FIVE PARTS ARE OFF: THE FM-1 GETS NO NOTES.' : (jv && jv.inNote) || (jv && jv.health && /PLUG IN|CAN'T SEND|IS ON /.test(jv.health) ? jv.health : '');
      hwWarn.hidden = !w; set(hwWarnT, w); hwOnAll.hidden = !off;
      drawDelay(); drawScenes();
    }
    // start screen buttons
    let autoDone = false, userPicked = false, isOwner = testing ? true : null;
    if (!testing) fetch('/api/auth', { cache: 'no-store' }).then(r => r.json()).then(a => { isOwner = !!(a && a.owner); }).catch(() => { isOwner = false; });
    const choose = which => { choice = which; choiceAuto = false; userPicked = true; store.set('glJamOn', which); store.set('glJamPickedWithFm1', fm1Ready(jv && jv.health)); show(which); draw(); };
    bPhone.addEventListener('click', () => { engine(); choose('phone'); buildPads(); });
    bFm.addEventListener('click', () => choose('fm1'));
    bSyn.addEventListener('click', () => choose('synth'));
    bBox.addEventListener('click', () => { if (hasBox) choose('box'); }); bxChange.addEventListener('click', () => show(null)); // #312 THE BOX
    ik.addEventListener('click', () => { iknow = !iknow; store.set('glJamIKnow', iknow ? 1 : 0); draw(); drawTip(); });
    help.addEventListener('click', () => { keys.dataset.open = keys.dataset.open === '1' ? '0' : '1'; draw(); });
    let hwPretend = false;
    hwPlay.addEventListener('click', async () => { // the box's GHOST BAND on / off (it plays the synth)
      if (testing) { hwPretend = !hwPretend; set(hwSay, 'Pretend: nothing sent.'); draw(); return; }
      if (!bandAnswered) await fetchPlan(true, true);
      if (!bandAnswered) { set(hwSay, 'PLAY ALONG on a synth comes with GHOST BAND. For now: the PADS and DRUMS tabs.'); return; }
      try {
        const r = await fetch('/api/jam/band', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ on: !hwB.on }) });
        const j = await r.json().catch(() => ({}));
        if (r.ok) hwB = j;
        set(hwSay, r.ok ? (j.said || 'The box plays along on the synth.') : (j.error || "That needs the owner's password."));
        draw();
      } catch (e) { set(hwSay, 'No answer from the box.'); }
    });
    // keyboard (laptop): only while this phone's PLAY shows
    document.addEventListener('keydown', e => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
      const t = e.target; if (t && (t.tagName === 'INPUT' || t.tagName === 'SELECT' || t.tagName === 'TEXTAREA')) return;
      if (ph.hidden || ph.offsetParent === null) return; // JAM off / another tab: the keys play nothing
      const a = keyAction(e.key); if (!a) return;
      if (a.pad != null && padEls[a.pad]) { e.preventDefault(); padEls[a.pad]._down(); }
      else if (a.knob != null && knobEls[a.knob]) { e.preventDefault(); knobEls[a.knob].el.focus(); }
      else if (a.play) { if (t && t.classList && t.classList.contains('j3-k')) return; e.preventDefault(); play.click(); }
      else if (a.help) { help.click(); }
    });
    document.addEventListener('keyup', e => { const a = keyAction(e.key); if (a && a.pad != null && padEls[a.pad]) padEls[a.pad]._up(); });

    // #309 GAMES on THIS PHONE: CALL AND RESPONSE's call and the answer pads play here (jam308.js asks)
    const ghostHeld = new Map();
    window.GhostPlay = {
      wake() { engine(); },
      call(notes, callAtBoxMs, beatMs) {
        const en = engine(); if (!en || !notes) return;
        const k16 = (beatMs || 500) / 4;
        notes.forEach(n => {
          const ms = callAtBoxMs + n.step * k16;
          const t = Math.max(en.ctx.currentTime, testing ? en.ctx.currentTime + (ms - Date.now()) / 1000 : en.toAudio(ms));
          en.note('pads', params(yourSound, 'pads'), n.note, n.vel || 100, t, Math.max(0.05, (n.len || 1) * k16 / 1000));
        });
      },
      note(n, on) {
        const en = engine(); if (!en) return;
        if (on) ghostHeld.set(n, en.note('pads', params(yourSound, 'pads'), n, 100, snapT(), 8));
        else { const v = ghostHeld.get(n); if (v) v.release(en.ctx.currentTime); ghostHeld.delete(n); }
      },
    };

    if (testing) window.J3Debug = () => ({ bandOn, dmOn, padMode, preset, kickOff, playing, band, anchor, hold, voices: eng ? eng.voices : 0, state: eng ? eng.ctx.state : '', played: vizEv.length, scene, pendingScene, taking, shown });
    // ---------- loops ----------
    setInterval(tick, 25);
    const frame = () => { try { if (!ph.hidden && ph.offsetParent !== null) { if (!fitW) fitPads(true); drawViz(); drawGhost(); drawDmStep(); } } catch (e) {} requestAnimationFrame(frame); };
    requestAnimationFrame(frame);
    let keySig = '';
    async function poll() {
      await readJam();
      if (iknow == null && jv && typeof jv.iknow === 'boolean') { iknow = jv.iknow; applyIknow(); } // the box's default until this phone picks
      // #324 the FM-1 when it's plugged in and ready (once per visit, the owner's phone, never over a pick made here)
      if (!autoDone && jv && jv.on && isOwner != null) {
        autoDone = true;
        const p = pickStart(choice, jv.health, store.get('glJamPickedWithFm1', false));
        if (isOwner && p === 'fm1' && shown !== 'fm1' && !userPicked && !playing) { choiceAuto = true; show('fm1'); draw(); }
      }
      onReading(!testing && Date.now() - jvAt > 5000 ? null : jv); // #313 no answer for 5 s (the Wi-Fi went): stop, start again on the 1
      // #309 a scene switched from anywhere (the owner's phone, the dashboard): this phone lands on the same bar
      const bs = jv && jv.scene, sg = bs ? sceneSig(bs.bar, bs.slot) : '';
      if (sg && sg !== boxScene) {
        const first = boxScene === '';
        boxScene = sg; hwScene = bs.slot;
        const sc = sceneFromBox(bs, curBar());
        if (!first && choice === 'phone' && band && sc) sceneLocal(sc.i, playing ? sc.bar : null);
        drawScenes();
      }
      const ks = JSON.stringify((band && plan ? plan.key : jv && jv.key) || {});
      if (ks !== keySig && !held.size) { keySig = ks; buildPads(); } // #324 even while hidden (it opened hidden and kept A minor), never under a finger
      draw(); drawTip();
    }
    // the owner's SOUND page sound (FM-1 values), when this phone may read it
    async function soundPage() {
      if (testing) return;
      try { const r = await fetch('/api/jam/sound', { cache: 'no-store' }); if (!r.ok) return; const j = await r.json(); const had = !!fm1Sound; fm1Sound = { values: j.values || {}, macros: j.macroValues || {} }; paramCache.clear(); if (!had) fillSounds(); } catch (e) {}
    }
    fillSounds();
    show(pickStart(choice, null, true)); // #324 straight to the pads (the FM-1 once the box says it's there)
    buildPads();
    poll(); syncClock(3); soundPage();
    setInterval(() => { if (!document.hidden || playing) poll(); }, 1000);
    setInterval(() => { if (playing) syncClock(1); }, 15000);
    setInterval(() => { if (yourSound === 'SOUND PAGE' || !fm1Sound) soundPage(); }, 8000);
    // jam.html's header CHANGE and an old address with a tab (jamhome.js)
    ctl = {
      change() { if (playing) stopPlay(); userPicked = true; show(null); },
      output: () => shown,
      picked: () => choice,
      showFor(which) { if (shown == null) { choiceAuto = true; show(which); draw(); } },
    };
  }

  // ================= jam-pads.html: the pads through GHOST SYNTH =================
  function pads() {
    const host = document.getElementById('j2');
    if (!host) return;
    let out = store.get('glPadsOut', 'box'), jvp = null, anch = null, quant = 16;
    const sounds = store.get('glPadsSound', { synth: 'GLASS KEYS', bass: 'WARM BASS' });
    let iknow = iknowOf(store.get('glJamIKnow', null), false);
    const tok = (location.hash.match(/[#&]t=([0-9a-f]{32})/) || [])[1] || '';
    const bar = el('div', 'j3 j3-row'); bar.style.gap = '6px';
    const lab = el('label', null, 'PLAY ON ');
    const bBox = btn('THE BOX', 'mini', 'j3PadsBox'), bPh = btn('THIS PHONE', 'mini', 'j3PadsPhone'), bBoth = btn('BOTH', 'mini', 'j3PadsBoth');
    const sL = el('label', null, 'SOUND '), s = el('select'); s.setAttribute('aria-label', 'This phone\'s sound'); sL.appendChild(s);
    G.SOUNDS.forEach(x => { const o = el('option', null, x.name); o.value = x.name; s.appendChild(o); });
    const tip = el('div', 'j3-help', 'THIS PHONE: the pads play here (headphones or a speaker), each phone its own sound. Still in key, still on the beat.');
    bar.append(lab, bBox, bPh, bBoth, sL);
    const keysL = el('div', 'j3-keys', 'KEYS: A S D F G H J K L = THE FIRST 9 PADS'); keysL.hidden = !iknow;
    const wrap = el('div', 'j3'); wrap.append(bar, tip, keysL);
    let part = 'synth';
    function draw() {
      [[bBox, 'box'], [bPh, 'phone'], [bBoth, 'both']].forEach(x => x[0].classList.toggle('on', x[1] === out));
      sL.hidden = out === 'box'; tip.hidden = iknow || out === 'box';
      s.value = sounds[part] || 'GLASS KEYS';
    }
    const pick = v => { out = v; store.set('glPadsOut', v); if (v !== 'box') engine(); draw(); };
    bBox.addEventListener('click', () => pick('box')); bPh.addEventListener('click', () => pick('phone')); bBoth.addEventListener('click', () => pick('both'));
    s.addEventListener('change', () => { sounds[part] = s.value; store.set('glPadsSound', sounds); });
    const place = () => { const h = host.querySelector('.j2-head'); if (h && !wrap.isConnected) h.after(wrap); };
    place(); setTimeout(place, 300);
    const heldP = new Map();
    function snap() {
      const en = eng; if (!en) return 0;
      if (!anch || !quant) return en.ctx.currentTime;
      const b = G.beatAt(anch, boxNow()), step = 4 / quant, nb = Math.ceil(b / step - 0.15) * step;
      return Math.max(en.ctx.currentTime, en.toAudio(G.msOfBeat(anch, nb)));
    }
    /** jam2.js asks before each pad: 'phone' = played here only, nothing sent; undefined = send to the box as before. */
    window.GhostPads = {
      hit(p, body, pv) {
        if (out === 'box') return undefined;
        if (!testing && !(jvp && jvp.on)) return out === 'phone' ? 'phone' : undefined; // JAM off: nothing plays here
        if (pv && typeof pv.quantize === 'number') quant = pv.quantize;
        if (p !== part) { part = p; draw(); }
        const en = engine(); if (!en) return undefined;
        const key = p + ':' + (body.note != null ? body.note : body.drum || 'fx');
        if (body.on === false) {
          if (p === 'fx') en.setSweep(null);
          const v = heldP.get(key); if (v) { v.release(snap()); heldP.delete(key); }
        } else if (p === 'fx') en.setSweep(body.x == null ? 0.5 : body.x, body.y || 0);
        else if (body.drum) en.drum(G.PAD_DRUMS[body.drum] || 'perc', Math.round(40 + 87 * (body.vel == null ? 0.7 : body.vel)), snap(), 'pads');
        else if (body.note != null) {
          const old = heldP.get(key); if (old) old.release(en.ctx.currentTime);
          heldP.set(key, en.note('pads', G.voiceParams(G.sound(sounds[p] || (p === 'bass' ? 'WARM BASS' : 'GLASS KEYS')), store.get('glGsKnobs', {})), body.note, Math.round(40 + 87 * (body.vel == null ? 0.7 : body.vel)), snap(), 8));
        }
        if (out === 'phone' && body.on !== false && p !== 'fx' && !testing) { // #309 THE BAND LISTENS (and a CALL AND RESPONSE answer counts)
          let phone = ''; try { phone = localStorage.getItem('glJamPhone') || ''; } catch (e) {}
          fetch('/api/jam/pad', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ part: p, note: body.note != null ? body.note : -1, on: true, heard: true, t: tok, phone }) }).catch(() => {});
        }
        return out === 'phone' ? 'phone' : undefined;
      },
    };
    document.addEventListener('keydown', e => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
      if (host.offsetParent === null) return; // #313 the PADS tab isn't showing: its keys stay quiet
      const t = e.target; if (t && (t.tagName === 'INPUT' || t.tagName === 'SELECT')) return;
      const a = keyAction(e.key); if (!a) return;
      if (a.help) { keysL.hidden = !keysL.hidden; return; }
      const p = a.pad != null ? host.querySelectorAll('.j2-pad')[a.pad] : null; if (!p) return;
      e.preventDefault(); const r = p.getBoundingClientRect();
      try { p.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 900 + a.pad, clientY: r.top + r.height * 0.3 })); } catch (x) {}
    });
    document.addEventListener('keyup', e => {
      const a = keyAction(e.key); if (!a || a.pad == null) return;
      const p = host.querySelectorAll('.j2-pad')[a.pad];
      if (p) try { p.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 900 + a.pad })); } catch (x) {}
    });
    async function look() {
      if (testing) { jvp = demoJam(Date.now()); } else { try { const r = await fetch('/api/jam', { cache: 'no-store' }); if (r.ok) jvp = await r.json(); } catch (e) {} }
      const rd = reading(jvp); anch = rd && rd.playing ? rd : null;
      if (jvp && typeof jvp.iknow === 'boolean' && store.get('glJamIKnow', null) == null) { iknow = jvp.iknow; keysL.hidden = !iknow; draw(); }
      document.body.classList.toggle('jam-iknow', iknow);
    }
    draw(); look(); syncClock(3);
    setInterval(() => { if (!document.hidden && host.offsetParent !== null) look(); }, 1000); // #313 only while the PADS tab shows
  }

  function start(mode, slots) { try { if (mode === 'page') page(slots); } catch (e) { /* the page carries on */ } }
  return Object.assign({ start, pads() { try { pads(); } catch (e) {} }, get ctl() { return ctl; } }, PURE);
})();
if (typeof module !== 'undefined') module.exports = Jam3;
