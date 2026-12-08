'use strict';
// THE PIECE (DECISIONS #183): one picture per night, drawn from that night's own numbers (GET /api/piece).
//
// The idea, one sentence: THE NIGHT, WRITTEN OUT. The sheet is read like a page: rows of ten minutes, left to right,
// top to bottom, at true scale. Every bar of music is one stroke, so tempo is how close the strokes sit. A track is a
// run of strokes in the colour of its musical key; it swells in over its mix and tapers out as the next one takes
// over, so a long blend is two long tapers passing each other and a cut is a blunt end. Odd decks grow up from the
// line, even decks down. Silence is bare paper. A night heard only BY EAR is drawn by its loudness, in bone, with no
// colour (there is no key to colour it). The box's drop picks are the tall strokes. A set change is a small tick in
// the margin. The caption is one line: night number, date, hours, tracks.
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
  const id = j => hash(JSON.stringify([j.night, j.set || 0, j.len, j.tracks, j.ear && j.ear.lvl, j.drops])).toString(16).padStart(8, '0');

  /**
   * The night's palette. Not a rainbow: the night's most-played key sets the home colour, and every other key sits a
   * small step away from it for each step round the Camelot wheel (13 degrees, so even the far side of the wheel is
   * a neighbour colour, not a clash). Minor keys are deeper, major keys lighter. A night where the players knew few
   * keys is coloured by tempo instead, in a short arc round its own middle tempo. No key and no tempo: bone.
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
    const mid = bpms[bpms.length >> 1], base = (mid * 2.4) % 360;
    return { ground, bone, by: 'tempo', col: t => t[4] > 0 ? tone((t[2] & 1) === 0, base + Math.max(-70, Math.min(70, (t[4] - mid) * 1.6))) : bone };
  }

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

  /** Where everything sits on the sheet, for one ratio (width / height: 0.7071 = A3, 0.75 = 18 x 24 in). */
  function layout(j, o) {
    const W = 1000, H = Math.round(1000 / ((o && o.ratio) || 0.7071));
    const x0 = 96, x1 = W - 96, y0 = 104, y1 = H - 178;
    const detail = !!j.set;
    // a night: ten minutes a row, a stroke a bar. A set is a closer look: two and a half minutes a row and a stroke a
    // beat (up to 90 minutes), five minutes and two strokes a bar (up to three hours), so its ribbons stay as wide.
    const rowSec = !detail ? 600 : j.len <= 5400 ? 150 : j.len <= 10800 ? 300 : 600;
    const per = 600 / rowSec;
    const rows = Math.max(detail ? 24 : 36, Math.ceil((j.len || 0) / rowSec)); // six hours (or one) fill the sheet; longer nights get smaller rows
    const rh = (y1 - y0) / rows;
    return { W, H, x0, x1, y0, y1, rowSec, per, rows, rh, amp: rh * 0.40, k: (x1 - x0) / rowSec, capY: H - 94, used: Math.max(1, Math.ceil((j.len || 0) / rowSec)) };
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
        if (per > 1 && (i * step) % per !== 0) h *= 0.72; // in a set's detail the downbeat stands a little taller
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
    let out = '<g fill="none" stroke-width="' + sw + '" stroke-linecap="round">' + body + '</g>';
    if (tall) out += '<g fill="none" stroke-width="' + (light ? 1.9 : 1.1) + '" stroke-linecap="round">' + tall + '</g>';
    if (ticks) out += '<path d="' + ticks + '" stroke="' + P.bone + '" stroke-width="0.9" opacity=".55" fill="none"/>';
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
