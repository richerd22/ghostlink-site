'use strict';
/*
 * #306 GHOST SYNTH: a synth and drum machine on THIS PHONE (Web Audio), on the box's beat. No hardware, no samples.
 *   Our own small engine: two oscillators (SAW / SQUARE / SINE / 2-OP FM), a sub, noise, a filter (LP / BP / HP with
 *   resonance and drive), two envelopes, an LFO, delay, a reverb from a generated impulse, stereo width, a master
 *   limiter and a LEVEL CAP. Drums made by synthesis: kick, snare, clap, closed / open hat, rim, perc, crash, tom.
 *   The six big knobs of the SOUND page (BRIGHT DIRT SPACE MOVE PUNCH WIDE) + MACRO 1-4 move it; a SOUND page sound
 *   (FM-1 values) maps onto it too (fromFm1).
 * On the beat: the box's clock (GET /api/jam/now, round trip halved) maps box ms to this phone's audio clock; notes
 *   are put on the AudioContext clock 100 ms ahead by a 25 ms timer. TAP 4 TIMES ON THE KICK measures this phone's
 *   delay, kept per phone. A tempo move retimes, a pause stops every note, a hot cue / deck change waits for the next 1.
 * The GHOST BAND's PLAN (GET /api/jam/band/plan, the shared contract) or, without one, fallbackBar(): the same shape,
 *   simple, in key, on the grid.
 * Nothing makes a sound until a tap. Pure parts run under Node (src/test/js/jam306.test.js). Own file: if it fails,
 * every page carries on without it.
 */
