'use strict';
/*
 * LIVE GRADIENT (DECISIONS #181): the one theme that moves. A slow, dark field of colour behind the dashboard.
 *
 *   colour   the on-air track's own waveform colours around the playhead, and its key (a place on the Camelot
 *            wheel = a hue). No waveform and no key: a hue that drifts with the bars.
 *   motion   three soft lights on slow orbits. One orbit takes 8 bars of the master deck (the beat packets the page
 *            already gets); with the decks silent, the beat BY EAR; with nothing at all it barely drifts.
 *   breath   it swells through each phrase, sits low in a breakdown (rekordbox phrases: INTRO / DOWN / OUTRO) and
 *            when nothing plays.
 *
 * Promises, each kept in step() / paint() and checked by themes.test.js:
 *   - READABLE: no point of the field is ever brighter than its cap (relative luminance 0.06 at SOFT, the strength
 *     it shipped with; 0.075 MEDIUM, 0.095 BOLD: #185). White text on it is at least 9.5 to 1 (7.2 at BOLD), the
 *     theme's second text 4.5 to 1 or better at every strength: AA for body text at the brightest point.
 *   - NEVER A FLASH: everything that sets brightness is slew-limited (a full swing takes 2 s or more), and the whole
 *     field's range is under the 10 % of full white a change needs to count as a flash at all (WCAG 2.3.1).
 *   - CHEAP: one 32 x 18 canvas stretched by the browser, 10 frames a second at most, nothing while the tab is
 *     hidden, nothing at all unless this theme is on.
 *   - STILL where less motion is asked (prefers-reduced-motion): one frame, never redrawn.
 * Own file; if anything here fails the theme is plain black with brighter second text and the dashboard carries on.
 */
