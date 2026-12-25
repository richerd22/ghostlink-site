'use strict';
/*
 * #279 OVERVIEW (DECKS, Dec 25; from the Dec 24 night: "a zoomed out is nice if you can have it too ... bottom of page
 * as option ... Or top. Maybe u can drag it around / turn off"). One strip on DECKS with every loaded deck's WHOLE
 * track, like a CDJ's overview: the played part dimmed, the playhead, the sections, cue points, the drops the box
 * found, the deck number and the time left. The scrolling waveform above stays exactly as it was.
 *
 * A LAYOUT choice of this phone (saved like the rest of LAYOUT, in this browser): OFF (the default) / TOP / BOTTOM.
 * Drag the strip's grip to the other edge (a tap on the grip flips it too); the x turns it off.
 * Light on CPU: Waves.overview draws each track's waveform once per track and size, then only the playhead and the
 * played shade when they move a pixel. This file only adds the drop marks, the deck number and the time.
 * Own file: without it DECKS is exactly as before. Reads app.js's globals (S, DV, position, waveOpt, mmss) inside
 * functions only.
 */
const Overview = (() => {
  const KEY = 'ovStrip';
  const EDGES = ['off', 'top', 'bottom'];
  const END_S = 30;

  /** A stored or linked value: top / bottom / off (anything else is off). */
  function edgeOf(v) { return EDGES.includes(String(v)) ? String(v) : 'off'; }
  /** Where a drag let go: the top half of the window is TOP, the rest BOTTOM. */
  function dropAt(y, h) { return y < h / 2 ? 'top' : 'bottom'; }
  /** The decks the strip shows: loaded, not hidden in WHICH DECKS, in player order. */
  function rowsFor(decks, hide) {
    return Object.keys(decks || {}).map(Number).filter(p => {
      const d = decks[p];
      return d && d.load === 'LOADED' && !(hide || []).includes(p);
    }).sort((a, b) => a - b);
  }
  /** Time left as the deck plays it (pitch counted): -3:12; '' without a length. */
  function left(d, pos, fmt) {
    if (!d || !(d.durationMs > 0)) return '';
    return '-' + fmt((d.durationMs - pos) / (1 + (d.pitch || 0) / 100));
  }
  /** In the last 30 s of a playing, not looping track (the players' end warning; the time goes amber). */
  function ending(d, pos) {
    return !!d && d.playing && d.durationMs > 0 && !(d.info && d.info.looping)
      && (d.durationMs - pos) / (1 + (d.pitch || 0) / 100) < END_S * 1000;
  }
  /** The box's drops for this track (#192), as [{ms, sure}], or []. */
  function dropsFor(all, d) {
    const p = all && d ? all[d.player] : null;
    if (!p || p.trackKey !== d.trackKey || p.off) return [];
    return (p.drops || []).filter(x => x && x.ms >= 0).map(x => ({ ms: x.ms, sure: x.level === 'hi' }));
  }

  if (typeof document === 'undefined' || typeof S === 'undefined') return { edgeOf, dropAt, rowsFor, left, ending, dropsFor };

  const pref = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } };
  let edge = edgeOf(pref(KEY));
  { const q = new URLSearchParams(location.search).get('overview'); if (q === 'top' || q === 'bottom' || q === 'off') edge = q; } // a booth link can carry it
  const strip = document.createElement('div');
  strip.id = 'ovStrip';
  strip.className = 'ov-strip';
  strip.hidden = true;
  strip.innerHTML = '<div class="ov-grip" title="Drag to the top or the bottom (tap: the other edge)" role="button" tabindex="0" aria-label="Move the overview to the other edge"></div>'
    + '<div class="ov-rows"></div><button type="button" class="ov-x" title="Turn the overview off (LAYOUT turns it back on)" aria-label="Turn the overview off">&times;</button>';
  const rowsEl = strip.querySelector('.ov-rows'), grip = strip.querySelector('.ov-grip');
  const rows = {}; // player: { el, c, t, txt, drops }

  function place() {
    const sec = document.getElementById('decks');
    if (!sec) return;
    strip.classList.toggle('top', edge === 'top');
    strip.classList.toggle('bottom', edge === 'bottom');
    if (edge === 'top') { const at = document.getElementById('setTimeDecks') || document.getElementById('stack'); sec.insertBefore(strip, at); }
    else if (edge === 'bottom') sec.appendChild(strip);
    else strip.remove();
    document.querySelectorAll('#layoutPanel [data-ov] button').forEach(b => b.classList.toggle('on', b.dataset.v === edge));
    refit();
  }
  function set(v) { edge = edgeOf(v); pref(KEY, edge); place(); }
  function refit() { try { if (typeof FIT !== 'undefined') FIT.sig = ''; } catch (e) { /* no FIT: nothing to refit */ } }

  document.querySelectorAll('#layoutPanel [data-ov]').forEach(g => g.addEventListener('click', e => {
    const b = e.target.closest('button'); if (b) set(b.dataset.v);
  }));
  strip.querySelector('.ov-x').addEventListener('click', () => set('off'));
  // Drag the grip: the strip follows the finger, and lands on the nearer edge. A tap (under 6 px) flips it.
  let drag = null;
  grip.addEventListener('pointerdown', e => {
    drag = { y: e.clientY, id: e.pointerId, moved: false };
    try { grip.setPointerCapture(e.pointerId); } catch (x) { /* fine without */ }
    e.preventDefault();
  });
  grip.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    const dy = e.clientY - drag.y;
    if (Math.abs(dy) > 6) drag.moved = true;
    if (drag.moved) { strip.classList.add('dragging'); strip.style.transform = 'translateY(' + Math.round(dy) + 'px)'; }
  });
  const end = e => {
    if (!drag || e.pointerId !== drag.id) return;
    const moved = drag.moved;
    drag = null;
    strip.classList.remove('dragging'); strip.style.transform = '';
    if (e.type === 'pointercancel') return;
    set(moved ? dropAt(e.clientY, innerHeight) : edge === 'top' ? 'bottom' : 'top');
  };
  grip.addEventListener('pointerup', end);
  grip.addEventListener('pointercancel', end);
  grip.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); set(edge === 'top' ? 'bottom' : 'top'); } });
  if (typeof ResizeObserver === 'function') new ResizeObserver(refit).observe(strip); // EVERY DECK FITS makes room for it

  function row(p) {
    let r = rows[p];
    if (r) return r;
    const el = document.createElement('div');
    el.className = 'ov-row';
    el.dataset.player = p;
    el.innerHTML = '<b class="ov-n"></b><canvas></canvas><span class="ov-t"></span>';
    el.querySelector('.ov-n').textContent = +p === 9 ? 'BOX' : String(p);
    r = rows[p] = { el, c: el.querySelector('canvas'), t: el.querySelector('.ov-t'), txt: null, drops: '' };
    const after = [...rowsEl.children].find(x => +x.dataset.player > p);
    rowsEl.insertBefore(el, after || null);
    return r;
  }

  /** The box's drops: a small mark at the bottom, white when SURE, grey when MAYBE. */
  function drawDrops(c, ds, d) {
    if (!ds.length || !(d.durationMs > 0) || !c.width) return;
    const g = c.getContext('2d'), W = c.width, H = c.height, r = (typeof devicePixelRatio !== 'undefined' && devicePixelRatio) || 1;
    const s = Math.max(3 * r, Math.round(H * .28));
    for (const x of ds) {
      const px = Math.round(x.ms / d.durationMs * W);
      g.fillStyle = x.sure ? '#fff' : '#8a8a8a';
      g.beginPath(); g.moveTo(px - s * .8, H); g.lineTo(px + s * .8, H); g.lineTo(px, H - s); g.closePath(); g.fill();
    }
  }

  /** Each frame (app.js's frame): place the playheads. Nothing moves unless a pixel or a second changed. */
  function frame() {
    if (edge === 'off' || !strip.isConnected) return;
    if (typeof decksHidden !== 'undefined' && decksHidden) return;
    let mix = false;
    try { mix = typeof MixView !== 'undefined' && MixView.showing(); } catch (e) { mix = false; }
    const want = mix ? [] : rowsFor(S.decks, DV.hide);
    for (const p in rows) if (!want.includes(+p)) { rows[p].el.remove(); delete rows[p]; }
    if (strip.hidden !== !want.length) { strip.hidden = !want.length; refit(); }
    for (const p of want) {
      const d = S.decks[p], r = row(p), pos = position(d), w = S.waves[p];
      r.el.classList.toggle('stopped', !d.playing);
      r.el.classList.toggle('air', !!(d.onAir && d.playing));
      const txt = left(d, pos, mmss), late = ending(d, pos);
      if (r.txt !== txt) { r.txt = txt; r.t.textContent = txt; }
      if (r.late !== late) { r.late = late; r.t.classList.toggle('end', late); }
      if (w && w.key === d.trackKey && w.overview && w.overview.length) {
        const ds = dropsFor(S.drops, d), dsig = d.trackKey + '|' + ds.map(x => x.ms + (x.sure ? 's' : 'm')).join();
        if (r.drops !== dsig && r.c._ov) r.c._ov.drawn = ''; // new drops: draw again
        r.drops = dsig;
        const before = r.c._ov ? r.c._ov.drawn : null;
        Waves.overview(r.c, w, pos, d, waveOpt(d));
        if (r.c._ov && r.c._ov.drawn !== before) drawDrops(r.c, ds, d);
      } else {
        Waves.wait(r.c, waveOpt(d));
        r.drops = '';
      }
    }
  }

  place();
  return { edgeOf, dropAt, rowsFor, left, ending, dropsFor, frame, set, edge: () => edge, el: strip };
})();
if (typeof module !== 'undefined') module.exports = Overview;