const GhostSynth = (() => {
  // ================= music =================
  const MAJOR = [0, 2, 4, 5, 7, 9, 11], MINOR = [0, 2, 3, 5, 7, 8, 10];
  const PARTS = ['bass', 'chords', 'arp', 'drums', 'fx'];
  /** #324 each bus's level as it comes: the band's five parts lower than before (together they drove the limiter hard on Jan 1), the pads and the drum machine as loud as ever. */
  const BUS_LEVEL = { bass: 0.6, chords: 0.5, arp: 0.55, drums: 0.65, fx: 0.55, pads: 0.8, beat: 0.8 };
  const PART_WORDS = { bass: 'BASS', chords: 'CHORDS', arp: 'ARP', drums: 'DRUMS', fx: 'FX' };
  const DRUM_NOTES = { 36: 'kick', 38: 'snare', 39: 'clap', 42: 'chat', 46: 'ohat', 49: 'crash', 37: 'rim', 56: 'perc', 45: 'tom', 41: 'tom', 47: 'tom', 51: 'chat', 44: 'chat' };
  /** The pads page's drum names to ours. */
  const PAD_DRUMS = { 'KICK': 'kick', 'SNARE': 'snare', 'CLAP': 'clap', 'CL HAT': 'chat', 'OP HAT': 'ohat', 'RIM': 'rim', 'TOM': 'tom', 'PERC': 'perc', 'CRASH': 'crash' };
  function scaleOf(key) { return key && key.minor ? MINOR : MAJOR; }
  function pc(n) { return ((n % 12) + 12) % 12; }
  /** Is a MIDI note in the key {root, minor}? Pure. */
  function inKey(note, key) { return scaleOf(key).includes(pc(note - ((key && key.root) || 0))); }
  const LETTERS = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  /** {root, minor} from the card's key ({knob: "Db (C#)", scale: "MINOR"}) or the plan's ({root, minor}). A minor when unknown. Pure. */
  function keyOf(k) {
    if (k && typeof k.root === 'number' && k.root >= 0 && k.root < 12) return { root: Math.floor(k.root), minor: !!k.minor, known: true };
    const s = k && typeof k.knob === 'string' ? k.knob.trim() : '';
    if (s && LETTERS[s[0].toUpperCase()] != null) {
      let r = LETTERS[s[0].toUpperCase()];
      if (s[1] === '#') r++; else if (s[1] === 'b') r--;
      return { root: pc(r), minor: String(k.scale || '').toUpperCase() !== 'MAJOR', known: true };
    }
    return { root: 9, minor: true, known: false };
  }
  /** The scale index d's triad from octave base (MIDI of the root at that octave). Pure. */
  function triad(key, d, base) {
    const sc = scaleOf(key), out = [];
    for (const k of [0, 2, 4]) { const i = d + k; out.push(base + key.root + sc[i % 7] + 12 * Math.floor(i / 7)); }
    return out;
  }
  function mtof(n) { return 440 * Math.pow(2, (n - 69) / 12); }

  // ================= the clock (pure) =================
  /** One round trip to the box: offset = box minus this phone, rtt. Pure. */
  function clockSample(t1, box, t2) { return { offset: box - (t1 + t2) / 2, rtt: Math.max(0, t2 - t1) }; }
  /** The offset of the quickest of the last 8 samples (NTP-lite: the shortest trip is the truest). Pure. */
  function bestOffset(samples) {
    const s = (samples || []).slice(-8);
    if (!s.length) return null;
    return s.reduce((a, b) => (b.rtt < a.rtt ? b : a)).offset;
  }
  /** Beat number at box ms (moved on at the tempo while playing). Pure. */
  function beatAt(a, ms) { return a.beat + (a.playing === false ? 0 : (ms - a.at) * a.bpm / 60000); }
  /** Box ms when beat b sounds. Pure. */
  function msOfBeat(a, b) { return a.at + (b - a.beat) * 60000 / a.bpm; }
  /** This phone's audio clock (s) for a box ms: box to local, local to perf, perf to the context's output time, + delay. Pure. */
  function audioTimeFor(boxMs, m) { return (boxMs - m.offset - m.timeOrigin + m.ctxMinusPerf + (m.delay || 0)) / 1000; }

  /**
   * A new reading against the anchor we play from. Pure.
   *  stop     - paused, JAM off, nothing to follow: every note off now
   *  start    - first reading: start on the next 1
   *  reanchor - jumped (hot cue, beat jump, loop, another deck, another track): drop what's queued, wait for the next 1
   *  retime   - the tempo moved: same place, new speed, from now on
   *  nudge    - a small drift: take the new reading, keep going
   *  keep     - nothing worth moving for
   */
  function resync(cur, nx, now) {
    if (!nx || !nx.playing || !(nx.bpm > 0)) return { action: 'stop', anchor: null };
    const next = { at: nx.at, beat: nx.beat, bpm: nx.bpm, playing: true, deck: nx.deck, track: nx.track };
    const bar = b => Math.ceil(b / 4 - 1e-6) * 4;
    if (!cur) return { action: 'start', anchor: next, holdUntil: bar(beatAt(next, now)) };
    const want = beatAt(next, now), have = beatAt(cur, now);
    if ((nx.deck != null && cur.deck != null && nx.deck !== cur.deck) || (nx.track != null && cur.track != null && nx.track !== cur.track) || Math.abs(want - have) > 0.25)
      return { action: 'reanchor', anchor: next, holdUntil: bar(want) };
    if (Math.abs(nx.bpm - cur.bpm) / cur.bpm > 0.002) return { action: 'retime', anchor: next };
    if (Math.abs(want - have) * 60000 / next.bpm > 8) return { action: 'nudge', anchor: next };
    return { action: 'keep', anchor: cur };
  }

  /**
   * The notes of the plan's bars that sound between box ms from (inclusive) and to (exclusive). Pure.
   * o: {mute: Set of parts, holdUntil: beat (nothing before it)}. Each: {t, part, note, vel, dur (ms), key, bar, step}.
   */
  function notesIn(bars, a, from, to, o) {
    const out = [], mute = (o && o.mute) || new Set(), hold = o && o.holdUntil != null ? o.holdUntil : -Infinity;
    if (!a || !(a.bpm > 0)) return out;
    const step = 15000 / a.bpm;
    for (const b of bars || []) {
      for (const n of b.notes || []) {
        if (mute.has(n.part)) continue;
        const beat = b.bar * 4 + n.step / 4;
        if (beat < hold - 1e-6) continue;
        const t = msOfBeat(a, beat);
        if (t >= from && t < to) out.push({ t, part: n.part, note: n.note, vel: n.vel, dur: n.len * step, key: b.bar + '/' + n.part + '/' + n.step + '/' + n.note, bar: b.bar, step: n.step });
      }
    }
    return out.sort((x, y) => x.t - y.t);
  }

  /** A look-ahead scheduler on an injected clock: each tick plays what falls in [horizon, now + ahead), once. Pure. */
  function makeScheduler(o) {
    const ahead = () => (typeof o.ahead === 'function' ? o.ahead() : (o.ahead || 100));
    let horizon = -Infinity;
    const seen = new Map();
    return {
      tick(now) {
        const st = o.state();
        if (!st || !st.anchor) return [];
        const from = Math.max(horizon, now), to = now + ahead();
        const evs = notesIn(st.bars, st.anchor, from, to, st).filter(e => !seen.has(e.key));
        evs.forEach(e => { seen.set(e.key, e.t); o.play(e); });
        horizon = to;
        if (seen.size > 400) for (const [k, t] of seen) if (t < now - 4000) seen.delete(k);
        return evs;
      },
      /** Forget the horizon (a reanchor / stop): the next tick starts from now. Queued keys stay so nothing doubles. */
      reset(clearSeen) { horizon = -Infinity; if (clearSeen) seen.clear(); },
      get horizon() { return horizon; },
    };
  }

  /** TAP 4 TIMES ON THE KICK: the median of (tap - nearest beat) in ms, folded into half a beat. Pure. */
  function calibrate(taps, a) {
    if (!a || !(a.bpm > 0) || !taps || taps.length < 4) return { ok: false, why: 'TAP 4 TIMES' };
    const beatMs = 60000 / a.bpm;
    const d = taps.slice(-8).map(t => { const b = Math.round(beatAt(a, t)); return t - msOfBeat(a, b); })
      .map(x => ((x % beatMs) + beatMs * 1.5) % beatMs - beatMs / 2).sort((x, y) => x - y);
    const mid = d.length % 2 ? d[(d.length - 1) / 2] : (d[d.length / 2 - 1] + d[d.length / 2]) / 2;
    const spread = d[d.length - 1] - d[0];
    if (spread > Math.max(90, beatMs * 0.2)) return { ok: false, why: 'NOT STEADY YET: TAP AGAIN WITH THE KICK', spread };
    return { ok: true, ms: Math.round(Math.max(-250, Math.min(400, mid))), spread };
  }

  // ================= the PLAN (pure) =================
  const okPart = p => PARTS.includes(p);
  const clampI = (v, lo, hi, d) => { const n = Math.round(Number(v)); return isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d; };
  /** The GHOST BAND's plan, checked: null unless on:true; bad notes dropped, numbers clamped, bars in order. Pure. */
  function parsePlan(j) {
    if (!j || j.on !== true || !Array.isArray(j.bars)) return null;
    const bpm = Number(j.bpm);
    const c = j.clock || {};
    if (!(bpm > 20 && bpm < 400) || !isFinite(Number(c.bar)) || !isFinite(Number(c.at))) return null;
    const bars = [];
    for (const b of j.bars) {
      if (!b || !isFinite(Number(b.bar))) continue;
      const notes = [];
      for (const n of Array.isArray(b.notes) ? b.notes : []) {
        if (!n || !okPart(n.part)) continue;
        const note = Math.round(Number(n.note)), step = Math.round(Number(n.step));
        if (!(note >= 0 && note <= 127) || !(step >= 0 && step <= 15)) continue; // off the grid or out of range: dropped, never moved
        notes.push({ part: n.part, step, len: clampI(n.len, 1, 64, 1), note, vel: clampI(n.vel, 1, 127, 100) });
      }
      bars.push({ bar: Math.floor(Number(b.bar)), section: typeof b.section === 'string' ? b.section.toUpperCase().slice(0, 16) : '', energy: Math.max(0, Math.min(1, Number(b.energy) || 0)), notes });
    }
    bars.sort((x, y) => x.bar - y.bar);
    const k = keyOf(j.key || {});
    return { on: true, style: String(j.style || 'HOUSE').toUpperCase().slice(0, 12), key: { root: k.root, minor: k.minor, raw: j.key && typeof j.key.raw === 'string' ? j.key.raw : '' },
      bpm, clock: { bar: Math.floor(Number(c.bar)), beat: Math.max(0, Math.min(3.999, Number(c.beat) || 0)), at: Number(c.at) }, bars, source: j.source || 'band' };
  }
  /** The anchor a plan gives: beat = bar * 4 + beat, at its box ms. Pure. */
  function planAnchor(p) { return p ? { at: p.clock.at, beat: p.clock.bar * 4 + p.clock.beat, bpm: p.bpm, playing: true } : null; }

  // ================= the fallback band (pure, deterministic) =================
  function hash(...xs) { let h = 2166136261; for (const x of xs) { const s = String(x); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } } return (h >>> 0) / 4294967296; }
  const PROGS = { minor: [[0, 5, 2, 6], [0, 3, 4, 0], [0, 6, 5, 6], [0, 0, 5, 3]], major: [[0, 4, 5, 3], [0, 3, 4, 4], [0, 5, 3, 4], [0, 0, 3, 4]] };
  const LEVEL = { INTRO: 0.3, VERSE: 0.55, BUILD: 0.65, CHORUS: 1, DROP: 1, BREAK: 0.2, BRIDGE: 0.45, OUTRO: 0.3 };
  const STYLES = ['HOUSE', 'MINIMAL', 'TECHNO', 'DISCO', 'TRANCE', 'HALFTIME'];
  /**
   * One bar of the fallback band, in the plan's shape: bass (root / fifth on the grid), chords (the key's own triads),
   * arp, drums (GM notes) and fx (a riser the bar before a known drop, an impact on its 1). Never a copied riff. Pure.
   * o: {key, style, section (words), energy 0-1, seed, dropIn (bars), first (the section's first bar)}
   */
  function fallbackBar(bar, o) {
    const key = keyOf(o && o.key), style = STYLES.includes(o && o.style) ? o.style : 'HOUSE';
    const sec = (o && o.section) || 'VERSE', seed = (o && o.seed) || 0;
    const e = o && typeof o.energy === 'number' ? Math.max(0, Math.min(1, o.energy)) : (LEVEL[sec] != null ? LEVEL[sec] : 0.55);
    const prog = PROGS[key.minor ? 'minor' : 'major'][Math.floor(hash(seed, 'p', Math.floor(bar / 16)) * 4)];
    const deg = prog[((bar % 4) + 4) % 4];
    const chord = triad(key, deg, 48), root = 36 + key.root + scaleOf(key)[deg] - (key.root + scaleOf(key)[deg] > 7 ? 12 : 0);
    const fifth = root + (inKey(root + 7, key) ? 7 : 5);
    const notes = [], add = (part, step, len, note, vel) => notes.push({ part, step, len: Math.max(1, Math.min(len, 16 - step)), note, vel: Math.max(1, Math.min(127, Math.round(vel))) });
    const v = Math.round(70 + 40 * e), quiet = sec === 'BREAK', alt = hash(seed, 'v', Math.floor(bar / 8)) > 0.5;
    // drums
    if (!quiet || e > 0.5) {
      const kick = style === 'HALFTIME' ? [0, 10] : [0, 4, 8, 12];
      if (!quiet) kick.forEach(s => add('drums', s, 1, 36, 112));
      if (e >= 0.3) (style === 'TECHNO' ? [2, 6, 10, 14, 3, 7, 11, 15].slice(0, e > 0.6 ? 8 : 4) : [2, 6, 10, 14]).forEach(s => add('drums', s, 1, 42, 70 + 20 * e));
      if (e >= 0.5 && style !== 'MINIMAL') (style === 'HALFTIME' ? [8] : [4, 12]).forEach(s => add('drums', s, 1, sec === 'BUILD' ? 38 : 39, 96));
      if (style === 'DISCO' && e >= 0.5) add('drums', 14, 2, 46, 80);
      if (sec === 'BUILD') { const n = o && o.dropIn && o.dropIn <= 2 ? 16 : 8; for (let s = 0; s < 16; s += 16 / n) add('drums', s, 1, 38, 50 + 50 * (s / 16)); }
      if (o && o.first && e >= 0.8) add('drums', 0, 4, 49, 100);
      if (e < 0.5 && !quiet) add('drums', 14, 1, 37, 60);
    }
    // bass
    if (!quiet && e >= 0.3) {
      if (style === 'DISCO') [0, 2, 4, 6, 8, 10, 12, 14].forEach((s, i) => add('bass', s, 2, i % 2 ? root + 12 : root, v));
      else if (style === 'TRANCE') [2, 3, 6, 7, 10, 11, 14, 15].forEach(s => add('bass', s, 1, root, v - (s % 2 ? 10 : 0)));
      else if (style === 'TECHNO') [2, 6, 10, 14].forEach(s => add('bass', s, 2, root, v));
      else if (style === 'HALFTIME') { add('bass', 0, 6, root, v); add('bass', 10, 4, alt ? fifth : root, v - 10); }
      else { [2, 6, 10].forEach(s => add('bass', s, 2, root, v)); add('bass', 14, 2, e > 0.8 ? root + 12 : fifth, v - 8); }
    } else if (quiet || e < 0.3) add('bass', 0, 16, root, 60);
    // chords
    if (style !== 'MINIMAL' || e > 0.7) {
      if (quiet || e < 0.4) chord.forEach(n => add('chords', 0, 16, n, 60));
      else (alt ? [0, 6, 10] : [3, 10]).forEach(s => chord.forEach(n => add('chords', s, 2, n, v - 10)));
    }
    // arp
    if (e >= 0.6 && !quiet) {
      const every = style === 'TRANCE' || e > 0.9 ? 1 : 2, up = chord.map(n => n + 12).concat(chord[0] + 24);
      for (let s = 0, i = 0; s < 16; s += every, i++) add('arp', s, every, up[i % up.length], 64 + 20 * e);
    }
    // fx
    if (o && o.dropIn === 1) add('fx', 0, 16, 60, 90);
    if (o && o.first && (sec === 'CHORUS' || sec === 'DROP')) add('fx', 0, 2, 36, 110);
    return { bar, section: sec, energy: e, notes };
  }
  /** A whole plan from the fallback band (the same shape as GET /api/jam/band/plan). Pure. */
  function fallbackPlan(from, count, o) {
    const bars = [];
    for (let b = from; b < from + count; b++) bars.push(fallbackBar(b, Object.assign({}, o, { first: o && o.firstBar === b, dropIn: o && o.dropIn ? o.dropIn - (b - from) : 0 })));
    const k = keyOf(o && o.key);
    return { on: true, style: (o && o.style) || 'HOUSE', key: { raw: '', root: k.root, minor: k.minor }, bpm: (o && o.bpm) || 124,
      clock: (o && o.clock) || { bar: from, beat: 0, at: 0 }, bars, source: 'phone' };
  }

  // ================= sounds (pure) =================
  const S = (name, kind, o) => Object.assign({ name, kind, o1: { w: 'saw', oct: 0, semi: 0, lvl: 0.8 }, o2: { w: 'saw', oct: 0, semi: 0, det: 7, lvl: 0.5 },
    fm: { ratio: 2, depth: 0 }, sub: 0, noise: 0, f: { type: 'lowpass', cut: 1800, q: 1, env: 1.5, key: 0.5, drive: 0 },
    a: { a: 0.005, d: 0.3, s: 0.7, r: 0.25 }, fe: { a: 0.002, d: 0.3, s: 0.2, r: 0.3 }, lfo: { rate: 4, cut: 0, pitch: 0 },
    dly: { mix: 0.08, fb: 0.3, beats: 0.75 }, rvb: 0.15, wide: 0.3, glide: 0, mono: false, vol: 0.7 }, o);
  /** The twelve starter sounds: our own settings, plain names. */
  const SOUNDS = [
    S('WARM BASS', 'bass', { o1: { w: 'saw', oct: -1, semi: 0, lvl: 0.7 }, o2: { w: 'square', oct: -1, semi: 0, det: 4, lvl: 0.4 }, sub: 0.5, f: { type: 'lowpass', cut: 380, q: 2, env: 2.2, key: 0.3, drive: 0.2 },
      a: { a: 0.003, d: 0.25, s: 0.6, r: 0.08 }, fe: { a: 0.001, d: 0.18, s: 0.1, r: 0.1 }, dly: { mix: 0, fb: 0, beats: 0.5 }, rvb: 0.02, wide: 0, mono: true, glide: 0.02, vol: 0.85 }),
    S('GLASS KEYS', 'keys', { o1: { w: 'fm', oct: 0, semi: 0, lvl: 0.7 }, fm: { ratio: 3.5, depth: 2.2 }, o2: { w: 'sine', oct: 1, semi: 0, det: 3, lvl: 0.25 }, f: { type: 'lowpass', cut: 4200, q: 0.7, env: 1, key: 0.6, drive: 0 },
      a: { a: 0.002, d: 0.9, s: 0.15, r: 0.6 }, fe: { a: 0.001, d: 0.5, s: 0.3, r: 0.4 }, dly: { mix: 0.18, fb: 0.35, beats: 0.75 }, rvb: 0.3, wide: 0.5, vol: 0.55 }),
    S('NIGHT PAD', 'pad', { o1: { w: 'saw', oct: 0, semi: 0, lvl: 0.55 }, o2: { w: 'saw', oct: 0, semi: 0, det: 14, lvl: 0.55 }, f: { type: 'lowpass', cut: 1100, q: 1.2, env: 0.6, key: 0.4, drive: 0 },
      a: { a: 0.6, d: 1.2, s: 0.8, r: 1.6 }, fe: { a: 0.8, d: 1.5, s: 0.5, r: 1.5 }, lfo: { rate: 0.25, cut: 0.25, pitch: 0 }, dly: { mix: 0.1, fb: 0.3, beats: 1.5 }, rvb: 0.55, wide: 0.8, vol: 0.45 }),
    S('ACID LINE', 'bass', { o1: { w: 'saw', oct: -1, semi: 0, lvl: 0.85 }, o2: { w: 'saw', oct: -1, semi: 0, det: 0, lvl: 0 }, f: { type: 'lowpass', cut: 420, q: 11, env: 3.4, key: 0.5, drive: 0.45 },
      a: { a: 0.002, d: 0.2, s: 0.7, r: 0.06 }, fe: { a: 0.001, d: 0.16, s: 0.05, r: 0.1 }, dly: { mix: 0.12, fb: 0.35, beats: 0.75 }, rvb: 0.05, wide: 0.1, mono: true, glide: 0.05, vol: 0.6 }),
    S('PLUCK', 'keys', { o1: { w: 'square', oct: 0, semi: 0, lvl: 0.6 }, o2: { w: 'saw', oct: 1, semi: 0, det: 6, lvl: 0.3 }, f: { type: 'lowpass', cut: 700, q: 3, env: 3, key: 0.6, drive: 0.05 },
      a: { a: 0.001, d: 0.22, s: 0, r: 0.15 }, fe: { a: 0.001, d: 0.12, s: 0, r: 0.1 }, dly: { mix: 0.22, fb: 0.4, beats: 0.75 }, rvb: 0.2, wide: 0.5, vol: 0.6 }),
    S('CHOIR-ISH', 'pad', { o1: { w: 'saw', oct: 0, semi: 0, lvl: 0.5 }, o2: { w: 'square', oct: 0, semi: 0, det: 9, lvl: 0.35 }, noise: 0.05, f: { type: 'bandpass', cut: 1300, q: 2.2, env: 0.3, key: 0.7, drive: 0 },
      a: { a: 0.35, d: 0.8, s: 0.85, r: 1.1 }, fe: { a: 0.4, d: 1, s: 0.6, r: 1 }, lfo: { rate: 5, cut: 0, pitch: 0.06 }, dly: { mix: 0.05, fb: 0.2, beats: 1 }, rvb: 0.6, wide: 0.7, vol: 0.55 }),
    S('BELL', 'keys', { o1: { w: 'fm', oct: 1, semi: 0, lvl: 0.6 }, fm: { ratio: 1.41, depth: 3.5 }, o2: { w: 'sine', oct: 2, semi: 0, det: 0, lvl: 0.15 }, f: { type: 'lowpass', cut: 6000, q: 0.5, env: 0, key: 0.5, drive: 0 },
      a: { a: 0.001, d: 1.6, s: 0, r: 1.4 }, dly: { mix: 0.2, fb: 0.4, beats: 1.5 }, rvb: 0.45, wide: 0.6, vol: 0.45 }),
    S('SUB', 'bass', { o1: { w: 'sine', oct: -1, semi: 0, lvl: 0.95 }, o2: { w: 'sine', oct: 0, semi: 0, det: 0, lvl: 0.08 }, sub: 0.2, f: { type: 'lowpass', cut: 240, q: 0.7, env: 0.3, key: 0, drive: 0.1 },
      a: { a: 0.005, d: 0.4, s: 0.9, r: 0.1 }, dly: { mix: 0, fb: 0, beats: 0.5 }, rvb: 0, wide: 0, mono: true, vol: 0.9 }),
    S('HOOVER-ISH', 'lead', { o1: { w: 'saw', oct: 0, semi: 0, lvl: 0.6 }, o2: { w: 'saw', oct: -1, semi: 0, det: 22, lvl: 0.6 }, f: { type: 'lowpass', cut: 1600, q: 1.5, env: 1.2, key: 0.4, drive: 0.3 },
      a: { a: 0.02, d: 0.5, s: 0.8, r: 0.4 }, fe: { a: 0.05, d: 0.6, s: 0.4, r: 0.4 }, lfo: { rate: 6, cut: 0, pitch: 0.1 }, dly: { mix: 0.08, fb: 0.25, beats: 0.75 }, rvb: 0.25, wide: 0.9, glide: 0.08, vol: 0.45 }),
    S('RAVE STAB', 'keys', { o1: { w: 'saw', oct: 0, semi: 0, lvl: 0.6 }, o2: { w: 'square', oct: 0, semi: 12, det: 10, lvl: 0.45 }, f: { type: 'lowpass', cut: 1400, q: 4, env: 2.5, key: 0.5, drive: 0.35 },
      a: { a: 0.001, d: 0.28, s: 0.1, r: 0.18 }, fe: { a: 0.001, d: 0.2, s: 0.1, r: 0.15 }, dly: { mix: 0.15, fb: 0.35, beats: 0.75 }, rvb: 0.3, wide: 0.6, vol: 0.5 }),
    S('SOFT LEAD', 'lead', { o1: { w: 'square', oct: 0, semi: 0, lvl: 0.45 }, o2: { w: 'sine', oct: 1, semi: 0, det: 4, lvl: 0.3 }, f: { type: 'lowpass', cut: 2200, q: 1, env: 0.8, key: 0.5, drive: 0 },
      a: { a: 0.03, d: 0.4, s: 0.7, r: 0.35 }, fe: { a: 0.05, d: 0.4, s: 0.5, r: 0.3 }, lfo: { rate: 5, cut: 0, pitch: 0.05 }, dly: { mix: 0.2, fb: 0.35, beats: 0.75 }, rvb: 0.3, wide: 0.3, glide: 0.04, mono: true, vol: 0.55 }),
    S('NOISE SWEEP', 'fx', { o1: { w: 'saw', oct: 0, semi: 0, lvl: 0.1 }, o2: { w: 'saw', oct: 0, semi: 0, det: 0, lvl: 0 }, noise: 0.8, f: { type: 'bandpass', cut: 800, q: 3, env: 2.5, key: 0, drive: 0 },
      a: { a: 0.4, d: 1, s: 0.6, r: 0.8 }, fe: { a: 1.5, d: 1, s: 0.8, r: 1 }, lfo: { rate: 0.5, cut: 0.3, pitch: 0 }, dly: { mix: 0.15, fb: 0.4, beats: 1 }, rvb: 0.5, wide: 0.9, vol: 0.4 }),
  ];
  const sound = name => SOUNDS.find(s => s.name === name) || SOUNDS[0];
  /** The six big moves + MACRO 1-4, in words, for the page. */
  const KNOBS = [['bright', 'BRIGHT'], ['dirt', 'DIRT'], ['space', 'SPACE'], ['move', 'MOVE'], ['punch', 'PUNCH'], ['wide', 'WIDE'], ['m1', 'MACRO 1'], ['m2', 'MACRO 2'], ['m3', 'MACRO 3'], ['m4', 'MACRO 4']];
  const KNOB_HELP = { bright: 'BRIGHT: opens the filter.', dirt: 'DIRT: drive and grit.', space: 'SPACE: reverb and echoes.', move: 'MOVE: a wobble on the filter.',
    punch: 'PUNCH: snappier notes.', wide: 'WIDE: spread left and right.', m1: 'MACRO 1: the filter rings (resonance).', m2: 'MACRO 2: softer starts, longer tails.',
    m3: 'MACRO 3: more echo repeats.', m4: 'MACRO 4: a bell-like edge (FM).' };
  const DEF_KNOBS = { bright: 64, dirt: 0, space: 32, move: 0, punch: 64, wide: 32, m1: 0, m2: 0, m3: 0, m4: 0 };
  /** Caps that keep it pleasant whatever the knobs say: resonance, drive, echo repeats, reverb, level. */
  const CAP = { q: 14, drive: 0.7, fb: 0.6, rvb: 0.7, dlyMix: 0.4, vol: 1 };
  const k01 = (m, k) => Math.max(0, Math.min(127, Number(m && m[k] != null ? m[k] : DEF_KNOBS[k]))) / 127;
  /**
   * A sound with the knobs on it (BRIGHT DIRT SPACE MOVE PUNCH WIDE + MACRO 1-4; 64 = the sound as it is for BRIGHT /
   * PUNCH, 0 = as it is for the rest). Always inside CAP. Pure.
   */
  function voiceParams(base, knobs) {
    const p = JSON.parse(JSON.stringify(base));
    const mid = 64 / 127, low = 32 / 127; // the knobs at rest (DEF_KNOBS) = the sound as it is
    const b = k01(knobs, 'bright') - mid, d = k01(knobs, 'dirt'), sp = k01(knobs, 'space') - low, mv = k01(knobs, 'move');
    const pu = k01(knobs, 'punch') - mid, w = k01(knobs, 'wide') - low, m1 = k01(knobs, 'm1'), m2 = k01(knobs, 'm2'), m3 = k01(knobs, 'm3'), m4 = k01(knobs, 'm4');
    p.f.cut = Math.max(60, Math.min(16000, p.f.cut * Math.pow(2, b * 4)));
    p.f.env = Math.max(0, p.f.env + b * 1.2);
    p.f.drive = Math.min(CAP.drive, p.f.drive + d * 0.6);
    p.f.q = Math.min(CAP.q, p.f.q + d * 2 + m1 * 10);
    p.rvb = Math.max(0, Math.min(CAP.rvb, p.rvb + sp * 0.6));
    p.dly.mix = Math.max(0, Math.min(CAP.dlyMix, p.dly.mix + sp * 0.3));
    p.dly.fb = Math.min(CAP.fb, p.dly.fb + m3 * 0.35);
    p.lfo.cut = Math.min(1, p.lfo.cut + mv * 0.8);
    p.lfo.rate = p.lfo.rate * (1 + mv * 2);
    p.a.a = Math.max(0.001, p.a.a * Math.pow(2, -pu * 4) + m2 * 0.4);
    p.a.d = Math.max(0.03, p.a.d * Math.pow(2, -pu * 1.5));
    p.a.r = p.a.r + m2 * 0.8;
    p.fe.d = Math.max(0.03, p.fe.d * Math.pow(2, -pu * 1.5));
    p.wide = Math.max(0, Math.min(1, p.wide + w * 0.9));
    p.o2.det = p.o2.det + w * 12;
    if (m4 > 0) { p.fm.depth = p.fm.depth + m4 * 4; if (p.o1.w !== 'fm' && m4 > 0.5) p.o1.w = 'fm'; }
    p.vol = Math.min(CAP.vol, p.vol);
    return p;
  }
  /**
   * A SOUND page sound for the FM-1 (its values by setting id, 0-127) on GHOST SYNTH: cutoff, ring, drive, the
   * envelopes, reverb, echoes, chorus, the sub, glide, LFO. A best match, not a copy of the synth: knobs that mean
   * the same here move the same way. Pure.
   */
  function fromFm1(values, base) {
    const v = values || {}, p = JSON.parse(JSON.stringify(base || sound('PLUCK')));
    const n = (k, d) => (v[k] == null ? d : Math.max(0, Math.min(127, Number(v[k]) || 0))) / 127;
    const sec = x => 0.001 + Math.pow(x, 2.2) * 4;
    p.f.cut = 80 * Math.pow(2, n('cutoff', 100) * 7.5);
    p.f.q = Math.min(CAP.q, 0.7 + n('res', 20) * 14);
    p.f.drive = Math.min(CAP.drive, n('drive', 0) * 0.6 + n('dist', 0) * 0.3);
    p.f.env = n('env2cut', 0) * 4;
    p.a = { a: sec(n('att', 0)), d: sec(n('dec', 64)), s: n('sus', 100), r: sec(n('rel', 20)) };
    p.fe = { a: sec(n('att2', 0)), d: sec(n('dec2', 64)), s: n('sus2', 64), r: sec(n('rel2', 20)) };
    p.rvb = Math.min(CAP.rvb, n('rvb', 0) * 0.9);
    p.dly.mix = Math.min(CAP.dlyMix, n('dly', 0) * 0.6);
    p.dly.fb = Math.min(CAP.fb, n('dlyFb', 40) * 0.7);
    p.sub = n('sub', 0);
    p.noise = n('noise', 0) * 0.5;
    p.o2.det = n('detA', 0) * 30 + n('chorus', 0) * 10;
    p.o2.lvl = Math.max(n('levB', 0), n('chorus', 0) * 0.5);
    p.wide = Math.min(1, n('chorus', 0) + n('hyper', 0) * 0.5 + n('detA', 0) * 0.3);
    p.glide = n('glide', 0) * 0.3;
    p.lfo.rate = 0.2 + n('lfo1', 40) * 8;
    p.vol = Math.min(CAP.vol, 0.3 + n('level', 100) * 0.5);
    return p;
  }

  // ================= voices (pure) =================
  /** A voice to free when full: one already let go (oldest first), else the oldest. Null = room for one more. Pure. */
  function pickVoice(voices, max, now) {
    const live = voices.filter(v => v.end > now);
    if (live.length < max) return null;
    const gone = live.filter(v => v.off <= now).sort((a, b) => a.off - b.off);
    return gone[0] || live.slice().sort((a, b) => a.start - b.start)[0];
  }
  /** How many voices this phone gets: fewer on a small, old phone; fewer again after late ticks. Pure. */
  function voiceCap(cores, late) { const base = !cores ? 12 : cores <= 2 ? 6 : cores <= 4 ? 10 : 16; return Math.max(4, base - 2 * (late || 0)); }

  // ================= TRY THIS (pure) =================
  /** One gentle line at a time, in this order; each is gone for good once done. */
  const TIPS = [
    { id: 'play', words: 'TAP THE BAND TO PLAY ALONG', target: 'j3Play' },
    { id: 'mute', words: 'TAP BASS TO MUTE IT, TAP AGAIN TO BRING IT BACK', target: 'j3Part-bass' },
    { id: 'knob', words: 'TURN BRIGHT', target: 'j3Knob-bright' },
    { id: 'take', words: 'TAP TAKE OVER, THEN BASS, AND PLAY ANY PAD', target: 'j3Take' },
    { id: 'sound', words: 'TRY ANOTHER SOUND', target: 'j3Sound' },
    { id: 'scene', words: 'TAP SCENE B: IT CHANGES ON THE NEXT BAR', target: 'j3Scene-1' },
    { id: 'drop', words: 'HOLD DROP THROUGH THE BUILD, LET GO ON THE DROP', target: 'j3Drop' },
    { id: 'tap', words: 'SOUNDS LATE? TAP 4 TIMES ON THE KICK', target: 'j3Tap' },
  ];
  function tipState(done) { return { done: new Set(done || []), shown: null, lastNew: 0 }; }
  /** Quiet around a drop: the 8 bars before one (DROP IN 1-8) and the 8 bars after it (32 beats). Pure. */
  function nearDrop(dropIn, lastDropBeat, beatNow) {
    if (dropIn && dropIn >= 1 && dropIn <= 8) return true;
    return lastDropBeat != null && beatNow != null && beatNow >= lastDropBeat && beatNow - lastDropBeat < 32;
  }
  /**
   * The tip to show now, or null. Never more than one; nothing with I KNOW THIS on, near a drop, or until 30 s
   * after the last new thing; a shown tip stays until it's done. c: {iknow, quiet, can(id)}. Pure.
   */
  function tipNow(st, now, c) {
    if (c && (c.iknow || c.quiet)) return null;
    if (st.shown && !st.done.has(st.shown)) return TIPS.find(t => t.id === st.shown) || null;
    st.shown = null;
    if (now - st.lastNew < 30000) return null;
    const t = TIPS.find(x => !st.done.has(x.id) && (!c || !c.can || c.can(x.id)));
    if (t) st.shown = t.id;
    return t || null;
  }
  /** Something done: that tip is gone for good, and the 30 s start again. Pure. */
  function tipDone(st, id, now) { st.done.add(id); if (st.shown === id) st.shown = null; st.lastNew = now; }

  // ================= scenes (pure) =================
  /** Four scenes, each a sound per part and which parts play. Changes land on the next bar. */
  const SCENES = [
    { name: 'A', words: 'WARM', sounds: { bass: 'WARM BASS', chords: 'NIGHT PAD', arp: 'PLUCK' }, parts: { bass: true, chords: true, arp: true, drums: true, fx: true }, knobs: { bright: 64, space: 32 } },
    { name: 'B', words: 'ACID', sounds: { bass: 'ACID LINE', chords: 'RAVE STAB', arp: 'PLUCK' }, parts: { bass: true, chords: true, arp: false, drums: true, fx: true }, knobs: { bright: 70, dirt: 40, space: 24 } },
    { name: 'C', words: 'FLOAT', sounds: { bass: 'SUB', chords: 'CHOIR-ISH', arp: 'BELL' }, parts: { bass: true, chords: true, arp: true, drums: false, fx: true }, knobs: { bright: 50, space: 90, wide: 90 } },
    { name: 'D', words: 'PEAK', sounds: { bass: 'WARM BASS', chords: 'HOOVER-ISH', arp: 'GLASS KEYS' }, parts: { bass: true, chords: true, arp: true, drums: true, fx: true }, knobs: { bright: 90, punch: 100, dirt: 20 } },
  ];

  // ================= the drop moment (pure) =================
  /** Let go of DROP: the next 1 (whole bar) after box ms `now`, never sooner than 1/16 away. Pure. */
  function dropLanding(a, now) { const b = beatAt(a, now) + 0.25; return Math.ceil(b / 4 - 1e-9) * 4; }

  const PURE = { BUS_LEVEL, MAJOR, MINOR, PARTS, PART_WORDS, DRUM_NOTES, PAD_DRUMS, inKey, keyOf, triad, mtof, clockSample, bestOffset, beatAt, msOfBeat, audioTimeFor,
    resync, notesIn, makeScheduler, calibrate, parsePlan, planAnchor, fallbackBar, fallbackPlan, STYLES, SOUNDS, sound, KNOBS, KNOB_HELP, DEF_KNOBS, CAP,
    voiceParams, fromFm1, pickVoice, voiceCap, TIPS, tipState, nearDrop, tipNow, tipDone, SCENES, dropLanding, hash };
  const AC = typeof window !== 'undefined' ? (window.AudioContext || window.webkitAudioContext) : null;
  if (!AC) return Object.assign({ create() { return null; } }, PURE);

  // ================= the engine (browser only) =================
  /** The engine: one per page, made on the first tap. o: {cores, cap (0-1 LEVEL CAP)} */
  function create(o) {
    o = o || {};
    let ctx = o.ctx || null; // #324 tests hand in an OfflineAudioContext
    if (!ctx) { try { ctx = new AC({ latencyHint: 'interactive' }); } catch (e) { try { ctx = new AC(); } catch (x) { return null; } } }
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {} // iOS: play with the silent switch on
    // #324 gain staging (Jan 1's phone recording peaked past full scale with the band on): less into the bus, a faster
    // limiter, a trim that takes back the compressor's own make-up gain, then a ceiling no sample can pass (below 0.9)
    const master = ctx.createGain(), limiter = ctx.createDynamicsCompressor(), cap = ctx.createGain(), trim = ctx.createGain(), ceiling = ctx.createWaveShaper();
    limiter.threshold.value = -8; limiter.knee.value = 0; limiter.ratio.value = 20; limiter.attack.value = 0.001; limiter.release.value = 0.12;
    master.gain.value = 0.8; trim.gain.value = 0.95;
    ceiling.curve = ceilingCurve(); try { ceiling.oversample = '2x'; } catch (e) {}
    let capV = o.cap == null ? 0.8 : o.cap, level = 0.8;
    cap.gain.value = Math.min(level, capV);
    // the FX pad's sweep: a filter on everything, open as it comes
    const sweep = ctx.createBiquadFilter(); sweep.type = 'lowpass'; sweep.frequency.value = 20000; sweep.Q.value = 0.7;
    master.connect(sweep); sweep.connect(limiter); limiter.connect(trim); trim.connect(cap); cap.connect(ceiling); ceiling.connect(ctx.destination);
    // sends: an echo and a room made here (no samples)
    const dly = ctx.createDelay(2), dlyFb = ctx.createGain(), dlyTone = ctx.createBiquadFilter(), dlyIn = ctx.createGain();
    dlyTone.type = 'lowpass'; dlyTone.frequency.value = 3200; dlyFb.gain.value = 0.35; dly.delayTime.value = 0.36;
    dlyIn.connect(dly); dly.connect(dlyTone); dlyTone.connect(dlyFb); dlyFb.connect(dly); dlyTone.connect(master);
    const rvb = ctx.createConvolver(), rvbIn = ctx.createGain();
    rvb.buffer = impulse(ctx, 2.4, 2.6);
    rvbIn.connect(rvb); rvb.connect(master);
    let light = false; // LIGHT MODE on a struggling phone: no reverb
    const noiseBuf = (() => { const b = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; })();
    const shapes = new Map();
    const shape = amt => {
      const k = Math.round(amt * 20) / 20;
      if (!shapes.has(k)) { const n = 1024, c = new Float32Array(n), g = 1 + k * 30; for (let i = 0; i < n; i++) { const x = i * 2 / n - 1; c[i] = Math.tanh(g * x) / Math.tanh(g); } shapes.set(k, c); }
      return shapes.get(k);
    };
    // parts: a bus each (mute / solo / level), with their sends
    const bus = {};
    ['bass', 'chords', 'arp', 'drums', 'fx', 'pads', 'beat'].forEach(p => { // #324 beat = the DRUM MACHINE
      const g = ctx.createGain(), dS = ctx.createGain(), rS = ctx.createGain();
      g.connect(master); g.connect(dS); g.connect(rS); dS.connect(dlyIn); rS.connect(rvbIn);
      dS.gain.value = 0; rS.gain.value = p === 'drums' ? 0.04 : 0.12;
      bus[p] = { g, dS, rS, level: BUS_LEVEL[p], mute: false, solo: false, p: null };
      g.gain.value = bus[p].level;
    });
    function mixNow() {
      const anySolo = Object.values(bus).some(b => b.solo);
      Object.values(bus).forEach(b => { const on = !b.mute && (!anySolo || b.solo); b.g.gain.setTargetAtTime(on ? b.level : 0, ctx.currentTime, 0.02); });
    }
    let voices = [], late = 0, maxV = voiceCap(o.cores, 0), lateAt = [];
    function steal(now) {
      const v = pickVoice(voices, maxV, now);
      if (v) v.kill(now);
    }
    /** One synth note on part p's bus at audio time t for dur s. */
    function note(part, p, n, vel, t, dur) {
      const b = bus[part] || bus.pads;
      const now = ctx.currentTime;
      t = Math.max(t, now);
      if (p.mono) voices.filter(v => v.part === part && v.end > t).forEach(v => v.kill(t));
      steal(now);
      const f = mtof(n), vv = Math.max(0.05, Math.min(1, vel / 127));
      const out = ctx.createGain(), filt = ctx.createBiquadFilter(), pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
      filt.type = p.f.type; filt.Q.value = p.f.q;
      const srcs = [];
      const osc = (w, freq, det, lvl, dest) => {
        if (lvl <= 0.001) return null;
        const g = ctx.createGain(); g.gain.value = lvl;
        if (w === 'fm') {
          const car = ctx.createOscillator(), mod = ctx.createOscillator(), mg = ctx.createGain();
          car.type = 'sine'; mod.type = 'sine'; car.frequency.value = freq; mod.frequency.value = freq * p.fm.ratio;
          mg.gain.setValueAtTime(freq * p.fm.depth * (0.5 + vv), t);
          mg.gain.setTargetAtTime(freq * p.fm.depth * 0.3, t + 0.01, Math.max(0.05, p.a.d / 2));
          mod.connect(mg); mg.connect(car.frequency); car.connect(g); srcs.push(car, mod);
          if (det) car.detune.value = det;
          if (p.glide && lastNote[part]) { car.frequency.setValueAtTime(mtof(lastNote[part]) * freq / f, t); car.frequency.exponentialRampToValueAtTime(freq, t + p.glide); }
        } else {
          const x = ctx.createOscillator(); x.type = w === 'saw' ? 'sawtooth' : w; x.frequency.value = freq; if (det) x.detune.value = det;
          if (p.glide && lastNote[part]) { x.frequency.setValueAtTime(mtof(lastNote[part]) * freq / f, t); x.frequency.exponentialRampToValueAtTime(freq, t + p.glide); }
          x.connect(g); srcs.push(x);
        }
        g.connect(dest);
        return g;
      };
      const pre = ctx.createGain();
      osc(p.o1.w, f * Math.pow(2, p.o1.oct + p.o1.semi / 12), 0, p.o1.lvl, pre);
      osc(p.o2.w, f * Math.pow(2, p.o2.oct + p.o2.semi / 12), p.o2.det, p.o2.lvl, pre);
      if (p.sub > 0.01) osc('sine', f / 2 * Math.pow(2, Math.min(0, p.o1.oct)), 0, p.sub, pre);
      if (p.noise > 0.01) { const ns = ctx.createBufferSource(), ng = ctx.createGain(); ns.buffer = noiseBuf; ns.loop = true; ng.gain.value = p.noise; ns.connect(ng); ng.connect(pre); srcs.push(ns); }
      let chain = pre;
      if (p.f.drive > 0.02) { const ws = ctx.createWaveShaper(); ws.curve = shape(p.f.drive); chain.connect(ws); chain = ws; }
      chain.connect(filt);
      // the filter: key tracked, its own envelope
      const base = Math.max(40, Math.min(18000, p.f.cut * Math.pow(2, p.f.key * (n - 60) / 12)));
      const peak = Math.max(40, Math.min(18000, base * Math.pow(2, p.f.env * vv)));
      const fe = p.fe || { a: 0.002, d: 0.3, s: 0.2, r: 0.3 };
      filt.frequency.setValueAtTime(base, t);
      filt.frequency.linearRampToValueAtTime(peak, t + fe.a);
      filt.frequency.setTargetAtTime(base + (peak - base) * fe.s, t + fe.a, Math.max(0.01, fe.d / 3));
      filt.frequency.setTargetAtTime(base, t + dur, Math.max(0.01, fe.r / 3));
      // LFO on the filter / pitch
      if (p.lfo.cut > 0.01 || p.lfo.pitch > 0.001) {
        const l = ctx.createOscillator(); l.frequency.value = p.lfo.rate;
        if (p.lfo.cut > 0.01) { const lg = ctx.createGain(); lg.gain.value = base * p.lfo.cut; l.connect(lg); lg.connect(filt.frequency); }
        if (p.lfo.pitch > 0.001) srcs.forEach(s => { if (s.detune) { const pg = ctx.createGain(); pg.gain.value = p.lfo.pitch * 100; l.connect(pg); pg.connect(s.detune); } });
        srcs.push(l);
      }
      // the amp envelope
      const a = p.a, peakG = vv * p.vol * 0.5;
      out.gain.setValueAtTime(0, t);
      out.gain.linearRampToValueAtTime(peakG, t + a.a);
      out.gain.setTargetAtTime(peakG * a.s, t + a.a, Math.max(0.01, a.d / 3));
      const off = t + Math.max(dur, a.a + 0.01);
      out.gain.cancelAndHoldAtTime ? out.gain.cancelAndHoldAtTime(off) : out.gain.setValueAtTime(peakG * Math.max(a.s, 0.0001), off);
      out.gain.setTargetAtTime(0, off, Math.max(0.01, a.r / 3));
      const end = off + a.r * 1.6 + 0.05;
      filt.connect(out);
      if (pan) { pan.pan.value = p.wide * (voices.length % 2 ? 0.5 : -0.5) * (0.4 + 0.6 * Math.random()); out.connect(pan); pan.connect(b.g); } else out.connect(b.g);
      srcs.forEach(s => { s.start(t); s.stop(end); });
      const v = { part, start: t, off, end,
        /** Let go now (a held pad): the sound's own release, not a cut. */
        release(at) { at = Math.max(at, t + a.a, ctx.currentTime); try { out.gain.cancelScheduledValues(at); out.gain.setTargetAtTime(0, at, Math.max(0.01, a.r / 3)); srcs.forEach(s => s.stop(at + a.r * 1.6 + 0.05)); filt.frequency.cancelScheduledValues(at); } catch (e) {} v.off = at; v.end = at + a.r * 1.6 + 0.05; },
        kill(at) { at = Math.max(at, ctx.currentTime); try { out.gain.cancelScheduledValues(at); out.gain.setTargetAtTime(0, at, 0.008); srcs.forEach(s => s.stop(at + 0.05)); } catch (e) {} v.end = at + 0.05; v.off = Math.min(v.off, at); } };
      voices.push(v);
      if (srcs[0]) srcs[0].onended = () => { voices = voices.filter(x => x !== v); };
      lastNote[part] = n;
      // the sends follow the part's sound
      b.dS.gain.setTargetAtTime(p.dly.mix, now, 0.05); b.rS.gain.setTargetAtTime(light ? 0 : p.rvb, now, 0.05);
      return v;
    }
    const lastNote = {};
    /** A drum hit by synthesis at audio time t. */
    function drum(kind, vel, t, part) {
      const b = bus[part || 'drums'], now = ctx.currentTime, g = Math.max(0.05, Math.min(1, vel / 127));
      t = Math.max(t, now);
      const env = (node, peak, decay) => { const e = ctx.createGain(); e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(peak * g, t + 0.002); e.gain.exponentialRampToValueAtTime(0.0008, t + decay); node.connect(e); e.connect(b.g); return e; };
      const noise = (type, f, q, peak, decay) => { const s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(); s.buffer = noiseBuf; fl.type = type; fl.frequency.value = f; fl.Q.value = q; s.connect(fl); const e = env(fl, peak, decay); s.start(t, Math.random() * 0.5); s.stop(t + decay + 0.02); return e; };
      const tone = (type, f0, f1, peak, decay, sweep) => { const x = ctx.createOscillator(); x.type = type; x.frequency.setValueAtTime(f0, t); if (f1) x.frequency.exponentialRampToValueAtTime(f1, t + sweep); env(x, peak, decay); x.start(t); x.stop(t + decay + 0.02); return x; };
      switch (kind) {
        case 'kick': tone('sine', 150, 45, 1, 0.42, 0.09); tone('triangle', 900, 120, 0.25, 0.02, 0.02); break;
        case 'snare': noise('highpass', 1800, 0.7, 0.55, 0.18); tone('triangle', 220, 160, 0.4, 0.09, 0.05); break;
        case 'clap': [0, 0.011, 0.022].forEach(d => { const s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), e = ctx.createGain(); s.buffer = noiseBuf; fl.type = 'bandpass'; fl.frequency.value = 1300; fl.Q.value = 1.2; e.gain.setValueAtTime(0, t + d); e.gain.linearRampToValueAtTime(0.6 * g, t + d + 0.001); e.gain.exponentialRampToValueAtTime(0.001, t + d + (d > 0.02 ? 0.2 : 0.012)); s.connect(fl); fl.connect(e); e.connect(b.g); s.start(t + d); s.stop(t + d + 0.25); }); break;
        case 'chat': // a closed hat chokes an open one still ringing
          if (lastOpen && lastOpen.end > t && lastOpen.start < t) { try { lastOpen.e.gain.cancelScheduledValues(t); lastOpen.e.gain.setTargetAtTime(0, t, 0.006); } catch (e) {} }
          noise('highpass', 8000, 0.8, 0.32, 0.045); break;
        case 'ohat': lastOpen = { start: t, end: t + 0.32, e: noise('highpass', 7000, 0.8, 0.28, 0.32) }; break;
        case 'crash': noise('highpass', 4500, 0.5, 0.35, 1.6); noise('bandpass', 9000, 1, 0.15, 0.8); break;
        case 'rim': tone('square', 1700, 0, 0.18, 0.025); noise('bandpass', 2500, 4, 0.2, 0.02); break;
        case 'perc': tone('square', 540, 0, 0.15, 0.12); tone('square', 800, 0, 0.12, 0.1); break;
        case 'tom': tone('sine', 200, 90, 0.7, 0.3, 0.2); break;
        case 'impact': tone('sine', 90, 30, 1, 1.4, 1); noise('lowpass', 900, 0.7, 0.5, 1.2); break;
        default: break;
      }
    }
    let lastOpen = null;
    /** A riser over dur s from audio time t: filtered noise climbing, with a pitch going up. */
    function riser(t, dur, vel) {
      const b = bus.fx, g = Math.max(0.1, Math.min(1, vel / 127)) * 0.35;
      const s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), e = ctx.createGain(), x = ctx.createOscillator(), xg = ctx.createGain();
      s.buffer = noiseBuf; s.loop = true; fl.type = 'bandpass'; fl.Q.value = 4;
      fl.frequency.setValueAtTime(300, t); fl.frequency.exponentialRampToValueAtTime(9000, t + dur);
      e.gain.setValueAtTime(0.0001, t); e.gain.exponentialRampToValueAtTime(g, t + dur); e.gain.setTargetAtTime(0, t + dur, 0.02);
      x.type = 'sawtooth'; x.frequency.setValueAtTime(110, t); x.frequency.exponentialRampToValueAtTime(880, t + dur); xg.gain.value = 0.08;
      s.connect(fl); x.connect(xg); xg.connect(fl); fl.connect(e); e.connect(b.g);
      s.start(t); x.start(t); s.stop(t + dur + 0.2); x.stop(t + dur + 0.2);
      const r = { end: t + dur + 0.2, stop(at) { at = Math.max(at, ctx.currentTime); try { e.gain.cancelScheduledValues(at); e.gain.setTargetAtTime(0, at, 0.03); s.stop(at + 0.15); x.stop(at + 0.15); } catch (z) {} r.end = at; } };
      risers = risers.filter(z => z.end > ctx.currentTime).concat(r);
      return r;
    }
    let risers = [];
    // the clock: box ms to this phone's audio time
    const clk = { offset: 0, ctxMinusPerf: null, delay: 0, samples: [] };
    const timeOrigin = (typeof performance !== 'undefined' && performance.timeOrigin) || (Date.now() - (typeof performance !== 'undefined' ? performance.now() : 0));
    function measureCtx() {
      let v = null;
      try { const ts = ctx.getOutputTimestamp && ctx.getOutputTimestamp(); if (ts && ts.performanceTime > 0 && ts.contextTime > 0) v = ts.contextTime * 1000 - ts.performanceTime; } catch (e) {}
      if (v == null) v = ctx.currentTime * 1000 - performance.now() - 1000 * (ctx.outputLatency || ctx.baseLatency || 0);
      clk.ctxMinusPerf = clk.ctxMinusPerf == null ? v : clk.ctxMinusPerf + (v - clk.ctxMinusPerf) * 0.1; // smoothed: the timestamp jitters
    }
    const boxNowFn = () => timeOrigin + performance.now() + clk.offset;
    const toAudio = boxMs => audioTimeFor(boxMs, { offset: clk.offset, timeOrigin, ctxMinusPerf: clk.ctxMinusPerf == null ? 0 : clk.ctxMinusPerf, delay: clk.delay });
    function unlock() {
      try { if (ctx.state !== 'running') ctx.resume(); const s = ctx.createBufferSource(); s.buffer = ctx.createBuffer(1, 1, 22050); s.connect(ctx.destination); s.start(0); } catch (e) {}
    }
    /** A late tick (the phone is struggling): fewer voices, then LIGHT MODE (no reverb). */
    function lateTick(ms) {
      const now = performance.now();
      lateAt = lateAt.filter(x => now - x < 3000); lateAt.push(now);
      if (lateAt.length >= 3) { lateAt = []; late = Math.min(6, late + 1); maxV = voiceCap(o.cores, late); if (late >= 3 && !light) { light = true; Object.values(bus).forEach(b => b.rS.gain.setTargetAtTime(0, ctx.currentTime, 0.1)); } }
    }
    return {
      ctx, bus, clk, unlock, note, drum, riser, toAudio, boxNow: boxNowFn, measureCtx, lateTick, mixNow,
      get light() { return light; }, get maxVoices() { return maxV; }, get voices() { return voices.filter(v => v.end > ctx.currentTime).length; },
      setDelayBeats(beats, bpm) { if (bpm > 0) dly.delayTime.setTargetAtTime(Math.min(1.9, beats * 60 / bpm), ctx.currentTime, 0.05); },
      setEcho(fb) { dlyFb.gain.setTargetAtTime(Math.min(CAP.fb, fb), ctx.currentTime, 0.05); },
      setLevel(l, c) { if (l != null) level = l; if (c != null) capV = c; cap.gain.setTargetAtTime(Math.min(level, capV), ctx.currentTime, 0.03); },
      /** The FX pad: x 0 = darker, 1 = open; y = more room. null = back to how it was. */
      setSweep(x, y) {
        const t = ctx.currentTime;
        if (x == null) { sweep.frequency.setTargetAtTime(20000, t, 0.08); bus.pads.rS.gain.setTargetAtTime(0.12, t, 0.1); return; }
        sweep.frequency.setTargetAtTime(150 * Math.pow(2, x * 7), t, 0.03); bus.pads.rS.gain.setTargetAtTime(0.1 + y * 0.5, t, 0.05);
      },
      /** Every note off now (pause, PANIC, JAM off). */
      hush() { const now = ctx.currentTime; voices.forEach(v => v.kill(now)); voices = []; risers.forEach(r => r.stop(now)); risers = []; },
    };
  }
  /** #324 The ceiling: straight through up to 0.6, then bending softly; no output ever reaches 0.9 (no digital clip). */
  function ceilingCurve() {
    const n = 2049, c = new Float32Array(n);
    for (let i = 0; i < n; i++) { const x = i * 2 / (n - 1) - 1, a = Math.abs(x); c[i] = Math.sign(x) * (a <= 0.6 ? a : 0.6 + 0.35 * Math.tanh((a - 0.6) / 0.35)); }
    return c;
  }
  /** A room made here: stereo noise fading out (no samples). */
  function impulse(ctx, secs, decay) {
    const n = Math.floor(ctx.sampleRate * secs), b = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, decay); }
    return b;
  }
  return Object.assign({ create }, PURE);
})();
if (typeof module !== 'undefined') module.exports = GhostSynth;
