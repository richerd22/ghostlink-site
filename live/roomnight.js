'use strict';
/*
 * THE ROOM (DECISIONS #230; core/EarNight.room, GET /api/room/night). a club Dec 15 was a laptop night: no decks, the
 * sound card on the mixer, a HARD STOP panel's mic in the booth. Richard: the panel's SOUND page (LEQ, the loudest ten
 * minutes) "SICK now. Need more like this". The box already kept the night minute by minute; this shows it:
 *   - NOW (always, once there is something) and DECKS (when no deck is in focus): THE ROOM card. The room now (the
 *     panel's mic, dB) and its average over the last 30 minutes (LEQ, the way a sound meter adds it up), 30 bars (one a
 *     minute, oldest at the left, gaps = quiet), the loudest ten minutes tonight, this set's numbers (BPM by ear, the
 *     room's average, its loudest ten), and the BPM by ear over the whole night as a line.
 *   - CREW SCREEN: a fourth row, THE ROOM.
 *   - TV (by ear only): the BPM line over the night under the big BPM. No dB on the public TV (the room level is the
 *     crew's, as everywhere else).
 * No panel: SOUND IN's loudness (LUFS) stands in for the room, and says so. Never a title. Text nodes and SVG only.
 * Optional: without this file nothing changes.
 */
