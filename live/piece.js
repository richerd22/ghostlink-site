'use strict';
// THE PIECE (DECISIONS #183): one picture per night, drawn from that night's own numbers (GET /api/piece).
//
// The idea, one sentence: THE NIGHT, WRITTEN OUT. The sheet is read like a page: rows of equal time, left to right,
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
// The pages that show it are piecepage.js (piece.html) and piecethumb.js (the dashboard's quiet thumbnails).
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

  /**
   * The night's palette. Not a rainbow: the night's most-played key sets the home colour, and every other key sits a
   * small step away from it for each step round the Camelot wheel (13 degrees, so even the far side of the wheel is
   * a neighbour colour, not a clash). Minor keys are deeper, major keys lighter. A night where the players knew few
   * keys is coloured by tempo instead (#185): an arc of related colours from the night's slowest track to its
   * fastest, spread by rank, so a night that sat within a few BPM still uses the whole arc instead of one flat
   * colour with a few strays. Its home colour is the most-played key the players did know (three or more), else the
   * night's middle tempo. Decks that grow up are lighter, decks that grow down deeper. No key and no tempo: bone.
   */
  function palette(j, paper) {
    const T = j.tracks || [], keyed = T.filter(t => t[3] >= 0);
    const ground = paper ? PAPER : INK, bone = paper ? PAPER_INK : BONE;
    const tone = (minor, hue) => paper ? oklch(minor ? 0.46 : 0.56, 0.13, hue) : oklch(minor ? 0.72 : 0.84, minor ? 0.125 : 0.10, hue);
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
  function svg(j, o) {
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

  return { svg, caption, captionAt, layout, palette, levelAt, id, oklch, FONT, INK, BONE, PAPER, PAPER_INK };
})();
if (typeof module !== 'undefined') module.exports = Piece;
