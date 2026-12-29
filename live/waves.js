'use strict';
/*
 * WAVEFORMS (DECISIONS #84, Nov 19; a club: "waveforms rlly are a big one"). Draws the scrolling and the whole-track
 * waveforms for the dashboard (app.js calls Waves.detail / Waves.overview) and the TV (tv.html).
 *
 * Cheap: the scrolling waveform is drawn once per track and zoom into 256-pixel strips (kept, at most 14 per deck)
 * and each frame only places two or three strips and draws the lines on top. The strips sit on a fixed grid of the
 * track, so the waveform slides instead of shimmering (each frame used to re-pick which moment every pixel showed).
 * The whole-track overview is drawn once and only redrawn when its playhead moves a pixel.
 * Easier to read: each column shows its average loudness in full colour with the peak in a dimmer shade around it,
 * beat ticks top and bottom, a full line on every bar (brighter at a new section), cue points, the loop, and the
 * playhead goes amber in the last 30 s. Before the waveform arrives: one quiet grey line, never the last track's.
 */
const Waves = (() => {
  const CH = 256;          // strip width, device pixels
  const KEEP = 14;         // strips kept per waveform
  const END_S = 30;        // playhead amber in the last 30 s (real time), like the players' end warning
  const AMBER = '#ffb000';
  const anchors = {};      // player → { key, ms, inBar }: the last beat packet in track time (no grid, no phrases)

  /** r, g, b of segment i in colour mode (players' own, blue, mono). level 0-1 for blue. */
  function rgb(a, i, mode, level) {
    if (mode === 'blue') { const l = Math.max(0, Math.min(1, level)); return [40 + 200 * l * l | 0, 110 + 140 * l * l | 0, 255]; }
    if (mode === 'mono') return [216, 216, 216];
    return [a[i * 4 + 1], a[i * 4 + 2], a[i * 4 + 3]];
  }

  /**
   * One strip: absolute columns k*CH .. k*CH+CH-1, column c covering segments [c*perPx, (c+1)*perPx).
   * #187: (1) a column that covers several segments takes its colour from all of them, weighted by energy (height squared; it used
   * to take the one loudest segment's colour, which turned a zoomed-out waveform into speckle); (2) a screen with
   * more pixels than the track has segments (retina, a short zoom) gets heights and colours eased between
   * neighbours, not stair steps; (3) the outline's last pixel is part-filled by how far the height reaches into it,
   * so a 40-pixel-tall row still shows all 31 of the players' levels. Colours themselves are the players' own.
   */
  /** Averaging colours drifts toward grey; put back the segments' own brightness (top channel) and colourfulness
   *  (top minus bottom channel) around the averaged hue, so a zoomed-out waveform keeps the players' punch (Dec 7). */
  function keepChroma(r, g, b, v, sp) {
    const hi = Math.max(r, g, b), lo = Math.min(r, g, b), spread = hi - lo;
    if (spread < 1) return [v | 0, v | 0, v | 0];
    const k = sp / spread, f = c => Math.max(0, Math.min(255, v - (hi - c) * k)) | 0;
    return [f(r), f(g), f(b)];
  }

  function strip(w, k, perPx, H, mode) {
    const cv = document.createElement('canvas');
    cv.width = CH; cv.height = H;
    const g = cv.getContext('2d'), img = g.createImageData(CH, H), px = new Uint32Array(img.data.buffer);
    const a = w.detail, n = a.length / 4, mid = H / 2, fine = perPx < 1;
    for (let x = 0; x < CH; x++) {
      const c = k * CH + x;
      let max = 0, mean = 0, r = 0, gg = 0, b = 0;
      if (fine) {
        const f = c * perPx;
        if (f < 0 || f > n - 1) continue;
        const i0 = Math.floor(f), i1 = Math.min(n - 1, i0 + 1), t = f - i0, u = 1 - t;
        max = mean = a[i0 * 4] * u + a[i1 * 4] * t;
        if (mode === 'blue' || mode === 'mono') [r, gg, b] = rgb(a, i0, mode, max / 31);
        else { r = a[i0 * 4 + 1] * u + a[i1 * 4 + 1] * t | 0; gg = a[i0 * 4 + 2] * u + a[i1 * 4 + 2] * t | 0; b = a[i0 * 4 + 3] * u + a[i1 * 4 + 3] * t | 0; }
      } else {
        const s0 = Math.floor(c * perPx), s1 = Math.max(s0 + 1, Math.floor((c + 1) * perPx));
        if (s1 <= 0 || s0 >= n) continue;
        let sum = 0, cnt = 0, wr = 0, wg = 0, wb = 0, ws = 0, wv = 0, wsp = 0;
        for (let i = Math.max(0, s0); i < s1 && i < n; i++) {
          const h = a[i * 4], wt = h * h + 1; // by energy: the loud part of the pixel sets its colour
          sum += h; cnt++; if (h > max) max = h;
          const cr = a[i * 4 + 1], cg = a[i * 4 + 2], cb = a[i * 4 + 3], hi = Math.max(cr, cg, cb);
          wr += cr * wt; wg += cg * wt; wb += cb * wt; ws += wt;
          wv += hi * wt; wsp += (hi - Math.min(cr, cg, cb)) * wt; // each segment's own brightness and colourfulness
        }
        if (!cnt) continue;
        mean = sum / cnt;
        if (mode === 'blue' || mode === 'mono') [r, gg, b] = rgb(a, 0, mode, max / 31);
        else { [r, gg, b] = keepChroma(wr / ws, wg / ws, wb / ws, wv / ws, wsp / ws); }
      }
      const body = (255 << 24) | (b << 16) | (gg << 8) | r;                                    // RGBA bytes, little-endian
      const er = r * .5 | 0, eg = gg * .5 | 0, eb = b * .5 | 0;
      const edge = (255 << 24) | (eb << 16) | (eg << 8) | er;
      const hmF = Math.max(1, max / 31 * mid), hm = Math.floor(hmF), frac = hmF - hm, hb = Math.round(mean / 31 * mid);
      const top = Math.max(0, Math.round(mid - hm)), bot = Math.min(H, Math.round(mid + hm));
      const bt = Math.round(mid - hb), bb = Math.round(mid + hb);
      for (let y = top; y < bot; y++) px[y * CH + x] = y >= bt && y < bb ? body : edge;
      if (frac > .08) { // the part-filled last pixel, top and bottom
        const solid = hb > hm, al = Math.round(frac * 255) << 24, soft = al | (solid ? (b << 16) | (gg << 8) | r : (eb << 16) | (eg << 8) | er);
        if (top - 1 >= 0) px[(top - 1) * CH + x] = soft;
        if (bot < H) px[bot * CH + x] = soft;
      }
    }
    g.putImageData(img, 0, 0);
    return cv;
  }

  /**
   * #214 3-BAND (rekordbox's low / mid / high, CDJ-3000s, rekordbox 6+ analysis): b.detail is 3 bytes a slice, low,
   * mid, high, each 0-127. Each column shows every band's peak, centred like the others: the low end in blue, the
   * mids amber (brown where they sit inside the low end), the highs white on top. The colours are beat-link's /
   * rekordbox's own 3-band colours.
   */
  const B3 = { low: [32, 83, 217], both: [169, 107, 39], mid: [242, 170, 60], high: [255, 255, 255] };
  const B3_SCALE = [1, 0.9, 0.75]; // the mids and highs a little inside the low end, as rekordbox draws them
  const px32 = c => (255 << 24) | (c[2] << 16) | (c[1] << 8) | c[0];
  const B3PX = { low: px32(B3.low), both: px32(B3.both), mid: px32(B3.mid), high: px32(B3.high) };

  /** Peak of each band over segments [s0, s1) (or eased between two neighbours when zoomed in past the data). */
  function bandsAt(a, n, c, perPx) {
    const out = [0, 0, 0];
    if (perPx < 1) {
      const f = c * perPx;
      if (f < 0 || f > n - 1) return null;
      const i0 = Math.floor(f), i1 = Math.min(n - 1, i0 + 1), t = f - i0;
      for (let k = 0; k < 3; k++) out[k] = a[i0 * 3 + k] * (1 - t) + a[i1 * 3 + k] * t;
      return out;
    }
    const s0 = Math.floor(c * perPx), s1 = Math.max(s0 + 1, Math.floor((c + 1) * perPx));
    if (s1 <= 0 || s0 >= n) return null;
    for (let i = Math.max(0, s0); i < s1 && i < n; i++) for (let k = 0; k < 3; k++) if (a[i * 3 + k] > out[k]) out[k] = a[i * 3 + k];
    return out;
  }

  /** Which band colour a pixel |dy| from the middle gets, given the column's three half-heights (null = empty). */
  function bandPixel(dy, hl, hm, hh) {
    if (dy < hh) return 'high';
    if (dy < hm) return dy < hl ? 'both' : 'mid';
    if (dy < hl) return 'low';
    return null;
  }

  function strip3(b, k, perPx, H) {
    const cv = document.createElement('canvas');
    cv.width = CH; cv.height = H;
    const g = cv.getContext('2d'), img = g.createImageData(CH, H), px = new Uint32Array(img.data.buffer);
    const a = b.detail, n = a.length / 3, mid = H / 2;
    for (let x = 0; x < CH; x++) {
      const v = bandsAt(a, n, k * CH + x, perPx);
      if (!v) continue;
      const hl = Math.max(1, v[0] / 127 * mid * B3_SCALE[0]), hm = v[1] / 127 * mid * B3_SCALE[1], hh = v[2] / 127 * mid * B3_SCALE[2];
      const top = Math.max(0, Math.floor(mid - Math.max(hl, hm, hh))), bot = Math.min(H, Math.ceil(mid + Math.max(hl, hm, hh)));
      for (let y = top; y < bot; y++) {
        const w = bandPixel(Math.abs(y + 0.5 - mid), hl, hm, hh);
        if (w) px[y * CH + x] = B3PX[w];
      }
    }
    g.putImageData(img, 0, 0);
    return cv;
  }

  /** The 3-band data to draw for this deck, or null (not chosen, not here yet, another track's): then FULL COLOUR. */
  function bandsFor(opt, d) {
    const b = opt && opt.color === '3band' ? opt.bands : null;
    return b && d && b.key === d.trackKey && b.detail && b.detail.length >= 3 ? b : null;
  }

  function strips(w, perPx, H, mode) {
    const key = perPx.toFixed(5) + '|' + H + '|' + mode;
    if (!w._st || w._st.key !== key) w._st = { key, m: new Map() };
    return w._st.m;
  }

  /** Every beat between a and b (track ms): cb(ms, kind) with kind 0 beat, 1 bar, 2 new section. */
  function beatsIn(d, a, b, cb, grid, struct) {
    if (grid && grid.trackKey === d.trackKey && grid.beatMs && grid.beatMs.length) {
      const t = grid.beatMs, f = grid.firstDownbeat || 0;
      let lo = 0, hi = t.length;
      while (lo < hi) { const m = (lo + hi) >> 1; if (t[m] < a) lo = m + 1; else hi = m; }
      const starts = struct && struct.trackKey === d.trackKey ? new Set(struct.phrases.map(p => p.startBeat - 1)) : null;
      for (let i = lo; i < t.length && t[i] <= b; i++) cb(t[i], starts && starts.has(i) ? 2 : ((i - f) % 4 + 4) % 4 === 0 ? 1 : 0);
      return true;
    }
    const ph = struct && struct.trackKey === d.trackKey ? struct.phrases : null;
    if (ph && ph.length && d.trackBpm > 0) {
      const dflt = 60000 / d.trackBpm;
      for (let k = -1; k < ph.length; k++) {
        const p = k < 0 ? null : ph[k], q = ph[k + 1];
        const s = p ? p.startMs : q.startMs - Math.ceil(q.startMs / (dflt * 4)) * dflt * 4; // before the first: whole bars back
        const e = q ? q.startMs : (d.durationMs || p.endMs);
        if (e < a || s > b) continue;
        const bm = p && q && q.startBeat > p.startBeat ? (q.startMs - p.startMs) / (q.startBeat - p.startBeat) : dflt;
        for (let j = Math.max(0, Math.floor((a - s) / bm)); ; j++) {
          const ms = s + j * bm;
          if (ms >= e - 1 || ms > b) break;
          if (ms >= a && ms >= 0) cb(ms, j === 0 && p ? 2 : j % 4 === 0 ? 1 : 0);
        }
      }
      return true;
    }
    const an = anchors[d.player];
    if (an && an.key === d.trackKey && d.trackBpm > 0) { // the last beat packet: we know where one beat was and which
      const bm = 60000 / d.trackBpm;
      for (let j = Math.ceil((a - an.ms) / bm); an.ms + j * bm <= b; j++) {
        const ms = an.ms + j * bm;
        if (ms >= 0) cb(ms, ((an.inBar - 1 + j) % 4 + 4) % 4 === 0 ? 1 : 0);
      }
      return true;
    }
    return false;
  }

  /** A beat packet arrived for this deck (track position at that instant): the fallback grid. */
  function beat(d, inBar, posMs) {
    if (d && d.trackKey && inBar >= 1 && inBar <= 4) anchors[d.player] = { key: d.trackKey, ms: posMs, inBar };
  }

  /** What a frame of the scrolling waveform is made of, as one string; null when the canvas already shows exactly that. */
  function same(c, w, d, opt, off, W, H, r, perPx, pos) {
    const i = d && d.info, lp = i && i.looping && d.loop, gr = opt.grid, st = opt.struct, an = anchors[d.player];
    const b3 = bandsFor(opt, d);
    let sig = off + '|' + W + '|' + H + '|' + r + '|' + perPx.toFixed(5) + '|' + (opt.color || 'rgb') + (b3 ? '3' + b3.detail.length : '') + '|' + w.key + '|' + w.detail.length + '|' + d.trackKey + '|' + d.trackBpm
      + '|' + (lp ? lp[0] + '-' + lp[1] : '') + '|' + (ending(d, pos) ? 'e' : '')
      + '|' + (gr && gr.trackKey === d.trackKey && gr.beatMs ? 'g' + gr.beatMs.length + '.' + (gr.firstDownbeat || 0) : st && st.trackKey === d.trackKey ? 's' + st.phrases.length : an && an.key === d.trackKey ? 'a' + an.ms + '.' + an.inBar : '')
      + '|' + (st && st.trackKey === d.trackKey ? st.phrases.length : 0) + '|' + (opt.sections || '') + '|' + (opt.look || '');
    if (d.cuesMs && d.cuesMs.length) sig += '|c' + d.cuesMs.join();
    const cp = cuePointsFor(opt, d);
    if (cp) sig += '|h' + cp.length;
    if (opt.marks && opt.marks.length) for (const m of opt.marks) sig += '|m' + m.ms + (m.called ? 'c' : '') + m.label;
    return c._dt === sig ? null : sig;
  }

  const ending = (d, pos) => !!d && d.playing && d.durationMs > 0 && !(d.info && d.info.looping)
    && (d.durationMs - pos) / (1 + d.pitch / 100) < END_S * 1000;

  /**
   * The scrolling waveform. opt: { fit, windowS, color, grid, struct }. fit(c) → [g, W, H, r] sizes the canvas to
   * its CSS size x devicePixelRatio (sharp on phones / retina).
   */
  function detail(c, w, pos, d, opt) {
    const [g, W, H, r] = opt.fit(c);
    c._wait = null;
    const b3 = bandsFor(opt, d);                         // #214 3-BAND when chosen and here; else the colour waveform
    const src = b3 || w, mode = b3 ? '3band' : (opt.color === '3band' ? 'rgb' : opt.color || 'rgb');
    const perSec = src.perSec || 150, n = src.detail.length / (b3 ? 3 : 4);
    if (!n || !W || !H) { g.clearRect(0, 0, W, H); c._dt = null; if (W && H) quietLine(g, W, H, r); return; } // #314: an empty waveform: the calm line, never a blank box
    const perPx = opt.windowS * perSec / W;             // segments per device pixel
    const colAt = pos / 1000 * perSec / perPx;           // the playhead's absolute column
    const off = Math.round(W / 2 - colAt);               // where absolute column 0 sits on screen
    // #187: nothing moved by a pixel and nothing drawn on top changed (a stopped or cued deck, a wide zoom between
    // steps): leave the canvas as it is. Everything this function draws is in the signature.
    const sig = same(c, w, d, opt, off, W, H, r, perPx, pos);
    if (sig === null) return;
    c._dt = sig;
    g.clearRect(0, 0, W, H);
    const m = strips(src, perPx, H, mode);
    const k0 = Math.floor(-off / CH), k1 = Math.floor((W - off) / CH);
    const msPx = 1000 * perPx / perSec;                  // track ms per device pixel
    const X = ms => off + ms / msPx;
    // The active loop, shaded like on the player, edges marked.
    const i = d && d.info, lp = i && i.looping && d.loop;
    if (lp) {
      const x0 = Math.max(0, X(lp[0])), x1 = Math.min(W, X(lp[1]));
      if (x1 > x0) g.fillStyle = 'rgba(255,176,0,.22)', g.fillRect(x0, 0, x1 - x0, H);
    }
    for (let k = k0; k <= k1; k++) {
      if ((k + 1) * CH * perPx <= 0 || k * CH * perPx >= n) continue; // #187: <= (a strip wholly before the track was made for nothing)
      let s = m.get(k);
      if (!s) {
        s = b3 ? strip3(b3, k, perPx, H) : strip(w, k, perPx, H, mode);
        m.set(k, s);
        if (m.size > KEEP) { // drop the strip furthest from here
          let far = null, fd = -1;
          for (const kk of m.keys()) { const dd = Math.abs(kk - k); if (dd > fd) { fd = dd; far = kk; } }
          m.delete(far);
        }
      }
      g.drawImage(s, off + k * CH, 0);
    }
    const a = pos - W / 2 * msPx, b = pos + W / 2 * msPx;
    const detailed = opt.look === 'detailed';
    // #314 WAVEFORMS: DETAILED: what already played (left of the playhead) a shade darker, so the eye goes to what's coming.
    if (detailed) { g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(0, 0, Math.round(W / 2), H); }
    // Beat grid: ticks top and bottom on every beat, a faint full line on each bar, brighter at a new section.
    // Only when beats are at least 6 px apart (wide zoom on a small window would be a grey wash).
    const bpm = d.trackBpm || 120, pxBeat = 60000 / bpm / msPx;
    // #90: zoomed out (16 / 32 bars in a small window) the beats are too close: bar lines only, while bars are 6 px apart.
    if (pxBeat * 4 >= 6 * r) {
      const tick = Math.max(2 * r, Math.round(H * (H < 60 * r ? .14 : .1))), lw = Math.max(1, Math.round(r));
      const bars = [], secs = [], ticks = [], beatsToo = pxBeat >= 6 * r;
      beatsIn(d, a, b, (ms, kind) => { const x = Math.round(X(ms)); if (kind || beatsToo) (kind === 2 ? secs : kind === 1 ? bars : ticks).push(x); }, opt.grid, opt.struct);
      g.fillStyle = 'rgba(255,255,255,.16)';
      for (const x of bars) g.fillRect(x, 0, lw, H);
      g.fillStyle = 'rgba(255,255,255,.45)';
      for (const x of secs) g.fillRect(x, 0, lw * 2, H);
      g.fillStyle = 'rgba(255,255,255,.55)';
      for (const x of ticks) { g.fillRect(x, 0, lw, tick); g.fillRect(x, H - tick, lw, tick); }
      g.fillStyle = '#fff';
      const big = Math.round(tick * 1.4); // whole pixels: a part-pixel end reads as a grey smudge
      for (const x of bars.concat(secs)) { g.fillRect(x, 0, lw * 2, big); g.fillRect(x, H - big, lw * 2, big); }
    }
    // #209 SECTIONS: COLOURS: a thin band along the bottom, each section in its colour, its start a gap.
    if (opt.sections === 'colour' && opt.struct && opt.struct.trackKey === d.trackKey && opt.struct.phrases) {
      const bh = Math.max(3 * r, Math.round(H * .07));
      for (const p of opt.struct.phrases) {
        if (p.endMs < a || p.startMs > b) continue;
        const x0 = Math.max(0, Math.round(X(p.startMs))), x1 = Math.min(W, Math.round(X(p.endMs)));
        if (x1 - x0 < 2) continue;
        g.fillStyle = phraseColour(p.kind);
        g.fillRect(x0 + Math.round(r), H - bh, x1 - x0 - Math.round(r), bh);
      }
    }
    // #314 DETAILED: each section's name at its start (INTRO, CHORUS ...), when the row is tall enough to read it.
    if (detailed && H >= 34 * r && opt.struct && opt.struct.trackKey === d.trackKey && opt.struct.phrases) sectionNames(g, opt, a, b, X, W, H, r);
    // Loop edges on top of the wave.
    if (lp) {
      g.fillStyle = 'rgba(255,176,0,.95)';
      const e = Math.max(2, r * 2);
      if (X(lp[0]) >= 0 && X(lp[0]) <= W) g.fillRect(Math.round(X(lp[0])), 0, e, H);
      if (X(lp[1]) >= 0 && X(lp[1]) <= W) g.fillRect(Math.round(X(lp[1]) - e), 0, e, H);
    }
    // #214: hot cues in their own colour with their letter (A-H), memory cues as before, saved loops as a bar.
    const cps = cuePointsFor(opt, d);
    if (cps) drawCuePoints(g, cps, a, b, X, W, H, r);
    // Cue points (hot cues and memory cues): a small marker on top and a faint line.
    else if (d && d.cuesMs && d.cuesMs.length) {
      const sz = Math.max(4 * r, Math.min(8 * r, H * .12));
      for (const cue of d.cuesMs) {
        if (cue < a || cue > b) continue;
        const x = Math.round(X(cue));
        g.fillStyle = 'rgba(255,255,255,.3)'; g.fillRect(x, 0, Math.max(1, r), H);
        g.fillStyle = '#fff'; g.beginPath(); g.moveTo(x - sz, 0); g.lineTo(x + sz, 0); g.lineTo(x, sz * 1.2); g.closePath(); g.fill();
      }
    }
    // #163 CUES: a picked drop (amber, dashed) or a called one (red, full) with its name and the time to it.
    if (opt.marks && opt.marks.length) {
      const fs = Math.max(9 * r, Math.min(13 * r, H * .2)), lw = Math.max(2, Math.round(2 * r));
      g.font = '700 ' + Math.round(fs) + 'px "JetBrains Mono", ui-monospace, monospace';
      for (const mk of opt.marks) {
        if (mk.ms < a || mk.ms > b) continue;
        const x = Math.round(X(mk.ms)), col = mk.called ? '#ff3b30' : '#ffb000';
        g.fillStyle = col;
        if (mk.called) g.fillRect(x - lw / 2, 0, lw, H);
        else for (let y = 0; y < H; y += 6 * r) g.fillRect(x - lw / 2, y, lw, 3 * r);
        const tw = g.measureText(mk.label).width + 6 * r, tx = Math.min(W - tw, Math.max(0, x + 3 * r));
        g.fillStyle = '#000'; g.fillRect(tx, H - fs - 6 * r, tw, fs + 4 * r);
        g.fillStyle = col; g.fillText(mk.label, tx + 3 * r, H - 5 * r);
      }
    }
    // The playhead: white, amber in the last 30 s (with the words: REMAIN shows the time).
    g.fillStyle = ending(d, pos) ? AMBER : '#fff';
    g.fillRect(Math.round(W / 2 - r), 0, Math.max(2, Math.round(2 * r)), H);
  }

  /** #314 DETAILED: the section names along the top of the scrolling waveform, each just after its start line. */
  function sectionNames(g, opt, a, b, X, W, H, r) {
    const fs = Math.round(Math.max(8 * r, Math.min(11 * r, H * .14)));
    g.font = '700 ' + fs + 'px "JetBrains Mono", ui-monospace, monospace';
    const cueRow = Math.round(Math.max(8 * r, Math.min(11 * r, H * .16))) + 3 * r; // the hot cue tags' height (drawCuePoints)
    const top = Math.round(cueRow + fs + 2 * r); // under that row, never over a cue letter
    for (const p of opt.struct.phrases) {
      if (p.startMs < a - 1 || p.startMs > b) continue;
      const x = Math.round(X(p.startMs)) + Math.round(3 * r), name = String(p.kind || '').toUpperCase();
      if (!name || x > W - fs) continue;
      const tw = g.measureText(name).width;
      g.fillStyle = 'rgba(0,0,0,.6)'; g.fillRect(x - r, top - fs, tw + 2 * r, fs + 2 * r);
      g.fillStyle = opt.sections === 'colour' ? phraseColour(p.kind) : '#fff';
      g.fillText(name, x, top);
    }
  }

  /** #214: the deck's cue points (kind, letter, colour), when the box sent them for this track; else null. */
  function cuePointsFor(opt, d) {
    const c = opt && opt.cuePoints;
    return c && d && c.trackKey === d.trackKey && Array.isArray(c.cues) && c.cues.length ? c.cues : null;
  }
  const HOT_DEFAULT = '#30d26e'; // a hot cue with no colour set shows green, as on the players
  const cueLetter = h => h >= 1 && h <= 26 ? String.fromCharCode(64 + h) : '';

  /** Hot cues: a coloured line and a tag with the letter; memory cues: the white marker; saved loops: a bar on top. */
  function drawCuePoints(g, cps, a, b, X, W, H, r) {
    const sz = Math.max(4 * r, Math.min(8 * r, H * .12)), fs = Math.round(Math.max(8 * r, Math.min(11 * r, H * .16)));
    g.font = '700 ' + fs + 'px "JetBrains Mono", ui-monospace, monospace';
    for (const c of cps) {
      const end = c.loop && c.endMs > c.ms ? c.endMs : c.ms;
      if (end < a || c.ms > b) continue;
      const x = Math.round(X(c.ms));
      if (c.loop && c.endMs > c.ms) { // a saved loop: a bar along the top in its colour
        g.fillStyle = c.color || '#ffb000';
        g.globalAlpha = .55; g.fillRect(Math.max(0, x), 0, Math.min(W, Math.round(X(c.endMs))) - Math.max(0, x), Math.max(2, Math.round(3 * r))); g.globalAlpha = 1;
      }
      if (c.ms < a) continue;
      if (c.hot >= 1) {
        const col = c.color || HOT_DEFAULT, tw = fs + 4 * r;
        g.fillStyle = col; g.globalAlpha = .45; g.fillRect(x, 0, Math.max(1, r), H); g.globalAlpha = 1;
        g.fillRect(x, 0, tw, fs + 3 * r);
        g.fillStyle = '#000'; g.fillText(cueLetter(c.hot), x + 2 * r, fs + r);
      } else {
        g.fillStyle = 'rgba(255,255,255,.3)'; g.fillRect(x, 0, Math.max(1, r), H);
        g.fillStyle = '#fff'; g.beginPath(); g.moveTo(x - sz, 0); g.lineTo(x + sz, 0); g.lineTo(x, sz * 1.2); g.closePath(); g.fill();
      }
    }
  }

  const PHRASE_SHADE = k => /CHORUS|UP/.test(k) ? '#ffffff' : /DOWN|BRIDGE/.test(k) ? '#555555' : '#9a9a9a';
  /**
   * #209 SECTIONS: COLOURS (LAYOUT, this phone): each section in its own colour, like rekordbox's phrase colours.
   * Never red or amber (ON AIR and warnings keep those). Checked in mixview.test.js against both.
   */
  const PHRASE_COLOURS = { intro: '#4f8fe0', up: '#2fb8a0', down: '#8a6ad8', chorus: '#d957c4', outro: '#3f6fb8', other: '#9a9a9a' };
  const phraseFamily = k => /INTRO/.test(k) ? 'intro' : /OUTRO/.test(k) ? 'outro' : /CHORUS/.test(k) ? 'chorus'
    : /UP|VERSE/.test(k) ? 'up' : /DOWN|BRIDGE/.test(k) ? 'down' : 'other';
  const phraseColour = k => PHRASE_COLOURS[phraseFamily(String(k || ''))];
  const sectionPaint = (opt, k) => opt && opt.sections === 'colour' ? phraseColour(k) : PHRASE_SHADE(k);

  /** The whole track, drawn once per track / size / colour; the playhead and played shade on top when they move. */
  function overview(c, w, pos, d, opt) {
    const [g, W, H, r] = opt.fit(c);
    c._wait = null;
    if (!W || !H) return; // not laid out yet (a canvas of 0 px can't be drawn from)
    const b3 = bandsFor(opt, d), ob = b3 && b3.overview && b3.overview.length >= 3 ? b3.overview : null; // #214
    const n = ob ? ob.length / 3 : w.overview.length / 4;
    const st = opt.struct && opt.struct.trackKey === d.trackKey && d.durationMs ? opt.struct : null;
    const bh = st ? Math.round(Math.max(3 * r, H * .18)) : 0; // whole pixels: the band's edge stays sharp
    const cps = cuePointsFor(opt, d);
    const sig = [w.key, W, H, opt.color, ob ? ob.length : 0, opt.sections, st ? st.phrases.length : 0, (d.cuesMs || []).join(), cps ? cps.length : 0, d.durationMs].join('|');
    if (!c._ov || c._ov.sig !== sig) {
      const b = document.createElement('canvas');
      b.width = W; b.height = H;
      const bg = b.getContext('2d');
      if (!n) quietLine(bg, W, H, r); // #314: an empty whole-track waveform: the calm line
      // #187: a strip narrower than the data (a small window) shows each column's loudest moment and the colour of
      // everything under it. It used to show one segment in three or four and skip the rest, peaks included.
      const o = w.overview;
      if (ob) for (let x = 0; n && x < W; x++) { // #214 3-BAND: each band's peak in the column, from the bottom
        const i0 = Math.floor(x / W * n), i1 = Math.min(n, Math.max(i0 + 1, Math.floor((x + 1) / W * n)));
        const v = [0, 0, 0];
        for (let i = i0; i < i1; i++) for (let k = 0; k < 3; k++) if (ob[i * 3 + k] > v[k]) v[k] = ob[i * 3 + k];
        const hs = v.map((q, k) => q / 127 * (H - bh) * B3_SCALE[k]);
        for (const [k, key] of [[0, 'low'], [1, 'mid'], [2, 'high']]) {
          if (hs[k] < .5) continue;
          bg.fillStyle = 'rgb(' + (k === 1 && hs[1] <= hs[0] ? B3.both : B3[key]).join(',') + ')';
          bg.fillRect(x, H - hs[k], 1, hs[k]);
        }
      }
      else for (let x = 0; n && x < W; x++) {
        const i0 = Math.floor(x / W * n), i1 = Math.min(n, Math.max(i0 + 1, Math.floor((x + 1) / W * n)));
        let mx = 0, wr = 0, wg = 0, wb = 0, ws = 0;
        for (let i = i0; i < i1; i++) { const hh = o[i * 4], wt = hh * hh + 1; if (hh > mx) mx = hh; wr += o[i * 4 + 1] * wt; wg += o[i * 4 + 2] * wt; wb += o[i * 4 + 3] * wt; ws += wt; }
        const h = mx / 31 * (H - bh);
        const [rr, gg, bb] = opt.color === 'blue' || opt.color === 'mono' || !ws ? rgb(o, i0, opt.color, h / H) : [wr / ws | 0, wg / ws | 0, wb / ws | 0];
        bg.fillStyle = `rgb(${rr},${gg},${bb})`;
        bg.fillRect(x, H - h, 1, h);
      }
      if (st) for (const p of st.phrases) {
        const x0 = Math.round(p.startMs / d.durationMs * W), x1 = Math.round(p.endMs / d.durationMs * W);
        bg.fillStyle = sectionPaint(opt, p.kind);
        bg.fillRect(x0 + r, 0, Math.max(1, x1 - x0 - r), bh);
      }
      if (d.durationMs) {
        bg.fillStyle = '#9a9a9a';
        if (cps) for (const c of cps) { bg.fillStyle = c.hot >= 1 ? c.color || HOT_DEFAULT : '#9a9a9a'; bg.fillRect(Math.round(c.ms / d.durationMs * W), 0, Math.max(1, Math.round(r)), Math.round(H * (c.hot >= 1 ? .4 : .3))); }
        else for (const cue of d.cuesMs || []) bg.fillRect(Math.round(cue / d.durationMs * W), 0, Math.max(1, Math.round(r)), Math.round(H * .3));
      }
      c._ov = { sig, b, drawn: '' };
    }
    const px = d.durationMs ? Math.round(pos / d.durationMs * W) : 0;
    const end = ending(d, pos), lp = d.info && d.info.looping && d.loop && d.durationMs ? d.loop : null;
    const mk = d.durationMs && opt.marks && opt.marks.length ? opt.marks : null; // #163 CUES: the picked / called drop
    const now = px + '|' + end + '|' + (lp ? lp.join() : '') + '|' + (mk ? mk.map(m => m.ms + (m.called ? 'c' : '')).join() : '');
    if (c._ov.drawn === now) return; // nothing moved by a pixel: leave it
    c._ov.drawn = now;
    g.clearRect(0, 0, W, H);
    g.drawImage(c._ov.b, 0, 0);
    if (px > 0) { g.fillStyle = 'rgba(0,0,0,.6)'; g.fillRect(0, bh, px, H - bh); } // played
    if (lp) { g.fillStyle = 'rgba(255,176,0,.35)'; const x0 = lp[0] / d.durationMs * W; g.fillRect(x0, bh, Math.max(2 * r, lp[1] / d.durationMs * W - x0), H - bh); }
    if (end) { g.fillStyle = AMBER; g.fillRect(px, H - Math.max(2, 2 * r), W - px, Math.max(2, 2 * r)); }
    if (mk) for (const m of mk) { g.fillStyle = m.called ? '#ff3b30' : AMBER; g.fillRect(Math.round(m.ms / d.durationMs * W) - r, 0, Math.max(2, Math.round(2 * r)), H); }
    if (d.durationMs) { g.fillStyle = end ? AMBER : '#fff'; g.fillRect(px, 0, Math.max(2, Math.round(2 * r)), H); }
  }

  function quietLine(g, W, H, r) { g.fillStyle = '#2a2a2a'; g.fillRect(0, Math.round(H / 2 - r / 2), W, Math.max(1, Math.round(r))); }

  /** Loaded, waveform not here yet: one quiet line across the middle (never the previous track's waveform). */
  function wait(c, opt) {
    if (!c) return;
    const [g, W, H, r] = opt.fit(c);
    const sig = W + 'x' + H;
    if (c._wait === sig) return;
    c._wait = sig; c._ov = null; c._blank = false; c._dt = null;
    g.clearRect(0, 0, W, H);
    quietLine(g, W, H, r);
  }

  // #205: a canvas's size on the page, kept by a ResizeObserver instead of read every frame. Reading clientWidth in a
  // frame that already changed a text or a beat light made the browser lay the whole page out again right then, once
  // per deck, 60 times a second (on the TV: 61 layouts a second down to 2). The first call reads it once; a
  // change arrives before the next paint; a canvas taken off the page is let go.
  const RO = typeof ResizeObserver === 'function' ? new ResizeObserver(es => {
    for (const e of es) { const c = e.target; if (!c.isConnected) { RO.unobserve(c); c._fw = undefined; } else { c._fw = c.clientWidth; c._fh = c.clientHeight; } }
  }) : null;
  /** [CSS width, CSS height] of an element, as clientWidth / clientHeight say. */
  function box(c) {
    if (!RO) return [c.clientWidth, c.clientHeight];
    if (c._fw === undefined) { c._fw = c.clientWidth; c._fh = c.clientHeight; RO.observe(c); }
    return [c._fw, c._fh];
  }
  /** opt.fit for detail / overview / wait: the canvas's pixels follow its size on the page → [g, W, H, r]. */
  function fit(c) {
    const r = (typeof devicePixelRatio !== 'undefined' && devicePixelRatio) || 1, [w, h] = box(c);
    const W = Math.round(w * r), H = Math.round(h * r);
    if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
    return [c.getContext('2d'), W, H, r];
  }

  return { detail, overview, wait, beat, beatsIn, CH, box, fit, PHRASE_COLOURS, phraseColour, B3, bandsAt, bandPixel, bandsFor, cuePointsFor };
})();
if (typeof module !== 'undefined') module.exports = Waves;