const RoomNight = (() => {
  const two = n => String(n).padStart(2, '0');
  const hm = (ms, skew) => { const d = new Date(ms + (skew || 0)); return two(d.getHours()) + ':' + two(d.getMinutes()); };
  const r0 = v => v == null ? null : Math.round(v);

  /** The 30 bars as heights 0..1 (null = a quiet minute) and whether each is loud (100 dB+ in the room). Pure. */
  function bars(r) {
    const room = r && r.src === 'room';
    const lo = room ? 85 : -35, hi = room ? 112 : -5;
    return ((r && r.last) || []).map(m => {
      const v = room ? m.room : m.lufs;
      if (v == null) return null;
      return { h: Math.max(0.04, Math.min(1, (v - lo) / (hi - lo))), loud: room ? v >= 100 : v >= -9 };
    });
  }

  /** The BPM line over the night as points x 0..1 (time), y 0..1 (60-180 BPM), and the night's low / high. Pure. */
  function line(r) {
    const pts = (r && r.bpm) || [];
    if (pts.length < 2) return null;
    const a = pts[0].at, z = pts[pts.length - 1].at, span = Math.max(60000, z - a);
    let lo = Infinity, hi = -Infinity;
    for (const p of pts) { lo = Math.min(lo, p.bpm); hi = Math.max(hi, p.bpm); }
    return { pts: pts.map(p => ({ x: (p.at - a) / span, y: Math.max(0, Math.min(1, (p.bpm - 60) / 120)) })), lo: Math.round(lo), hi: Math.round(hi), from: a, to: z };
  }

  /** A set's silence: a gap this long or longer starts a new set (a changeover); shorter is a stop inside a set. */
  const SET_GAP_MS = 120000;
  /** #259: the by-ear parts joined into sets: [{from, to, dj, parts}]. Pure. */
  function sets(parts) {
    const out = [];
    for (const p of parts || []) {
      const cur = out[out.length - 1];
      const fresh = !cur || p.why === 'start' || p.why === 'lineup' || (p.why === 'silence' && (p.gapMs == null || p.gapMs >= SET_GAP_MS));
      if (fresh) out.push({ from: p.from, to: p.to, dj: p.dj || null, parts: 1 });
      else { cur.to = p.to; cur.parts++; if (!cur.dj && p.dj) cur.dj = p.dj; }
    }
    return out;
  }

  /** What the card says, or null (nothing heard tonight). r = /api/room/night. Pure. */
  function view(r, skew) {
    if (!r || r.none) return null;
    const room = r.src === 'room', unit = room ? ' dB' : ' LUFS';
    const nowDb = r.now && typeof r.now.db === 'number' ? Math.round(r.now.db) : null;
    const out = { head: 'THE ROOM', big: null, sub: [], facts: [], note: '' };
    if (nowDb != null) out.big = nowDb + ' dB';
    else if (!room && typeof r.lineNow === 'number' && r.lineNow > -70) out.big = Math.round(r.lineNow) + ' LUFS';
    if (room && r.leq30 != null) out.sub.push('LEQ 30 MIN ' + r0(r.leq30) + ' dB');
    else if (!room && r.lufs30 != null) out.sub.push('LAST 30 MIN ' + r0(r.lufs30) + ' LUFS');
    const l = r.loud10;
    if (l) out.facts.push(['LOUDEST 10 MIN', r0(l.db) + (l.src === 'line' ? ' LUFS' : ' dB') + ' · ' + hm(l.from, skew) + '-' + hm(l.to, skew)]);
    const parts = r.parts || [];
    const p = parts.length ? parts[parts.length - 1] : null;
    const ss = sets(parts), cur = ss.length ? ss[ss.length - 1] : null;
    if (p) {
      const bits = [];
      if (p.avgBpm != null) bits.push('~' + Math.round(p.avgBpm) + ' BPM');
      if (p.roomAvg != null) bits.push(r0(p.roomAvg) + ' dB AVG');
      else if (p.lufs != null) bits.push(r0(p.lufs) + ' LUFS');
      if (p.loud10 && p.loud10.db != null) bits.push('LOUDEST ' + r0(p.loud10.db) + (p.loud10.src === 'line' ? ' LUFS' : ' dB'));
      // #259 (Dec 20: "THIS SET (11) SINCE 01:43" on one laptop set): a set starts at the start, a new DJ or 2+ minutes of
      // silence; a tempo move or a short stop is the same set. Its numbers are the part on now (the tempo right now).
      if (bits.length) out.facts.push([ss.length > 1 ? 'SET ' + ss.length : 'THIS SET', ((cur && cur.dj) || p.dj ? ((cur && cur.dj) || p.dj) + ' · ' : '') + 'SINCE ' + hm(cur ? cur.from : p.from, skew) + ' · ' + bits.join(' · ')]);
    }
    if (room && r.roomPeak != null) out.facts.push(['PEAK', r0(r.roomPeak) + ' dB', true]);
    if (r.clipMinutes >= 3) out.facts.push(['SOUND IN', 'CLIPPED ' + r.clipMinutes + ' MIN' + (r.clipFrom ? ' FROM ' + hm(r.clipFrom, skew) : ''), false, true]);
    const ln = line(r);
    if (ln) out.facts.push(['BPM BY EAR', ln.lo === ln.hi ? String(ln.lo) : ln.lo + '-' + ln.hi, true]);
    out.note = room ? "A HARD STOP panel's mic in the room. Bars: the last 30 minutes, one a minute."
      : 'No panel mic: the sound card\'s level on the mixer\'s output (LUFS), not the room. Bars: the last 30 minutes.';
    if (!out.big && !out.facts.length && !bars(r).some(b => b)) return null;
    return out;
  }

  /**
   * #242 THE ROOM ON NOW (ALL SETTINGS): 'every' night with data (as #230 shipped) or 'byear' = only while SOUND IN
   * carries the night (status.byEarTonight). Missing (an older box) = every. The DECKS card follows it; the crew screen keeps its row. Pure.
   */
  function shown(st) {
    if (!st || st.roomOnNow !== 'byear') return true;
    return !!st.byEarTonight;
  }
  if (typeof document === 'undefined') return { bars, line, view, shown, sets };

  // ---------- the page ----------
  const NS = 'http://www.w3.org/2000/svg';
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const sv = (tag, a) => { const e = document.createElementNS(NS, tag); for (const k in a) e.setAttribute(k, a[k]); return e; };
  const page = /crewtv\.html/.test(location.pathname) ? 'crew' : /tv\.html/.test(location.pathname) ? 'tv' : 'dash';
  let data = null, gotAt = 0, busy = false;
  async function fetchIt() {
    if (busy || document.hidden) return;
    busy = true;
    try { const r = await fetch('/api/room/night', { cache: 'no-store' }); if (r.ok) { data = await r.json(); gotAt = Date.now(); } } catch (e) { /* keep the last */ }
    busy = false;
    paintAll();
  }
  function barsSvg(r, w, h) {
    const s = sv('svg', { viewBox: '0 0 ' + w + ' ' + h, preserveAspectRatio: 'none', 'aria-hidden': 'true' });
    const bs = bars(r), bw = w / Math.max(1, bs.length);
    bs.forEach((b, i) => {
      if (!b) return;
      s.append(sv('rect', { x: (i * bw + bw * 0.12).toFixed(1), y: (h - b.h * h).toFixed(1), width: (bw * 0.76).toFixed(1), height: (b.h * h).toFixed(1), class: b.loud ? 'rn-loud' : 'rn-bar' }));
    });
    return s;
  }
  function lineSvg(r, w, h) {
    const ln = line(r);
    if (!ln) return null;
    const s = sv('svg', { viewBox: '0 0 ' + w + ' ' + h, preserveAspectRatio: 'none', 'aria-hidden': 'true' });
    for (const g of [90, 120, 150]) { const y = (h - (g - 60) / 120 * h).toFixed(1); s.append(sv('line', { x1: 0, x2: w, y1: y, y2: y, class: 'rn-grid' })); }
    s.append(sv('polyline', { points: ln.pts.map(p => (p.x * w).toFixed(1) + ',' + (h - p.y * h).toFixed(1)).join(' '), class: 'rn-line', fill: 'none' }));
    return s;
  }

  const css = el('style');
  css.textContent = `
.room-card { border: 1px solid var(--line, #333); padding: 8px 12px; margin: 8px 0; }
.room-card[hidden] { display: none; }
.room-card .rn-head { display: flex; gap: 10px; align-items: baseline; flex-wrap: wrap; }
.room-card .rn-head b { letter-spacing: .12em; font-size: 12px; color: var(--grey, #9a9a9a); font-weight: 400; }
.room-card .rn-head strong { font-size: 22px; font-weight: 600; font-variant-numeric: tabular-nums; }
.room-card .rn-head span { color: var(--grey, #9a9a9a); font-variant-numeric: tabular-nums; }
.room-card .rn-bars svg { display: block; width: 100%; height: 44px; margin-top: 6px; }
.room-card .rn-bars small { display: flex; justify-content: space-between; color: var(--grey, #9a9a9a); font-size: 10px; letter-spacing: .08em; }
.room-card .rn-facts { display: flex; flex-wrap: wrap; gap: 4px 14px; margin-top: 4px; font-variant-numeric: tabular-nums; }
.room-card .rn-facts small { color: var(--grey, #9a9a9a); letter-spacing: .08em; margin-right: 4px; }
.room-card .rn-facts .rn-warn { color: var(--warn, #ffb000); }
.room-card .rn-bpm svg { display: block; width: 100%; height: 34px; margin-top: 4px; }
.room-card .rn-note { color: var(--grey, #9a9a9a); font-size: 12px; margin-top: 4px; }
.rn-bar { fill: var(--fg, #fff); opacity: .75; }
.rn-loud { fill: var(--warn, #ffb000); }
.rn-line { stroke: var(--fg, #fff); stroke-width: 1.5; vector-effect: non-scaling-stroke; }
.rn-grid { stroke: var(--line, #333); stroke-width: 1; vector-effect: non-scaling-stroke; }
@media (max-height: 460px) { .room-card { padding: 4px 8px; margin: 4px 0; } .room-card .rn-head strong { font-size: 16px; } .room-card .rn-bars svg { height: 26px; }
  .room-card .rn-note, .room-card .rn-more, .room-card .rn-bpm, .room-card .rn-bars small { display: none; } }
.rn-tv { margin-top: 2vh; width: 60vw; max-width: 900px; }
.rn-tv svg { display: block; width: 100%; height: 10vh; }
.rn-tv small { display: block; color: var(--grey, #8a8a8a); font-size: 2vh; letter-spacing: .14em; }
.rn-tv[hidden] { display: none; }`;
  document.head.append(css);

  function card() {
    const c = el('div', 'room-card'); c.hidden = true; c.setAttribute('role', 'group'); c.setAttribute('aria-label', 'The room');
    const head = el('div', 'rn-head'), barsBox = el('div', 'rn-bars'), facts = el('div', 'rn-facts'), bpm = el('div', 'rn-bpm'), note = el('div', 'rn-note');
    c.append(head, barsBox, facts, bpm, note);
    c._ = { head, barsBox, facts, bpm, note, sig: '' };
    return c;
  }
  function paintCard(c, v, r, skew) {
    c.hidden = !v;
    if (!v) return;
    const sig = JSON.stringify(v) + '|' + JSON.stringify(r.last) + '|' + ((r.bpm || []).length);
    if (sig === c._.sig) return;
    c._.sig = sig;
    c._.head.replaceChildren(el('b', null, v.head), ...(v.big ? [el('strong', null, v.big)] : []), ...v.sub.map(x => el('span', null, x)));
    const ls = r.last || [];
    const lbl = el('small');
    if (ls.length) lbl.append(el('span', null, hm(ls[0].at, skew)), el('span', null, 'LAST 30 MIN'), el('span', null, 'NOW'));
    c._.barsBox.replaceChildren(barsSvg(r, 300, 44), lbl);
    c._.facts.replaceChildren(...v.facts.map(([k, x, more, warn]) => { const sp = el('span', (more ? 'rn-more' : '') + (warn ? ' rn-warn' : '')); sp.append(el('small', null, k), document.createTextNode(x)); return sp; }));
    const ls2 = lineSvg(r, 300, 34);
    c._.bpm.replaceChildren(...(ls2 ? [ls2] : []));
    c._.note.textContent = v.note;
  }

  let dashCards = null;
  function dashSetup() {
    const nowCard = card(), decksCard = card();
    const nowAnchor = document.querySelector('#now .byear-card') || document.querySelector('#now .ear-card');
    if (nowAnchor) nowAnchor.after(nowCard); else { const nb = document.getElementById('nowBody'); if (nb) nb.after(nowCard); }
    const deckAnchor = document.querySelector('#decks .byear-card') || document.querySelector('#decks .ear-card');
    if (deckAnchor) deckAnchor.after(decksCard); else { const bar = document.querySelector('#decks .deckbar'); if (bar) bar.after(decksCard); }
    dashCards = { nowCard, decksCard };
  }
  function paintDash() {
    if (!dashCards) return;
    const s = typeof S !== 'undefined' ? S : null, skew = s ? s.skew : 0;
    const fresh = data && Date.now() - gotAt < 30000 && !(s && s.demo) && !document.body.classList.contains('remote');
    const v = fresh && shown(s && s.status) ? view(data, skew) : null;
    let focus = false;
    try { focus = typeof focusDeck === 'function' && !!focusDeck(); } catch (x) { /* no decks */ }
    paintCard(dashCards.nowCard, v, data, skew);
    paintCard(dashCards.decksCard, focus ? null : v, data, skew);
  }

  // CREW SCREEN: a fourth row
  let crewRow = null;
  function crewSetup() {
    const foot = document.querySelector('.foot');
    if (!foot) return;
    crewRow = el('div', 'row'); crewRow.id = 'roomRow'; crewRow.hidden = true;
    crewRow.append(el('small', null, 'THE ROOM'), el('b', null, '--'), el('span'));
    foot.append(crewRow);
    foot.style.gridTemplateColumns = '';
  }
  function paintCrew() {
    if (!crewRow) return;
    const v = data && Date.now() - gotAt < 30000 ? view(data, 0) : null;
    crewRow.hidden = !v || !v.big;
    const foot = crewRow.parentNode;
    if (foot && !matchMedia('(orientation: portrait)').matches) foot.style.gridTemplateColumns = 'repeat(' + foot.querySelectorAll(':scope > .row:not([hidden])').length + ', 1fr)';
    if (!v || !v.big) return;
    crewRow.children[1].textContent = v.big;
    const l = data.loud10;
    crewRow.children[2].textContent = [v.sub[0], l ? 'LOUDEST ' + r0(l.db) + (l.src === 'line' ? ' LUFS' : ' dB') + ' AT ' + hm(l.from, 0) : ''].filter(Boolean).join(' · ');
  }

  // TV: the BPM line over the night under the big BPM, by ear only (no dB here)
  let tvBox = null;
  function tvSetup() {
    const ear = document.getElementById('earTv');
    if (!ear) return;
    tvBox = el('div', 'rn-tv'); tvBox.hidden = true;
    ear.after(tvBox);
  }
  function paintTv() {
    if (!tvBox) return;
    const earOn = !document.getElementById('earTv').hidden;
    const ln = data && earOn ? line(data) : null;
    tvBox.hidden = !ln;
    if (!ln) return;
    const sig = (data.bpm || []).length + '|' + ln.lo + '|' + ln.hi;
    if (tvBox.dataset.sig === sig) return;
    tvBox.dataset.sig = sig;
    tvBox.replaceChildren(lineSvg(data, 600, 60), el('small', null, 'TONIGHT BY EAR · ' + (ln.lo === ln.hi ? ln.lo : ln.lo + '-' + ln.hi) + ' BPM · SINCE ' + hm(ln.from, 0)));
  }

  function paintAll() { try { if (page === 'dash') paintDash(); else if (page === 'crew') paintCrew(); else paintTv(); } catch (e) { /* an extra */ } }
  if (page === 'dash') dashSetup(); else if (page === 'crew') crewSetup(); else tvSetup();
  setInterval(fetchIt, page === 'dash' ? 10000 : 15000);
  setInterval(paintAll, 1000);
  fetchIt();
  return { bars, line, view, shown, sets };
})();
if (typeof module !== 'undefined') module.exports = RoomNight;