const LiveGradient = (() => {
  const W = 32, H = 18, FPS = 10;
  const LMAX = 0.06;            // SOFT: the brightest the field may ever be (relative luminance)
  const GAIN_PER_S = 0.5;       // brightness slew at SOFT: 0 → 1 takes 2 s
  /*
   * STRENGTH (DECISIONS #185), per phone: SOFT (as it shipped), MEDIUM, BOLD. A stronger field has a higher cap,
   * fuller colour and sits higher while music plays. The promises hold at every strength:
   *   - the cap is never over CAP_TOP (0.095, under the 10 % of full white a change needs to count as a flash);
   *   - white text on the brightest point: 9.5, 8.4 and 7.2 to 1; the second text is brighter at each step
   *     (`grey`, the same values as themes.css) so it stays 4.5 to 1 or better; at BOLD amber words get a dark
   *     label under them (themes.css), because amber on the brightest point would be 3.9 to 1;
   *   - light per second is the same at every strength: the slew is scaled down as the cap goes up, and a change
   *     of strength itself glides (CAP_PER_S), it never steps.
   */
  const LEVELS = {
    soft: { cap: LMAX, sat: 0, lift: 0, grey: '#b8b8b8' },
    medium: { cap: 0.075, sat: 0.08, lift: 0.07, grey: '#c2c2c2' },
    bold: { cap: 0.095, sat: 0.14, lift: 0.12, grey: '#d0d0d0' },
  };
  const CAP_TOP = 0.095, CAP_PER_S = 0.02;
  const level = id => LEVELS[id] || LEVELS.soft;
  const HUE_PER_S = 40;         // degrees a second
  const SPIN_MAX = 0.12;        // orbits a second, at most

  const lin = c => c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  const enc = l => Math.round(255 * (l <= 0.0031308 ? 12.92 * l : 1.055 * Math.pow(l, 1 / 2.4) - 0.055));
  const Y = (r, g, b) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
  /** A hue (degrees) as linear RGB scaled to luminance 1 (so a blue and a yellow weigh the same light). Pure. */
  function unit(hue, sat) {
    const h = ((hue % 360) + 360) % 360 / 60, x = 1 - Math.abs(h % 2 - 1), s = sat == null ? 0.8 : sat;
    const [r, g, b] = h < 1 ? [1, x, 0] : h < 2 ? [x, 1, 0] : h < 3 ? [0, 1, x] : h < 4 ? [0, x, 1] : h < 5 ? [x, 0, 1] : [1, 0, x];
    const L = [r, g, b].map(v => lin(1 - s + s * v)), y = Y(L[0], L[1], L[2]);
    return [L[0] / y, L[1] / y, L[2] / y];
  }
  /** Camelot "8A" / "11B" → a hue: the wheel's 12 places, minor (A) 12 degrees cooler than its major. Pure. */
  function keyHue(cam) {
    const m = /^(\d{1,2})([AB])$/.exec(cam || '');
    if (!m || +m[1] < 1 || +m[1] > 12) return null;
    return ((+m[1] - 1) * 30 + (m[2] === 'A' ? 200 : 212)) % 360;
  }
  const toward = (a, b, max) => { let d = ((b - a + 540) % 360) - 180; d = Math.max(-max, Math.min(max, d)); return (a + d + 360) % 360; };
  const clamp01 = v => v < 0 ? 0 : v > 1 ? 1 : v;

  /** A fresh state. */
  const start = () => ({ gain: 0.2, hueA: 222, hueB: 262, sat: 0.55, phase: 0, spin: 0.004, sway: 0, t: 0, cap: LMAX });
  /**
   * One step of dt seconds toward what the music says. Pure (mutates and returns s).
   * inp: playing, energy 0..1, hueA / hueB (degrees or null), barsPerS, barPhase 0..1 (or null), phrase 0..1 (or
   * null), low (a breakdown / intro / outro), still, level ('soft' | 'medium' | 'bold'; anything else = soft).
   */
  function step(s, inp, dt) {
    dt = Math.max(0, Math.min(0.5, dt || 0));
    const e = clamp01(inp.energy || 0), lv = level(inp.level);
    if (!(s.cap > 0)) s.cap = LMAX;
    s.cap = Math.min(CAP_TOP, s.cap + Math.max(-CAP_PER_S * dt, Math.min(CAP_PER_S * dt, lv.cap - s.cap))); // a change of strength glides
    let want = !inp.playing ? 0.22 : inp.low ? 0.4 + lv.lift / 2 : 0.55 + lv.lift + 0.33 * e;
    if (inp.playing && inp.phrase != null) want += 0.12 * Math.sin(Math.PI * clamp01(inp.phrase)); // the breath
    want = clamp01(want);
    const slew = GAIN_PER_S * LMAX / s.cap * dt; // the same light per second at every strength
    const dg = Math.max(-slew, Math.min(slew, want - s.gain));
    s.gain = clamp01(s.gain + dg);
    // colour: toward the track's, slowly; nothing known → drift with the orbit
    const a = inp.hueA != null ? inp.hueA : (222 + s.phase * 40) % 360, b = inp.hueB != null ? inp.hueB : (a + 40) % 360;
    s.hueA = toward(s.hueA, a, HUE_PER_S * dt); s.hueB = toward(s.hueB, b, HUE_PER_S * dt);
    const sat = inp.playing ? Math.min(1, 0.62 + lv.sat + 0.24 * e) : 0.45;
    s.sat += Math.max(-0.2 * dt, Math.min(0.2 * dt, sat - s.sat));
    // motion: one orbit per 8 bars, a quarter of that in a breakdown, nearly none with nothing playing
    let spin = inp.playing && inp.barsPerS > 0 ? inp.barsPerS / 8 * (inp.low ? 0.25 : 1) : 1 / 240;
    spin = Math.min(SPIN_MAX, spin);
    s.spin += Math.max(-0.03 * dt, Math.min(0.03 * dt, spin - s.spin));
    s.phase = (s.phase + s.spin * dt) % 1000;
    // a small sway inside the bar (a bar is never shorter than 1.2 s, so this is under 1 Hz), eased so a jump in the
    // bar phase (a new master, a loop) can't jump the picture
    const sw = inp.playing && inp.barPhase != null && !inp.low ? Math.sin(2 * Math.PI * inp.barPhase) : 0;
    s.sway += Math.max(-2 * dt, Math.min(2 * dt, sw - s.sway));
    s.t += dt;
    return s;
  }
  /** The field for a state: W x H pixels of sRGB bytes into out (Uint8ClampedArray, RGBA). Pure. Returns the peak luminance drawn. */
  function paint(s, out) {
    const p = s.phase * 2 * Math.PI, sw = s.sway * 0.03;
    const blobs = [
      [0.30 + 0.24 * Math.cos(p), 0.38 + 0.22 * Math.sin(p * 1.0 + 0.6), 0.42 + sw, unit(s.hueA, s.sat)],
      [0.70 + 0.22 * Math.cos(p * 0.5 + 2.1), 0.62 + 0.24 * Math.sin(p * 0.5 + 4.0), 0.46 - sw, unit(s.hueB, s.sat)],
      [0.50 + 0.30 * Math.cos(p * 0.25 + 4.4), 0.50 + 0.30 * Math.sin(p * 0.75 + 1.3), 0.36, unit((s.hueA + ((s.hueB - s.hueA + 540) % 360 - 180) / 2 + 360) % 360, s.sat * 0.8)],
    ];
    const top = Math.min(CAP_TOP, s.cap > 0 ? s.cap : LMAX) * clamp01(s.gain);
    let peak = 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const u = (x + 0.5) / W, v = (y + 0.5) / H;
      let r = 0, g = 0, b = 0, sum = 0;
      for (const [bx, by, rad, c] of blobs) {
        const dx = (u - bx) * 1.6, dy = v - by, w = Math.exp(-(dx * dx + dy * dy) / (2 * rad * rad));
        r += c[0] * w; g += c[1] * w; b += c[2] * w; sum += w;
      }
      const k = top / Math.max(1, sum);      // the weights never add up to more than 1: luminance <= top <= the cap
      r = Math.min(1, r * k); g = Math.min(1, g * k); b = Math.min(1, b * k);
      const i = (y * W + x) * 4;
      out[i] = enc(r); out[i + 1] = enc(g); out[i + 2] = enc(b); out[i + 3] = 255;
      const l = Y(lin(out[i] / 255), lin(out[i + 1] / 255), lin(out[i + 2] / 255));
      if (l > peak) peak = l;
    }
    return peak;
  }
  /** The mean colour and loudness of a waveform around a place: detail = [height, r, g, b] x n. → { hue | null, energy 0..1 }. Pure. */
  function sample(detail, at, span) {
    const n = detail ? Math.floor(detail.length / 4) : 0;
    if (!n) return { hue: null, energy: 0 };
    const a = Math.max(0, Math.floor(at - span)), b = Math.min(n, Math.ceil(at + span)), stepN = Math.max(1, Math.floor((b - a) / 48));
    let r = 0, g = 0, bl = 0, h = 0, c = 0;
    for (let i = a; i < b; i += stepN) { const w = detail[i * 4]; r += detail[i * 4 + 1] * w; g += detail[i * 4 + 2] * w; bl += detail[i * 4 + 3] * w; h += w; c++; }
    if (!c || !h) return { hue: null, energy: 0 };
    r /= h; g /= h; bl /= h;
    const mx = Math.max(r, g, bl), mn = Math.min(r, g, bl), d = mx - mn;
    let hue = null;
    if (mx > 0 && d / mx > 0.18) { const x = mx === r ? ((g - bl) / d) % 6 : mx === g ? (bl - r) / d + 2 : (r - g) / d + 4; hue = (x * 60 + 360) % 360; }
    return { hue, energy: clamp01(h / c / 31) };
  }

  if (typeof document === 'undefined') return { W, H, FPS, LMAX, GAIN_PER_S, LEVELS, CAP_TOP, CAP_PER_S, unit, keyHue, start, step, paint, sample };

  // ---------- the page ----------
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  let cv = null, g = null, img = null, st = start(), raf = 0, last = 0, on = false, frames = 0, drawMs = 0, heldTempo = null;

  /** What the music says right now (reads the page's own state; never writes). */
  function read() {
    const inp = { playing: false, energy: 0, hueA: null, hueB: null, barsPerS: 0, barPhase: null, phrase: null, low: false, level: document.documentElement.dataset.live || 'soft' };
    try {
      const d = typeof focusDeck === 'function' ? focusDeck() : null;
      if (d && d.playing && d.load === 'LOADED') {
        inp.playing = true;
        const bpm = d.effectiveBpm > 40 ? d.effectiveBpm : 0;
        if (bpm) { inp.barsPerS = bpm / 240; heldTempo = bpm; }
        const pos = typeof position === 'function' ? position(d) : d.positionMs;
        const w = S.waves && S.waves[d.player];
        if (w && w.detail && (!w.key || w.key === d.trackKey)) {
          const per = w.perSec || 150, sm = sample(w.detail, pos / 1000 * per, per * 4);
          inp.hueA = sm.hue; inp.energy = sm.energy;
        } else inp.energy = 0.5;
        const kh = keyHue(typeof camelot === 'function' && d.info ? camelot(d.info.key) : null);
        if (kh != null) { inp.hueB = kh; if (inp.hueA == null) inp.hueA = (kh + 30) % 360; }
        const b = typeof beats !== 'undefined' ? beats[d.player] : null;
        if (b && bpm && performance.now() - b.at < 240000 / bpm) inp.barPhase = (((b.b || 1) - 1) + (performance.now() - b.at) * bpm / 60000) / 4 % 1;
        try {
          const ph = typeof phraseNow === 'function' ? phraseNow(d, pos) : null;
          if (ph && ph.cur) {
            inp.low = /INTRO|DOWN|OUTRO/.test(ph.cur.kind || '');
            if (ph.cur.endMs > ph.cur.startMs) inp.phrase = (pos - ph.cur.startMs) / (ph.cur.endMs - ph.cur.startMs);
          }
        } catch (e) { /* no phrases: no breath */ }
      } else {
        const e = typeof Ear !== 'undefined' && Ear.now ? Ear.now() : null; // decks silent: the beat by ear
        if (e && e.beatMs > 0) {
          inp.playing = true; inp.energy = 0.45; inp.barsPerS = 250 / e.beatMs;
          if (e.beat) inp.barPhase = ((e.beat - 1) + e.at / e.beatMs) / 4 % 1;
        }
      }
    } catch (e) { /* nothing known: it drifts */ }
    return inp;
  }
  function draw() {
    const t0 = performance.now();
    paint(st, img.data);
    g.putImageData(img, 0, 0);
    drawMs += performance.now() - t0; frames++;
  }
  function frame(now) {
    raf = 0;
    if (!on) return;
    if (now - last >= 1000 / FPS - 2) {
      const dt = last ? (now - last) / 1000 : 0.1;
      last = now;
      try { step(st, read(), dt); draw(); } catch (e) { stop(); return; }
    }
    raf = requestAnimationFrame(frame);
  }
  function go() {
    if (on) return;
    try {
      if (!cv) {
        cv = document.createElement('canvas'); cv.id = 'glField'; cv.width = W; cv.height = H; cv.setAttribute('aria-hidden', 'true');
        g = cv.getContext('2d'); img = g.createImageData(W, H);
        (document.body || document.documentElement).appendChild(cv);
      }
      on = true; last = 0;
      st.gain = Math.max(st.gain, 0.3);
      if (still.matches || frames === 0) st.cap = level(document.documentElement.dataset.live).cap; // nothing on screen yet (or a still frame): no glide to do
      draw();
      if (still.matches) return;            // one still frame, never redrawn
      if (!document.hidden) raf = requestAnimationFrame(frame);
    } catch (e) { on = false; }
  }
  function stop() { on = false; if (raf) cancelAnimationFrame(raf); raf = 0; }
  const wanted = () => document.documentElement.dataset.theme === 'live';
  function sync() {
    if (!wanted()) { stop(); return; }
    if (on && still.matches) { try { st.cap = level(document.documentElement.dataset.live).cap; draw(); } catch (e) {} } // a new strength on a still frame: one redraw
    go();
  }
  document.addEventListener('visibilitychange', () => {
    if (!on) return;
    if (document.hidden) { if (raf) cancelAnimationFrame(raf); raf = 0; }
    else if (!raf && !still.matches) { last = 0; raf = requestAnimationFrame(frame); }
  });
  try { still.addEventListener('change', () => { stop(); sync(); }); } catch (e) {}
  if (typeof Themes !== 'undefined' && Themes.onChange) Themes.onChange(sync);
  if (document.body) sync(); else document.addEventListener('DOMContentLoaded', sync);

  return { W, H, FPS, LMAX, GAIN_PER_S, LEVELS, CAP_TOP, CAP_PER_S, unit, keyHue, start, step, paint, sample, sync,
    /** For measuring: frames drawn, ms spent drawing, the state. */
    stats: () => ({ on, frames, drawMs: +drawMs.toFixed(2), gain: +st.gain.toFixed(3), cap: +st.cap.toFixed(4), level: document.documentElement.dataset.live || 'soft', hueA: Math.round(st.hueA), hueB: Math.round(st.hueB), spin: +st.spin.toFixed(4), still: still.matches }) };
})();
if (typeof module !== 'undefined') module.exports = LiveGradient;
