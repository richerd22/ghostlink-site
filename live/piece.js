'use strict';
// THE PIECE (DECISIONS #183, #185, #188): one picture per night, drawn from that night's own numbers (GET /api/piece).
// Two styles of the same numbers: RECORD (the default since #188, THE NIGHT, PRESSED: see record() below) and STANZA.
//
// STANZA, one sentence: THE NIGHT, WRITTEN OUT. The sheet is read like a page: rows of equal time, left to right,
// top to bottom, at true scale. The night always fills the sheet (#185): six hours is ten minutes a row and a stroke a
// bar; a shorter night is written larger (shorter rows, more strokes to the bar), so the strokes sit as close on every
// sheet and the series stays one family. Tempo is how close the strokes sit. A track is a
// run of strokes in the colour of its musical key; it swells in over its mix and tapers out as the next one takes
// over, so a long blend is two long tapers passing each other and a cut is a blunt end. Odd decks grow up from the
// line, even decks down. Silence is bare paper. A night heard only BY EAR is drawn by its loudness, in bone, with no
// colour (there is no key to colour it). The box's drop picks are the tall strokes. A set change is a small tick in
// the left margin. More than music, quietly, in the right margin (#185): a small ring for a crew call, a small tick
// for a cue's GO, level with their row; the planned MUSIC OFF is a fine double bar across its row, like the end of a
// score. The caption is one line: night number, date, hours, tracks.
//
// Nothing random: the same numbers always give the same picture, character for character. No titles, artists or
// names ever reach this file (core/Piece.java). Pure: no DOM, no network; node runs it (src/test/js/piece.test.js).
// The pages that show it are piecepage.js (piece.html) and piecethumb.js (the dashboard's quiet thumbnails). Every
// sine and cosine in RECORD is worked out with + - * only (sincos), so every browser writes the same file.
const Piece = (() => {
  const FONT = '"JetBrains Mono",ui-monospace,Menlo,Consolas,monospace';
  const INK = '#0b0b0c', BONE = '#e9e4d8', PAPER = '#f4f0e8', PAPER_INK = '#1b1a18'; // brand ink on print; a warm bone, never pure white

  // ---- colour: OKLCH to sRGB hex (so lightness stays even round the wheel) ----
  function oklch(L, C, hDeg) {
    const h = hDeg * Math.PI / 180, a = C * Math.cos(h), b = C * Math.sin(h);
    const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.2914855480 * b) ** 3;
    const lin = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s];
    return '#' + lin.map(v => { v = Math.max(0, Math.min(1, v)); v = v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055; return Math.round(v * 255).toString(16).padStart(2, '0'); }).join('');
  }
  function hash(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  /** The night's own fingerprint (8 hex): the same numbers, the same id. */
  const id = j => hash(JSON.stringify([j.night, j.set || 0, j.len, j.tracks, j.ear && j.ear.lvl, j.drops].concat(j.calls || j.cues || j.off != null ? [j.calls || [], j.cues || [], j.off == null ? -1 : j.off] : []))).toString(16).padStart(8, '0');

  /** RECORD's hue for a wheel hue: the circle folded onto (135..355 degrees: no red, amber or olive; no seam). */
  function recordHue(h) { const t = (((h % 360) + 360) % 360) / 360, u = t < 0.5 ? 2 * t : 2 - 2 * t; return 135 + 220 * u; }
  /**
   * The night's palette. Not a rainbow: the night's most-played key sets the home colour, and every other key sits a
   * small step away from it for each step round the Camelot wheel (13 degrees, so even the far side of the wheel is
   * a neighbour colour, not a clash). Minor keys are deeper, major keys lighter. A night where the players knew few
   * keys is coloured by tempo instead (#185): an arc of related colours from the night's slowest track to its
   * fastest, spread by rank, so a night that sat within a few BPM still uses the whole arc instead of one flat
   * colour with a few strays. Its home colour is the most-played key the players did know (three or more), else the
   * night's middle tempo. Decks that grow up are lighter, decks that grow down deeper. No key and no tempo: bone.
   */
  function palette(j, paper, rich) {
    const T = j.tracks || [], keyed = T.filter(t => t[3] >= 0);
    const ground = paper ? PAPER : INK, bone = paper ? PAPER_INK : BONE;
    const cr = rich ? 1.3 : 1; // the record is drawn in finer lines than STANZA, so it carries a little more colour
    // ... and keeps clear of the dashboard's red and amber, and of olive (muddy in fine lines): its colours come from
    // the cool side of the wheel, green round through blue and violet to pink (135 to 355 degrees). The
    // wheel is folded onto that arc, not cut, so neighbouring keys and tempos stay neighbouring colours (#188).
    const tone = (minor, h0) => { const hue = rich ? recordHue(h0) : h0, c = cr; return paper ? oklch(minor ? 0.46 : 0.56, 0.13 * c, hue) : oklch(minor ? 0.72 : 0.84, (minor ? 0.125 : 0.10) * c, hue); };
    if (keyed.length && keyed.length * 2 >= T.length) {
      const w = new Array(12).fill(0);
      for (const t of keyed) w[t[3] >> 1] += t[1] - t[0];
      const home = w.indexOf(Math.max(...w)), base = (home * 30 + 25) % 360;
      return { ground, bone, by: 'key', home, col: t => t[3] < 0 ? bone : tone(t[3] & 1, base + (((t[3] >> 1) - home + 18) % 12 - 6) * 13) };
    }
    const bpms = T.map(t => t[4]).filter(b => b > 0).sort((a, b) => a - b);
    if (!bpms.length) return { ground, bone, by: 'none', col: () => bone };
    const mid = bpms[bpms.length >> 1];
    let base = (mid * 2.4) % 360;
    if (keyed.length >= 3) { const w = new Array(12).fill(0); for (const t of keyed) w[t[3] >> 1] += t[1] - t[0]; base = (w.indexOf(Math.max(...w)) * 30 + 25) % 360; }
    // where a tempo sits in the night, 0 (slowest) to 1 (fastest): the middle of the run of tracks at that tempo
    const lo = b => { let a = 0, z = bpms.length; while (a < z) { const m = (a + z) >> 1; if (bpms[m] < b) a = m + 1; else z = m; } return a; };
    const rank = b => bpms.length < 2 ? 0.5 : (lo(b) + lo(b + 1e-9) - 1) / 2 / (bpms.length - 1);
    return { ground, bone, by: 'tempo', col: t => t[4] > 0 ? tone((t[2] & 1) === 0, base + (Math.max(0, Math.min(1, rank(t[4]))) - 0.5) * ARC) : bone };
  }

  const ARC = 120; // the tempo arc, in degrees of hue, slowest to fastest
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const f1 = v => { const r = Math.round(v * 10) / 10; return Object.is(r, -0) ? '0' : String(r); };

  /** The one line under the picture: night number, date, hours, tracks. Nothing else (a venue only when the owner said so). */
  function caption(j) {
    const parts = [];
    if (j.venue && j.venue.name) parts.push(String(j.venue.name).toUpperCase().slice(0, 32));
    if (j.n > 0) parts.push('NIGHT ' + String(j.n).padStart(3, '0'));
    if (j.set) parts.push('SET ' + j.set + (j.of > 1 ? ' OF ' + j.of : ''));
    if (j.label) parts.push(j.label);
    if (j.hours && j.hours.length === 2) parts.push(j.hours[0] + ' - ' + j.hours[1]);
    const n = (j.tracks || []).length;
    parts.push(n ? n + (n === 1 ? ' TRACK' : ' TRACKS') : j.ear ? 'BY EAR' : 'NO MUSIC');
    return parts.join('  ·  ');
  }

  const ROWS = [150, 200, 240, 300, 400, 480, 600]; // seconds a row
  /** Where everything sits on the sheet, for one ratio (width / height: 0.7071 = A3, 0.75 = 18 x 24 in). */
  function layout(j, o) {
    const W = 1000, H = Math.round(1000 / ((o && o.ratio) || 0.7071));
    const x0 = 96, x1 = W - 96, y0 = 104, y1 = H - 178;
    // The night fills the sheet. The row is the shortest of these that fits the night into 36 rows, so every night
    // from about an hour to six hours lands on 28 to 36 rows (a set, being a closer look at fewer minutes, does the
    // same). The strokes keep their spacing on the sheet: `per` strokes to the bar (1 at ten minutes a row, 4 = a
    // stroke a beat at two and a half). Over six hours: ten-minute rows, as many as it takes, smaller. Under an hour:
    // a short paragraph on 24 rows. The thumbnail keeps ten-minute rows (it is cropped to the rows used anyway).
    const len = j.len > 0 ? j.len : 0;
    let rowSec = 600;
    if (!(o && o.thumb)) for (const s of ROWS) if (Math.ceil(len / s) <= 36) { rowSec = s; break; }
    const per = 600 / rowSec;
    const used = Math.max(1, Math.ceil(len / rowSec));
    const rows = Math.max(o && o.thumb ? 36 : 24, used);
    const rh = (y1 - y0) / rows;
    return { W, H, x0, x1, y0, y1, rowSec, per, rows, rh, amp: rh * 0.40, k: (x1 - x0) / rowSec, capY: H - 94, used };
  }

  /** The level by ear at a second of the night, 0-1, or null when the box wasn't listening then. Minutes are joined smoothly. */
  function levelAt(j, s) {
    const e = j.ear;
    if (!e || !e.lvl) return null;
    const x = (s + (e.off || 0)) / e.step - 0.5, i = Math.floor(x), f = x - i;
    const a = e.lvl[Math.max(0, i)], b = e.lvl[Math.min(e.lvl.length - 1, i + 1)];
    if (a == null || a < 0) return b == null || b < 0 || f < 0.5 ? null : b / 9;
    if (b == null || b < 0) return f > 0.5 ? null : a / 9;
    return (a + (b - a) * f) / 9;
  }
  const earBpm = (j, s) => { const e = j.ear; if (!e || !e.bpm) return 0; const v = e.bpm[Math.floor((s + (e.off || 0)) / e.step)]; return v > 40 ? v : 0; };

  /**
   * The picture as SVG text. o: {paper (dark ink on warm paper instead of colour on ink), ratio, caption (false = no
   * line of type: the PNG export sets its own with the page's font), thumb (cropped to the rows used, heavier strokes,
   * no caption), light (the heavier, lighter-to-draw strokes without the crop: the wall), logo (an image address or data: URI for the caption's right end, only with j.venue)}.
   */
  function stanza(j, o) {
    o = o || {};
    const P = palette(j, !!o.paper), L = layout(j, o);
    const { x0, x1, y0, rowSec, per, rh, amp, k } = L;
    const light = !!(o.thumb || o.light), sw = light ? 1.9 : 0.9, step = light ? 2 : 1; // small on screen: every other stroke, twice as heavy
    const whole = per > 1 && Number.isInteger(per);
    const lvl = s => { const v = levelAt(j, s); return v == null ? 1 : 0.4 + 0.6 * v; };
    const T = j.tracks || [];
    let body = '';
    for (const t of T) {
      const a = t[0], b = t[1], up = (t[2] & 1) === 1, tin = t[5], tout = t[6];
      const dt = 240 / (t[4] > 40 ? t[4] : 120) / per * step;
      let d = '', px = 0, py = 0, first = true;
      for (let s = a, i = 0; s < b; s += dt, i++) {
        let p = 1;
        if (tin > 1.5 && s < a + tin) p = Math.min(p, (s - a) / tin);
        if (tout > 1.5 && s > b - tout) p = Math.min(p, (b - s) / tout);
        p = p * p * (3 - 2 * p);
        let h = Math.max(0.6, amp * p * lvl(s));
        if (whole && (i * step) % per !== 0) h *= 0.72; // written large (2, 3 or 4 strokes to the bar) the downbeat stands a little taller
        const row = Math.floor(s / rowSec), x = x0 + (s - row * rowSec) * k, y = y0 + (row + 0.5) * rh + (up ? -0.8 : 0.8);
        d += first ? 'M' + f1(x) + ' ' + f1(y) : 'm' + f1(x - px) + ' ' + f1(y - py);
        d += 'v' + f1(up ? -h : h);
        first = false;
        // keep the pen where the rounded numbers put it, so errors never add up along a row
        px = +f1(x); py = +f1(y) + +f1(up ? -h : h);
      }
      if (d) body += '<path d="' + d + '" stroke="' + P.col(t) + '"/>';
    }
    // by ear: where no deck was sounding, the room's level draws the strokes, both ways from the line
    if (j.ear && j.ear.lvl) {
      let d = '';
      for (let s = 0; s < j.len;) {
        const dt = 240 / (earBpm(j, s) || 120) / per * step;
        const v = levelAt(j, s);
        if (v != null && !T.some(t => t[0] <= s && t[1] > s)) {
          const h = Math.max(0.6, amp * (0.06 + 0.94 * v));
          const row = Math.floor(s / rowSec);
          d += 'M' + f1(x0 + (s - row * rowSec) * k) + ' ' + f1(y0 + (row + 0.5) * rh - h) + 'v' + f1(h * 2);
        }
        s += dt;
      }
      if (d) body += '<path d="' + d + '" stroke="' + P.bone + '" opacity=".9"/>';
    }
    // the drops: one tall stroke each, on its track's side of the line
    let tall = '';
    for (const dr of j.drops || []) {
      const t = T.find(t => t[0] <= dr && t[1] > dr), row = Math.floor(dr / rowSec), x = x0 + (dr - row * rowSec) * k, y = y0 + (row + 0.5) * rh;
      if (t) { const up = (t[2] & 1) === 1; tall += '<path d="M' + f1(x) + ' ' + f1(y) + 'v' + f1((up ? -1 : 1) * amp * 1.9) + '" stroke="' + P.col(t) + '"/>'; }
      else tall += '<path d="M' + f1(x) + ' ' + f1(y - amp * 1.3) + 'v' + f1(amp * 2.6) + '" stroke="' + P.bone + '"/>';
    }
    // a set change: a small tick in the margin, level with its row
    let ticks = '';
    if ((j.sets || []).length > 1) for (const s of j.sets) {
      const row = Math.floor(s[0] / rowSec), y = y0 + (row + 0.5) * rh;
      ticks += 'M' + f1(x0 - 30) + ' ' + f1(y) + 'h14';
    }
    // more than music, quietly (#185), never in the thumbnail: crew calls (rings) and cue GOs (ticks) in the right
    // margin, level with their row, at most four of each a row; the planned MUSIC OFF, a fine double bar on its row
    let marks = '';
    if (!o.thumb) {
      const inRow = {}, at = (v, kind) => {
        if (!(v >= 0) || v > L.rows * rowSec) return null;
        const row = Math.min(L.rows - 1, Math.floor(v / rowSec)), key = kind + row, n = inRow[key] = (inRow[key] || 0) + 1;
        return n > 4 ? null : { n, row, y: y0 + (row + 0.5) * rh };
      };
      for (const v of j.calls || []) { const m = at(+v, 'c'); if (m) marks += 'M' + f1(x1 + 13 + m.n * 7.5) + ' ' + f1(m.y) + 'a2.2 2.2 0 1 0 4.4 0a2.2 2.2 0 1 0 -4.4 0'; }
      for (const v of j.cues || []) { const m = at(+v, 'q'); if (m) marks += 'M' + f1(x1 + 22 + Math.min(4, inRow['c' + m.row] || 0) * 7.5 + m.n * 5) + ' ' + f1(m.y - 4) + 'v8'; } // after that row's rings
      const off = +j.off;
      if (j.off != null && off >= 0 && off < L.rows * rowSec) {
        const row = Math.floor(off / rowSec), x = x0 + (off - row * rowSec) * k, y = y0 + (row + 0.5) * rh, hh = rh * 0.5;
        marks += 'M' + f1(x) + ' ' + f1(y - hh) + 'v' + f1(hh * 2) + 'M' + f1(x + 3.2) + ' ' + f1(y - hh) + 'v' + f1(hh * 2);
      }
    }
    let out = '<g fill="none" stroke-width="' + sw + '" stroke-linecap="round">' + body + '</g>';
    if (tall) out += '<g fill="none" stroke-width="' + (light ? 1.9 : 1.1) + '" stroke-linecap="round">' + tall + '</g>';
    if (ticks) out += '<path d="' + ticks + '" stroke="' + P.bone + '" stroke-width="0.9" opacity=".55" fill="none"/>';
    if (marks) out += '<path d="' + marks + '" stroke="' + P.bone + '" stroke-width="0.9" opacity=".5" fill="none"/>';
    let vb = '0 0 ' + L.W + ' ' + L.H, w = L.W, h = L.H;
    if (o.thumb) { // only the rows the night used (at least six), with a small margin
      const rowsShown = Math.max(6, L.used), top = y0 - 16, hh = rowsShown * rh + 32;
      vb = (x0 - 40) + ' ' + f1(top) + ' ' + (x1 - x0 + 80) + ' ' + f1(hh); w = x1 - x0 + 80; h = Math.round(hh);
    } else if (o.caption !== false) {
      const c = captionAt(L);
      out += '<text x="' + c.x + '" y="' + c.y + '" font-family=\'' + FONT + '\' font-size="' + c.size + '" letter-spacing="' + c.spacing + '" fill="' + P.bone + '" opacity="' + c.opacity + '">' + esc(caption(j)) + '</text>';
      if (o.logo && j.venue) out += '<image href="' + esc(o.logo) + '" x="' + (x1 - 120) + '" y="' + (c.y - 30) + '" width="120" height="40" preserveAspectRatio="xMaxYMid meet"/>';
    }
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="' + vb + '" width="' + w + '" height="' + h + '"><rect x="-10" y="-10" width="' + (L.W + 20) + '" height="' + (L.H + 20) + '" fill="' + P.ground + '"/>' + out + '</svg>';
  }
  /** Where the caption sits (the PNG export draws the same line with the page's own font). */
  const captionAt = L => ({ x: L.x0, y: L.capY, size: 12.5, spacing: 1.5, opacity: 0.74 });

  // ======================================== RECORD (#188) ========================================
  // THE NIGHT, PRESSED. The night is cut as one record: it starts at the rim at twelve o'clock and winds in, clockwise,
  // to the label at the end, every turn the same length of time (like a record turning at one speed, so the end of the
  // night, near the middle, is packed tight and glows). Every bar of music is one fine stroke across the groove, so tempo
  // is how close the strokes sit. Odd decks reach out from the groove, even decks in. A track swells in over its mix and
  // tapers out; while two tracks play together both reach far, so every blend is a wide bright band and a cut is a hard
  // edge. The box's drop picks are the flares that break out past the rest. Silence is an empty groove. A night heard
  // only BY EAR is drawn by its loudness in bone. Under the record, one hairline: the night left to right in its
  // colours, with the set changes, crew calls, cues, the planned MUSIC OFF and the clock's hours marked on it, quietly.

  /** sin and cos of a fraction of a turn, from + - * only, so every browser draws the same numbers (#188). */
  function sincos(f) {
    f -= Math.floor(f);
    const q = Math.round(f * 4), r = (f - q / 4) * 2 * Math.PI, r2 = r * r;
    const s = r * (1 - r2 / 6 * (1 - r2 / 20 * (1 - r2 / 42 * (1 - r2 / 72 * (1 - r2 / 110)))));
    const c = 1 - r2 / 2 * (1 - r2 / 12 * (1 - r2 / 30 * (1 - r2 / 56 * (1 - r2 / 90 * (1 - r2 / 132)))));
    switch (q & 3) { case 0: return [s, c]; case 1: return [c, -s]; case 2: return [-s, -c]; default: return [-c, s]; }
  }
  /** Where the record sits on the sheet, for one ratio. Tonight's record is cut for the next half hour, so it only
   * re-flows every 30 minutes (the rest of its grooves wait, empty); a finished night is cut to its own length. */
  function disc(j, o) {
    const W = 1000, H = Math.round(1000 / ((o && o.ratio) || 0.7071));
    const len = j.len > 0 ? +j.len : 0;
    const C = j.live || !len ? Math.max(1800, Math.ceil(len / 1800) * 1800) : len;
    const turns = Math.max(14, Math.min(24, Math.round(C / 600)));
    const Ro = 390, Ri = 100;
    return { W, H, len, C, turns, Ro, Ri, cx: 500, cy: Math.round(H * 0.425), g: (Ro - Ri) / turns, turnSec: C / turns, x0: 96, x1: 904, capY: H - 94, stripY: H - 236 };
  }
  /** How loud a track is at second s, 0-1: it swells in over its mix and tapers out (a cut in is a two-second edge). */
  function swell(t, s) {
    if (!(s >= t[0] && s < t[1])) return 0;
    let p = 1;
    if (t[5] > 1.5) { if (s < t[0] + t[5]) p = (s - t[0]) / t[5]; } else p = Math.min(1, (s - t[0]) / 2);
    if (t[6] > 1.5 && s > t[1] - t[6]) p = Math.min(p, (t[1] - s) / t[6]);
    return p * p * (3 - 2 * p);
  }
  const num = v => typeof v === 'number' && isFinite(v);

  function record(j, o) {
    o = o || {};
    const P = palette(j, !!o.paper, true), D = disc(j, o), T = (j.tracks || []).filter(t => Array.isArray(t) && num(+t[0]) && num(+t[1]));
    const { cx, cy, Ro, Ri, g, C, turnSec, len } = D;
    const light = !!o.light, step = light ? 2 : 1;
    const lvl = s => { const v = levelAt(j, s); return v == null ? 1 : 0.45 + 0.55 * v; };
    const rad = s => Ro - (Ro - Ri) * Math.min(1, s / C);
    const pt = (s, dr) => { const r = rad(s) + dr, sc = sincos(s / turnSec); return f1(cx + r * sc[0]) + ' ' + f1(cy - r * sc[1]); };
    const seg = (s, a, b) => 'M' + pt(s, a) + 'L' + pt(s, b);
    if (o.thumb) return thumb(j, o, P, T, D);
    // a stroke a bar; a short record is cut finer (two, three or four strokes to the bar), so the strokes sit about
    // two and a half units apart (or more) along the groove on every record at 120 BPM. Set by the record's length only: a faster night
    // is still denser than a slower one of the same length, and silence stays an empty groove.
    const want = 2 * Math.PI * (Ro + Ri) / 2 * D.turns / 2.6 / (C / 2);
    const per = Math.max(1, Math.min(4, Math.floor(want)));
    // which tracks overlap which: a blend reaches far on both decks
    const near = T.map(t => T.filter(u => u !== t && u[0] < t[1] && u[1] > t[0]));
    const paths = {}; // by ring band (strokes get finer toward the label) and colour: a few dozen paths for the whole night
    const add = (band, col, d) => { const key = band + col; paths[key] = (paths[key] || '') + d; };
    T.forEach((t, n) => {
      const up = (+t[2] & 1) === 1, dt = 240 / (t[4] > 40 ? t[4] : 120) / per * step, col = P.col(t);
      for (let s = +t[0]; s < t[1]; s += dt) {
        const e = swell(t, s);
        let m = 0;
        for (const u of near[n]) { const f = swell(u, s); if (f > 0) m += Math.sqrt(e * f); }
        const v = (e * 0.5 + Math.min(1, m) * 1.2) * lvl(s), L = g * (0.22 + 1.75 * v);
        add(Math.min(3, Math.floor(4 * s / C)), col, seg(s, up ? 0.5 : -0.5, up ? L : -L));
      }
    });
    // by ear: where no deck was sounding, the room's level draws the strokes, both ways across the groove
    if (j.ear && j.ear.lvl) {
      for (let s = 0; s < len;) {
        const v = levelAt(j, s);
        if (v != null && !T.some(t => t[0] <= s && t[1] > s)) { const L = g * (0.14 + 1.25 * v * v); add(Math.min(3, Math.floor(4 * s / C)), P.bone, seg(s, -L, L)); }
        s += 240 / (earBpm(j, s) || 120) / (per > 1 ? 2 : 1) * step;
      }
    }
    const sw = (light ? 1.7 : 1.05), op = o.paper ? 0.7 : 0.55;
    let body = '';
    for (let band = 0; band < 4; band++) {
      let p = '';
      for (const key of Object.keys(paths).filter(k => k[0] === String(band)).sort()) p += '<path d="' + paths[key] + '" stroke="' + key.slice(1) + '"/>';
      if (p) body += '<g stroke-width="' + Math.round(sw * (1 - band * 0.13) * 100) / 100 + '">' + p + '</g>';
    }
    // the drops: flares that break out past the rest, in their track's colour
    let flares = '';
    for (const dr of j.drops || []) {
      const s = +dr; if (!(s >= 0 && s <= C)) continue;
      const t = T.find(t => t[0] <= s && t[1] > s);
      flares += '<path d="' + seg(s, g * 0.6, Math.min(g * 6.2, 74)) + '" stroke="' + (t ? P.col(t) : P.bone) + '"/>';
    }
    let out = '<circle cx="' + cx + '" cy="' + cy + '" r="' + f1(Ro + g * 1.6) + '" fill="' + (o.paper ? '#ebe6dc' : '#111113') + '"/>';
    let grooves = '';
    for (let n = 0; n < D.turns; n++) grooves += '<circle cx="' + cx + '" cy="' + cy + '" r="' + f1(Ro - g * (n + 0.5)) + '"/>';
    out += '<g fill="none" stroke="' + P.bone + '" stroke-opacity=".05" stroke-width=".5">' + grooves + '</g>';
    if (body) out += '<g fill="none" stroke-linecap="round" stroke-opacity="' + op + '">' + body + '</g>';
    if (flares) out += '<g fill="none" stroke-linecap="round" stroke-width="' + (light ? 1.9 : 1.25) + '" stroke-opacity=".95">' + flares + '</g>';
    out += '<circle cx="' + cx + '" cy="' + cy + '" r="' + f1(Ri - g * 1.5) + '" fill="none" stroke="' + P.bone + '" stroke-opacity=".18" stroke-width=".7"/>';
    out += '<circle cx="' + cx + '" cy="' + cy + '" r="2.2" fill="' + P.bone + '" fill-opacity=".6"/>';
    out += strip(j, o, P, T, D);
    if (o.caption !== false) {
      const c = captionAt(D);
      out += '<text x="' + c.x + '" y="' + c.y + '" font-family=\'' + FONT + '\' font-size="' + c.size + '" letter-spacing="' + c.spacing + '" fill="' + P.bone + '" opacity="' + c.opacity + '">' + esc(caption(j)) + '</text>';
      if (o.logo && j.venue) out += '<image href="' + esc(o.logo) + '" x="' + (D.x1 - 120) + '" y="' + (c.y - 30) + '" width="120" height="40" preserveAspectRatio="xMaxYMid meet"/>';
    }
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + D.W + ' ' + D.H + '" width="' + D.W + '" height="' + D.H + '"><rect x="-10" y="-10" width="' + (D.W + 20) + '" height="' + (D.H + 20) + '" fill="' + P.ground + '"/>' + out + '</svg>';
  }

  /** The hairline under the record: the night left to right in its colours, and the marks above it, quietly. */
  function strip(j, o, P, T, D) {
    const off = +j.off, hasOff = j.off != null && off >= 0 && off <= D.len + 3600;
    const span = Math.max(D.C, hasOff ? off + 60 : 0), k = (D.x1 - D.x0) / span, y = D.stripY, X = s => f1(D.x0 + s * k);
    let out = '<path d="M' + D.x0 + ' ' + y + 'H' + X(D.C) + '" stroke="' + P.bone + '" stroke-opacity=".14" stroke-width=".6"/>';
    const by = {};
    for (const t of T) { const c = P.col(t); by[c] = (by[c] || '') + 'M' + X(Math.max(0, t[0])) + ' ' + y + 'H' + X(Math.min(span, t[1])); }
    let bands = '';
    for (const c of Object.keys(by).sort()) bands += '<path d="' + by[c] + '" stroke="' + c + '"/>';
    if (j.ear && j.ear.lvl) {
      let d = '';
      for (let s = 0; s < D.len; s += 20) { const v = levelAt(j, s); if (v != null && !T.some(t => t[0] <= s && t[1] > s)) d += 'M' + X(s) + ' ' + f1(y - 0.4 - 2.4 * v) + 'v' + f1(0.8 + 4.8 * v); }
      if (d) bands += '<path d="' + d + '" stroke="' + P.bone + '" stroke-width=".8" stroke-opacity=".8"/>';
    }
    if (bands) out += '<g stroke-width="2.2" fill="none">' + bands + '</g>';
    if (o.light) return out;
    // the clock's hours, under the line
    let marks = '';
    const hm = /^(\d\d):(\d\d)$/.exec((j.hours && j.hours[0]) || '');
    if (hm) for (let s = ((60 - +hm[2]) % 60) * 60; s <= span; s += 3600) marks += 'M' + X(s) + ' ' + (y + 6) + 'v3.5';
    if (marks) out += '<path d="' + marks + '" stroke="' + P.bone + '" stroke-opacity=".32" stroke-width=".7"/>';
    // above it: a set change is a tick, a crew call a small ring, a cue's GO a taller tick; MUSIC OFF a double bar
    let m = '';
    if ((j.sets || []).length > 1) for (const st of j.sets) if (num(+st[0])) m += 'M' + X(+st[0]) + ' ' + (y - 9) + 'v5';
    let last = -9;
    for (const v of (Array.isArray(j.calls) ? j.calls : []).map(Number).filter(v => v >= 0 && v <= span).sort((a, b) => a - b)) {
      const x = D.x0 + v * k; if (x - last < 3) continue; last = x;
      m += 'M' + f1(x - 2.2) + ' ' + (y - 16) + 'a2.2 2.2 0 1 0 4.4 0a2.2 2.2 0 1 0 -4.4 0';
    }
    last = -9;
    for (const v of (Array.isArray(j.cues) ? j.cues : []).map(Number).filter(v => v >= 0 && v <= span).sort((a, b) => a - b)) {
      const x = D.x0 + v * k; if (x - last < 2) continue; last = x;
      m += 'M' + f1(x) + ' ' + (y - 28) + 'v7';
    }
    if (hasOff) m += 'M' + X(off) + ' ' + (y - 7) + 'v14M' + f1(D.x0 + off * k + 2.6) + ' ' + (y - 7) + 'v14';
    if (m) out += '<path d="' + m + '" fill="none" stroke="' + P.bone + '" stroke-opacity=".5" stroke-width=".9"/>';
    return out;
  }

  /** The thumbnail: the record unrolled into one wide strip (odd decks up, even down, blends tall, drops taller). */
  function thumb(j, o, P, T, D) {
    const span = D.C, Wt = 1000, Ht = 110, mid = 55, k = Wt / span, dt = span / 480;
    const paths = {};
    const near = T.map(t => T.filter(u => u !== t && u[0] < t[1] && u[1] > t[0]));
    T.forEach((t, n) => {
      const up = (+t[2] & 1) === 1, col = P.col(t);
      for (let s = Math.ceil(t[0] / dt) * dt; s < t[1]; s += dt) {
        const e = swell(t, s); let m = 0;
        for (const u of near[n]) { const f = swell(u, s); if (f > 0) m += Math.sqrt(e * f); }
        const h = 3 + 30 * Math.min(1.3, e * 0.5 + Math.min(1, m) * 1.2);
        paths[col] = (paths[col] || '') + 'M' + f1(s * k) + ' ' + f1(mid + (up ? -1 : 1)) + 'v' + f1(up ? -h : h);
      }
    });
    if (j.ear && j.ear.lvl) for (let s = 0; s < D.len; s += dt) {
      const v = levelAt(j, s); if (v == null || T.some(t => t[0] <= s && t[1] > s)) continue;
      const h = 3 + 26 * v; paths[P.bone] = (paths[P.bone] || '') + 'M' + f1(s * k) + ' ' + f1(mid - h) + 'v' + f1(2 * h);
    }
    let body = '';
    for (const c of Object.keys(paths).sort()) body += '<path d="' + paths[c] + '" stroke="' + c + '"/>';
    let tall = '';
    for (const dr of j.drops || []) { const s = +dr; if (s >= 0 && s <= span) tall += 'M' + f1(s * k) + ' ' + (mid - 46) + 'v92'; }
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-8 0 ' + (Wt + 16) + ' ' + Ht + '" width="' + (Wt + 16) + '" height="' + Ht + '"><rect x="-10" y="-10" width="' + (Wt + 30) + '" height="' + (Ht + 20) + '" fill="' + P.ground + '"/>' +
      '<g fill="none" stroke-width="1.1" stroke-opacity=".8">' + body + '</g>' + (tall ? '<path d="' + tall + '" stroke="' + P.bone + '" stroke-opacity=".4" stroke-width=".9"/>' : '') + '</svg>';
  }

  /** The picture in the style asked for: RECORD (the default, #188) or STANZA (#183). */
  const STYLES = ['record', 'stanza'];
  const styleOf = o => (o && STYLES.indexOf(o.style) > 0) ? o.style : 'record';
  function svg(j, o) { return styleOf(o) === 'stanza' ? stanza(j, o) : record(j, o); }
  /** Where the sheet's parts sit in that style (the PNG export sets the caption there). */
  const sheet = (j, o) => styleOf(o) === 'stanza' ? layout(j, o) : disc(j, o);

  return { svg, sheet, recordHue, record, stanza, STYLES, styleOf, disc, caption, captionAt, layout, palette, levelAt, id, oklch, sincos, FONT, INK, BONE, PAPER, PAPER_INK };
})();
if (typeof module !== 'undefined') module.exports = Piece;
